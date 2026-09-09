import { NextResponse } from "next/server";
import { isAppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data }, { status });
}

export function jsonError(error: unknown): NextResponse {
  if (isAppError(error)) {
    return NextResponse.json(
      {
        error: {
          key: error.messageKey,
          details: error.details ?? null,
        },
      },
      { status: error.statusCode },
    );
  }

  logger.error("Unhandled API error");
  return NextResponse.json(
    {
      error: {
        key: "errors.internal",
        details: null,
      },
    },
    { status: 500 },
  );
}
