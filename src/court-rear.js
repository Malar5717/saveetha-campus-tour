import * as THREE from 'three';
import { MeshBuilder, box, ringSolid } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';

// Court numbering from the 17 December notes. Facing inward from the entrance,
// +v is left, so #2 (grey garden) is courts[3] and #5 (rear plaza) is courts[0].
export const GREY_COURT = 3;
export const REAR_COURT = 0;

// Stepped orange planters along the wall at u1. Heights step down toward +v.
// Size, count and step heights are estimated from one flooded ground view.
const PLANTER = { depth: 1.3, count: 7, length: 3.2, front: .45, rear: .95, step: .1 };
export function rearPlanterRun(c) {
  const half = PLANTER.count * PLANTER.length / 2;
  return { u0: c.u1 - 0.3 - PLANTER.depth, u1: c.u1 - 0.3, v0: c.v - half, v1: c.v + half };
}
export function rearPalmSpots(c) {
  const run = rearPlanterRun(c);
  return Array.from({ length: PLANTER.count }, (_, i) => ({
    u: (run.u0 + run.u1) / 2 + .25, v: run.v0 + (i + .5) * PLANTER.length,
  }));
}
// One large leafy tree beside the red band end, clear of the open middle.
export const rearTreeSpot = (c) => ({ u: c.u0 + 4.2, v: c.v1 - 5.5 });

function brickTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f1eee6'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#a9a69c'; g.lineWidth = 2;
  // Running bond: 8 courses of 4 bricks per metre-ish tile, joints offset by half a brick.
  for (let row = 0; row < 8; row++) {
    const y = row * 32, off = (row % 2) * 32;
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
    for (let x = off; x < 256 + 64; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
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
  box(paving, c.u0, c.u1, .05, .064, c.v0, c.v1, { faces: 't', su: 2.3 });

  const run = rearPlanterRun(c);
  for (let i = 0; i < PLANTER.count; i++) {
    const v0 = run.v0 + i * PLANTER.length, v1 = v0 + PLANTER.length - .06;
    const h = PLANTER.rear - PLANTER.step * i * .5;
    box(planters, run.u0, run.u0 + .6, .05, PLANTER.front, v0, v1);
    box(planters, run.u0 + .6, run.u1, .05, h, v0, v1);
    box(soil, run.u0 + .7, run.u1 - .1, h, h + .01, v0 + .1, v1 - .1);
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
  for (const e of edges) {
    const len = e.end - e.start, n = Math.max(2, Math.round(len / 4.1)), pitch = len / n;
    for (let k = 1; k < B.floors; k++) {
      const y = k * B.floorH;
      for (let i = 0; i < n; i++) {
        const a = e.start + i * pitch + .18, b = e.start + (i + 1) * pitch - .18;
        // Pale running-bond railing above a grey slab-edge panel on every upper floor.
        put(rails, e, a, b, y + .23, y + 1.2, -.07, -.02, { su: .96 });
        put(spandrel, e, a, b, y - .5, y + .23, -.04, -.0);
      }
    }
  }
  // One maroon band, one structural bay wide, full height at the u0 end of the v1 wall.
  const bay = (c.u1 - c.u0) / Math.max(2, Math.round((c.u1 - c.u0) / 4.1));
  put(band, edges[3], c.u0, c.u0 + bay, 0, B.height, -.21, 0, { faces: 'bnsew' });

  const add = (b, color, name, paint = true) => group.add(mesh(b.build(), concreteMaterial(tex, color, { paint }), { name }));
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({
    map: tex.courtPavers ?? null, color: '#e0a080', roughness: .97,
  }), { name: 'rear-court-paving', cast: false }));
  add(planters, '#c8642a', 'rear-court-planters');
  add(soil, '#51483a', 'rear-court-soil', false);
  add(spandrel, '#a9acb0', 'rear-court-spandrels');
  add(band, '#6e1d22', 'rear-court-red-band');
  group.add(mesh(rails.build(), new THREE.MeshStandardMaterial({
    map: brickTexture(), color: '#f1eee6', roughness: .9,
  }), { name: 'rear-court-brick-rails', cast: false }));
  return group;
}
