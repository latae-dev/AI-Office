export class AppError extends Error {
  public readonly statusCode: number;
  public readonly messageKey: string;
  public readonly details?: Record<string, unknown>;

  constructor(statusCode: number, messageKey: string, details?: Record<string, unknown>) {
    super(messageKey);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.messageKey = messageKey;
    this.details = details;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
