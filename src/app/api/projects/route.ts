import { jsonError, jsonOk } from "@/lib/http";
import { readRequestJsonObject, requireString } from "@/lib/validation";
import { projectService } from "@/services/project-service";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const projects = await projectService.list();
    return jsonOk(projects);
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readRequestJsonObject(request);
    const name = requireString(body, "name", 1, 120);
    const description = requireString(body, "description", 1, 4000);
    const project = await projectService.create({ name, description });
    return jsonOk(project, 201);
  } catch (error) {
    return jsonError(error);
  }
}
