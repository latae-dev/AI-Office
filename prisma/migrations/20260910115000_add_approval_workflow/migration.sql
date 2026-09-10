-- AlterEnum
ALTER TYPE "TaskStatus" ADD VALUE 'REVIEW_PENDING';
ALTER TYPE "TaskStatus" ADD VALUE 'CHANGES_REQUESTED';

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'CHANGES_REQUESTED');

-- CreateTable
CREATE TABLE "ApprovalRequest" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "artifactId" TEXT NOT NULL,
    "role" "AgentRole" NOT NULL,
    "stage" "WorkflowStage" NOT NULL,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "feedback" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApprovalRequest_pkey" PRIMARY KEY ("id")
);

-- Preserve existing projects: artifacts created before approval gates are accepted.
INSERT INTO "ApprovalRequest" (
    "id",
    "projectId",
    "taskId",
    "artifactId",
    "role",
    "stage",
    "status",
    "version",
    "decidedAt",
    "createdAt",
    "updatedAt"
)
SELECT
    'legacy_' || artifact."id",
    artifact."projectId",
    artifact."taskId",
    artifact."id",
    task."assigneeRole",
    task."stage",
    'APPROVED'::"ApprovalStatus",
    1,
    artifact."createdAt",
    artifact."createdAt",
    artifact."createdAt"
FROM "Artifact" AS artifact
INNER JOIN "Task" AS task ON task."id" = artifact."taskId";

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalRequest_taskId_key" ON "ApprovalRequest"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalRequest_artifactId_key" ON "ApprovalRequest"("artifactId");

-- CreateIndex
CREATE INDEX "ApprovalRequest_projectId_status_createdAt_idx" ON "ApprovalRequest"("projectId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ApprovalRequest_status_createdAt_idx" ON "ApprovalRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ApprovalRequest_projectId_decidedAt_idx" ON "ApprovalRequest"("projectId", "decidedAt");

-- AddForeignKey
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_artifactId_fkey" FOREIGN KEY ("artifactId") REFERENCES "Artifact"("id") ON DELETE CASCADE ON UPDATE CASCADE;
