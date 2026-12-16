import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEMPLE, ENTRANCE_ARCH } from './site.js';
import { concreteMaterial, mesh } from './materials.js';

// Arulmigu Bala Murugan Temple. The layout follows street photos from June 2022
// and November 2026: a raised granite terrace with white balustrades, small
// stone shrines along its sides, a white canopy over the main shrine and a tall
// dark statue holding a vel. Proportions are estimated from those photos.

// Local frame: +z points to the steps. The group turns it to face east.
const FACING = Math.PI / 2;
const cos = Math.cos(FACING), sin = Math.sin(FACING);
const S = TEMPLE.size;
const toWorld = (lx, lz) => ({ x: TEMPLE.x + (lx * cos + lz * sin) * S, z: TEMPLE.z + (-lx * sin + lz * cos) * S });
const obb = (lx, lz, hx, hz) => ({ ...toWorld(lx, lz), hu: hx * S, hv: hz * S, ux: cos, uz: -sin });

function parts() {
  const sets = {};
  const add = (key, geometry) => (sets[key] ||= []).push(geometry);
  const box = (key, w, h, d, x, y, z) => add(key, new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
  const post = (key, r0, r1, h, x, y, z, n = 12) => add(key, new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z));
  return { sets, add, box, post };
}

// Small stepped shrine with a domed top and a finial, facing local +x or -x.
function shrine(p, x, z, facing) {
  const y = TEMPLE.floor;
  p.box('stone', 2.7, 0.4, 2.7, x, y, z);
  p.box('stone', 2.2, 2.0, 2.2, x, y + 0.4, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box('stone', 0.28, 2.0, 0.28, x + sx * 1.05, y + 0.4, z + sz * 1.05);
  p.box('dark', 0.12, 1.5, 0.9, x + facing * 1.1, y + 0.45, z);
  p.box('stone', 2.6, 0.24, 2.6, x, y + 2.4, z);
  p.box('stone', 1.9, 0.5, 1.9, x, y + 2.64, z);
  p.box('stone', 1.35, 0.42, 1.35, x, y + 3.14, z);
  p.add('stone', new THREE.SphereGeometry(0.68, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1).rotateY(Math.PI / 8).translate(x, y + 3.56, z));
  p.post('stone', 0.16, 0.04, 0.55, x, y + 4.32, z, 8);
}

function balustrade(p, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.1));
  const angle = Math.atan2(x1 - x0, z1 - z0), y = TEMPLE.floor;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    p.box('white', 0.17, 0.82, 0.17, x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t);
  }
  for (const [h, top] of [[0.13, 0.82], [0.08, 0.16]]) {
    p.add('white', new THREE.BoxGeometry(0.24, h, len).rotateY(angle).translate((x0 + x1) / 2, y + top + h / 2 - 0.02, (z0 + z1) / 2));
  }
}

// Standing figure after the November 2026 photo: a tiered crown with a front
// crest, broad chest with silver necklaces and a sacred thread, the right palm
// raised beside the vel, the left hand on the hip, a pleated dhoti to the knee
// and a peacock behind the right leg. Built at the origin facing +z, so its
// right side is at -x, and scaled into place by statue().
function figure(p) {
  const k = 'statue', o = 'ornament';
  const lathe = (key, pts, sz) => p.add(key, new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 20).scale(1, 1, sz));
  const ball = (key, r, x, y, z, sx = 1, sy = 1, sz = 1) => p.add(key, new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz).translate(x, y, z));
  const up = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(0, 0, 1);
  const point = (a) => new THREE.Vector3(...a);
  const limb = (key, a, b, r0, r1) => {
    const from = point(a), to = point(b), dir = to.clone().sub(from).normalize();
    const g = new THREE.CylinderGeometry(r1, r0, from.distanceTo(to), 12);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    p.add(key, g.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2));
    ball(key, r1, to.x, to.y, to.z);
  };
  // A band round a limb, a fraction t of the way from a to b.
  const band = (a, b, t, r) => {
    const from = point(a), to = point(b), at = from.clone().lerp(to, t);
    const g = new THREE.TorusGeometry(r, 0.045, 6, 18);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axis, to.clone().sub(from).normalize()));
    p.add(o, g.translate(at.x, at.y, at.z));
  };
  // A necklace or belt: a loop round the body, tipped forward by tilt.
  const loop = (r, tube, y, z, tilt, depth, roll = 0) => {
    p.add(o, new THREE.TorusGeometry(r, tube, 6, 28).rotateX(Math.PI / 2 - tilt).rotateZ(roll).scale(1, 1, depth).translate(0, y, z));
  };

  // Lotus base, feet and the shins below the dhoti.
  lathe(k, [[0.01, 0], [1.3, 0], [1.38, 0.12], [1.15, 0.36], [0.01, 0.36]], 0.85);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ball(k, 0.22, Math.sin(a) * 1.22, 0.24, Math.cos(a) * 1.22 * 0.85, 1, 0.55, 1);
  }
  for (const s of [-1, 1]) {
    p.box(k, 0.34, 0.2, 0.66, s * 0.36, 0.36, 0.14);
    limb(k, [s * 0.36, 0.5, 0], [s * 0.38, 1.75, 0.03], 0.2, 0.25);
    band([s * 0.36, 0.5, 0], [s * 0.38, 1.75, 0.03], 0.08, 0.21);
  }
  // Dhoti with a pleated front fall, and the belt.
  lathe(k, [[0.01, 1.45], [1.0, 1.45], [0.97, 1.72], [0.83, 2.4], [0.7, 2.95], [0.63, 3.35], [0.01, 3.35]], 0.7);
  for (let i = 0; i < 15; i++) {
    const a = -2.1 + i * 0.3;
    limb(k, [Math.sin(a) * 0.98, 1.47, Math.cos(a) * 0.69], [Math.sin(a) * 0.71, 2.95, Math.cos(a) * 0.5], 0.05, 0.035);
  }
  p.box(k, 0.44, 1.95, 0.16, 0, 1.3, 0.5);
  for (const s of [-1, 1]) p.box(k, 0.08, 1.7, 0.18, s * 0.17, 1.4, 0.54);
  loop(0.64, 0.075, 3.3, 0, 0.08, 0.72);
  ball(o, 0.15, 0, 3.24, 0.47, 1.2, 1, 0.45);
  // Torso, chest and shoulders.
  lathe(k, [[0.01, 3.3], [0.62, 3.3], [0.68, 3.8], [0.84, 4.5], [1.0, 5.05], [0.72, 5.42], [0.01, 5.48]], 0.58);
  for (const s of [-1, 1]) {
    ball(k, 0.37, s * 0.37, 4.75, 0.27, 1, 0.82, 0.55);
    ball(k, 0.37, s * 0.95, 5.1, 0);
  }
  p.post(k, 0.26, 0.24, 0.36, 0, 5.38, 0);
  // Necklaces, the long chain with its pendant and the sacred thread.
  loop(0.4, 0.05, 5.28, 0.06, 0.45, 0.78);
  loop(0.55, 0.055, 5.0, 0.07, 0.55, 0.72);
  loop(0.66, 0.045, 4.62, 0.09, 0.78, 0.68);
  ball(o, 0.13, 0, 4.1, 0.44, 1, 1.25, 0.5);
  loop(0.86, 0.035, 4.35, 0.02, 0, 0.64, 0.6);
  // Head with ears and round earrings.
  ball(k, 0.5, 0, 6.0, 0.02, 0.96, 1.12, 0.92);
  ball(k, 0.085, 0, 5.98, 0.48, 1, 1.5, 1);
  for (const s of [-1, 1]) {
    ball(o, 0.075, s * 0.17, 6.08, 0.43, 1.6, 0.75, 0.45);
    ball(k, 0.026, s * 0.17, 6.07, 0.47, 1.2, 0.8, 0.6);
    p.add(k, new THREE.TorusGeometry(0.12, 0.016, 4, 10, Math.PI * 0.8).rotateZ(Math.PI * 0.1).translate(s * 0.17, 6.1, 0.45));
  }
  p.add(o, new THREE.BoxGeometry(0.2, 0.025, 0.02).translate(0, 6.3, 0.46));
  for (const s of [-1, 1]) {
    ball(k, 0.12, s * 0.48, 6.02, 0, 0.5, 1.35, 0.8);
    ball(o, 0.17, s * 0.52, 5.62, 0.04, 0.35, 1, 1);
  }
  // Tall tiered crown with gold-white bands and a round crest at the front.
  const tiers = [[0.5, 0.47, 0.3, 6.38], [0.46, 0.38, 0.5, 6.68], [0.38, 0.29, 0.5, 7.18], [0.29, 0.17, 0.45, 7.68], [0.17, 0.03, 0.42, 8.13]];
  for (const [r0, r1, h, y] of tiers) {
    p.post(k, r0, r1, h, 0, y, 0, 16);
    p.add(o, new THREE.TorusGeometry(r0 * 0.99, 0.035, 6, 24).rotateX(Math.PI / 2).translate(0, y + 0.02, 0));
  }
  ball(k, 0.09, 0, 8.6, 0);
  ball(o, 0.2, 0, 6.86, 0.41, 1, 1.3, 0.28);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    p.add(o, new THREE.ConeGeometry(0.06, 0.2, 6).translate(Math.sin(a) * 0.48, 6.78, Math.cos(a) * 0.48));
  }
  // Right arm with the raised palm, and the vel beside it.
  const rs = [-0.98, 5.1, 0], re = [-1.32, 4.15, 0.12], rw = [-1.3, 5.02, 0.42];
  limb(k, rs, re, 0.28, 0.23);
  limb(k, re, rw, 0.22, 0.17);
  band(rs, re, 0.35, 0.27);
  band(re, rw, 0.82, 0.19);
  p.add(k, new THREE.BoxGeometry(0.4, 0.42, 0.12).translate(-1.3, 5.28, 0.46));
  for (let i = 0; i < 4; i++) p.post(k, 0.05, 0.042, 0.32 - Math.abs(i - 1.5) * 0.04, -1.45 + i * 0.1, 5.48, 0.46, 6);
  limb(k, [-1.13, 5.14, 0.46], [-1.02, 5.36, 0.47], 0.055, 0.045);
  p.post(k, 0.075, 0.07, 6.5, -1.74, 0.36, 0.02, 10);
  ball(o, 0.13, -1.74, 6.8, 0.02, 1, 0.8, 1);
  p.add(k, new THREE.OctahedronGeometry(0.5).scale(0.64, 1.3, 0.13).translate(-1.74, 7.5, 0.02));
  p.add(o, new THREE.BoxGeometry(0.26, 0.4, 0.02).translate(-1.74, 7.42, 0.09));
  // Left arm with the hand resting on the hip.
  const ls = [0.98, 5.1, 0], le = [1.4, 4.05, -0.02], lw = [0.8, 3.42, 0.22];
  limb(k, ls, le, 0.28, 0.23);
  limb(k, le, lw, 0.22, 0.17);
  band(ls, le, 0.35, 0.27);
  band(le, lw, 0.8, 0.19);
  ball(k, 0.21, 0.75, 3.38, 0.27, 1, 0.8, 0.7);
  // Peacock behind the right leg: body, S-shaped neck, crested head and tail.
  const px = -1.22;
  ball(k, 0.42, px, 1.12, -0.5, 0.9, 0.85, 1.45);
  limb(k, [px, 1.3, -0.18], [px - 0.22, 1.8, 0.05], 0.17, 0.13);
  limb(k, [px - 0.22, 1.8, 0.05], [px + 0.02, 2.3, 0], 0.13, 0.11);
  limb(k, [px + 0.02, 2.3, 0], [px - 0.12, 2.62, 0.08], 0.11, 0.1);
  ball(k, 0.15, px - 0.14, 2.72, 0.12, 0.9, 1, 1.35);
  p.add(k, new THREE.ConeGeometry(0.05, 0.22, 6).rotateX(Math.PI / 2).translate(px - 0.14, 2.7, 0.36));
  for (const s of [-1, 0, 1]) p.post(k, 0.015, 0.03, 0.24, px - 0.14 + s * 0.05, 2.84, 0.08, 5);
  ball(k, 0.5, px, 0.72, -1.35, 0.6, 0.32, 1.7);
  for (const s of [-1, 1]) p.post(k, 0.05, 0.05, 0.5, px + s * 0.16, 0.36, -0.4, 6);
}

function statue(p, x, y, z, size) {
  const q = parts();
  figure(q);

  for (const [key, list] of Object.entries(q.sets)) for (const g of list) p.add(key, g.scale(size, size, size).translate(x, y, z));
}

export function buildTemple(tex) {
  const t = TEMPLE, h = t.half, y = t.floor;
  const p = parts();
  const obbs = [];

  // Terrace, polished top and the beige cross paths.
  p.box('stone', 2 * h, y - 0.04, 2 * h, 0, 0, 0);
  p.box('granite', 2 * h - 0.1, 0.04, 2 * h - 0.1, 0, y - 0.04, 0);
  p.box('path', 2.2, 0.025, 2 * h - 2.6, 0, y, 1.3);
  p.box('path', 2 * h - 5.5, 0.025, 1.6, 0, y, 2.5);

  // Steps down to the east, with white parapets either side.
  for (let i = 1; i < t.steps; i++) {
    const top = y * (t.steps - i) / t.steps;
    p.box('stone', 2 * t.stepHalf, top, t.tread, 0, 0, h + (i - 0.5) * t.tread);
  }
  const run = t.steps * t.tread;
  for (const s of [-1, 1]) {
    p.box('white', 0.4, y + 0.8, run, s * (t.stepHalf + 0.2), 0, h + run / 2);
    obbs.push(obb(s * (t.stepHalf + 0.2), h + run / 2, 0.2, run / 2));
  }

  // Balustrade round the edge, open at the steps.
  const e = h - 0.15;
  balustrade(p, -e, -e, e, -e);
  balustrade(p, -e, -e, -e, e);
  balustrade(p, e, -e, e, e);
  balustrade(p, -e, e, -t.stepHalf, e);
  balustrade(p, t.stepHalf, e, e, e);
  obbs.push(obb(0, -e, h, 0.2), obb(-e, 0, 0.2, h), obb(e, 0, 0.2, h));
  for (const s of [-1, 1]) obbs.push(obb(s * (t.stepHalf + e) / 2, e, (e - t.stepHalf) / 2, 0.2));

  // Six small shrines along the two long sides, facing the central path.
  for (const sx of [-1, 1]) for (const lz of [-3.5, 2.5, 8.5]) {
    shrine(p, sx * 9.9, lz, -sx);
    obbs.push(obb(sx * 9.9, lz, 1.4, 1.4));
  }

  // Main shrine: a stepped base, the sanctum under a wide beige gable canopy
  // on slim posts, and the pedestal behind, from which the statue rises just
  // above the canopy as in the November 2026 photo.
  const back = -7.6;
  p.box('stone', 10, 0.3, 8, 0, y, back);
  p.box('stone', 9, 0.3, 7, 0, y + 0.3, back - 0.2);
  p.box('stone', 3, 0.3, 0.4, 0, y, back + 4.2);
  const deck = y + 0.6, mid = back + 0.8;
  p.box('dark', 2.4, 2.3, 2.0, 0, deck, back + 1.0);
  p.box('stone', 2.8, 0.3, 2.4, 0, deck + 2.3, back + 1.0);
  for (const sx of [-1, 0, 1]) for (const dz of [-3, 3]) p.post('steel', 0.08, 0.08, 3.0, sx * 4, deck, mid + dz, 8);
  const pitch = Math.atan2(0.9, 3.2), slope = Math.hypot(0.9, 3.2) + 0.25;
  for (const s of [-1, 1]) {
    p.add('canopy', new THREE.BoxGeometry(8.8, 0.06, slope).rotateX(s * pitch).translate(0, deck + 3.45, mid + s * 1.6));
  }
  p.box('stone', 4.6, 3.2, 3.6, 0, deck, back - 1.8);
  p.post('stone', 2.3, 2.5, 0.3, 0, deck + 3.2, back - 1.8, 20);
  statue(p, 0, deck + 3.5, back - 1.8, 1.3);
  obbs.push(obb(0, back + 0.2, 5, 4.2));

  // Walkers reach the terrace by the steps; templeHeight in site.js lifts them.
  const stone = concreteMaterial(tex, '#8d8a83', { roughness: 0.95 });
  const materials = {
    stone,
    granite: concreteMaterial(tex, '#a3abae', { roughness: 0.42, bumpScale: 0.03 }),
    path: concreteMaterial(tex, '#c8b089', { roughness: 0.9 }),
    white: concreteMaterial(tex, '#eeede6', { roughness: 0.75, paint: true }),
    dark: new THREE.MeshStandardMaterial({ color: '#23262a', roughness: 0.9 }),
    statue: concreteMaterial(tex, '#4a5866', { roughness: 0.36, bumpScale: 0.02 }),
    ornament: new THREE.MeshStandardMaterial({ color: '#d9d4c4', roughness: 0.45, metalness: 0.35 }),
    canopy: new THREE.MeshStandardMaterial({ color: '#cdb68f', roughness: 0.9, side: THREE.DoubleSide }),
    steel: new THREE.MeshStandardMaterial({ color: '#4d6a86', roughness: 0.6, metalness: 0.4 }),
  };
  const group = new THREE.Group();
  group.name = 'temple';
  group.position.set(t.x, 0, t.z);
  group.rotation.y = FACING;
  group.scale.setScalar(S);
  for (const [key, list] of Object.entries(p.sets)) {
    group.add(mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), materials[key], { name: 'temple-' + key }));
  }
  return { group, obbs };
}

// A pointed arch band, standing on the ground, in the x-y plane.
// A pointed vault: each half of the arch is a circular arc centred on the
// ground, so the sides are nearly straight and meet in a sharp crown. The
// crown dips slightly midway through the depth, so the edges flare up like a
// hood. Returns the white underside, the concrete top and the two front rims.
function pointedVault(cx, half, rise, shell, depth) {
  const N = 20, M = 10;
  const point = (u, t, out) => {
    const h = out ? half + shell : half, r = out ? outerRise(rise, shell, t) : rise * (0.88 + 0.12 * t * t);
    const k = (r * r - h * h) / (2 * h), R = h + k, end = Math.atan2(r, -k);
    const a = Math.PI + (end - Math.PI) * (1 - Math.abs(u));
    return [cx + Math.sign(u || 1) * -(k + R * Math.cos(a)), R * Math.sin(a), (t * depth) / 2];
  };
  const sheet = (out) => {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= 2 * N; i++) {
      const u = i / N - 1, t = (j / M) * 2 - 1;
      pos.push(...point(u, t, out));
      uv.push(((u + 1) * (half + rise)) / 4, ((t + 1) * depth) / 8);
    }
    const W = 2 * N + 1;
    for (let j = 0; j < M; j++) for (let i = 0; i < 2 * N; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(...(out ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
    return indexed(pos, uv, idx);
  };
  const rims = [];
  for (const t of [-1, 1]) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= 2 * N; i++) {
      const u = i / N - 1;
      pos.push(...point(u, t, false), ...point(u, t, true));
      uv.push(u, 0, u, 0.1);
      if (i < 2 * N) { const a = 2 * i; idx.push(...(t > 0 ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2])); }
    }
    rims.push(indexed(pos, uv, idx));
  }
  return { under: sheet(false), top: sheet(true), rims };
}

// Outer shell height profile, shared by the vaults and the webs between them.
const outerRise = (rise, shell, t) => (rise + shell * 1.4) * (0.88 + 0.12 * t * t);

// Where a vault's outer surface reaches height y, on its left (-1) or right (+1).
function outerX(cx, half, rise, shell, t, y, side) {
  const h = half + shell, r = outerRise(rise, shell, t), k = (r * r - h * h) / (2 * h), R = h + k;
  return cx + side * (R * Math.sqrt(Math.max(0, 1 - (y / R) ** 2)) - k);
}

// The shell between two neighbouring vaults. It pinches into the shared foot at
// the front and back, so only the pointed rims show there, and bulges up in the
// middle so the vaults read as one canopy from above.
function web(left, right, shell, depth, level, bulge) {
  const N = 10, M = 10, pos = [], uv = [], idx = [];
  for (let j = 0; j <= M; j++) {
    const t = (j / M) * 2 - 1, y0 = level * (1 - t * t), lift = bulge * (1 - t * t);
    const x0 = outerX(...left, shell, t, y0, 1), x1 = outerX(...right, shell, t, y0, -1);
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      pos.push(x0 + (x1 - x0) * s, y0 + lift * Math.sin(Math.PI * s), (t * depth) / 2);
      uv.push(s, (t + 1) / 2);
    }
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return indexed(pos, uv, idx);
}

function indexed(pos, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

// The SIMATS gate: three connected pointed vaults with white undersides, open
// steel gates folded back against each carriageway and a planted divider with
// painted kerbs. Local x runs across the road and z along it, towards the highway.
export function buildEntranceArch(tex) {
  const a = ENTRANCE_ARCH, sets = { under: [], top: [], kerbYellow: [], kerbBlack: [], soil: [], leaf: [], trunk: [], gate: [] };
  const vaults = [[-a.lane, a.span / 2, a.rise], [0, a.midSpan / 2, a.midRise], [a.lane, a.span / 2, a.rise]];
  for (const [cx, half, rise] of vaults) {
    const v = pointedVault(cx, half, rise, a.shell, a.depth);
    sets.under.push(v.under);
    sets.top.push(v.top, ...v.rims);
  }
  for (let i = 0; i < 2; i++) sets.top.push(web(vaults[i], vaults[i + 1], a.shell, a.depth, a.midRise * 0.8, 1));
  // Divider: a raised bed with kerbs striped yellow and black, as in the photos.
  const bedHalf = a.midSpan / 2 - 0.4, len = a.divider;
  sets.soil.push(new THREE.BoxGeometry(bedHalf * 2 - 0.3, 0.24, len * 2 - 0.3).translate(0, 0.12, 0));
  for (let z = -len, n = 0; z < len; z += 1, n++) {
    const stripe = n % 2 ? sets.kerbBlack : sets.kerbYellow;
    for (const s of [-1, 1]) stripe.push(new THREE.BoxGeometry(0.2, 0.28, 1).translate(s * (bedHalf - 0.1), 0.14, z + 0.5));
  }
  for (const s of [-1, 1]) sets.kerbYellow.push(new THREE.BoxGeometry(bedHalf * 2, 0.28, 0.2).translate(0, 0.14, s * (len - 0.1)));
  // Low shrubs along the bed and small palms outside the canopy.
  for (let z = -len + 1.2; z < len - 1; z += 1.6) {
    sets.leaf.push(new THREE.IcosahedronGeometry(0.55, 1).scale(1, 0.7, 1).translate(0, 0.55, z));
  }
  for (const z of [-9.5, -5.5, 5.5, 9.5]) {
    const h = 3.2 + (Math.abs(z) % 3) * 0.3;
    sets.trunk.push(new THREE.CylinderGeometry(0.11, 0.16, h, 7).translate(0, h / 2 + 0.2, z));
    for (let i = 0; i < 7; i++) {
      const turn = (i / 7) * Math.PI * 2;
      sets.leaf.push(new THREE.ConeGeometry(0.28, 1.9, 4).rotateZ(-Math.PI / 2 - 0.35).translate(0.95, 0, 0).rotateY(turn).translate(0, h + 0.1, z));
    }
  }
  // Steel gates standing open against each carriageway edge, on the campus side.
  const gateZ = -a.depth / 2 - 0.6, leaf = 3.8, gateH = 1.8;
  for (const s of [-1, 1]) for (const edge of [a.lane - a.span / 2 + 0.35, a.lane + a.span / 2 - 0.35]) {
    const x = s * edge;
    sets.gate.push(new THREE.BoxGeometry(0.12, gateH, 0.12).translate(x, gateH / 2, gateZ));
    sets.gate.push(new THREE.BoxGeometry(0.06, 0.08, leaf).translate(x, gateH - 0.1, gateZ - leaf / 2));
    sets.gate.push(new THREE.BoxGeometry(0.06, 0.08, leaf).translate(x, 0.2, gateZ - leaf / 2));
    for (let z = 0.3; z <= leaf; z += 0.3) sets.gate.push(new THREE.BoxGeometry(0.04, gateH - 0.2, 0.04).translate(x, gateH / 2, gateZ - z));
  }
  const group = new THREE.Group();
  group.name = 'entrance-arch';
  group.position.set(a.x, 0, a.z);
  const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
  const plain = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  const underMat = concreteMaterial(tex, '#f2efe7', { roughness: 0.8, paint: true });
  underMat.side = THREE.DoubleSide;
  const topMat = concreteMaterial(tex, '#c8b597', { roughness: 0.88 });
  topMat.side = THREE.DoubleSide;
  group.add(
    mesh(merge(sets.under), underMat, { name: 'entrance-arch-underside' }),
    mesh(merge(sets.top), topMat, { name: 'entrance-arches' }),
    mesh(merge(sets.soil), plain('#5f7a3c', 0.95), { name: 'entrance-arch-median', cast: false }),
    mesh(merge(sets.kerbYellow), plain('#e2b52a'), { name: 'entrance-arch-kerb' }),
    mesh(merge(sets.kerbBlack), plain('#262626'), { name: 'entrance-arch-kerb-black' }),
    mesh(merge(sets.leaf), plain('#3f6b2c', 0.9), { name: 'entrance-arch-planting' }),
    mesh(merge(sets.trunk), plain('#7d6a52', 0.95), { name: 'entrance-arch-palms' }),
    mesh(merge(sets.gate), plain('#d9a520', 0.6), { name: 'entrance-arch-gates' }),
  );
  // Colliders: the divider and the feet where the vaults meet the ground.
  const box = (cx, hx, hz) => ({ x: a.x + cx, z: a.z, hu: hx, hv: hz, ux: 1, uz: 0 });
  const obbs = [box(0, bedHalf, len)];
  for (const s of [-1, 1]) obbs.push(box(s * (a.lane + a.span / 2 + a.shell / 2), a.shell, a.depth / 2), box(s * (a.midSpan / 2 + a.shell / 2), 0.5, a.depth / 2));
  return { group, obbs };
}
