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
function pointedArch(span, band, rise, depth) {
  const inner = (s) => [(span / 2) * Math.sqrt(1 - s ** 1.7), rise * s];
  const outer = (s) => [(span / 2 + band) * Math.sqrt(1 - s ** 1.7), (rise + band * 1.3) * s];
  const shape = new THREE.Shape();
  const n = 24;
  shape.moveTo(-(span / 2 + band), 0);
  for (let i = 1; i <= n; i++) { const [x, y] = outer(i / n); shape.lineTo(-x, y); }
  for (let i = n - 1; i >= 0; i--) { const [x, y] = outer(i / n); shape.lineTo(x, y); }
  shape.lineTo(span / 2, 0);
  for (let i = 1; i < n; i++) { const [x, y] = inner(i / n); shape.lineTo(x, y); }
  for (let i = n; i >= 0; i--) { const [x, y] = inner(i / n); shape.lineTo(-x, y); }
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -depth / 2);
}

// Twin mustard arches over the main approach, meeting on a central pier.
export function buildEntranceArch(tex) {
  const a = ENTRANCE_ARCH, w = a.span / 2 + a.band;
  const pieces = [pointedArch(a.span, a.band, a.rise, a.depth).translate(-w, 0, 0), pointedArch(a.span, a.band, a.rise, a.depth).translate(w, 0, 0)];
  // End piers with a top that rises toward the outside.
  for (const s of [-1, 1]) {
    const slab = new THREE.Shape([[-1.4, 0], [1.4, 0], [1.4, s > 0 ? 7.0 : 5.8], [-1.4, s > 0 ? 5.8 : 7.0]].map(([x, y]) => new THREE.Vector2(x, y)));
    pieces.push(new THREE.ExtrudeGeometry(slab, { depth: a.depth + 0.4, bevelEnabled: false }).translate(s * (2 * w + 1.5), 0, -(a.depth + 0.4) / 2));
  }
  const group = new THREE.Group();
  group.name = 'entrance-arch';
  group.position.set(a.x, 0, a.z);
  group.add(mesh(mergeGeometries(pieces.map((g) => (g.index ? g.toNonIndexed() : g))), concreteMaterial(tex, '#efcf74', { roughness: 0.8, paint: true }), { name: 'entrance-arches' }));
  const kerb = new THREE.BoxGeometry(2.6, 0.2, 5).translate(0, 0.1, 0);
  group.add(mesh(kerb, concreteMaterial(tex, '#c9c4b5', { roughness: 0.9 }), { name: 'entrance-arch-median' }));
  const box = (cx, hx, hz) => ({ x: a.x + cx, z: a.z, hu: hx, hv: hz, ux: 1, uz: 0 });
  const obbs = [box(0, 1.3, 2.5), box(-(2 * w - a.band / 2), a.band / 2, a.depth / 2), box(2 * w - a.band / 2, a.band / 2, a.depth / 2)];
  for (const s of [-1, 1]) obbs.push(box(s * (2 * w + 1.5), 1.4, (a.depth + 0.4) / 2));
  return { group, obbs };
}
