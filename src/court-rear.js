import * as THREE from 'three';
import { MeshBuilder, box, ringSolid } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';
import { rng } from './rng.js';
import { blockToWorld } from './site.js';
import {
  paverTexture, contactTexture, streakTexture, redPaintTexture, soilTexture,
  contactQuad, contactRing, streakBand, blobQuad, decalMaterial, frondMaterial, stemMaterial, FrondBuilder, arecaClump, broadleafClump, stemGeometry,
} from './court-weather.js';

// Court numbering from the site notes. Facing inward from the entrance,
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
    return { u: run.u0 + (t + .5) * tier, v: run.v0 + (i + .5) * PLANTER.length, y: PLANTER.tiers[t], s: [.95, .7, .85, .55, .75, 1, .6][i % 7] };
  });
}
// One large leafy tree beside the red band end, clear of the open middle.
export const rearTreeSpot = (c) => ({ u: c.u0 + 4.2, v: c.v1 - 5.5 });

export function buildRearCourt(B, tex, circles = []) {
  const c = B.courts[REAR_COURT];
  const group = new THREE.Group();
  group.name = 'rear-court';
  const paving = new MeshBuilder(), planters = new MeshBuilder(), soil = new MeshBuilder();
  const contact = new MeshBuilder(), pools = new MeshBuilder(), streaks = new MeshBuilder(), fronds = new FrondBuilder(), stems = [], rp = rng(55);
  const rails = new MeshBuilder(), spandrel = new MeshBuilder(), band = new MeshBuilder();
  box(paving, c.u0, c.u1, .05, .064, c.v0, c.v1, { faces: 't', su: 1.6 });
  // Dirt gathers along the galleries and along the foot of the planters.
  contactQuad(contact, { u0: c.u0, u1: c.u0 + .9, v0: c.v0, v1: c.v1, dark: 'u0', y: .068 });
  contactQuad(contact, { u0: c.u1 - .9, u1: c.u1, v0: c.v0, v1: c.v1, dark: 'u1', y: .068 });
  contactQuad(contact, { u0: c.u0, u1: c.u1, v0: c.v0, v1: c.v0 + .9, dark: 'v0', y: .068 });
  contactQuad(contact, { u0: c.u0, u1: c.u1, v0: c.v1 - .9, v1: c.v1, dark: 'v1', y: .068 });

  const run = rearPlanterRun(c);
  const tier = PLANTER.depth / PLANTER.tiers.length;
  for (let i = 0; i < PLANTER.count; i++) {
    const v0 = run.v0 + i * PLANTER.length, v1 = v0 + PLANTER.length - .06;
    // Tiers rise toward the wall. Palms stand in the soil of their tier.
    PLANTER.tiers.forEach((h, t) => {
      const a = run.u0 + t * tier, b = a + tier;
      box(planters, a, b, .05, h, v0, v1, { su: 1.6 });
      box(soil, a + .06, b - .06, h, h + .01, v0 + .08, v1 - .08, { su: 1.2 });
      for (let k = 0; k < 2; k++) broadleafClump(fronds, (a + b) / 2 + (rp() - .5) * .3, h, v0 + .5 + (k + rp() * .6) * (PLANTER.length - 1) / 2, .5 + rp() * .45, rp);
    });
  }
  contactRing(contact, { u0: run.u0, u1: run.u1, v0: run.v0, v1: run.v1 }, .6, .068);
  // Areca palms and broad-leaf plants sit in the tier soil. Sizes are estimates from the flooded view.
  for (const { u, v, y, s } of rearPalmSpots(c)) {
    arecaClump(fronds, stems, u, y, v, 1.9 + 1.9 * s, rp, { spread: .9 });
    arecaClump(fronds, stems, u + (rp() - .5) * .4, y, v + (rp() < .5 ? -1 : 1) * (.9 + rp() * .5), 1.5 + 1.2 * s, rp, { spread: .8 });
    broadleafClump(fronds, u + (rp() - .5) * .8, y, v + (rp() - .5) * 2.4, .6 + rp() * .5, rp);
    broadleafClump(fronds, u + (rp() - .5) * .8, y, v + 1 + rp() * 1.2, .5 + rp() * .4, rp, { tone: .9 });
  }
  const tree = rearTreeSpot(c);
  ringSolid({ cx: tree.u, cz: tree.v, segments: 20, rIn: .85, rOut: 1.0, y0: .05, y1: .22, faces: 'oit' }, planters);
  circles.push({ ...blockToWorld(tree.u, tree.v), r: 1.0, maxY: .22, surface: true });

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
        put(spandrel, e, a, b, y - .5, y + .23, -.04, 0);
      }
    }
  }
  for (const e of edges) {
    const len = e.end - e.start, n = Math.max(2, Math.round(len / 4.1));
    for (let i = 0; i <= n; i++) {
      const t = e.start + i * len / n;
      blobQuad(pools, e.axis === 'u' ? e.at - e.sign * .2 : t, e.axis === 'u' ? t : e.at - e.sign * .2, 1.1);
    }
  }
  // Rain streaks below every slab on the grey spandrels.
  for (const e of edges) for (let k = 1; k < B.floors; k++) streakBand(streaks, e, e.start, e.end, k * B.floorH - .5, k * B.floorH + .23, .05);
  // One maroon band, one structural bay wide, full height at the u0 end of the v1 wall.
  const bay = (c.u1 - c.u0) / Math.max(2, Math.round((c.u1 - c.u0) / 4.1));
  put(band, edges[3], c.u0, c.u0 + bay, 0, B.height, -.21, 0, { faces: 'bnsew' });
  streakBand(streaks, edges[3], c.u0, c.u0 + bay, 0, B.height, .22);

  const paverMap = paverTexture({ seed: 7, base: [192, 158, 134], tone: .09, warm: 12, dirt: .14, joint: '#7a6a5d' });
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({ map: paverMap, roughness: .93 }), { name: 'rear-court-paving', cast: false }));
  group.add(mesh(planters.build(), new THREE.MeshStandardMaterial({ map: redPaintTexture(4, [205, 100, 40]), roughness: .6 }), { name: 'rear-court-planters' }));
  group.add(mesh(soil.build(), new THREE.MeshStandardMaterial({ map: soilTexture(), roughness: 1 }), { name: 'rear-court-soil', cast: false }));
  group.add(mesh(fronds.build(), frondMaterial(tex.frond), { name: 'rear-court-plants', cast: false }));
  group.add(mesh(stemGeometry(stems), stemMaterial(), { name: 'rear-court-stems', cast: false }));
  const add = (bld, color, name, paint = true) => group.add(mesh(bld.build(), concreteMaterial(tex, color, { paint }), { name }));
  add(spandrel, '#a3a7ad', 'rear-court-spandrels');
  add(band, '#a3162a', 'rear-court-red-band');
  group.add(mesh(rails.build(), concreteMaterial(tex, '#e8e2d4', { paint: true }), { name: 'rear-court-brick-rails', cast: false }));
  const decals = (bld, map, name, alphaMap = null) => {
    const m = mesh(bld.build(), decalMaterial(map, alphaMap ? { alphaMap, color: '#241c16', opacity: .5 } : {}), { name, cast: false, receive: false });
    m.renderOrder = 2;
    group.add(m);
  };
  decals(contact, contactTexture(), 'rear-court-ground-grime');
  decals(pools, null, 'rear-court-column-pools', tex.blob);
  decals(streaks, streakTexture(9), 'rear-court-rain-streaks');
  return group;
}
