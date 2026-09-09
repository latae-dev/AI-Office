import { officeService } from "@/services/office-service";
import { jsonError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId") ?? undefined;
    const snapshot = await officeService.snapshot(projectId);
    return jsonOk(snapshot);
  } catch (error) {
    return jsonError(error);
  }
}
