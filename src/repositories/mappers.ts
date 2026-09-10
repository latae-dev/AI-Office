import type {
  Agent,
  AgentRun,
  ApprovalRequest,
  ApprovalStatus,
  Artifact,
  Project,
  Task,
} from "@prisma/client";
import { toIsoUtc } from "@/lib/datetime";
import { openDeveloperRoles } from "@/domain/handoff";
import type {
  AgentDto,
  AgentRole,
  AgentRunDto,
  ApprovalRequestDto,
  ArtifactDto,
  ProjectDetailDto,
  ProjectSummaryDto,
  TaskDto,
} from "@/types/office";

type AgentCurrentTask = {
  title: string;
  projectId: string;
  project: { name: string };
} | null;

export function toAgentDto(agent: Agent & { currentTask?: AgentCurrentTask }): AgentDto {
  return {
    id: agent.id,
    name: agent.name,
    role: agent.role,
    status: agent.status,
    deskX: agent.deskX,
    deskY: agent.deskY,
    deskZ: agent.deskZ,
    currentTaskId: agent.currentTaskId,
    currentTaskTitle: agent.currentTask?.title ?? null,
    currentProjectId: agent.currentTask?.projectId ?? null,
    currentProjectName: agent.currentTask?.project.name ?? null,
    updatedAt: toIsoUtc(agent.updatedAt),
  };
}

export function toProjectSummaryDto(
  project: Project,
  openDeveloperRoles: AgentRole[] = [],
  pendingApprovalCount = 0,
): ProjectSummaryDto {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    currentStage: project.currentStage,
    openDeveloperRoles,
    pendingApprovalCount,
    createdAt: toIsoUtc(project.createdAt),
    updatedAt: toIsoUtc(project.updatedAt),
  };
}

export function toTaskDto(task: Task): TaskDto {
  return {
    id: task.id,
    projectId: task.projectId,
    title: task.title,
    description: task.description,
    stage: task.stage,
    status: task.status,
    assigneeRole: task.assigneeRole,
    assigneeId: task.assigneeId,
    version: task.version,
    createdAt: toIsoUtc(task.createdAt),
    updatedAt: toIsoUtc(task.updatedAt),
  };
}

export function toArtifactDto(
  artifact: Artifact,
  approvalStatus: ApprovalStatus | null = null,
): ArtifactDto {
  return {
    id: artifact.id,
    projectId: artifact.projectId,
    taskId: artifact.taskId,
    agentId: artifact.agentId,
    type: artifact.type,
    title: artifact.title,
    content: artifact.content,
    approvalStatus,
    createdAt: toIsoUtc(artifact.createdAt),
  };
}

export function toApprovalRequestDto(approval: ApprovalRequest): ApprovalRequestDto {
  return {
    id: approval.id,
    projectId: approval.projectId,
    taskId: approval.taskId,
    artifactId: approval.artifactId,
    role: approval.role,
    stage: approval.stage,
    status: approval.status,
    feedback: approval.feedback,
    version: approval.version,
    decidedAt: approval.decidedAt ? toIsoUtc(approval.decidedAt) : null,
    createdAt: toIsoUtc(approval.createdAt),
    updatedAt: toIsoUtc(approval.updatedAt),
  };
}

export function toAgentRunDto(run: AgentRun): AgentRunDto {
  return {
    id: run.id,
    projectId: run.projectId,
    agentId: run.agentId,
    taskId: run.taskId,
    status: run.status,
    errorMessage: run.errorMessage,
    startedAt: run.startedAt ? toIsoUtc(run.startedAt) : null,
    finishedAt: run.finishedAt ? toIsoUtc(run.finishedAt) : null,
    createdAt: toIsoUtc(run.createdAt),
  };
}

export function toProjectDetailDto(
  project: Project,
  tasks: Task[],
  artifacts: Artifact[],
  runs: AgentRun[],
  approvals: ApprovalRequest[],
): ProjectDetailDto {
  const approvalStatusByArtifactId = new Map(
    approvals.map((approval) => [approval.artifactId, approval.status]),
  );
  return {
    ...toProjectSummaryDto(
      project,
      openDeveloperRoles(tasks),
      approvals.filter((approval) => approval.status === "PENDING").length,
    ),
    tasks: tasks.map(toTaskDto),
    artifacts: artifacts.map((artifact) =>
      toArtifactDto(artifact, approvalStatusByArtifactId.get(artifact.id) ?? null),
    ),
    runs: runs.map(toAgentRunDto),
    approvals: approvals.map(toApprovalRequestDto),
  };
}
