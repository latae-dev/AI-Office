import type { ArtifactType } from "@/types/office";

export interface ArtifactFile {
  path: string;
  content: string;
}

export interface ArtifactLike {
  type: ArtifactType;
  content: string;
}

export function sanitizeFilePath(rawPath: string): string | null {
  const normalized = rawPath.trim().replaceAll("\\", "/").replace(/^\.\//, "");
  if (!normalized || normalized.length > 180) {
    return null;
  }

  const parts = normalized.split("/");
  const unsafe = parts.some(
    (part) => part === "" || part === "." || part === ".." || part.includes(":"),
  );
  if (unsafe || normalized.startsWith("/")) {
    return null;
  }

  return normalized;
}

export function parseArtifactFiles(markdown: string): ArtifactFile[] {
  const files: ArtifactFile[] = [];
  const pattern = /^### FILE:\s+(.+)$/gm;
  let match = pattern.exec(markdown);

  while (match) {
    const path = sanitizeFilePath(match[1] ?? "");
    const rest = markdown.slice(match.index + match[0].length);
    const fence = rest.match(/^\s*```[^\n]*\r?\n([\s\S]*?)\r?\n```/);
    if (path && fence?.[1] !== undefined) {
      files.push({ path, content: fence[1] });
    }
    match = pattern.exec(markdown);
  }

  return files;
}

export function parseApiContract(
  content: string,
): Array<{ method: string; path: string }> {
  const endpoints: Array<{ method: string; path: string }> = [];
  const pattern = /^(GET|POST|PUT|PATCH|DELETE)\s+(\/\S+)/gm;
  let match = pattern.exec(content);

  while (match) {
    const method = match[1];
    const path = match[2]?.replace(/[.,;]+$/, "");
    if (method && path) {
      endpoints.push({ method, path });
    }
    match = pattern.exec(content);
  }

  return endpoints;
}

export function collectDeliveryFiles(artifacts: ArtifactLike[]): ArtifactFile[] {
  const latest = (type: ArtifactType): string => {
    const matches = artifacts.filter((artifact) => artifact.type === type);
    return matches.at(-1)?.content ?? "";
  };

  const filesByPath = new Map<string, string>();
  for (const file of [
    ...parseArtifactFiles(latest("FRONTEND_CODE")),
    ...parseArtifactFiles(latest("BACKEND_CODE")),
  ]) {
    filesByPath.set(file.path, file.content);
  }

  const documents: Array<[string, string]> = [
    ["docs/spec.md", latest("SPEC")],
    ["docs/design.md", latest("DESIGN")],
    ["docs/architecture.md", latest("ARCHITECTURE")],
    ["docs/qa-report.md", latest("QA_REPORT")],
  ];
  for (const [path, content] of documents) {
    if (content.trim().length > 0) {
      filesByPath.set(path, content);
    }
  }

  return [...filesByPath.entries()].map(([path, content]) => ({ path, content }));
}

export function findPreviewHtml(files: ArtifactFile[]): string | null {
  const preview =
    files.find((file) => file.path === "preview/index.html") ??
    files.find((file) => file.path === "index.html");
  return preview?.content ?? null;
}

export function slugifyFilename(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug.length > 0 ? slug : "project";
}
