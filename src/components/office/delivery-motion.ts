import { samplePath, type PathPoint } from "@/components/office/delivery-path";

export interface DeliveryPose {
  x: number;
  z: number;
  bob: number;
  heading: number;
  standAmount: number;
  stride: number;
  carryingPacket: boolean;
}

export function deliveryPose(
  phase: number,
  sitLocal: PathPoint,
  firstLocal: PathPoint,
  worldPath: PathPoint[],
  desk: PathPoint,
  yaw: number,
  elapsedTime: number,
  reducedMotion: boolean,
): DeliveryPose {
  const sitHeading = yaw + Math.PI;
  const exitHeading = Math.atan2(firstLocal.x - sitLocal.x, firstLocal.z - sitLocal.z);
  const walkStride = reducedMotion ? 0.18 : Math.sin(elapsedTime * 7.2) * 0.55;
  const sampledEnd = samplePath(worldPath, 1);

  if (phase < 0.12) {
    const t = smoothStep(phase / 0.12);
    return {
      x: lerp(sitLocal.x, firstLocal.x, t),
      z: lerp(sitLocal.z, firstLocal.z, t),
      bob: 0,
      heading: lerpAngle(sitHeading, exitHeading, t),
      standAmount: t,
      stride: 0,
      carryingPacket: t > 0.35,
    };
  }

  if (phase < 0.5) {
    const t = smoothStep((phase - 0.12) / 0.38);
    const sampled = samplePath(worldPath, t);
    return standingWalk(sampled, desk, elapsedTime, walkStride, reducedMotion, true);
  }

  if (phase < 0.62) {
    return {
      ...standingWalk(sampledEnd, desk, elapsedTime, 0, reducedMotion, phase < 0.58),
      stride: 0,
      carryingPacket: phase < 0.58,
    };
  }

  if (phase < 0.92) {
    const t = 1 - smoothStep((phase - 0.62) / 0.3);
    const sampled = samplePath(worldPath, t);
    const walked = standingWalk(sampled, desk, elapsedTime, walkStride, reducedMotion, false);
    return {
      ...walked,
      heading: walked.heading + Math.PI,
    };
  }

  const t = smoothStep((phase - 0.92) / 0.08);
  return {
    x: lerp(firstLocal.x, sitLocal.x, t),
    z: lerp(firstLocal.z, sitLocal.z, t),
    bob: 0,
    heading: lerpAngle(exitHeading, sitHeading, t),
    standAmount: 1 - t,
    stride: 0,
    carryingPacket: false,
  };
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

function standingWalk(
  sampled: PathPoint & { heading: number },
  desk: PathPoint,
  elapsedTime: number,
  stride: number,
  reducedMotion: boolean,
  carryingPacket: boolean,
): DeliveryPose {
  return {
    x: sampled.x - desk.x,
    z: sampled.z - desk.z,
    bob: reducedMotion ? 0 : Math.abs(Math.sin(elapsedTime * 8)) * 0.06,
    heading: sampled.heading,
    standAmount: 1,
    stride,
    carryingPacket,
  };
}

function lerpAngle(from: number, to: number, t: number): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}

function smoothStep(value: number): number {
  const clamped = Math.min(Math.max(value, 0), 1);
  return clamped * clamped * (3 - 2 * clamped);
}
