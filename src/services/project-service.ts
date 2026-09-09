import "server-only";

import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { projectRepository } from "@/repositories/project-repository";
import { taskRepository } from "@/repositories/task-repository";
import { toProjectSummaryDto } from "@/repositories/mappers";
import type { CreateProjectInput, ProjectSummaryDto } from "@/types/office";

export class ProjectService {
  async list(): Promise<ProjectSummaryDto[]> {
    const projects = await projectRepository().findAll();
    return projects.map((project) => toProjectSummaryDto(project));
  }

  async create(input: CreateProjectInput): Promise<ProjectSummaryDto> {
    const project = await prisma.$transaction(async (tx) => {
      const projects = projectRepository(tx);
      const tasks = taskRepository(tx);
      const created = await projects.create(input.name, input.description);
      await tasks.create({
        projectId: created.id,
        title: `${created.name} - Product spec`,
        description: created.description,
        stage: "INTAKE",
        assigneeRole: "PRODUCT_MANAGER",
      });
      return created;
    });

    return toProjectSummaryDto(project);
  }

  async requireById(id: string): Promise<ProjectSummaryDto> {
    const project = await projectRepository().findById(id);
    if (!project) {
      throw new AppError(404, "errors.projectNotFound");
    }
    return toProjectSummaryDto(project);
  }
}

export const projectService = new ProjectService();
