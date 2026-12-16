import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK, ROADS, BIKES, COURT_PATH, blockToWorld, blockObb, avenuePoint } from './site.js';
import { rng } from './rng.js';
import { mesh } from './materials.js';

const part = (list, w, h, d, x, y, z, rx = 0) => list.push(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z));
const blob = (list, sx, sy, sz, x, y, z, rx = 0) => list.push(new THREE.SphereGeometry(0.5, 12, 8).scale(sx, sy, sz).rotateX(rx).translate(x, y, z));
const rod = (list, r, a, b) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  list.push(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
};
function wheel(trim, metal, r, w, z) {
  trim.push(new THREE.TorusGeometry(r - 0.045, 0.05, 6, 18).scale(1, 1, w / 0.1).rotateY(Math.PI / 2).translate(0, r, z));
  metal.push(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.03, 14).rotateZ(Math.PI / 2).translate(0, r, z));
  metal.push(new THREE.CylinderGeometry(0.05, 0.05, w + 0.04, 8).rotateZ(Math.PI / 2).translate(0, r, z));
}

// Local +Z is the front. Paint takes the per-instance colour; trim is rubber
// and black plastic; metal is the alloy and chrome.
function motorcycle() {
  const paint = [], trim = [], metal = [];
  for (const z of [-0.66, 0.66]) wheel(trim, metal, 0.3, 0.1, z);
  part(metal, 0.2, 0.26, 0.42, 0, 0.42, 0.02);
  part(trim, 0.12, 0.08, 0.5, 0, 0.62, 0.05);
  blob(paint, 0.27, 0.18, 0.46, 0, 0.8, 0.2, -0.12);
  part(paint, 0.26, 0.16, 0.3, 0, 0.64, -0.22);
  blob(trim, 0.27, 0.11, 0.72, 0, 0.85, -0.3, 0.06);
  part(paint, 0.16, 0.05, 0.42, 0, 0.75, -0.68, -0.1);
  part(trim, 0.2, 0.12, 0.03, 0, 0.62, -0.88);
  for (const x of [-0.07, 0.07]) rod(metal, 0.022, [x, 0.3, 0.66], [x, 0.97, 0.47]);
  rod(trim, 0.018, [-0.36, 1.02, 0.43], [0.36, 1.02, 0.43]);
  for (const x of [-0.22, 0.22]) rod(trim, 0.01, [x, 1.02, 0.43], [x * 1.2, 1.24, 0.4]);
  blob(paint, 0.18, 0.18, 0.12, 0, 0.92, 0.57);
  part(paint, 0.12, 0.04, 0.4, 0, 0.64, 0.66, 0.15);
  part(paint, 0.13, 0.04, 0.4, 0, 0.66, -0.62, -0.25);
  rod(metal, 0.05, [0.16, 0.3, -0.15], [0.17, 0.4, -0.78]);
  rod(trim, 0.015, [-0.12, 0.3, 0], [-0.3, 0.05, 0.02]);
  return { paint: mergeGeometries(paint), trim: mergeGeometries(trim), metal: mergeGeometries(metal) };
}

function scooter() {
  const paint = [], trim = [], metal = [];
  for (const z of [-0.58, 0.6]) wheel(trim, metal, 0.23, 0.11, z);
  part(trim, 0.34, 0.06, 0.55, 0, 0.3, 0.05);
  blob(paint, 0.33, 0.34, 0.86, 0, 0.58, -0.36);
  blob(paint, 0.38, 0.6, 0.14, 0, 0.6, 0.4, -0.32);
  blob(paint, 0.12, 0.1, 0.08, 0, 0.9, 0.56);
  blob(paint, 0.44, 0.16, 0.24, 0, 0.98, 0.44);
  rod(trim, 0.018, [-0.33, 1.02, 0.44], [0.33, 1.02, 0.44]);
  blob(trim, 0.32, 0.12, 0.66, 0, 0.78, -0.33);
  part(paint, 0.14, 0.08, 0.32, 0, 0.5, 0.6, 0.2);
  rod(metal, 0.02, [0, 0.24, 0.6], [0, 0.92, 0.42]);
  rod(trim, 0.015, [-0.12, 0.3, 0], [-0.28, 0.05, 0.02]);
  return { paint: mergeGeometries(paint), trim: mergeGeometries(trim), metal: mergeGeometries(metal) };
}

// R09 and R10 show two-wheelers parked in the shade beside the bus rows.
// The row here sits under the tree belt off the college road.
function twoWheelers(scene, obbs) {
  const r = rng(515);
  const colours = ['#1b1c1e', '#1b1c1e', '#8f1d1f', '#24406e', '#c7c8c6', '#5b5f63', '#efefec', '#1b1c1e', '#6a2732'];
  const bays = { motorcycle: [], scooter: [] };
  for (let u = BIKES.u0 + 0.7; u < BIKES.u1 - 0.5; u += 0.92) {
    if (r() < 0.24) continue;
    const kind = r() < 0.38 ? 'scooter' : 'motorcycle';
    const p = blockToWorld(u, BIKES.v + (r() - 0.5) * 0.25);
    bays[kind].push({ ...p, yaw: -BLOCK.a + 0.35 + (r() - 0.5) * 0.12, colour: colours[Math.floor(r() * colours.length)] });
  }
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1f2224', roughness: 0.6, metalness: 0.3 });
  const paintMat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.35 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#9a9c9a', roughness: 0.35, metalness: 0.8 });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  for (const [kind, make] of [['motorcycle', motorcycle], ['scooter', scooter]]) {
    const list = bays[kind];
    if (!list.length) continue;
    const g = make();
    const paint = new THREE.InstancedMesh(g.paint, paintMat, list.length);
    const trim = new THREE.InstancedMesh(g.trim, trimMat, list.length);
    const metal = new THREE.InstancedMesh(g.metal, metalMat, list.length);
    list.forEach((b, i) => {
      q.setFromEuler(new THREE.Euler(0, b.yaw, 0.07, 'YXZ'));
      m.compose(new THREE.Vector3(b.x, 0.05, b.z), q, one);
      paint.setMatrixAt(i, m);
      trim.setMatrixAt(i, m);
      metal.setMatrixAt(i, m);
      paint.setColorAt(i, new THREE.Color(b.colour));
    });
    for (const im of [paint, trim, metal]) {
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingSphere();
      im.name = 'two-wheelers';
      scene.add(im);
    }
  }
  obbs.push(blockObb(BIKES.u0, BIKES.u1, BIKES.v - 1.1, BIKES.v + 1.1));
  return bays.motorcycle.length + bays.scooter.length;
}

function drawArrow(ctx, x, y, s, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.5);
  ctx.lineTo(s * 0.42, -s * 0.05);
  ctx.lineTo(s * 0.14, -s * 0.05);
  ctx.lineTo(s * 0.14, s * 0.5);
  ctx.lineTo(-s * 0.14, s * 0.5);
  ctx.lineTo(-s * 0.14, -s * 0.05);
  ctx.lineTo(-s * 0.42, -s * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Arrow angle for a line that points the reader toward `via`, a point on the route.
function arrowFor(sign, via) {
  const f = { x: -Math.sin(sign.yaw), z: -Math.cos(sign.yaw) };
  const dx = via.x - sign.x, dz = via.z - sign.z;
  const ahead = dx * f.x + dz * f.z;
  const left = dx * f.z - dz * f.x;
  const a = Math.atan2(left, ahead);
  return Math.abs(a) < 0.45 ? 0 : Math.abs(a) > 2.5 ? Math.PI : a > 0 ? -Math.PI / 2 : Math.PI / 2;
}

const along = (road, t, side) => {
  const dx = road.b.x - road.a.x, dz = road.b.z - road.a.z;
  const len = Math.hypot(dx, dz);
  return { x: road.a.x + dx * t + (dz / len) * side, z: road.a.z + dz * t - (dx / len) * side };
};

// Green wayfinding boards with white lettering, the usual campus sign style.
// Only the two buildings, bus and two-wheeler parking and the seating court are named.
function wayfinding(scene, piece, obbs) {
  const link = ROADS[4];
  const dirYaw = Math.atan2(link.b.x - link.a.x, link.b.z - link.a.z);
  const college = blockToWorld(85, 0);
  const signs = [
    { ...along(link, 0.08, 6.6), yaw: dirYaw + Math.PI, lines: [['Saveetha Engineering College', link.b], ['Bus parking', link.b]] },
    { ...along(link, 0.85, -6.6), yaw: dirYaw, lines: [['SIMATS Engineering', link.a], ['Seating court', link.a]] },
    { x: COURT_PATH.a.x, z: COURT_PATH.a.z + 3, yaw: Math.atan2(COURT_PATH.b.x - COURT_PATH.a.x, COURT_PATH.b.z - COURT_PATH.a.z) + Math.PI, lines: [['Seating court', COURT_PATH.b]], offset: 2.6 },
    { ...blockToWorld(127, -6.5), yaw: Math.PI / 2 - BLOCK.a, lines: [['Main entrance', college], ['Two-wheeler parking', blockToWorld(120, 70)]] },
    { ...blockToWorld(112, 6.5), yaw: -Math.PI / 2 - BLOCK.a, lines: [['Bus parking', blockToWorld(150, 0)], ['Two-wheeler parking', blockToWorld(120, 70)]] },
  ];
  const cellW = 512, cellH = 256;
  const canvas = document.createElement('canvas');
  canvas.width = cellW * 2;
  canvas.height = cellH * Math.ceil(signs.length / 2);
  const ctx = canvas.getContext('2d');
  const boards = [];
  signs.forEach((s, i) => {
    if (s.offset) {
      const n = { x: Math.cos(s.yaw), z: -Math.sin(s.yaw) };
      s.x += n.x * s.offset;
      s.z += n.z * s.offset;
    }
    const cx = (i % 2) * cellW, cy = Math.floor(i / 2) * cellH;
    ctx.fillStyle = '#1f5a3a';
    ctx.fillRect(cx, cy, cellW, cellH);
    ctx.strokeStyle = '#eef1ea';
    ctx.lineWidth = 6;
    ctx.strokeRect(cx + 10, cy + 10, cellW - 20, cellH - 20);
    ctx.fillStyle = '#f2f4ef';
    const rowH = (cellH - 40) / s.lines.length;
    s.lines.forEach(([text, via], k) => {
      const y = cy + 20 + rowH * (k + 0.5);
      if (k) ctx.fillRect(cx + 26, cy + 20 + rowH * k - 1, cellW - 52, 2);
      drawArrow(ctx, cx + 62, y, 54, arrowFor(s, via));
      ctx.font = `bold ${s.lines.length === 1 ? 44 : text.length > 22 ? 30 : 36}px Arial`;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, cx + 108, y + 2, cellW - 132);
    });
    const w = 1.9, h = 0.95, y = 1.75;
    const face = new THREE.PlaneGeometry(w, h);
    const uv = face.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + uv.getX(k) * cellW) / canvas.width, 1 - (cy + (1 - uv.getY(k)) * cellH) / canvas.height);
    face.rotateY(s.yaw).translate(0, y, 0);
    const front = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    face.translate(s.x + front.x * 0.035, 0, s.z + front.z * 0.035);
    boards.push(face);
    piece(s.x, y, s.z, w + 0.08, h + 0.08, 0.05, '#2a3330', s.yaw);
    const side = { x: Math.cos(s.yaw), z: -Math.sin(s.yaw) };
    for (const k of [-1, 1]) {
      const px = s.x + side.x * k * 0.82, pz = s.z + side.z * k * 0.82;
      piece(px, 1.15, pz, 0.07, 2.3, 0.07, '#6d726f', s.yaw);
      obbs.push({ x: px, z: pz, hu: 0.08, hv: 0.08, ux: 1, uz: 0 });
    }
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  scene.add(mesh(mergeGeometries(boards), new THREE.MeshStandardMaterial({ map, roughness: 0.55 }), { name: 'wayfinding', cast: false }));
  return signs.length;
}

// Painted crossings where walkways meet the forecourt drive and the college road.
function crossings(scene) {
  const bars = [];
  const add = (u, v, du, dv) => {
    const p = blockToWorld(u, v);
    bars.push(new THREE.PlaneGeometry(du, dv).rotateX(-Math.PI / 2).rotateY(-BLOCK.a).translate(p.x, 0.06, p.z));
  };
  // The avenue crossing runs square to the avenue, on its surface past the drive.
  const start = avenuePoint(0), ahead = avenuePoint(1);
  const heading = Math.atan2(ahead.z - start.z, ahead.x - start.x);
  for (let i = 0; i < 8; i++) {
    const p = avenuePoint(1 + i * 0.9);
    bars.push(new THREE.PlaneGeometry(0.45, 6.4).rotateX(-Math.PI / 2).rotateY(-heading).translate(p.x, 0.065, p.z));
  }
  for (let v = 58.5; v < 65.8; v += 0.9) add(120, v, 6, 0.45);
  const mat = new THREE.MeshStandardMaterial({ color: '#e9e6dc', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 });
  const m = mesh(mergeGeometries(bars), mat, { name: 'crossings', cast: false });
  scene.add(m);
}

export function campusFurniture(scene, obbs) {
  const blocks = [];
  const round = [];
  const piece = (x, y, z, w, h, d, color, yaw = 0) => {
    const matrix = new THREE.Matrix4().makeRotationY(yaw);
    matrix.scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z);
    blocks.push([matrix, color]);
  };
  const cylinder = (x, y, z, r, h, c) => round.push([new THREE.Matrix4().makeScale(r, h, r).setPosition(x, y, z), c]);

  // Twin bins for dry and wet waste beside seating and entrances.
  const bins = [blockToWorld(125, 5.4), { x: 161.6, z: -88 }, { x: 126.6, z: -79 }, { x: 15.5, z: 91.5 }, { x: -15.5, z: 91.5 }];
  for (const b of bins) {
    for (const [k, c] of [[-0.27, '#2f7d3c'], [0.27, '#2c5d9c']]) {
      cylinder(b.x + k, 0.36, b.z, 0.22, 0.72, c);
      cylinder(b.x + k, 0.75, b.z, 0.235, 0.05, '#d9d6cc');
    }
    piece(b.x, 0.45, b.z, 0.98, 0.05, 0.08, '#555b58');
    obbs.push({ x: b.x, z: b.z, hu: 0.55, hv: 0.3, ux: 1, uz: 0 });
  }

  // Lamp posts along the palm walk from the bus rows to the entrance.
  for (let distance=13; distance<250; distance+=24) {
    const p = avenuePoint(distance, -5.1);
    cylinder(p.x, 2.6, p.z, 0.07, 5.2, '#3b4140');
    cylinder(p.x, 0.25, p.z, 0.15, 0.5, '#3b4140');
    cylinder(p.x, 5.22, p.z, 0.36, 0.14, '#f4ecd4');
    cylinder(p.x, 5.34, p.z, 0.41, 0.12, '#3b4140');
    obbs.push({ ...p, hu: 0.17, hv: 0.17, ux: 1, uz: 0 });
  }

  const signs = wayfinding(scene, piece, obbs);
  const bikes = twoWheelers(scene, obbs);
  crossings(scene);

  for (const [geo, list] of [[new THREE.BoxGeometry(), blocks], [new THREE.CylinderGeometry(1, 1, 1, 20), round]]) {
    const batch = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), list.length);
    list.forEach(([m, c], i) => {
      batch.setMatrixAt(i, m);
      batch.setColorAt(i, new THREE.Color(c));
    });
    batch.castShadow = batch.receiveShadow = true;
    batch.name = 'campus-furniture';
    scene.add(batch);
  }
  return { bins: bins.length, signs, bikes };
}
