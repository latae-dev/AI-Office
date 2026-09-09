"use client";

import type { ReactElement } from "react";

export function OfficeRoom(): ReactElement {
  const floorLines = Array.from({ length: 15 }, (_, index) => -14 + index * 2);
  const depthLines = Array.from({ length: 12 }, (_, index) => -11 + index * 2);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 22]} />
        <meshStandardMaterial color="#050914" roughness={0.72} metalness={0.38} />
      </mesh>

      {floorLines.map((x) => (
        <mesh key={`floor-x-${x}`} position={[x, 0.012, 0]}>
          <boxGeometry args={[0.012, 0.018, 22]} />
          <meshBasicMaterial color="#0e7490" transparent opacity={0.2} />
        </mesh>
      ))}
      {depthLines.map((z) => (
        <mesh key={`floor-z-${z}`} position={[0, 0.013, z]}>
          <boxGeometry args={[28, 0.018, 0.012]} />
          <meshBasicMaterial color="#0e7490" transparent opacity={0.2} />
        </mesh>
      ))}

      <mesh position={[0, 0.1, 1.2]} receiveShadow>
        <cylinderGeometry args={[5.3, 5.7, 0.2, 48]} />
        <meshStandardMaterial color="#0a1224" roughness={0.35} metalness={0.78} />
      </mesh>
      <mesh position={[0, 0.22, 1.2]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[5.05, 0.055, 8, 64]} />
        <meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={2.4} />
      </mesh>

      <mesh position={[0, 3.1, -10.55]} receiveShadow>
        <boxGeometry args={[28, 6.2, 0.32]} />
        <meshStandardMaterial color="#070b16" roughness={0.55} metalness={0.55} />
      </mesh>
      <mesh position={[-14, 3.1, 0]} receiveShadow>
        <boxGeometry args={[0.32, 6.2, 22]} />
        <meshStandardMaterial color="#070b16" roughness={0.55} metalness={0.55} />
      </mesh>
      <mesh position={[14, 3.1, 0]} receiveShadow>
        <boxGeometry args={[0.32, 6.2, 22]} />
        <meshStandardMaterial color="#070b16" roughness={0.55} metalness={0.55} />
      </mesh>

      {[-8.5, 0, 8.5].map((x) => (
        <group key={`wall-panel-${x}`} position={[x, 3.2, -10.34]}>
          <mesh>
            <boxGeometry args={[6.8, 3.45, 0.06]} />
            <meshPhysicalMaterial
              color="#071a2c"
              emissive="#082f49"
              emissiveIntensity={0.65}
              transparent
              opacity={0.82}
              roughness={0.12}
              metalness={0.25}
            />
          </mesh>
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[6.35, 0.025, 0.025]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.75} />
          </mesh>
          <mesh position={[0, -1.42, 0.04]}>
            <boxGeometry args={[6.35, 0.025, 0.025]} />
            <meshBasicMaterial color="#6366f1" transparent opacity={0.55} />
          </mesh>
        </group>
      ))}

      {[-10.5, -7, 7, 10.5].map((x) => (
        <mesh key={`ceiling-rail-${x}`} position={[x, 5.9, 0]}>
          <boxGeometry args={[0.05, 0.05, 19]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={2} />
        </mesh>
      ))}

      <pointLight position={[0, 6.8, 1]} intensity={48} distance={28} color="#67e8f9" />
      <pointLight position={[-8, 4.5, -3]} intensity={16} distance={13} color="#818cf8" />
      <pointLight position={[8, 4.5, -3]} intensity={16} distance={13} color="#22d3ee" />
      <pointLight position={[0, 4, 7]} intensity={12} distance={12} color="#a78bfa" />
    </group>
  );
}
