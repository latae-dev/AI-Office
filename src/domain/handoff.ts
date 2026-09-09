import type { AgentRole, WorkflowStage } from "@/types/office";

export function handoffTargetsForCompletion(
  role: AgentRole,
  currentStage: WorkflowStage,
  isLatestDevelopmentCompletion: boolean,
): AgentRole[] {
  switch (role) {
    case "PRODUCT_MANAGER":
      return ["UX_UI_DESIGNER"];
    case "UX_UI_DESIGNER":
      return ["ARCHITECT"];
    case "ARCHITECT":
      return ["FRONTEND_DEVELOPER", "BACKEND_DEVELOPER"];
    case "FRONTEND_DEVELOPER":
    case "BACKEND_DEVELOPER":
      return currentStage === "QA" && isLatestDevelopmentCompletion
        ? ["QA_TESTER"]
        : [];
    case "QA_TESTER":
      return [];
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}
