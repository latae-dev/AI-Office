export const AGENT_ROLES = [
  "PRODUCT_MANAGER",
  "UX_UI_DESIGNER",
  "ARCHITECT",
  "FRONTEND_DEVELOPER",
  "BACKEND_DEVELOPER",
  "QA_TESTER",
] as const;

export type AgentRole = (typeof AGENT_ROLES)[number];

export const AGENT_STATUSES = ["IDLE", "WORKING", "BLOCKED", "REVIEWING"] as const;
export type AgentStatus = (typeof AGENT_STATUSES)[number];

export const WORKFLOW_STAGES = [
  "INTAKE",
  "SPECIFICATION",
  "DESIGN",
  "ARCHITECTURE",
  "DEVELOPMENT",
  "QA",
  "DONE",
] as const;

export type WorkflowStage = (typeof WORKFLOW_STAGES)[number];
export type CameraView = "OVERVIEW" | "WORKFLOW" | "AGENT";
export type LlmMode = "mock" | "remote" | "unconfigured";

export const TASK_STATUSES = [
  "TODO",
  "IN_PROGRESS",
  "BLOCKED",
  "REVIEW_PENDING",
  "CHANGES_REQUESTED",
  "DONE",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const APPROVAL_STATUSES = ["PENDING", "APPROVED", "CHANGES_REQUESTED"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];
export type ApprovalDecisionAction = "APPROVE" | "REQUEST_CHANGES";

export const ARTIFACT_TYPES = [
  "SPEC",
  "DESIGN",
  "ARCHITECTURE",
  "FRONTEND_CODE",
  "BACKEND_CODE",
  "QA_REPORT",
] as const;

export type ArtifactType = (typeof ARTIFACT_TYPES)[number];

export const AGENT_RUN_STATUSES = ["PENDING", "RUNNING", "SUCCEEDED", "FAILED"] as const;
export type AgentRunStatus = (typeof AGENT_RUN_STATUSES)[number];

export interface AgentDto {
  id: string;
  name: string;
  role: AgentRole;
  status: AgentStatus;
  deskX: number;
  deskY: number;
  deskZ: number;
  currentTaskId: string | null;
  currentTaskTitle: string | null;
  currentProjectId: string | null;
  currentProjectName: string | null;
  updatedAt: string;
}

export interface ProjectSummaryDto {
  id: string;
  name: string;
  description: string;
  currentStage: WorkflowStage;
  openDeveloperRoles: AgentRole[];
  pendingApprovalCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClaimableWorkDto {
  projectId: string;
  projectName: string;
  taskId: string;
  assigneeRole: AgentRole;
  createdAt: string;
}

export interface TaskDto {
  id: string;
  projectId: string;
  title: string;
  description: string;
  stage: WorkflowStage;
  status: TaskStatus;
  assigneeRole: AgentRole;
  assigneeId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ArtifactDto {
  id: string;
  projectId: string;
  taskId: string;
  agentId: string;
  type: ArtifactType;
  title: string;
  content: string;
  approvalStatus: ApprovalStatus | null;
  createdAt: string;
}

export interface ApprovalRequestDto {
  id: string;
  projectId: string;
  taskId: string;
  artifactId: string;
  role: AgentRole;
  stage: WorkflowStage;
  status: ApprovalStatus;
  feedback: string | null;
  version: number;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentRunDto {
  id: string;
  projectId: string;
  agentId: string;
  taskId: string;
  status: AgentRunStatus;
  errorMessage: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
}

export interface ProjectDetailDto extends ProjectSummaryDto {
  tasks: TaskDto[];
  artifacts: ArtifactDto[];
  runs: AgentRunDto[];
  approvals: ApprovalRequestDto[];
}

export interface OfficeSnapshotDto {
  agents: AgentDto[];
  projects: ProjectSummaryDto[];
  selectedProject: ProjectDetailDto | null;
  claimableWork: ClaimableWorkDto[];
  recentSucceededRuns: AgentRunDto[];
  recentDecidedApprovals: ApprovalRequestDto[];
  llmConfigured: boolean;
  llmMode: LlmMode;
}

export interface AgentHandoff {
  id: string;
  kind: "HANDOFF" | "REWORK" | "ARCHIVE";
  fromAgentId: string;
  toAgentId: string | null;
}

export interface CreateProjectInput {
  name: string;
  description: string;
}

export interface StartAgentRunInput {
  projectId: string;
  agentId: string;
}
