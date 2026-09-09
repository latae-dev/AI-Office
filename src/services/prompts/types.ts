import type { ArtifactDto } from "@/types/office";

export interface PromptContext {
  projectName: string;
  projectDescription: string;
  taskTitle: string;
  taskDescription: string;
  artifacts: ArtifactDto[];
}

export function artifactSection(artifacts: ArtifactDto[]): string {
  if (artifacts.length === 0) {
    return "(No prior artifacts.)";
  }

  return artifacts
    .map(
      (artifact) =>
        `### ${artifact.type}: ${artifact.title}\n${artifact.content}`,
    )
    .join("\n\n");
}
