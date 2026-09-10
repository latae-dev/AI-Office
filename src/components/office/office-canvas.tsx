"use client";

import { useEffect, useMemo, useRef, type ReactElement } from "react";

import {
  CameraControls,
  type CameraControls as CameraControlsApi,
} from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { AgentStation } from "@/components/office/agent-station";
import { MeetingTable } from "@/components/office/meeting-table";
import { OfficeRoom } from "@/components/office/office-room";
import { BugMarkers } from "@/components/office/bug-markers";
import { ARCHIVE_STATION, SCENE_STATIONS } from "@/components/office/scene-layout";
import { isDeveloperFixingBugs, isReworkPhase } from "@/domain/handoff";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import type {
  AgentDto,
  AgentHandoff,
  CameraView,
  ProjectDetailDto,
} from "@/types/office";

interface OfficeCanvasProps {
  agents: AgentDto[];
  selectedAgentId: string | null;
  cameraView: CameraView;
  activeDeliveries: AgentHandoff[][];
  selectedProject: ProjectDetailDto | null;
  onHandoffComplete: (handoffId: string) => void;
  onSelectAgent: (agentId: string | null) => void;
  onOpenArchive: () => void;
}

export function OfficeCanvas({
  agents,
  selectedAgentId,
  cameraView,
  activeDeliveries,
  selectedProject,
  onHandoffComplete,
  onSelectAgent,
  onOpenArchive,
}: OfficeCanvasProps): ReactElement {
  const cameraControls = useRef<CameraControlsApi>(null);
  const reducedMotion = useReducedMotion();
  const sceneAgents = useMemo(
    () =>
      agents.map((agent) => {
        const station = SCENE_STATIONS[agent.role];
        return {
          ...agent,
          deskX: station.x,
          deskZ: station.z,
        };
      }),
    [agents],
  );
  const reworkActive = selectedProject ? isReworkPhase(selectedProject) : false;
  const qaAgent = sceneAgents.find((agent) => agent.role === "QA_TESTER");
  const reworkTargets = useMemo(() => {
    if (!reworkActive || !selectedProject) {
      return [];
    }
    return sceneAgents.filter(
      (agent) =>
        (agent.role === "FRONTEND_DEVELOPER" || agent.role === "BACKEND_DEVELOPER") &&
        selectedProject.tasks.some(
          (task) => task.assigneeRole === agent.role && task.status !== "DONE",
        ),
    );
  }, [reworkActive, sceneAgents, selectedProject]);

  useEffect(() => {
    const controls = cameraControls.current;
    if (!controls) {
      return;
    }

    if (cameraView === "WORKFLOW") {
      void controls.setLookAt(1.2, 8.2, 15.8, 1.2, 0.8, -0.2, !reducedMotion);
      return;
    }

    if (cameraView === "AGENT") {
      const agent = sceneAgents.find((item) => item.id === selectedAgentId);
      if (agent) {
        void controls.setLookAt(
          agent.deskX,
          3.3,
          agent.deskZ + 5.2,
          agent.deskX,
          1.1,
          agent.deskZ,
          !reducedMotion,
        );
        return;
      }
    }

    void controls.setLookAt(1.2, 9.4, 17.2, 1.2, 0.7, -0.2, !reducedMotion);
  }, [cameraView, reducedMotion, sceneAgents, selectedAgentId]);

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      performance={{ min: 0.5 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [1.2, 9.4, 17.2], fov: 40, near: 0.1, far: 80 }}
      onPointerMissed={() => onSelectAgent(null)}
    >
      <color attach="background" args={["#0b100f"]} />
      <fog attach="fog" args={["#0b100f", 27, 48]} />
      <hemisphereLight args={["#cfe0d8", "#111716", 0.72]} />
      <ambientLight intensity={0.34} color="#dbe8df" />
      <directionalLight
        castShadow
        position={[-7, 13, 6]}
        intensity={1.35}
        color="#dce8e1"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
      />
      <OfficeRoom
        onOpenArchive={onOpenArchive}
        archiveHighlight={activeDeliveries.some(
          (deliveries) => deliveries[0]?.kind === "ARCHIVE",
        )}
      />
      <MeetingTable />
      {sceneAgents.map((agent) => {
        const deliveries =
          activeDeliveries.find(
            (group) => group[0]?.fromAgentId === agent.id,
          ) ?? [];
        const handoff = deliveries[0];
        const deliveryStops = deliveries.flatMap((delivery) => {
          if (!delivery.toAgentId) {
            return [];
          }
          const target = sceneAgents.find(
            (item) => item.id === delivery.toAgentId,
          );
          return target ? [{ x: target.deskX, z: target.deskZ }] : [];
        });
        const firstStop = deliveryStops[0];

        return (
          <AgentStation
            key={agent.id}
            agent={agent}
            selected={selectedAgentId === agent.id}
            reducedMotion={reducedMotion}
            handoffId={handoff?.id}
            walkDestination={
              handoff?.kind === "ARCHIVE"
                ? { x: ARCHIVE_STATION.x, z: ARCHIVE_STATION.z, toCabinet: true }
                : firstStop
                  ? {
                      x: firstStop.x,
                      z: firstStop.z,
                      extraStops: deliveryStops.slice(1),
                    }
                  : undefined
            }
            completeHandoffIds={deliveries.map((delivery) => delivery.id)}
            reworkAlert={reworkActive && agent.role === "QA_TESTER"}
            bugDelivery={handoff?.kind === "REWORK"}
            fixingBug={isDeveloperFixingBugs(agent.role, selectedProject)}
            onHandoffComplete={onHandoffComplete}
            onSelect={onSelectAgent}
            yaw={SCENE_STATIONS[agent.role].yaw}
            idlePose={SCENE_STATIONS[agent.role].idlePose}
          />
        );
      })}
      {reworkActive && qaAgent && reworkTargets.length > 0 ? (
        <BugMarkers
          reducedMotion={reducedMotion}
          positions={[
            [qaAgent.deskX, 1.78, qaAgent.deskZ + 0.85],
            ...reworkTargets.map(
              (agent) => [agent.deskX, 1.78, agent.deskZ + 0.85] as [number, number, number],
            ),
          ]}
        />
      ) : null}
      <CameraControls
        ref={cameraControls}
        makeDefault
        minDistance={8}
        maxDistance={27}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI / 2.15}
        smoothTime={0.65}
        draggingSmoothTime={0.18}
      />
    </Canvas>
  );
}
