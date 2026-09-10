import "server-only";

import type { AgentRole, Task, TaskStatus, WorkflowStage } from "@prisma/client";
import type { DbClient } from "@/repositories/db-client";
import { prisma } from "@/lib/prisma";

export interface CreateTaskData {
  projectId: string;
  title: string;
  description: string;
  stage: WorkflowStage;
  assigneeRole: AgentRole;
}

export class TaskRepository {
  constructor(private readonly db: DbClient = prisma) {}

  findByProject(projectId: string): Promise<Task[]> {
    return this.db.task.findMany({
      where: { projectId },
      orderBy: { createdAt: "asc" },
    });
  }

  findActiveOfficeTasks(): Promise<
    Array<Task & { project: { id: string; name: string; currentStage: WorkflowStage } }>
  > {
    return this.db.task.findMany({
      where: { project: { currentStage: { not: "DONE" } } },
      include: { project: { select: { id: true, name: true, currentStage: true } } },
      orderBy: { createdAt: "asc" },
    });
  }

  findById(id: string): Promise<Task | null> {
    return this.db.task.findUnique({
      where: { id },
    });
  }

  findClaimable(
    projectId: string,
    assigneeRole: AgentRole,
    stage: WorkflowStage,
  ): Promise<Task | null> {
    return this.db.task.findFirst({
      where: {
        projectId,
        assigneeRole,
        stage: {
          in:
            assigneeRole === "PRODUCT_MANAGER" && stage === "SPECIFICATION"
              ? ["INTAKE", "SPECIFICATION"]
              : [stage],
        },
        status: { in: ["TODO", "BLOCKED"] },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  findOpenByRole(projectId: string, assigneeRole: AgentRole): Promise<Task | null> {
    return this.db.task.findFirst({
      where: {
        projectId,
        assigneeRole,
        status: { in: ["TODO", "IN_PROGRESS", "BLOCKED", "REVIEW_PENDING"] },
      },
    });
  }

  create(data: CreateTaskData): Promise<Task> {
    return this.db.task.create({ data });
  }

  async claim(id: string, agentId: string, expectedVersion: number): Promise<boolean> {
    const result = await this.db.task.updateMany({
      where: {
        id,
        version: expectedVersion,
        status: { in: ["TODO", "BLOCKED"] },
      },
      data: {
        status: "IN_PROGRESS",
        assigneeId: agentId,
        version: { increment: 1 },
      },
    });
    return result.count === 1;
  }

  async updateStatus(id: string, status: TaskStatus): Promise<void> {
    await this.db.task.update({
      where: { id },
      data: { status, version: { increment: 1 } },
    });
  }

  async blockIfInProgress(id: string): Promise<void> {
    await this.db.task.updateMany({
      where: { id, status: "IN_PROGRESS" },
      data: { status: "BLOCKED", version: { increment: 1 } },
    });
  }
}

export function taskRepository(db: DbClient = prisma): TaskRepository {
  return new TaskRepository(db);
}
