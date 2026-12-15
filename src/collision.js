export function pushOutOfCircle(p, radius, c) {
  const dx = p.x - c.x;
  const dz = p.z - c.z;
  const min = radius + c.r;
  const d2 = dx * dx + dz * dz;
  if (d2 >= min * min) return false;
  const d = Math.sqrt(d2);
  if (d < 1e-6) {
    p.x = c.x + min;
    return true;
  }
  p.x = c.x + (dx / d) * min;
  p.z = c.z + (dz / d) * min;
  return true;
}

export function pushOutOfBox(p, radius, b) {
  const cx = Math.min(Math.max(p.x, b.minX), b.maxX);
  const cz = Math.min(Math.max(p.z, b.minZ), b.maxZ);
  const dx = p.x - cx;
  const dz = p.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 > 1e-12) {
    if (d2 >= radius * radius) return false;
    const d = Math.sqrt(d2);
    p.x = cx + (dx / d) * radius;
    p.z = cz + (dz / d) * radius;
    return true;
  }
  const exits = [
    [p.x - b.minX, -1, 0],
    [b.maxX - p.x, 1, 0],
    [p.z - b.minZ, 0, -1],
    [b.maxZ - p.z, 0, 1],
  ].sort((a, b2) => a[0] - b2[0]);
  const [dist, sx, sz] = exits[0];
  p.x += sx * (dist + radius);
  p.z += sz * (dist + radius);
  return true;
}

export function keepInside(p, radius, bound) {
  if (bound.r === undefined) {
    const x = Math.min(Math.max(p.x, bound.minX + radius), bound.maxX - radius);
    const z = Math.min(Math.max(p.z, bound.minZ + radius), bound.maxZ - radius);
    if (x === p.x && z === p.z) return false;
    p.x = x;
    p.z = z;
    return true;
  }
  const d = Math.hypot(p.x - bound.x, p.z - bound.z);
  const max = bound.r - radius;
  if (d <= max) return false;
  p.x = bound.x + ((p.x - bound.x) / d) * max;
  p.z = bound.z + ((p.z - bound.z) / d) * max;
  return true;
}

export function pushOutOfObb(p, radius, o) {
  const dx = p.x - o.x;
  const dz = p.z - o.z;
  const local = { x: dx * o.ux + dz * o.uz, z: -dx * o.uz + dz * o.ux };
  if (!pushOutOfBox(local, radius, { minX: -o.hu, maxX: o.hu, minZ: -o.hv, maxZ: o.hv })) return false;
  p.x = o.x + local.x * o.ux - local.z * o.uz;
  p.z = o.z + local.x * o.uz + local.z * o.ux;
  return true;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function pushOutOfArc(p, radius, a) {
  const dx = p.x - a.x;
  const dz = p.z - a.z;
  const d = Math.hypot(dx, dz);
  const rel = wrap(Math.atan2(dx, dz) - a.mid);
  const inAngle = Math.abs(rel) <= a.half;
  if (inAngle && d > a.rIn && d < a.rOut) {
    const toEdge = d * Math.sin(a.half - Math.abs(rel));
    const options = [
      [a.rOut - d, 'out'],
      [d - a.rIn, 'in'],
      [toEdge, 'edge'],
    ].sort((m, n) => m[0] - n[0]);
    const [dist, kind] = options[0];
    if (kind === 'edge') {
      const e = a.mid + Math.sign(rel) * a.half;
      const s = Math.sign(rel);
      p.x += s * Math.cos(e) * (dist + radius);
      p.z += -s * Math.sin(e) * (dist + radius);
    } else {
      const target = kind === 'out' ? a.rOut + radius : Math.max(a.rIn - radius, 0);
      p.x = a.x + (dx / d) * target;
      p.z = a.z + (dz / d) * target;
    }
    return true;
  }
  let cx;
  let cz;
  if (inAngle) {
    const rc = Math.min(Math.max(d, a.rIn), a.rOut);
    cx = (dx / d) * rc;
    cz = (dz / d) * rc;
  } else {
    const e = a.mid + Math.sign(rel) * a.half;
    const t = Math.min(Math.max(dx * Math.sin(e) + dz * Math.cos(e), a.rIn), a.rOut);
    cx = Math.sin(e) * t;
    cz = Math.cos(e) * t;
  }
  const ox = dx - cx;
  const oz = dz - cz;
  const od = Math.hypot(ox, oz);
  if (od >= radius || od < 1e-9) return false;
  p.x = a.x + cx + (ox / od) * radius;
  p.z = a.z + cz + (oz / od) * radius;
  return true;
}

export function resolve(p, radius, world) {
  for (let pass = 0; pass < 3; pass++) {
    let hit = false;
    for (const c of world.circles) hit = pushOutOfCircle(p, radius, c) || hit;
    for (const b of world.boxes) hit = pushOutOfBox(p, radius, b) || hit;
    for (const o of world.obbs || []) hit = pushOutOfObb(p, radius, o) || hit;
    for (const a of world.arcs || []) hit = pushOutOfArc(p, radius, a) || hit;
    if (world.bound) hit = keepInside(p, radius, world.bound) || hit;
    if (!hit) break;
  }
  return p;
}

export function move(p, dx, dz, radius, world, maxStep = 0.25) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / maxStep));
  for (let i = 0; i < steps; i++) {
    p.x += dx / steps;
    p.z += dz / steps;
    resolve(p, radius, world);
  }
  return p;
}
