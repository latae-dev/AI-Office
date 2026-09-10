import type { DevRole } from "@/domain/qa-review";
import type { AgentRole, ArtifactType, TaskStatus, WorkflowStage } from "@/types/office";

export const STAGE_ORDER: WorkflowStage[] = [
  "INTAKE",
  "SPECIFICATION",
  "DESIGN",
  "ARCHITECTURE",
  "DEVELOPMENT",
  "QA",
  "DONE",
];

export interface CreateTaskCommand {
  title: string;
  description: string;
  stage: WorkflowStage;
  assigneeRole: AgentRole;
}

export interface WorkflowTransitionResult {
  nextStage: WorkflowStage;
  createTasks: CreateTaskCommand[];
}

const ROLE_STAGES: Record<AgentRole, WorkflowStage[]> = {
  PRODUCT_MANAGER: ["INTAKE", "SPECIFICATION"],
  UX_UI_DESIGNER: ["DESIGN"],
  ARCHITECT: ["ARCHITECTURE"],
  FRONTEND_DEVELOPER: ["DEVELOPMENT"],
  BACKEND_DEVELOPER: ["DEVELOPMENT"],
  QA_TESTER: ["QA"],
};

export function rolesForStage(stage: WorkflowStage): AgentRole[] {
  return (Object.keys(ROLE_STAGES) as AgentRole[]).filter((role) =>
    ROLE_STAGES[role].includes(stage),
  );
}

export function canRoleWorkAtStage(role: AgentRole, stage: WorkflowStage): boolean {
  return ROLE_STAGES[role].includes(stage);
}

export function artifactTypeForRole(role: AgentRole): ArtifactType {
  switch (role) {
    case "PRODUCT_MANAGER":
      return "SPEC";
    case "UX_UI_DESIGNER":
      return "DESIGN";
    case "ARCHITECT":
      return "ARCHITECTURE";
    case "FRONTEND_DEVELOPER":
      return "FRONTEND_CODE";
    case "BACKEND_DEVELOPER":
      return "BACKEND_CODE";
    case "QA_TESTER":
      return "QA_REPORT";
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

export function stageWhenAgentStarts(role: AgentRole, currentStage: WorkflowStage): WorkflowStage {
  if (role === "PRODUCT_MANAGER" && currentStage === "INTAKE") {
    return "SPECIFICATION";
  }
  return currentStage;
}

export function hasClaimableWork(
  role: AgentRole,
  stage: WorkflowStage,
  tasks: Array<{ assigneeRole: AgentRole; status: TaskStatus }>,
): boolean {
  return (
    canRoleWorkAtStage(role, stage) &&
    tasks.some(
      (task) =>
        task.assigneeRole === role &&
        (task.status === "TODO" || task.status === "BLOCKED"),
    )
  );
}

export interface ClaimableWorkItem {
  projectId: string;
  projectName: string;
  taskId: string;
  assigneeRole: AgentRole;
  createdAt: string;
}

export interface ClaimableWorkProject {
  id: string;
  name: string;
  currentStage: WorkflowStage;
  tasks: Array<{
    id: string;
    assigneeRole: AgentRole;
    stage: WorkflowStage;
    status: TaskStatus;
    createdAt: string;
  }>;
}

export function listClaimableWork(projects: ClaimableWorkProject[]): ClaimableWorkItem[] {
  const items: ClaimableWorkItem[] = [];
  for (const project of projects) {
    if (project.currentStage === "DONE") {
      continue;
    }
    for (const task of project.tasks) {
      if (task.status !== "TODO" && task.status !== "BLOCKED") {
        continue;
      }
      if (!canRoleWorkAtStage(task.assigneeRole, project.currentStage)) {
        continue;
      }
      if (!taskMatchesProjectStage(task.assigneeRole, task.stage, project.currentStage)) {
        continue;
      }
      items.push({
        projectId: project.id,
        projectName: project.name,
        taskId: task.id,
        assigneeRole: task.assigneeRole,
        createdAt: task.createdAt,
      });
    }
  }
  items.sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  return items;
}

function taskMatchesProjectStage(
  role: AgentRole,
  taskStage: WorkflowStage,
  projectStage: WorkflowStage,
): boolean {
  return (
    taskStage === projectStage ||
    (role === "PRODUCT_MANAGER" &&
      taskStage === "INTAKE" &&
      projectStage === "SPECIFICATION")
  );
}

export function nextClaimableForRole(
  role: AgentRole,
  claimableWork: ClaimableWorkItem[],
): ClaimableWorkItem | null {
  return claimableWork.find((item) => item.assigneeRole === role) ?? null;
}

export function onApprovalGranted(params: {
  role: AgentRole;
  projectName: string;
  development: { frontendApproved: boolean; backendApproved: boolean };
  qa?: {
    passed: boolean;
    reworkRoles: DevRole[];
    errorLog: string;
  };
}): WorkflowTransitionResult {
  const { role, projectName, development, qa } = params;

  if (role === "PRODUCT_MANAGER") {
    return {
      nextStage: "DESIGN",
      createTasks: [
        {
          title: `${projectName} - UI spec`,
          description: "Produce UX/UI specification from the product spec.",
          stage: "DESIGN",
          assigneeRole: "UX_UI_DESIGNER",
        },
      ],
    };
  }

  if (role === "UX_UI_DESIGNER") {
    return {
      nextStage: "ARCHITECTURE",
      createTasks: [
        {
          title: `${projectName} - Architecture`,
          description: "Design system architecture from spec and UI.",
          stage: "ARCHITECTURE",
          assigneeRole: "ARCHITECT",
        },
      ],
    };
  }

  if (role === "ARCHITECT") {
    return {
      nextStage: "DEVELOPMENT",
      createTasks: [
        {
          title: `${projectName} - Frontend`,
          description: "Implement frontend from architecture and UI spec.",
          stage: "DEVELOPMENT",
          assigneeRole: "FRONTEND_DEVELOPER",
        },
        {
          title: `${projectName} - Backend`,
          description: "Implement backend from architecture and spec.",
          stage: "DEVELOPMENT",
          assigneeRole: "BACKEND_DEVELOPER",
        },
      ],
    };
  }

  if (role === "FRONTEND_DEVELOPER" || role === "BACKEND_DEVELOPER") {
    const frontendApproved =
      role === "FRONTEND_DEVELOPER" ? true : development.frontendApproved;
    const backendApproved =
      role === "BACKEND_DEVELOPER" ? true : development.backendApproved;

    if (frontendApproved && backendApproved) {
      return {
        nextStage: "QA",
        createTasks: [
          {
            title: `${projectName} - QA`,
            description: "Review artifacts and produce a QA report.",
            stage: "QA",
            assigneeRole: "QA_TESTER",
          },
        ],
      };
    }

    return {
      nextStage: "DEVELOPMENT",
      createTasks: [],
    };
  }

  if (qa && !qa.passed) {
    const reworkRoles =
      qa.reworkRoles.length > 0
        ? qa.reworkRoles
        : (["FRONTEND_DEVELOPER", "BACKEND_DEVELOPER"] as DevRole[]);
    return {
      nextStage: "DEVELOPMENT",
      createTasks: reworkRoles.map((assigneeRole) => ({
        title: `${projectName} - Fix ${assigneeRole === "FRONTEND_DEVELOPER" ? "frontend" : "backend"}`,
        description: qa.errorLog,
        stage: "DEVELOPMENT",
        assigneeRole,
      })),
    };
  }

  return {
    nextStage: "DONE",
    createTasks: [],
  };
}

export function revisionTaskForApproval(params: {
  role: AgentRole;
  stage: WorkflowStage;
  projectName: string;
  feedback: string;
}): CreateTaskCommand {
  return {
    title: `${params.projectName} - Revise ${roleLabel(params.role)}`,
    description: `Review feedback:\n${params.feedback}`,
    stage: params.stage,
    assigneeRole: params.role,
  };
}

function roleLabel(role: AgentRole): string {
  switch (role) {
    case "PRODUCT_MANAGER":
      return "product spec";
    case "UX_UI_DESIGNER":
      return "UI design";
    case "ARCHITECT":
      return "architecture";
    case "FRONTEND_DEVELOPER":
      return "frontend";
    case "BACKEND_DEVELOPER":
      return "backend";
    case "QA_TESTER":
      return "QA report";
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}
