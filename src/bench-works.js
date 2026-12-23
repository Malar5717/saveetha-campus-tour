import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK, FACTORY_WALL, WALK, WALK_BANDS, WALK_LIFT, blockToWorld, walkLift, walkPoint, walkObb } from './site.js';
import { rng } from './rng.js';
import { gritAndLeaves, redClay, ringPaint, stainedWall, GRIT_TILE, CLAY_TILE, WALL_TILE } from './roadside-textures.js';

// Seat centres as arc length s along the walk (0 is the canteen end). Overhead film
// (X19zIr9OjwU, 7 to 13 s) shows about eight dark grates alternating with pale bench
// pads round the garden, and only grates beside the white block and the yard. The
// right turn stays empty (Rohith, #77). Four separate seats run from the 44 LPA board to
// the orange wall (count given by the maintainer, 23 December 2026). The spacing is estimated.
const GARDEN_SEATS = Array.from({ length: 6 }, (_, i) => 71.5 + 4.2 * i);
export const BENCH_S = [...GARDEN_SEATS, ...[2, 5.1, 8.2, 11.3].map(s => WALK.exit + s)];
export const GRATE_S = [22, 25, 28, 31, 50, 53, 56, 59, ...GARDEN_SEATS.map(s => s - 2.1)];

// Concrete rings stand two high on the kerb-side paver strip, not at the seats
// (December clips 111402 and 111433). About 1.12 m across and 0.94 m for
// the pair, scaled against a 0.9 by 0.6 m grate. Estimates, not measured.
export const CONCRETE_RING = { radius: .56, wall: .06, height: .47, w: 1.5 };
// A second pair stands by the grit, just before the garden seats (111433 4.5 s).
export const RING_STACKS = [{ s: 13.2, paint: 'green' }, { s: 15, paint: 'maroon' }, { s: 61.4, paint: 'green' }, { s: 62.8, paint: 'maroon' }];
// Walking line along the pavement, in metres outward. It slips inside the rings.
export const benchLane = (s) => RING_STACKS.some(r => Math.abs(r.s - s) < 1.4) ? .3 : .82;
// Square inspection boxes with a stepped lip, about 0.8 m square and 0.6 m
// tall, at the canteen end of the paver strip (111402 13.0 to 15.9 s).
// They sit against the kerb so a walker still passes.
export const INSPECTION_BOXES = { s: [1, 2.15], w: 1.62, side: .8, height: .6 };
// The works sit in the open yard between the white block and the garden. Grit and
// soil heaps stand 1.5 to 2 m tall (111433 0 to 5 s, 8.25 to 9.75 s).
export const HEAPS = [
  { s: 43.2, w: -4.2, rx: 2.2, rz: 1.5, height: 1.7, kind: 'grit' },
  { s: 60.6, w: -4.6, rx: 2.2, rz: 2.2, height: 1.9, kind: 'soil' },
  { s: 45, w: -10, rx: 1.9, rz: 1.6, height: 1.5, kind: 'soil' },
  // Low spoil banks farther into the yard. Their footprints are estimates.
  { s: 50, w: -13, rx: 3.1, rz: 1.8, height: 1.05, kind: 'soil' },
  { s: 57, w: -17.5, rx: 3.6, rz: 2.1, height: 1.45, kind: 'soil' },
  { s: 45, w: -18.5, rx: 2.8, rz: 1.6, height: .85, kind: 'grit' },
];
// Rebar cage columns about 3 m tall stand on the yard side (111402 9.0 s).
export const REBAR_COLUMNS = [{ s: 46.6, w: -7.2 }, { s: 58, w: -7.4 }];
// Shallow excavation behind the seats. Its depth is not measured, so only the
// dark floor and the soil bund round it are modelled.
export const EXCAVATION = { s0: 47, s1: 57, w0: -6.2, w1: -3 };

// Tape follows the soil behind the seats, only beside the active works.
export const WORKS_TAPE = { start: 40, end: 62, w: -1.1 };

// 15 Dec 2026, roadside clips 111402, 111433 and 111523. Sizes and locations
// are estimates, positioned from the shared walk centre line.
export function buildBenchWorks(scene, obbs) {
  const random = rng(55);
  const buckets = { plain: [], grit: [], clay: [], green: [], maroon: [] };

  function tint(geometry, color, mottled = false) {
    const base = new THREE.Color(color), shade = new THREE.Color();
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(3 * count);
    for (let i = 0; i < count; i++) {
      shade.copy(base).multiplyScalar(mottled ? .72 + random() * .52 : 1).toArray(colors, 3 * i);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  }
  // Place a geometry built around the origin at arc length s, w outward.
  function put(bucket, geometry, s, w, y = 0, { color = null, mottled = false, turn = 0 } = {}) {
    const p = walkPoint(s, w);
    if (w >= WALK_BANDS.ledge[0] && w <= WALK_BANDS.kerb[1]) y += walkLift(s);
    geometry.rotateY(-(p.h + turn)).translate(p.u, y, p.v);
    if (color !== null) tint(geometry, color, mottled);
    buckets[bucket].push(geometry);
  }
  const box = (len, h, wid) => new THREE.BoxGeometry(len, h, wid);

  const { start, end, w: tapeW } = WORKS_TAPE;
  const segments = 6, stakes = [start];
  for (let s = start + 4; s < end; s += 4) stakes.push(s);
  stakes.push(end);
  stakes.forEach((s, i) => {
    put('plain', new THREE.CylinderGeometry(.019, .024, 1.12, 6), s, tapeW, .56, { color: 0xaa875a });
    if (!i) return;
    for (const height of [.48, .98]) {
      const at = (j) => {
        const p = walkPoint(stakes[i - 1] + (s - stakes[i - 1]) * j / segments, tapeW);
        return { u: p.u, v: p.v, y: height - .1 * Math.sin(Math.PI * j / segments) };
      };
      for (let j = 0; j < segments; j++) {
        const a = at(j), b = at(j + 1);
        const du = b.u - a.u, dv = b.v - a.v, dy = b.y - a.y, run = Math.hypot(du, dv);
        // White tape with a red printed band, laid along the droop.
        for (const [tall, thick, color] of [[.09, .004, 0xf1efea], [.045, .012, 0xc23a30]]) {
          const strip = new THREE.BoxGeometry(Math.hypot(run, dy), tall, thick);
          strip.rotateZ(Math.atan2(dy, run)).rotateY(-Math.atan2(dv, du));
          strip.translate((a.u + b.u) / 2, (a.y + b.y) / 2, (a.v + b.v) / 2);
          buckets.plain.push(tint(strip, color));
        }
      }
    }
  });

  // Loose rubble and brick bats stay on the yard side of the pavement.
  const chip = (size, w) => {
    const piece = new THREE.OctahedronGeometry(size);
    piece.setIndex(Array.from({ length: piece.attributes.position.count }, (_, j) => j));
    return piece.scale(1, .54, .8).rotateY(w * Math.PI);
  };
  for (let i = 0; i < 150; i++) {
    const s = random() * WORKS_TAPE.end, w = -1.2 - random() * .45;
    const stoneColor = [0x8c8a86, 0x7e3b28, 0xa4a19a, 0xb98c63][i % 4];
    const size = .025 + random() * random() * .13, turn = random();
    const fragment = i % 10 ? chip(size, turn) : box(size * 2.6, .035, size * 1.5).rotateY(turn * Math.PI);
    put('plain', fragment, s, w, .06, { color: stoneColor, mottled: true });
  }

  // One uneven mound per heap, with loose fragments round the toe. The mound
  // is a ring grid rotated flat, then lifted to a rounded, lumpy profile.
  for (const heap of HEAPS) {
    const { s, w, rx, rz, height, kind } = heap;
    const mound = new THREE.RingGeometry(.0001, 1, 30, 12).rotateX(-Math.PI / 2);
    const points = mound.attributes.position, uv = mound.attributes.uv;
    const phase = random() * 6;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), z = points.getZ(i), r = Math.hypot(x, z);
      const angle = Math.atan2(z, x);
      const lump = 1 + .1 * Math.sin(5 * angle + phase) + (random() - .5) * .08;
      const profile = Math.max(0, 1 - (r * lump) ** 1.3) * Math.min(1, (1 - r) * 8);
      points.setXYZ(i, x * rx * lump, height * profile * (1 + (random() - .5) * .16), z * rz * lump);
      uv.setXY(i, x * rx / (kind === 'grit' ? GRIT_TILE : CLAY_TILE), z * rz / (kind === 'grit' ? GRIT_TILE : CLAY_TILE));
    }
    mound.computeVertexNormals();
    put(kind === 'grit' ? 'grit' : 'clay', mound, s, w, .05);
    obbs.push(walkObb(s, w, rx * .62, rz * .62));
    for (let i = 0; i < 26; i++) {
      const a = random() * Math.PI * 2, d = .85 + random() * .35;
      const stoneColor = kind === 'grit' ? [0x8a8c8d, 0x6c6d6e][i % 2] : [0x8c3f2b, 0x9a8a78, 0x7e3b28][i % 3];
      const edgeW = Math.min(tapeW - .1, w + Math.sin(a) * rz * d);
      put('plain', chip(.015 + random() * .05, random()), s + Math.cos(a) * rx * d, edgeW, .07, { color: stoneColor, mottled: true });
    }
  }

  // Two-ring concrete stacks, painted flat with a bare grey bore and chipped rims.
  const paints = { green: ringPaint('#43a05c'), maroon: ringPaint('#7c2a33') };
  for (const { s, paint } of RING_STACKS) {
    const { radius, wall, height, w } = CONCRETE_RING, bore = radius - wall;
    for (let level = 0; level < 2; level++) {
      const y = height * (level + .5), turn = random() * 6;
      put(paint, new THREE.CylinderGeometry(radius, radius, height, 28, 1, true), s, w, y, { turn });
      put('plain', new THREE.CylinderGeometry(bore, bore, height, 28, 1, true), s, w, y, { color: 0x938978, mottled: true });
    }
    put('plain', new THREE.RingGeometry(bore, radius, 28).rotateX(-Math.PI / 2), s, w, 2 * height + .003, { color: 0xb9b0a0 });
    // The stack stops at its painted top, so a walker can jump onto it.
    obbs.push({ ...walkObb(s, w, radius - .02, radius - .02), maxY: walkLift(s) + 2 * height, surface: true });
  }

  // Inspection boxes: a tall outer wall and a lower inner step round a dark pit.
  const { side, height: boxHeight } = INSPECTION_BOXES;
  for (const s of INSPECTION_BOXES.s) {
    const w = INSPECTION_BOXES.w;
    const walls = (outer, thick, h, color) => {
      for (const sign of [-1, 1]) {
        put('plain', box(outer, h, thick), s, w + sign * (outer - thick) / 2, h / 2, { color, mottled: true });
        put('plain', box(thick, h, outer - 2 * thick), s + sign * (outer - thick) / 2, w, h / 2, { color, mottled: true });
      }
    };
    walls(side, .14, boxHeight, 0xb6b5b0);
    walls(side - .28, .06, boxHeight - .2, 0xa9a8a3);
    put('plain', new THREE.PlaneGeometry(side - .4, side - .4).rotateX(-Math.PI / 2), s, w, .05, { color: 0x1a1a1b });
    obbs.push({ ...walkObb(s, w, side / 2, side / 2), maxY: WALK_LIFT + boxHeight, surface: true });
  }

  // Rebar cage columns: four corner bars with square ties every 0.25 m.
  const rust = 0x70503c;
  for (const { s, w } of REBAR_COLUMNS) {
    const half = .16, tall = 3;
    for (const dx of [-half, half]) for (const dz of [-half, half]) {
      put('plain', new THREE.CylinderGeometry(.009, .009, tall, 5), s + dx, w + dz, tall / 2, { color: rust });
    }
    for (let y = .15; y < tall; y += .25) {
      for (const sign of [-1, 1]) {
        put('plain', box(2 * half, .012, .012), s, w + sign * half, y, { color: rust });
        put('plain', box(.012, .012, 2 * half), s + sign * half, w, y, { color: rust });
      }
    }
    obbs.push(walkObb(s, w, half + .05, half + .05));
  }
  // A flat rebar mat lies on the soil (111433 10.25 s).
  for (let i = 0; i < 9; i++) put('plain', box(2.2, .014, .014), 29, -7 + (i - 4) * .15, .062, { color: rust });
  for (let i = 0; i < 12; i++) put('plain', box(.014, .014, 1.2), 29 + (i - 5.5) * .19, -7, .076, { color: rust });

  // Excavation floor behind the seats, edged by a low soil bund.
  const { s0, s1, w0, w1 } = EXCAVATION;
  put('plain', new THREE.PlaneGeometry(s1 - s0, w1 - w0).rotateX(-Math.PI / 2), (s0 + s1) / 2, (w0 + w1) / 2, .062, { color: 0x4a2c1c, mottled: true });
  for (const [s, w, rx, rz] of [[(s0 + s1) / 2, w0 - .3, (s1 - s0) / 2 + .4, .45], [(s0 + s1) / 2, w1 + .3, (s1 - s0) / 2, .4]]) {
    const bund = new THREE.RingGeometry(.0001, 1, 24, 4).rotateX(-Math.PI / 2);
    const p = bund.attributes.position, uv = bund.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      p.setXYZ(i, x * rx, .4 * Math.max(0, 1 - r * r) ** 1.3 * (.85 + random() * .3), z * rz);
      uv.setXY(i, x * rx / CLAY_TILE, z * rz / CLAY_TILE);
    }
    bund.computeVertexNormals();
    put('clay', bund, s, w, .05);
  }

  // Factory wall as one mapped strip with a coping. Length along the wall drives the map.
  const { points, height: wallH } = FACTORY_WALL, faces = [];
  let along = 0;
  for (let i = 1; i < points.length; i++) {
    const [u0, v0] = points[i - 1], [u1, v1] = points[i];
    const length = Math.hypot(u1 - u0, v1 - v0), turn = Math.atan2(v1 - v0, u1 - u0);
    const face = new THREE.BoxGeometry(length, wallH, .24), uv = face.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setX(j, (along + uv.getX(j) * length) / WALL_TILE);
    const set = (g, y) => g.rotateY(-turn).translate((u0 + u1) / 2, y, (v0 + v1) / 2);
    faces.push(set(face, wallH / 2));
    buckets.plain.push(tint(set(box(length + .1, .1, .36), wallH + .05), 0xa39c8e));
    const c = blockToWorld((u0 + u1) / 2, (v0 + v1) / 2), a = BLOCK.a + turn;
    obbs.push({ x: c.x, z: c.z, hu: length / 2, hv: .18, ux: Math.cos(a), uz: Math.sin(a) });
    along += length;
  }
  buckets.wall = faces;

  const mesh = (bucket, material) => {
    if (!buckets[bucket].length) return;
    const m = new THREE.Mesh(mergeGeometries(buckets[bucket]), material);
    m.rotation.y = -BLOCK.a;
    m.position.set(BLOCK.x, 0, BLOCK.z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  const standard = (extra) => new THREE.MeshStandardMaterial({ roughness: .92, ...extra });
  mesh('plain', standard({ vertexColors: true, side: THREE.DoubleSide }));
  mesh('grit', standard({ map: gritAndLeaves(), roughness: 1 }));
  mesh('clay', standard({ map: redClay(), roughness: 1 }));
  mesh('green', standard({ map: paints.green, roughness: .8 }));
  mesh('maroon', standard({ map: paints.maroon, roughness: .8 }));
  mesh('wall', standard({ map: stainedWall() }));
}
