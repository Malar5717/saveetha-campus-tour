import * as THREE from 'three';
import { CELL } from './court-textures.js';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();

// Curved leaf and grass cards in one merged mesh. Each card is a strip that
// follows a drooping mid-rib; the alpha atlas draws the leaf outline.
export class LeafBuilder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; }

  card({ x, y, z, az, len, wid, pitch, droop = 0, roll = 0, cell, tint = [1, 1, 1], base = .72, lift = .55, n = 3 }) {
    const cx = cell % 4, cy = Math.floor(cell / 4), u0 = cx / 4 + .002, u1 = (cx + 1) / 4 - .002, vb = 1 - (cy + 1) / 2, vt = vb + .5;
    const side = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az));
    const pts = [new THREE.Vector3(x, y, z)];
    for (let i = 1; i <= n; i++) {
      const p = pitch - droop * (i - .5) / n, c = Math.cos(p);
      pts.push(pts[i - 1].clone().add(new THREE.Vector3(c * Math.cos(az), Math.sin(p), c * Math.sin(az)).multiplyScalar(len / n)));
    }
    const rows = pts.map((p, i) => {
      const t = i / n, s = side.clone();
      s.applyAxisAngle(_a.copy(pts[Math.min(n, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(), roll * t);
      return [p.clone().addScaledVector(s, -wid / 2), p.clone().addScaledVector(s, wid / 2), t];
    });
    for (let i = 0; i < n; i++) {
      const [l0, r0, t0] = rows[i], [l1, r1, t1] = rows[i + 1];
      _n.copy(_a.subVectors(r0, l0)).cross(_b.subVectors(l1, l0)).normalize();
      if (_n.y < 0) _n.negate();
      _n.multiplyScalar(1 - lift).addScaledVector(UP, lift).normalize();
      const k0 = base + (1 - base) * t0, k1 = base + (1 - base) * t1;
      for (const [p, u, v, k] of [[l0, u0, vb + t0 * .5, k0], [r0, u1, vb + t0 * .5, k0], [r1, u1, vb + t1 * .5, k1], [l0, u0, vb + t0 * .5, k0], [r1, u1, vb + t1 * .5, k1], [l1, u0, vb + t1 * .5, k1]]) {
        this.pos.push(p.x, p.y, p.z); this.nor.push(_n.x, _n.y, _n.z); this.uv.push(u, v);
        this.col.push(tint[0] * k, tint[1] * k, tint[2] * k);
      }
    }
    return this;
  }

  get empty() { return !this.pos.length; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

// A thin three-sided stem between two points, bent through a mid point.
export function stem(builder, pts, r0, r1) {
  const ring = (p, r, k) => [0, 1, 2].map((i) => new THREE.Vector3(p.x + Math.cos(i * 2.094 + k) * r, p.y, p.z + Math.sin(i * 2.094 + k) * r));
  for (let s = 0; s < pts.length - 1; s++) {
    const a = ring(pts[s], r0 + (r1 - r0) * s / (pts.length - 1), s), b = ring(pts[s + 1], r0 + (r1 - r0) * (s + 1) / (pts.length - 1), s);
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, nrm = new THREE.Vector3(Math.cos((i + .5) * 2.094 + s), 0, Math.sin((i + .5) * 2.094 + s));
      builder.quad([a[i], a[j], b[j], b[i]], nrm, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
}

// One potted poinsettia: a few bare, slightly crooked stems with green leaves
// along the upper half and a drooping rosette of bracts at each top. Every
// plant draws from the seeded generator, so no two are alike.
export function poinsettia(leaves, bracts, stems, x, y, z, r, s = 1) {
  const n = 2 + Math.floor(r() * 3), main = r() < .72 ? CELL.bract : CELL.pink;
  for (let k = 0; k < n; k++) {
    const a0 = r() * 6.283, lean = .03 + r() * .09, h = (.3 + r() * .32) * s, lx = Math.cos(a0) * lean, lz = Math.sin(a0) * lean;
    const base = new THREE.Vector3(x + (r() - .5) * .03, y, z + (r() - .5) * .03);
    const path = [0, .35, .7, 1].map((t) => new THREE.Vector3(base.x + lx * t * t * 3 + (r() - .5) * .006, base.y + h * t, base.z + lz * t * t * 3 + (r() - .5) * .006));
    stem(stems, path, .004, .0028);
    const top = path[3];
    const leafAt = (t, az, len) => {
      const p = path[Math.min(3, Math.floor(t * 3))].clone().lerp(path[Math.min(3, Math.floor(t * 3) + 1)], t * 3 % 1);
      leaves.card({ x: p.x, y: p.y, z: p.z, az, len, wid: len * (.5 + r() * .15), pitch: .35 + r() * .4, droop: .6 + r() * .6, roll: (r() - .5) * .8, cell: r() < .25 ? CELL.bronze : CELL.leaf, tint: [.9 + r() * .15, .9 + r() * .15, .9], base: .6 });
    };
    const lc = 2 + Math.floor(r() * 3);
    for (let i = 0; i < lc; i++) leafAt(.3 + (i / lc) * .6 + r() * .08, a0 + i * 2.4 + r(), (.09 + r() * .05) * s);
    const nb = 9 + Math.floor(r() * 4), cell = main;
    for (let i = 0; i < nb; i++) {
      const outer = i < nb - 4, az = a0 + i * 6.283 / nb + (r() - .5) * .5, len = (outer ? .12 + r() * .06 : .08 + r() * .04) * s;
      bracts.card({
        x: top.x, y: top.y - (outer ? .005 : 0), z: top.z, az, len, wid: len * (.62 + r() * .16), pitch: outer ? .3 + r() * .3 : .9 + r() * .3,
        droop: outer ? .5 + r() * .8 : .2, roll: (r() - .5) * .7, cell: r() < .12 ? (cell === CELL.bract ? CELL.pink : CELL.bract) : cell, tint: [1.05 + r() * .12, .95 + r() * .12, .98 + r() * .1], base: .8,
      });
    }
    for (let i = 0; i < 3; i++) leaves.card({ x: top.x, y: top.y - .035, z: top.z, az: a0 + i * 2.1 + r(), len: (.09 + r() * .04) * s, wid: .06 * s, pitch: .2, droop: .7, roll: (r() - .5) * .6, cell: CELL.leaf, base: .6, tint: [.95, .95, .9] });
  }
}
