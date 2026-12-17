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
const HUT = { w: 5, d: 3.6, h: 2.55, wall: .3, wallH: .45 };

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
  for (const du of [-7.5, 7.5]) for (const dv of [-3.6, 3.6]) out.push({ u: c.u + du, v: c.v + dv, sideV: -Math.sign(dv) });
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

export function buildMiddleCourts(tex) {
  const group = new THREE.Group();
  group.name = 'middle-courts';
  const obbs = [];
  const paving = new MeshBuilder(), stairs = new MeshBuilder(), bed = new MeshBuilder();
  const base = new MeshBuilder(), seat = new MeshBuilder(), frame = new MeshBuilder();
  const leafTones = [new MeshBuilder(), new MeshBuilder(), new MeshBuilder()], dark = new MeshBuilder();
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
    // Dense canopy in layered clumps, three green tones, ragged at the edges.
    const pick = () => leafTones[(r() * 3) | 0];
    for (let i = 0; i < 4200; i++) {
      const edge = r() < .15 ? .3 : .05;
      const ly = h + .04 + Math.pow(r(), 1.6) * .3;
      leaf(pick(), u0 - edge + r() * (w + 2 * edge), ly, v0 - edge + r() * (d + 2 * edge), .06 + r() * .04, r() * 6.28, .3 + r() * 1.4);
    }
    // Curtains of vine hang from the roof edge. The open seating side keeps only a short valance.
    const curtain = (x0, z0, dx, dz, len, floor) => {
      const n = Math.round(len / .1);
      for (let k = 0; k <= n; k++) {
        const x = x0 + dx * k / n, z = z0 + dz * k / n;
        for (let y = h; y > h - (h - floor) * (.35 + .65 * r()); y -= .08)
          leaf(pick(), x + (r() - .5) * .08, y, z + (r() - .5) * .08, .04 + r() * .03, r() * 6.28, .5 + r());
      }
    };
    curtain(u0, v0, w, 0, w, open === -1 ? 1.95 : .75);
    curtain(u0, v1, w, 0, w, open === 1 ? 1.95 : .75);
    curtain(u0, v0, 0, d, d, 1.55);
    curtain(u1, v0, 0, d, d, 1.55);
    // Soil is hidden. A dark core keeps the canopy from reading as a sieve.
    box(dark, u0, u1, h - .01, h + .02, v0, v1);
  }

  const add = (b, color, name, paint = true) => group.add(mesh(b.build(), concreteMaterial(tex, color, { paint }), { name }));
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({ map: tex.courtPavers ?? null, roughness: .97 }), { name: 'middle-court-paving', cast: false }));
  add(stairs, '#c9c4b8', 'court3-steps');
  add(base, '#a34638', 'court4-hut-bases');
  add(seat, '#e1d5bb', 'court4-hut-seats');
  group.add(mesh(frame.build(), new THREE.MeshStandardMaterial({ color: '#3f4a3d', roughness: .6, metalness: .3 }), { name: 'court4-hut-frames' }));
  group.add(mesh(dark.build(), new THREE.MeshStandardMaterial({ color: '#3c6a2e', roughness: 1 }), { name: 'court4-hut-canopy-core', cast: false }));
  ['#3f6e2c', '#55853a', '#2f5a25'].forEach((color, i) => group.add(mesh(leafTones[i].build(), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: .9 }), { name: 'court4-hut-leaves-' + i, cast: false })));
  return { group, colliders: { obbs, circles: [] } };
}
