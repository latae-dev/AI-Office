"use client";

import type { ReactElement } from "react";

const CHAIR_POSITIONS: Array<{
  position: [number, number, number];
  rotationY: number;
}> = [
  { position: [-2.1, 0, -1.15], rotationY: 0 },
  { position: [0, 0, -1.15], rotationY: 0 },
  { position: [2.1, 0, -1.15], rotationY: 0 },
  { position: [-2.1, 0, 1.15], rotationY: Math.PI },
  { position: [0, 0, 1.15], rotationY: Math.PI },
  { position: [2.1, 0, 1.15], rotationY: Math.PI },
];

export function MeetingTable(): ReactElement {
  return (
    <group position={[-9.2, 0, -7.1]}>
      <mesh position={[0, 0.82, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.7, 0.18, 1.65]} />
        <meshStandardMaterial color="#7a543a" roughness={0.62} metalness={0.04} />
      </mesh>
      {[-2.25, 2.25].map((x) => (
        <mesh key={x} position={[x, 0.4, 0]} castShadow>
          <boxGeometry args={[0.16, 0.8, 1.25]} />
          <meshStandardMaterial color="#343d3a" metalness={0.38} roughness={0.44} />
        </mesh>
      ))}
      <mesh position={[0, 0.93, 0]}>
        <boxGeometry args={[1.2, 0.035, 0.3]} />
        <meshStandardMaterial color="#252c2a" roughness={0.55} />
      </mesh>

      {CHAIR_POSITIONS.map(({ position, rotationY }) => (
        <group
          key={`${position[0]}-${position[2]}`}
          position={position}
          rotation={[0, rotationY, 0]}
        >
          <mesh position={[0, 0.52, 0]} castShadow>
            <boxGeometry args={[0.68, 0.13, 0.62]} />
            <meshStandardMaterial color="#28312f" roughness={0.75} />
          </mesh>
          <mesh position={[0, 1.02, 0.27]} rotation={[-0.08, 0, 0]} castShadow>
            <boxGeometry args={[0.68, 0.82, 0.1]} />
            <meshStandardMaterial color="#28312f" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.5, 8]} />
            <meshStandardMaterial color="#4a5552" metalness={0.48} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
