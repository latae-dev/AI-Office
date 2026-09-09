import "server-only";

import { reviewDelivery } from "@/domain/qa-review";
import { canRoleWorkAtStage, artifactTypeForRole, onAgentCompleted, stageWhenAgentStarts } from "@/domain/workflow";
import { isLlmConfigured } from "@/lib/env";
import { nowUtc } from "@/lib/datetime";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { agentRepository } from "@/repositories/agent-repository";
import { artifactRepository } from "@/repositories/artifact-repository";
import { agentRunRepository } from "@/repositories/agent-run-repository";
import { toAgentRunDto, toArtifactDto } from "@/repositories/mappers";
import { projectRepository } from "@/repositories/project-repository";
import { taskRepository } from "@/repositories/task-repository";
import { llmService } from "@/services/llm-service";
import { systemPromptForRole, userPromptForRole } from "@/services/prompts";
import type { AgentRunDto, StartAgentRunInput } from "@/types/office";

const STALE_RUN_THRESHOLD_MS = 5 * 60 * 1_000;

export class OrchestratorService {
  async startRun(input: StartAgentRunInput): Promise<AgentRunDto> {
    await this.reconcileStaleRuns();

    if (!isLlmConfigured()) {
      throw new AppError(503, "errors.llmNotConfigured");
    }

    const claimed = await this.claimWork(input);

    try {
      const artifacts = await artifactRepository().findByProject(input.projectId);
      const content = await llmService.complete({
        role: claimed.role,
        projectName: claimed.projectName,
        qaReportCount: artifacts.filter((artifact) => artifact.type === "QA_REPORT").length,
        systemPrompt: systemPromptForRole(claimed.role),
        userPrompt: userPromptForRole(claimed.role, {
          projectName: claimed.projectName,
          projectDescription: claimed.projectDescription,
          taskTitle: claimed.taskTitle,
          taskDescription: claimed.taskDescription,
          artifacts: artifacts.map(toArtifactDto),
        }),
      });

      const completedRun = await this.completeWork({
        ...claimed,
        content,
      });

      return toAgentRunDto(completedRun);
    } catch (error) {
      await this.failWork(claimed, error);
      throw error instanceof AppError ? error : new AppError(500, "errors.internal");
    }
  }

  private async reconcileStaleRuns(): Promise<void> {
    const olderThan = new Date(nowUtc().getTime() - STALE_RUN_THRESHOLD_MS);
    const staleRuns = await agentRunRepository().findStaleRunning(olderThan);

    for (const run of staleRuns) {
      await prisma.$transaction(async (tx) => {
        const markedFailed = await agentRunRepository(tx).failIfRunning(run.id, nowUtc());
        if (!markedFailed) {
          return;
        }

        await agentRepository(tx).releaseIfCurrentTask(run.agentId, run.taskId);
        await taskRepository(tx).blockIfInProgress(run.taskId);
        logger.warn("Recovered stale agent run", { runId: run.id, agentId: run.agentId });
      });
    }
  }

  private async claimWork(input: StartAgentRunInput): Promise<ClaimedWork> {
    return prisma.$transaction(async (tx) => {
      const agents = agentRepository(tx);
      const projects = projectRepository(tx);
      const tasks = taskRepository(tx);
      const runs = agentRunRepository(tx);

      const agent = await agents.findById(input.agentId);
      if (!agent) {
        throw new AppError(404, "errors.agentNotFound");
      }

      await projects.lockById(input.projectId);
      const project = await projects.findById(input.projectId);
      if (!project) {
        throw new AppError(404, "errors.projectNotFound");
      }

      if (project.currentStage === "DONE") {
        throw new AppError(409, "errors.projectDone");
      }

      if (!canRoleWorkAtStage(agent.role, project.currentStage)) {
        throw new AppError(409, "errors.stageNotReady");
      }

      const task = await tasks.findClaimable(project.id, agent.role);
      if (!task) {
        throw new AppError(409, "errors.noClaimableTask");
      }

      const claimedTask = await tasks.claim(task.id, agent.id, task.version);
      if (!claimedTask) {
        throw new AppError(409, "errors.taskConflict");
      }

      const claimedAgent = await agents.claimForWork(agent.id, task.id);
      if (!claimedAgent) {
        throw new AppError(409, "errors.agentBusy");
      }

      const nextStage = stageWhenAgentStarts(agent.role, project.currentStage);
      if (nextStage !== project.currentStage) {
        await projects.updateStage(project.id, nextStage);
      }

      const run = await runs.create({
        projectId: project.id,
        agentId: agent.id,
        taskId: task.id,
        status: "RUNNING",
        startedAt: nowUtc(),
      });

      return {
        runId: run.id,
        agentId: agent.id,
        role: agent.role,
        projectId: project.id,
        projectName: project.name,
        projectDescription: project.description,
        taskId: task.id,
        taskTitle: task.title,
        taskDescription: task.description,
      };
    });
  }

  private async completeWork(claimed: ClaimedWork & { content: string }) {
    return prisma.$transaction(async (tx) => {
      const agents = agentRepository(tx);
      const projects = projectRepository(tx);
      const tasks = taskRepository(tx);
      const artifacts = artifactRepository(tx);
      const runs = agentRunRepository(tx);

      await projects.lockById(claimed.projectId);

      await artifacts.create({
        projectId: claimed.projectId,
        taskId: claimed.taskId,
        agentId: claimed.agentId,
        type: artifactTypeForRole(claimed.role),
        title: `${claimed.role} deliverable`,
        content: claimed.content,
      });

      await tasks.updateStatus(claimed.taskId, "DONE");

      const frontendOpen = await tasks.findOpenByRole(
        claimed.projectId,
        "FRONTEND_DEVELOPER",
      );
      const backendOpen = await tasks.findOpenByRole(
        claimed.projectId,
        "BACKEND_DEVELOPER",
      );
      const qa = await this.reviewQaIfNeeded(claimed, artifacts);

      const completion = onAgentCompleted({
        role: claimed.role,
        projectName: claimed.projectName,
        development: {
          frontendDone: frontendOpen === null,
          backendDone: backendOpen === null,
        },
        qa,
      });

      await projects.updateStage(claimed.projectId, completion.nextStage);

      for (const command of completion.createTasks) {
        const existing = await tasks.findOpenByRole(claimed.projectId, command.assigneeRole);
        if (!existing) {
          await tasks.create({
            projectId: claimed.projectId,
            title: command.title,
            description: command.description,
            stage: command.stage,
            assigneeRole: command.assigneeRole,
          });
        }
      }

      await agents.updateStatus(claimed.agentId, "IDLE", null);
      return runs.update(claimed.runId, {
        status: "SUCCEEDED",
        errorMessage: null,
        finishedAt: nowUtc(),
      });
    });
  }

  private async failWork(claimed: ClaimedWork, error: unknown): Promise<void> {
    logger.error("Agent run failed", { runId: claimed.runId, agentId: claimed.agentId });

    const messageKey =
      error instanceof AppError ? error.messageKey : "errors.internal";

    try {
      await prisma.$transaction(async (tx) => {
        await agentRepository(tx).updateStatus(claimed.agentId, "BLOCKED", null);
        await taskRepository(tx).updateStatus(claimed.taskId, "BLOCKED");
        await agentRunRepository(tx).update(claimed.runId, {
          status: "FAILED",
          errorMessage: messageKey,
          finishedAt: nowUtc(),
        });
      });
    } catch {
      logger.error("Failed to persist agent run failure", { runId: claimed.runId });
    }
  }

  private async reviewQaIfNeeded(
    claimed: ClaimedWork & { content: string },
    artifacts: ReturnType<typeof artifactRepository>,
  ): Promise<
    | {
        passed: boolean;
        reworkRoles: Array<"FRONTEND_DEVELOPER" | "BACKEND_DEVELOPER">;
        errorLog: string;
        failCount: number;
      }
    | undefined
  > {
    if (claimed.role !== "QA_TESTER") {
      return undefined;
    }

    const allArtifacts = await artifacts.findByProject(claimed.projectId);
    const latest = (type: (typeof allArtifacts)[number]["type"]): string =>
      allArtifacts.filter((artifact) => artifact.type === type).at(-1)?.content ?? "";
    const review = reviewDelivery({
      frontendContent: latest("FRONTEND_CODE"),
      backendContent: latest("BACKEND_CODE"),
      architectureContent: latest("ARCHITECTURE"),
      qaReport: claimed.content,
    });

    return {
      passed: review.passed,
      reworkRoles: review.reworkRoles,
      errorLog: review.errorLog,
      failCount: allArtifacts.filter((artifact) => artifact.type === "QA_REPORT").length,
    };
  }
}

interface ClaimedWork {
  runId: string;
  agentId: string;
  role: ClaimedWorkRole;
  projectId: string;
  projectName: string;
  projectDescription: string;
  taskId: string;
  taskTitle: string;
  taskDescription: string;
}

type ClaimedWorkRole = Parameters<typeof systemPromptForRole>[0];

export const orchestratorService = new OrchestratorService();
