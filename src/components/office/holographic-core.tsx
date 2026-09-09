"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type ReactElement } from "react";
import type { Group } from "three";

const PARTICLES = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2;
  const radius = 0.85 + (index % 3) * 0.18;
  return {
    x: Math.cos(angle) * radius,
    y: ((index % 4) - 1.5) * 0.34,
    z: Math.sin(angle) * radius,
  };
});

interface HolographicCoreProps {
  reducedMotion: boolean;
}

export function HolographicCore({ reducedMotion }: HolographicCoreProps): ReactElement {
  const outerRing = useRef<Group>(null);
  const particles = useRef<Group>(null);

  useFrame(({ clock }, delta) => {
    if (reducedMotion) {
      return;
    }
    if (outerRing.current) {
      outerRing.current.rotation.y += delta * 0.24;
      outerRing.current.rotation.z = Math.sin(clock.elapsedTime * 0.45) * 0.22;
    }
    if (particles.current) {
      particles.current.rotation.y -= delta * 0.14;
      particles.current.position.y = 2.55 + Math.sin(clock.elapsedTime * 1.2) * 0.08;
    }
  });

  return (
    <group position={[0, 0, -7.8]}>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <cylinderGeometry args={[1.65, 1.9, 0.24, 40]} />
        <meshStandardMaterial color="#091428" metalness={0.82} roughness={0.24} />
      </mesh>
      <mesh position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.42, 0.035, 8, 48]} />
        <meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={2.6} />
      </mesh>

      <mesh position={[0, 2.55, 0]}>
        <sphereGeometry args={[0.42, 24, 24]} />
        <meshPhysicalMaterial
          color="#a5f3fc"
          emissive="#06b6d4"
          emissiveIntensity={2.8}
          transmission={0.2}
          roughness={0.08}
          metalness={0.15}
        />
      </mesh>
      <mesh position={[0, 1.38, 0]}>
        <cylinderGeometry args={[0.14, 0.62, 2.25, 18, 1, true]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.12} depthWrite={false} />
      </mesh>

      <group ref={outerRing} position={[0, 2.55, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.82, 0.025, 8, 48]} />
          <meshBasicMaterial color="#67e8f9" transparent opacity={0.78} />
        </mesh>
        <mesh rotation={[0.5, 0.8, 0.2]}>
          <torusGeometry args={[1.12, 0.018, 8, 48]} />
          <meshBasicMaterial color="#818cf8" transparent opacity={0.58} />
        </mesh>
      </group>

      <group ref={particles} position={[0, 2.55, 0]}>
        {PARTICLES.map((particle, index) => (
          <mesh key={index} position={[particle.x, particle.y, particle.z]}>
            <sphereGeometry args={[0.025 + (index % 2) * 0.012, 8, 8]} />
            <meshBasicMaterial color={index % 2 === 0 ? "#67e8f9" : "#a78bfa"} />
          </mesh>
        ))}
      </group>
      <pointLight position={[0, 2.55, 0]} color="#22d3ee" intensity={12} distance={7} />
    </group>
  );
}
