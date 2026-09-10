"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  concurrentDeliveryGroups,
  createApprovalHandoffs,
  sameOriginDeliveries,
} from "@/domain/handoff";
import { fetchOfficeSnapshot } from "@/lib/client-api";
import type { AgentDto, AgentHandoff, OfficeSnapshotDto } from "@/types/office";

interface OfficeStreamState {
  snapshot: OfficeSnapshotDto | null;
  loading: boolean;
  errorKey: string | null;
  live: boolean;
  activeHandoff: AgentHandoff | null;
  activeDelivery: AgentHandoff[];
  activeDeliveries: AgentHandoff[][];
  deliveryAgentIds: string[];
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
    if (previous) {
      const seenApprovalIds = new Set(
        previous.recentDecidedApprovals.map((approval) => approval.id),
      );
      const newDecisions = data.recentDecidedApprovals.filter(
        (approval) => !seenApprovalIds.has(approval.id),
      );
      const nextHandoffs = createApprovalHandoffs(data, newDecisions);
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

  const playableHandoffs = useMemo(
    () => playableDeliveries(handoffs, snapshot?.agents ?? []),
    [handoffs, snapshot?.agents],
  );
  const deliveryAgentIds = useMemo(
    () => [...new Set(handoffs.map((handoff) => handoff.fromAgentId))],
    [handoffs],
  );
  const activeDeliveries = useMemo(
    () => concurrentDeliveryGroups(playableHandoffs),
    [playableHandoffs],
  );

  return {
    snapshot,
    loading,
    errorKey,
    live,
    activeHandoff: playableHandoffs[0] ?? null,
    activeDelivery: sameOriginDeliveries(playableHandoffs),
    activeDeliveries,
    deliveryAgentIds,
    completeHandoff,
  };
}

function playableDeliveries(handoffs: AgentHandoff[], agents: AgentDto[]): AgentHandoff[] {
  return handoffs.filter((handoff) => {
    const agent = agents.find((item) => item.id === handoff.fromAgentId);
    return agent?.status !== "WORKING";
  });
}
