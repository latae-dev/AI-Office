import "server-only";

import type { Task, WorkflowStage } from "@prisma/client";
import { openDeveloperRoles } from "@/domain/handoff";
import { listClaimableWork, type ClaimableWorkProject } from "@/domain/workflow";
import { toIsoUtc } from "@/lib/datetime";
import { getLlmMode } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { agentRepository } from "@/repositories/agent-repository";
import { artifactRepository } from "@/repositories/artifact-repository";
import { agentRunRepository } from "@/repositories/agent-run-repository";
import {
  toAgentDto,
  toAgentRunDto,
  toProjectDetailDto,
  toProjectSummaryDto,
} from "@/repositories/mappers";
import { projectRepository } from "@/repositories/project-repository";
import { taskRepository } from "@/repositories/task-repository";
import type { AgentRole, OfficeSnapshotDto } from "@/types/office";

type ActiveOfficeTask = Task & {
  project: { id: string; name: string; currentStage: WorkflowStage };
};

export class OfficeService {
  async snapshot(projectId?: string): Promise<OfficeSnapshotDto> {
    const [agents, projects, activeTasks, recentSucceededRuns] = await Promise.all([
      agentRepository().findAll(),
      projectRepository().findAll(),
      taskRepository().findActiveOfficeTasks(),
      agentRunRepository().findRecentSucceeded(),
    ]);

    const selectedId = projectId ?? projects[0]?.id;
    if (projectId && !projects.some((project) => project.id === projectId)) {
      throw new AppError(404, "errors.projectNotFound");
    }

    const selectedProject = selectedId ? await this.projectDetail(selectedId) : null;
    const llmMode = getLlmMode();
    const rolesByProject = openDeveloperRolesByProject(activeTasks);

    return {
      agents: agents.map(toAgentDto),
      projects: projects.map((project) =>
        toProjectSummaryDto(project, rolesByProject.get(project.id) ?? []),
      ),
      selectedProject,
      claimableWork: listClaimableWork(groupClaimableProjects(activeTasks)),
      recentSucceededRuns: recentSucceededRuns.map(toAgentRunDto),
      llmConfigured: llmMode !== "unconfigured",
      llmMode,
    };
  }

  private async projectDetail(projectId: string) {
    const project = await projectRepository().findById(projectId);
    if (!project) {
      throw new AppError(404, "errors.projectNotFound");
    }

    const [tasks, artifacts, runs] = await Promise.all([
      taskRepository().findByProject(projectId),
      artifactRepository().findByProject(projectId),
      agentRunRepository().findRecentByProject(projectId),
    ]);

    return toProjectDetailDto(project, tasks, artifacts, runs);
  }
}

function openDeveloperRolesByProject(tasks: ActiveOfficeTask[]): Map<string, AgentRole[]> {
  const grouped = new Map<string, ActiveOfficeTask[]>();
  for (const task of tasks) {
    const list = grouped.get(task.projectId) ?? [];
    list.push(task);
    grouped.set(task.projectId, list);
  }
  const roles = new Map<string, AgentRole[]>();
  for (const [projectId, projectTasks] of grouped) {
    roles.set(projectId, openDeveloperRoles(projectTasks));
  }
  return roles;
}

function groupClaimableProjects(tasks: ActiveOfficeTask[]): ClaimableWorkProject[] {
  const byId = new Map<string, ClaimableWorkProject>();
  for (const task of tasks) {
    let project = byId.get(task.projectId);
    if (!project) {
      project = {
        id: task.project.id,
        name: task.project.name,
        currentStage: task.project.currentStage,
        tasks: [],
      };
      byId.set(task.projectId, project);
    }
    project.tasks.push({
      id: task.id,
      assigneeRole: task.assigneeRole,
      status: task.status,
      createdAt: toIsoUtc(task.createdAt),
    });
  }
  return [...byId.values()];
}

export const officeService = new OfficeService();
