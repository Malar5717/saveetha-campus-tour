import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBuilder, box, cap } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';
import { canvasMap } from './roadside-textures.js';
import { paneWindows } from './window-depth.js';
import { standLevel } from './terrain.js';
import { rng } from './rng.js';
import { CONTEXT } from './site.js';
import { noyyalFront } from './noyyal.js';

// The tall hostel south of the pond, with a stair tower on its south side. The south
// front follows a September 2026 aerial video, the pond side and the west end one from
// July 2025. Ten floors were counted. The floor height is typical, not measured. No
// photo shows the east end. Only the tower's ground floor is known, from its door.
const FLOOR = 3.3;
const SLAB = CONTEXT.find((b) => b.id === '5b'), TOWER = CONTEXT.find((b) => b.id === '5m');
const edges = (b) => ({ west: b.x - b.w / 2, east: b.x + b.w / 2, north: b.z - b.d / 2, south: b.z + b.d / 2, h: b.h, floors: Math.floor(b.h / FLOOR) });
const S = edges(SLAB), W = edges(TOWER);
const DEEP = 1.3; // the south front stands this far off the wall behind it

const PALE = '#cfccc4', DARK = '#23272a', GREY = '#8b8f91';
const GLASS = ['#30363b', '#363d43', '#2b3034', '#3b4146'];

// The south front from west to east. P is a wide glazed panel, s a narrow open slot, B the
// brick-coloured strip and | a thicker column.
const SOUTH_WEST = 'PPBsPPsP', SOUTH_EAST = 'sPsP|PsPs|PPsP|PsP';
const WIDE = { P: 3, s: 1.3, B: 3, '|': .35 };
const COLUMN = .42;

// Shares a stretch of wall between the strips of a pattern.
export function strips(pattern, from, to) {
  const list = [...pattern], bare = list.reduce((sum, kind) => sum + WIDE[kind] + COLUMN, COLUMN), k = (to - from) / bare;
  let x = from + COLUMN * k;
  return list.map((kind) => {
    const strip = { kind, from: x, to: x + WIDE[kind] * k };
    x = strip.to + COLUMN * k;
    return strip;
  });
}

// One face of a building. `u` runs along the wall in world metres and `out` away from it.
const FACES = {
  south: { yaw: 0, at: (u, out, b) => [u, b.south + out] },
  north: { yaw: Math.PI, at: (u, out, b) => [u, b.north - out] },
  west: { yaw: -Math.PI / 2, at: (u, out, b) => [b.west - out, u] },
  east: { yaw: Math.PI / 2, at: (u, out, b) => [b.east + out, u] },
};
export function face(name, b, bits, panes) {
  const { yaw, at } = FACES[name];
  const piece = (list) => (u, y, out, w, h, d, color) => {
    const [x, z] = at(u, out, b);
    list.push({ at: [x, y, z], size: [w, h, d], yaw, color });
  };
  const solid = (builder, u0, u1, y0, y1, out0, out1) => {
    const [xa, za] = at(u0, out0, b), [xb, zb] = at(u1, out1, b);
    box(builder, Math.min(xa, xb), Math.max(xa, xb), y0, y1, Math.min(za, zb), Math.max(za, zb));
  };
  return { bit: piece(bits), pane: piece(panes), solid };
}

function southFront(parts, detail) {
  const { bit, pane, solid } = face('south', S, parts.bits, parts.panes), random = rng(5201);
  const front = [...strips(SOUTH_WEST, S.west, W.west), ...strips(SOUTH_EAST, W.east, S.east)];
  const rails = (u, w, y, out) => { for (const up of [.35, .7, 1.05]) bit(u, y + up, out, w, .05, .05, PALE); };
  for (let f = 1; f <= S.floors; f++) for (const [from, to] of [[S.west, W.west], [W.east, S.east]]) solid(parts.white, from, to, f * FLOOR - .42, f * FLOOR, -DEEP, .1);
  for (const [k, strip] of front.entries()) {
    const { kind, from, to } = strip, u = (from + to) / 2, w = to - from, next = front[k + 1];
    solid(parts.white, from - COLUMN, from, 0, S.h, -DEEP, .22);
    if (!next || next.from - to > 1) solid(parts.white, to, to + COLUMN, 0, S.h, -DEEP, .22);
    if (kind === '|') { solid(parts.white, from, to, 0, S.h, -DEEP, .3); continue; }
    if (kind === 'B') solid(parts.white, from, to, 0, FLOOR, -DEEP, -.2);
    for (let f = 0; f < S.floors; f++) {
      const y = f * FLOOR, open = f < 2;
      if (kind === 'B') {
        if (f) solid(parts.brick, from, to, y, y + FLOOR - .42, -DEEP, -.1);
        continue;
      }
      if (kind === 'P' && !open) {
        const h = FLOOR - .42;
        pane(u, y + h / 2, -.3, w, h, .04, GLASS[Math.floor(random() * GLASS.length)]);
        bit(u, y + .06, -.26, w, .12, .1, GREY);
        if (detail) for (const at of [-1, 1]) bit(u + at * w / 6, y + h / 2, -.27, .06, h, .06, GREY);
        bit(u, y + h * .68, -.27, w, .06, .06, GREY);
        continue;
      }
      // An open balcony: a dark door in the wall behind and a railing in front.
      pane(u - w * .1, y + 1.15, -DEEP + .03, Math.min(1.7, w * .7), 2.2, .04, DARK);
      if (f) rails(u, w, y, 0);
    }
  }
}

// A small two-leaf window in a pale surround with a sill.
export function smallWindow({ bit, pane }, u, y, w, h, on = 0) {
  bit(u, y, on + .03, w + .16, h + .16, .06, PALE);
  pane(u, y, on + .055, w, h, .02, DARK);
  bit(u, y, on + .07, .05, h, .03, GREY);
  bit(u, y - h / 2 - .08, on + .09, w + .3, .06, .18, PALE);
}

// Rows of small windows, each with a long dark sunshade over it.
function windowRow(side, floors, u, { shade, w = .85, h = .85, shift = 0 }, detail) {
  const { bit } = side;
  for (let f = 0; f < floors; f++) {
    const y = f * FLOOR;
    smallWindow(side, u + shift, y + 1.55, w, h);
    if (!shade) continue;
    bit(u, y + 2.62, .1, shade, .34, .2, '#4a4642');
    bit(u, y + 2.82, .27, shade + .1, .08, .56, '#5a544d');
    if (detail) for (const at of [-.25, 0, .25]) bit(u + at * shade, y + 2.62, .21, .07, .34, .04, PALE);
  }
}

// An upright strip of slats, dark on some floors and pale on others.
function slatStrip({ bit }, floors, u, w, detail) {
  for (let f = 0; f < floors; f++) {
    const y = f * FLOOR + .25, h = FLOOR - .7, dark = f % 2;
    bit(u, y + h / 2, .02, w, h, .05, dark ? '#6f7371' : '#b5b2aa');
    if (detail) for (let k = 0; k < 6; k++) bit(u, y + (k + .5) * h / 6, .07, w, .07, .1, dark ? GREY : PALE);
  }
}

function pondSide(parts, detail) {
  const side = face('north', S, parts.bits, parts.panes), brick = [70, 74.8], group = 10.7;
  windowRow(side, S.floors, S.west + 1.5, { w: .7 }, detail);
  for (let k = 0; k < 5; k++) {
    const u = S.west + 3 + k * group;
    for (const at of [2.2, 6.6]) windowRow(side, S.floors, u + at, { shade: 3.1, shift: .7 }, detail);
    slatStrip(side, S.floors, u + 9.7, 1.3, detail);
  }
  for (const at of [77.4, 81.8]) windowRow(side, S.floors, at, { shade: 3.1, shift: .7 }, detail);
  windowRow(side, S.floors, 85.6, { w: .7 }, detail);
  // The brick-coloured bay stands forward and ends in a box above the roof.
  side.solid(parts.white, ...brick, 0, S.h + 3, -7, .7);
  for (let f = 0; f < S.floors; f++) side.solid(parts.brick, brick[0] + .3, brick[1] - .3, f * FLOOR + .3, (f + 1) * FLOOR, .7, .78);
}

function westEnd(parts, detail) {
  const end = face('west', S, parts.bits, parts.panes), middle = (S.north + S.south) / 2;
  for (const at of [-5.7, 5.7]) windowRow(end, S.floors, middle + at, { shade: 4, w: 1.2, h: .9 }, detail);
  slatStrip(end, S.floors, middle, 1.7, detail);
}

function roof(parts) {
  const { white, top, bits } = parts, rim = .22, high = S.h + 1;
  cap(top, [[S.west, S.north], [S.east, S.north], [S.east, S.south], [S.west, S.south]], S.h + .02);
  box(white, S.west, S.east, S.h, high, S.north, S.north + rim);
  box(white, S.west, S.east, S.h, high, S.south - rim, S.south);
  box(white, S.west, S.west + rim, S.h, high, S.north, S.south);
  box(white, S.east - rim, S.east, S.h, high, S.north, S.south);
  for (const [x0, x1, z0, z1] of [[18.5, 24, -179, S.south], [24.5, 28, S.north, -183]]) box(white, x0, x1, S.h, S.h + 3, z0, z1);
  // Pairs of small shafts stand along both edges.
  for (const x of [34, 53, 60, 67, 78]) for (const at of [0, 2]) bits.push({ at: [x + at, S.h + .7, S.south - .8], size: [1.1, 1.4, 1], yaw: 0, color: PALE });
  for (const x of [37, 59]) for (const at of [0, 2]) bits.push({ at: [x + at, S.h + .7, S.north + .8], size: [1.1, 1.4, 1], yaw: 0, color: PALE });
}

export function tanks(list, y) {
  const tint = (g, color) => {
    const c = new THREE.Color(color), n = g.attributes.position.count;
    return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  };
  return mergeGeometries(list.flatMap(([x, z, color]) => [
    tint(new THREE.CylinderGeometry(1.15, 1.15, 2, 20).translate(x, y + 1.4, z), color),
    tint(new THREE.CylinderGeometry(.4, 1.1, .4, 20).translate(x, y + 2.6, z), color),
  ]));
}

function stairTower(parts, detail) {
  const { white, brick } = parts, slot = [42.6, 44.7], back = W.south - 2.4, front = face('south', W, parts.bits, parts.panes);
  box(white, W.west, slot[0], 0, W.h, W.north, W.south);
  box(white, slot[1], W.east, 0, W.h, W.north, W.south);
  box(white, ...slot, 0, W.h, W.north, back);
  cap(parts.top, [[W.west, W.north], [W.east, W.north], [W.east, W.south], [W.west, W.south]], W.h + .02);
  for (const [x0, x1, z0, z1] of [[W.west, W.east, W.south - .2, W.south], [W.west, W.west + .2, W.north, W.south], [W.east - .2, W.east, W.north, W.south]]) box(white, x0, x1, W.h, W.h + .7, z0, z1);
  box(white, W.east - 5, W.east, W.h, W.h + 3, W.north, W.north + 5);
  const west = face('west', W, parts.bits, parts.panes), east = face('east', W, parts.bits, parts.panes), north = face('north', W, parts.bits, parts.panes);
  for (let f = 0; f < W.floors; f++) {
    const y = f * FLOOR;
    // The landings of the stair show in the open slot, floor by floor.
    box(white, ...slot, y - .25, y, back, W.south - .1);
    if (f > 1) box(white, ...slot, y + FLOOR / 2 - .2, y + FLOOR / 2, back, back + 1.1);
    front.bit((slot[0] + slot[1]) / 2, y + FLOOR / 2, -2.38, slot[1] - slot[0], FLOOR, .03, '#4a4845');
    if (f > 1) for (const up of [.4, .75, 1.1]) front.bit((slot[0] + slot[1]) / 2, y + up, -.2, slot[1] - slot[0], .05, .05, '#5a5d5f');
    if (f > 1) {
      box(brick, W.west + .9, slot[0] - .35, y + .16, y + FLOOR - .16, W.south, W.south + .07);
      box(brick, slot[1] + .45, slot[1] + 1.9, y + .16, y + FLOOR - .16, W.south, W.south + .07);
      for (const [from, to] of [[W.north, W.north + 2.2], [W.south - 2.2, W.south - .2]]) box(brick, W.west - .07, W.west, y + .16, y + FLOOR - .16, from, to);
      smallWindow(front, W.west + 1.45, y + 1.6, .6, .7, .07);
    }
    for (const u of [W.north + 2.9, W.south - 2.9]) smallWindow(west, u, y + 1.6, .95, 1.05);
    for (const u of [W.north + 4, W.south - 3]) smallWindow(east, u, y + 1.6, .8, .9);
  }
  noyyalFront(parts, front, FLOOR, detail);
  // Only the floor above the hostel roof shows on this side.
  for (const u of [38.5, 41.5, 46]) smallWindow(north, u, S.h + 2, .8, .9);
}

// Dusty brick in running bond, ten bricks by twenty-four courses.
const BRICKS = [2.3, 1.82];
export function brickwork() {
  const draw = (mortar, shade) => (c, random, w, h) => {
    const bw = w / 10, bh = h / 24;
    c.fillStyle = mortar;
    c.fillRect(0, 0, w, h);
    for (let row = 0; row < 24; row++) for (let k = 0; k < 10; k++) {
      const x = (k + (row % 2) / 2) * bw;
      c.fillStyle = shade(random());
      for (const at of [x, x - w]) c.fillRect(at + 1.2, row * bh + 1.2, bw - 2.4, bh - 2.4);
    }
  };
  const tone = (t) => `rgb(${148 + t * 34},${84 + t * 24},${64 + t * 20})`;
  const map = canvasMap(512, 512, draw('#a08c7c', tone), 5203), bumpMap = canvasMap(512, 512, draw('#555', () => '#ddd'), 5203, { srgb: false });
  for (const t of [map, bumpMap]) t?.repeat.set(3 / BRICKS[0], 3 / BRICKS[1]);
  return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 1, roughness: .92 });
}

// The photos show newer paint here than on the older blocks, so the rain stains are fainter.
export function cleanPaint(tex) {
  const mat = concreteMaterial(tex, new THREE.Color('#e9e7e1').multiplyScalar(1.2), { paint: true });
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, renderer) => {
    before(sh, renderer);
    const stained = 'texture2D(map, vMapUv, level * 7.)';
    sh.fragmentShader = sh.fragmentShader.replace(stained, `mix(${stained}, texture2D(map, vMapUv, 7.), .6)`);
  };
  mat.customProgramCacheKey = () => `clean${key}`;
  return mat;
}

export function boxes(list, material, name) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, list.length), at = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((p, i) => {
    m.setMatrixAt(i, at.compose(new THREE.Vector3(...p.at), turn.setFromAxisAngle(up, p.yaw), new THREE.Vector3(...p.size)));
    m.setColorAt(i, new THREE.Color(p.color));
  });
  m.castShadow = m.receiveShadow = true;
  m.name = name;
  return m;
}

export function buildSouthHostel(scene, tex, q) {
  const detail = q.tier !== 'low', parts = { white: new MeshBuilder(), brick: new MeshBuilder(), top: new MeshBuilder(), bits: [], panes: [] };
  box(parts.white, S.west, S.east, 0, S.h, S.north, S.south - DEEP, { su: 7 });
  southFront(parts, detail);
  pondSide(parts, detail);
  westEnd(parts, detail);
  stairTower(parts, detail);
  roof(parts);
  const corners = [S, W].flatMap((b) => [[b.west, b.north], [b.east, b.north], [b.east, b.south], [b.west, b.south]]);
  const level = (g) => { standLevel(g.attributes.position.array, corners); return g; };
  for (const p of [...parts.bits, ...parts.panes]) standLevel(p.at, corners);
  const add = (m) => { m.userData.level = true; scene.add(m); };
  add(mesh(level(parts.white.build()), cleanPaint(tex), { name: 'south-hostel-walls' }));
  add(mesh(level(parts.brick.build()), brickwork(), { name: 'south-hostel-brick' }));
  add(mesh(level(parts.top.build()), concreteMaterial(tex, new THREE.Color('#efebe2').multiplyScalar(1.7), { paint: true }), { name: 'south-hostel-roof', cast: false }));
  add(mesh(level(tanks([[31, -184.5, '#222426'], [34.2, -183.6, '#e8e8e4'], [77.5, -175, '#222426']], S.h)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), { name: 'south-hostel-tanks' }));
  const glass = new THREE.MeshStandardMaterial({ roughness: .3 });
  paneWindows(glass);
  scene.add(boxes(parts.panes, glass, 'south-hostel-windows'));
  // Chipped edges belong on older paint.
  const frames = new THREE.MeshStandardMaterial({ roughness: .8 });
  frames.userData.weathered = true;
  scene.add(boxes(parts.bits, frames, 'south-hostel-frames'));
}
