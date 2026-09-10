import "server-only";

import type { AgentRole, ApprovalRequest, ApprovalStatus, WorkflowStage } from "@prisma/client";
import { nowUtc } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/repositories/db-client";

export interface CreateApprovalRequestData {
  projectId: string;
  taskId: string;
  artifactId: string;
  role: AgentRole;
  stage: WorkflowStage;
}

export class ApprovalRepository {
  constructor(private readonly db: DbClient = prisma) {}

  findById(id: string): Promise<ApprovalRequest | null> {
    return this.db.approvalRequest.findUnique({ where: { id } });
  }

  findByProject(projectId: string): Promise<ApprovalRequest[]> {
    return this.db.approvalRequest.findMany({
      where: { projectId },
      orderBy: { createdAt: "asc" },
    });
  }

  findPending(): Promise<ApprovalRequest[]> {
    return this.db.approvalRequest.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
    });
  }

  findRecentDecided(take = 40): Promise<ApprovalRequest[]> {
    return this.db.approvalRequest.findMany({
      where: { status: { not: "PENDING" }, decidedAt: { not: null } },
      orderBy: { decidedAt: "desc" },
      take,
    });
  }

  create(data: CreateApprovalRequestData): Promise<ApprovalRequest> {
    return this.db.approvalRequest.create({ data });
  }

  async decideIfPending(params: {
    id: string;
    expectedVersion: number;
    status: Exclude<ApprovalStatus, "PENDING">;
    feedback: string | null;
  }): Promise<ApprovalRequest | null> {
    const decidedAt = nowUtc();
    const result = await this.db.approvalRequest.updateMany({
      where: {
        id: params.id,
        status: "PENDING",
        version: params.expectedVersion,
      },
      data: {
        status: params.status,
        feedback: params.feedback,
        decidedAt,
        version: { increment: 1 },
      },
    });
    if (result.count !== 1) {
      return null;
    }
    return this.findById(params.id);
  }
}

export function approvalRepository(db: DbClient = prisma): ApprovalRepository {
  return new ApprovalRepository(db);
}
