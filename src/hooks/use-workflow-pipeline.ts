"use client";

import { useEffect } from "react";
import { hasClaimableWork } from "@/domain/workflow";
import { startAgentRun } from "@/lib/client-api";
import type { AgentHandoff, OfficeSnapshotDto } from "@/types/office";

const inFlightTasks = new Set<string>();

export function useWorkflowPipeline(
  snapshot: OfficeSnapshotDto | null,
  activeHandoff: AgentHandoff | null,
): void {
  const project = snapshot?.selectedProject;
  const llmConfigured = snapshot?.llmConfigured ?? false;
  const stage = project?.currentStage ?? null;
  const handoffId = activeHandoff?.id ?? null;
  const taskKey =
    project?.tasks.map((task) => `${task.id}:${task.status}`).join("|") ?? "";
  const agentKey =
    snapshot?.agents.map((agent) => `${agent.id}:${agent.status}`).join("|") ?? "";

  useEffect(() => {
    if (!snapshot?.llmConfigured || !project || project.currentStage === "DONE") {
      return;
    }
    if (handoffId) {
      return;
    }

    for (const agent of snapshot.agents) {
      if (agent.status !== "IDLE") {
        continue;
      }
      if (!hasClaimableWork(agent.role, project.currentStage, project.tasks)) {
        continue;
      }
      const task = project.tasks.find(
        (item) =>
          item.assigneeRole === agent.role &&
          (item.status === "TODO" || item.status === "BLOCKED"),
      );
      if (!task) {
        continue;
      }
      const key = `${project.id}:${task.id}`;
      if (inFlightTasks.has(key)) {
        continue;
      }
      inFlightTasks.add(key);
      void startAgentRun(project.id, agent.id).catch(() => {
        inFlightTasks.delete(key);
      });
    }
  }, [agentKey, handoffId, llmConfigured, project, snapshot, stage, taskKey]);
}
