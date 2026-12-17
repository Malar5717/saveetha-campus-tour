import * as THREE from 'three';
import { MeshBuilder, box } from './geometry.js';
import { BLOCK, blockObb } from './site.js';
import { concreteMaterial, mesh } from './materials.js';
import { rng } from './rng.js';

// Middle row of the block, with the curved entrance at the bottom of a top
// view. Index 2 is court #3 (open paving, stepped sides, confirmed from the
// 15 December ground clip). Index 1 is court #4 (right of centre with the entrance at the bottom of a top view, so v is negative) (four leafy huts, count from
// the user). Step counts, hut positions and sizes are estimates.
const STEPS = { rise: .15, tread: .5, count: 3, platform: 1.4 };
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

const leaf = (b, x, y, z, size, yaw, tilt) => {
  const ca = Math.cos(yaw), sa = Math.sin(yaw), l = size, w = size * .5;
  const pt = (a, up) => new THREE.Vector3(x + ca * a, y + up, z - sa * a);
  const q = [pt(-l, 0), pt(0, -w * tilt), pt(l, 0), pt(0, w * tilt)];
  b.quad(q, new THREE.Vector3(0, 1, 0), [[0, 0], [1, 0], [1, 1], [0, 1]]);
};

function roundLeafTexture() {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(16, 16, 14, 13, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#bbb'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(16, 3); g.lineTo(16, 29); g.stroke();
  return new THREE.CanvasTexture(cv);
}

export function buildMiddleCourts(tex) {
  const leafMap = roundLeafTexture();
  const group = new THREE.Group();
  group.name = 'middle-courts';
  const obbs = [];
  const paving = new MeshBuilder(), stairs = new MeshBuilder(), bed = new MeshBuilder();
  const base = new MeshBuilder(), seat = new MeshBuilder(), frame = new MeshBuilder();
  const leafTones = [new MeshBuilder(), new MeshBuilder(), new MeshBuilder()], meshPanel = new MeshBuilder(), core = { pos: [], nor: [], col: [] };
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
    // Posts at the corners and mid-span, plus a roof grid of slim bars.
    const post = .09;
    for (const pu of [u0, hut.u, u1]) for (const pv of [v0, v1])
      bar(pu - post / 2, pu + post / 2, .05, h, pv - post / 2, pv + post / 2);
    for (let u = u0; u <= u1 + 1e-6; u += w / 5) bar(u - .02, u + .02, h, h + .05, v0, v1);
    for (let v = v0; v <= v1 + 1e-6; v += d / 4) bar(u0, u1, h, h + .05, v - .02, v + .02);
    // Mesh sides as three horizontal rails per face.
    for (const y of [1.0, 1.6, 2.2]) {
      bar(u0, u1, y, y + .03, v0 - .01, v0 + .02);
      bar(u0, u1, y, y + .03, v1 - .02, v1 + .01);
      bar(u0 - .01, u0 + .02, y, y + .03, v0, v1);
      bar(u1 - .02, u1 + .01, y, y + .03, v0, v1);
    }
    // Creeper mound, as in the reel frame: an opaque lumpy core (rounded box,
    // seeded noise) skinned with small round leaf cards. Thickness is an estimate.
    const A = w / 2 + .35, B = d / 2 + .35, lo = 1, H = h + .8 - lo;
    const phase = r() * 6.28;
    const surf = (phi, th) => {
      const dx = Math.sin(phi) * Math.cos(th), dy = Math.cos(phi), dz = Math.sin(phi) * Math.sin(th);
      const k = 1 / Math.cbrt(Math.abs(dx) ** 3 + dy ** 3 + Math.abs(dz) ** 3);
      const lump = 1 + .07 * Math.sin(th * 7 + phase) * Math.sin(phi * 9 + phase * 2) + .03 * Math.sin(th * 17 + phi * 13);
      const x = dx * k * lump * A, y = dy * k * lump * H, z = dz * k * lump * B;
      const n = new THREE.Vector3(Math.sign(x) * (x / A) ** 2 / A, (y / H) ** 2 / H, Math.sign(z) * (z / B) ** 2 / B).normalize();
      return { p: new THREE.Vector3(hut.u + x, lo + y, hut.v + z), n };
    };
    const NP = 14, NT = 56, ring = [];
    for (let i = 0; i <= NP; i++) for (let j = 0; j <= NT; j++) ring.push(surf(i / NP * Math.PI / 2, j / NT * Math.PI * 2));
    const clear = (v) => (v.p.z - hut.v) * open > 0 && v.p.y < 1.95;
    const tone = new THREE.Color();
    const vert = (v) => {
      core.pos.push(v.p.x, v.p.y, v.p.z); core.nor.push(v.n.x, v.n.y, v.n.z);
      tone.setHSL(.27 + .03 * r(), .45, .18 + .08 * r());
      core.col.push(tone.r, tone.g, tone.b);
    };
    for (let i = 0; i < NP; i++) for (let j = 0; j < NT; j++) {
      const q = [i * (NT + 1) + j, (i + 1) * (NT + 1) + j, (i + 1) * (NT + 1) + j + 1, i * (NT + 1) + j + 1].map((k) => ring[k]);
      if (q.some(clear)) continue;
      for (const k of [0, 1, 2, 0, 2, 3]) vert(q[k]);
    }
    for (let i = 0; i < 9000; i++) {
      const v = surf(Math.acos(1 - r() * .999), r() * Math.PI * 2);
      const v2 = surf(r() < .55 ? Math.acos(r() * .9999) : (.55 + r() * .45) * Math.PI / 2, r() * Math.PI * 2);
      const c = r() < .5 ? v : v2;
      if (clear(c)) continue;
      const t1 = new THREE.Vector3().crossVectors(c.n, Math.abs(c.n.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
      const t2 = new THREE.Vector3().crossVectors(c.n, t1), a0 = r() * 6.28, sz = .03 + r() * .02;
      const e1 = t1.clone().multiplyScalar(Math.cos(a0) * sz).addScaledVector(t2, Math.sin(a0) * sz);
      const e2 = new THREE.Vector3().crossVectors(c.n, e1);
      const o = c.p.clone().addScaledVector(c.n, .01 + r() * .03);
      leafTones[(r() * 3) | 0].quad([o.clone().sub(e1).sub(e2), o.clone().add(e1).sub(e2), o.clone().add(e1).add(e2), o.clone().sub(e1).add(e2)],
        c.n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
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
  coreGeo.setAttribute('color', new THREE.Float32BufferAttribute(core.col, 3));
  group.add(mesh(coreGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { name: 'court4-hut-canopy-core', cast: false }));
  group.add(mesh(meshPanel.build(), new THREE.MeshBasicMaterial({ color: '#050505', transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false }), { name: 'court4-hut-mesh', cast: false, receive: false }));
  ['#3f6e2c', '#55853a', '#2f5a25'].forEach((color, i) => group.add(mesh(leafTones[i].build(), new THREE.MeshStandardMaterial({ color, map: leafMap, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 }), { name: 'court4-hut-leaves-' + i, cast: false })));
  return { group, colliders: { obbs, circles: [] } };
}
