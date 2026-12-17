import * as THREE from 'three';
import { MeshBuilder, box } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';
import { rng } from './rng.js';

// Two small open light wells between the middle row and the front court (#6 left,
// #7 right, entrance at the bottom of the R04 roof view). Size, position and
// window spacing are estimates from that view and the issue #46 photo.
export const SMALL_COURTS = [
  { id: 6, u0: 3, u1: 9, v0: 14, v1: 20, pots: false },
  { id: 7, u0: 3, u1: 9, v0: -20, v1: -14, pots: true },
];

export function buildSmallCourts(B, tex) {
  const group = new THREE.Group();
  group.name = 'small-courts';
  const H = B.height, T = .3;
  const wall = new MeshBuilder(), trim = new MeshBuilder(), glass = new MeshBuilder();
  const frame = new MeshBuilder(), grate = new MeshBuilder(), paving = new MeshBuilder();
  const bars = new MeshBuilder(), kerb = new MeshBuilder(), pipe = new MeshBuilder(), col = new MeshBuilder(), recess = new MeshBuilder();
  const pots = [];
  const roofed = { faces: 'bnsew' };
  for (const c of SMALL_COURTS) {
    box(paving, c.u0, c.u1, .05, .064, c.v0, c.v1, { faces: 't', su: 2.3 });
    box(wall, c.u0 - T, c.u1 + T, 0, H, c.v0 - T, c.v0, roofed);
    box(wall, c.u0 - T, c.u1 + T, 0, H, c.v1, c.v1 + T, roofed);
    box(wall, c.u0 - T, c.u0, 0, H, c.v0, c.v1, roofed);
    box(wall, c.u1, c.u1 + T, 0, H, c.v0, c.v1, roofed);
    // Wide grates (.5 m) run around the foot of the walls, then a low concrete kerb
    // holds the pavers, as in the #46 photo. Widths are estimates.
    const g = .5, kb = .15, gy = [.066, .074], ky = [.064, .1];
    box(grate, c.u0, c.u1, gy[0], gy[1], c.v0, c.v0 + g, { faces: 't' });
    box(grate, c.u0, c.u1, gy[0], gy[1], c.v1 - g, c.v1, { faces: 't' });
    box(grate, c.u0, c.u0 + g, gy[0], gy[1], c.v0 + g, c.v1 - g, { faces: 't' });
    box(grate, c.u1 - g, c.u1, gy[0], gy[1], c.v0 + g, c.v1 - g, { faces: 't' });
    for (let t = .04; t < c.u1 - c.u0; t += .07) {
      box(bars, c.u0 + t, c.u0 + t + .035, gy[1], gy[1] + .006, c.v0, c.v0 + g, { faces: 't' });
      box(bars, c.u0 + t, c.u0 + t + .035, gy[1], gy[1] + .006, c.v1 - g, c.v1, { faces: 't' });
    }
    for (let t = g + .04; t < c.v1 - c.v0 - g; t += .07) {
      box(bars, c.u0, c.u0 + g, gy[1], gy[1] + .006, c.v0 + t, c.v0 + t + .035, { faces: 't' });
      box(bars, c.u1 - g, c.u1, gy[1], gy[1] + .006, c.v0 + t, c.v0 + t + .035, { faces: 't' });
    }
    box(kerb, c.u0 + g, c.u1 - g, ky[0], ky[1], c.v0 + g, c.v0 + g + kb);
    box(kerb, c.u0 + g, c.u1 - g, ky[0], ky[1], c.v1 - g - kb, c.v1 - g);
    box(kerb, c.u0 + g, c.u0 + g + kb, ky[0], ky[1], c.v0 + g + kb, c.v1 - g - kb);
    box(kerb, c.u1 - g - kb, c.u1 - g, ky[0], ky[1], c.v0 + g + kb, c.v1 - g - kb);
    box(paving, c.u0 + g + kb, c.u1 - g - kb, .1, .104, c.v0 + g + kb, c.v1 - g - kb, { faces: 't', su: 1.2 });
    // Dark recessed passage under a slab, ground floor, on the v1 wall.
    box(recess, c.u0 + 3.3, c.u0 + 5.7, 0, 2.9, c.v1 - .04, c.v1 - .01, { faces: 's' });
    box(kerb, c.u0 + 3.2, c.u0 + 5.8, 2.9, 3.05, c.v1 - .3, c.v1);
    box(pipe, c.u1 - .12, c.u1 - .04, 0, H, c.v0 + .45, c.v0 + .53, roofed);
    for (const [x, z] of [[c.u0, c.v0], [c.u1, c.v0], [c.u0, c.v1], [c.u1, c.v1]]) {
      const sx = x === c.u0 ? 0 : -.4, sz = z === c.v0 ? 0 : -.4;
      box(col, x + sx, x + sx + .4, 0, H, z + sz, z + sz + .4, roofed);
    }
    for (let k = 0; k < B.floors; k++) {
      const y = k * B.floorH;
      box(trim, c.u0, c.u1, y + 3.2, y + 3.4, c.v0, c.v0 + .06, { faces: 'nsewb' });
      box(trim, c.u0, c.u1, y + 3.2, y + 3.4, c.v1 - .06, c.v1, { faces: 'nsewb' });
      box(trim, c.u0, c.u0 + .06, y + 3.2, y + 3.4, c.v0, c.v1, { faces: 'nsewb' });
      box(trim, c.u1 - .06, c.u1, y + 3.2, y + 3.4, c.v0, c.v1, { faces: 'nsewb' });
      // One window on each of two walls, with a pale frame.
      box(frame, c.u0 + 1.4, c.u0 + 2.8, y + 1.0, y + 2.4, c.v1 - .05, c.v1 - .01);
      box(glass, c.u0 + 1.5, c.u0 + 2.7, y + 1.1, y + 2.3, c.v1 - .07, c.v1 - .04);
      box(frame, c.u0 + 2.12, c.u0 + 2.18, y + 1.1, y + 2.3, c.v1 - .075, c.v1 - .03);
      box(frame, c.u1 - .05, c.u1 - .01, y + 1.0, y + 2.4, c.v0 + 1.4, c.v0 + 2.8);
      box(frame, c.u1 - .075, c.u1 - .03, y + 1.1, y + 2.3, c.v0 + 2.12, c.v0 + 2.18);
      box(glass, c.u1 - .07, c.u1 - .04, y + 1.1, y + 2.3, c.v0 + 1.5, c.v0 + 2.7);
    }
    if (!c.pots) continue;
    // Rough square ring of one to three rows following the kerb, a few loose pots
    // inside and a gap in the middle. About 80 pots, positions seeded and jittered.
    const r = rng(46), inner = [c.u0 + g + kb + .35, c.u1 - g - kb - .35, c.v0 + g + kb + .35, c.v1 - g - kb - .35];
    for (const [inset, skip] of [[0, .05], [.45, .15]]) {
      const x0 = inner[0] + inset, x1 = inner[1] - inset, z0 = inner[2] + inset, z1 = inner[3] - inset;
      const side = (ax, az, bx, bz) => {
        const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / .4);
        for (let i = 0; i < n; i++) {
          if (r() < skip) continue;
          const t = (i + .5) / n;
          pots.push({ u: ax + (bx - ax) * t + (r() - .5) * .14, v: az + (bz - az) * t + (r() - .5) * .14, s: .85 + r() * .3, a: r() * 6.28 });
        }
      };
      side(x0, z0, x1, z0); side(x1, z0, x1, z1); side(x1, z1, x0, z1); side(x0, z1, x0, z0);
    }
    for (let i = 0; i < 3; i++) pots.push({ u: c.u0 + 2 + r() * 2, v: c.v0 + 2 + r() * 2, s: .9 + r() * .25, a: r() * 6.28 });
  }
  const add = (bl, color, name, paint = true) => group.add(mesh(bl.build(), concreteMaterial(tex, color, { paint }), { name }));
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({ map: tex.courtPavers ?? null, color: '#cdbfa8', roughness: .97 }), { name: 'small-court-paving', cast: false }));
  add(wall, '#5a7a8c', 'small-court-walls');
  add(col, '#46606e', 'small-court-columns');
  add(kerb, '#bdb9ae', 'small-court-kerb');
  add(pipe, '#8d9293', 'small-court-downpipe', false);
  add(recess, '#101416', 'small-court-passage', false);
  add(trim, '#c9c7bf', 'small-court-slabs');
  add(frame, '#b9bcbd', 'small-court-window-frames');
  group.add(mesh(glass.build(), new THREE.MeshStandardMaterial({ color: '#a9b8bc', metalness: .35, roughness: .4, emissive: '#26343a' }), { name: 'small-court-glass', cast: false }));
  add(bars, '#6a615a', 'small-court-grate-bars', false);
  add(grate, '#0f0c0b', 'small-court-grates', false);
  if (pots.length) {
    const profile = [[.09, 0], [.13, 0], [.15, .27], [.17, .28], [.17, .31], [.145, .31], [.145, .285], [.001, .29]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const potMesh = new THREE.InstancedMesh(new THREE.LatheGeometry(profile, 10), new THREE.MeshStandardMaterial({ color: '#17191b', roughness: .75, side: THREE.DoubleSide }), pots.length);
    const soilMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .14, .012, 10), new THREE.MeshStandardMaterial({ color: '#5a3a28', roughness: 1 }), pots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    const leaves = new MeshBuilder(), bracts = new MeshBuilder(), pinks = new MeshBuilder(), r = rng(7);
    const up = new THREE.Vector3(0, 1, 0), uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const star = (builder, cx, y, cz, n, len, w, rot, rise) => {
      for (let k = 0; k < n; k++) {
        const a = rot + k * Math.PI * 2 / n + (r() - .5) * .25, L = len * (.85 + .3 * r());
        const px = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
        const base = new THREE.Vector3(cx, y, cz), mid = new THREE.Vector3(cx + Math.cos(a) * L * .55, y + rise * .6, cz + Math.sin(a) * L * .55);
        const tip = new THREE.Vector3(cx + Math.cos(a) * L, y + rise * 1.5, cz + Math.sin(a) * L);
        builder.quad([base.clone().addScaledVector(px, -.01), base.clone().addScaledVector(px, .01), mid.clone().addScaledVector(px, w), mid.clone().addScaledVector(px, -w)], up, uv);
        builder.quad([mid.clone().addScaledVector(px, -w), mid.clone().addScaledVector(px, w), tip, tip], up, uv);
      }
    };
    pots.forEach((p, i) => {
      potMesh.setMatrixAt(i, m.compose(pos.set(p.u, .1, p.v), q.setFromAxisAngle(up, p.a), sc.setScalar(p.s)));
      soilMesh.setMatrixAt(i, m.compose(pos.set(p.u, .1 + .29 * p.s, p.v), q, sc.setScalar(p.s)));
      const h = .4 + r() * .5, y0 = .1 + .29 * p.s;
      leaves.quad([new THREE.Vector3(p.u - .008, y0, p.v), new THREE.Vector3(p.u + .008, y0, p.v), new THREE.Vector3(p.u + .008, y0 + h, p.v), new THREE.Vector3(p.u - .008, y0 + h, p.v)], new THREE.Vector3(0, 0, 1), uv);
      leaves.quad([new THREE.Vector3(p.u, y0, p.v - .008), new THREE.Vector3(p.u, y0, p.v + .008), new THREE.Vector3(p.u, y0 + h, p.v + .008), new THREE.Vector3(p.u, y0 + h, p.v - .008)], new THREE.Vector3(1, 0, 0), uv);
      // A few green leaves just under the rosette, bare stem below.
      star(leaves, p.u, y0 + h * .78, p.v, 4, .12, .035, p.a, .03);
      const hue = r() < .5 ? bracts : pinks;
      star(leaves, p.u, y0 + h * .45, p.v, 3, .15, .04, p.a + 1, .04);
      star(hue, p.u, y0 + h, p.v, 5 + Math.floor(r() * 4), .18, .045, p.a * 2, .06);
      if (r() < .4) star(hue, p.u + (r() - .5) * .1, y0 + h * .7, p.v + (r() - .5) * .1, 6, .13, .035, p.a, .02);
    });
    potMesh.name = 'small-court-pots';
    group.add(potMesh, soilMesh);
    group.add(mesh(leaves.build(), new THREE.MeshStandardMaterial({ color: '#4f7a3a', side: THREE.DoubleSide, roughness: .9 }), { name: 'small-court-leaves', cast: false }));
    group.add(mesh(bracts.build(), new THREE.MeshStandardMaterial({ color: '#b8122f', side: THREE.DoubleSide, roughness: .8 }), { name: 'small-court-bracts', cast: false }));
    group.add(mesh(pinks.build(), new THREE.MeshStandardMaterial({ color: '#ee4a62', side: THREE.DoubleSide, roughness: .8 }), { name: 'small-court-bracts-pink', cast: false }));
  }
  return group;
}
