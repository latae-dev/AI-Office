"use client";

import { Html, useCursor } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactElement, type RefObject } from "react";
import { CanvasTexture, SRGBColorSpace, type Group, type Mesh } from "three";
import { roleAccent } from "@/lib/client-api";
import type { IdlePose } from "@/components/office/scene-layout";
import {
  deliveryWaypoints,
} from "@/components/office/delivery-path";
import { deliveryPose, lerp } from "@/components/office/delivery-motion";
import type { AgentDto, AgentRole } from "@/types/office";

interface AgentStationProps {
  agent: AgentDto;
  selected: boolean;
  reducedMotion: boolean;
  handoffId?: string;
  walkDestination?: {
    x: number;
    z: number;
    toCabinet?: boolean;
    extraStops?: Array<{ x: number; z: number }>;
  };
  completeHandoffIds?: string[];
  reworkAlert?: boolean;
  bugDelivery?: boolean;
  fixingBug?: boolean;
  onHandoffComplete: (handoffId: string) => void;
  onSelect: (agentId: string) => void;
  yaw: number;
  idlePose: IdlePose;
}

export function AgentStation({
  agent,
  selected,
  reducedMotion,
  handoffId,
  walkDestination,
  reworkAlert = false,
  bugDelivery = false,
  fixingBug = false,
  completeHandoffIds,
  onHandoffComplete,
  onSelect,
  yaw,
  idlePose,
}: AgentStationProps): ReactElement {
  const t = useTranslations();
  const bodyRef = useRef<Group>(null);
  const packetRef = useRef<Mesh>(null);
  const alertMeshRef = useRef<Mesh>(null);
  const leftLegRef = useRef<Group>(null);
  const rightLegRef = useRef<Group>(null);
  const leftArmRef = useRef<Group>(null);
  const rightArmRef = useRef<Group>(null);
  const handoffStartedAt = useRef<number | null>(null);
  const completedHandoffId = useRef<string | null>(null);
  const playingHandoffId = useRef<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const accent = roleAccent(agent.role);
  const working = agent.status === "WORKING";
  const delivering = Boolean(handoffId && walkDestination);
  const deliveryPath = useMemo(() => {
    if (!walkDestination) {
      return [];
    }
    return deliveryWaypoints(
      { x: agent.deskX, z: agent.deskZ },
      { x: walkDestination.x, z: walkDestination.z },
      walkDestination.toCabinet === true,
      walkDestination.extraStops ?? [],
    );
  }, [agent.deskX, agent.deskZ, walkDestination]);
  useCursor(hovered);

  useFrame(({ clock }) => {
    if (alertMeshRef.current) {
      const pulse = reducedMotion ? 1 : (Math.sin(clock.elapsedTime * 9) + 1) / 2;
      alertMeshRef.current.scale.setScalar(0.75 + pulse * 0.7);
    }

    if (!bodyRef.current) {
      return;
    }

    if (!handoffId) {
      playingHandoffId.current = null;
      handoffStartedAt.current = null;
    }

    if (handoffId && walkDestination && deliveryPath.length > 0) {
      const extraStops = walkDestination.extraStops?.length ?? 0;
      const duration = (reducedMotion ? 7 : 12) + extraStops * (reducedMotion ? 4 : 6);
      if (playingHandoffId.current !== handoffId) {
        playingHandoffId.current = handoffId;
        handoffStartedAt.current = clock.elapsedTime;
        completedHandoffId.current = null;
      }
      if (handoffStartedAt.current === null) {
        handoffStartedAt.current = clock.elapsedTime;
      }

      const phase = Math.min((clock.elapsedTime - handoffStartedAt.current) / duration, 1);
      const sitLocal = { x: 0, z: 0.28 };
      const first = deliveryPath[0];
      const firstLocal = { x: first.x - agent.deskX, z: first.z - agent.deskZ };
      const pose = deliveryPose(
        phase,
        sitLocal,
        firstLocal,
        deliveryPath,
        { x: agent.deskX, z: agent.deskZ },
        yaw,
        clock.elapsedTime,
        reducedMotion,
      );

      bodyRef.current.position.set(pose.x, pose.bob + pose.standAmount * 0.18, pose.z);
      bodyRef.current.rotation.y = pose.heading;
      applySitToStandLimbs(
        leftLegRef.current,
        rightLegRef.current,
        leftArmRef.current,
        rightArmRef.current,
        pose.standAmount,
        pose.stride,
      );
      if (packetRef.current) {
        packetRef.current.scale.setScalar(pose.carryingPacket ? 1 : 0);
      }

      if (phase >= 1 && completedHandoffId.current !== handoffId) {
        bodyRef.current.position.set(0, 0, 0.28);
        bodyRef.current.rotation.y = yaw + Math.PI;
        completedHandoffId.current = handoffId;
        const ids = completeHandoffIds && completeHandoffIds.length > 0 ? completeHandoffIds : [handoffId];
        for (const id of ids) {
          onHandoffComplete(id);
        }
      }
      return;
    }

    if (packetRef.current) {
      packetRef.current.scale.setScalar(0);
    }

    const pose = working ? "sit" : idlePose;
    if (pose === "walk" && !reducedMotion) {
      const time = clock.elapsedTime * 0.55 + yaw;
      const localX = Math.sin(time) * 1.7;
      const localZ = 1.55 + Math.cos(time) * 0.95;
      const worldX = localX * Math.cos(yaw) - localZ * Math.sin(yaw);
      const worldZ = localX * Math.sin(yaw) + localZ * Math.cos(yaw);
      bodyRef.current.position.set(worldX, 0, worldZ);
      bodyRef.current.rotation.y = Math.atan2(
        -Math.sin(time) * Math.cos(yaw) - Math.cos(time) * Math.sin(yaw),
        -Math.sin(time) * Math.sin(yaw) + Math.cos(time) * Math.cos(yaw),
      );
      const stride = Math.sin(clock.elapsedTime * 7.5) * 0.55;
      applyWalkLimbs(leftLegRef.current, rightLegRef.current, leftArmRef.current, rightArmRef.current, stride);
      return;
    }

    if (pose === "stand") {
      const standX = 1.15 * Math.cos(yaw) - 0.95 * Math.sin(yaw);
      const standZ = 1.15 * Math.sin(yaw) + 0.95 * Math.cos(yaw);
      bodyRef.current.position.set(standX, 0, standZ);
      bodyRef.current.rotation.y = yaw + 0.35;
      applyStandLimbs(leftLegRef.current, rightLegRef.current, leftArmRef.current, rightArmRef.current);
      return;
    }

    applySitLimbs(
      leftLegRef.current,
      rightLegRef.current,
      leftArmRef.current,
      rightArmRef.current,
      working && !reducedMotion ? Math.sin(clock.elapsedTime * 10) * 0.16 : 0,
    );
    bodyRef.current.position.set(0, working && !reducedMotion ? Math.sin(clock.elapsedTime * 5.5) * 0.025 : 0, 0.28);
    bodyRef.current.rotation.y = yaw + Math.PI;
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
      {selected || hovered ? (
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.25, 1.75]} />
          <meshBasicMaterial color={accent} transparent opacity={selected ? 0.16 : 0.08} />
        </mesh>
      ) : null}

      <group rotation={[0, yaw, 0]}>
      <mesh position={[0, 0.69, -0.22]} castShadow>
        <boxGeometry args={[1.75, 0.08, 0.86]} />
        <meshStandardMaterial color="#7a543a" roughness={0.62} metalness={0.04} />
      </mesh>
      {[-0.68, 0.68].map((x) => (
        <mesh key={x} position={[x, 0.38, -0.22]} castShadow>
          <boxGeometry args={[0.08, 0.54, 0.58]} />
          <meshStandardMaterial color="#2a3230" metalness={0.28} roughness={0.48} />
        </mesh>
      ))}
      <mesh position={[0, 0.51, 0.57]} castShadow>
        <boxGeometry args={[0.62, 0.1, 0.52]} />
        <meshStandardMaterial color="#1a1f1e" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.92, 0.74]} rotation={[-0.08, 0, 0]} castShadow>
        <boxGeometry args={[0.62, 0.72, 0.08]} />
        <meshStandardMaterial color="#1a1f1e" roughness={0.78} />
      </mesh>
      <group position={[0, 0.96, -0.57]} rotation={[-0.18, 0, 0]}>
        <mesh>
          <boxGeometry args={[1.18, 0.5, 0.03]} />
          <meshStandardMaterial color="#0b0f12" roughness={0.35} metalness={0.25} />
        </mesh>
        <ScreenGraphic
          role={agent.role}
          accent={accent}
          working={working}
          width={1.08}
          height={0.42}
          position={[0, 0, 0.018]}
        />
      </group>
      <mesh position={[0, 0.72, -0.43]}>
        <boxGeometry args={[0.16, 0.22, 0.07]} />
        <meshStandardMaterial color="#2a3230" metalness={0.4} roughness={0.36} />
      </mesh>
      <mesh position={[0, 0.76, -0.08]} rotation={[-0.08, 0, 0]} castShadow>
        <boxGeometry args={[0.62, 0.03, 0.22]} />
        <meshStandardMaterial color="#151a19" roughness={0.55} />
      </mesh>
      <mesh position={[0.72, 0.92, -0.08]}>
        <sphereGeometry args={[0.05, 10, 10]} />
        <meshStandardMaterial color="#f3c6a2" emissive="#f0b48a" emissiveIntensity={2.4} />
      </mesh>
      <pointLight
        position={[0.7, 1.05, -0.05]}
        intensity={working ? 3.1 : 1.8}
        distance={2.6}
        color={reworkAlert || fixingBug ? "#ff4d4d" : "#f0b48a"}
      />
      {reworkAlert || (fixingBug && working) ? (
        <mesh ref={alertMeshRef} position={[0, 1.42, -0.52]}>
          <sphereGeometry args={[0.07, 10, 10]} />
          <meshBasicMaterial color="#ff3b3b" />
        </mesh>
      ) : null}
      <DeskEquipment role={agent.role} accent={accent} working={working} />
      </group>

      <group ref={bodyRef} position={[0, 0, 0.28]} rotation={[0, yaw + Math.PI, 0]}>
        <HumanFigure
          role={agent.role}
          accent={accent}
          working={working || delivering}
          leftLegRef={leftLegRef}
          rightLegRef={rightLegRef}
          leftArmRef={leftArmRef}
          rightArmRef={rightArmRef}
        />
        {working && !delivering ? <RoleProp role={agent.role} accent={accent} /> : null}
        <mesh ref={packetRef} position={[0.28, 1.18, 0.42]} scale={0}>
          <boxGeometry args={[0.42, 0.32, 0.16]} />
          <meshStandardMaterial
            color={bugDelivery ? "#ff8a80" : "#f6d59b"}
            emissive={bugDelivery ? "#ff3b3b" : accent}
            emissiveIntensity={bugDelivery ? 2.4 : 1.8}
            transparent
            opacity={0.9}
          />
        </mesh>
        <Html position={[0, 2.05, 0.08]} center distanceFactor={12}>
          <div
            className={`pointer-events-none min-w-20 rounded-md px-2 py-1 text-center backdrop-blur-sm ${
              selected ? "bg-black/70" : "bg-black/50"
            }`}
          >
            <p className="whitespace-nowrap text-[10px] font-semibold text-white">{agent.name}</p>
            <p className="whitespace-nowrap text-[8px] text-white/65">{t(`roles.${agent.role}`)}</p>
            {agent.currentProjectName && (working || delivering) ? (
              <p className="max-w-[9.5rem] truncate text-[8px] text-white/55">
                {t("hud.workingOnProject", { name: agent.currentProjectName })}
              </p>
            ) : null}
            {delivering ? (
              <p
                className={`whitespace-nowrap text-[8px] font-semibold ${
                  bugDelivery ? "text-red-300" : "text-amber-200"
                }`}
              >
                {t(bugDelivery ? "hud.deliveringBug" : "hud.delivering")}
              </p>
            ) : null}
            {working && !delivering ? (
              <p
                className={`whitespace-nowrap text-[8px] font-semibold ${
                  fixingBug ? "text-red-300" : "text-sky-200"
                }`}
              >
                {t(fixingBug ? "hud.fixingBug" : "hud.building")}
              </p>
            ) : null}
            {fixingBug && !working && !delivering ? (
              <p className="whitespace-nowrap text-[8px] font-semibold text-red-300">
                {t("hud.waitingBugfix")}
              </p>
            ) : null}
            {reworkAlert && !delivering ? (
              <p className="whitespace-nowrap text-[8px] font-semibold text-red-300">
                {t("hud.qaBugAlert")}
              </p>
            ) : null}
          </div>
        </Html>
      </group>
    </group>
  );
}

interface HumanFigureProps {
  role: AgentRole;
  accent: string;
  working: boolean;
  leftLegRef: RefObject<Group | null>;
  rightLegRef: RefObject<Group | null>;
  leftArmRef: RefObject<Group | null>;
  rightArmRef: RefObject<Group | null>;
}

function HumanFigure({
  role,
  accent,
  working,
  leftLegRef,
  rightLegRef,
  leftArmRef,
  rightArmRef,
}: HumanFigureProps): ReactElement {
  const skin = skinToneForRole(role);
  const hair = hairColorForRole(role);
  const pants = pantsColorForRole(role);
  const shirt = working ? accent : shirtColorForRole(role, accent);

  return (
    <group>
      <group ref={leftLegRef} position={[-0.11, 0.5, 0.06]}>
        <mesh position={[0, -0.08, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.42, 6, 12]} />
          <meshStandardMaterial color={pants} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.34, 0.04]} rotation={[0.18, 0, 0]} castShadow>
          <capsuleGeometry args={[0.058, 0.28, 5, 10]} />
          <meshStandardMaterial color={pants} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.5, 0.07]} castShadow>
          <boxGeometry args={[0.12, 0.07, 0.2]} />
          <meshStandardMaterial color="#1a1d22" roughness={0.55} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.11, 0.5, 0.06]}>
        <mesh position={[0, -0.08, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.42, 6, 12]} />
          <meshStandardMaterial color={pants} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.34, 0.04]} rotation={[0.18, 0, 0]} castShadow>
          <capsuleGeometry args={[0.058, 0.28, 5, 10]} />
          <meshStandardMaterial color={pants} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.5, 0.07]} castShadow>
          <boxGeometry args={[0.12, 0.07, 0.2]} />
          <meshStandardMaterial color="#1a1d22" roughness={0.55} />
        </mesh>
      </group>

      <mesh position={[0, 0.86, 0.05]} castShadow>
        <sphereGeometry args={[0.16, 16, 12]} />
        <meshStandardMaterial color={pants} roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.16, 0.05]} castShadow>
        <capsuleGeometry args={[0.16, 0.38, 8, 16]} />
        <meshStandardMaterial color={shirt} roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.34, 0.07]} castShadow>
        <boxGeometry args={[0.3, 0.08, 0.18]} />
        <meshStandardMaterial color={shirt} roughness={0.58} />
      </mesh>
      <mesh position={[0, 1.42, 0.05]} castShadow>
        <cylinderGeometry args={[0.055, 0.07, 0.12, 12]} />
        <meshStandardMaterial color={skin} roughness={0.48} />
      </mesh>

      <group ref={leftArmRef} position={[-0.23, 1.28, 0.04]}>
        <mesh position={[0, -0.16, 0]} castShadow>
          <capsuleGeometry args={[0.048, 0.28, 5, 10]} />
          <meshStandardMaterial color={shirt} roughness={0.62} />
        </mesh>
        <mesh position={[0, -0.34, 0.02]} rotation={[0.2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.04, 0.2, 5, 10]} />
          <meshStandardMaterial color={skin} roughness={0.48} />
        </mesh>
        <mesh position={[0, -0.48, 0.04]} castShadow>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshStandardMaterial color={skin} roughness={0.48} />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.23, 1.28, 0.04]}>
        <mesh position={[0, -0.16, 0]} castShadow>
          <capsuleGeometry args={[0.048, 0.28, 5, 10]} />
          <meshStandardMaterial color={shirt} roughness={0.62} />
        </mesh>
        <mesh position={[0, -0.34, 0.02]} rotation={[0.2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.04, 0.2, 5, 10]} />
          <meshStandardMaterial color={skin} roughness={0.48} />
        </mesh>
        <mesh position={[0, -0.48, 0.04]} castShadow>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshStandardMaterial color={skin} roughness={0.48} />
        </mesh>
      </group>

      <group position={[0, 1.58, 0.08]}>
        <mesh scale={[0.92, 1.08, 0.9]} castShadow>
          <sphereGeometry args={[0.175, 22, 18]} />
          <meshStandardMaterial color={skin} roughness={0.45} />
        </mesh>
        {[-0.13, 0.13].map((x) => (
          <mesh key={x} position={[x, 0.02, 0]} rotation={[0, 0, x > 0 ? -0.35 : 0.35]} castShadow>
            <sphereGeometry args={[0.038, 10, 8]} />
            <meshStandardMaterial color={skin} roughness={0.45} />
          </mesh>
        ))}
        {[-0.055, 0.055].map((x) => (
          <group key={x} position={[x, 0.03, 0.14]}>
            <mesh>
              <sphereGeometry args={[0.032, 10, 8]} />
              <meshStandardMaterial color="#f7f4ef" roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, 0.02]}>
              <sphereGeometry args={[0.016, 8, 8]} />
              <meshStandardMaterial color="#2c241f" roughness={0.35} />
            </mesh>
          </group>
        ))}
        <mesh position={[-0.055, 0.07, 0.145]}>
          <boxGeometry args={[0.045, 0.01, 0.01]} />
          <meshStandardMaterial color={hair} roughness={0.85} />
        </mesh>
        <mesh position={[0.055, 0.07, 0.145]}>
          <boxGeometry args={[0.045, 0.01, 0.01]} />
          <meshStandardMaterial color={hair} roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.01, 0.16]} rotation={[Math.PI / 2.2, 0, 0]}>
          <coneGeometry args={[0.028, 0.055, 8]} />
          <meshStandardMaterial color={skin} roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.07, 0.155]}>
          <boxGeometry args={[0.07, 0.012, 0.012]} />
          <meshStandardMaterial color="#9a5d55" roughness={0.7} />
        </mesh>
        <HairStyle role={role} color={hair} />
      </group>
    </group>
  );
}

function HairStyle({ role, color }: { role: AgentRole; color: string }): ReactElement {
  if (role === "UX_UI_DESIGNER") {
    return (
      <group>
        <mesh position={[0, 0.11, -0.02]} scale={[1.08, 0.62, 1.05]} castShadow>
          <sphereGeometry args={[0.175, 16, 12]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
        <mesh position={[0.16, 0.02, 0.02]} scale={[0.35, 0.7, 0.45]} castShadow>
          <sphereGeometry args={[0.16, 12, 10]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
      </group>
    );
  }
  if (role === "FRONTEND_DEVELOPER") {
    return (
      <mesh position={[0, 0.12, -0.01]} scale={[1.05, 0.72, 1.02]} castShadow>
        <sphereGeometry args={[0.175, 14, 12]} />
        <meshStandardMaterial color={color} roughness={0.92} />
      </mesh>
    );
  }
  if (role === "QA_TESTER") {
    return (
      <mesh position={[0, 0.1, -0.03]} scale={[1.02, 0.5, 1.08]} castShadow>
        <sphereGeometry args={[0.175, 16, 12]} />
        <meshStandardMaterial color={color} roughness={0.88} />
      </mesh>
    );
  }
  return (
    <mesh position={[0, 0.1, -0.02]} scale={[1.02, 0.48, 1.02]} castShadow>
      <sphereGeometry args={[0.175, 16, 12]} />
      <meshStandardMaterial color={color} roughness={0.88} />
    </mesh>
  );
}

function pantsColorForRole(role: AgentRole): string {
  switch (role) {
    case "PRODUCT_MANAGER":
      return "#2b3340";
    case "UX_UI_DESIGNER":
      return "#3a3344";
    case "ARCHITECT":
      return "#2a3036";
    case "FRONTEND_DEVELOPER":
      return "#243044";
    case "BACKEND_DEVELOPER":
      return "#1f2928";
    case "QA_TESTER":
      return "#2e3a32";
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

function shirtColorForRole(role: AgentRole, accent: string): string {
  return role === "ARCHITECT" || role === "PRODUCT_MANAGER" ? "#e8e4dc" : accent;
}

interface RolePropProps {
  role: AgentRole;
  accent: string;
}

interface DeskEquipmentProps {
  role: AgentRole;
  accent: string;
  working: boolean;
}

function applyWalkLimbs(
  leftLeg: Group | null,
  rightLeg: Group | null,
  leftArm: Group | null,
  rightArm: Group | null,
  stride: number,
): void {
  if (leftLeg) {
    leftLeg.position.set(-0.11, 0.5, 0.06);
    leftLeg.rotation.x = stride;
  }
  if (rightLeg) {
    rightLeg.position.set(0.11, 0.5, 0.06);
    rightLeg.rotation.x = -stride;
  }
  if (leftArm) {
    leftArm.position.set(-0.23, 1.28, 0.04);
    leftArm.rotation.set(stride * 0.65, 0, -0.12);
  }
  if (rightArm) {
    rightArm.position.set(0.23, 1.28, 0.04);
    rightArm.rotation.set(-stride * 0.65, 0, 0.12);
  }
}

function applyStandLimbs(
  leftLeg: Group | null,
  rightLeg: Group | null,
  leftArm: Group | null,
  rightArm: Group | null,
): void {
  if (leftLeg) {
    leftLeg.position.set(-0.11, 0.5, 0.06);
    leftLeg.rotation.x = 0.03;
  }
  if (rightLeg) {
    rightLeg.position.set(0.11, 0.5, 0.06);
    rightLeg.rotation.x = -0.03;
  }
  if (leftArm) {
    leftArm.position.set(-0.23, 1.28, 0.04);
    leftArm.rotation.set(0.08, 0, -0.18);
  }
  if (rightArm) {
    rightArm.position.set(0.23, 1.28, 0.04);
    rightArm.rotation.set(0.12, 0, 0.2);
  }
}

function applySitLimbs(
  leftLeg: Group | null,
  rightLeg: Group | null,
  leftArm: Group | null,
  rightArm: Group | null,
  typing: number,
): void {
  if (leftLeg) {
    leftLeg.position.set(-0.11, 0.52, 0.22);
    leftLeg.rotation.x = -1.22;
  }
  if (rightLeg) {
    rightLeg.position.set(0.11, 0.52, 0.22);
    rightLeg.rotation.x = -1.22;
  }
  if (leftArm) {
    leftArm.position.set(-0.23, 1.22, 0.14);
    leftArm.rotation.set(-0.92 + typing, 0, -0.08);
  }
  if (rightArm) {
    rightArm.position.set(0.23, 1.22, 0.14);
    rightArm.rotation.set(-0.92 - typing, 0, 0.08);
  }
}

function DeskEquipment({
  role,
  accent,
  working,
}: DeskEquipmentProps): ReactElement {
  if (role === "FRONTEND_DEVELOPER" || role === "BACKEND_DEVELOPER") {
    return (
      <group>
        <group position={[0.7, 1.04, -0.43]} rotation={[-0.16, -0.28, 0]}>
          <mesh>
            <boxGeometry args={[0.48, 0.4, 0.035]} />
            <meshStandardMaterial color="#111817" roughness={0.4} />
          </mesh>
          <ScreenGraphic
            role={role}
            accent={accent}
            working={working}
            width={0.42}
            height={0.34}
            position={[0, 0, 0.02]}
          />
        </group>
        <mesh position={[0.66, 0.79, -0.34]}>
          <boxGeometry args={[0.08, 0.3, 0.07]} />
          <meshStandardMaterial color="#424c49" metalness={0.48} roughness={0.36} />
        </mesh>
      </group>
    );
  }

  if (role === "UX_UI_DESIGNER") {
    return (
      <group position={[-0.58, 0.79, -0.08]} rotation={[-Math.PI / 2, 0, 0.08]}>
        <mesh>
          <boxGeometry args={[0.42, 0.3, 0.025]} />
          <meshStandardMaterial color="#d8d2c5" roughness={0.58} />
        </mesh>
        <mesh position={[0.04, 0, 0.022]} rotation={[0, 0, -0.35]}>
          <boxGeometry args={[0.025, 0.34, 0.018]} />
          <meshBasicMaterial color={accent} />
        </mesh>
      </group>
    );
  }

  if (role === "ARCHITECT") {
    return (
      <mesh position={[-0.58, 0.785, -0.1]} rotation={[-Math.PI / 2, 0, 0.04]}>
        <boxGeometry args={[0.42, 0.32, 0.025]} />
        <meshStandardMaterial color="#527b84" roughness={0.68} />
      </mesh>
    );
  }

  return (
    <group position={[-0.62, 0.84, -0.08]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.09, 0.08, 0.16, 12]} />
        <meshStandardMaterial color={role === "QA_TESTER" ? "#677b6a" : "#72594a"} roughness={0.7} />
      </mesh>
      <mesh position={[0.1, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.055, 0.014, 6, 12, Math.PI * 1.55]} />
        <meshStandardMaterial color={role === "QA_TESTER" ? "#677b6a" : "#72594a"} roughness={0.7} />
      </mesh>
    </group>
  );
}

function RoleProp({ role, accent }: RolePropProps): ReactElement {
  switch (role) {
    case "PRODUCT_MANAGER":
      return (
        <group position={[0.42, 1.16, 0.42]} rotation={[0.08, -0.25, -0.12]}>
          <mesh castShadow>
            <boxGeometry args={[0.36, 0.48, 0.045]} />
            <meshStandardMaterial color="#3f4543" roughness={0.38} metalness={0.45} />
          </mesh>
          <mesh position={[0, 0, 0.026]}>
            <planeGeometry args={[0.29, 0.39]} />
            <meshBasicMaterial color={accent} transparent opacity={0.72} />
          </mesh>
        </group>
      );
    case "UX_UI_DESIGNER":
      return (
        <group position={[0.43, 1.18, 0.43]}>
          <mesh rotation={[0, 0, -0.5]} castShadow>
            <cylinderGeometry args={[0.025, 0.025, 0.55, 8]} />
            <meshStandardMaterial color="#f4e7d2" roughness={0.35} />
          </mesh>
          {[-0.13, 0, 0.13].map((x, index) => (
            <mesh key={x} position={[x, -0.3, 0]}>
              <boxGeometry args={[0.09, 0.09, 0.035]} />
              <meshBasicMaterial
                color={index === 0 ? "#f472b6" : index === 1 ? "#f5b942" : "#74b9a3"}
              />
            </mesh>
          ))}
        </group>
      );
    case "ARCHITECT":
      return (
        <group position={[0.44, 1.16, 0.43]} rotation={[0.12, -0.18, -0.1]}>
          <mesh castShadow>
            <boxGeometry args={[0.5, 0.4, 0.035]} />
            <meshStandardMaterial color="#6f9aaa" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0, 0.022]}>
            <boxGeometry args={[0.32, 0.018, 0.012]} />
            <meshBasicMaterial color="#e8f3ed" />
          </mesh>
          <mesh position={[-0.1, -0.09, 0.022]} rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[0.19, 0.018, 0.012]} />
            <meshBasicMaterial color="#e8f3ed" />
          </mesh>
        </group>
      );
    case "FRONTEND_DEVELOPER":
      return (
        <group position={[0.43, 1.18, 0.43]} rotation={[0.04, -0.2, -0.08]}>
          <mesh castShadow>
            <boxGeometry args={[0.5, 0.38, 0.04]} />
            <meshStandardMaterial color="#313b3a" roughness={0.42} metalness={0.35} />
          </mesh>
          {[-0.09, 0, 0.09].map((y, index) => (
            <mesh key={y} position={[-0.04 + index * 0.03, y, 0.024]}>
              <boxGeometry args={[0.29 - index * 0.05, 0.018, 0.012]} />
              <meshBasicMaterial color={index === 1 ? accent : "#dbe8dc"} />
            </mesh>
          ))}
        </group>
      );
    case "BACKEND_DEVELOPER":
      return (
        <group position={[0.43, 1.17, 0.43]} rotation={[0.04, -0.22, -0.08]}>
          <mesh castShadow>
            <boxGeometry args={[0.4, 0.5, 0.11]} />
            <meshStandardMaterial color="#414846" roughness={0.4} metalness={0.42} />
          </mesh>
          {[-0.14, 0, 0.14].map((y) => (
            <group key={y} position={[0, y, 0.062]}>
              <mesh>
                <boxGeometry args={[0.29, 0.055, 0.018]} />
                <meshBasicMaterial color="#252d2b" />
              </mesh>
              <mesh position={[0.13, 0, 0.012]}>
                <sphereGeometry args={[0.018, 8, 8]} />
                <meshBasicMaterial color={accent} />
              </mesh>
            </group>
          ))}
        </group>
      );
    case "QA_TESTER":
      return (
        <group position={[0.42, 1.15, 0.43]} rotation={[0.08, -0.2, -0.1]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.5, 0.045]} />
            <meshStandardMaterial color="#dbc79f" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.25, 0.035]}>
            <boxGeometry args={[0.17, 0.07, 0.025]} />
            <meshStandardMaterial color="#6a716d" metalness={0.4} roughness={0.42} />
          </mesh>
          {[-0.1, 0, 0.1].map((y) => (
            <mesh key={y} position={[0.02, y, 0.03]}>
              <boxGeometry args={[0.22, 0.018, 0.012]} />
              <meshBasicMaterial color={y === 0.1 ? accent : "#7a6d58"} />
            </mesh>
          ))}
        </group>
      );
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

function skinToneForRole(role: AgentRole): string {
  switch (role) {
    case "PRODUCT_MANAGER":
      return "#d6a47b";
    case "UX_UI_DESIGNER":
      return "#f0c7a5";
    case "ARCHITECT":
      return "#b97958";
    case "FRONTEND_DEVELOPER":
      return "#e3b38d";
    case "BACKEND_DEVELOPER":
      return "#8f5c45";
    case "QA_TESTER":
      return "#c98f68";
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

function hairColorForRole(role: AgentRole): string {
  switch (role) {
    case "PRODUCT_MANAGER":
      return "#342a25";
    case "UX_UI_DESIGNER":
      return "#8a563b";
    case "ARCHITECT":
      return "#242729";
    case "FRONTEND_DEVELOPER":
      return "#5a3d2e";
    case "BACKEND_DEVELOPER":
      return "#17191b";
    case "QA_TESTER":
      return "#4a332b";
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

interface ScreenGraphicProps {
  role: AgentRole;
  accent: string;
  working: boolean;
  width: number;
  height: number;
  position: [number, number, number];
}

function ScreenGraphic({
  role,
  accent,
  working,
  width,
  height,
  position,
}: ScreenGraphicProps): ReactElement {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    drawMonitorGraphic(canvas, role, accent, working);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  }, [accent, role, working]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <mesh position={position}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function drawMonitorGraphic(
  canvas: HTMLCanvasElement,
  role: AgentRole,
  accent: string,
  working: boolean,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const width = canvas.width;
  const height = canvas.height;
  ctx.fillStyle = working ? "#08131c" : "#070b10";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#141c24";
  ctx.fillRect(0, 0, width, 34);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 5);
  ctx.fillStyle = working ? "#d7e6ee" : "#8ea3af";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText(screenTitle(role), 16, 25);

  if (working) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(width - 22, 17, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  switch (role) {
    case "PRODUCT_MANAGER":
      drawCards(ctx, accent, working);
      break;
    case "UX_UI_DESIGNER":
      drawWireframes(ctx, accent);
      break;
    case "ARCHITECT":
      drawDiagram(ctx, accent);
      break;
    case "FRONTEND_DEVELOPER":
      drawCode(ctx, accent, working);
      break;
    case "BACKEND_DEVELOPER":
      drawApiRows(ctx, accent, working);
      break;
    case "QA_TESTER":
      drawChecklist(ctx, accent, working);
      break;
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

function screenTitle(role: AgentRole): string {
  switch (role) {
    case "PRODUCT_MANAGER":
      return "SPEC BOARD";
    case "UX_UI_DESIGNER":
      return "UI WIREFRAME";
    case "ARCHITECT":
      return "SYSTEM MAP";
    case "FRONTEND_DEVELOPER":
      return "APP.TSX";
    case "BACKEND_DEVELOPER":
      return "API MONITOR";
    case "QA_TESTER":
      return "QA REPORT";
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

function drawCards(ctx: CanvasRenderingContext2D, accent: string, working: boolean): void {
  const cards = [0.82, 0.55, 0.34];
  cards.forEach((value, index) => {
    const x = 22 + index * 160;
    roundedRect(ctx, x, 56, 140, 170, 12);
    ctx.fillStyle = "#101820";
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(x, 56, 140, 8);
    ctx.fillStyle = "#6f8490";
    ctx.fillRect(x + 16, 82, 108, 10);
    ctx.fillRect(x + 16, 102, 84, 8);
    ctx.fillStyle = working ? accent : "#2a3944";
    ctx.fillRect(x + 16, 188, 108 * value, 10);
  });
}

function drawWireframes(ctx: CanvasRenderingContext2D, accent: string): void {
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundedRect(ctx, 28, 58, 210, 160, 10);
  ctx.stroke();
  ctx.strokeRect(48, 78, 170, 28);
  ctx.strokeRect(48, 120, 78, 78);
  ctx.strokeRect(140, 120, 78, 78);
  ["#f472b6", accent, "#f5b942"].forEach((color, index) => {
    ctx.fillStyle = color;
    ctx.fillRect(270 + index * 70, 86, 54, 54);
  });
  ctx.fillStyle = "#24313a";
  ctx.fillRect(270, 168, 194, 48);
}

function drawDiagram(ctx: CanvasRenderingContext2D, accent: string): void {
  const boxes: Array<[number, number]> = [
    [40, 70],
    [210, 70],
    [380, 70],
    [125, 160],
    [295, 160],
  ];
  ctx.strokeStyle = "#3d5562";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(100, 100);
  ctx.lineTo(210, 100);
  ctx.lineTo(380, 100);
  ctx.moveTo(270, 100);
  ctx.lineTo(185, 160);
  ctx.lineTo(355, 160);
  ctx.stroke();
  boxes.forEach(([x, y], index) => {
    roundedRect(ctx, x, y, 90, 48, 8);
    ctx.fillStyle = index === 2 ? accent : "#13202a";
    ctx.fill();
  });
}

function drawCode(ctx: CanvasRenderingContext2D, accent: string, working: boolean): void {
  const widths = [220, 160, 280, 120, 240, 180, 300, 90];
  widths.forEach((lineWidth, index) => {
    ctx.fillStyle = index % 3 === 0 ? accent : index % 2 === 0 ? "#4ade80" : "#64748b";
    ctx.globalAlpha = working ? 1 : 0.75;
    ctx.fillRect(28, 58 + index * 22, lineWidth, 10);
  });
  ctx.globalAlpha = 1;
}

function drawApiRows(ctx: CanvasRenderingContext2D, accent: string, working: boolean): void {
  const rows = ["GET /projects", "POST /runs", "GET /office"];
  rows.forEach((label, index) => {
    const y = 62 + index * 58;
    roundedRect(ctx, 24, y, 464, 46, 8);
    ctx.fillStyle = "#101820";
    ctx.fill();
    ctx.fillStyle = working && index === 1 ? accent : "#22c55e";
    ctx.beginPath();
    ctx.arc(48, y + 23, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c5d4dc";
    ctx.font = "18px sans-serif";
    ctx.fillText(label, 70, y + 30);
  });
}

function drawChecklist(ctx: CanvasRenderingContext2D, accent: string, working: boolean): void {
  const items = [true, true, false, working];
  items.forEach((done, index) => {
    const y = 58 + index * 44;
    ctx.strokeStyle = done ? accent : "#3d4c56";
    ctx.lineWidth = 3;
    ctx.strokeRect(28, y, 24, 24);
    if (done) {
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(32, y + 13);
      ctx.lineTo(38, y + 20);
      ctx.lineTo(50, y + 6);
      ctx.stroke();
    }
    ctx.fillStyle = "#6f8490";
    ctx.fillRect(66, y + 6, 280, 12);
  });
  ctx.fillStyle = working ? accent : "#22c55e";
  ctx.fillRect(370, 70, 18, 150);
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function applySitToStandLimbs(
  leftLeg: Group | null,
  rightLeg: Group | null,
  leftArm: Group | null,
  rightArm: Group | null,
  standAmount: number,
  stride: number,
): void {
  const t = standAmount;
  if (leftLeg) {
    leftLeg.position.set(-0.11, lerp(0.52, 0.5, t), lerp(0.22, 0.06, t));
    leftLeg.rotation.x = lerp(-1.22, 0.03 + stride, t);
  }
  if (rightLeg) {
    rightLeg.position.set(0.11, lerp(0.52, 0.5, t), lerp(0.22, 0.06, t));
    rightLeg.rotation.x = lerp(-1.22, -0.03 - stride, t);
  }
  if (leftArm) {
    leftArm.position.set(-0.23, lerp(1.22, 1.28, t), lerp(0.14, 0.04, t));
    leftArm.rotation.set(lerp(-0.92, stride * 0.65, t), 0, lerp(-0.08, -0.12, t));
  }
  if (rightArm) {
    rightArm.position.set(0.23, lerp(1.22, 1.28, t), lerp(0.14, 0.04, t));
    rightArm.rotation.set(lerp(-0.92, -stride * 0.65, t), 0, lerp(0.08, 0.12, t));
  }
}
