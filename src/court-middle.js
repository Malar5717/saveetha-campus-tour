import * as THREE from 'three';
import { MeshBuilder, box } from './geometry.js';
import { BLOCK, blockObb } from './site.js';
import { concreteMaterial, mesh } from './materials.js';
import { rng } from './rng.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leafCards } from './vegetation.js';

// Middle row of the block, with the curved entrance at the bottom of a top
// view. Index 2 is court #3 (open paving, stepped sides, confirmed from the
// 15 December ground clip). Index 1 is court #4 (right of centre with the entrance at the bottom of a top view, so v is negative) (four leafy huts, count from
// the user). Step counts, hut positions and sizes are estimates.
const STEPS = { rise: .15, tread: .5, count: 3, platform: 1.4 };
const ROOF_CLUMPS = 450, FRINGE_CLUMPS = 55, ARCH_CLUMPS = 80;
const LEAF_TONES = [
  { tint: [1, 1, 1], light: 1.05 },
  { tint: [1, 1, 1], light: 1.4 },
  { tint: [1, 1, 1], light: 1.75 },
];
const MESH_CELL = .05;
const HUT = { w: 6.5, d: 4.4, eave: 2.3, ridge: 3.5, planterD: .85, planterH: .6, benchD: .4, benchH: .42, post: .1 };

// Walk height inside court #3. Mirrors the visible steps in buildMiddleCourts.
export function middleCourtHeight(u, v) {
  const c = BLOCK.courts[2];
  if (u < c.u0 || u > c.u1 || v < c.v0 || v > c.v1) return 0;
  const d = Math.abs(v - c.v);
  const top = c.v1 - c.v;
  if (d >= top - STEPS.platform) return STEPS.rise * STEPS.count;
  const k = Math.ceil((d - (top - STEPS.platform - STEPS.count * STEPS.tread)) / STEPS.tread);
  return k > 0 ? STEPS.rise * k : 0;
}

export function middleCourtHuts() {
  const c = BLOCK.courts[1];
  const out = [];
  for (const du of [-7.5, 7.5]) for (const dv of [-3.8, 3.8]) out.push({ u: c.u + du, v: c.v + dv, sideV: -Math.sign(dv) });
  return out;
}

// Palm positions in court #3, along both step platforms.
export function middleCourtPalms() {
  const c = BLOCK.courts[2], out = [];
  for (let u = c.u0 + 2.5; u < c.u1; u += 5) for (const s of [-1, 1])
    out.push({ u, v: c.v + s * (c.v1 - c.v - STEPS.platform / 2) });
  return out;
}

function tiled(cv) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// One diamond of chain-link wire as an alpha cutout, tiled by the panel uvs.
function chainLinkTexture() {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const g = cv.getContext('2d');
  const diamond = (color, w, dx = 0) => {
    g.strokeStyle = color; g.lineWidth = w;
    g.beginPath();
    for (const [x0, y0, x1, y1] of [[0, 0, 32, 32], [32, 0, 0, 32], [-16, 16, 16, 48], [16, -16, 48, 16], [16, 48, 48, 16], [-16, 16, 16, -16]])
      g.moveTo(x0 + dx, y0), g.lineTo(x1 + dx, y1);
    g.stroke();
  };
  diamond('rgba(60,64,64,.75)', 1.7, .5);
  diamond('rgba(176,182,180,.9)', .9);
  return tiled(cv);
}

// Green steel tile, one metre of post: faint mottling and a few rust streaks.
function steelTexture() {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#3f6b4a';
  g.fillRect(0, 0, 64, 64);
  const q = rng(77);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = q() < .5 ? 'rgba(20,45,30,.14)' : 'rgba(110,150,115,.1)';
    g.fillRect(q() * 64, q() * 64, 2 + q() * 6, 1 + q() * 3);
  }
  for (let i = 0; i < 5; i++) {
    const x = q() * 64, len = 14 + q() * 36;
    const grad = g.createLinearGradient(0, 64, 0, 64 - len);
    grad.addColorStop(0, 'rgba(120,70,38,.55)');
    grad.addColorStop(1, 'rgba(120,70,38,0)');
    g.fillStyle = grad;
    g.fillRect(x, 64 - len, 1.5 + q() * 2, len);
  }
  return tiled(cv);
}

export function buildMiddleCourts(tex) {
  const group = new THREE.Group();
  group.name = 'middle-courts';
  const obbs = [];
  const paving = new MeshBuilder(), stairs = new MeshBuilder(), bed = new MeshBuilder();
  const base = new MeshBuilder(), seat = new MeshBuilder(), frame = new MeshBuilder();
  const meshPanel = new MeshBuilder(), soil = new MeshBuilder(), litter = new MeshBuilder(), steelFoot = new MeshBuilder(), leafGeos = [];
  const r = rng(4403);

  const c3 = BLOCK.courts[2];
  box(paving, c3.u0, c3.u1, .05, .064, c3.v0, c3.v1, { faces: 't', su: 2.3 });
  const top = c3.v1 - c3.v;
  for (const s of [-1, 1]) {
    const edge = (d) => c3.v + s * d;
    for (let k = 1; k <= STEPS.count; k++) {
      const d0 = top - STEPS.platform - (STEPS.count - k + 1) * STEPS.tread;
      const d1 = k === STEPS.count ? top : d0 + STEPS.tread + (k === STEPS.count ? STEPS.platform : 0);
      const a = Math.min(edge(d0), edge(d1)), b = Math.max(edge(d0), edge(d1));
      box(stairs, c3.u0, c3.u1, .05, .05 + STEPS.rise * k, a, b, { su: 2 });
    }
  }
  const c4 = BLOCK.courts[1];
  box(paving, c4.u0, c4.u1, .05, .064, c4.v0, c4.v1, { faces: 't', su: 2.3 });

  const { w, d, eave, ridge, planterD, planterH, benchD, benchH, post } = HUT;
  const bar = (u0, u1, y0, y1, v0, v1) => box(frame, u0, u1, y0, y1, v0, v1, { su: 1 });
  // A slanted square bar in the v-y plane, `t` thick and `t` wide along u.
  const rafter = (u, va, ya, vb, yb, t) => {
    const len = Math.hypot(vb - va, yb - ya), nv = -(yb - ya) / len * t / 2, ny = (vb - va) / len * t / 2;
    const P = (uu, sv, sy, k) => new THREE.Vector3(uu, (k ? yb : ya) + sy, (k ? vb : va) + sv);
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const at = (i, k) => { const [su, sn] = ring[i]; return P(u + su * t / 2, sn * nv, sn * ny, k); };
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, n = new THREE.Vector3().addVectors(at(i, 0), at(j, 0)).sub(new THREE.Vector3(u, (ya + yb) / 2 * 0 + ya, va)).normalize();
      frame.quad([at(i, 0), at(j, 0), at(j, 1), at(i, 1)], n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  };
  for (const hut of middleCourtHuts()) {
    const benchStems = [];
    const u0 = hut.u - w / 2, u1 = hut.u + w / 2, v0 = hut.v - d / 2, v1 = hut.v + d / 2;
    // Red planters hold soil and vine stems. A grey concrete seat slab runs along
    // the aisle side of each. The ends stay open and the aisle stays walkable.
    for (const sv of [-1, 1]) {
      const wallV = hut.v + sv * (d / 2 - .04), aisleV = wallV - sv * planterD, benchV = aisleV - sv * benchD;
      const [e, f] = [Math.min(wallV, aisleV), Math.max(wallV, aisleV)], [be, bf] = [Math.min(aisleV, benchV), Math.max(aisleV, benchV)];
      box(base, u0 + .35, u1 - .35, .05, .05 + planterH, e, f);
      box(soil, u0 + .4, u1 - .4, .05 + planterH, .05 + planterH + .035, e + .06, f - .06, { faces: 't' });
      box(seat, u0 + .35, u1 - .35, .05, .05 + benchH, be, bf);
      box(seat, u0 + .33, u1 - .33, .05 + benchH, .05 + benchH + .035, be - .015, bf + .015);
      const cuts = Math.min(e, be), cute = Math.max(f, bf);
      obbs.push(blockObb(u0 + .33, u1 - .33, cuts, cute));
      for (let i = 0; i < 14; i++) benchStems.push({ x: hut.u + (r() * 2 - 1) * (w / 2 - .6), z: wallV - sv * (.15 + r() * (planterD - .3)) });
    }
    // Green steel frame: six posts, eave beams, a ridge and three gable rafters.
    for (const pu of [u0, hut.u, u1]) for (const pv of [v0, v1]) {
      bar(pu - post / 2, pu + post / 2, .05, eave, pv - post / 2, pv + post / 2);
      box(steelFoot, pu - post / 2 - .004, pu + post / 2 + .004, .05, .4, pv - post / 2 - .004, pv + post / 2 + .004, { su: 1 });
      obbs.push(blockObb(pu - post / 2, pu + post / 2, pv - post / 2, pv + post / 2));
    }
    for (const pv of [v0, v1]) bar(u0 - .1, u1 + .1, eave - .05, eave + .05, pv - .05, pv + .05);
    bar(u0 - .1, u1 + .1, ridge - .04, ridge + .04, hut.v - .04, hut.v + .04);
    for (const pu of [u0, hut.u, u1]) for (const pv of [v0, v1]) rafter(pu, pv, eave, hut.v, ridge, .08);
    // Chain-link walls on both long sides.
    const link = (v) => {
      const len = w / MESH_CELL, rows = (eave - .05) / MESH_CELL;
      meshPanel.quad([new THREE.Vector3(u0, .05, v), new THREE.Vector3(u1, .05, v), new THREE.Vector3(u1, eave, v), new THREE.Vector3(u0, eave, v)],
        new THREE.Vector3(0, 0, 1), [[0, 0], [len, 0], [len, rows], [0, rows]]);
    };
    link(v0); link(v1);

    // Vine: leaf clumps over both roof slopes, fringes hanging from the eaves,
    // an arch over each gable opening and a few patches climbing the mesh.
    const Be = d / 2 + .08, Ae = w / 2 + .1, run = ridge - eave;
    const slope = (sv, t) => ({ v: hut.v + sv * Be * (1 - t), y: eave + t * run });
    const nSlope = (sv) => new THREE.Vector3(0, Be, sv * run).normalize();
    const lump = (x, z) => .5 + .5 * Math.sin(x * 2.1 + z * 1.3 + hut.u) * Math.sin(z * 2.9 - x * .7);
    const batches = LEAF_TONES.map(() => []);
    const small = LEAF_TONES.map(() => []);
    const put = (x, y, z, rad = .3, bi = (r() * batches.length) | 0, into = batches) => into[bi].push({ p: new THREE.Vector3(x, y, z), rad: new THREE.Vector3(rad, rad * .85, rad) });
    for (let i = 0; i < ROOF_CLUMPS; i++) {
      const sv = r() < .5 ? -1 : 1, x = (r() * 2 - 1) * Ae, t = r() ** .9, sp = slope(sv, t), n = nSlope(sv);
      const off = -.05 + (.08 + .22 * lump(x, t * 5 + sv)) * (.6 + .4 * r());
      // The underside of the roof is shaded; the sunlit top takes the paler tones.
      put(hut.u + x + n.x * off, sp.y + n.y * off, sp.v + n.z * off, .3, off < .08 ? 0 : 1 + (r() < .6 ? 1 : 0));
    }
    for (const sv of [-1, 1]) for (let i = 0; i < FRINGE_CLUMPS; i++) {
      const x = (r() * 2 - 1) * Ae;
      put(hut.u + x, eave + .1 - r() ** 1.6 * 1.1 * (.5 + lump(x, sv)), hut.v + sv * (Be + r() * .15), .26);
    }
    // The vine edges both gable ends along the rafters, a pointed arch that
    // hangs a little inside the opening.
    for (const e of [-1, 1]) for (const sv of [-1, 1]) for (let i = 0; i < ARCH_CLUMPS; i++) {
      const sp = slope(sv, (i + r()) / ARCH_CLUMPS);
      put(hut.u + e * (Ae - .05 + (r() - .5) * .12), sp.y - .02 - r() ** 2 * .14, hut.v + (sp.v - hut.v) * .97, .15, r() < .6 ? 0 : 1);
    }
    // Vines climb the mesh from the planters, thinning with height.
    for (const sv of [-1, 1]) for (let k = 0; k < 6; k++) {
      const cu = hut.u + (r() * 2 - 1) * (w / 2 - .6), top = 1.1 + r() * 1.2;
      for (let y = .62; y < top; y += .17 + r() * .1)
        put(cu + (r() - .5) * .35 * (1 + y / top), y, hut.v + sv * (d / 2 + .05 + r() * .05), .17, (r() * 3) | 0, small);
    }
    // Loose strands hang below the eave line at irregular lengths.
    for (const sv of [-1, 1]) for (let k = 0; k < 18; k++) {
      const su = hut.u + (r() * 2 - 1) * Ae, len = .3 + r() ** 2 * 1.3;
      for (let y = eave - .1; y > eave - .1 - len; y -= .2)
        put(su + (r() - .5) * .08, y, hut.v + sv * (Be + .02 + r() * .08), .12, (r() * 3) | 0, small);
    }
    // Vine stems rise from the planter soil.
    for (const p of benchStems) put(p.x, .05 + planterH + .1 + r() * .22, p.z, .13, (r() * 3) | 0, small);
    // Dust and leaf litter on the seat slabs.
    for (let i = 0; i < 14; i++) {
      const sv = r() < .5 ? -1 : 1, z = hut.v + sv * (d / 2 - .04 - planterD - .05 - r() * (benchD - .1)), x = u0 + .5 + r() * (w - 1), sz = .03 + r() * .05;
      box(litter, x - sz, x + sz, .05 + benchH + .037, .05 + benchH + .041, z - sz * .6, z + sz * .6, { faces: 't' });
    }
    const crown = { center: new THREE.Vector3(hut.u, 1.9, hut.v), radii: new THREE.Vector3(Ae, 1.5, Be + .2) };
    LEAF_TONES.forEach((tone, i) => leafGeos.push(leafCards(r, batches[i], crown, { cards: 14, size: .3, cells: [3, 3, 3, 0], upBias: .35, facing: .75, innerShade: .2, ...tone })));
    LEAF_TONES.forEach((tone, i) => leafGeos.push(leafCards(r, small[i], crown, { cards: 7, size: .24, cells: [3, 3, 0], upBias: .2, facing: .7, innerShade: .3, ...tone })));
  }

  const add = (b, color, name, paint = true) => group.add(mesh(b.build(), concreteMaterial(tex, color, { paint }), { name }));
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({ map: tex.courtPavers ?? null, roughness: .97 }), { name: 'middle-court-paving', cast: false }));
  add(stairs, '#c9c4b8', 'court3-steps');
  add(base, '#c8281c', 'court4-hut-bases');
  add(seat, '#e6e0d2', 'court4-hut-seats', false);
  group.add(mesh(soil.build(), new THREE.MeshStandardMaterial({ color: '#54442f', roughness: 1 }), { name: 'court4-hut-soil', cast: false }));
  group.add(mesh(litter.build(), new THREE.MeshStandardMaterial({ color: '#6a5d44', roughness: 1 }), { name: 'court4-hut-litter', cast: false }));
  group.add(mesh(frame.build(), new THREE.MeshStandardMaterial({ map: steelTexture(), roughness: .6, metalness: .2 }), { name: 'court4-hut-frames' }));
  group.add(mesh(steelFoot.build(), new THREE.MeshStandardMaterial({ color: '#2b4533', roughness: .8, metalness: .1 }), { name: 'court4-hut-frame-feet', cast: false }));
  group.add(mesh(meshPanel.build(), new THREE.MeshStandardMaterial({ map: chainLinkTexture(), transparent: true, alphaTest: .05, side: THREE.DoubleSide, depthWrite: false, roughness: .5, metalness: .5 }), { name: 'court4-hut-mesh', cast: false, receive: false }));
  const leafMat = new THREE.MeshStandardMaterial({ map: tex.creeper ?? tex.leaves, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true, roughness: .85, envMapIntensity: .5 });
  group.add(mesh(mergeGeometries(leafGeos), leafMat, { name: 'court4-hut-leaves', cast: false }));
  return { group, colliders: { obbs, circles: [] } };
}
