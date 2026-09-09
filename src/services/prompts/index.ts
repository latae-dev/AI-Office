import type { AgentRole } from "@/types/office";
import { ARCHITECT_SYSTEM_PROMPT } from "@/services/prompts/architect";
import { BACKEND_DEVELOPER_SYSTEM_PROMPT } from "@/services/prompts/backend-developer";
import { FRONTEND_DEVELOPER_SYSTEM_PROMPT } from "@/services/prompts/frontend-developer";
import { PRODUCT_MANAGER_SYSTEM_PROMPT } from "@/services/prompts/product-manager";
import { QA_TESTER_SYSTEM_PROMPT } from "@/services/prompts/qa-tester";
import { artifactSection, type PromptContext } from "@/services/prompts/types";
import { UX_DESIGNER_SYSTEM_PROMPT } from "@/services/prompts/ux-designer";

const SYSTEM_PROMPTS: Record<AgentRole, string> = {
  PRODUCT_MANAGER: PRODUCT_MANAGER_SYSTEM_PROMPT,
  UX_UI_DESIGNER: UX_DESIGNER_SYSTEM_PROMPT,
  ARCHITECT: ARCHITECT_SYSTEM_PROMPT,
  FRONTEND_DEVELOPER: FRONTEND_DEVELOPER_SYSTEM_PROMPT,
  BACKEND_DEVELOPER: BACKEND_DEVELOPER_SYSTEM_PROMPT,
  QA_TESTER: QA_TESTER_SYSTEM_PROMPT,
};

export function systemPromptForRole(role: AgentRole): string {
  return SYSTEM_PROMPTS[role];
}

export function userPromptForRole(role: AgentRole, context: PromptContext): string {
  return [
    `Project: ${context.projectName}`,
    `Description:\n${context.projectDescription}`,
    `Your task: ${context.taskTitle}`,
    `Task details:\n${context.taskDescription}`,
    `Role: ${role}`,
    `Prior artifacts:\n${artifactSection(context.artifacts)}`,
    outputContractForRole(role),
    "Write the full deliverable now.",
  ].join("\n\n");
}

function outputContractForRole(role: AgentRole): string {
  switch (role) {
    case "ARCHITECT":
      return "Include API CONTRACT lines as METHOD /path. This is the shared contract.";
    case "FRONTEND_DEVELOPER":
      return "Output ### FILE blocks. Include preview/index.html and call every API CONTRACT path.";
    case "BACKEND_DEVELOPER":
      return "Output ### FILE blocks under backend/. Every API CONTRACT path string must appear in those files.";
    case "QA_TESTER":
      return "End with VERDICT: PASS or VERDICT: FAIL plus REWORK roles.";
    default:
      return "Write a complete Markdown deliverable for the next agent to read.";
  }
}
