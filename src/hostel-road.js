import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBuilder, box } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';
import { canvasMap, speckle } from './roadside-textures.js';
import { paneWindows } from './window-depth.js';
import { standLevel } from './terrain.js';
import { rng } from './rng.js';
import { CONTEXT, HOSTEL_ROAD, hostelRoadPoint } from './site.js';

// The road that climbs from the hostels to the college: the pink hostel front and
// a pierced block wall on the west, a planted bed and a stained compound wall on the
// east, and the power pylon behind it. All from one 2023 video (QpLCxJm3eoY, 77 to
// 80 s). Sizes are estimated from the people in it.
const R = HOSTEL_ROAD;
const HEADING = Math.atan2(R.a.x - R.b.x, R.a.z - R.b.z);
// Road axes: x runs east across the road and z runs back down it.
const lay = (g) => g.rotateY(HEADING).translate(R.a.x, 0, R.a.z);
const block = (w0, w1, y0, y1, s0, s1) => new THREE.BoxGeometry(w1 - w0, y1 - y0, s1 - s0).translate((w0 + w1) / 2, (y0 + y1) / 2, -(s0 + s1) / 2);
const solid = (w0, w1, y0, y1, s0, s1, su = 3) => box(new MeshBuilder(), w0, w1, y0, y1, -s1, -s0, { su }).build();

// Keeps one bay of wall level where the ground climbs, like the steps in its base.
function levelAt(g, p) {
  standLevel(g.attributes.position.array, [[p.x, p.z]]);
  return g;
}

function zone(s0, s1, w0, w1, maxY) {
  const c = hostelRoadPoint((s0 + s1) / 2, (w0 + w1) / 2);
  return { ...c, hu: (w1 - w0) / 2, hv: (s1 - s0) / 2, ux: Math.cos(HEADING), uz: -Math.sin(HEADING), ...(maxY && { maxY }) };
}

const SLAB = { width: 7.3, length: 14.6 };
// Pale concrete slabs with one long joint, cross joints and a hand-painted line.
function slabs() {
  return canvasMap(512, 1024, (c, r, w, h) => {
    speckle('#918c82', ['#858077', '#9d988c', '#7a766d'], 26000, 1.7)(c, r, w, h);
    for (let i = 0; i < 70; i++) {
      c.fillStyle = i % 3 ? 'rgba(120,114,104,.10)' : 'rgba(196,190,176,.12)';
      c.beginPath();
      c.ellipse(r() * w, r() * h, 14 + r() * 70, 30 + r() * 120, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(52,48,42,.62)';
    c.fillRect(w * .57, 0, 2, h);
    for (let i = 0; i < 3; i++) c.fillRect(0, (i + .5) * h / 3, w, 2);
    // Tyres and feet have worn the yellow line thin.
    c.fillStyle = '#c39a45';
    for (let y = 0; y < h; y += 3) if (r() < .9) c.fillRect(w * .4 / SLAB.width + r() * 1.5, y, w * .13 / SLAB.width - r() * 3, 3);
  }, 733);
}

function surface(scene) {
  const { west, east } = R.edge, width = east - west, g = new THREE.PlaneGeometry(width, R.to - R.from).rotateX(-Math.PI / 2);
  g.translate((west + east) / 2, .036, -(R.from + R.to) / 2);
  const { uv, position } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getX(i) - west) / SLAB.width, -position.getZ(i) / SLAB.length);
  const material = new THREE.MeshStandardMaterial({ map: slabs(), roughness: .93, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 });
  scene.add(mesh(lay(g), material, { name: 'hostel-road', cast: false }));
  const cover = new THREE.BoxGeometry(.86, .012, .62).translate(1.1, .044, -53);
  scene.add(mesh(lay(cover), new THREE.MeshStandardMaterial({ color: '#77736a', roughness: .85 }), { name: 'hostel-road-manhole', cast: false }));
}

// Posts, a solid base and block panels with square holes, one level bay at a time.
function screenWall(plaster, blocks, obbs) {
  const [from, to] = R.screen, bays = Math.round((to - from) / 2.4), bay = (to - from) / bays, face = R.edge.west - .1;
  for (let i = 0; i <= bays; i++) {
    const s = from + i * bay, first = i === 0, mid = hostelRoadPoint(s, face), half = first ? .26 : .17;
    plaster.push(levelAt(lay(solid(face - half * 2, face, -.5, first ? 3.15 : 2.85, s - half, s + half, 2)), mid));
    if (i === bays) break;
    const s0 = s + half, s1 = s + bay - .17, at = hostelRoadPoint((s0 + s1) / 2, face), level = (g) => levelAt(lay(g), at);
    plaster.push(level(solid(face - .3, face - .02, -.5, .78, s0, s1, 2)));
    const cols = 15, rows = 13, top = 2.62, x0 = face - .22, x1 = face - .1, bar = .036;
    const parts = [];
    for (let k = 0; k <= cols; k++) { const c = s0 + (s1 - s0) * k / cols; parts.push(block(x0, x1, .78, top, c - bar / 2, c + bar / 2)); }
    for (let k = 1; k <= rows; k++) { const y = .78 + (top - .78) * k / rows; parts.push(block(x0 + .004, x1 - .004, y - bar / 2, y + bar / 2, s0, s1)); }
    blocks.push(level(mergeGeometries(parts)));
  }
  obbs.push(zone(from - .26, to + .17, face - .4, face, 2.85));
  // Plain wall end at the top of the climb.
  plaster.push(lay(solid(face - .3, face, -.5, 2.5, to + 1.2, R.end, 2)));
  obbs.push(zone(to + 1.2, R.end, face - .3, face, 2.5));
}

function lowWestSide(plaster, obbs) {
  const face = R.edge.west - .1, [from, to] = R.parapet;
  plaster.push(lay(solid(face - .28, face, -.4, .48, from, to, 2)));
  obbs.push(zone(from, to, face - .28, face, .48));
  // Concrete box for cables or valves, with a loose lid.
  plaster.push(levelAt(lay(solid(face - 1.5, face + .1, -.4, .72, R.box - .85, R.box + .85, 2)), hostelRoadPoint(R.box, face)));
  plaster.push(levelAt(lay(solid(face - 1.15, face - .25, .72, .79, R.box - .5, R.box + .5, 2)), hostelRoadPoint(R.box, face)));
  obbs.push(zone(R.box - .85, R.box + .85, face - 1.5, face + .1, .79));
  // Solid plastered base below the overhanging bay of the grey block.
  plaster.push(levelAt(lay(solid(face - .5, face, -.5, 2.2, 46.4, R.screen[0] - .26, 2)), hostelRoadPoint(48, face)));
  obbs.push(zone(46.4, R.screen[0] - .26, face - .5, face, 2.2));
}

// Stained pink-cream plaster. Rain runs down from the coping and damp rises at the foot.
const PLASTER = 9.6;
function compoundPlaster() {
  return canvasMap(1024, 342, (c, r, w, h) => {
    speckle('#ecccb2', ['#e0bea3', '#f2d8c2', '#d6b397'], 9000, 2)(c, r, w, h);
    for (let i = 0; i < 46; i++) {
      const x = r() * w, y = h * (.3 + r() * .4), rad = 14 + r() * 46, g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, i % 3 ? 'rgba(160,108,78,.13)' : 'rgba(240,222,204,.3)');
      g.addColorStop(1, 'rgba(150,104,80,0)');
      c.fillStyle = g;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 80; i++) {
      const x = r() * w, length = h * (.12 + r() * .55), g = c.createLinearGradient(0, 0, 0, length);
      g.addColorStop(0, i % 4 ? 'rgba(112,90,76,.2)' : 'rgba(150,92,58,.28)');
      g.addColorStop(1, 'rgba(110,84,66,0)');
      c.fillStyle = g;
      c.fillRect(x, 0, 2 + r() * 10, length);
    }
    c.fillStyle = 'rgba(70,58,50,.45)';
    c.fillRect(0, 0, w, 5);
  }, 907);
}

function eastSide(scene, tex, q, obbs, kerbs) {
  const { side, from, to, height } = R.wall, [bed0, bed1] = R.bed, wall = new MeshBuilder(), length = to - from;
  box(wall, side, side + .24, -.4, height, -to, -from, { faces: 'tnsew' });
  const g = wall.build(), { uv, position, normal } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.abs(normal.getX(i)) > .5 ? position.getZ(i) : position.getX(i)) / PLASTER, position.getY(i) / height);
  const piers = [];
  for (let k = 0, n = Math.round(length / 3.2); k <= n; k++) {
    const s = from + .16 + (length - .32) * k / n;
    piers.push(block(side - .035, side + .02, -.4, height + .01, s - .15, s + .15));
  }
  const pierUv = mergeGeometries(piers);
  for (let i = 0; i < pierUv.attributes.uv.count; i++) pierUv.attributes.uv.setXY(i, pierUv.attributes.position.getZ(i) / PLASTER + .31, pierUv.attributes.position.getY(i) / height);
  scene.add(mesh(lay(mergeGeometries([g.toNonIndexed(), pierUv.toNonIndexed()])), new THREE.MeshStandardMaterial({ map: compoundPlaster(), roughness: .95 }), { name: 'hostel-road-wall' }));
  obbs.push(zone(from, to, side - .04, side + .24, height));

  // Two pale pipes on brackets along the foot of the wall.
  const pipes = [], pipe = (w, y, r, s0, s1) => new THREE.CylinderGeometry(r, r, s1 - s0, 8).rotateX(Math.PI / 2).translate(w, y, -(s0 + s1) / 2);
  pipes.push(pipe(side - .16, .46, .055, from + 1, 71), pipe(side - .12, .74, .04, from + 1, 66.5));
  for (let s = from + 2; s < 71; s += 3.2) pipes.push(block(side - .22, side, .38, .41, s - .02, s + .02), block(side - .2, side - .16, .03, .4, s - .02, s + .02));
  pipes.push(new THREE.CylinderGeometry(.055, .055, .9, 8).translate(side - .16, .9, -71), new THREE.CylinderGeometry(.04, .04, .56, 8).translate(side - .12, 1.02, -66.5));
  scene.add(mesh(lay(mergeGeometries(pipes.map((p) => p.toNonIndexed()))), new THREE.MeshStandardMaterial({ color: '#ead6c6', roughness: .7 }), { name: 'hostel-road-pipes' }));

  // The kerb is plain cream at the bottom and striped higher up.
  const stones = [], plain = 57;
  for (let s = from; s < to - .01; s += .5) stones.push([s, s < plain ? '#cbbba6' : Math.round(s * 2) % 2 ? '#1d1c1a' : '#e2a21f']);
  const kerb = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, .32, .494), new THREE.MeshStandardMaterial({ roughness: .85 }), stones.length);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), HEADING), one = new THREE.Vector3(1, 1, 1);
  stones.forEach(([s, color], i) => {
    const p = hostelRoadPoint(s + .25, (R.edge.east + bed0) / 2);
    kerb.setMatrixAt(i, matrix.compose(new THREE.Vector3(p.x, .09, p.z), turn, one));
    kerb.setColorAt(i, new THREE.Color(color));
  });
  kerb.receiveShadow = true;
  kerb.name = 'hostel-road-kerb';
  scene.add(kerb);
  for (let s = from; s < to; s += 5) kerbs.push(zone(s, Math.min(to, s + 5), R.edge.east, bed0, .22));

  // Dense dark ground cover, mounded between the kerb and the wall.
  const n = 4, rows = Math.ceil(length / .5), random = rng(617), cover = new THREE.PlaneGeometry(bed1 - bed0, length, n, rows).rotateX(-Math.PI / 2);
  cover.translate((bed0 + bed1) / 2, 0, -(from + to) / 2);
  const at = cover.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const across = i % (n + 1) / n;
    at.setY(i, .14 + .16 * Math.sin(Math.PI * Math.min(1, across * 1.15)) + random() * .07);
  }
  cover.computeVertexNormals();
  for (let i = 0; i < at.count; i++) cover.attributes.uv.setXY(i, at.getX(i) / 1.4, at.getZ(i) / 1.4);
  scene.add(mesh(lay(cover), new THREE.MeshStandardMaterial({ map: tex.grass, color: '#34582f', roughness: 1 }), { name: 'hostel-road-bed', cast: false }));
  if (q.tier === 'low') return;
  const blade = new THREE.BufferGeometry(), points = [];
  for (let k = 0; k < 14; k++) {
    const a = random() * 6.283, b = a + 1.57 + random(), r = random() * .16, h = .05 + random() * .08, x = Math.cos(a) * r, z = Math.sin(a) * r;
    points.push(x - .008, 0, z, x + .008, 0, z, x + Math.cos(b) * .09, h, z + Math.sin(b) * .09);
  }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const count = Math.round(length * (bed1 - bed0) * (q.tier === 'high' ? 30 : 14)), tufts = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#30502c', roughness: .95, side: THREE.DoubleSide }), count);
  const up = new THREE.Vector3(0, 1, 0), size = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const across = random(), p = hostelRoadPoint(from + random() * length, bed0 + .06 + across * (bed1 - bed0 - .1));
    matrix.compose(new THREE.Vector3(p.x, .13 + .15 * Math.sin(Math.PI * Math.min(1, across * 1.15)), p.z), turn.setFromAxisAngle(up, random() * 6.283), size.setScalar(.8 + random() * .7));
    tufts.setMatrixAt(i, matrix);
  }
  tufts.receiveShadow = true;
  tufts.name = 'hostel-road-cover';
  scene.add(tufts);
}

// A steel lattice tower. Its height and its arms are out of view, so they are typical
// sizes. The video shows overhead lines but not where they go, so none are drawn.
function pylon(scene, obbs) {
  const { x, z, half, height } = R.pylon, parts = [], waist = height * .66, ends = [1, .3, .16];
  const strut = (a, b, r) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), along = to.clone().sub(from);
    const g = new THREE.BoxGeometry(r, along.length(), r);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
    parts.push(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
  };
  const wide = (y) => half * (y < waist ? 1 + (ends[1] - 1) * y / waist : ends[1] + (ends[2] - ends[1]) * (y - waist) / (height - waist));
  const corner = (y, k) => { const r = wide(y); return [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]][k % 4]; };
  const levels = [0];
  while (levels.at(-1) < height - .8) levels.push(Math.min(height, levels.at(-1) + Math.max(1.3, wide(levels.at(-1)) * 1.75)));
  levels.forEach((y, i) => {
    if (!i) return;
    const below = levels[i - 1];
    for (let k = 0; k < 4; k++) {
      strut(corner(below, k), corner(y, k), .13);
      strut(corner(below, k), corner(y, k + 1), .07);
      strut(corner(below, k + 1), corner(y, k), .07);
      strut(corner(y, k), corner(y, k + 1), .07);
    }
  });
  for (const y of [waist, waist + 3.4, waist + 6.8]) for (const side of [-1, 1]) {
    const tip = [side * 3.6, y + .3, 0], r = wide(y);
    for (const k of [-1, 1]) { strut([side * r, y, k * r], tip, .08); strut([side * r, y + 1.1, k * r], tip, .07); }
    for (let i = 0; i < 7; i++) parts.push(new THREE.CylinderGeometry(.13, .13, .07, 8).translate(tip[0], tip[1] - .25 - i * .15, 0));
  }
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed())).rotateY(.5).translate(x, 0, z);
  scene.add(mesh(levelAt(g, R.pylon), new THREE.MeshStandardMaterial({ color: '#5d5f5e', roughness: .75 }), { name: 'hostel-road-pylon' }));
  const c = Math.cos(.5), s = Math.sin(.5);
  for (let k = 0; k < 4; k++) {
    const [px, , pz] = corner(0, k);
    obbs.push({ x: x + px * c + pz * s, z: z - px * s + pz * c, hu: .3, hv: .3, ux: 1, uz: 0 });
  }
}

const PINK = '#eaa298';
// One long side of the pink hostel: a deep slab at every floor, square piers, drain
// pipes and tall narrow windows with brown sashes that tilt open at the foot.
function hostelFront(b, { x, z, yaw, length }, { sheets, slabs, bits, panes, pipes }) {
  const FLOOR = 3.25, floors = Math.round(b.h / FLOOR), bays = Math.round(length / 3.2), bay = length / bays, random = rng(Math.round(length * 10));
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const corners = [-1, 1].flatMap((i) => [-1, 1].map((k) => [b.x + i * b.w / 2, b.z + k * b.d / 2]));
  const level = (g) => {
    g.rotateY(yaw).translate(x, 0, z);
    standLevel(g.attributes.position.array, corners);
    return g;
  };
  const bit = (list, u, y, out, w, h, d, color, tilt = 0) => {
    const at = [x + u * c + out * s, y, z - u * s + out * c];
    standLevel(at, corners);
    list.push({ at, size: [w, h, d], yaw, tilt, color });
  };
  sheets.push(level(box(new MeshBuilder(), -length / 2, length / 2, .5, b.h - .3, 0, .06, { faces: 'sew' }).build()));
  for (let f = 0; f < floors; f++) {
    const foot = f * FLOOR, top = foot + 2.72;
    slabs.push(level(box(new MeshBuilder(), -length / 2 - .1, length / 2 + .1, top, top + .13, 0, 1.05).build()));
    for (let k = 0; k < bays; k++) {
      const u = -length / 2 + (k + .5) * bay;
      bit(bits, u - bay / 2 + .2, foot + FLOOR / 2, .26, .4, FLOOR, .42, PINK);
      for (const [at, r] of [[-.82, .075], [.42, .06], [1.18, .075]]) if (random() < .9) bit(pipes, u + at, foot + FLOOR / 2, .17, r, FLOOR, r, PINK);
      for (const at of [-.42, .84]) {
        const y = foot + 1.62, open = random() < .7;
        bit(bits, u + at, y, .075, .72, 1.74, .05, '#5b4836');
        bit(panes, u + at, y + .02, .105, .6, 1.6, .02, '#171b1c');
        bit(bits, u + at, y - .4, open ? .27 : .13, .62, .82, .035, random() < .5 ? '#8a7350' : '#6f5a40', open ? -.42 : 0);
        bit(bits, u + at, y + .42, .13, .62, .05, .04, '#5b4836');
      }
    }
  }
}

function hostel(scene, tex) {
  const b = CONTEXT.find((c) => c.id === '5j'), parts = { sheets: [], slabs: [], bits: [], panes: [], pipes: [] };
  // The video shows the road side. The north side is not seen, so it repeats it.
  hostelFront(b, { x: b.x + b.w / 2, z: b.z, yaw: Math.PI / 2, length: b.d }, parts);
  hostelFront(b, { x: b.x, z: b.z - b.d / 2, yaw: Math.PI, length: b.w }, parts);
  const add = (m) => { m.userData.level = true; scene.add(m); };
  add(mesh(mergeGeometries(parts.sheets), concreteMaterial(tex, PINK, { paint: true }), { name: 'pink-hostel-front' }));
  add(mesh(mergeGeometries(parts.slabs), concreteMaterial(tex, '#c3b6a4', { paint: true }), { name: 'pink-hostel-sunshades' }));
  const glass = new THREE.MeshStandardMaterial({ roughness: .25 }), painted = () => new THREE.MeshStandardMaterial({ roughness: .75 });
  paneWindows(glass);
  for (const [list, geometry, material, name] of [[parts.panes, new THREE.BoxGeometry(), glass, 'pink-hostel-windows'],
    [parts.bits, new THREE.BoxGeometry(), painted(), 'pink-hostel-frames'],
    [parts.pipes, new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), painted(), 'pink-hostel-pipes']]) {
    const m = new THREE.InstancedMesh(geometry, material, list.length), at = new THREE.Matrix4(), turn = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach((p, i) => {
      turn.setFromEuler(e.set(p.tilt, p.yaw, 0, 'YXZ'));
      m.setMatrixAt(i, at.compose(new THREE.Vector3(...p.at), turn, new THREE.Vector3(...p.size)));
      m.setColorAt(i, new THREE.Color(p.color));
    });
    m.castShadow = m.receiveShadow = true;
    // The video shows sound paint here, so skip the chipped edges.
    material.userData.weathered = true;
    m.name = name;
    scene.add(m);
  }
}

// The grey block south of the hostel pushes a bay with one dark window over the road edge.
function greyBay(scene, tex) {
  const s0 = 41.5, s1 = 48.9, face = R.edge.west - .15, mid = hostelRoadPoint((s0 + s1) / 2, face), level = (g) => levelAt(lay(g), mid);
  const add = (m) => { m.userData.level = true; scene.add(m); };
  add(mesh(level(solid(face - 2.6, face, 3, 7.4, s0, s1)), concreteMaterial(tex, '#c4c3bc', { paint: true }), { name: 'hostel-road-bay' }));
  const frame = [block(face - .02, face + .05, 4.1, 6.5, s0 + 1.1, s1 - 1.1)], glass = [];
  for (let k = 0; k < 3; k++) { const w = (s1 - s0 - 2.4) / 3, a = s0 + 1.2 + k * w; glass.push(block(face + .03, face + .06, 4.2, 6.4, a + .04, a + w - .04)); }
  add(mesh(level(mergeGeometries(frame)), new THREE.MeshStandardMaterial({ color: '#2b2826', roughness: .6 }), { name: 'hostel-road-bay-frame' }));
  add(mesh(level(mergeGeometries(glass)), new THREE.MeshStandardMaterial({ color: '#5d6a6a', roughness: .12, metalness: .6 }), { name: 'hostel-road-bay-glass' }));
}

export function buildHostelRoad(scene, tex, q, obbs, kerbs) {
  const plaster = [], blocks = [];
  surface(scene);
  screenWall(plaster, blocks, obbs);
  lowWestSide(plaster, obbs);
  const add = (m) => { m.userData.level = true; scene.add(m); };
  add(mesh(mergeGeometries(plaster), concreteMaterial(tex, '#fffdf4', { paint: true }), { name: 'hostel-road-plaster' }));
  add(mesh(mergeGeometries(blocks), new THREE.MeshStandardMaterial({ color: '#e6e4dc', roughness: .9 }), { name: 'hostel-road-screen' }));
  // A green sheet leans in the gap at the end of the block wall.
  const sheet = new THREE.BoxGeometry(.03, 2.1, 1).rotateZ(.16).translate(R.edge.west - .02, 1.02, -(R.screen[1] + .72));
  scene.add(mesh(lay(sheet), new THREE.MeshStandardMaterial({ color: '#1f4a40', roughness: .6 }), { name: 'hostel-road-sheet' }));
  eastSide(scene, tex, q, obbs, kerbs);
  pylon(scene, obbs);
  hostel(scene, tex);
  greyBay(scene, tex);
}
