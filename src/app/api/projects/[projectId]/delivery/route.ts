import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { deliveryService } from "@/services/delivery-service";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

export async function GET(
  _request: Request,
  context: RouteContext,
): Promise<Response> {
  try {
    const { projectId } = await context.params;
    const delivery = await deliveryService.zip(projectId);
    return new NextResponse(new Uint8Array(delivery.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${delivery.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
