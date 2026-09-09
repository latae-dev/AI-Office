import { jsonError, jsonOk } from "@/lib/http";
import { readRequestJsonObject, requireString } from "@/lib/validation";
import { orchestratorService } from "@/services/orchestrator-service";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readRequestJsonObject(request);
    const projectId = requireString(body, "projectId", 1, 64);
    const agentId = requireString(body, "agentId", 1, 64);
    const run = await orchestratorService.startRun({ projectId, agentId });
    return jsonOk(run, 201);
  } catch (error) {
    return jsonError(error);
  }
}
