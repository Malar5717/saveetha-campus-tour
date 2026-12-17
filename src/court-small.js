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
  const pots = [];
  const roofed = { faces: 'bnsew' };
  for (const c of SMALL_COURTS) {
    box(paving, c.u0, c.u1, .05, .064, c.v0, c.v1, { faces: 't', su: 2.3 });
    box(wall, c.u0 - T, c.u1 + T, 0, H, c.v0 - T, c.v0, roofed);
    box(wall, c.u0 - T, c.u1 + T, 0, H, c.v1, c.v1 + T, roofed);
    box(wall, c.u0 - T, c.u0, 0, H, c.v0, c.v1, roofed);
    box(wall, c.u1, c.u1 + T, 0, H, c.v0, c.v1, roofed);
    // Grates run along two edges, as at the foot of the #46 photo.
    box(grate, c.u0, c.u1, .066, .072, c.v0, c.v0 + .35, { faces: 't' });
    box(grate, c.u0, c.u0 + .35, .066, .072, c.v0 + .35, c.v1, { faces: 't' });
    for (const [x, z] of [[c.u0, c.v0], [c.u1, c.v0], [c.u0, c.v1], [c.u1, c.v1]]) {
      const sx = x === c.u0 ? 0 : -.4, sz = z === c.v0 ? 0 : -.4;
      box(trim, x + sx, x + sx + .4, 0, H, z + sz, z + sz + .4, roofed);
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
    // Loose, irregular rows along the edges and a few strays, as in the #46 photo.
    const r = rng(46);
    for (const [u, v, du, dv, n] of [
      [c.u0 + .6, c.v1 - .6, 1, 0, 5], [c.u0 + .7, c.v0 + .9, 1, 0, 4],
      [c.u0 + .6, c.v0 + 1.6, 0, 1, 4], [c.u1 - .6, c.v0 + .8, 0, 1, 5],
      [c.u0 + 2.2, c.v1 - 1.5, 1, 0, 3],
    ]) for (let i = 0; i < n; i++) {
      const t = i * (.8 + r() * .35);
      pots.push({ u: u + du * t + (r() - .5) * .25, v: v + dv * t + (r() - .5) * .25, s: .85 + r() * .35, a: r() * 6.28 });
    }
    for (let i = 0; i < 4; i++) pots.push({ u: c.u0 + 1.3 + r() * 3.4, v: c.v0 + 1.4 + r() * 3.2, s: .9 + r() * .3, a: r() * 6.28 });
  }
  const add = (bl, color, name, paint = true) => group.add(mesh(bl.build(), concreteMaterial(tex, color, { paint }), { name }));
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({ map: tex.courtPavers ?? null, roughness: .97 }), { name: 'small-court-paving', cast: false }));
  add(wall, '#4f8196', 'small-court-walls');
  add(trim, '#c9c7bf', 'small-court-slabs');
  add(frame, '#d8d5cc', 'small-court-window-frames');
  group.add(mesh(glass.build(), new THREE.MeshStandardMaterial({ color: '#7e9aa6', metalness: .75, roughness: .12, emissive: '#1d2c33' }), { name: 'small-court-glass', cast: false }));
  add(grate, '#3a2f2a', 'small-court-grates', false);
  if (pots.length) {
    const profile = [[.09, 0], [.13, .0], [.15, .24], [.17, .25], [.17, .28], [.145, .28], [.145, .255], [.001, .26]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const potMesh = new THREE.InstancedMesh(new THREE.LatheGeometry(profile, 10), new THREE.MeshStandardMaterial({ color: '#17191b', roughness: .75, side: THREE.DoubleSide }), pots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    const leaves = new MeshBuilder(), bracts = new MeshBuilder(), r = rng(7);
    const up = new THREE.Vector3(0, 1, 0), uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    pots.forEach((p, i) => {
      potMesh.setMatrixAt(i, m.compose(pos.set(p.u, .064, p.v), q.setFromAxisAngle(up, p.a), sc.setScalar(p.s)));
      const h = (.38 + r() * .25) * p.s, y0 = .064 + .27 * p.s;
      // Strap leaves up a thin stem, then a ring of red bracts at the top.
      for (let k = 0; k < 16; k++) {
        const a = k * 2.4 + p.a, y = y0 + h * (.15 + .75 * (k / 16)), len = .17 + .1 * r();
        const ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca;
        const base = new THREE.Vector3(p.u, y, p.v);
        const tip = base.clone().add(new THREE.Vector3(ca * len, .09, sa * len));
        const w = .08;
        leaves.quad([base.clone().addScaledVector(new THREE.Vector3(px, 0, pz), -.012), base.clone().addScaledVector(new THREE.Vector3(px, 0, pz), .012),
          tip.clone().addScaledVector(new THREE.Vector3(px, 0, pz), w * .2), tip.clone().addScaledVector(new THREE.Vector3(px, 0, pz), -w * .2)].map((v, j) => j > 1 ? v : v), up, uv);
        leaves.quad([base.clone().addScaledVector(new THREE.Vector3(px, 0, pz), -w), base.clone().addScaledVector(new THREE.Vector3(px, 0, pz), w),
          tip.clone().addScaledVector(new THREE.Vector3(px, 0, pz), 0), tip.clone().addScaledVector(new THREE.Vector3(px, 0, pz), 0)], up, uv);
      }
      leaves.quad([new THREE.Vector3(p.u - .008, y0, p.v), new THREE.Vector3(p.u + .008, y0, p.v), new THREE.Vector3(p.u + .008, y0 + h, p.v), new THREE.Vector3(p.u - .008, y0 + h, p.v)], new THREE.Vector3(0, 0, 1), uv);
      for (let k = 0; k < 9; k++) {
        const a = k * .7 + r() * .3, len = .09 + .05 * r(), cx = p.u, cz = p.v, ty = y0 + h;
        const base = new THREE.Vector3(cx, ty, cz), tip = new THREE.Vector3(cx + Math.cos(a) * len, ty + .06 + .1 * r(), cz + Math.sin(a) * len);
        const px = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), w = .045;
        bracts.quad([base.clone().addScaledVector(px, -.015), base.clone().addScaledVector(px, .015), tip.clone().addScaledVector(px, w), tip.clone().addScaledVector(px, -w)], up, uv);
      }
    });
    potMesh.name = 'small-court-pots';
    group.add(potMesh);
    group.add(mesh(leaves.build(), new THREE.MeshStandardMaterial({ color: '#4f7a3a', side: THREE.DoubleSide, roughness: .9 }), { name: 'small-court-leaves', cast: false }));
    group.add(mesh(bracts.build(), new THREE.MeshStandardMaterial({ color: '#d4203a', side: THREE.DoubleSide, roughness: .8 }), { name: 'small-court-bracts', cast: false }));
  }
  return group;
}
