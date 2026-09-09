import assert from "node:assert/strict";
import test from "node:test";
import { aisleXForDesk, deliveryWaypoints, samplePath } from "@/components/office/delivery-path";

test("left desks step into the center aisle before walking", () => {
  assert.ok(Math.abs(aisleXForDesk(-2.2) + 0.3) < 1e-9);
  const points = deliveryWaypoints({ x: -2.2, z: -6.4 }, { x: -2.2, z: -0.2 }, false);
  assert.ok(points.some((point) => Math.abs(point.x + 0.3) < 1e-9));
  assert.equal(points[0]?.z, -5.2);
});

test("cabinet delivery approaches from the open side", () => {
  const points = deliveryWaypoints({ x: 4.6, z: 6 }, { x: 12.55, z: 1.55 }, true);
  const last = points[points.length - 1];
  assert.ok((last?.x ?? 0) < 12.55);
});

test("samplePath starts at the first waypoint and ends at the last", () => {
  const points = deliveryWaypoints({ x: -2.2, z: -6.4 }, { x: 4.6, z: -6.4 }, false);
  const start = samplePath(points, 0);
  const end = samplePath(points, 1);
  assert.equal(start.x, points[0]?.x);
  assert.equal(end.x, points[points.length - 1]?.x);
});

test("rework delivery visits frontend then backend desks", () => {
  const points = deliveryWaypoints(
    { x: 4.6, z: 6 },
    { x: 4.6, z: -6.4 },
    false,
    [{ x: 4.6, z: -0.2 }],
  );
  assert.ok(points.some((point) => Math.abs(point.z - (-5.2)) < 1e-9));
  assert.ok(points.some((point) => Math.abs(point.z - 1) < 1e-9));
  const end = points[points.length - 1];
  assert.equal(end?.x, 4.6);
  assert.ok(Math.abs((end?.z ?? 0) - 1) < 1e-9);
});
