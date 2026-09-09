import type { AgentRole, ArtifactType, WorkflowStage } from "@/types/office";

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

export interface WorkflowCompletionResult {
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

export function onAgentCompleted(params: {
  role: AgentRole;
  projectName: string;
  development: { frontendDone: boolean; backendDone: boolean };
}): WorkflowCompletionResult {
  const { role, projectName, development } = params;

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
    const frontendDone = role === "FRONTEND_DEVELOPER" ? true : development.frontendDone;
    const backendDone = role === "BACKEND_DEVELOPER" ? true : development.backendDone;

    if (frontendDone && backendDone) {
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

  return {
    nextStage: "DONE",
    createTasks: [],
  };
}
