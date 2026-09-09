"use client";

import { Line } from "@react-three/drei";
import { useMemo, type ReactElement } from "react";
import { QuadraticBezierCurve3, Vector3 } from "three";
import type { AgentDto } from "@/types/office";

interface HandoffPathProps {
  from: AgentDto;
  to: AgentDto;
}

export function HandoffPath({ from, to }: HandoffPathProps): ReactElement {
  const points = useMemo(() => {
    const dx = to.deskX - from.deskX;
    const dz = to.deskZ - from.deskZ;
    const distance = Math.hypot(dx, dz) || 1;
    const curveOffset = Math.min(distance * 0.24, 1.8);
    const control = new Vector3(
      (from.deskX + to.deskX) / 2 - (dz / distance) * curveOffset,
      0.35,
      (from.deskZ + to.deskZ) / 2 + (dx / distance) * curveOffset,
    );
    const curve = new QuadraticBezierCurve3(
      new Vector3(from.deskX, 0.35, from.deskZ),
      control,
      new Vector3(to.deskX, 0.35, to.deskZ),
    );
    return curve.getPoints(28);
  }, [from.deskX, from.deskZ, to.deskX, to.deskZ]);

  return (
    <group>
      <Line
        points={points}
        color="#67e8f9"
        lineWidth={1.4}
        transparent
        opacity={0.5}
        dashed
        dashScale={6}
        dashSize={0.35}
        gapSize={0.22}
      />
      <mesh position={[to.deskX, 0.34, to.deskZ]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.28, 0.035, 8, 40]} />
        <meshBasicMaterial color="#67e8f9" transparent opacity={0.65} />
      </mesh>
    </group>
  );
}
