import "server-only";

export interface RemoteLlmConfig {
  mode: "remote";
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxTokens: number;
}

export interface MockLlmConfig {
  mode: "mock";
  delayMs: number;
}

export type LlmConfig = RemoteLlmConfig | MockLlmConfig;
export type LlmMode = LlmConfig["mode"] | "unconfigured";

export function getLlmConfig(): LlmConfig {
  if (process.env.LLM_MOCK_MODE?.trim().toLowerCase() === "true") {
    const delayMs = Number(process.env.LLM_MOCK_DELAY_MS ?? "4000");
    if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > 10_000) {
      throw new Error("LLM_NOT_CONFIGURED");
    }
    return { mode: "mock", delayMs };
  }

  const baseUrl = process.env.LLM_BASE_URL?.trim();
  const apiKey = process.env.LLM_API_KEY?.trim();
  const model = process.env.LLM_MODEL?.trim();
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS ?? "110000");
  const maxTokens = Number(process.env.LLM_MAX_TOKENS ?? "4096");

  if (
    !baseUrl ||
    !apiKey ||
    !model ||
    !Number.isFinite(timeoutMs) ||
    timeoutMs < 1_000 ||
    timeoutMs > 115_000 ||
    !Number.isInteger(maxTokens) ||
    maxTokens < 256 ||
    maxTokens > 32_768
  ) {
    throw new Error("LLM_NOT_CONFIGURED");
  }

  return { mode: "remote", baseUrl, apiKey, model, timeoutMs, maxTokens };
}

export function isLlmConfigured(): boolean {
  try {
    getLlmConfig();
    return true;
  } catch {
    return false;
  }
}

export function getLlmMode(): LlmMode {
  try {
    return getLlmConfig().mode;
  } catch {
    return "unconfigured";
  }
}
