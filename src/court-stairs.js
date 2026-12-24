import * as THREE from 'three';
import { MeshBuilder } from './geometry.js';
import { blockObb } from './site.js';
import { mesh } from './materials.js';
import { rng } from './rng.js';
import { makeCanvas, canvasTexture } from './textures.js';
import { frondMaterial } from './court-weather.js';
import { courtTexScale } from './quality.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Court #3 surface detail from ground footage: stone treads with
// a dark shadow line under each nosing, areca palms in gravel pockets, a slotted
// drain at the foot of the steps, yellow covers and warm grey pavers.
// Palm heights, counts and cover positions are estimates.

const FLOOR = .05;
const PAVER_TILE = 2.4;
const SLAB = 2.4;

const rgb = (r, g, b, k = 1, a = 1) => `rgba(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)},${a})`;

// Zigzag interlocking pavers, 12 by 24 of 20 by 10 cm in running rows, warm beige with a tone each.
function paverTexture(k = 1) {
  const cv = makeCanvas(768 * k, 768 * k), g = cv.getContext('2d');
  g.scale(k, k);
  const q = rng(311);
  g.fillStyle = '#8f877a';
  g.fillRect(0, 0, 768, 768);
  const shape = (x, y) => {
    g.beginPath();
    g.moveTo(x + 2, y + 2); g.lineTo(x + 24, y + 2); g.lineTo(x + 28, y + 6); g.lineTo(x + 36, y + 6); g.lineTo(x + 40, y + 2);
    g.lineTo(x + 62, y + 2); g.lineTo(x + 62, y + 14); g.lineTo(x + 58, y + 17); g.lineTo(x + 62, y + 20); g.lineTo(x + 62, y + 30);
    g.lineTo(x + 40, y + 30); g.lineTo(x + 36, y + 26); g.lineTo(x + 28, y + 26); g.lineTo(x + 24, y + 30); g.lineTo(x + 2, y + 30);
    g.lineTo(x + 2, y + 20); g.lineTo(x + 6, y + 17); g.lineTo(x + 2, y + 14); g.closePath();
  };
  for (let row = 0; row < 24; row++) for (let col = -1; col < 12; col++) {
    const k = .95 + q() * .1, warm = q(), dark = q() < .06;
    const x = col * 64 + (row % 2) * 32, y = row * 32;
    g.fillStyle = rgb(226 + warm * 6, 216 + warm * 3, 198, dark ? .88 : k);
    shape(x, y);
    g.fill();
    g.strokeStyle = 'rgba(255,248,230,.14)';
    g.lineWidth = 1.5;
    g.stroke();
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = q() < .5 ? 'rgba(255,250,240,.06)' : 'rgba(30,25,20,.06)';
    g.fillRect(q() * 768, q() * 768, 1 + q() * 2, 1 + q() * 2);
  }
  return canvasTexture(cv, { aniso: 8 });
}

// Stone slab. Front edge at v = 0, riser side at v = 1. Joints every 1.2 m.
function treadTexture({ nosing, k = 1 }) {
  const cv = makeCanvas(1024 * k, 256 * k), g = cv.getContext('2d');
  g.scale(k, k);
  const q = rng(nosing ? 321 : 322);
  for (let s = 0; s < 2; s++) {
    const k = .94 + q() * .1;
    g.fillStyle = rgb(214, 198, 172, k);
    g.fillRect(s * 512, 0, 512, 256);
  }
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = q() < .5 ? 'rgba(255,252,244,.16)' : 'rgba(70,62,54,.2)';
    g.fillRect(q() * 1024, q() * 256, 1 + q() * 2, 1 + q() * 1.5);
  }
  for (let i = 0; i < 9; i++) {
    const x = q() * 1024, y = q() * 256, r = 30 + q() * 80;
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(70,64,56,.2)');
    grad.addColorStop(1, 'rgba(70,64,56,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const back = g.createLinearGradient(0, 256, 0, 190);
  back.addColorStop(0, 'rgba(50,46,40,.5)');
  back.addColorStop(1, 'rgba(50,46,40,0)');
  g.fillStyle = back;
  g.fillRect(0, 190, 1024, 66);
  g.fillStyle = 'rgba(60,54,46,.75)';
  for (const x of [0, 512]) g.fillRect(x - 2, 0, 4, 256);
  if (nosing) {
    g.fillStyle = 'rgba(250,247,238,.28)';
    g.fillRect(0, 0, 1024, 7);
    g.fillStyle = 'rgba(48,44,38,.85)';
    g.fillRect(0, 0, 1024, 3);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = 'rgba(38,34,30,.6)';
      g.fillRect(q() * 1024, 0, 6 + q() * 22, 3 + q() * 5);
    }
  }
  return canvasTexture(cv, { aniso: 8 });
}

// Riser: stone face darkened under the nosing, with grime at the foot and rain streaks.
function riserTexture(k = 1) {
  const cv = makeCanvas(1024 * k, 96 * k), g = cv.getContext('2d');
  g.scale(k, k);
  const q = rng(331);
  g.fillStyle = rgb(188, 174, 152);
  g.fillRect(0, 0, 1024, 96);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = q() < .5 ? 'rgba(255,252,244,.1)' : 'rgba(60,54,46,.2)';
    g.fillRect(q() * 1024, q() * 96, 1 + q() * 2, 1 + q());
  }
  const shade = g.createLinearGradient(0, 0, 0, 96);
  shade.addColorStop(0, 'rgba(24,22,20,.78)');
  shade.addColorStop(.34, 'rgba(24,22,20,.22)');
  shade.addColorStop(1, 'rgba(24,22,20,.1)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 1024, 96);
  for (let i = 0; i < 46; i++) {
    const x = q() * 1024, len = 20 + q() * 70;
    const grad = g.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, 'rgba(30,28,24,.4)');
    grad.addColorStop(1, 'rgba(30,28,24,0)');
    g.fillStyle = grad;
    g.fillRect(x, 0, 1 + q() * 3, len);
  }
  g.fillStyle = 'rgba(56,50,42,.7)';
  for (const x of [0, 512]) g.fillRect(x - 2, 0, 4, 96);
  return canvasTexture(cv, { aniso: 8 });
}

// Soft dark band, opaque at v = 0 fading to clear at v = 1, for contact stains.
function stainTexture() {
  const cv = makeCanvas(8, 64), g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(28,24,20,.62)');
  grad.addColorStop(.4, 'rgba(28,24,20,.26)');
  grad.addColorStop(1, 'rgba(28,24,20,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 8, 64);
  return canvasTexture(cv, { repeat: false, aniso: 8 });
}

// Dark grey chippings with a ragged edge, cut out by alpha.
function gravelTexture() {
  const cv = makeCanvas(128, 128), g = cv.getContext('2d');
  const q = rng(341);
  for (let i = 0; i < 900; i++) {
    const a = q() * Math.PI * 2, d = Math.sqrt(q()) * 60 * (.85 + .2 * Math.sin(a * 5 + 1));
    const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * .8;
    const k = 55 + q() * 70;
    g.fillStyle = `rgb(${k},${k - 2},${k - 8})`;
    g.fillRect(x, y, 2 + q() * 3, 2 + q() * 2.4);
  }
  return canvasTexture(cv, { repeat: false, aniso: 8 });
}

// Slotted steel drain cover, bars across the channel.
function grateTexture() {
  const cv = makeCanvas(64, 64), g = cv.getContext('2d');
  g.fillStyle = '#121211';
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = '#4a4a46';
    g.fillRect(i * 8 + 1, 3, 4, 58);
  }
  g.fillStyle = '#5b5a55';
  g.fillRect(0, 0, 64, 3);
  g.fillRect(0, 61, 64, 3);
  return canvasTexture(cv, { aniso: 8 });
}

function coverTexture() {
  const cv = makeCanvas(128, 80), g = cv.getContext('2d');
  g.fillStyle = '#ffd512';
  g.fillRect(0, 0, 128, 80);
  const q = rng(351);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = q() < .5 ? 'rgba(255,250,170,.18)' : 'rgba(120,90,0,.1)';
    g.fillRect(q() * 128, q() * 80, 2 + q() * 5, 1 + q() * 3);
  }
  g.strokeStyle = '#3a3118';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 124, 76);
  return canvasTexture(cv, { repeat: false, aniso: 8 });
}

const noise2 = (u, v, s) => Math.sin(u * 1.7 / s + Math.sin(v * 1.3 / s)) * Math.sin(v * 2.1 / s - Math.sin(u * .9 / s));

// Paving as a grid of quads with vertex colours for blotches and dirt at the steps.
function pavingGeometry(c, steps, toes) {
  const cell = .6, nu = Math.ceil((c.u1 - c.u0) / cell), nv = Math.ceil((c.v1 - c.v0) / cell);
  const pos = [], uv = [], col = [], idx = [];
  const y = FLOOR + .014;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = c.u0 + (c.u1 - c.u0) * i / nu, v = c.v0 + (c.v1 - c.v0) * j / nv;
    let k = .97 + .05 * noise2(u, v, 3.4) + .03 * noise2(u + 9, v - 4, 1.1);
    for (const t of toes) k *= 1 - .12 * Math.max(0, 1 - Math.abs(v - t) / .9);
    pos.push(u, y, v);
    uv.push((u - c.u0) / PAVER_TILE, (v - c.v0) / PAVER_TILE);
    col.push(k, k * .99, k * .97);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + nu + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A flat quad facing up, with its own uvs. Corners run u0v0, u1v0, u1v1, u0v1.
function flat(b, u0, u1, v0, v1, y, uvs) {
  const n = new THREE.Vector3(0, 1, 0);
  b.quad([new THREE.Vector3(u0, y, v0), new THREE.Vector3(u1, y, v0), new THREE.Vector3(u1, y, v1), new THREE.Vector3(u0, y, v1)], n, uvs);
}

function upright(b, u0, u1, y0, y1, v, nz, uvs) {
  b.quad([new THREE.Vector3(u0, y0, v), new THREE.Vector3(u1, y0, v), new THREE.Vector3(u1, y1, v), new THREE.Vector3(u0, y1, v)], new THREE.Vector3(0, 0, nz), uvs);
}

// Areca palm clump template of tallest stem H metres. Origin at the foot, y up.
// Frond length grows slowly with H, as young plants carry shorter fronds.
function arecaTemplate(r, stems, H) {
  const stemGeos = [], frondGeos = [];
  for (let s = 0; s < stems; s++) {
    const baseA = r() * Math.PI * 2, off = .03 + r() * .12;
    const h = H * (.62 + r() * .3), fs = Math.min(2.1, .75 + .45 * H);
    const lean = .06 + r() * .16, la = baseA + (r() - .5) * 1.2;
    const bx = Math.cos(baseA) * off, bz = Math.sin(baseA) * off;
    const rings = 3, radial = 4, pos = [], nor = [], uv = [], col = [], idx = [];
    const at = (t) => new THREE.Vector3(bx + Math.cos(la) * lean * h * t * t, h * t, bz + Math.sin(la) * lean * h * t * t);
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, c = at(t), rad = (.011 + .004 * Math.min(H, 3)) * (1.25 - .35 * t) * (1 + .1 * (i % 2));
      for (let j = 0; j <= radial; j++) {
        const a = j / radial * Math.PI * 2;
        pos.push(c.x + Math.cos(a) * rad, c.y, c.z + Math.sin(a) * rad);
        nor.push(Math.cos(a), 0, Math.sin(a));
        uv.push(j / radial, t);
        const shade = .62 + .22 * t + (i % 2) * .08;
        col.push(.5 * shade + .1 * t, .56 * shade + .1 * t, .3 * shade);
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    sg.setIndex(idx);
    stemGeos.push(sg.toNonIndexed());

    const top = at(1), count = 6 + Math.floor(r() * 3);
    for (let f = 0; f < count; f++) {
      const az = f * 2.39996 + r() * .5 + s;
      const old = f / count;
      const elev = 1.15 - old * 1.2 + (r() - .5) * .25;
      const L = fs * (.85 + r() * .3) * (.75 + .35 * (1 - old));
      const droop = .14 + old * .42 + r() * .12;
      const dir = new THREE.Vector3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev));
      const side = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az));
      const segs = 4, fp = [], fu = [], fi = [], width = (.17 + .09 * fs) * (.9 + r() * .25);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, p = top.clone().addScaledVector(dir, L * t * (1 - .2 * t * t));
        p.y -= droop * L * t * t;
        const w = width * Math.min(1, .3 + t * 2.2) * (1 - t * .3), fold = w * (.35 + .3 * t);
        const l = p.clone().addScaledVector(side, -w); l.y -= fold;
        const rr = p.clone().addScaledVector(side, w); rr.y -= fold;
        fp.push(l.x, l.y, l.z, p.x, p.y, p.z, rr.x, rr.y, rr.z);
        fu.push(0, t, .5, t, 1, t);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 3, b = a + 3;
        fi.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
      }
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
      fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
      fg.setIndex(fi);
      fg.computeVertexNormals();
      const ng = fg.toNonIndexed();
      const tint = [1.7 + r() * .3 - old * .1, 1.55 + r() * .3 - old * .1, 1.05 + r() * .2];
      const cc = new Float32Array(ng.attributes.position.count * 3);
      for (let i = 0; i < cc.length; i += 3) cc.set(tint, i);
      ng.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      frondGeos.push(ng);
    }
  }
  return { stems: mergeGeometries(stemGeos), fronds: mergeGeometries(frondGeos) };
}

// Clump spots in block coordinates. h is the tallest stem in metres, y the ground height.
export function court3Clumps(c, S) {
  const q = rng(4411), out = [], top = c.v1 - c.v;
  const treadD = (k) => top - S.platform - (S.count - k + 1) * S.tread;
  for (const s of [-1, 1]) {
    for (let u = c.u0 + .9; u < c.u1 - .5; u += 1 + q() * .55) {
      out.push({ u, v: c.v + s * (top - .5 - q() * .25), y: FLOOR + S.rise * S.count, h: 2.2 + q() * 2.4, tall: true });
    }
    for (let u = c.u0 + 1.7; u < c.u1 - .5; u += 2 + q() * .9) {
      out.push({ u, v: c.v + s * (top - S.platform + .2 + q() * .45), y: FLOOR + S.rise * S.count, h: 1.2 + q() * 2, tall: true });
    }
    for (const k of [S.count - 1, S.count - 2]) {
      for (let u = c.u0 + 2 + q() * 2; u < c.u1 - 1; u += 4.4 + q() * 3) {
        out.push({ u, v: c.v + s * (treadD(k) + S.tread * .5), y: FLOOR + S.rise * k, h: .55 + q() * .75, tall: false });
      }
    }
  }
  return out;
}

export function buildCourt3Detail(c, S, tex, quality) {
  if (typeof document === 'undefined') return { meshes: [], obbs: [] };
  const q = rng(4421), k = courtTexScale(quality);
  const top = c.v1 - c.v, hTop = FLOOR + S.rise * S.count;
  const treadD = (k) => top - S.platform - (S.count - k + 1) * S.tread;
  const toes = [c.v - (top - S.platform - S.count * S.tread) - .3, c.v + (top - S.platform - S.count * S.tread) + .3];
  const meshes = [];

  const std = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: .9, color: '#f6ecdc', ...extra });
  const paving = mesh(pavingGeometry(c, S, toes), new THREE.MeshStandardMaterial({ map: paverTexture(k), color: '#fff1e0', vertexColors: true, roughness: .96 }), { name: 'court3-paving', cast: false });
  meshes.push(paving);

  const tread = new MeshBuilder(), platform = new MeshBuilder(), riser = new MeshBuilder(), stain = new MeshBuilder();
  const pocket = new MeshBuilder(), grate = new MeshBuilder(), cover = new MeshBuilder(), leaf = new MeshBuilder(), leaf2 = new MeshBuilder();
  const uSpan = (c.u1 - c.u0) / SLAB;
  for (const s of [-1, 1]) {
    const V = (d) => c.v + s * d;
    for (let k = 1; k <= S.count; k++) {
      const d0 = treadD(k), y = FLOOR + S.rise * k, d1 = d0 + S.tread;
      const va = Math.min(V(d0), V(d1)), vb = Math.max(V(d0), V(d1));
      // v = 0 on the front edge, so mirror the uv on the far side of the court.
      const f0 = s > 0 ? 0 : 1, f1 = 1 - f0;
      flat(tread, c.u0, c.u1, va, vb, y + .002, [[0, s > 0 ? 0 : 1], [uSpan, s > 0 ? 0 : 1], [uSpan, s > 0 ? 1 : 0], [0, s > 0 ? 1 : 0]]);
      // Riser below this tread, facing the court centre.
      const y0 = y - S.rise;
      const rv = V(d0) - s * .002;
      upright(riser, c.u0, c.u1, y0 + .002, y, rv, -s, [[0, 1], [uSpan, 1], [uSpan, 0], [0, 0]]);
      void f0; void f1;
    }
    // Platform behind the top tread.
    const pa = V(treadD(S.count) + S.tread), pb = V(top);
    flat(platform, c.u0, c.u1, Math.min(pa, pb), Math.max(pa, pb), hTop + .002, [[0, 0], [uSpan, 0], [uSpan, S.platform / 1.2], [0, S.platform / 1.2]]);
    // Damp stain at the wall foot, and at the toe of the lowest riser.
    const wa = V(top - .32), wb = V(top);
    flat(stain, c.u0, c.u1, Math.min(wa, wb), Math.max(wa, wb), hTop + .004, [[0, s > 0 ? 1 : 0], [1, s > 0 ? 1 : 0], [1, s > 0 ? 0 : 1], [0, s > 0 ? 0 : 1]]);
    const ta = V(treadD(1) - .3), tb = V(treadD(1));
    flat(stain, c.u0, c.u1, Math.min(ta, tb), Math.max(ta, tb), FLOOR + .016, [[0, s > 0 ? 0 : 1], [1, s > 0 ? 0 : 1], [1, s > 0 ? 1 : 0], [0, s > 0 ? 1 : 0]]);
    // Slotted drain at the foot of the steps.
    const ga = V(treadD(1) - .62), gb = V(treadD(1) - .34);
    flat(grate, c.u0, c.u1, Math.min(ga, gb), Math.max(ga, gb), FLOOR + .02, [[0, 0], [(c.u1 - c.u0) / .8, 0], [(c.u1 - c.u0) / .8, 1], [0, 1]]);
  }
  // Yellow covers near the foot of the steps (positions estimated from ground footage).
  for (const [u, v, w, h] of [[c.u - 6, 2.1, .8, .55], [c.u + 4.5, 1.9, .8, .55], [c.u - 2.5, -2.3, .8, .55]]) {
    flat(cover, u - w / 2, u + w / 2, v - h / 2, v + h / 2, FLOOR + .02, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }

  const clumps = court3Clumps(c, S), obbs = [];
  const heights = [.7, 1.1, 1.6, 2.1, 2.6, 3.1, 3.6, 4.1];
  const templates = heights.flatMap((H, i) => [0, 1].map((j) => arecaTemplate(rng(500 + i * 2 + j), 2 + ((i + j) % 2), H)));
  const stemParts = [], frondParts = [];
  const m = new THREE.Matrix4(), rot = new THREE.Matrix4(), sc = new THREE.Matrix4();
  for (const p of clumps) {
    const bucket = Math.max(0, Math.min(heights.length - 1, Math.round((p.h - .7) / .5)));
    const t = templates[bucket * 2 + ((q() * 2) | 0)];
    m.makeTranslation(p.u, p.y, p.v);
    rot.makeRotationY(q() * Math.PI * 2);
    sc.makeScale(1, 1, 1);
    m.multiply(rot).multiply(sc);
    stemParts.push(t.stems.clone().applyMatrix4(m));
    frondParts.push(t.fronds.clone().applyMatrix4(m));
    const pw = .26 + p.h * .1, ph = pw * .72;
    flat(pocket, p.u - pw, p.u + pw, p.v - ph, p.v + ph, p.y + .004, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (p.tall && p.h > 2.6) obbs.push(blockObb(p.u - .28, p.u + .28, p.v - .28, p.v + .28));
    // A few fallen fronds' worth of litter round the foot.
    for (let i = 0; i < 2; i++) {
      const a = q() * Math.PI * 2, d = .3 + q() * .5, lu = p.u + Math.cos(a) * d, lv = p.v + Math.sin(a) * d * .7;
      scatterLeaf(q() < .6 ? leaf : leaf2, q, lu, lv, p.y + .006);
    }
  }
  // Leaves drift further out over the paving and treads.
  for (let i = 0; i < 90; i++) {
    const u = c.u0 + q() * (c.u1 - c.u0), v = c.v + (q() * 2 - 1) * (top - S.platform - S.count * S.tread + .8);
    scatterLeaf(q() < .6 ? leaf : leaf2, q, u, v, FLOOR + .017);
  }

  const lit = (b, map, name, extra) => { const g = b.build(); meshes.push(mesh(g, std(map, extra), { name, cast: false })); };
  lit(tread, treadTexture({ nosing: true, k }), 'court3-treads', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  lit(platform, treadTexture({ nosing: false, k }), 'court3-platform', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  lit(riser, riserTexture(k), 'court3-risers', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  lit(stain, stainTexture(), 'court3-stains', { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  lit(pocket, gravelTexture(), 'court3-gravel', { alphaTest: .35, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  lit(grate, grateTexture(), 'court3-drain', { roughness: .7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  lit(cover, coverTexture(), 'court3-covers', { roughness: .6, emissive: '#6a5000', emissiveIntensity: .5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  meshes.push(mesh(leaf.build(), new THREE.MeshStandardMaterial({ color: '#8d8a3e', roughness: 1, side: THREE.DoubleSide }), { name: 'court3-leaves', cast: false }));
  meshes.push(mesh(leaf2.build(), new THREE.MeshStandardMaterial({ color: '#6e5832', roughness: 1, side: THREE.DoubleSide }), { name: 'court3-dry-leaves', cast: false }));
  meshes.push(mesh(mergeGeometries(stemParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), { name: 'court3-palm-stems', cast: false }));
  meshes.push(mesh(mergeGeometries(frondParts), frondMaterial(tex.frond), { name: 'court3-palm-fronds', cast: false }));
  return { meshes, obbs };
}

function scatterLeaf(b, q, u, v, y) {
  const a = q() * Math.PI, l = .05 + q() * .05, w = l * .38, cu = Math.cos(a), cv = Math.sin(a);
  const n = new THREE.Vector3(0, 1, 0), P = (du, dv) => new THREE.Vector3(u + du * cu - dv * cv, y, v + du * cv + dv * cu);
  b.quad([P(-l, 0), P(0, -w), P(l, 0), P(0, w)], n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
}
