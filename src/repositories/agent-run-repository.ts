import "server-only";

import type { AgentRun, AgentRunStatus } from "@prisma/client";
import type { DbClient } from "@/repositories/db-client";
import { prisma } from "@/lib/prisma";

export class AgentRunRepository {
  constructor(private readonly db: DbClient = prisma) {}

  findRecentByProject(projectId: string, take = 20): Promise<AgentRun[]> {
    return this.db.agentRun.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      take,
    });
  }

  findRecentSucceeded(take = 40): Promise<AgentRun[]> {
    return this.db.agentRun.findMany({
      where: { status: "SUCCEEDED" },
      orderBy: { createdAt: "desc" },
      take,
    });
  }

  findStaleRunning(olderThan: Date): Promise<AgentRun[]> {
    return this.db.agentRun.findMany({
      where: {
        status: "RUNNING",
        startedAt: { lt: olderThan },
      },
      orderBy: { startedAt: "asc" },
    });
  }

  create(data: {
    projectId: string;
    agentId: string;
    taskId: string;
    status: AgentRunStatus;
    startedAt: Date;
  }): Promise<AgentRun> {
    return this.db.agentRun.create({ data });
  }

  update(
    id: string,
    data: {
      status: AgentRunStatus;
      errorMessage?: string | null;
      finishedAt: Date;
    },
  ): Promise<AgentRun> {
    return this.db.agentRun.update({
      where: { id },
      data,
    });
  }

  async failIfRunning(id: string, finishedAt: Date): Promise<boolean> {
    const result = await this.db.agentRun.updateMany({
      where: { id, status: "RUNNING" },
      data: {
        status: "FAILED",
        errorMessage: "errors.runTimedOut",
        finishedAt,
      },
    });
    return result.count === 1;
  }
}

export function agentRunRepository(db: DbClient = prisma): AgentRunRepository {
  return new AgentRunRepository(db);
}
