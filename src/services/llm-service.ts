import "server-only";

import { AppError } from "@/lib/errors";
import { getLlmConfig } from "@/lib/env";
import { logger } from "@/lib/logger";
import { generateMockCompletion } from "@/services/mock-llm";
import type { AgentRole } from "@/types/office";

export interface LlmCompletionInput {
  role: AgentRole;
  projectName: string;
  systemPrompt: string;
  userPrompt: string;
  qaReportCount?: number;
}

export class LlmService {
  async complete(input: LlmCompletionInput): Promise<string> {
    const config = (() => {
      try {
        return getLlmConfig();
      } catch {
        throw new AppError(503, "errors.llmNotConfigured");
      }
    })();

    if (config.mode === "mock") {
      await delay(config.delayMs);
      return generateMockCompletion(input.role, input.projectName, {
        qaReportCount: input.qaReportCount ?? 0,
      });
    }

    const endpoint = `${config.baseUrl.replace(/\/$/, "")}/chat/completions`;

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        signal: AbortSignal.timeout(config.timeoutMs),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          temperature: 0.4,
          max_tokens: config.maxTokens,
          messages: [
            { role: "system", content: input.systemPrompt },
            { role: "user", content: input.userPrompt },
          ],
        }),
      });
    } catch {
      logger.error("LLM network failure");
      throw new AppError(502, "errors.llmFailed");
    }

    if (!response.ok) {
      logger.error("LLM HTTP failure", { status: response.status });
      throw new AppError(502, "errors.llmFailed");
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new AppError(502, "errors.llmFailed");
    }
    const content = extractContent(payload);
    if (!content) {
      throw new AppError(502, "errors.llmFailed");
    }

    return content;
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function extractContent(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) {
    return null;
  }

  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return null;
  }

  const message = (choices[0] as { message?: { content?: unknown } }).message;
  if (!message || typeof message.content !== "string") {
    return null;
  }

  const trimmed = message.content.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const llmService = new LlmService();
