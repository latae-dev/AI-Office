import "server-only";

import type { Agent, AgentStatus } from "@prisma/client";
import type { DbClient } from "@/repositories/db-client";
import { prisma } from "@/lib/prisma";

export class AgentRepository {
  constructor(private readonly db: DbClient = prisma) {}

  findAll(): Promise<
    Array<
      Agent & {
        currentTask: {
          title: string;
          projectId: string;
          project: { name: string };
        } | null;
      }
    >
  > {
    return this.db.agent.findMany({
      include: {
        currentTask: {
          select: {
            title: true,
            projectId: true,
            project: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  findById(id: string): Promise<
    | (Agent & {
        currentTask: {
          title: string;
          projectId: string;
          project: { name: string };
        } | null;
      })
    | null
  > {
    return this.db.agent.findUnique({
      where: { id },
      include: {
        currentTask: {
          select: {
            title: true,
            projectId: true,
            project: { select: { name: true } },
          },
        },
      },
    });
  }

  async claimForWork(id: string, taskId: string): Promise<boolean> {
    const result = await this.db.agent.updateMany({
      where: {
        id,
        status: { in: ["IDLE", "BLOCKED"] },
      },
      data: {
        status: "WORKING",
        currentTaskId: taskId,
      },
    });
    return result.count === 1;
  }

  async updateStatus(
    id: string,
    status: AgentStatus,
    currentTaskId: string | null,
  ): Promise<void> {
    await this.db.agent.update({
      where: { id },
      data: { status, currentTaskId },
    });
  }

  async releaseIfCurrentTask(id: string, taskId: string): Promise<void> {
    await this.db.agent.updateMany({
      where: { id, currentTaskId: taskId, status: "WORKING" },
      data: { status: "IDLE", currentTaskId: null },
    });
  }
}

export function agentRepository(db: DbClient = prisma): AgentRepository {
  return new AgentRepository(db);
}
