import * as THREE from 'three';
import { MeshBuilder, box } from './geometry.js';
import { BLOCK, blockObb } from './site.js';
import { concreteMaterial, mesh } from './materials.js';
import { rng } from './rng.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leafCards } from './vegetation.js';

// Middle row of the block, with the curved entrance at the bottom of a top
// view. Index 2 is court #3 (open paving, stepped sides, confirmed from the
// 15 December ground clip). Index 1 is court #4 (right of centre with the entrance at the bottom of a top view, so v is negative) (four leafy huts, count from
// the user). Step counts, hut positions and sizes are estimates.
const STEPS = { rise: .15, tread: .5, count: 3, platform: 1.4 };
const CLUMPS = 520;
const LEAF_TONES = [
  { tint: [.74, .9, .64], light: 1.2 },
  { tint: [.92, 1.02, .74], light: 1.75 },
  { tint: [1.04, 1.08, .7], light: 2 },
];
const HUT = { w: 6.5, d: 4.4, h: 2.55, wall: .3, wallH: .45 };

// Walk height inside court #3. Mirrors the visible steps in buildMiddleCourts.
export function middleCourtHeight(u, v) {
  const c = BLOCK.courts[2];
  if (u < c.u0 || u > c.u1 || v < c.v0 || v > c.v1) return 0;
  const d = Math.abs(v - c.v);
  const top = c.v1 - c.v;
  if (d >= top - STEPS.platform) return STEPS.rise * STEPS.count;
  const k = Math.ceil((d - (top - STEPS.platform - STEPS.count * STEPS.tread)) / STEPS.tread);
  return k > 0 ? STEPS.rise * k : 0;
}

export function middleCourtHuts() {
  const c = BLOCK.courts[1];
  const out = [];
  for (const du of [-7.5, 7.5]) for (const dv of [-3.8, 3.8]) out.push({ u: c.u + du, v: c.v + dv, sideV: -Math.sign(dv) });
  return out;
}

// Palm positions in court #3, along both step platforms.
export function middleCourtPalms() {
  const c = BLOCK.courts[2], out = [];
  for (let u = c.u0 + 2.5; u < c.u1; u += 5) for (const s of [-1, 1])
    out.push({ u, v: c.v + s * (c.v1 - c.v - STEPS.platform / 2) });
  return out;
}

export function buildMiddleCourts(tex) {
  const group = new THREE.Group();
  group.name = 'middle-courts';
  const obbs = [];
  const paving = new MeshBuilder(), stairs = new MeshBuilder(), bed = new MeshBuilder();
  const base = new MeshBuilder(), seat = new MeshBuilder(), frame = new MeshBuilder();
  const meshPanel = new MeshBuilder(), core = { pos: [], nor: [] }, leafGeos = [];
  const r = rng(4403);

  const c3 = BLOCK.courts[2];
  box(paving, c3.u0, c3.u1, .05, .064, c3.v0, c3.v1, { faces: 't', su: 2.3 });
  const top = c3.v1 - c3.v;
  for (const s of [-1, 1]) {
    const edge = (d) => c3.v + s * d;
    for (let k = 1; k <= STEPS.count; k++) {
      const d0 = top - STEPS.platform - (STEPS.count - k + 1) * STEPS.tread;
      const d1 = k === STEPS.count ? top : d0 + STEPS.tread + (k === STEPS.count ? STEPS.platform : 0);
      const a = Math.min(edge(d0), edge(d1)), b = Math.max(edge(d0), edge(d1));
      box(stairs, c3.u0, c3.u1, .05, .05 + STEPS.rise * k, a, b, { su: 2 });
    }
  }
  const c4 = BLOCK.courts[1];
  box(paving, c4.u0, c4.u1, .05, .064, c4.v0, c4.v1, { faces: 't', su: 2.3 });

  const { w, d, h, wall, wallH } = HUT;
  const bar = (u0, u1, y0, y1, v0, v1) => box(frame, u0, u1, y0, y1, v0, v1, { su: 1 });
  for (const hut of middleCourtHuts()) {
    const u0 = hut.u - w / 2, u1 = hut.u + w / 2, v0 = hut.v - d / 2, v1 = hut.v + d / 2;
    const open = hut.sideV; // side facing the court centreline
    // Red planter walls with a pale seat slab on top. One long side stays open.
    const segs = [[u0, u0 + wall, v0, v1], [u1 - wall, u1, v0, v1]];
    if (open !== -1) segs.push([u0 + wall, u1 - wall, v0, v0 + wall]);
    if (open !== 1) segs.push([u0 + wall, u1 - wall, v1 - wall, v1]);
    for (const [a, b, e, f] of segs) {
      box(base, a, b, .05, .05 + wallH, e, f);
      box(seat, a - .03, b + .03, .05 + wallH, .05 + wallH + .05, e - .03, f + .03);
      obbs.push(blockObb(a, b, e, f));
    }
    // Corner posts and two slim top beams. The creeper core hides most of them.
    const post = .09;
    for (const pu of [u0, u1]) for (const pv of [v0, v1])
      bar(pu - post / 2, pu + post / 2, .05, h, pv - post / 2, pv + post / 2);
    for (const pv of [v0, v1]) bar(u0, u1, h - .04, h + .02, pv - .03, pv + .03);
    // Creeper mound, as in the reel frame: many leaf-spray clumps over a lumpy
    // mound, shaded like the tree crowns (dark inside, sunlit outside), above a
    // small dark core that only blocks see-through gaps. Thickness is an estimate.
    const A = w / 2 + .3, B = d / 2 + .3, lo = .8, H = h + .8 - lo;
    const phase = r() * 6.28;
    const surf = (phi, th, k0 = 1) => {
      const dx = Math.sin(phi) * Math.cos(th), dy = Math.cos(phi), dz = Math.sin(phi) * Math.sin(th);
      const k = k0 / Math.cbrt(Math.abs(dx) ** 3 + dy ** 3 + Math.abs(dz) ** 3);
      const lump = 1 + .13 * Math.sin(th * 5 + phase) * Math.sin(phi * 7 + phase * 2) + .06 * Math.sin(th * 13 + phi * 9 + phase);
      const x = dx * k * lump * A, y = dy * k * lump * H, z = dz * k * lump * B;
      const n = new THREE.Vector3(Math.sign(x) * (x / A) ** 2 / A, (y / H) ** 2 / H, Math.sign(z) * (z / B) ** 2 / B).normalize();
      return { p: new THREE.Vector3(hut.u + x, lo + y, hut.v + z), n };
    };
    const clear = (v) => (v.p.z - hut.v) * open > 0 && v.p.y < 1.95;
    const NP = 12, NT = 40, ring = [];
    for (let i = 0; i <= NP; i++) for (let j = 0; j <= NT; j++) ring.push(surf(i / NP * Math.PI / 2, j / NT * Math.PI * 2, .9));
    for (let i = 0; i < NP; i++) for (let j = 0; j < NT; j++) {
      const q = [i * (NT + 1) + j, (i + 1) * (NT + 1) + j, (i + 1) * (NT + 1) + j + 1, i * (NT + 1) + j + 1].map((k) => ring[k]);
      if (q.some(clear)) continue;
      for (const k of [0, 1, 2, 0, 2, 3]) core.pos.push(q[k].p.x, q[k].p.y, q[k].p.z), core.nor.push(q[k].n.x, q[k].n.y, q[k].n.z);
    }
    const batches = LEAF_TONES.map(() => []);
    for (let i = 0; i < CLUMPS; i++) {
      const c = surf(Math.acos(1 - r() * .999), r() * Math.PI * 2, r() < .3 ? .72 : .86 + .14 * r());
      if (!clear(c)) batches[(r() * batches.length) | 0].push({ p: c.p, rad: new THREE.Vector3(.34, .3, .34) });
    }
    const crown = { center: new THREE.Vector3(hut.u, lo + H * .4, hut.v), radii: new THREE.Vector3(A, H * 1.1, B) };
    LEAF_TONES.forEach((tone, i) => leafGeos.push(leafCards(r, batches[i], crown, { cards: 18, size: .38, cells: [3, 3, 0, 1], upBias: .35, facing: .75, innerShade: .3, ...tone })));
    // Fine black mesh between the red base and the creeper, closed sides only.
    const meshQuad = (x0, z0, x1, z1) => meshPanel.quad([new THREE.Vector3(x0, .55, z0), new THREE.Vector3(x1, .55, z1), new THREE.Vector3(x1, lo, z1), new THREE.Vector3(x0, lo, z0)],
      new THREE.Vector3(z1 - z0, 0, x0 - x1).normalize(), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (open !== -1) meshQuad(u0, v0, u1, v0);
    if (open !== 1) meshQuad(u1, v1, u0, v1);
    meshQuad(u0, v1, u0, v0);
    meshQuad(u1, v0, u1, v1);
  }

  const add = (b, color, name, paint = true) => group.add(mesh(b.build(), concreteMaterial(tex, color, { paint }), { name }));
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({ map: tex.courtPavers ?? null, roughness: .97 }), { name: 'middle-court-paving', cast: false }));
  add(stairs, '#c9c4b8', 'court3-steps');
  add(base, '#c8281c', 'court4-hut-bases');
  add(seat, '#e1d5bb', 'court4-hut-seats');
  group.add(mesh(frame.build(), new THREE.MeshStandardMaterial({ color: '#3f4a3d', roughness: .6, metalness: .3 }), { name: 'court4-hut-frames' }));
  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.Float32BufferAttribute(core.pos, 3));
  coreGeo.setAttribute('normal', new THREE.Float32BufferAttribute(core.nor, 3));
  group.add(mesh(coreGeo, new THREE.MeshStandardMaterial({ color: '#1e2f18', roughness: 1, side: THREE.DoubleSide }), { name: 'court4-hut-canopy-core', cast: false }));
  group.add(mesh(meshPanel.build(), new THREE.MeshBasicMaterial({ color: '#050505', transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false }), { name: 'court4-hut-mesh', cast: false, receive: false }));
  const leafMat = new THREE.MeshStandardMaterial({ map: tex.leaves, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true, roughness: .85, envMapIntensity: .5 });
  group.add(mesh(mergeGeometries(leafGeos), leafMat, { name: 'court4-hut-leaves', cast: false }));
  return { group, colliders: { obbs, circles: [] } };
}
