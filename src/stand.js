import { resolve } from './collision.js';
import { floorAt } from './walk.js';

// A hit more than 0.3 m off the floor is a roof, canopy, bench top or gallery.
const FLOOR_TOLERANCE = 0.3;

export function canStand(x, z, hitY, world, radius = 0.35) {
  const p = resolve({ x, z }, radius, world);
  if (Math.hypot(p.x - x, p.z - z) > 1e-3) return false;
  return Math.abs(hitY - floorAt(x, z)) <= FLOOR_TOLERANCE;
}
