import "server-only";

import {
  collectDeliveryFiles,
  findPreviewHtml,
  slugifyFilename,
} from "@/domain/artifact-files";
import { AppError } from "@/lib/errors";
import { createZip } from "@/lib/zip";
import { artifactRepository } from "@/repositories/artifact-repository";
import { projectRepository } from "@/repositories/project-repository";

export class DeliveryService {
  async zip(projectId: string): Promise<{ filename: string; bytes: Buffer }> {
    const files = await this.filesFor(projectId);
    const codeFiles = files.filter((file) => !file.path.startsWith("docs/"));
    if (codeFiles.length === 0) {
      throw new AppError(409, "errors.noDeliveryFiles");
    }

    const project = await projectRepository().findById(projectId);
    const filename = `${slugifyFilename(project?.name ?? "project")}-delivery.zip`;
    return { filename, bytes: createZip(files) };
  }

  async previewHtml(projectId: string): Promise<string> {
    const html = findPreviewHtml(await this.filesFor(projectId));
    if (!html) {
      throw new AppError(409, "errors.previewNotReady");
    }
    return html;
  }

  private async filesFor(projectId: string) {
    if (projectId.trim().length === 0 || projectId.length > 64) {
      throw new AppError(400, "errors.invalidField", { field: "projectId" });
    }
    const project = await projectRepository().findById(projectId);
    if (!project) {
      throw new AppError(404, "errors.projectNotFound");
    }
    const artifacts = await artifactRepository().findApprovedByProject(projectId);
    return collectDeliveryFiles(artifacts);
  }
}

export const deliveryService = new DeliveryService();
