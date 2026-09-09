"use client";

import { useEffect, useRef, type ReactElement } from "react";

import {
  CameraControls,
  Stars,
  type CameraControls as CameraControlsApi,
} from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { AgentStation } from "@/components/office/agent-station";
import { HandoffPath } from "@/components/office/handoff-path";
import { HolographicCore } from "@/components/office/holographic-core";
import { OfficeRoom } from "@/components/office/office-room";
import { WorkflowPipeline } from "@/components/office/workflow-pipeline";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import type {
  AgentDto,
  AgentHandoff,
  CameraView,
  WorkflowStage,
} from "@/types/office";

interface OfficeCanvasProps {
  agents: AgentDto[];
  currentStage: WorkflowStage | null;
  selectedAgentId: string | null;
  cameraView: CameraView;
  activeHandoff: AgentHandoff | null;
  onHandoffComplete: (handoffId: string) => void;
  onSelectAgent: (agentId: string | null) => void;
}

export function OfficeCanvas({
  agents,
  currentStage,
  selectedAgentId,
  cameraView,
  activeHandoff,
  onHandoffComplete,
  onSelectAgent,
}: OfficeCanvasProps): ReactElement {
  const cameraControls = useRef<CameraControlsApi>(null);
  const reducedMotion = useReducedMotion();
  const handoffFromAgent = activeHandoff
    ? agents.find((agent) => agent.id === activeHandoff.fromAgentId)
    : undefined;
  const handoffToAgent = activeHandoff
    ? agents.find((agent) => agent.id === activeHandoff.toAgentId)
    : undefined;

  useEffect(() => {
    const controls = cameraControls.current;
    if (!controls) {
      return;
    }

    if (handoffFromAgent && handoffToAgent) {
      const midpointX = (handoffFromAgent.deskX + handoffToAgent.deskX) / 2;
      const midpointZ = (handoffFromAgent.deskZ + handoffToAgent.deskZ) / 2;
      void controls.setLookAt(
        midpointX,
        11.5,
        midpointZ + 13,
        midpointX,
        0.7,
        midpointZ,
        !reducedMotion,
      );
      return;
    }

    if (cameraView === "WORKFLOW") {
      void controls.setLookAt(0, 8.5, 10.5, 0, 0.55, 1.2, !reducedMotion);
      return;
    }

    if (cameraView === "AGENT") {
      const agent = agents.find((item) => item.id === selectedAgentId);
      if (agent) {
        void controls.setLookAt(
          agent.deskX,
          4.2,
          agent.deskZ + 6,
          agent.deskX,
          1.05,
          agent.deskZ,
          !reducedMotion,
        );
        return;
      }
    }

    void controls.setLookAt(0, 14.5, 19, 0, 0.4, 0.8, !reducedMotion);
  }, [
    agents,
    cameraView,
    handoffFromAgent,
    handoffToAgent,
    reducedMotion,
    selectedAgentId,
  ]);

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      performance={{ min: 0.5 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 14.5, 19], fov: 39, near: 0.1, far: 80 }}
      onPointerMissed={() => onSelectAgent(null)}
    >
      <color attach="background" args={["#02040c"]} />
      <fog attach="fog" args={["#02040c", 24, 46]} />
      <Stars
        radius={38}
        depth={14}
        count={500}
        factor={1.8}
        fade
        speed={reducedMotion ? 0 : 0.25}
      />
      <ambientLight intensity={0.28} color="#bfdbfe" />
      <directionalLight
        castShadow
        position={[8, 14, 6]}
        intensity={1.15}
        color="#dbeafe"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <OfficeRoom />
      <HolographicCore reducedMotion={reducedMotion} />
      <WorkflowPipeline currentStage={currentStage} />
      {handoffFromAgent && handoffToAgent ? (
        <HandoffPath from={handoffFromAgent} to={handoffToAgent} />
      ) : null}
      {agents.map((agent) => (
        <AgentStation
          key={agent.id}
          agent={agent}
          selected={selectedAgentId === agent.id}
          reducedMotion={reducedMotion}
          handoffId={
            activeHandoff?.fromAgentId === agent.id ? activeHandoff.id : undefined
          }
          handoffTarget={
            activeHandoff?.fromAgentId === agent.id ? handoffToAgent : undefined
          }
          onHandoffComplete={onHandoffComplete}
          onSelect={onSelectAgent}
        />
      ))}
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
