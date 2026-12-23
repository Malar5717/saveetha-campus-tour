// Makes surface-photos.js and surface-photos-lite.js: photographed leaves, bark,
// lawn, soil, walls and sky, as WebP in base64.
//   node tools/surface-photos.mjs CACHE_DIR
// Sources are CC0 from Poly Haven and ambientCG. They download once to CACHE_DIR.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import sharp from 'sharp';
import { rng } from '../src/rng.js';

const cache = process.argv[2];
if (!cache) throw new Error('Name a cache directory outside the repository.');
mkdirSync(cache, { recursive: true });

const SKY = 'kloofendal_48d_partly_cloudy_puresky';
const agent = { headers: { 'user-agent': 'tour-build/1.0' } };

async function download(url, name) {
  const path = join(cache, name);
  if (existsSync(path)) return path;
  const response = await fetch(url, agent);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  return path;
}

async function haven(asset, map) {
  const png = /alpha/i.test(map);
  const name = `${asset}__${map.toLowerCase()}.${png ? 'png' : 'jpg'}`;
  if (existsSync(join(cache, name))) return join(cache, name);
  const files = await (await fetch(`https://api.polyhaven.com/files/${asset}`, agent)).json();
  return download(files[map]['1k'][png ? 'png' : 'jpg'].url, name);
}

async function ambient(asset, map) {
  const zip = await download(`https://ambientcg.com/get?file=${asset}_1K-JPG.zip`, `${asset}.zip`);
  const file = `${asset}_1K-JPG_${map}.jpg`;
  if (!existsSync(join(cache, file))) execFileSync('unzip', ['-qo', zip, file, '-d', cache]);
  return join(cache, file);
}

async function pixels(path, size) {
  let image = sharp(path).toColourspace('srgb').ensureAlpha();
  if (size) image = image.resize(size[0], size[1], { fit: 'fill' });
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

// Cut every separate leaf out of a scanned sheet.
async function sprites(colour, alpha, { min, max = Infinity, right = 1 }) {
  const c = await pixels(colour), a = await pixels(alpha, [c.w, c.h]);
  const seen = new Uint8Array(c.w * c.h), found = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || a.data[start * 4] < 110) continue;
    const stack = [start], own = [];
    let x0 = c.w, x1 = 0, y0 = c.h, y1 = 0;
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % c.w, y = (i / c.w) | 0;
      own.push(i);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy, n = ny * c.w + nx;
        if (nx < 0 || ny < 0 || nx >= c.w || ny >= c.h || seen[n] || a.data[n * 4] < 70) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    if (own.length < min || own.length > max || x1 > c.w * right) continue;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, data = new Float32Array(w * h * 4);
    for (const i of own) {
      const o = (((i / c.w) | 0) - y0) * w * 4 + ((i % c.w) - x0) * 4;
      const k = a.data[i * 4] / 255;
      for (let q = 0; q < 3; q++) data[o + q] = c.data[i * 4 + q] * k;
      data[o + 3] = k;
    }
    found.push({ data, w, h, fill: own.length / (w * h) });
  }
  return found;
}

function board(w, h) { return { data: new Float32Array(w * h * 4), w, h }; }

// Draw a sprite with its base at (x, y), pointing along angle, length px long.
// base is the direction of the stem in the sprite: 'down', 'left' or 'right'.
function stamp(b, s, { x, y, angle, length, width = 1, tone = [1, 1, 1], base = 'down', flip = false, clip }) {
  const [sl, sw] = base === 'down' ? [s.h, s.w] : [s.w, s.h];
  const k = length / sl, half = sw * k * width / 2;
  const ax = Math.cos(angle), ay = Math.sin(angle);
  const reach = Math.hypot(length, half);
  const [cx0, cy0, cx1, cy1] = clip ?? [0, 0, b.w, b.h];
  for (let py = Math.max(cy0, Math.floor(y - reach)); py < Math.min(cy1, y + reach); py++) {
    for (let px = Math.max(cx0, Math.floor(x - reach)); px < Math.min(cx1, x + reach); px++) {
      let r = 0, g = 0, bl = 0, al = 0;
      for (const [ox, oy] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) {
        const dx = px + ox - x, dy = py + oy - y;
        const along = (dx * ax + dy * ay) / length;
        let across = (-dx * ay + dy * ax) / (2 * half);
        if (along < 0 || along >= 1 || across < -.5 || across >= .5) continue;
        if (flip) across = -across;
        const u = base === 'down' ? across + .5 : base === 'left' ? along : 1 - along;
        const v = base === 'down' ? 1 - along : across + .5;
        const i = (Math.min(s.h - 1, (v * s.h) | 0) * s.w + Math.min(s.w - 1, (u * s.w) | 0)) * 4;
        r += s.data[i]; g += s.data[i + 1]; bl += s.data[i + 2]; al += s.data[i + 3];
      }
      if (!al) continue;
      const o = (py * b.w + px) * 4, keep = 1 - al / 4;
      b.data[o] = b.data[o] * keep + r / 4 * tone[0];
      b.data[o + 1] = b.data[o + 1] * keep + g / 4 * tone[1];
      b.data[o + 2] = b.data[o + 2] * keep + bl / 4 * tone[2];
      b.data[o + 3] = b.data[o + 3] * keep + al / 4;
    }
  }
}

function twig(b, x0, y0, x1, y1, w, clip) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  for (let i = 0; i <= n; i++) {
    const t = i / n, r = w * (1 - t * .6), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    for (let py = Math.floor(y - r); py <= y + r; py++) for (let px = Math.floor(x - r); px <= x + r; px++) {
      if (px < clip[0] || py < clip[1] || px >= clip[2] || py >= clip[3]) continue;
      const o = (py * b.w + px) * 4, L = .8 + .35 * (x - px) / r;
      b.data.set([84 * L, 70 * L, 52 * L, 1], o);
    }
  }
}

const vary = (r, light, warm = 0) => {
  const L = light * (.88 + r() * .24), h = (r() - .5) * .12 + warm;
  return [L * (1 + h), L, L * (1 - h)];
};

// A broad-leaved spray: whorls of leaves along forking twigs, back leaves shaded.
function broad(b, r, leaves, clip, { count, length, tone = 1, warm = 0, arms = 22, spread = .43 }) {
  const [x0, y0, x1, y1] = clip, S = x1 - x0, cx = x0 + S / 2, cy = y0 + S / 2;
  const tips = [];
  for (let i = 0; i < arms; i++) {
    const a = i * 2.39996 + r() * .5, d = S * spread * Math.sqrt((i + .5) / arms) * (.86 + r() * .2);
    tips.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d, a]);
  }
  tips.push([cx, cy, r() * 6]);
  for (const light of [.42, .7, 1]) {
    for (const [x, y, a] of tips) {
      if (light < 1) twig(b, cx, cy, x, y, S * .006, clip);
      const n = Math.max(3, Math.round(count / arms / 3));
      for (let k = 0; k < n; k++) {
        stamp(b, leaves[Math.floor(r() * leaves.length)], {
          x: x + (r() - .5) * S * .09, y: y + (r() - .5) * S * .09,
          angle: a + (k / n - .5) * 5 + (r() - .5) * .7, length: S * length * (.7 + r() * .5),
          width: .75 + r() * .4, flip: r() < .5, tone: vary(r, light * tone, warm), clip,
        });
      }
    }
  }
}

function feathery(b, r, fronds, clip) {
  const [x0, y0, x1, y1] = clip, S = x1 - x0, cx = x0 + S / 2, cy = y0 + S / 2;
  for (const [light, n] of [[.5, 26], [.78, 26], [1.05, 22]]) {
    const turn = r() * 6;
    for (let i = 0; i < n; i++) {
      const { sprite, base } = fronds[Math.floor(r() * fronds.length)];
      const a = turn + i * 2.39996 + (r() - .5) * .9, d = S * .3 * Math.sqrt(i / n);
      stamp(b, sprite, { x: cx + Math.cos(turn + i * 2.4) * d, y: cy + Math.sin(turn + i * 2.4) * d, angle: a, length: S * (.17 + r() * .07),
        width: 1.05, base, flip: r() < .5, tone: vary(r, light), clip });
    }
  }
}

function frond(r, blades, W, H) {
  const b = board(W, H), cx = W / 2, clip = [2, 2, W - 2, H - 2];
  for (const light of [.62, 1]) for (const side of [-1, 1]) for (let k = 0; k < 74; k++) {
    const t = (k + r() * .8) / 74, y = H * (1 - t);
    const len = (W / 2 - 4) * Math.sin(Math.PI * Math.min(1, .16 + t * .86)) ** .7 * (.86 + r() * .24);
    const a = -Math.PI / 2 + side * (1.15 - .75 * t + (r() - .5) * .16);
    stamp(b, blades[Math.floor(r() * blades.length)], { x: cx, y: Math.min(H - 3, y + 4), angle: a, length: Math.max(12, len / Math.abs(Math.cos(a)) * .92),
      width: 1.5 + r() * .5, tone: vary(r, light * 1.12, t > .9 ? .06 : 0), clip });
  }
  for (let y = 2; y < H - 2; y++) {
    const w = 3.4 * (y / H) + 1;
    for (let x = Math.floor(cx - w); x <= cx + w; x++) b.data.set([128, 132, 72, 1], (y * W + x) * 4);
  }
  return b;
}

async function toWebp(b, size, quality) {
  const raw = Buffer.alloc(b.data.length);
  for (let i = 0; i < b.data.length; i += 4) {
    const a = b.data[i + 3];
    for (let k = 0; k < 3; k++) raw[i + k] = a ? Math.min(255, b.data[i + k] / a) : 0;
    raw[i + 3] = a * 255;
  }
  let image = sharp(raw, { raw: { width: b.w, height: b.h, channels: 4 } });
  if (size) image = image.resize(...size);
  return image.webp({ quality, alphaQuality: 90, effort: 6 }).toBuffer();
}

// Scale a photograph so its mean matches the tone the tour already expects.
async function surface(path, size, { mean, contrast = 1, saturation = 1, quality = 78, grain }) {
  const p = await pixels(path, size), avg = [0, 0, 0], n = p.w * p.h;
  for (let i = 0; i < p.data.length; i += 4) for (let k = 0; k < 3; k++) avg[k] += p.data[i + k] / n;
  const raw = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    const c = [0, 1, 2].map((k) => p.data[i * 4 + k]);
    const L = c[0] * .3 + c[1] * .59 + c[2] * .11;
    for (let k = 0; k < 3; k++) {
      const v = L + (c[k] - L) * saturation, m = (avg[0] * .3 + avg[1] * .59 + avg[2] * .11);
      const target = mean ? mean[k] : avg[k], from = m + (avg[k] - m) * saturation;
      raw[i * 3 + k] = Math.max(0, Math.min(255, target * (1 + (v / from - 1) * contrast)));
    }
  }
  return sharp(raw, { raw: { width: p.w, height: p.h, channels: 3 } }).webp({ quality, effort: 6 }).toBuffer();
}

const relief = async (path, size, quality = 72) => sharp(path).resize(size[0], size[1], { fit: 'fill' }).removeAlpha().webp({ quality, effort: 6 }).toBuffer();

function readHdr(path) {
  const file = readFileSync(path);
  let at = 0;
  const line = () => { const end = file.indexOf(10, at), s = file.toString('latin1', at, end); at = end + 1; return s; };
  while (line() !== '');
  const [, h, , w] = line().split(' ').map(Number);
  const out = new Float32Array(w * h * 3), row = new Uint8Array(w * 4);
  for (let y = 0; y < h; y++) {
    at += 4;
    for (let c = 0; c < 4; c++) for (let x = 0; x < w;) {
      let n = file[at++];
      if (n > 128) { n -= 128; row.fill(file[at++], c * w + x, c * w + x + n); }
      else { row.set(file.subarray(at, at + n), c * w + x); at += n; }
      x += n;
    }
    for (let x = 0; x < w; x++) {
      const f = 2 ** (row[3 * w + x] - 136);
      for (let c = 0; c < 3; c++) out[(y * w + x) * 3 + c] = row[c * w + x] * f;
    }
  }
  return { w, h, d: out };
}

// The upper half of a sky photograph. Values are stored as (radiance / 4) ^ (1 / 2.2).
async function sky(sizes) {
  const hdr = readHdr(await download(`https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/${SKY}_4k.hdr`, `${SKY}_4k.hdr`));
  const { w, h, d } = hdr, rows = h / 2, raw = Buffer.alloc(w * rows * 3);
  let peak = 0, sunX = 0, sunY = 0;
  const r = rng(5);
  for (let i = 0; i < w * rows; i++) {
    const L = d[i * 3] + d[i * 3 + 1] + d[i * 3 + 2];
    if (L > peak) { peak = L; sunX = i % w; sunY = (i / w) | 0; }
    for (let c = 0; c < 3; c++) raw[i * 3 + c] = Math.min(255, Math.min(1, d[i * 3 + c] / 4) ** (1 / 2.2) * 255 + r());
  }
  const mean = [0, 0, 0], low = [0, 0, 0];
  for (let i = 0; i < w * rows; i++) for (let c = 0; c < 3; c++) mean[c] += Math.min(4, d[i * 3 + c]) / (w * rows);
  for (let i = w * (rows - 30); i < w * (rows - 4); i++) for (let c = 0; c < 3; c++) low[c] += d[i * 3 + c] / (w * 26);
  console.log('sun at u', (sunX / w).toFixed(4), 'elevation', (90 - sunY / rows * 90).toFixed(1), 'mean', mean.map((v) => v.toFixed(3)), 'horizon', low.map((v) => v.toFixed(3)));
  return Promise.all(sizes.map(([sw, quality]) => sharp(raw, { raw: { width: w, height: rows, channels: 3 } }).resize(sw, sw / 4, { fit: 'fill' }).webp({ quality, effort: 6 }).toBuffer()));
}

const leaf = await sprites(await haven('island_tree_01', 'leaves_diff'), await haven('island_tree_01', 'leaves_alpha'), { min: 2500 });
const small = (await sprites(await haven('searsia_lucida', 'Diffuse'), await haven('searsia_lucida', 'Alpha'), { min: 2500, max: 20000, right: .62 })).filter((s) => s.fill > .5);
const feather = (await sprites(await haven('jacaranda_tree', 'leaves_diff'), await haven('jacaranda_tree', 'leaves_alpha'), { min: 15000 }));
const blades = (await sprites(await ambient('Foliage001', 'Color'), await ambient('Foliage001', 'Opacity'), { min: 4000 })).filter((s) => s.w < s.h * .16);
const tufts = (await sprites(await haven('grass_bermuda_01', 'Diffuse'), await haven('grass_bermuda_01', 'Alpha'), { min: 900 })).filter((s) => s.h < 220);
console.log({ leaf: leaf.length, small: small.length, feather: feather.map((s) => [s.w, s.h]), blades: blades.length, tufts: tufts.length });
const fronds = feather.map((sprite, i) => ({ sprite, base: i < 2 ? 'left' : 'right' }));

const r = rng(71), C = 1024, S = C / 2, pad = 6;
const cell = (i) => { const x = (i % 2) * S, y = Math.floor(i / 2) * S; return [x + pad, y + pad, x + S - pad, y + S - pad]; };
const leaves = board(C, C);
broad(leaves, r, leaf, cell(0), { count: 560, length: .092, tone: 1.02, warm: -.1 });
broad(leaves, r, leaf, cell(1), { count: 480, length: .085, tone: 1.14, warm: -.07, arms: 18, spread: .45 });
feathery(leaves, r, fronds, cell(2));
broad(leaves, r, leaf, cell(3), { count: 420, length: .13, tone: 1, warm: -.13, arms: 13, spread: .4 });

const flowers = board(C, C);
const bracts = { 0: [[1.7, 1.25, .2], 8], 1: [[2, .42, .95], 11], 2: [[2.1, .7, .3], 8], 3: [[1.9, 1.7, 1.6], 7] };
for (let i = 0; i < 4; i++) {
  const clip = cell(i), [tone, heads] = bracts[i];
  broad(flowers, r, leaf, clip, { count: 380, length: .12, tone: 1, warm: -.12, arms: 13, spread: .4 });
  for (let k = 0; k < heads * 3; k++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * S * .33, x = clip[0] + S / 2 + Math.cos(a) * d, y = clip[1] + S / 2 + Math.sin(a) * d;
    for (let p = 0; p < 9; p++) stamp(flowers, small[Math.floor(r() * small.length)], { x: x + (r() - .5) * 26, y: y + (r() - .5) * 26, angle: r() * 6.283,
      length: S * .042, width: 1.2, tone: tone.map((v) => v * (.8 + r() * .5)), clip });
  }
}

// Leaves with no gaps, for the mass inside a clipped bush.
const hedge = board(512, 512);
for (const light of [.3, .5, .75]) for (let i = 0; i < 520; i++) {
  stamp(hedge, leaf[Math.floor(r() * leaf.length)], { x: r() * 512, y: r() * 512, angle: r() * 6.283, length: 52 + r() * 26, tone: vary(r, light, -.13) });
}

const palm = frond(r, blades, 256, 1024);
const grass = board(256, 256);
for (const light of [.6, .85, 1.1]) for (let i = 0; i < 13; i++) {
  const s = tufts[Math.floor(r() * tufts.length)];
  stamp(grass, s, { x: 40 + r() * 176, y: 254, angle: -Math.PI / 2 + (r() - .5) * .4, length: 90 + r() * 110, width: .7, tone: vary(r, light * 1.05).map((v, k) => v * [.72, .92, .56][k]), clip: [2, 2, 254, 256] });
}

const asphalt = await haven('asphalt_04', 'Diffuse');
const lawn = await ambient('Grass005', 'Color');
const [skyFull, skyLite] = await sky([[4096, 93], [2048, 84]]);

async function pack(k, q) {
  const n = 1024 * k;
  return {
    leaves: await toWebp(leaves, [n, n], q),
    flowers: await toWebp(flowers, [n, n], q),
    hedge: await toWebp(hedge, [n / 2, n / 2], q - 6),
    frond: await toWebp(palm, [256 * k, n], q),
    blades: await toWebp(grass, [256 * k, 256 * k], q),
    grass: await surface(lawn, [n, n], { mean: [76, 102, 40], contrast: 1.2, saturation: .85, quality: q - 6 }),
    grassRelief: await relief(await ambient('Grass005', 'NormalGL'), [n / 2, n / 2]),
    soil: await surface(await haven('dirt_floor', 'Diffuse'), [n, n], { mean: [168, 132, 96], saturation: .85, quality: q - 4 }),
    soilRelief: await relief(await haven('dirt_floor', 'nor_gl'), [n / 2, n / 2]),
    palmBark: await surface(await haven('palm_tree_bark', 'Diffuse'), [n / 2, n], { mean: [150, 142, 128], contrast: .85, quality: q }),
    treeBark: await surface(await haven('japanese_camphor_bark', 'Diffuse'), [n / 2, n / 2], { mean: [104, 90, 76], contrast: 1.2, quality: q }),
    asphalt: await surface(asphalt, [n, n], { mean: [104, 102, 98], contrast: 1.1, quality: q - 6 }),
    plaster: await surface(await haven('painted_plaster_wall', 'Diffuse'), [n, n], { mean: [236, 233, 225], contrast: 1.25, saturation: .5, quality: q - 4 }),
    plasterRelief: await relief(await haven('painted_plaster_wall', 'nor_gl'), [n / 2, n / 2]),
    sky: k === 1 ? skyFull : skyLite,
  };
}

for (const [file, k, q] of [['surface-photos.js', 1, 82], ['surface-photos-lite.js', .5, 76]]) {
  const images = await pack(k, q);
  const body = Object.entries(images).map(([name, data]) => `  ${name}: '${data.toString('base64')}',\n`).join('');
  writeFileSync(file, `// Photographed surfaces for the tour, as WebP in base64. Made by tools/surface-photos.mjs.\n// Sources and licences are in tools/surface-photos.md.\nglobalThis.SURFACE_PHOTOS = {\n${body}};\n`);
  console.log(file, Object.entries(images).map(([n, d]) => `${n} ${(d.length / 1024) | 0}`).join(', '), 'total KB', (body.length / 1024) | 0);
  if (process.env.PREVIEW && k === 1) for (const [n, d] of Object.entries(images)) writeFileSync(join(process.env.PREVIEW, n + '.webp'), d);
}
