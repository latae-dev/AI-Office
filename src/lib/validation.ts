import { AppError } from "@/lib/errors";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function readJsonObject(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new AppError(400, "errors.invalidJson");
  }
  return value;
}

export async function readRequestJsonObject(
  request: Request,
): Promise<Record<string, unknown>> {
  try {
    return readJsonObject(await request.json());
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(400, "errors.invalidJson");
  }
}

export function requireString(
  source: Record<string, unknown>,
  field: string,
  minLength: number,
  maxLength: number,
): string {
  const value = source[field];
  if (typeof value !== "string") {
    throw new AppError(400, "errors.invalidField", { field });
  }

  const trimmed = value.trim();
  if (trimmed.length < minLength || trimmed.length > maxLength) {
    throw new AppError(400, "errors.invalidField", { field });
  }

  return trimmed;
}

export function requireOptionalString(
  source: Record<string, unknown>,
  field: string,
): string | undefined {
  const value = source[field];
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new AppError(400, "errors.invalidField", { field });
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
