import "server-only";

const SENSITIVE_KEYS = new Set(["apikey", "api_key", "authorization", "password", "secret", "token", "database_url"]);

function sanitize(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) {
    return undefined;
  }

  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      cleaned[key] = "[redacted]";
      continue;
    }
    cleaned[key] = value;
  }
  return cleaned;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>): void {
    console.info(message, sanitize(meta) ?? "");
  },
  warn(message: string, meta?: Record<string, unknown>): void {
    console.warn(message, sanitize(meta) ?? "");
  },
  error(message: string, meta?: Record<string, unknown>): void {
    console.error(message, sanitize(meta) ?? "");
  },
};
