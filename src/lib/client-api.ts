import type {
  AgentRole,
  AgentStatus,
  ApprovalDecisionAction,
  ApprovalRequestDto,
  OfficeSnapshotDto,
} from "@/types/office";

export async function readApiData<T>(response: Response): Promise<T> {
  const payload: unknown = await response.json();
  if (!response.ok) {
    const key = extractErrorKey(payload);
    throw new Error(key);
  }
  if (typeof payload !== "object" || payload === null || !("data" in payload)) {
    throw new Error("errors.internal");
  }
  return (payload as { data: T }).data;
}

function extractErrorKey(payload: unknown): string {
  if (typeof payload !== "object" || payload === null || !("error" in payload)) {
    return "errors.internal";
  }
  const error = (payload as { error?: { key?: unknown } }).error;
  return typeof error?.key === "string" ? error.key : "errors.internal";
}

export async function fetchOfficeSnapshot(projectId?: string): Promise<OfficeSnapshotDto> {
  const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
  const response = await fetch(`/api/office${query}`, { cache: "no-store" });
  return readApiData<OfficeSnapshotDto>(response);
}

export async function createProject(name: string, description: string) {
  const response = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description }),
  });
  return readApiData<{ id: string }>(response);
}

export async function startAgentRun(projectId: string, agentId: string): Promise<void> {
  const response = await fetch("/api/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, agentId }),
  });
  await readApiData(response);
}

export async function decideApproval(input: {
  approvalId: string;
  action: ApprovalDecisionAction;
  expectedVersion: number;
  feedback?: string;
}): Promise<ApprovalRequestDto> {
  const response = await fetch(
    `/api/approvals/${encodeURIComponent(input.approvalId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: input.action,
        expectedVersion: input.expectedVersion,
        feedback: input.feedback,
      }),
    },
  );
  return readApiData<ApprovalRequestDto>(response);
}

export async function downloadProjectDelivery(projectId: string): Promise<void> {
  const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/delivery`);
  if (!response.ok) {
    throw new Error(await errorKeyFromResponse(response));
  }
  const blob = await response.blob();
  const header = response.headers.get("Content-Disposition");
  const filename = header?.match(/filename="([^"]+)"/)?.[1] ?? "delivery.zip";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function projectPreviewUrl(projectId: string): string {
  return `/api/projects/${encodeURIComponent(projectId)}/preview`;
}

async function errorKeyFromResponse(response: Response): Promise<string> {
  try {
    const payload: unknown = await response.json();
    return extractErrorKey(payload);
  } catch {
    return "errors.internal";
  }
}

export async function setLocale(locale: string): Promise<void> {
  const response = await fetch("/api/locale", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale }),
  });
  await readApiData(response);
}

export function roleAccent(role: AgentRole): string {
  switch (role) {
    case "PRODUCT_MANAGER":
      return "#a78bfa";
    case "UX_UI_DESIGNER":
      return "#f472b6";
    case "ARCHITECT":
      return "#22d3ee";
    case "FRONTEND_DEVELOPER":
      return "#60a5fa";
    case "BACKEND_DEVELOPER":
      return "#fb923c";
    case "QA_TESTER":
      return "#4ade80";
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

export function statusColor(status: AgentStatus): string {
  switch (status) {
    case "IDLE":
      return "#4ade80";
    case "WORKING":
      return "#38bdf8";
    case "BLOCKED":
      return "#fb923c";
    case "REVIEWING":
      return "#c084fc";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}
