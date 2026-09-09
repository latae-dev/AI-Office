"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { completionSceneTargets, developmentQaSenders, sameOriginDeliveries } from "@/domain/handoff";
import { fetchOfficeSnapshot } from "@/lib/client-api";
import type {
  AgentHandoff,
  AgentRole,
  AgentRunDto,
  OfficeSnapshotDto,
  TaskDto,
} from "@/types/office";

interface OfficeStreamState {
  snapshot: OfficeSnapshotDto | null;
  loading: boolean;
  errorKey: string | null;
  live: boolean;
  activeHandoff: AgentHandoff | null;
  activeDelivery: AgentHandoff[];
  completeHandoff: (handoffId: string) => void;
}

export function useOfficeStream(projectId: string | undefined): OfficeStreamState {
  const [snapshot, setSnapshot] = useState<OfficeSnapshotDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [handoffs, setHandoffs] = useState<AgentHandoff[]>([]);
  const latestSnapshot = useRef<OfficeSnapshotDto | null>(null);

  const acceptSnapshot = useCallback((data: OfficeSnapshotDto): void => {
    const previous = latestSnapshot.current;
    const previousProjectId = previous?.selectedProject?.id ?? null;
    const nextProjectId = data.selectedProject?.id ?? null;

    if (previousProjectId !== nextProjectId) {
      setHandoffs([]);
    } else if (previous?.selectedProject && data.selectedProject) {
      const seenRunIds = new Set(
        previous.selectedProject.runs
          .filter((run) => run.status === "SUCCEEDED")
          .map((run) => run.id),
      );
      const newSuccessfulRuns = data.selectedProject.runs.filter(
        (run) => run.status === "SUCCEEDED" && !seenRunIds.has(run.id),
      );
      const nextHandoffs = createHandoffs(data, newSuccessfulRuns);
      if (nextHandoffs.length > 0) {
        setHandoffs((current) => {
          const existingIds = new Set(current.map((handoff) => handoff.id));
          return [
            ...current,
            ...nextHandoffs.filter((handoff) => !existingIds.has(handoff.id)),
          ];
        });
      }
    }

    latestSnapshot.current = data;
    setSnapshot(data);
  }, []);

  const completeHandoff = useCallback((handoffId: string): void => {
    setHandoffs((current) => current.filter((handoff) => handoff.id !== handoffId));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async (): Promise<void> => {
      try {
        const data = await fetchOfficeSnapshot(projectId);
        if (!cancelled) {
          acceptSnapshot(data);
          setErrorKey(null);
        }
      } catch (error) {
        if (!cancelled) {
          setErrorKey(error instanceof Error ? error.message : "errors.loadFailed");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [acceptSnapshot, projectId]);

  useEffect(() => {
    const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
    const source = new EventSource(`/api/events${query}`);

    source.onopen = () => {
      setLive(true);
    };

    source.onmessage = (event: MessageEvent<string>) => {
      try {
        const data = JSON.parse(event.data) as OfficeSnapshotDto;
        acceptSnapshot(data);
        setErrorKey(null);
        setLoading(false);
      } catch {
        setErrorKey("errors.loadFailed");
      }
    };

    source.addEventListener("office-error", (event: Event) => {
      const messageEvent = event as MessageEvent<string>;
      try {
        const parsed = JSON.parse(messageEvent.data) as { key?: string };
        if (parsed.key) {
          setErrorKey(parsed.key);
        }
      } catch {
        setErrorKey("errors.loadFailed");
      }
    });

    source.onerror = () => {
      setLive(false);
    };

    return () => {
      setLive(false);
      source.close();
    };
  }, [acceptSnapshot, projectId]);

  return {
    snapshot,
    loading,
    errorKey,
    live,
    activeHandoff: handoffs[0] ?? null,
    activeDelivery: sameOriginDeliveries(handoffs),
    completeHandoff,
  };
}

function createHandoffs(
  snapshot: OfficeSnapshotDto,
  runs: AgentRunDto[],
): AgentHandoff[] {
  const latestDevelopmentRun = runs
    .filter((run) => {
      const role = snapshot.agents.find((agent) => agent.id === run.agentId)?.role;
      return role === "FRONTEND_DEVELOPER" || role === "BACKEND_DEVELOPER";
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];

  return runs
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .flatMap((run) => {
      const fromAgent = snapshot.agents.find((agent) => agent.id === run.agentId);
      if (!fromAgent) {
        return [];
      }

      const currentStage = snapshot.selectedProject?.currentStage;
      if (!currentStage) {
        return [];
      }
      const isLatestDevelopment = latestDevelopmentRun?.id === run.id;
      const qaSenders = developmentQaSenders(fromAgent.role, currentStage, isLatestDevelopment);
      if (qaSenders.length > 0) {
        const qaAgent = snapshot.agents.find((agent) => agent.role === "QA_TESTER");
        if (!qaAgent) {
          return [];
        }
        return qaSenders.flatMap((senderRole): AgentHandoff[] => {
          const sender = snapshot.agents.find((agent) => agent.role === senderRole);
          if (!sender) {
            return [];
          }
          return [
            {
              id: `${run.id}:${sender.id}:${qaAgent.id}`,
              kind: "HANDOFF",
              fromAgentId: sender.id,
              toAgentId: qaAgent.id,
            },
          ];
        });
      }

      const reworkRoles = openDeveloperRoles(snapshot.selectedProject?.tasks ?? []);
      const targets = completionSceneTargets(
        fromAgent.role,
        currentStage,
        isLatestDevelopment,
        reworkRoles,
      );

      return targets.flatMap((target): AgentHandoff[] => {
        if (target.kind === "ARCHIVE") {
          return [
            {
              id: `${run.id}:archive`,
              kind: "ARCHIVE",
              fromAgentId: fromAgent.id,
              toAgentId: null,
            },
          ];
        }
        const toAgent = snapshot.agents.find((agent) => agent.role === target.toRole);
        if (!toAgent) {
          return [];
        }
        return [
          {
            id: `${run.id}:${toAgent.id}`,
            kind: target.kind,
            fromAgentId: fromAgent.id,
            toAgentId: toAgent.id,
          },
        ];
      });
    });
}

function openDeveloperRoles(tasks: TaskDto[]): AgentRole[] {
  const roles: AgentRole[] = [];
  for (const task of tasks) {
    if (
      (task.assigneeRole !== "FRONTEND_DEVELOPER" &&
        task.assigneeRole !== "BACKEND_DEVELOPER") ||
      task.status === "DONE"
    ) {
      continue;
    }
    if (!roles.includes(task.assigneeRole)) {
      roles.push(task.assigneeRole);
    }
  }
  return roles;
}
