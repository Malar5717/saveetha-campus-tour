import * as THREE from 'three';
import { MeshBuilder, box, ringSolid } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';

// Court numbering from the 17 December notes. Facing inward from the entrance,
// +v is left, so #2 (grey garden) is courts[3] and #5 (rear plaza) is courts[0].
export const GREY_COURT = 3;
export const REAR_COURT = 0;

// Stepped orange planters along the wall at u1. Heights step down toward +v.
// Size, count and step heights are estimated from one flooded ground view.
const PLANTER = { depth: 1.35, count: 7, length: 3.2, tiers: [.4, .8, 1.2] };
export function rearPlanterRun(c) {
  const half = PLANTER.count * PLANTER.length / 2;
  return { u0: c.u1 - 0.3 - PLANTER.depth, u1: c.u1 - 0.3, v0: c.v - half, v1: c.v + half };
}
// Palms sit on alternating tiers, so their bases and crowns differ in height. Scale is estimated.
export function rearPalmSpots(c) {
  const run = rearPlanterRun(c), tier = PLANTER.depth / PLANTER.tiers.length;
  return Array.from({ length: PLANTER.count }, (_, i) => {
    const t = [2, 1, 2, 0, 1, 2, 0][i % 7];
    return { u: run.u0 + (t + .5) * tier, v: run.v0 + (i + .5) * PLANTER.length, s: [.95, .7, .85, .55, .75, 1, .6][i % 7] };
  });
}
// One large leafy tree beside the red band end, clear of the open middle.
export const rearTreeSpot = (c) => ({ u: c.u0 + 4.2, v: c.v1 - 5.5 });

// Grey-beige pavers in running bond with a tone per paver, as in the flooded ground view.
function paverTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  g.fillStyle = '#6f685f'; g.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 16; row++) for (let col = -1; col < 8; col++) {
    const k = .78 + rnd() * .3, warm = rnd() * 14;
    g.fillStyle = `rgb(${Math.round((178 + warm) * k)},${Math.round((168 + warm * .6) * k)},${Math.round(156 * k)})`;
    g.fillRect(col * 64 + (row % 2) * 32 + 1.5, row * 32 + 1.5, 61, 29);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildRearCourt(B, tex) {
  const c = B.courts[REAR_COURT];
  const group = new THREE.Group();
  group.name = 'rear-court';
  const paving = new MeshBuilder(), planters = new MeshBuilder(), soil = new MeshBuilder();
  const rails = new MeshBuilder(), spandrel = new MeshBuilder(), band = new MeshBuilder();
  box(paving, c.u0, c.u1, .05, .064, c.v0, c.v1, { faces: 't', su: 1.6 });

  const run = rearPlanterRun(c);
  const tier = PLANTER.depth / PLANTER.tiers.length;
  for (let i = 0; i < PLANTER.count; i++) {
    const v0 = run.v0 + i * PLANTER.length, v1 = v0 + PLANTER.length - .06;
    // Tiers rise toward the wall. Palms stand in the soil of their tier.
    PLANTER.tiers.forEach((h, t) => {
      const a = run.u0 + t * tier, b = a + tier;
      box(planters, a, b, .05, h, v0, v1);
      box(soil, a + .06, b - .06, h, h + .01, v0 + .08, v1 - .08);
    });
  }
  const tree = rearTreeSpot(c);
  ringSolid({ cx: tree.u, cz: tree.v, segments: 20, rIn: .85, rOut: 1.0, y0: .05, y1: .22, faces: 'oit' }, planters);

  const edges = [
    { axis: 'u', at: c.u0, sign: -1, start: c.v0, end: c.v1 },
    { axis: 'u', at: c.u1, sign: 1, start: c.v0, end: c.v1 },
    { axis: 'v', at: c.v0, sign: -1, start: c.u0, end: c.u1 },
    { axis: 'v', at: c.v1, sign: 1, start: c.u0, end: c.u1 },
  ];
  const put = (builder, e, t0, t1, y0, y1, d0, d1, opts) => {
    const a = e.at + e.sign * d0, b = e.at + e.sign * d1;
    if (e.axis === 'u') box(builder, Math.min(a, b), Math.max(a, b), y0, y1, t0, t1, opts);
    else box(builder, t0, t1, y0, y1, Math.min(a, b), Math.max(a, b), opts);
  };
  // Open bar railing: horizontal bars with short uprights staggered by half a spacing,
  // so the pattern reads as running bond with the gallery visible through it.
  const openRail = (e, a, b, y) => {
    for (let row = 0; row < 5; row++) {
      const h = y + .26 + row * .2;
      put(rails, e, a, b, h, h + .035, -.07, -.02);
      if (row === 4) continue;
      for (let t = a + (row % 2 ? .6 : .3); t < b - .1; t += .6)
        put(rails, e, t - .016, t + .016, h, h + .2, -.065, -.025);
    }
  };
  for (const e of edges) {
    const len = e.end - e.start, n = Math.max(2, Math.round(len / 4.1)), pitch = len / n;
    for (let k = 1; k < B.floors; k++) {
      const y = k * B.floorH;
      for (let i = 0; i < n; i++) {
        const a = e.start + i * pitch + .18, b = e.start + (i + 1) * pitch - .18;
        // Pale running-bond railing above a grey slab-edge panel on every upper floor.
        openRail(e, a, b, y);
        put(spandrel, e, a, b, y - .5, y + .23, -.04, -.0);
      }
    }
  }
  // One maroon band, one structural bay wide, full height at the u0 end of the v1 wall.
  const bay = (c.u1 - c.u0) / Math.max(2, Math.round((c.u1 - c.u0) / 4.1));
  put(band, edges[3], c.u0, c.u0 + bay, 0, B.height, -.21, 0, { faces: 'bnsew' });

  const add = (b, color, name, paint = true) => group.add(mesh(b.build(), concreteMaterial(tex, color, { paint }), { name }));
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({
    map: paverTexture() ?? tex.courtPavers ?? null, color: '#e6d8c4', roughness: .97,
  }), { name: 'rear-court-paving', cast: false }));
  add(planters, '#c8642a', 'rear-court-planters');
  add(soil, '#51483a', 'rear-court-soil', false);
  add(spandrel, '#a9acb0', 'rear-court-spandrels');
  add(band, '#7d1f27', 'rear-court-red-band');
  add(rails, '#f1eee6', 'rear-court-brick-rails');
  return group;
}
