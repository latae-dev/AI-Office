import assert from "node:assert/strict";
import test from "node:test";
import { ARCHIVE_STATION, SCENE_STATIONS } from "@/components/office/scene-layout";
import { deliveryWaypoints } from "@/components/office/delivery-path";
import { deliveryPose } from "@/components/office/delivery-motion";

const SIT = { x: 0, z: 0.28 };

function poseAt(
  from: { x: number; z: number },
  to: { x: number; z: number },
  phase: number,
  toCabinet = false,
) {
  const path = deliveryWaypoints(from, to, toCabinet);
  const first = path[0];
  assert.ok(first);
  return deliveryPose(
    phase,
    SIT,
    { x: first.x - from.x, z: first.z - from.z },
    path,
    from,
    0,
    0,
    true,
  );
}

function worldZ(from: { x: number; z: number }, pose: { z: number }): number {
  return from.z + pose.z;
}

function worldX(from: { x: number; z: number }, pose: { x: number }): number {
  return from.x + pose.x;
}

test("agent stands up and steps off the chair before walking", () => {
  const nova = { x: SCENE_STATIONS.PRODUCT_MANAGER.x, z: SCENE_STATIONS.PRODUCT_MANAGER.z };
  const lumen = { x: SCENE_STATIONS.UX_UI_DESIGNER.x, z: SCENE_STATIONS.UX_UI_DESIGNER.z };
  const seated = poseAt(nova, lumen, 0);
  const leaving = poseAt(nova, lumen, 0.11);

  assert.equal(seated.standAmount, 0);
  assert.equal(seated.carryingPacket, false);
  assert.ok(Math.abs(seated.z - SIT.z) < 1e-9);
  assert.ok(leaving.standAmount > 0.85);
  assert.ok(leaving.z > seated.z + 0.5);
});

test("handoff walk leaves the desk and arrives in front of the next agent", () => {
  const nova = { x: SCENE_STATIONS.PRODUCT_MANAGER.x, z: SCENE_STATIONS.PRODUCT_MANAGER.z };
  const lumen = { x: SCENE_STATIONS.UX_UI_DESIGNER.x, z: SCENE_STATIONS.UX_UI_DESIGNER.z };
  const mid = poseAt(nova, lumen, 0.3);
  const arrival = poseAt(nova, lumen, 0.52);

  assert.equal(mid.standAmount, 1);
  assert.equal(mid.carryingPacket, true);
  assert.ok(worldZ(nova, mid) > nova.z + 0.8);
  assert.ok(Math.abs(worldX(nova, arrival) - lumen.x) < 0.05);
  assert.ok(Math.abs(worldZ(nova, arrival) - (lumen.z + 1.2)) < 0.05);
  assert.equal(arrival.carryingPacket, true);
});

test("packet is dropped at the destination then the agent walks back to sit", () => {
  const nova = { x: SCENE_STATIONS.PRODUCT_MANAGER.x, z: SCENE_STATIONS.PRODUCT_MANAGER.z };
  const lumen = { x: SCENE_STATIONS.UX_UI_DESIGNER.x, z: SCENE_STATIONS.UX_UI_DESIGNER.z };
  const afterDrop = poseAt(nova, lumen, 0.6);
  const returning = poseAt(nova, lumen, 0.8);
  const seated = poseAt(nova, lumen, 1);

  assert.equal(afterDrop.carryingPacket, false);
  assert.equal(returning.carryingPacket, false);
  assert.equal(returning.standAmount, 1);
  assert.equal(seated.standAmount, 0);
  assert.ok(Math.abs(seated.z - SIT.z) < 1e-9);
});

test("QA archive walk approaches the cabinet from the open side", () => {
  const quest = { x: SCENE_STATIONS.QA_TESTER.x, z: SCENE_STATIONS.QA_TESTER.z };
  const arrival = poseAt(quest, ARCHIVE_STATION, 0.52, true);

  assert.equal(arrival.standAmount, 1);
  assert.equal(arrival.carryingPacket, true);
  assert.ok(worldX(quest, arrival) > quest.x + 2);
  assert.ok(worldX(quest, arrival) < ARCHIVE_STATION.x);
});
