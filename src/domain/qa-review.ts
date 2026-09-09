import {
  parseApiContract,
  parseArtifactFiles,
  type ArtifactFile,
} from "@/domain/artifact-files";
import type { AgentRole } from "@/types/office";

export const MAX_QA_REWORKS = 3;

export type DevRole = Extract<AgentRole, "FRONTEND_DEVELOPER" | "BACKEND_DEVELOPER">;

export interface QaReview {
  passed: boolean;
  reworkRoles: DevRole[];
  errorLog: string;
}

export function parseQaVerdict(report: string): {
  passed: boolean;
  reworkRoles: DevRole[];
} {
  const verdictLine = report.match(/^\s*VERDICT:\s*(PASS|FAIL)\s*$/im)?.[1];
  const passed = verdictLine === "PASS";
  const reworkLine = report.match(/^\s*REWORK:\s*(.+)$/im)?.[1] ?? "";
  const reworkRoles = parseReworkRoles(reworkLine);
  return { passed, reworkRoles };
}

export function reviewDelivery(params: {
  frontendContent: string;
  backendContent: string;
  architectureContent: string;
  qaReport: string;
}): QaReview {
  const frontendFiles = parseArtifactFiles(params.frontendContent);
  const backendFiles = parseArtifactFiles(params.backendContent);
  const issues: string[] = [];
  const reworkRoles = new Set<DevRole>();

  if (frontendFiles.length === 0) {
    issues.push("Frontend deliverable has no FILE blocks.");
    reworkRoles.add("FRONTEND_DEVELOPER");
  }
  if (backendFiles.length === 0) {
    issues.push("Backend deliverable has no FILE blocks.");
    reworkRoles.add("BACKEND_DEVELOPER");
  }

  const previewMissing = !frontendFiles.some(
    (file) => file.path === "preview/index.html" || file.path === "index.html",
  );
  if (frontendFiles.length > 0 && previewMissing) {
    issues.push("Frontend is missing preview/index.html.");
    reworkRoles.add("FRONTEND_DEVELOPER");
  }

  for (const file of [...frontendFiles, ...backendFiles]) {
    if (!hasBalancedBraces(file.content)) {
      issues.push(`${file.path} has unbalanced braces.`);
      reworkRoles.add(
        file.path.startsWith("backend/") ? "BACKEND_DEVELOPER" : "FRONTEND_DEVELOPER",
      );
    }
  }

  const backendBlob = joinFiles(backendFiles);
  const frontendBlob = joinFiles(frontendFiles);
  const endpoints = parseApiContract(params.architectureContent);
  for (const endpoint of endpoints) {
    if (!backendBlob.includes(endpoint.path)) {
      issues.push(`Backend does not implement ${endpoint.method} ${endpoint.path}.`);
      reworkRoles.add("BACKEND_DEVELOPER");
    }
    if (!frontendBlob.includes(endpoint.path)) {
      issues.push(`Frontend does not call ${endpoint.path}.`);
      reworkRoles.add("FRONTEND_DEVELOPER");
    }
  }

  const llm = parseQaVerdict(params.qaReport);
  if (!llm.passed) {
    issues.push("QA verdict is FAIL.");
    for (const role of llm.reworkRoles.length > 0
      ? llm.reworkRoles
      : (["FRONTEND_DEVELOPER", "BACKEND_DEVELOPER"] as DevRole[])) {
      reworkRoles.add(role);
    }
  }

  const uniqueIssues = [...new Set(issues)];
  return {
    passed: uniqueIssues.length === 0,
    reworkRoles: [...reworkRoles],
    errorLog: uniqueIssues.join("\n"),
  };
}

function parseReworkRoles(value: string): DevRole[] {
  const roles: DevRole[] = [];
  if (/\bFRONTEND_DEVELOPER\b/.test(value)) {
    roles.push("FRONTEND_DEVELOPER");
  }
  if (/\bBACKEND_DEVELOPER\b/.test(value)) {
    roles.push("BACKEND_DEVELOPER");
  }
  return roles;
}

function joinFiles(files: ArtifactFile[]): string {
  return files.map((file) => `${file.path}\n${file.content}`).join("\n");
}

function hasBalancedBraces(content: string): boolean {
  let curly = 0;
  let round = 0;
  let square = 0;
  for (const char of content) {
    if (char === "{") {
      curly += 1;
    } else if (char === "}") {
      curly -= 1;
    } else if (char === "(") {
      round += 1;
    } else if (char === ")") {
      round -= 1;
    } else if (char === "[") {
      square += 1;
    } else if (char === "]") {
      square -= 1;
    }
    if (curly < 0 || round < 0 || square < 0) {
      return false;
    }
  }
  return curly === 0 && round === 0 && square === 0;
}
