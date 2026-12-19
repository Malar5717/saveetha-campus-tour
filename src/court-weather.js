import * as THREE from 'three';
import { MeshBuilder } from './geometry.js';
import { rng, makeCanvas, canvasTexture } from './textures.js';
import { drawGlyphs } from './court-glyphs.js';
import { courtTexScale } from './quality.js';

// Shared weathering and planting helpers for the grey garden (#2) and the rear plaza (#5).
// Every texture is drawn once on a canvas, so tests without a DOM get null maps.
const hasDom = () => typeof document !== 'undefined';
const shade = (c, k) => `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;

// Wrap blotches around the tile edge so the texture repeats without a seam.
function wrapped(S, x, y, rad, draw) {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
    if (x + dx + rad < 0 || x + dx - rad > S || y + dy + rad < 0 || y + dy - rad > S) continue;
    draw(x + dx, y + dy);
  }
}

// Running-bond pavers with a tone per paver, grit, dirty joints and large damp or dusty patches.
export function paverTexture({ seed = 7, base = [200, 188, 178], cols = 8, rows = 16, tone = .08, warm = 10, dirt = .22, joint = '#6f675f', jointDirt = .35 } = {}) {
  if (!hasDom()) return null;
  const S = 512, c = makeCanvas(S, S), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = joint; g.fillRect(0, 0, S, S);
  const cw = S / cols, ch = S / rows;
  for (let row = 0; row < rows; row++) for (let col = -1; col < cols; col++) {
    const k = 1 + (r() - .5) * 2 * tone, w = (r() - .5) * warm;
    const x = col * cw + (row % 2) * cw / 2 + 1.2, y = row * ch + 1.2;
    g.fillStyle = shade([base[0] + w, base[1] + w * .4, base[2] - w * .5], k);
    g.fillRect(x, y, cw - 2.4, ch - 2.4);
    // Grit and one faint worn edge per paver.
    for (let i = 0; i < 14; i++) {
      g.fillStyle = r() < .5 ? 'rgba(60,50,44,.16)' : 'rgba(255,248,236,.14)';
      g.fillRect(x + r() * (cw - 4), y + r() * (ch - 4), 1 + r() * 1.5, 1 + r());
    }
    if (r() < .3) { g.fillStyle = 'rgba(40,34,30,.1)'; g.fillRect(x, y + ch - 5, cw - 2.4, 2.4); }
  }
  // Dirt packed into the joints, then big soft patches of damp, dust and old stains.
  g.strokeStyle = `rgba(52,44,38,${jointDirt + dirt})`; g.lineWidth = 1;
  for (let row = 0; row <= rows; row++) { g.beginPath(); g.moveTo(0, row * ch); g.lineTo(S, row * ch); g.stroke(); }
  for (let i = 0; i < 46; i++) {
    const x = r() * S, y = r() * S, rad = 24 + r() * 70, dark = r() < .65;
    wrapped(S, x, y, rad, (px, py) => {
      const grad = g.createRadialGradient(px, py, 0, px, py, rad);
      grad.addColorStop(0, dark ? `rgba(58,48,40,${dirt * (.4 + r() * .5)})` : `rgba(255,250,240,${dirt * .5})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad; g.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    });
  }
  const t = canvasTexture(c, { aniso: 8 });
  return t;
}

// Gradient that darkens one edge of a quad. Lay it flat beside a wall or planter, dark side at v=1.
export function contactTexture() {
  if (!hasDom()) return null;
  const c = makeCanvas(8, 128), g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, 'rgba(24,20,16,.62)');
  grad.addColorStop(.3, 'rgba(30,24,20,.28)');
  grad.addColorStop(1, 'rgba(30,24,20,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 8, 128);
  const t = canvasTexture(c, { repeat: false });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// Rain run-off: thin dark streaks, darkest at the bottom edge of a quad and fading upward.
export function streakTexture(seed = 5, tint = [58, 50, 42]) {
  if (!hasDom()) return null;
  const W = 256, H = 128, c = makeCanvas(W, H), g = c.getContext('2d'), r = rng(seed);
  for (let i = 0; i < 70; i++) {
    const x = r() * W, w = .8 + r() * 3.2, len = H * (.25 + r() * .75), a = .16 + r() * .4;
    const grad = g.createLinearGradient(0, H, 0, H - len);
    grad.addColorStop(0, `rgba(${tint},${a})`);
    grad.addColorStop(1, `rgba(${tint},0)`);
    g.fillStyle = grad;
    for (const dx of [-W, 0, W]) g.fillRect(x + dx, H - len, w, len);
  }
  // A faint continuous band where water drips off the slab.
  const lip = g.createLinearGradient(0, H, 0, H - 14);
  lip.addColorStop(0, `rgba(${tint},.45)`); lip.addColorStop(1, `rgba(${tint},0)`);
  g.fillStyle = lip; g.fillRect(0, H - 14, W, 14);
  const t = canvasTexture(c, { aniso: 4 });
  return t;
}

// Red-painted planter wall: gloss paint, splashed dirt near the ground, drips and a few chips.
export function redPaintTexture(seed = 3, base = [196, 26, 44]) {
  if (!hasDom()) return null;
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = shade(base, 1); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(${r() < .5 ? '120,8,20' : '230,70,80'},${.04 + r() * .06})`;
    g.fillRect(r() * S, r() * S, 12 + r() * 60, 8 + r() * 30);
  }
  // Rain drips run down from the top, and mud splashes up from the bottom.
  for (let i = 0; i < 40; i++) {
    const x = r() * S, len = 20 + r() * 110;
    const grad = g.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, 'rgba(70,50,40,.22)'); grad.addColorStop(1, 'rgba(70,50,40,0)');
    g.fillStyle = grad; g.fillRect(x, 0, 1 + r() * 2, len);
  }
  const mud = g.createLinearGradient(0, S, 0, S * .55);
  mud.addColorStop(0, 'rgba(92,70,56,.62)'); mud.addColorStop(.35, 'rgba(92,70,56,.22)'); mud.addColorStop(1, 'rgba(92,70,56,0)');
  g.fillStyle = mud; g.fillRect(0, S * .55, S, S * .45);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(80,60,46,${.15 + r() * .3})`;
    g.fillRect(r() * S, S - r() * r() * S * .35, 1 + r() * 2, 1 + r() * 2);
  }
  for (let i = 0; i < 14; i++) {
    g.fillStyle = 'rgba(214,190,176,.5)';
    g.fillRect(r() * S, r() < .5 ? r() * 8 : S - 4 - r() * 14, 2 + r() * 5, 1 + r() * 2);
  }
  return canvasTexture(c, { aniso: 4 });
}

// Sandstone for the tapered planter with the Egyptian hieroglyphs, drawn as vector glyphs
// (see court-glyphs.js). Returns the colour map and a matching bump map. Low quality
// halves the size and skips the bump map.
export function carvedStoneTextures(seed = 9, q) {
  if (!hasDom()) return { map: null, bump: null };
  const k = courtTexScale(q), W = 1536, H = 1152, r = rng(seed);
  const map = makeCanvas(W * k, H * k), bump = k === 1 ? makeCanvas(W, H) : null, g = map.getContext('2d'), b = bump?.getContext('2d');
  g.scale(k, k);
  const sand = g.createLinearGradient(0, 0, 0, H);
  sand.addColorStop(0, '#c6a56f'); sand.addColorStop(1, '#a98456');
  g.fillStyle = sand; g.fillRect(0, 0, W, H);
  if (b) { b.fillStyle = '#b4b4b4'; b.fillRect(0, 0, W, H); }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = r() < .5 ? 'rgba(110,78,46,.09)' : 'rgba(255,236,196,.08)';
    g.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 3);
  }
  // Large soft blotches of weathering, then rain streaks running down from the rim.
  for (let i = 0; i < 40; i++) {
    const x = r() * W, y = r() * H, rad = 50 + r() * 150, grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(96,66,38,${.06 + r() * .1})`); grad.addColorStop(1, 'rgba(96,66,38,0)');
    g.fillStyle = grad; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 90; i++) {
    const x = r() * W, len = 80 + r() * 380, grad = g.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, 'rgba(70,48,30,.2)'); grad.addColorStop(1, 'rgba(70,48,30,0)');
    g.save(); g.translate(0, r() * H * .8); g.fillStyle = grad; g.fillRect(x, 0, 1 + r() * 3, len); g.restore();
  }
  // Panel seam across the face.
  g.fillStyle = 'rgba(70,48,30,.5)'; g.fillRect(0, H * .32, W, 3);
  g.fillStyle = 'rgba(255,236,196,.25)'; g.fillRect(0, H * .32 + 3, W, 2);
  drawGlyphs(g, W, H, '#241a12', rng(seed + 1));
  if (b) drawGlyphs(b, W, H, '#3c3c3c', rng(seed + 1), { stains: false });
  // Worn ink: scatter pale specks over the carving.
  for (let i = 0; i < 6000; i++) { g.fillStyle = 'rgba(190,150,100,.35)'; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  return {
    map: canvasTexture(map, { repeat: false, aniso: 8 }),
    bump: bump && canvasTexture(bump, { srgb: false, repeat: false, aniso: 8 }),
  };
}

// Mulch and soil with pebbles, so bed tops are not a flat colour.
export function soilTexture(seed = 13) {
  if (!hasDom()) return null;
  const S = 128, c = makeCanvas(S, S), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = '#4a3d30'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) {
    const v = 50 + r() * 70;
    g.fillStyle = `rgba(${v + 20},${v + 6},${v - 12},${.3 + r() * .4})`;
    wrapped(S, r() * S, r() * S, 4, (x, y) => g.fillRect(x, y, 1 + r() * 3, 1 + r() * 2));
  }
  return canvasTexture(c, { aniso: 4 });
}

// Flat dark quad on the ground. The dark side of the gradient lies on `dark` ('u0', 'u1', 'v0' or 'v1'),
// the edge that touches the wall or planter.
export function contactQuad(b, { u0, u1, v0, v1, dark, y = .07 }) {
  const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => new THREE.Vector3(u, y, v));
  const onEdge = { u0: [0, 3], u1: [1, 2], v0: [0, 1], v1: [2, 3] }[dark];
  b.quad(corners, new THREE.Vector3(0, 1, 0), corners.map((_, i) => [i % 2, onEdge.includes(i) ? 1 : 0]));
}

// Ring of ground-contact strips of width w around a rect, dark side against the rect.
export function contactRing(b, { u0, u1, v0, v1 }, w, y) {
  contactQuad(b, { u0: u0 - w, u1: u0, v0, v1, dark: 'u1', y });
  contactQuad(b, { u0: u1, u1: u1 + w, v0, v1, dark: 'u0', y });
  contactQuad(b, { u0: u0 - w, u1: u1 + w, v0: v0 - w, v1: v0, dark: 'v1', y });
  contactQuad(b, { u0: u0 - w, u1: u1 + w, v0: v1, v1: v1 + w, dark: 'v0', y });
}

// Rain-streak quad on a gallery edge, standing d metres from the edge line on the court side.
export function streakBand(b, e, t0, t1, y0, y1, d) {
  const at = e.at - e.sign * d;
  const P = (t, y) => (e.axis === 'u' ? new THREE.Vector3(at, y, t) : new THREE.Vector3(t, y, at));
  const n = e.axis === 'u' ? new THREE.Vector3(-e.sign, 0, 0) : new THREE.Vector3(0, 0, -e.sign);
  const rep = (t1 - t0) / 3, o = (t0 * 7.3) % 1;
  b.quad([P(t0, y0), P(t1, y0), P(t1, y1), P(t0, y1)], n, [[o, 0], [o + rep, 0], [o + rep, 1], [o, 1]]);
}

// Soft dark pool under a column or post foot. Size s in metres.
export function blobQuad(b, x, z, s, y = .068) {
  const p = (dx, dz) => new THREE.Vector3(x + dx * s / 2, y, z + dz * s / 2);
  b.quad([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], new THREE.Vector3(0, 1, 0), [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

// Decal material that sits over a surface without writing depth. Unlit by default; lit decals
// take the court lighting and sit closer to the surface.
export function decalMaterial(map, { opacity = 1, color = '#ffffff', alphaMap = null, lit = false } = {}) {
  const shared = { map, alphaMap, color, transparent: true, opacity, depthWrite: false, polygonOffset: true };
  return lit
    ? new THREE.MeshStandardMaterial({ ...shared, roughness: .9, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    : new THREE.MeshBasicMaterial({ ...shared, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
}

// One alpha-cut frond material and one stem material for every court plant mesh.
const frondMaterials = new Map();
export function frondMaterial(map) {
  if (!frondMaterials.has(map)) {
    frondMaterials.set(map, new THREE.MeshStandardMaterial({ map, alphaTest: .31, side: THREE.DoubleSide, vertexColors: true, roughness: .75, envMapIntensity: .5 }));
  }
  return frondMaterials.get(map);
}
let stemMat = null;
export const stemMaterial = () => (stemMat ??= new THREE.MeshStandardMaterial({ color: '#6c8548', side: THREE.DoubleSide, roughness: .85 }));

// Ribbon geometry with vertex colours, for fronds.
export class FrondBuilder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }

  // A folded, arching blade from `base`. az is the compass angle, lift the launch angle in
  // radians above horizontal, len the blade length and bend how far the tip sags.
  frond(base, az, lift, len, width, bend, tint, segs = 5) {
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(lift), Math.sin(lift), Math.sin(az) * Math.cos(lift));
    const side = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az));
    const at = this.pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = base.clone().addScaledVector(dir, len * t);
      p.y -= bend * len * t * t;
      const w = width * Math.min(1, .3 + t * 2.4) * (1 - t * .3), fold = w * .35;
      const l = p.clone().addScaledVector(side, -w), m = p, rr = p.clone().addScaledVector(side, w);
      l.y -= fold; rr.y -= fold;
      for (const [q, u] of [[l, 0], [m, .5], [rr, 1]]) {
        this.pos.push(q.x, q.y, q.z);
        this.nor.push(0, 1, 0);
        this.uv.push(u, t);
        this.col.push(tint[0], tint[1], tint[2]);
      }
    }
    for (let i = 0; i < segs; i++) {
      const a = at + i * 3, b = a + 3;
      this.idx.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
    }
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    // Soften toward up so a clump shades as one plant instead of a pile of cards.
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) {
      const y = Math.abs(n.getY(i));
      n.setXYZ(i, n.getX(i) * .55, Math.max(y, .55), n.getZ(i) * .55);
    }
    g.computeBoundingSphere();
    return g;
  }
}

// An areca-style clump: several thin stems, each topped by a fan of arching fronds.
export function arecaClump(fb, stems, x, y, z, height, r, { spread = .5, tone = 1.25 } = {}) {
  const base = new THREE.Vector3(x, y, z);
  const n = 3 + ((r() * 3) | 0);
  for (let s = 0; s < n; s++) {
    const a = r() * Math.PI * 2, d = r() * spread * .45;
    const h = height * (.62 + r() * .38);
    const top = new THREE.Vector3(x + Math.cos(a) * d * 1.4, y + h, z + Math.sin(a) * d * 1.4);
    stems.push({ from: base.clone().add(new THREE.Vector3(Math.cos(a) * d * .3, 0, Math.sin(a) * d * .3)), to: top });
    const count = 10 + ((r() * 4) | 0);
    for (let f = 0; f < count; f++) {
      const az = f * 2.39996 + r() * .3;
      const lift = .55 + r() * .75 - (f / count) * .35;
      const len = (.6 + r() * .35) * Math.min(2.4, 1.2 + h * .5);
      const k = tone * (.72 + r() * .38);
      fb.frond(top, az, lift, len, len * .2, .42 + r() * .3, [k * .86, k * 1.04, k * .6]);
    }
  }
}

// Low broad-leaf plants (canna, colocasia style) from single large blades.
export function broadleafClump(fb, x, y, z, height, r, { tone = 1.2 } = {}) {
  const base = new THREE.Vector3(x, y, z);
  const count = 8 + ((r() * 5) | 0);
  for (let f = 0; f < count; f++) {
    const az = f * 2.39996 + r() * .5;
    const k = tone * (.7 + r() * .4);
    fb.frond(base, az, .75 + r() * .5, height * (.65 + r() * .5), height * .22, .5 + r() * .4, [k * .85, k * 1.05, k * .58], 4);
  }
}

// Thin stems in one mesh. Uses a shared prism so the clump stays cheap.
export function stemGeometry(stems, radius = .02) {
  const b = new MeshBuilder();
  const dirs = [[1, 0], [0, 1]];
  for (const { from, to } of stems) {
    for (const [dx, dz] of dirs) {
      const w = radius * 1.6;
      const p = (v, k) => new THREE.Vector3(v.x + dx * w * k, v.y, v.z + dz * w * k);
      b.quad([p(from, -1), p(from, 1), p(to, .5), p(to, -.5)], new THREE.Vector3(dz, 0, -dx), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
  return b.build();
}
