import * as THREE from 'three';
import { MeshBuilder, box } from './geometry.js';
import { concreteMaterial, groundShade, mesh } from './materials.js';
import { rng } from './rng.js';
import { courtTextures } from './court-textures.js';
import { LeafBuilder, poinsettia } from './court-plants.js';

// Two small open light wells between the middle row and the front court (#6 left,
// #7 right, entrance at the bottom of the R04 roof view). Size, position and
// window spacing are estimates from that view and the issue #46 photo.
export const SMALL_COURTS = [
  { id: 6, u0: 3, u1: 9, v0: 14, v1: 20, pots: false },
  { id: 7, u0: 3, u1: 9, v0: -20, v1: -14, pots: true },
];

const UVQ = [[0, 0], [1, 0], [1, 1], [0, 1]];

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Hanging stain or damp decal on one wall face. at is the wall plane, axis the
// horizontal direction it runs along, n the inward normal.
function wallDecal(builder, axis, at, n, t0, t1, y0, y1, uvLen, off = .012) {
  const p = (t, y) => (axis === 'u' ? V3(t, y, at + n * off) : V3(at + n * off, y, t));
  const normal = axis === 'u' ? V3(0, 0, n) : V3(n, 0, 0), len = (t1 - t0) / uvLen;
  builder.quad([p(t0, y0), p(t1, y0), p(t1, y1), p(t0, y1)], normal, [[0, 0], [len, 0], [len, 1], [0, 1]]);
}

function decalMaterial(map, extra = {}) {
  return new THREE.MeshStandardMaterial({
    map, transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra,
  });
}

export function buildSmallCourts(B, tex) {
  const group = new THREE.Group();
  group.name = 'small-courts';
  const H = B.height, T = .3, ct = courtTextures();
  const wall = new MeshBuilder(), trim = new MeshBuilder(), glass = new MeshBuilder();
  const frame = new MeshBuilder(), grate = new MeshBuilder(), paving = new MeshBuilder(), slots = new MeshBuilder();
  const kerb = new MeshBuilder(), pipe = new MeshBuilder(), col = new MeshBuilder(), recess = new MeshBuilder();
  const streaks = new MeshBuilder(), damp = new MeshBuilder();
  const pots = [];
  const roofed = { faces: 'bnsew' };
  for (const c of SMALL_COURTS) {
    box(paving, c.u0, c.u1, .05, .064, c.v0, c.v1, { faces: 't', su: 2.3 });
    box(wall, c.u0 - T, c.u1 + T, 0, H, c.v0 - T, c.v0, roofed);
    box(wall, c.u0 - T, c.u0, 0, H, c.v0, c.v1, roofed);
    box(wall, c.u1, c.u1 + T, 0, H, c.v0, c.v1, roofed);
    // The v1 wall has a real opening under a slab, so the passage reads as deep.
    const o0 = c.u0 + 3.3, o1 = c.u0 + 5.7, oh = 2.9;
    box(wall, c.u0 - T, o0, 0, H, c.v1, c.v1 + T, roofed);
    box(wall, o1, c.u1 + T, 0, H, c.v1, c.v1 + T, roofed);
    box(wall, o0, o1, oh, H, c.v1, c.v1 + T, roofed);
    box(recess, o0, o1, 0, oh, c.v1 + T - .02, c.v1 + T, { faces: 'ns' });
    // Wide grates (.5 m) run around the foot of the walls, then a low concrete kerb
    // holds the pavers, as in the #46 photo. Widths are estimates.
    const g = .5, kb = .15, gy = .092, ky = [.064, .1];
    const strip = (x0, x1, z0, z1, alongX) => {
      box(slots, x0, x1, .066, .068, z0, z1, { faces: 't' });
      const L = (alongX ? x1 - x0 : z1 - z0) / .12;
      grate.quad([V3(x0, gy, z0), V3(x1, gy, z0), V3(x1, gy, z1), V3(x0, gy, z1)], V3(0, 1, 0),
        alongX ? [[0, 0], [L, 0], [L, 1], [0, 1]] : [[0, 0], [0, 1], [L, 1], [L, 0]]);
    };
    strip(c.u0, c.u1, c.v0, c.v0 + g, true);
    strip(c.u0, c.u1, c.v1 - g, c.v1, true);
    strip(c.u0, c.u0 + g, c.v0 + g, c.v1 - g, false);
    strip(c.u1 - g, c.u1, c.v0 + g, c.v1 - g, false);
    box(kerb, c.u0 + g, c.u1 - g, ky[0], ky[1], c.v0 + g, c.v0 + g + kb);
    box(kerb, c.u0 + g, c.u1 - g, ky[0], ky[1], c.v1 - g - kb, c.v1 - g);
    box(kerb, c.u0 + g, c.u0 + g + kb, ky[0], ky[1], c.v0 + g + kb, c.v1 - g - kb);
    box(kerb, c.u1 - g - kb, c.u1 - g, ky[0], ky[1], c.v0 + g + kb, c.v1 - g - kb);
    box(paving, c.u0 + g + kb, c.u1 - g - kb, .1, .104, c.v0 + g + kb, c.v1 - g - kb, { faces: 't', su: 2.3 });
    // Slab over the passage mouth, downpipe with clamps, corner pilasters.
    box(kerb, o0 - .1, o1 + .1, oh, oh + .15, c.v1 - .3, c.v1);
    box(pipe, c.u1 - .12, c.u1 - .04, 0, H, c.v0 + .45, c.v0 + .53, roofed);
    for (let y = .6; y < H; y += 1.6) box(pipe, c.u1 - .14, c.u1 - .02, y, y + .05, c.v0 + .43, c.v0 + .55, roofed);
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
      // One window on each of two walls, with a pale frame and a projecting sill.
      box(frame, c.u0 + 1.4, c.u0 + 2.8, y + 1.0, y + 2.4, c.v1 - .05, c.v1 - .01);
      box(glass, c.u0 + 1.5, c.u0 + 2.7, y + 1.1, y + 2.3, c.v1 - .07, c.v1 - .04);
      box(frame, c.u0 + 2.12, c.u0 + 2.18, y + 1.1, y + 2.3, c.v1 - .075, c.v1 - .03);
      box(trim, c.u0 + 1.32, c.u0 + 2.88, y + .95, y + 1.0, c.v1 - .1, c.v1, { faces: 'nsewt' });
      box(frame, c.u1 - .05, c.u1 - .01, y + 1.0, y + 2.4, c.v0 + 1.4, c.v0 + 2.8);
      box(frame, c.u1 - .075, c.u1 - .03, y + 1.1, y + 2.3, c.v0 + 2.12, c.v0 + 2.18);
      box(glass, c.u1 - .07, c.u1 - .04, y + 1.1, y + 2.3, c.v0 + 1.5, c.v0 + 2.7);
      box(trim, c.u1 - .1, c.u1, y + .95, y + 1.0, c.v0 + 1.32, c.v0 + 2.88, { faces: 'nsewt' });
      // Rain run-off under every slab, and under the sills.
      wallDecal(streaks, 'u', c.v0, 1, c.u0 + .4, c.u1 - .4, y + 2.1, y + 3.2, 1.5);
      wallDecal(streaks, 'u', c.v1, -1, c.u0 + .4, c.u1 - .4, y + 2.1, y + 3.2, 1.4, .02);
      wallDecal(streaks, 'v', c.u0, 1, c.v0 + .4, c.v1 - .4, y + 2.1, y + 3.2, 1.6);
      wallDecal(streaks, 'v', c.u1, -1, c.v0 + .4, c.v1 - .4, y + 2.1, y + 3.2, 1.3);
      wallDecal(streaks, 'u', c.v1, -1, c.u0 + 1.4, c.u0 + 2.8, y + .1, y + .95, .7, .02);
      wallDecal(streaks, 'v', c.u1, -1, c.v0 + 1.4, c.v0 + 2.8, y + .1, y + .95, .7, .02);
    }
    // Rising damp on the ground floor of every wall.
    wallDecal(damp, 'u', c.v0, 1, c.u0, c.u1, .1, 1.3, 2.4, .016);
    wallDecal(damp, 'u', c.v1, -1, c.u0, c.u1, .1, 1.3, 2.4, .016);
    wallDecal(damp, 'v', c.u0, 1, c.v0, c.v1, .1, 1.3, 2.4, .016);
    wallDecal(damp, 'v', c.u1, -1, c.v0, c.v1, .1, 1.3, 2.4, .016);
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
  const slate = (color) => {
    if (!ct) return concreteMaterial(tex, color, { paint: true });
    return groundShade(new THREE.MeshStandardMaterial({ map: ct.wall.map, bumpMap: ct.wall.bump, bumpScale: .9, color, roughness: .96 }), { floor: .72 });
  };
  const add = (bl, color, name, paint = true) => group.add(mesh(bl.build(), concreteMaterial(tex, color, { paint }), { name }));
  const pavingMat = new THREE.MeshStandardMaterial(ct
    ? { map: ct.wellPavers.map, bumpMap: ct.wellPavers.bump, bumpScale: .6, roughness: .95 }
    : { map: tex.courtPavers ?? null, color: '#cdbfa8', roughness: .97 });
  group.add(mesh(paving.build(), pavingMat, { name: 'small-court-paving', cast: false }));
  group.add(mesh(wall.build(), slate('#ffffff'), { name: 'small-court-walls' }));
  group.add(mesh(col.build(), slate('#b4c2cc'), { name: 'small-court-columns' }));
  add(kerb, '#bdb9ae', 'small-court-kerb');
  add(pipe, '#8d9293', 'small-court-downpipe', false);
  group.add(mesh(recess.build(), new THREE.MeshStandardMaterial({ color: '#232b30', emissive: '#0d1215', roughness: 1 }), { name: 'small-court-passage', cast: false }));
  add(trim, '#c9c7bf', 'small-court-slabs');
  add(frame, '#b9bcbd', 'small-court-window-frames');
  group.add(mesh(glass.build(), new THREE.MeshStandardMaterial({ color: '#9fb0b3', metalness: .1, roughness: .82, emissive: '#1f2c31' }), { name: 'small-court-glass', cast: false }));
  group.add(mesh(slots.build(), new THREE.MeshStandardMaterial({ color: '#070605', roughness: 1 }), { name: 'small-court-grate-floor', cast: false }));
  group.add(mesh(grate.build(), new THREE.MeshStandardMaterial(ct
    ? { map: ct.grate, alphaTest: .4, side: THREE.DoubleSide, roughness: .55, metalness: .25 }
    : { color: '#2a211c', roughness: .8 }), { name: 'small-court-grates', cast: false }));
  if (ct) {
    group.add(mesh(damp.build(), decalMaterial(ct.damp), { name: 'small-court-damp', cast: false, receive: false }));
    group.add(mesh(streaks.build(), decalMaterial(ct.streaks), { name: 'small-court-streaks', cast: false, receive: false }));
  }
  if (pots.length) group.add(...potGroup(pots, tex, ct));
  return group;
}

// Black nursery pots with a rolled rim and a dome of dark soil, one poinsettia
// in each. Instanced, so ~85 pots stay at three draw calls plus the plants.
function potGroup(pots, tex, ct) {
  const profile = [[.088, 0], [.12, .004], [.15, .27], [.168, .281], [.176, .292], [.17, .302], [.158, .298], [.152, .284], [.148, .27], [.116, .02], [.001, .016]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const potMesh = new THREE.InstancedMesh(new THREE.LatheGeometry(profile, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .68, side: THREE.DoubleSide }), pots.length);
  const dome = [[.001, .026], [.06, .022], [.12, .01], [.148, -.02], [.001, -.02]].map(([x, y]) => new THREE.Vector2(x, y));
  const soilMesh = new THREE.InstancedMesh(new THREE.LatheGeometry(dome, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), pots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), col = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0), r = rng(7);
  const plants = new LeafBuilder(), stems = new MeshBuilder();
  pots.forEach((p, i) => {
    potMesh.setMatrixAt(i, m.compose(pos.set(p.u, .1, p.v), q.setFromAxisAngle(up, p.a), sc.setScalar(p.s)));
    const soilY = .1 + .262 * p.s;
    soilMesh.setMatrixAt(i, m.compose(pos.set(p.u, soilY, p.v), q, sc.setScalar(p.s)));
    const dust = .55 + r() * .5;
    potMesh.setColorAt(i, col.setRGB(.07 * dust, .072 * dust, .075 * dust));
    soilMesh.setColorAt(i, col.setRGB(.1 + r() * .06, .055 + r() * .03, .036 + r() * .02));
    poinsettia(plants, plants, stems, p.u, soilY + .01, p.v, r, p.s);
  });
  potMesh.name = 'small-court-pots';
  potMesh.castShadow = soilMesh.castShadow = true;
  potMesh.receiveShadow = soilMesh.receiveShadow = true;
  const out = [potMesh, soilMesh];
  out.push(mesh(stems.build(), new THREE.MeshStandardMaterial({ color: '#76843f', roughness: .8 }), { name: 'small-court-stems', cast: false }));
  out.push(mesh(plants.build(), new THREE.MeshStandardMaterial({ map: ct?.atlas ?? null, alphaTest: .4, vertexColors: true, side: THREE.DoubleSide, roughness: .65 }), { name: 'small-court-poinsettias', cast: false }));
  if (tex.blob) {
    const blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0c0a08', alphaMap: tex.blob, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), pots.length);
    pots.forEach((p, i) => blob.setMatrixAt(i, m.compose(pos.set(p.u, .106, p.v), q.identity(), sc.set(.62 * p.s, 1, .62 * p.s))));
    blob.renderOrder = 3;
    out.push(blob);
  }
  return out;
}
