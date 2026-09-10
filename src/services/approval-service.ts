import "server-only";

import { reviewDelivery } from "@/domain/qa-review";
import {
  onApprovalGranted,
  revisionTaskForApproval,
  type CreateTaskCommand,
} from "@/domain/workflow";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { approvalRepository } from "@/repositories/approval-repository";
import { artifactRepository } from "@/repositories/artifact-repository";
import { toApprovalRequestDto } from "@/repositories/mappers";
import { projectRepository } from "@/repositories/project-repository";
import { taskRepository } from "@/repositories/task-repository";
import type {
  ApprovalDecisionAction,
  ApprovalRequestDto,
} from "@/types/office";

export interface DecideApprovalInput {
  approvalId: string;
  action: ApprovalDecisionAction;
  feedback?: string;
  expectedVersion: number;
}

export class ApprovalService {
  async decide(input: DecideApprovalInput): Promise<ApprovalRequestDto> {
    const feedback = input.feedback?.trim() || null;
    if (input.action === "REQUEST_CHANGES" && !feedback) {
      throw new AppError(400, "errors.approvalFeedbackRequired");
    }

    const decided = await prisma.$transaction(async (tx) => {
      const approvals = approvalRepository(tx);
      const initial = await approvals.findById(input.approvalId);
      if (!initial) {
        throw new AppError(404, "errors.approvalNotFound");
      }

      const projects = projectRepository(tx);
      await projects.lockById(initial.projectId);
      const [approval, project] = await Promise.all([
        approvals.findById(input.approvalId),
        projects.findById(initial.projectId),
      ]);
      if (!approval) {
        throw new AppError(404, "errors.approvalNotFound");
      }
      if (!project) {
        throw new AppError(404, "errors.projectNotFound");
      }
      if (project.currentStage !== approval.stage || approval.status !== "PENDING") {
        throw new AppError(409, "errors.approvalConflict");
      }

      const artifacts = artifactRepository(tx);
      const tasks = taskRepository(tx);
      const artifact = await artifacts.findById(approval.artifactId);
      if (!artifact) {
        throw new AppError(404, "errors.artifactNotFound");
      }

      if (input.action === "REQUEST_CHANGES") {
        const updated = await approvals.decideIfPending({
          id: approval.id,
          expectedVersion: input.expectedVersion,
          status: "CHANGES_REQUESTED",
          feedback,
        });
        if (!updated) {
          throw new AppError(409, "errors.approvalConflict");
        }

        await tasks.updateStatus(approval.taskId, "CHANGES_REQUESTED");
        await this.createTaskIfMissing(
          tasks,
          approval.projectId,
          revisionTaskForApproval({
            role: approval.role,
            stage: approval.stage,
            projectName: project.name,
            feedback: feedback ?? "",
          }),
        );
        return updated;
      }

      const updated = await approvals.decideIfPending({
        id: approval.id,
        expectedVersion: input.expectedVersion,
        status: "APPROVED",
        feedback,
      });
      if (!updated) {
        throw new AppError(409, "errors.approvalConflict");
      }
      await tasks.updateStatus(approval.taskId, "DONE");

      const [frontendOpen, backendOpen] = await Promise.all([
        tasks.findOpenByRole(approval.projectId, "FRONTEND_DEVELOPER"),
        tasks.findOpenByRole(approval.projectId, "BACKEND_DEVELOPER"),
      ]);
      const qa =
        approval.role === "QA_TESTER"
          ? await this.reviewApprovedDelivery(approval.projectId, artifact.content, artifacts)
          : undefined;
      const transition = onApprovalGranted({
        role: approval.role,
        projectName: project.name,
        development: {
          frontendApproved: frontendOpen === null,
          backendApproved: backendOpen === null,
        },
        qa,
      });

      await projects.updateStage(project.id, transition.nextStage);
      for (const command of transition.createTasks) {
        await this.createTaskIfMissing(tasks, project.id, command);
      }
      return updated;
    });

    return toApprovalRequestDto(decided);
  }

  private async reviewApprovedDelivery(
    projectId: string,
    qaReport: string,
    artifacts: ReturnType<typeof artifactRepository>,
  ) {
    const [frontend, backend, architecture] = await Promise.all([
      artifacts.findLatestApproved(projectId, "FRONTEND_CODE"),
      artifacts.findLatestApproved(projectId, "BACKEND_CODE"),
      artifacts.findLatestApproved(projectId, "ARCHITECTURE"),
    ]);
    const review = reviewDelivery({
      frontendContent: frontend?.content ?? "",
      backendContent: backend?.content ?? "",
      architectureContent: architecture?.content ?? "",
      qaReport,
    });
    return {
      passed: review.passed,
      reworkRoles: review.reworkRoles,
      errorLog: review.errorLog,
    };
  }

  private async createTaskIfMissing(
    tasks: ReturnType<typeof taskRepository>,
    projectId: string,
    command: CreateTaskCommand,
  ): Promise<void> {
    const existing = await tasks.findOpenByRole(projectId, command.assigneeRole);
    if (existing) {
      return;
    }
    await tasks.create({ projectId, ...command });
  }
}

export const approvalService = new ApprovalService();
