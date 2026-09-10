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
  minLength = 1,
  maxLength = Number.MAX_SAFE_INTEGER,
): string | undefined {
  const value = source[field];
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new AppError(400, "errors.invalidField", { field });
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  if (trimmed.length < minLength || trimmed.length > maxLength) {
    throw new AppError(400, "errors.invalidField", { field });
  }
  return trimmed;
}

export function requireInteger(
  source: Record<string, unknown>,
  field: string,
  min: number,
  max: number,
): number {
  const value = source[field];
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) {
    throw new AppError(400, "errors.invalidField", { field });
  }
  return value as number;
}

export function requireOneOf<const T extends readonly string[]>(
  source: Record<string, unknown>,
  field: string,
  values: T,
): T[number] {
  const value = source[field];
  if (typeof value !== "string" || !(values as readonly string[]).includes(value)) {
    throw new AppError(400, "errors.invalidField", { field });
  }
  return value as T[number];
}
