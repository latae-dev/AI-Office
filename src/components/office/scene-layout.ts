import type { AgentRole } from "@/types/office";

export type IdlePose = "sit" | "stand" | "walk";

export interface SceneStation {
  x: number;
  z: number;
  yaw: number;
  idlePose: IdlePose;
}

export const ARCHIVE_STATION = { x: 12.55, z: 1.55 } as const;

export const SCENE_STATIONS: Record<AgentRole, SceneStation> = {
  PRODUCT_MANAGER: { x: -2.2, z: -6.4, yaw: 0, idlePose: "sit" },
  UX_UI_DESIGNER: { x: -2.2, z: -0.2, yaw: 0, idlePose: "sit" },
  ARCHITECT: { x: -2.2, z: 6.0, yaw: 0, idlePose: "sit" },
  FRONTEND_DEVELOPER: { x: 4.6, z: -6.4, yaw: 0, idlePose: "sit" },
  BACKEND_DEVELOPER: { x: 4.6, z: -0.2, yaw: 0, idlePose: "sit" },
  QA_TESTER: { x: 4.6, z: 6.0, yaw: 0, idlePose: "sit" },
};
