import "server-only";

import type { Project, WorkflowStage } from "@prisma/client";
import type { DbClient } from "@/repositories/db-client";
import { prisma } from "@/lib/prisma";

export class ProjectRepository {
  constructor(private readonly db: DbClient = prisma) {}

  async lockById(id: string): Promise<void> {
    await this.db.$queryRaw`
      SELECT "id"
      FROM "Project"
      WHERE "id" = ${id}
      FOR UPDATE
    `;
  }

  findAll(): Promise<Project[]> {
    return this.db.project.findMany({
      orderBy: { createdAt: "desc" },
    });
  }

  findById(id: string): Promise<Project | null> {
    return this.db.project.findUnique({
      where: { id },
    });
  }

  create(name: string, description: string): Promise<Project> {
    return this.db.project.create({
      data: { name, description, currentStage: "INTAKE" },
    });
  }

  updateStage(id: string, currentStage: WorkflowStage): Promise<Project> {
    return this.db.project.update({
      where: { id },
      data: { currentStage },
    });
  }
}

export function projectRepository(db: DbClient = prisma): ProjectRepository {
  return new ProjectRepository(db);
}
