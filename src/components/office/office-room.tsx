"use client";

import { Html, useCursor } from "@react-three/drei";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";

import { ARCHIVE_STATION } from "@/components/office/scene-layout";

interface OfficeRoomProps {
  onOpenArchive: () => void;
  archiveHighlight?: boolean;
}

export function OfficeRoom({
  onOpenArchive,
  archiveHighlight = false,
}: OfficeRoomProps): ReactElement {
  const floorLines = Array.from({ length: 13 }, (_, index) => -12 + index * 2);

  return (
    <group>
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[28, 0.36, 22]} />
        <meshStandardMaterial color="#202826" roughness={0.88} metalness={0.05} />
      </mesh>
      {floorLines.map((x) => (
        <mesh key={`floor-x-${x}`} position={[x, 0.008, 0]}>
          <boxGeometry args={[0.012, 0.012, 22]} />
          <meshBasicMaterial color="#52605c" transparent opacity={0.12} />
        </mesh>
      ))}
      {[-8, -4, 0, 4, 8].map((z) => (
        <mesh key={`floor-z-${z}`} position={[0, 0.009, z]}>
          <boxGeometry args={[28, 0.012, 0.012]} />
          <meshBasicMaterial color="#52605c" transparent opacity={0.1} />
        </mesh>
      ))}

      <mesh position={[0, 3.1, -10.55]} receiveShadow>
        <boxGeometry args={[28, 6.2, 0.32]} />
        <meshStandardMaterial color="#18201f" roughness={0.9} />
      </mesh>
      <mesh position={[-14, 3.1, 0]} receiveShadow>
        <boxGeometry args={[0.32, 6.2, 22]} />
        <meshStandardMaterial color="#151c1b" roughness={0.9} />
      </mesh>
      <mesh position={[14, 3.1, 0]} receiveShadow>
        <boxGeometry args={[0.32, 6.2, 22]} />
        <meshStandardMaterial color="#151c1b" roughness={0.9} />
      </mesh>

      {[-8.8, -2.9, 3, 8.9].map((x) => (
        <BackPanel key={x} x={x} />
      ))}

      <GlassPartition position={[-5.15, 1.75, -7.15]} width={7.4} rotationY={Math.PI / 2} />
      <GlassPartition position={[-9.55, 1.75, -3.45]} width={8.8} rotationY={0} />

      <OfficePlant position={[12.45, 0, 8.45]} scale={0.92} />
      <OfficePlant position={[12.45, 0, -8.6]} scale={0.78} />
      <OfficePlant position={[-12.5, 0, 8.7]} scale={1.0} />

      {[-2.2, 1.2, 4.6].map((x) => (
        <CeilingPanel key={`${x}-back`} position={[x, 5.7, -3.4]} />
      ))}
      {[-2.2, 1.2, 4.6].map((x) => (
        <CeilingPanel key={`${x}-front`} position={[x, 5.7, 3.0]} />
      ))}
      <CeilingPanel position={[-9.2, 5.7, -7.1]} />

      <FilingCabinet onOpenArchive={onOpenArchive} highlight={archiveHighlight} />
    </group>
  );
}

interface FilingCabinetProps {
  onOpenArchive: () => void;
  highlight: boolean;
}

function FilingCabinet({ onOpenArchive, highlight }: FilingCabinetProps): ReactElement {
  const t = useTranslations();
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const bodyColor = hovered ? "#3a4a46" : "#2c3836";
  const drawerYs = [0.42, 0.92, 1.42, 1.92];

  return (
    <group
      position={[ARCHIVE_STATION.x, 0, ARCHIVE_STATION.z]}
      onClick={(event) => {
        event.stopPropagation();
        onOpenArchive();
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <mesh position={[0, 1.18, 0]} castShadow>
        <boxGeometry args={[0.82, 2.36, 1.18]} />
        <meshStandardMaterial
          color={highlight ? "#4a6a62" : bodyColor}
          roughness={0.62}
          metalness={0.18}
          emissive={highlight ? "#7dd3c0" : "#000000"}
          emissiveIntensity={highlight ? 0.45 : 0}
        />
      </mesh>
      <mesh position={[-0.42, 1.18, 0]} castShadow>
        <boxGeometry args={[0.04, 2.28, 1.12]} />
        <meshStandardMaterial color="#1c2423" roughness={0.55} metalness={0.22} />
      </mesh>
      {drawerYs.map((y) => (
        <group key={y} position={[-0.44, y, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.06, 0.38, 1.02]} />
            <meshStandardMaterial color="#465753" roughness={0.48} metalness={0.28} />
          </mesh>
          <mesh position={[-0.04, 0, 0]} castShadow>
            <boxGeometry args={[0.05, 0.045, 0.28]} />
            <meshStandardMaterial color="#c4b38a" roughness={0.35} metalness={0.55} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.38, 0]} castShadow>
        <boxGeometry args={[0.86, 0.08, 1.22]} />
        <meshStandardMaterial color="#24302e" roughness={0.7} />
      </mesh>
      <Html position={[-0.55, 2.62, 0]} center distanceFactor={14}>
        <div className="pointer-events-none rounded-md bg-black/60 px-2 py-1 text-center backdrop-blur-sm">
          <p className="whitespace-nowrap text-[10px] font-semibold text-white">
            {t("hud.openArchive")}
          </p>
        </div>
      </Html>
    </group>
  );
}

interface BackPanelProps {
  x: number;
}

function BackPanel({ x }: BackPanelProps): ReactElement {
  return (
    <group position={[x, 3.5, -10.34]}>
      <mesh>
        <boxGeometry args={[5.35, 3.5, 0.08]} />
        <meshStandardMaterial
          color="#253432"
          emissive="#1b2d2b"
          emissiveIntensity={0.24}
          roughness={0.34}
        />
      </mesh>
      {[-2.65, 0, 2.65].map((barX) => (
        <mesh key={barX} position={[barX, 0, 0.07]}>
          <boxGeometry args={[0.09, 3.62, 0.1]} />
          <meshStandardMaterial color="#4a5754" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.075]}>
        <boxGeometry args={[5.35, 0.09, 0.1]} />
        <meshStandardMaterial color="#4a5754" roughness={0.5} />
      </mesh>
    </group>
  );
}

interface GlassPartitionProps {
  position: [number, number, number];
  width: number;
  rotationY: number;
}

function GlassPartition({
  position,
  width,
  rotationY,
}: GlassPartitionProps): ReactElement {
  const posts = Array.from({ length: Math.floor(width / 3) + 1 }, (_, index) => {
    const segments = Math.floor(width / 3);
    return -width / 2 + (index / segments) * width;
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh>
        <boxGeometry args={[width, 3.5, 0.045]} />
        <meshPhysicalMaterial
          color="#71918c"
          transparent
          opacity={0.16}
          roughness={0.08}
          metalness={0.08}
          depthWrite={false}
        />
      </mesh>
      {posts.map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <boxGeometry args={[0.055, 3.58, 0.08]} />
          <meshStandardMaterial color="#394441" metalness={0.58} roughness={0.32} />
        </mesh>
      ))}
      <mesh position={[0, 1.77, 0]}>
        <boxGeometry args={[width, 0.07, 0.08]} />
        <meshStandardMaterial color="#394441" metalness={0.58} roughness={0.32} />
      </mesh>
    </group>
  );
}

interface OfficePlantProps {
  position: [number, number, number];
  scale: number;
}

function OfficePlant({ position, scale }: OfficePlantProps): ReactElement {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.34, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.3, 0.68, 16]} />
        <meshStandardMaterial color="#1d2422" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.34, 0.08, 16]} />
        <meshStandardMaterial color="#252c2a" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.06, 0.7, 8]} />
        <meshStandardMaterial color="#3b5646" roughness={0.9} />
      </mesh>
      {[
        { position: [0, 1.55, 0] as [number, number, number], scale: [0.72, 0.42, 0.55] as [number, number, number] },
        { position: [-0.28, 1.38, 0.12] as [number, number, number], scale: [0.48, 0.3, 0.38] as [number, number, number] },
        { position: [0.3, 1.42, -0.08] as [number, number, number], scale: [0.5, 0.32, 0.4] as [number, number, number] },
        { position: [0.08, 1.78, 0.1] as [number, number, number], scale: [0.4, 0.26, 0.32] as [number, number, number] },
      ].map((leaf, index) => (
        <mesh key={index} position={leaf.position} scale={leaf.scale} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial
            color={index % 2 === 0 ? "#4f7a5e" : "#638b6c"}
            roughness={0.92}
          />
        </mesh>
      ))}
    </group>
  );
}

interface CeilingPanelProps {
  position: [number, number, number];
}

function CeilingPanel({ position }: CeilingPanelProps): ReactElement {
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[3.4, 0.08, 0.48]} />
        <meshStandardMaterial
          color="#e8eee9"
          emissive="#dce8df"
          emissiveIntensity={1.8}
          roughness={0.52}
        />
      </mesh>
      <pointLight position={[0, -0.35, 0]} intensity={6} distance={8} color="#e5f2e9" />
    </group>
  );
}
