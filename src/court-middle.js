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
const CLUMPS = 760;
const INNER_CLUMPS = 160;
const LEAF_TONES = [
  { tint: [.9, .78, .86], light: 1.35 },
  { tint: [1.02, .88, .94], light: 1.85 },
  { tint: [1.2, 1.02, 1.08], light: 2.3 },
];
const MESH_CELL = .05;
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

// One cell of fine black wire mesh, tiled by the panel uvs.
function meshGridTexture() {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 16;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(8,8,8,.85)';
  g.fillRect(0, 0, 16, 2); g.fillRect(0, 0, 2, 16);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildMiddleCourts(tex) {
  const group = new THREE.Group();
  group.name = 'middle-courts';
  const obbs = [];
  const paving = new MeshBuilder(), stairs = new MeshBuilder(), bed = new MeshBuilder();
  const base = new MeshBuilder(), seat = new MeshBuilder(), frame = new MeshBuilder();
  const meshPanel = new MeshBuilder(), leafGeos = [];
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
    // Creeper mass, as in the reel frame: a boxy hedge of leaf-spray clumps over
    // the whole footprint, flat lumpy top, near-vertical sides down to lo, shaded
    // like a tree crown (dark inside, sunlit outside). Thickness is an estimate.
    const A = w / 2 + .25, B = d / 2 + .25, lo = .95, top = h + .7, H = top - lo;
    const ph = r() * 6.28, ph2 = r() * 6.28;
    const lump = (x, z) => .3 * Math.sin(x * 1.3 + ph) * Math.sin(z * 1.7 + ph2) + .12 * Math.sin(x * 3.1 + z * 2.3 + ph2);
    const clumpAt = () => {
      let x, y, z;
      const pick = r() * (4 * A * B + 4 * A * H + 4 * B * H), inset = r() < .3 ? .55 : r() * .12;
      if (pick < 4 * A * B) { x = (r() * 2 - 1) * A; z = (r() * 2 - 1) * B; y = top + lump(x, z) - inset; }
      else {
        y = lo + (1 - r() ** 1.4) * H;
        const bulge = .12 * Math.sin(y * 2.2 + ph) - inset;
        if (pick < 4 * A * B + 4 * A * H) { x = (r() * 2 - 1) * A; z = (r() < .5 ? -1 : 1) * (B + bulge); }
        else { z = (r() * 2 - 1) * B; x = (r() < .5 ? -1 : 1) * (A + bulge); }
        y += .5 * lump(x, z) * ((y - lo) / H) ** 2;
      }
      return new THREE.Vector3(hut.u + x, y, hut.v + z);
    };
    const batches = LEAF_TONES.map(() => []);
    for (let i = 0; i < CLUMPS; i++) {
      const p = clumpAt();
      if ((p.z - hut.v) * open > B - 1.3 && p.y < 1.95) continue;
      batches[(r() * batches.length) | 0].push({ p, rad: new THREE.Vector3(.34, .3, .34) });
    }
    // Dark leafy back wall inside the doorway, so the opening is not see-through.
    for (let i = 0; i < INNER_CLUMPS; i++) {
      const x = (r() * 2 - 1) * (A - .5), y = lo + .3 + r() * (H - 1);
      batches[0].push({ p: new THREE.Vector3(hut.u + x, y, hut.v - open * (B - .5 - r() * .3)), rad: new THREE.Vector3(.34, .3, .34) });
    }
    const crown = { center: new THREE.Vector3(hut.u, lo + H * .4, hut.v), radii: new THREE.Vector3(A * 1.05, H * .75, B * 1.05) };
    LEAF_TONES.forEach((tone, i) => leafGeos.push(leafCards(r, batches[i], crown, { cards: 14, size: .38, cells: [3, 3, 0, 1], upBias: .35, facing: .75, innerShade: .3, ...tone })));
    // Fine black mesh between the red base and the creeper, closed sides only.
    const meshQuad = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0) / MESH_CELL, rows = (lo - .5) / MESH_CELL;
      meshPanel.quad([new THREE.Vector3(x0, .5, z0), new THREE.Vector3(x1, .5, z1), new THREE.Vector3(x1, lo, z1), new THREE.Vector3(x0, lo, z0)],
        new THREE.Vector3(z1 - z0, 0, x0 - x1).normalize(), [[0, 0], [len, 0], [len, rows], [0, rows]]);
    };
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
  group.add(mesh(meshPanel.build(), new THREE.MeshBasicMaterial({ map: meshGridTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }), { name: 'court4-hut-mesh', cast: false, receive: false }));
  const leafMat = new THREE.MeshStandardMaterial({ map: tex.leaves, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true, roughness: .85, envMapIntensity: .5 });
  group.add(mesh(mergeGeometries(leafGeos), leafMat, { name: 'court4-hut-leaves', cast: false }));
  return { group, colliders: { obbs, circles: [] } };
}
