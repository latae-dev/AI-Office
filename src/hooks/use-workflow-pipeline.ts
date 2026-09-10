"use client";

import { useEffect, useState } from "react";
import { nextClaimableForRole } from "@/domain/workflow";
import { startAgentRun } from "@/lib/client-api";
import type { OfficeSnapshotDto } from "@/types/office";

const inFlightTasks = new Set<string>();

export function useWorkflowPipeline(
  snapshot: OfficeSnapshotDto | null,
  deliveryAgentIds: string[],
): string | null {
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const llmConfigured = snapshot?.llmConfigured ?? false;
  const claimableKey =
    snapshot?.claimableWork.map((item) => `${item.taskId}:${item.createdAt}`).join("|") ?? "";
  const agentKey =
    snapshot?.agents.map((agent) => `${agent.id}:${agent.status}`).join("|") ?? "";
  const deliveryKey = deliveryAgentIds.join("|");

  useEffect(() => {
    if (!snapshot?.llmConfigured) {
      return;
    }

    const reserved = new Set(deliveryAgentIds);

    for (const agent of snapshot.agents) {
      if (agent.status !== "IDLE") {
        continue;
      }
      if (reserved.has(agent.id)) {
        continue;
      }
      const work = nextClaimableForRole(agent.role, snapshot.claimableWork);
      if (!work) {
        continue;
      }
      const key = `${work.projectId}:${work.taskId}`;
      if (inFlightTasks.has(key)) {
        continue;
      }
      inFlightTasks.add(key);
      void startAgentRun(work.projectId, agent.id)
        .then(() => setErrorKey(null))
        .catch((error: unknown) => {
          inFlightTasks.delete(key);
          setErrorKey(error instanceof Error ? error.message : "errors.internal");
        });
    }
  }, [agentKey, claimableKey, deliveryKey, deliveryAgentIds, llmConfigured, snapshot]);

  return errorKey;
}
