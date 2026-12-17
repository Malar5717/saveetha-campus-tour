import * as THREE from 'three';
import { MeshBuilder, box } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';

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
      box(frame, c.u1 - .05, c.u1 - .01, y + 1.0, y + 2.4, c.v0 + 1.4, c.v0 + 2.8);
      box(glass, c.u1 - .07, c.u1 - .04, y + 1.1, y + 2.3, c.v0 + 1.5, c.v0 + 2.7);
    }
    if (!c.pots) continue;
    const a = c.u0 + .5, b = c.u1 - .5, d = c.v0 + .5, e = c.v1 - .5;
    for (let t = 0; t <= 1.001; t += 1 / 9) {
      pots.push([a + (b - a) * t, e], [a + (b - a) * t, d + .55], [a, d + (e - d) * t], [b, d + (e - d) * t]);
    }
  }
  const add = (bl, color, name, paint = true) => group.add(mesh(bl.build(), concreteMaterial(tex, color, { paint }), { name }));
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({ map: tex.courtPavers ?? null, roughness: .97 }), { name: 'small-court-paving', cast: false }));
  add(wall, '#2f4a5c', 'small-court-walls');
  add(trim, '#c9c7bf', 'small-court-slabs');
  add(frame, '#d8d5cc', 'small-court-window-frames');
  add(glass, '#26383f', 'small-court-glass', false);
  add(grate, '#3a2f2a', 'small-court-grates', false);
  if (pots.length) {
    const potGeo = new THREE.CylinderGeometry(.14, .1, .26, 8), plantGeo = new THREE.IcosahedronGeometry(.22, 0);
    const potMesh = new THREE.InstancedMesh(potGeo, new THREE.MeshStandardMaterial({ color: '#16181a', roughness: .8 }), pots.length);
    const plantMesh = new THREE.InstancedMesh(plantGeo, new THREE.MeshStandardMaterial({ color: '#c8283c', roughness: .85 }), pots.length);
    const m = new THREE.Matrix4();
    pots.forEach(([u, v], i) => {
      potMesh.setMatrixAt(i, m.makeTranslation(u, .064 + .13, v));
      plantMesh.setMatrixAt(i, m.makeTranslation(u, .064 + .26 + .3 + .1 * Math.sin(i * 7), v));
    });
    potMesh.name = 'small-court-pots'; plantMesh.name = 'small-court-poinsettias';
    group.add(potMesh, plantMesh);
  }
  return group;
}
