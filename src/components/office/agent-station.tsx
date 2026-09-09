"use client";

import { Html, useCursor } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import type { Group, Mesh } from "three";
import { roleAccent, statusColor } from "@/lib/client-api";
import type { AgentDto } from "@/types/office";

interface AgentStationProps {
  agent: AgentDto;
  selected: boolean;
  reducedMotion: boolean;
  handoffId?: string;
  handoffTarget?: AgentDto;
  onHandoffComplete: (handoffId: string) => void;
  onSelect: (agentId: string) => void;
}

export function AgentStation({
  agent,
  selected,
  reducedMotion,
  handoffId,
  handoffTarget,
  onHandoffComplete,
  onSelect,
}: AgentStationProps): ReactElement {
  const t = useTranslations();
  const bodyRef = useRef<Group>(null);
  const packetRef = useRef<Mesh>(null);
  const leftLegRef = useRef<Mesh>(null);
  const rightLegRef = useRef<Mesh>(null);
  const handoffStartedAt = useRef<number | null>(null);
  const completedHandoffId = useRef<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const accent = roleAccent(agent.role);
  const light = statusColor(agent.status);
  const working = agent.status === "WORKING";
  useCursor(hovered);

  const screenEmissive = useMemo(() => (working ? accent : "#1e293b"), [working, accent]);

  useEffect(() => {
    handoffStartedAt.current = null;
    completedHandoffId.current = null;
  }, [handoffId]);

  useFrame(({ clock }, delta) => {
    if (!bodyRef.current) {
      return;
    }

    if (handoffId && handoffTarget) {
      if (handoffStartedAt.current === null) {
        handoffStartedAt.current = clock.elapsedTime;
      }

      const phase = Math.min((clock.elapsedTime - handoffStartedAt.current) / 7, 1);
      const targetX = handoffTarget.deskX - agent.deskX;
      const targetZ = handoffTarget.deskZ - agent.deskZ + 0.28;
      const distance = Math.hypot(targetX, targetZ - 0.28) || 1;
      const curveOffset = Math.min(distance * 0.24, 1.8);
      const controlX = targetX / 2 - ((targetZ - 0.28) / distance) * curveOffset;
      const controlZ = (targetZ + 0.28) / 2 + (targetX / distance) * curveOffset;

      let pathProgress = 0;
      let carryingPacket = true;
      if (phase < 0.1) {
        pathProgress = 0;
      } else if (phase < 0.48) {
        pathProgress = smoothStep((phase - 0.1) / 0.38);
      } else if (phase < 0.62) {
        pathProgress = 1;
        carryingPacket = phase < 0.55;
      } else if (phase < 0.95) {
        pathProgress = 1 - smoothStep((phase - 0.62) / 0.33);
        carryingPacket = false;
      }

      const inverse = 1 - pathProgress;
      const x =
        2 * inverse * pathProgress * controlX + pathProgress * pathProgress * targetX;
      const z =
        inverse * inverse * 0.28 +
        2 * inverse * pathProgress * controlZ +
        pathProgress * pathProgress * targetZ;
      bodyRef.current.position.set(
        x,
        reducedMotion ? 0 : Math.abs(Math.sin(clock.elapsedTime * 8)) * 0.07,
        z,
      );
      const stride = reducedMotion ? 0 : Math.sin(clock.elapsedTime * 8) * 0.55;
      if (leftLegRef.current) {
        leftLegRef.current.rotation.x = stride;
      }
      if (rightLegRef.current) {
        rightLegRef.current.rotation.x = -stride;
      }

      if (!reducedMotion && phase >= 0.1 && phase < 0.95) {
        const facingProgress = pathProgress < 0.995 ? pathProgress + 0.005 : pathProgress - 0.005;
        const facingX =
          2 * (1 - facingProgress) * facingProgress * controlX +
          facingProgress * facingProgress * targetX;
        const facingZ =
          (1 - facingProgress) * (1 - facingProgress) * 0.28 +
          2 * (1 - facingProgress) * facingProgress * controlZ +
          facingProgress * facingProgress * targetZ;
        bodyRef.current.rotation.y = Math.atan2(facingX - x, facingZ - z);
      }

      if (packetRef.current) {
        packetRef.current.scale.setScalar(carryingPacket ? 1 : 0);
      }

      if (phase >= 1 && completedHandoffId.current !== handoffId) {
        bodyRef.current.position.set(0, 0, 0.28);
        bodyRef.current.rotation.y = 0;
        completedHandoffId.current = handoffId;
        onHandoffComplete(handoffId);
      }
      return;
    }

    if (packetRef.current) {
      packetRef.current.scale.setScalar(0);
    }
    if (leftLegRef.current) {
      leftLegRef.current.rotation.x *= 0.8;
    }
    if (rightLegRef.current) {
      rightLegRef.current.rotation.x *= 0.8;
    }
    if (working && !reducedMotion) {
      bodyRef.current.position.y = Math.sin(clock.elapsedTime * 5.5) * 0.04;
      bodyRef.current.rotation.y += delta * 0.4;
    } else {
      bodyRef.current.position.y = 0;
      bodyRef.current.rotation.y *= 0.9;
    }
  });

  return (
    <group
      position={[agent.deskX, agent.deskY, agent.deskZ]}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(agent.id);
      }}
    >
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.22, 1.35, 0.28, 32]} />
        <meshStandardMaterial color="#091225" roughness={0.28} metalness={0.82} />
      </mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.05, selected ? 0.055 : 0.025, 8, 48]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={selected || hovered ? 3 : 1.2}
          transparent
          opacity={selected || hovered ? 1 : 0.55}
        />
      </mesh>

      <mesh position={[0, 0.69, -0.22]} castShadow>
        <boxGeometry args={[1.75, 0.12, 0.86]} />
        <meshPhysicalMaterial
          color="#0b172a"
          roughness={0.16}
          metalness={0.72}
          clearcoat={0.8}
          clearcoatRoughness={0.15}
        />
      </mesh>
      {[-0.68, 0.68].map((x) => (
        <mesh key={x} position={[x, 0.43, -0.22]} castShadow>
          <boxGeometry args={[0.12, 0.48, 0.58]} />
          <meshStandardMaterial color="#16243a" metalness={0.75} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 0.51, 0.57]} castShadow>
        <boxGeometry args={[0.72, 0.12, 0.56]} />
        <meshStandardMaterial color="#101b2e" metalness={0.62} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.86, 0.8]} rotation={[-0.12, 0, 0]} castShadow>
        <boxGeometry args={[0.72, 0.62, 0.1]} />
        <meshStandardMaterial color="#101b2e" metalness={0.62} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.96, -0.57]} rotation={[-0.22, 0, 0]}>
        <boxGeometry args={[1.3, 0.55, 0.035]} />
        <meshStandardMaterial
          color="#06111f"
          emissive={screenEmissive}
          emissiveIntensity={working ? 1.6 : 0.35}
          transparent
          opacity={0.92}
        />
      </mesh>
      <mesh position={[0, 0.72, -0.43]}>
        <boxGeometry args={[0.22, 0.25, 0.08]} />
        <meshStandardMaterial color="#253550" metalness={0.8} />
      </mesh>

      <group ref={bodyRef} position={[0, 0, 0.28]}>
        <mesh ref={leftLegRef} position={[-0.13, 0.46, 0.18]} castShadow>
          <capsuleGeometry args={[0.07, 0.3, 4, 10]} />
          <meshStandardMaterial color="#17243a" metalness={0.68} roughness={0.28} />
        </mesh>
        <mesh ref={rightLegRef} position={[0.13, 0.46, 0.18]} castShadow>
          <capsuleGeometry args={[0.07, 0.3, 4, 10]} />
          <meshStandardMaterial color="#17243a" metalness={0.68} roughness={0.28} />
        </mesh>
        <mesh position={[0, 1.08, 0.18]} castShadow>
          <capsuleGeometry args={[0.24, 0.56, 6, 16]} />
          <meshStandardMaterial
            color="#111c31"
            emissive={accent}
            emissiveIntensity={working ? 0.45 : 0.16}
            roughness={0.24}
            metalness={0.68}
          />
        </mesh>
        <mesh position={[0, 1.58, 0.18]} castShadow>
          <sphereGeometry args={[0.27, 20, 20]} />
          <meshStandardMaterial color="#dbeafe" roughness={0.18} metalness={0.55} />
        </mesh>
        <mesh position={[0, 1.59, 0.42]}>
          <boxGeometry args={[0.29, 0.065, 0.025]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={3.5} />
        </mesh>
        <mesh position={[0, 1.92, 0.18]}>
          <cylinderGeometry args={[0.055, 0.055, 0.26, 12]} />
          <meshStandardMaterial color="#64748b" metalness={0.9} />
        </mesh>
        <mesh position={[0, 2.08, 0.18]}>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color={light} emissive={light} emissiveIntensity={3.5} />
        </mesh>
        <mesh ref={packetRef} position={[0, 1.2, 0.62]} scale={0}>
          <boxGeometry args={[0.28, 0.2, 0.12]} />
          <meshStandardMaterial
            color="#a5f3fc"
            emissive={accent}
            emissiveIntensity={3}
            transparent
            opacity={0.9}
          />
        </mesh>
        <Html position={[0, 2.55, 0.1]} center distanceFactor={10}>
          <div
            className={`pointer-events-none min-w-28 rounded-xl border px-3 py-1.5 text-center shadow-2xl backdrop-blur-md ${
              selected
                ? "border-cyan-300/50 bg-cyan-950/80"
                : "border-white/10 bg-slate-950/80"
            }`}
          >
            <p className="whitespace-nowrap text-[11px] font-bold tracking-wide text-white">
              {agent.name}
            </p>
            <p className="whitespace-nowrap text-[9px] text-cyan-100/80">
              {t(`roles.${agent.role}`)}
            </p>
            <p className="max-w-40 truncate text-[9px]" style={{ color: light }}>
              {agent.currentTaskTitle ?? t(`status.${agent.status}`)}
            </p>
          </div>
        </Html>
      </group>

      {working ? (
        <mesh position={[0, 2.3, 0.46]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.26, 0.018, 8, 32]} />
          <meshBasicMaterial color={light} transparent opacity={0.75} />
        </mesh>
      ) : null}

    </group>
  );
}

function smoothStep(value: number): number {
  const clamped = Math.min(Math.max(value, 0), 1);
  return clamped * clamped * (3 - 2 * clamped);
}
