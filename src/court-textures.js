import * as THREE from 'three';
import { rng } from './rng.js';
import { valueNoise, makeCanvas, canvasTexture, cutout } from './textures.js';
import { courtTexScale } from './quality.js';

// Canvas textures for the small wells (#6, #7) and the orange court (#1). They
// are built on first use, once per page, and only where a document exists.
let cache = null;

const fbm = (n, u, v, fx, fy, oct) => {
  let s = 0, amp = .5, norm = 0;
  for (let o = 0; o < oct; o++) {
    s += amp * n(u * fx, v * fy, fx, fy);
    norm += amp; amp *= .5; fx *= 2; fy *= 2;
  }
  return s / norm;
};

function pixelMap(w, h, fn) {
  const c = makeCanvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data, o = [0, 0, 0, 255];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    o[3] = 255;
    fn(x / w, y / h, o, x, y);
    const i = (y * w + x) * 4;
    d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3];
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const rgb = (c, k = 1) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')})`;

// Roughcast slate-blue paint: fine grain, soft blotches, a few trowel marks.
function slateWall(k) {
  const S = 512 * k, n1 = valueNoise(301), n2 = valueNoise(307), n3 = valueNoise(311);
  const heights = new Float32Array(S * S);
  const map = pixelMap(S, S, (u, v, o, x, y) => {
    const blotch = fbm(n1, u, v, 3, 3, 4), grain = n2(u * 160, v * 160, 160, 160), fine = fbm(n2, u, v, 48, 48, 2);
    const trowel = n3(u * 9, v * 2, 9, 2) * .6 + n3(u * 21, v * 5, 21, 5) * .4;
    const L = .9 + (blotch - .5) * .22 + (grain - .5) * .12 + (trowel - .5) * .06;
    const cool = (blotch - .5) * 10;
    o[0] = (228 + cool) * L; o[1] = (232 + cool * .6) * L; o[2] = (236 - cool * .5) * L;
    heights[y * S + x] = .5 + (grain - .5) * .55 + (fine - .5) * .3;
  });
  const bump = pixelMap(S, S, (u, v, o, x, y) => { o[0] = o[1] = o[2] = Math.max(0, Math.min(1, heights[y * S + x])) * 255; });
  return { map: canvasTexture(map), bump: k === 1 ? canvasTexture(bump, { srgb: false }) : null };
}

// Dark rising damp with a ragged salt tide line. Used on a decal strip.
function dampStrip() {
  const W = 256, H = 128, n = valueNoise(331), n2 = valueNoise(337);
  const c = pixelMap(W, H, (u, v, o) => {
    const yy = 1 - v, edge = .62 + (fbm(n, u, 0, 12, 1, 3) - .5) * .55 + (n2(u * 70, v * 20, 70, 20) - .5) * .12;
    const t = 1 - yy / edge;
    const a = t <= 0 ? 0 : Math.min(1, t * 1.8) * (.5 + .35 * t);
    const tide = Math.max(0, 1 - Math.abs(yy - edge) / .04) * .1;
    o[0] = 30 + tide * 900; o[1] = 38 + tide * 800; o[2] = 36 + tide * 700;
    o[3] = Math.min(255, (a * .8 + tide) * 255);
  });
  const t = canvasTexture(c, { repeat: false });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// Rain run-off: pale-grey to brown streaks hanging below a slab or sill.
function streaks() {
  const W = 256, H = 128, n = valueNoise(347), n2 = valueNoise(349);
  const c = pixelMap(W, H, (u, v, o) => {
    const col = n(u * 64, 0, 64, 1) * .7 + n(u * 23, v * 2, 23, 2) * .3;
    const s = Math.max(0, col - .42) * 2.2;
    const len = .35 + n2(u * 40, 0, 40, 1) * .65;
    const fade = Math.max(0, 1 - v / len);
    const top = Math.pow(1 - v, 1.4);
    o[0] = 38; o[1] = 36; o[2] = 32;
    o[3] = Math.min(255, s * fade * (.35 + top * .65) * 255);
  });
  const t = canvasTexture(c, { repeat: false });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// Slatted drain grate, alpha cut so the slots show the dark floor below. One
// tile is 12 cm along the slats and 50 cm across the strip.
function grate() {
  const W = 64, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d'), r = rng(353);
  ctx.clearRect(0, 0, W, H);
  const slat = W / 5;
  for (let i = 0; i < 5; i++) {
    const x = i * slat + slat * .22, w = slat * .5;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#6e5645'); g.addColorStop(.35, '#5a4535'); g.addColorStop(1, '#2d231c');
    ctx.fillStyle = g;
    ctx.fillRect(x, 9, w, H - 18);
  }
  // Side rails and a cross bearer, solid.
  ctx.fillStyle = '#43372f';
  ctx.fillRect(0, 0, W, 9); ctx.fillRect(0, H - 9, W, 9); ctx.fillRect(0, H / 2 - 3, W, 6);
  ctx.fillStyle = '#6b5a4c';
  ctx.fillRect(0, 0, W, 2); ctx.fillRect(0, H - 9, W, 2);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(${150 + r() * 60},${90 + r() * 40},50,${.1 + r() * .2})`;
    ctx.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
  }
  const t = cutout(c, .4);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// One paver outline, either the dog-bone block of the wells or a plain brick.
function paverPath(ctx, x, y, w, h, dog) {
  ctx.beginPath();
  if (!dog) { ctx.rect(x + 1, y + 1, w - 2, h - 2); return; }
  const sx = w / 64, sy = h / 32, p = (a, b) => ctx.lineTo(x + a * sx, y + b * sy);
  ctx.moveTo(x, y);
  [[24, 0], [28, 4], [36, 4], [40, 0], [64, 0], [64, 12], [60, 16], [64, 20], [64, 32], [40, 32], [36, 28], [28, 28], [24, 32], [0, 32], [0, 20], [4, 16], [0, 12]].forEach(([a, b]) => p(a, b));
  ctx.closePath();
}

// Pavers with a tone of their own each, sand-and-dirt joints, algae in a few
// joints and soft stains across the tile. Returns colour and bump maps.
export function pavers({ k = 1, size = 1024 * k, cols, rows, dog, base, seed, joint = [112, 102, 86], stain = .2, spread: tones }) {
  const c = makeCanvas(size, size), ctx = c.getContext('2d'), h = makeCanvas(size, size), hx = h.getContext('2d'), r = rng(seed);
  const cw = size / cols, ch = size / rows, spread = tones ?? (dog ? .22 : .14);
  ctx.fillStyle = rgb(joint, .8); ctx.fillRect(0, 0, size, size);
  hx.fillStyle = '#1c1c1c'; hx.fillRect(0, 0, size, size);
  for (let row = -1; row <= rows; row++) {
    const off = (row & 1) ? cw / 2 : 0;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off, y = row * ch, tone = .93 - spread / 2 + r() * spread, warm = (r() - .5) * .08, grey = r() < .15 ? .93 : 1;
      for (const [dx, dy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
        if (dx && (x + dx > size || x + dx + cw < 0)) continue;
        if (dy && (y + dy > size || y + dy + ch < 0)) continue;
        ctx.fillStyle = rgb([base[0] * (1 + warm), base[1], base[2] * (1 - warm)], tone * grey);
        paverPath(ctx, x + dx, y + dy, cw, ch, dog); ctx.fill();
        // Worn rim, a little darker than the face.
        ctx.strokeStyle = rgb(base, tone * .72); ctx.lineWidth = Math.max(1, size / 512); ctx.stroke();
        hx.fillStyle = `rgb(${190 + Math.round(r() * 40)},${190},${190})`;
        paverPath(hx, x + dx, y + dy, cw, ch, dog); hx.fill();
      }
    }
  }
  // Grit and chips on the faces, algae in some joints.
  for (let i = 0; i < size * 5; i++) {
    const g = r();
    ctx.fillStyle = g < .5 ? `rgba(70,62,52,${.05 + r() * .12})` : `rgba(235,228,215,${.05 + r() * .1})`;
    ctx.fillRect(r() * size, r() * size, 1 + r() * 1.6, 1 + r() * 1.6);
  }
  for (let i = 0; i < size / 5; i++) {
    ctx.fillStyle = `rgba(${70 + r() * 30},${92 + r() * 30},${40},${.1 + r() * .18})`;
    ctx.beginPath(); ctx.ellipse(r() * size, r() * size, 1 + r() * 4, 1 + r() * 2.5, r() * 3, 0, 6.3); ctx.fill();
  }
  // Large soft stains (damp, dirt, old spills) across the tile.
  const n = valueNoise(seed + 1), img = ctx.getImageData(0, 0, size, size), d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const m = fbm(n, x / size, y / size, 3, 3, 4), s = 1 - Math.max(0, m - .5) * stain * 3;
    const i = (y * size + x) * 4;
    d[i] *= s; d[i + 1] *= s * (1 - Math.max(0, m - .62) * .1); d[i + 2] *= s * (1 - Math.max(0, m - .5) * .12);
  }
  ctx.putImageData(img, 0, 0);
  return { map: canvasTexture(c), bump: k === 1 ? canvasTexture(h, { srgb: false }) : null };
}

// Fine, evenly mown grass: soft patches, no visible blades.
function lawn(k) {
  const S = 512 * k, n = valueNoise(383), n2 = valueNoise(389);
  const map = pixelMap(S, S, (u, v, o) => {
    const patch = fbm(n, u, v, 3, 3, 4), fine = n2(u * 220, v * 220, 220, 220), mid = fbm(n2, u, v, 40, 40, 2);
    const L = .9 + (patch - .5) * .22 + (fine - .5) * .16 + (mid - .5) * .1;
    o[0] = 104 * L; o[1] = 146 * L; o[2] = 54 * L;
  });
  return canvasTexture(map);
}

// Orange painted brick in running bond with pale mortar, for the tree rings.
function brickRing(k) {
  const S = 512 * k, cols = 8, rows = 8, cw = S / cols, ch = S / rows, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = rng(359);
  const bump = makeCanvas(S, S), bx = bump.getContext('2d');
  ctx.fillStyle = '#c9bfae'; ctx.fillRect(0, 0, S, S);
  bx.fillStyle = '#202020'; bx.fillRect(0, 0, S, S);
  for (let row = 0; row < rows; row++) for (let col = -1; col <= cols; col++) {
    const x = col * cw + (row & 1 ? cw / 2 : 0), y = row * ch, t = .86 + r() * .26;
    ctx.fillStyle = rgb([236, 100 + r() * 16, 44 + r() * 10], t);
    ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);
    ctx.fillStyle = `rgba(255,190,150,${.08 + r() * .1})`; ctx.fillRect(x + 3, y + 3, cw - 6, 4);
    ctx.fillStyle = 'rgba(60,20,10,.14)'; ctx.fillRect(x + 3, y + ch - 9, cw - 6, 6);
    bx.fillStyle = `rgb(${190 + r() * 40},190,190)`; bx.fillRect(x + 3, y + 3, cw - 6, ch - 6);
  }
  const n = valueNoise(361), img = ctx.getImageData(0, 0, S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const m = fbm(n, x / S, y / S, 4, 4, 3), g = n(x / S * 200, y / S * 200, 200, 200), s = .92 + (m - .5) * .18 + (g - .5) * .1, i = (y * S + x) * 4;
    d[i] *= s; d[i + 1] *= s; d[i + 2] *= s;
  }
  ctx.putImageData(img, 0, 0);
  return { map: canvasTexture(c), bump: k === 1 ? canvasTexture(bump, { srgb: false }) : null };
}

// Atlas of 4x2 cells, each leaf pointing up from the bottom edge of its cell.
// 0 red bract, 1 pink bract, 2 green leaf, 3 bronze-green leaf, 4 purple leaf
// fan, 5 to 7 grass tufts.
export const CELL = { bract: 0, pink: 1, leaf: 2, bronze: 3, purple: 4, tuft: 5 };

function leafShape(ctx, cx, y0, len, wid, tipSharp = .5, wave = 0) {
  ctx.beginPath();
  ctx.moveTo(cx, y0);
  const k = wid / 2;
  ctx.bezierCurveTo(cx - k * 1.5, y0 - len * .22, cx - k * (1.05 + wave), y0 - len * .62, cx - k * .08, y0 - len * (.9 + tipSharp * .1));
  ctx.lineTo(cx, y0 - len);
  ctx.lineTo(cx + k * .08, y0 - len * (.9 + tipSharp * .1));
  ctx.bezierCurveTo(cx + k * (1.05 + wave), y0 - len * .62, cx + k * 1.5, y0 - len * .22, cx, y0);
  ctx.closePath();
}

function paintLeaf(ctx, cx, y0, len, wid, [top, mid, base], veinLight, r) {
  leafShape(ctx, cx, y0, len, wid, r() * .5, (r() - .5) * .15);
  const g = ctx.createLinearGradient(0, y0, 0, y0 - len);
  g.addColorStop(0, base); g.addColorStop(.45, mid); g.addColorStop(1, top);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // Side shading: one half of the blade falls into shadow.
  const sh = ctx.createLinearGradient(cx - wid / 2, 0, cx + wid / 2, 0);
  sh.addColorStop(0, 'rgba(0,0,0,.16)'); sh.addColorStop(.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(255,255,255,.1)');
  ctx.fillStyle = sh; ctx.fillRect(cx - wid, y0 - len, wid * 2, len);
  ctx.strokeStyle = veinLight; ctx.lineWidth = Math.max(1, wid * .035);
  for (let i = 1; i < 7; i++) {
    const y = y0 - len * (.08 + i * .12);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx, y);
      ctx.quadraticCurveTo(cx + s * wid * .2, y - len * .03, cx + s * wid * .46, y - len * .12);
      ctx.stroke();
    }
  }
  ctx.lineWidth = Math.max(1.5, wid * .06);
  ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx, y0 - len * .96); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(70,10,20,.18)'; ctx.lineWidth = 1; leafShape(ctx, cx, y0, len, wid, 0, 0); ctx.stroke();
}

function plantAtlas() {
  const S = 256, c = makeCanvas(S * 4, S * 2), ctx = c.getContext('2d'), r = rng(367);
  const cell = (i, fn) => {
    const x = (i % 4) * S, y = Math.floor(i / 4) * S;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, S, S); ctx.clip(); ctx.translate(x, y); fn(); ctx.restore();
  };
  cell(0, () => paintLeaf(ctx, S / 2, S - 6, S * .9, S * .46, ['#f23850', '#e0203e', '#a8132b'], 'rgba(255,170,170,.2)', r));
  cell(1, () => paintLeaf(ctx, S / 2, S - 6, S * .9, S * .44, ['#fb7f94', '#ee4f69', '#c53550'], 'rgba(255,225,215,.25)', r));
  cell(2, () => paintLeaf(ctx, S / 2, S - 6, S * .9, S * .5, ['#4f8a36', '#3b6f2b', '#2b4f20'], 'rgba(170,210,120,.4)', r));
  cell(3, () => paintLeaf(ctx, S / 2, S - 6, S * .9, S * .48, ['#6a5a3a', '#4c5a30', '#3a2a28'], 'rgba(220,190,140,.3)', r));
  cell(4, () => {
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * .24 + (r() - .5) * .1, len = S * (.55 + r() * .35);
      ctx.save(); ctx.translate(S / 2 + (i - 3) * 5, S - 4); ctx.rotate(a);
      paintLeaf(ctx, 0, 0, len, S * .17, ['#7b4a6e', '#5e3258', '#3a2336'], 'rgba(200,140,180,.3)', r);
      ctx.restore();
    }
  });
  for (let k = 0; k < 3; k++) cell(5 + k, () => {
    for (let i = 0; i < 70; i++) {
      const x = 14 + r() * (S - 28), h = S * (.35 + r() * .6), lean = (r() - .5) * 46, g = 108 + r() * 60;
      ctx.fillStyle = rgb([g * (.6 + k * .06 + r() * .2), g, g * .3 + r() * 14]);
      ctx.beginPath(); ctx.moveTo(x - 3, S);
      ctx.quadraticCurveTo(x + lean * .25, S - h * .6, x + lean, S - h);
      ctx.quadraticCurveTo(x + lean * .3 + 2, S - h * .5, x + 3, S); ctx.fill();
    }
  });
  return cutout(c, .4);
}

export function courtTextures(q) {
  if (cache || typeof document === 'undefined') return cache;
  const k = courtTexScale(q);
  cache = {
    wall: slateWall(k), damp: dampStrip(), streaks: streaks(), grate: grate(), atlas: plantAtlas(), brick: brickRing(k),
    wellPavers: pavers({ k, cols: 12, rows: 24, dog: true, base: [212, 200, 178], seed: 371, joint: [146, 134, 116] }),
    courtPavers: pavers({ k, cols: 20, rows: 40, dog: false, base: [228, 218, 196], seed: 379, joint: [186, 176, 156], stain: .07, spread: .07 }),
    lawn: lawn(k),
  };
  return cache;
}
