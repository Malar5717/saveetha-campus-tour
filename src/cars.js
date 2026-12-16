import * as THREE from 'three';
import { SEC_CAR_WHEELS } from './site.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Cross sections run from boot to bonnet, with local +Z pointing forwards.
// Each row gives depth, half-width, sill and crown heights, then optional sill half-width (metres).
function shell(rows) {
  const shape = new THREE.BufferGeometry();
  const vertices = [], indices = [];
  for (const [z, w, base, top, sill = w] of rows) {
    const n = vertices.length / 3;
    const bevel = Math.min(0.09, (top - base) / 3);
    for (const [x, y] of [[-sill * 0.94, base], [-sill, base + bevel], [-w, top - bevel],
      [-w * 0.91, top - 0.02], [0, top], [w * 0.91, top - 0.02],
      [w, top - bevel], [sill, base + bevel], [sill * 0.94, base]]) {
      vertices.push(x, y, z);
    }
    if (!n) continue;
    for (let j = 0; j < 9; j++) {
      const a = n + j, b = n + (j + 1) % 9;
      indices.push(a - 9, a, b, a - 9, b, b - 9);
    }
  }
  const end = vertices.length / 3 - 9;
  for (let j = 1; j < 8; j++) indices.push(0, j, j + 1, end, end + j + 1, end + j);
  shape.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

export function carMeshes(count, hatch) {
  const rear = hatch ? -1.89 : -1.63;
  const roof = hatch ? -1.47 : -0.96;
  const height = hatch ? 1.55 : 1.45;
  const paint = [shell([
    [-2.08, 0.73, 0.29, 0.93], [-1.93, 0.86, 0.21, 1.01],
    [-1.4, 0.88, 0.19, 1.02], [-0.88, 0.876, 0.19, 0.987], [0.5, 0.87, 0.18, 0.92],
    [1.35, 0.88, 0.2, 0.88], [1.76, 0.865, 0.2, 0.81],
    [1.93, 0.83, 0.22, 0.76], [2.05, 0.765, 0.23, 0.704], [2.09, 0.7, 0.27, 0.65],
  ]), shell([[roof - 0.08, 0.65, height - 0.08, height], [roof + 0.28, 0.69, height - 0.05, height + 0.04],
    [0.19, 0.67, height - 0.08, height], [0.29, 0.62, height - 0.1, height - 0.05]])];
  const glass = shell([
    [rear, 0.79, 0.91, 1.01], [roof, 0.71, 0.88, height - 0.02, 0.81],
    [0.21, 0.71, 0.85, height - 0.03, 0.81], [1.06, 0.79, 0.81, 0.9],
  ]);
  const trim = [];
  function add(g, color) {
    const colors = new Float32Array(g.attributes.position.count * 3);
    const tint = new THREE.Color(color);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    trim.push(g);
  }
  const box = (w, h, d, x, y, z, color, yaw = 0) =>
    add(new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z), color);
  const black = '#14181c', silver = '#bfc5c8';
  box(1.5, 0.09, 1.9, 0, 0.93, -0.42, '#23292a');
  box(1.31, 0.07, 0.43, 0, 0.936, 0.67, '#272e30');
  box(0.27, 0.027, 0.023, -0.39, 1, 0.46, black);
  add(new THREE.TorusGeometry(0.168, 0.016, 5, 16).rotateX(-0.93).translate(-0.39, 1, 0.46), black);
  box(1.08, 0.24, 0.05, 0, 0.49, 2.087, black);
  for (const y of [0.42, 0.49, 0.56]) box(1.02, 0.009, 0.012, 0, y, 2.114, '#727a80');
  box(1.1, 0.035, 0.055, 0, 0.61, 2.096, silver);
  box(0.93, 0.08, 0.06, 0, 0.315, 2.082, black);
  for (const s of [-1, 1]) {
    for (const z of [-0.88, -0.1]) {
      box(0.45, 0.31, 0.14, s * 0.38, 1, z, '#333638');
      box(0.235, 0.15, 0.125, s * 0.38, 1.205, z, '#292c2e');
    }
    box(0.44, 0.12, 0.04, 0, 0.48, s > 0 ? 2.124 : -2.086, '#edece2');
    box(0.36, 0.15, 0.105, s * 0.64, 0.6, 2.021, black, s * 0.42);
    add(new THREE.SphereGeometry(0.5, 10, 6).scale(0.34, 0.115, 0.08)
      .rotateY(s * 0.42).translate(s * 0.64, 0.6, 2.061), '#e6f4fd');
    box(0.045, 0.09, 0.04, s * 0.782, 0.6, 2.012, '#ee8928', s * 0.42);
    box(0.38, 0.135, 0.08, s * 0.64, 0.78, -2.048, '#b5141f', -s * 0.42);
    box(0.028, 0.016, 2.09, s * 0.873, 0.312, 0, '#55595a');
    for (const z of [-0.944, -0.14, 0.937]) {
      box(0.015, 0.55, 0.009, s * 0.874, 0.56, z, '#383838');
    }
    box(0.029, 0.023, 2.03, s * 0.805, 0.925, -0.01, black);
    box(0.07, 0.045, 2.02, s * 0.87, 0.23, 0, black);
    for (const z of [-0.92, 0.03]) box(0.04, 0.035, 0.17, s * 0.88, 0.81, z, silver);
    const post = (from, to, w, color) => {
      const a = new THREE.Vector3(s * 0.805, 0.91, from);
      const b = new THREE.Vector3(s * 0.67, height - 0.045, to);
      const axis = b.clone().sub(a);
      const pillar = new THREE.BoxGeometry(w, axis.length(), w);
      pillar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
      pillar.translate(...a.lerp(b, 0.5).toArray());
      if (color) add(pillar, color);
      else paint.push(pillar);
    };
    post(1.02, 0.21, 0.073);
    post(-0.14, -0.23, 0.09, black);
    post(rear, roof, 0.145);
    box(0.16, 0.04, 0.08, s * 0.85, 0.99, 0.68, black);
    paint.push(new RoundedBoxGeometry(0.18, 0.11, 0.15, 1, 0.045).translate(s * 0.94, 1.03, 0.68));
    for (const z of [-SEC_CAR_WHEELS.halfWheelbase, SEC_CAR_WHEELS.halfWheelbase]) {
      const arch = new THREE.TorusGeometry(0.349, 0.023, 4, 16, Math.PI);
      add(arch.rotateY(s * Math.PI / 2).translate(s * 0.88, 0.325, z), '#232527');
      const disc = (r, x, d, color) => add(new THREE.CylinderGeometry(r, r, d, 18)
        .rotateZ(Math.PI / 2).translate(s * x, 0.325, z), color);
      disc(0.328, SEC_CAR_WHEELS.halfTrack, 0.21, black);
      disc(0.214, 0.918, 0.015, silver);
      disc(0.183, 0.929, 0.01, '#34383e');
      disc(0.055, 0.948, 0.012, '#999996');
      for (let j = 0; j < 4; j++) add(new THREE.BoxGeometry(0.018, 0.386, 0.035)
        .rotateX(j * Math.PI / 4).translate(s * 0.937, 0.325, z), silver);
    }
  }
  for (const g of paint) g.deleteAttribute('uv');
  const panels = mergeGeometries(paint.map(g => g.index ? g.toNonIndexed() : g));
  return [
    new THREE.InstancedMesh(panels, new THREE.MeshStandardMaterial({ roughness: 0.23, userData: { parkingReflection: 0.22 } }), count),
    new THREE.InstancedMesh(glass, new THREE.MeshStandardMaterial({ color: '#182325', transparent: true, opacity: 0.81, depthWrite: false, roughness: 0.13, userData: { parkingReflection: 0.19 } }), count),
    new THREE.InstancedMesh(mergeGeometries(trim), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.47 }), count),
  ];
}
