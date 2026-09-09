export interface PathPoint {
  x: number;
  z: number;
}

export function aisleXForDesk(deskX: number): number {
  return deskX < 1.2 ? deskX + 1.9 : deskX - 1.9;
}

export function deliveryWaypoints(
  from: PathPoint,
  to: PathPoint,
  toCabinet: boolean,
  extraStops: PathPoint[] = [],
): PathPoint[] {
  const fromFront: PathPoint = { x: from.x, z: from.z + 1.2 };
  const fromAisle: PathPoint = { x: aisleXForDesk(from.x), z: from.z + 1.2 };

  if (toCabinet) {
    return dedupePoints([
      fromFront,
      fromAisle,
      { x: aisleXForDesk(from.x), z: to.z },
      { x: to.x - 1.25, z: to.z },
    ]);
  }

  const desks = [to, ...extraStops];
  const points: PathPoint[] = [fromFront, fromAisle];
  for (const desk of desks) {
    points.push({ x: aisleXForDesk(desk.x), z: desk.z + 1.2 });
    points.push({ x: desk.x, z: desk.z + 1.2 });
  }
  return dedupePoints(points);
}

export function samplePath(
  points: PathPoint[],
  progress: number,
): PathPoint & { heading: number } {
  if (points.length === 0) {
    return { x: 0, z: 0, heading: 0 };
  }
  if (points.length === 1 || progress <= 0) {
    const first = points[0];
    return { x: first.x, z: first.z, heading: 0 };
  }

  const lengths = segmentLengths(points);
  const total = lengths.reduce((sum, length) => sum + length, 0) || 1;
  let remaining = Math.min(Math.max(progress, 0), 1) * total;

  for (let index = 0; index < lengths.length; index += 1) {
    const length = lengths[index] ?? 1;
    const start = points[index];
    const end = points[index + 1] ?? start;
    if (remaining <= length) {
      const t = length === 0 ? 1 : remaining / length;
      return {
        x: start.x + (end.x - start.x) * t,
        z: start.z + (end.z - start.z) * t,
        heading: Math.atan2(end.x - start.x, end.z - start.z),
      };
    }
    remaining -= length;
  }

  const last = points[points.length - 1];
  const previous = points[points.length - 2] ?? last;
  return {
    x: last.x,
    z: last.z,
    heading: Math.atan2(last.x - previous.x, last.z - previous.z),
  };
}

function segmentLengths(points: PathPoint[]): number[] {
  const lengths: number[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    lengths.push(Math.hypot(end.x - start.x, end.z - start.z));
  }
  return lengths;
}

function dedupePoints(points: PathPoint[]): PathPoint[] {
  const result: PathPoint[] = [];
  for (const point of points) {
    const previous = result[result.length - 1];
    if (!previous || Math.hypot(point.x - previous.x, point.z - previous.z) > 0.05) {
      result.push(point);
    }
  }
  return result;
}
