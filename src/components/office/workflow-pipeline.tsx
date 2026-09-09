"use client";

import type { ReactElement } from "react";
import { Html } from "@react-three/drei";
import { useTranslations } from "next-intl";
import { STAGE_ORDER } from "@/domain/workflow";
import type { WorkflowStage } from "@/types/office";

interface WorkflowPipelineProps {
  currentStage: WorkflowStage | null;
}

const STAGE_COLORS: Record<WorkflowStage, string> = {
  INTAKE: "#94a3b8",
  SPECIFICATION: "#a78bfa",
  DESIGN: "#f472b6",
  ARCHITECTURE: "#22d3ee",
  DEVELOPMENT: "#60a5fa",
  QA: "#4ade80",
  DONE: "#facc15",
};

export function WorkflowPipeline({ currentStage }: WorkflowPipelineProps): ReactElement {
  const t = useTranslations();
  const currentIndex = currentStage ? STAGE_ORDER.indexOf(currentStage) : -1;

  return (
    <group position={[0, 0, 1.2]}>
      <mesh position={[0, 0.44, 0]} receiveShadow>
        <boxGeometry args={[9.2, 0.22, 1.55]} />
        <meshPhysicalMaterial
          color="#081427"
          metalness={0.78}
          roughness={0.17}
          clearcoat={0.7}
          clearcoatRoughness={0.12}
        />
      </mesh>
      <mesh position={[0, 0.57, 0]}>
        <boxGeometry args={[8.85, 0.018, 1.25]} />
        <meshBasicMaterial color="#0e7490" transparent opacity={0.28} />
      </mesh>
      {STAGE_ORDER.map((stage, index) => {
        const x = -3.6 + index * 1.2;
        const active = currentIndex >= index;
        const current = currentStage === stage;
        const color = STAGE_COLORS[stage];
        return (
          <group key={stage} position={[x, 0.7, 0]}>
            {index < STAGE_ORDER.length - 1 ? (
              <mesh position={[0.6, -0.03, 0]}>
                <boxGeometry args={[0.72, 0.035, 0.055]} />
                <meshStandardMaterial
                  color={currentIndex > index ? color : "#1e3a4f"}
                  emissive={currentIndex > index ? color : "#000000"}
                  emissiveIntensity={0.8}
                />
              </mesh>
            ) : null}
            <mesh castShadow>
              <cylinderGeometry args={[0.38, 0.46, current ? 0.28 : 0.18, 6]} />
              <meshStandardMaterial
                color={active ? color : "#334155"}
                emissive={active ? color : "#000000"}
                emissiveIntensity={current ? 2.2 : active ? 0.6 : 0}
                metalness={0.52}
                roughness={0.26}
              />
            </mesh>
            {current ? (
              <>
                <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.49, 0.025, 8, 32]} />
                  <meshBasicMaterial color={color} transparent opacity={0.85} />
                </mesh>
                <mesh position={[0, 0.76, 0]}>
                  <cylinderGeometry args={[0.025, 0.12, 1.25, 12]} />
                  <meshBasicMaterial color={color} transparent opacity={0.2} />
                </mesh>
              </>
            ) : null}
            <Html position={[0, 0.42, 0]} center distanceFactor={12}>
              <p
                className={`pointer-events-none whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur ${
                  current
                    ? "border-cyan-300/40 bg-cyan-950/80 text-white"
                    : "border-white/5 bg-slate-950/70 text-slate-300"
                }`}
              >
                {t(`stages.${stage}`)}
              </p>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
