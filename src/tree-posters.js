import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './rng.js';

export const POSTER = { w: 0.58, h: 0.8, y: 1.68, thick: 0.014 };

// Points where a trunk crosses one height, in the space of the placed tree.
export function trunkSection(geometry, tree, y) {
  const at = geometry.attributes.position, index = geometry.index;
  const level = y / tree.s, points = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const count = index ? index.count : at.count;
  for (let i = 0; i < count; i++) {
    const j = i % 3 === 2 ? i - 2 : i + 1;
    a.fromBufferAttribute(at, index ? index.getX(i) : i);
    b.fromBufferAttribute(at, index ? index.getX(j) : j);
    if ((a.y < level) === (b.y < level)) continue;
    a.lerp(b, (level - a.y) / (b.y - a.y));
    points.push(a.clone().multiplyScalar(tree.s).applyAxisAngle(up, tree.rot || 0));
  }
  return points;
}

// Trunks lean and bend, so each board rests on the furthest bark behind it.
export function posterPlace(geometry, tree, { x: nx, z: nz }) {
  let out = -Infinity, side = 0, levels = 0;
  for (const dy of [-0.5, -0.25, 0, 0.25, 0.5]) {
    const points = trunkSection(geometry, tree, POSTER.y + dy * POSTER.h);
    if (!points.length) continue;
    const across = points.map((p) => p.x * nz - p.z * nx);
    side += (Math.min(...across) + Math.max(...across)) / 2;
    levels++;
    out = Math.max(out, ...points.map((p) => p.x * nx + p.z * nz));
  }
  if (!levels) return null;
  side /= levels;
  out += POSTER.thick / 2;
  return { x: tree.x + nx * out + nz * side, y: POSTER.y, z: tree.z + nz * out - nx * side, turn: Math.atan2(nx, nz) };
}

const COLORS = [
  ['#7a1f8f', '#c2185b', '#f0453a', '#f7941d', '#ffd21f'],
  ['#5b2a9d', '#d81b60', '#ff5a36', '#ffb300', '#b6d433'],
  ['#3a3fa6', '#a6269c', '#f4511e', '#f9c22b', '#5cbf4a'],
  ['#22579f', '#6a35a8', '#e0393e', '#a5cf3a', '#1f9d62'],
  ['#1b74a8', '#4b3fa8', '#c92a6b', '#4cb050', '#12805c'],
];

function lowPoly(c, width, height) {
  const r = rng(4186), cols = 7, rows = 9;
  const mix = (u, v) => {
    const x = Math.min(3.999, Math.max(0, u * 4)), y = Math.min(3.999, Math.max(0, v * 4));
    const cell = (i, j) => new THREE.Color(COLORS[j][i]);
    const i = Math.floor(x), j = Math.floor(y);
    return cell(i, j).lerp(cell(i + 1, j), x - i).lerp(cell(i, j + 1).lerp(cell(i + 1, j + 1), x - i), y - j);
  };
  const dots = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => [
    (i + (i > 0 && i < cols ? (r() - 0.5) * 0.75 : 0)) / cols * width,
    (j + (j > 0 && j < rows ? (r() - 0.5) * 0.75 : 0)) / rows * height,
  ]));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const [p, q, s, t] = [dots[j][i], dots[j][i + 1], dots[j + 1][i + 1], dots[j + 1][i]];
    for (const corners of r() < 0.5 ? [[p, q, s], [p, s, t]] : [[p, q, t], [q, s, t]]) {
      const u = corners.reduce((n, k) => n + k[0], 0) / 3 / width, v = corners.reduce((n, k) => n + k[1], 0) / 3 / height;
      c.fillStyle = c.strokeStyle = `#${mix(u, v).offsetHSL(0, 0, (r() - 0.5) * 0.13).getHexString()}`;
      c.beginPath();
      corners.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fill();
      c.stroke();
    }
  }
}

// A standing dog facing left with its nose over a bowl, drawn in a 400 x 300 box.
function dog(c) {
  c.fill(new Path2D(`M52 122 C44 116 42 104 52 100 L88 92 C94 72 108 58 126 56 L132 34 C146 40 154 52 154 66
    C164 84 176 98 200 102 L292 104 C312 104 324 96 336 74 C342 62 358 64 356 78 C352 108 338 126 326 134
    C330 158 326 172 336 196 L346 244 C347 252 342 256 336 256 L318 256 L300 204 C294 194 288 186 284 176
    C252 186 222 186 196 180 L194 246 C194 252 190 256 184 256 L164 256 L160 184 C142 170 132 154 128 134
    C112 140 98 138 84 130 Z`));
  c.fill(new Path2D('M182 176 L212 180 L216 246 C216 252 212 256 206 256 L192 256 Z M270 176 L300 172 L298 200 L290 250 C289 254 286 256 282 256 L262 256 L274 204 Z'));
  c.fill(new Path2D('M22 226 L122 226 L112 256 L32 256 Z M34 220 C40 204 54 208 58 202 C68 192 80 198 84 204 C96 202 106 210 110 220 Z'));
}

function posterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 580;
  canvas.height = 800;
  const c = canvas.getContext('2d');
  lowPoly(c, 580, 800);
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(290, 268, 208, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#17131f';
  c.save();
  c.translate(290 - 156, 268 - 118);
  c.scale(0.8, 0.8);
  dog(c);
  c.restore();
  c.strokeStyle = '#d01722';
  c.lineWidth = 30;
  c.beginPath();
  c.arc(290, 268, 205, 0, Math.PI * 2);
  c.moveTo(290 - 145, 268 - 145);
  c.lineTo(290 + 145, 268 + 145);
  c.stroke();
  c.fillStyle = '#17131f';
  c.fillRect(0, 530, 580, 220);
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 82px Arial, sans-serif';
  c.fillText('DO NOT FEED', 290, 592, 530);
  c.fillText('THE ANIMALS', 290, 690, 530);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// One board on each side of every marked tree, merged into a single mesh.
export function buildTreePosters(scene, trees) {
  const faces = [];
  for (const { tree, trunk } of trees) for (const sign of [1, -1]) {
    const place = posterPlace(trunk, tree, { x: tree.poster.x * sign, z: tree.poster.z * sign });
    if (!place) continue;
    const board = new THREE.BoxGeometry(POSTER.w, POSTER.h, POSTER.thick);
    // The edges and back take one plain white spot of the print.
    const { uv, normal } = board.attributes;
    for (let i = 0; i < uv.count; i++) if (normal.getZ(i) < 0.5) uv.setXY(i, 0.5, 0.86);
    faces.push(board.rotateY(place.turn).translate(place.x, place.y, place.z));
  }
  if (!faces.length) return null;
  const mesh = new THREE.Mesh(mergeGeometries(faces), new THREE.MeshStandardMaterial({ map: posterTexture(), roughness: 0.6 }));
  faces.forEach((g) => g.dispose());
  mesh.name = 'tree-posters';
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
