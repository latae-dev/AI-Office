"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type ReactElement } from "react";
import type { Group } from "three";

interface BugMarkersProps {
  positions: Array<[number, number, number]>;
  reducedMotion: boolean;
}

export function BugMarkers({ positions, reducedMotion }: BugMarkersProps): ReactElement {
  return (
    <group>
      {positions.map((position) => (
        <BugMarker
          key={`${position[0]}:${position[2]}`}
          position={position}
          reducedMotion={reducedMotion}
        />
      ))}
    </group>
  );
}

function BugMarker({
  position,
  reducedMotion,
}: {
  position: [number, number, number];
  reducedMotion: boolean;
}): ReactElement {
  const groupRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current || reducedMotion) {
      return;
    }
    groupRef.current.position.y = position[1] + Math.sin(clock.elapsedTime * 2.4) * 0.06;
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh rotation={[0, 0, Math.PI]} castShadow>
        <coneGeometry args={[0.18, 0.3, 3]} />
        <meshStandardMaterial
          color="#ff5a5a"
          emissive="#ff2d2d"
          emissiveIntensity={0.7}
          roughness={0.4}
        />
      </mesh>
      <mesh position={[0, -0.02, 0.02]}>
        <boxGeometry args={[0.035, 0.11, 0.02]} />
        <meshBasicMaterial color="#1a0b0b" />
      </mesh>
      <mesh position={[0, -0.12, 0.02]}>
        <sphereGeometry args={[0.022, 8, 8]} />
        <meshBasicMaterial color="#1a0b0b" />
      </mesh>
    </group>
  );
}
