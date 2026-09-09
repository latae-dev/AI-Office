import { officeService } from "@/services/office-service";
import { isAppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get("projectId")?.trim() || undefined;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let lastPayload: string | undefined;
      let lastWriteAt = 0;

      const enqueue = (message: string): void => {
        if (closed) {
          return;
        }
        try {
          controller.enqueue(encoder.encode(message));
          lastWriteAt = Date.now();
        } catch {
          closed = true;
        }
      };

      const send = async (): Promise<void> => {
        if (closed) {
          return;
        }
        try {
          const snapshot = await officeService.snapshot(projectId);
          const payload = JSON.stringify(snapshot);
          if (payload !== lastPayload) {
            lastPayload = payload;
            enqueue(`data: ${payload}\n\n`);
          } else if (Date.now() - lastWriteAt >= 15_000) {
            enqueue(": heartbeat\n\n");
          }
        } catch (error) {
          const key = isAppError(error) ? error.messageKey : "errors.internal";
          enqueue(`event: office-error\ndata: ${JSON.stringify({ key })}\n\n`);
          logger.warn("SSE snapshot failed", { key });
        }
      };

      const tick = async (): Promise<void> => {
        await send();
        if (!closed) {
          timer = setTimeout(() => {
            void tick();
          }, 1_500);
        }
      };

      void tick();

      const close = (): void => {
        if (closed) {
          return;
        }
        closed = true;
        if (timer) {
          clearTimeout(timer);
        }
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      request.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
