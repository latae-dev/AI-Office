import { jsonError, jsonOk } from "@/lib/http";
import {
  readRequestJsonObject,
  requireInteger,
  requireOneOf,
  requireOptionalString,
  requireString,
} from "@/lib/validation";
import { approvalService } from "@/services/approval-service";

export const dynamic = "force-dynamic";

const APPROVAL_ACTIONS = ["APPROVE", "REQUEST_CHANGES"] as const;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ approvalId: string }> },
): Promise<Response> {
  try {
    const { approvalId: rawApprovalId } = await context.params;
    const approvalId = requireString({ approvalId: rawApprovalId }, "approvalId", 1, 64);
    const body = await readRequestJsonObject(request);
    const action = requireOneOf(body, "action", APPROVAL_ACTIONS);
    const expectedVersion = requireInteger(body, "expectedVersion", 0, 2_147_483_647);
    const feedback = requireOptionalString(body, "feedback", 1, 4000);
    const approval = await approvalService.decide({
      approvalId,
      action,
      expectedVersion,
      feedback,
    });
    return jsonOk(approval);
  } catch (error) {
    return jsonError(error);
  }
}
