import "server-only";

import type { Artifact, ArtifactType } from "@prisma/client";
import type { DbClient } from "@/repositories/db-client";
import { prisma } from "@/lib/prisma";

export interface CreateArtifactData {
  projectId: string;
  taskId: string;
  agentId: string;
  type: ArtifactType;
  title: string;
  content: string;
}

export class ArtifactRepository {
  constructor(private readonly db: DbClient = prisma) {}

  findById(id: string): Promise<Artifact | null> {
    return this.db.artifact.findUnique({ where: { id } });
  }

  findByProject(projectId: string): Promise<Artifact[]> {
    return this.db.artifact.findMany({
      where: { projectId },
      orderBy: { createdAt: "asc" },
    });
  }

  findApprovedByProject(projectId: string): Promise<Artifact[]> {
    return this.db.artifact.findMany({
      where: { projectId, approval: { status: "APPROVED" } },
      orderBy: { createdAt: "asc" },
    });
  }

  create(data: CreateArtifactData): Promise<Artifact> {
    return this.db.artifact.create({ data });
  }

  findLatestApproved(projectId: string, type: ArtifactType): Promise<Artifact | null> {
    return this.db.artifact.findFirst({
      where: { projectId, type, approval: { status: "APPROVED" } },
      orderBy: { createdAt: "desc" },
    });
  }
}

export function artifactRepository(db: DbClient = prisma): ArtifactRepository {
  return new ArtifactRepository(db);
}
