import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBuilder, box, cap } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';
import { canvasMap, wornConcrete, CONCRETE_TILE } from './roadside-textures.js';
import { paneWindows } from './window-depth.js';
import { rng } from './rng.js';
import { CONTEXT, lowRoadZ } from './site.js';
import { face, smallWindow, brickwork, cleanPaint, boxes, tanks } from './south-hostel.js';
import { corrugated, scatter } from './slope-foot.js';

// The brick block at the foot of the hostel road, with the Porunai name board at its east
// corner. A May 2026 walk and a March 2023 front photo show the front and the east end.
// Bays, floor heights and the porch are estimated from them and a March 2026 satellite
// photo. No photo shows the west end or the back, so those are plain.
const PLOT = CONTEXT.find((b) => b.id === '5k');
const B = { west: PLOT.x - PLOT.w / 2, east: PLOT.x + PLOT.w / 2, north: PLOT.z - PLOT.d / 2, south: PLOT.z + PLOT.d / 2, h: PLOT.h };
const FLOOR = 3.4, BAYS = 17, BAY = (B.east - B.west) / BAYS;
const pier = (i) => B.west + i * BAY;
// Three bays in the middle make the entrance.
const DOOR = { from: pier(7), to: pier(10) }, PORCH = { south: B.south + 8.8, soffit: 6.45, top: 7.15 };
const STEPS = { west: 121, east: 129, front: B.south + 6.4, tread: .32, rise: .15, count: 6 };
const RAMP = { west: 113.4, east: STEPS.west, back: B.south + .1, front: B.south + 1.5, top: STEPS.rise * STEPS.count };

const FRAME = '#e3e1d9', OLIVE = '#737e76', GREY = '#8b8f91', DARK = '#23272a';
const GLASS = ['#47555f', '#3f4d58', '#525f66', '#36424b', '#5a6366'];

// One small box, placed in the world.
const cube = (parts, x, y, z, w, h, d, color) => parts.bits.push({ at: [x, y, z], size: [w, h, d], yaw: 0, color });

function upperFront(parts, detail) {
  const { bit, pane, solid } = face('south', B, parts.bits, parts.panes), random = rng(5301);
  for (let f = 1; f < 4; f++) {
    const y = f * FLOOR;
    solid(parts.white, B.west, B.east, y + FLOOR - .35, y + FLOOR, -.3, .06);
    for (let i = 0; i < BAYS; i++) {
      if (f === 1 && i >= 7 && i < 10) continue;
      const u = pier(i) + BAY / 2, w = BAY - .9, leaf = (w - .28) / 3;
      bit(u, y + .5, -.2, w, 1, .1, OLIVE);
      bit(u, y + 2.02, -.25, w, 2.06, .08, FRAME);
      for (let k = -1; k <= 1; k++) pane(u + k * (leaf + .08), y + 2.02, -.2, leaf, 1.94, .02, GLASS[Math.floor(random() * GLASS.length)]);
      bit(u, y + .99, -.13, w + .06, .08, .18, FRAME);
      if (detail) bit(u, y + 2.5, -.18, w - .1, .05, .02, FRAME);
    }
  }
  for (let i = 0; i <= BAYS; i++) {
    const inside = i === 8 || i === 9;
    solid(parts.brick, Math.max(B.west, pier(i) - .45), Math.min(B.east, pier(i) + .45), inside ? PORCH.soffit : FLOOR, B.h - .35, -.3, 0);
  }
}

// An open walk behind square columns, with shutters and windows on the wall 2 m back.
function groundFront(parts, detail) {
  const { bit, pane, solid } = face('south', B, parts.bits, parts.panes);
  solid(parts.dark, B.west, DOOR.from, 0, 2.85, -2.1, -2);
  solid(parts.dark, DOOR.to, B.east, 0, 2.85, -2.1, -2);
  // The deep white slab over the walk.
  solid(parts.white, B.west, DOOR.from, 2.85, FLOOR, -2.1, .5);
  solid(parts.white, DOOR.to, B.east, 2.85, FLOOR, -2.1, .5);
  for (let i = 0; i <= BAYS; i++) if (i !== 8 && i !== 9) solid(parts.grey, Math.max(B.west, pier(i) - .22), Math.min(B.east, pier(i) + .22), 0, 2.85, -.44, 0);
  for (let i = 0; i < BAYS; i++) {
    if (i >= 7 && i < 10) continue;
    const u = pier(i) + BAY / 2, window = i % 4 === 1, w = window ? 1.9 : 2.7, low = window ? .9 : .1, high = 2.45;
    if (window) pane(u, (low + high) / 2, -1.97, w, high - low, .02, DARK);
    else {
      bit(u, (low + high) / 2, -1.98, w, high - low, .04, i % 3 ? '#6e7172' : '#7c7a73');
      if (detail) for (let k = 0; k < 8; k++) bit(u, low + .2 + k * .28, -1.95, w - .08, .045, .03, '#5a5d5e');
    }
    for (const side of [-1, 1]) bit(u + side * (w / 2 + .04), (low + high) / 2, -1.94, .06, high - low + .14, .06, '#bdb9ae');
    for (const at of [low - .04, high + .04]) bit(u, at, -1.94, w + .14, .06, .06, '#bdb9ae');
    if (window) bit(u, (low + high) / 2, -1.94, .05, high - low, .04, '#bdb9ae');
  }
}

// Dark glazing two floors high between two brick pilasters.
function doorway(parts) {
  const { bit, pane, solid } = face('south', B, parts.bits, parts.panes), top = RAMP.top;
  for (let i = 7; i < 10; i++) {
    const u = pier(i) + BAY / 2, w = (BAY - .8) / 3;
    for (let k = -1; k <= 1; k++) {
      pane(u + k * w, (top + 3.15) / 2, -.28, w - .08, 3.15 - top, .02, '#2c3338');
      pane(u + k * w, (3.55 + PORCH.soffit) / 2, -.28, w - .08, PORCH.soffit - 3.55, .02, '#323b42');
    }
    for (let k = 0; k <= 3; k++) bit(u + (k - 1.5) * w, (top + PORCH.soffit) / 2, -.26, .08, PORCH.soffit - top, .08, GREY);
    bit(u, top + 2.3, -.26, BAY - .8, .08, .08, GREY);
  }
  solid(parts.white, DOOR.from, DOOR.to, 3.2, 3.5, -.35, -.1);
  for (const i of [8, 9]) solid(parts.brick, pier(i) - .4, pier(i) + .4, top, PORCH.soffit, -.35, 0);
  // Door handles.
  for (const side of [-.14, .14]) bit(PLOT.x + side, top + 1.1, -.24, .05, .5, .05, '#d8dadc');
}

// White grid over grey-brown panels. The hostel block behind covers its north 5 m.
function eastEnd(parts) {
  const end = face('east', B, parts.bits, parts.panes), { bit, solid } = end;
  const lines = [B.north + 5, B.north + 9.35, B.north + 13.7, B.south - 2, B.south];
  for (const z of lines) solid(parts.white, z - .17, Math.min(B.south, z + .17), 0, B.h, 0, .09);
  for (let f = 0; f < 4; f++) {
    const y = f * FLOOR;
    solid(parts.white, B.north, B.south, y + FLOOR - .35, y + FLOOR, 0, .08);
    for (let k = 0; k + 1 < lines.length; k++) solid(parts.taupe, lines[k] + .17, lines[k + 1] - .17, y, y + FLOOR - .35, 0, .03);
    if (!f) continue;
    const u = (lines[1] + lines[2]) / 2;
    smallWindow(end, u - .4, y + 1.9, 1.5, 1.3, .03);
    // The small air conditioner units under the windows.
    bit(u + .9, y + .9, .2, .8, .52, .3, '#dedcd4');
    bit(u + 1.05, y + .9, .36, .38, .38, .02, '#565b5e');
    bit(u + .9, y + .6, .2, .9, .05, .36, '#6b6f70');
  }
  bit(B.south - .24, B.h / 2, .16, .12, B.h, .12, '#a3a39d');
  for (let y = 1; y < B.h; y += 2.2) bit(B.south - .24, y, .12, .2, .06, .1, '#6b6f70');
}

// The west end and the parts of the back that the hostels behind leave open.
function plainSides(parts) {
  for (const [name, spots] of [['west', [-17, -13, -9, -5].map((d) => B.south + d + 1)], ['north', [94, 127.5, 131.5]]]) {
    const side = face(name, B, parts.bits, parts.panes), [from, to] = name === 'west' ? [B.north, B.south] : [B.west, B.east];
    for (let f = 0; f < 4; f++) {
      side.solid(parts.white, from, to, f * FLOOR + FLOOR - .35, f * FLOOR + FLOOR, 0, .06);
      for (const u of spots) smallWindow(side, u, f * FLOOR + 1.7, 1.4, 1.3);
    }
  }
}

function roof(parts) {
  const { white, top } = parts, rim = .2, high = B.h + .55, h = B.h;
  cap(top, [[B.west, B.north], [B.east, B.north], [B.east, B.south], [B.west, B.south]], h + .02);
  box(white, B.west, B.east, h, high, B.north, B.north + rim);
  box(white, B.west, B.east, h, high, B.south - rim, B.south + .08);
  box(white, B.west, B.west + rim, h, high, B.north, B.south);
  box(white, B.east - rim, B.east, h, high, B.north, B.south);
  for (const x of [99, 113]) {
    box(white, x, x + 5.5, h, h + 2.7, B.north + 3, B.north + 8);
    box(white, x - .15, x + 5.65, h + 2.7, h + 2.82, B.north + 2.85, B.north + 8.15);
  }
}

// The porch slab on two tall round columns, with a coffered ceiling.
function porch(parts, obbs) {
  const { white } = parts, { from: west, to: east } = DOOR, { soffit, top, south } = PORCH;
  box(white, west, east, soffit, top, B.south, south);
  box(white, west, east, top, top + .25, south - .18, south);
  const across = 4, deep = 3, w = east - west - .6, d = south - B.south - .6, x0 = west + .3, z0 = B.south + .3;
  cube(parts, (west + east) / 2, soffit - .02, z0 + d / 2, w, .04, d, '#c4905f');
  for (let i = 0; i <= across; i++) cube(parts, x0 + i * w / across, soffit - .11, z0 + d / 2, .22, .18, d, FRAME);
  for (let j = 0; j <= deep; j++) cube(parts, (west + east) / 2, soffit - .1, z0 + j * d / deep, w, .16, .22, FRAME);
  for (let i = 0; i < across; i++) for (let j = 0; j < deep; j++) cube(parts, x0 + (i + .5) * w / across, soffit - .05, z0 + (j + .5) * d / deep, .7, .04, .7, '#5d4033');
  for (const x of [west + 1, east - 1]) {
    const z = south - .8;
    parts.shafts.push(new THREE.CylinderGeometry(.4, .4, soffit, 28).translate(x, soffit / 2, z));
    for (const y of [.25, 2.3, 4.4, soffit - .1]) parts.shafts.push(new THREE.CylinderGeometry(.44, .44, .07, 28).translate(x, y, z));
    obbs.push({ x, z, hu: .4, hv: .4, ux: 1, uz: 0 });
  }
}

// Granite steps, a ramp on their west side and steel rails.
function approach(parts, obbs) {
  const { granite, steel } = parts, { west, east, front, tread, rise, count } = STEPS;
  const zone = (x0, x1, z0, z1, extra) => obbs.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hu: (x1 - x0) / 2, hv: (z1 - z0) / 2, ux: 1, uz: 0, ...extra });
  for (let k = 0; k < count; k++) {
    const z = front - k * tread;
    box(granite, west, east, k * rise, (k + 1) * rise, B.south, z, { su: 1.2 });
    cube(parts, (west + east) / 2, (k + 1) * rise - .02, z + .01, east - west, .035, .03, '#6f5650');
    zone(west, east, B.south, z, { maxY: (k + 1) * rise, surface: true });
  }
  // A mat lies before the doors.
  cube(parts, PLOT.x, RAMP.top + .01, B.south + .9, 2.4, .02, 1.1, '#4a3b36');
  const length = RAMP.east - RAMP.west;
  const wedge = new THREE.Shape([new THREE.Vector2(RAMP.west, 0), new THREE.Vector2(RAMP.east, 0), new THREE.Vector2(RAMP.east, RAMP.top)]);
  parts.ramp.push(new THREE.ExtrudeGeometry(wedge, { depth: RAMP.front - RAMP.back, bevelEnabled: false }).translate(0, 0, RAMP.back));
  for (let k = 0; k < count; k++) zone(RAMP.west + k * length / count, RAMP.west + (k + 1) * length / count, RAMP.back, RAMP.front, { maxY: (k + 1) * rise, surface: true });
  const rod = (a, b, r = .025) => {
    const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), g = new THREE.CylinderGeometry(r, r, way.length(), 8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
    steel.push(g.translate(...from.addScaledVector(way, .5).toArray()));
  };
  for (const z of [RAMP.back + .08, RAMP.front - .06]) {
    for (let k = 0; k <= 4; k++) {
      const x = RAMP.west + .1 + k * (length - .2) / 4, y = RAMP.top * (x - RAMP.west) / length;
      rod([x, y, z], [x, y + .95, z]);
    }
    for (const up of [.5, .95]) rod([RAMP.west + .1, up, z], [RAMP.east - .1, RAMP.top + up, z], .03);
  }
  zone(RAMP.west + .1, RAMP.east, RAMP.front - .1, RAMP.front - .02, { maxY: 1.9 });
  const foot = front, head = front - (count - 1) * tread;
  for (const x of [west + .12, (west + east) / 2, east - .12]) {
    rod([x, rise, foot - .15], [x, rise + .9, foot - .15]);
    rod([x, RAMP.top, head - .15], [x, RAMP.top + .9, head - .15]);
    rod([x, rise + .9, foot - .15], [x, RAMP.top + .9, head - .15], .03);
  }
  // Potted plants stand beside the doors and at the foot of the steps.
  const random = rng(5311);
  for (const [x, z, y] of [[west - .45, front - .3, 0], [east + .45, front - .3, 0], [west + 1.3, B.south + .5, RAMP.top], [east - 1.3, B.south + .5, RAMP.top]]) {
    parts.pots.push(new THREE.CylinderGeometry(.26, .19, .42, 14).translate(x, y + .21, z));
    for (let k = 0; k < 7; k++) parts.shrubs.push(new THREE.IcosahedronGeometry(.13 + random() * .1, 1).translate(x + (random() - .5) * .3, y + .55 + random() * .35, z + (random() - .5) * .3));
    zone(x - .27, x + .27, z - .27, z + .27, {});
  }
}

// Navy board with the Tamil name on the left and the English one on the right.
function nameBoard() {
  return canvasMap(1024, 256, (c, r, w, h) => {
    c.fillStyle = '#2c3a58';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#f1efe6';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.font = 'bold 92px "Nirmala UI", "Noto Sans Tamil", Latha, sans-serif';
    c.fillText('பொருநை', 36, 84, 470);
    c.fillStyle = '#e8c53a';
    c.fillRect(40, 160, 320, 72);
    c.fillStyle = '#1d2433';
    c.textAlign = 'center';
    c.font = 'bold 27px Arial';
    c.fillText('AFFILIATED TO', 200, 183);
    c.fillText('ANNA UNIVERSITY', 200, 213);
    // The college emblem, a small sun.
    c.strokeStyle = c.fillStyle = '#e59a32';
    c.lineWidth = 6;
    for (let k = 0; k < 12; k++) {
      c.beginPath();
      c.moveTo(690 + Math.cos(k * .524) * 30, 72 + Math.sin(k * .524) * 30);
      c.lineTo(690 + Math.cos(k * .524) * 48, 72 + Math.sin(k * .524) * 48);
      c.stroke();
    }
    c.beginPath();
    c.arc(690, 72, 22, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f1efe6';
    c.textAlign = 'right';
    c.font = 'bold 104px Arial';
    c.fillText('SEC', 986, 76);
    c.fillStyle = '#e8c53a';
    c.fillRect(756, 134, 230, 9);
    c.fillStyle = '#f1efe6';
    c.font = 'bold 86px Arial';
    c.fillText('Porunai', 986, 198);
    // Dust on the lower edge.
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = i % 4 ? 'rgba(196,182,158,.14)' : 'rgba(20,22,28,.16)';
      c.fillRect(r() * w, h - r() ** 3 * h, 1 + r() * 3, 1 + r() * 3);
    }
  }, 5317, { repeat: false });
}

// The corrugated sheet tunnel at the east front corner, under the name board.
function tunnel(scene, parts, obbs) {
  const west = 154.5, east = 157.5, mouth = B.south + 1.2, back = B.south - 2, high = 2.6, long = mouth - back;
  const sheets = [
    corrugated(long, high).rotateY(Math.PI / 2).translate(west, high / 2, back + long / 2),
    corrugated(long, high).rotateY(Math.PI / 2).translate(east, high / 2, back + long / 2),
    corrugated(east - west + .2, long).rotateX(-Math.PI / 2).translate((west + east) / 2, high, back + long / 2),
  ];
  scene.add(mesh(mergeGeometries(sheets), new THREE.MeshStandardMaterial({ color: '#9aa0a2', roughness: .55, metalness: .35, side: THREE.DoubleSide }), { name: 'brick-hostel-tunnel' }));
  for (const x of [west, east]) {
    cube(parts, x, high / 2, mouth, .09, high, .09, '#2f3436');
    cube(parts, x, high - .06, back + long / 2, .08, .08, long, '#2f3436');
    obbs.push({ x, z: back + long / 2, hu: .08, hv: long / 2, ux: 1, uz: 0 });
    // A tube light runs along each side.
    cube(parts, x + (x === west ? .1 : -.1), high - .2, back + long / 2, .05, .05, 1.2, '#eef1e8');
  }
  const x = (west + east) / 2, y = 3.18;
  cube(parts, x, y, mouth + .02, 3.72, .99, .06, '#20293e');
  const map = nameBoard();
  const board = new THREE.PlaneGeometry(3.6, .9).translate(x, y, mouth + .056);
  scene.add(mesh(board, new THREE.MeshStandardMaterial({ map, color: map ? '#ffffff' : '#2c3a58', roughness: .55 }), { name: 'brick-hostel-sign', cast: false }));
  // The sheet roof reaches past the board.
  cube(parts, x, 3.74, mouth - .1, 3.9, .06, .75, '#7f8688');
}

// Worn concrete from the front to the road, and on past the east corner to the fence.
function forecourt(scene) {
  // Its south edge tucks just under the road.
  const edge = (x) => lowRoadZ(x) - 3.95;
  const corners = [[B.west, B.south], [B.east, B.south], [178, -139], [178, edge(178)], [B.west, edge(B.west)]];
  const g = new THREE.ShapeGeometry(new THREE.Shape(corners.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, .026, 0);
  const at = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / CONCRETE_TILE, at.getZ(i) / CONCRETE_TILE);
  const map = wornConcrete();
  const material = new THREE.MeshStandardMaterial({ map, color: new THREE.Color(map ? '#e8e2d6' : '#8f877a').multiplyScalar(1.4), roughness: .96, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  scene.add(mesh(g, material, { name: 'brick-hostel-forecourt', cast: false }));
}

// A clipped hedge and a kerb in front of the columns.
function hedge(scene, q, obbs, kerbs) {
  const random = rng(5323), z = B.south + .55, runs = [[B.west + .3, RAMP.west - .3], [DOOR.to + .4, 154.2]];
  const greens = ['#33491f', '#3c5424', '#2c4019', '#47602b', '#54672e'].map((c) => new THREE.Color(c));
  const bodies = runs.map(([x0, x1]) => {
    const g = new THREE.BoxGeometry(x1 - x0, .56, .6, Math.round((x1 - x0) * 4), 3, 3).translate((x0 + x1) / 2, .3, z), at = g.attributes.position;
    const colour = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      // Corners of two sides share a spot, so the noise comes from the spot.
      const n = (k) => Math.sin(at.getX(i) * 91.3 + at.getY(i) * 47.7 * k + at.getZ(i) * 133.1) * .045;
      greens[Math.abs(Math.floor(n(2) * 997)) % greens.length].toArray(colour, i * 3);
      at.setXYZ(i, at.getX(i) + n(1), at.getY(i) + n(3), at.getZ(i) + n(5));
    }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    g.computeVertexNormals();
    obbs.push({ x: (x0 + x1) / 2, z, hu: (x1 - x0) / 2, hv: .32, ux: 1, uz: 0, maxY: .62 });
    kerbs.push({ x: (x0 + x1) / 2, z: z + .5, hu: (x1 - x0) / 2, hv: .1, ux: 1, uz: 0, maxY: .18 });
    return g;
  });
  scene.add(mesh(mergeGeometries(bodies), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { name: 'brick-hostel-hedge' }));
  const leaf = new THREE.PlaneGeometry(.1, .065).rotateX(-Math.PI / 2);
  const count = { low: 0, mid: 900, high: 1800 }[q.tier];
  if (count) scatter(scene, 'brick-hostel-hedge-leaves', leaf, new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), count, (i) => {
    const [x0, x1] = runs[i % 2], top = random() < .6;
    return { x: x0 + random() * (x1 - x0), y: top ? .58 + random() * .06 : .12 + random() * .46, z: top ? z + (random() - .5) * .6 : z + .31 + random() * .04, tilt: (random() - .5) * (top ? .9 : 2.6), color: greens[Math.floor(random() * greens.length)] };
  });
  return runs.map(([x0, x1]) => box(new MeshBuilder(), x0, x1, 0, .18, z + .4, z + .6).build());
}

// Ten cars stand nose in, a few of them a little crooked. One is orange.
export const BRICK_CARS = [
  [95.3, '#f2f2ef'], [99.7, '#c7c9cb'], [104.7, '#3a3d42'], [109.6, '#f2f2ef'], [133.4, '#a8acb0'],
  [137.5, '#d2691e'], [142.3, '#f2f2ef'], [145.9, '#2c2f33'], [150.4, '#d9dadb'], [153.6, '#f2f2ef'],
].map(([x, colour], i) => ({ x, z: B.south + 3.7 + .35 * Math.sin(i * 2.3), facing: -1, turn: .05 * Math.sin(i * 3.1), colour }));

export function buildBrickHostel(scene, tex, q, obbs, kerbs) {
  const detail = q.tier !== 'low';
  const parts = { bits: [], panes: [], shafts: [], steel: [], ramp: [], pots: [], shrubs: [] };
  for (const name of ['white', 'brick', 'grey', 'dark', 'taupe', 'top', 'granite']) parts[name] = new MeshBuilder();
  // The body, set back behind the walk below and the window wall above.
  box(parts.white, B.west, B.east, 0, FLOOR, B.north, B.south - 2.1, { su: 7 });
  box(parts.white, DOOR.from, DOOR.to, 0, FLOOR, B.south - 2.1, B.south - .35);
  box(parts.white, B.west, B.east, FLOOR, B.h, B.north, B.south - .3, { su: 7 });
  for (const x of [B.west, B.east - .2]) box(parts.white, x, x + .2, 0, FLOOR, B.south - 2.1, B.south);
  upperFront(parts, detail);
  groundFront(parts, detail);
  doorway(parts);
  eastEnd(parts);
  plainSides(parts);
  roof(parts);
  porch(parts, obbs);
  approach(parts, obbs);
  tunnel(scene, parts, obbs);
  forecourt(scene);
  const kerb = hedge(scene, q, obbs, kerbs);
  const add = (geometry, material, name, options) => scene.add(mesh(geometry, material, { name: `brick-hostel-${name}`, ...options }));
  add(parts.white.build(), cleanPaint(tex), 'walls');
  add(parts.brick.build(), brickwork(), 'brick');
  add(mergeGeometries(parts.shafts), concreteMaterial(tex, '#a7a29a', { paint: true }), 'columns');
  add(parts.grey.build(), concreteMaterial(tex, '#aca89f', { paint: true }), 'piers');
  add(parts.dark.build(), concreteMaterial(tex, '#54544f', { paint: true }), 'back-wall');
  add(parts.taupe.build(), concreteMaterial(tex, '#a18e77', { paint: true, bumpScale: .1 }), 'panels');
  add(parts.top.build(), concreteMaterial(tex, new THREE.Color('#efebe2').multiplyScalar(1.7), { paint: true }), 'roof', { cast: false });
  add(parts.granite.build(), concreteMaterial(tex, '#b18e83', { roughness: .45 }), 'steps');
  add(mergeGeometries(parts.ramp), concreteMaterial(tex, '#a4958c'), 'ramp');
  add(mergeGeometries(kerb), concreteMaterial(tex, '#bdb7aa'), 'kerb', { cast: false });
  add(mergeGeometries(parts.steel), new THREE.MeshStandardMaterial({ color: '#b7bdc1', roughness: .35, metalness: .7 }), 'rails');
  add(mergeGeometries(parts.pots), new THREE.MeshStandardMaterial({ color: '#8c4f36', roughness: .9 }), 'pots');
  add(mergeGeometries(parts.shrubs), new THREE.MeshStandardMaterial({ color: '#3f5a27', roughness: .95, flatShading: true }), 'pot-plants');
  add(tanks([[109, B.north + 4, '#222426'], [122, B.north + 4.5, '#e8e8e4'], [131, B.north + 4, '#222426']], B.h), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), 'tanks');
  const glass = new THREE.MeshStandardMaterial({ roughness: .3 });
  paneWindows(glass);
  scene.add(boxes(parts.panes, glass, 'brick-hostel-windows'));
  const frames = new THREE.MeshStandardMaterial({ roughness: .8 });
  frames.userData.weathered = true;
  scene.add(boxes(parts.bits, frames, 'brick-hostel-frames'));
}
