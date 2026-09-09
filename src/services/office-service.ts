import "server-only";

import { getLlmMode } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { agentRepository } from "@/repositories/agent-repository";
import { artifactRepository } from "@/repositories/artifact-repository";
import { agentRunRepository } from "@/repositories/agent-run-repository";
import {
  toAgentDto,
  toProjectDetailDto,
  toProjectSummaryDto,
} from "@/repositories/mappers";
import { projectRepository } from "@/repositories/project-repository";
import { taskRepository } from "@/repositories/task-repository";
import type { OfficeSnapshotDto } from "@/types/office";

export class OfficeService {
  async snapshot(projectId?: string): Promise<OfficeSnapshotDto> {
    const agents = await agentRepository().findAll();
    const projects = await projectRepository().findAll();

    const selectedId = projectId ?? projects[0]?.id;
    if (projectId && !projects.some((project) => project.id === projectId)) {
      throw new AppError(404, "errors.projectNotFound");
    }

    const selectedProject = selectedId
      ? await this.projectDetail(selectedId)
      : null;

    const llmMode = getLlmMode();

    return {
      agents: agents.map(toAgentDto),
      projects: projects.map(toProjectSummaryDto),
      selectedProject,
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

export const officeService = new OfficeService();
