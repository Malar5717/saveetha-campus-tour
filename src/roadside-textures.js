import * as THREE from 'three';
import { rng } from './rng.js';

// Canvas textures for the roadside works. Nothing ships as an image file. The
// unit tests run without a DOM, so every maker returns null there.
const hasDom = typeof document !== 'undefined';

export function canvasMap(w, h, draw, seed = 61, { repeat = true, srgb = true } = {}) {
  if (!hasDom) return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), rng(seed), w, h);
  const map = new THREE.CanvasTexture(canvas);
  if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

export function speckle(base, dots, count, size) {
  return (c, r, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      c.fillStyle = dots[Math.floor(r() * dots.length)];
      c.fillRect(r() * w, r() * h, 1 + r() * size, 1 + r() * size);
    }
  };
}

const blot = (c, r, w, h, n, colors, minR, maxR, alpha) => {
  for (let i = 0; i < n; i++) {
    c.fillStyle = colors[i % colors.length];
    c.globalAlpha = alpha * (.5 + r() * .5);
    const x = r() * w, y = r() * h, rx = minR + r() * (maxR - minR), ry = rx * (.45 + r() * .5), a = r() * Math.PI;
    // Draw the blot again across each edge so the tile repeats without a seam.
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      c.beginPath();
      c.ellipse(x + ox, y + oy, rx, ry, a, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;
};

// Dust and compacted clay around the December works. One map covers the
// straight yard, so the darker soil at each heap follows its footprint.
export function yardEarth(length, depth, heaps) {
  return canvasMap(1536, 448, (c, r, w, h) => {
    speckle('#ac8563', ['#987455', '#c3a37d', '#825d45'], 38000, 1.6)(c, r, w, h);
    blot(c, r, w, h, 450, ['#764c38', '#dfb681', '#854732'], 12, 80, .19);
    blot(c, r, w, h, 2300, ['#725542', '#f4d4a6'], 2, 12, .22);
    for (const { s, w: offset, rx, rz } of heaps) {
      c.save();
      c.translate(s * w / length, -offset * h / depth);
      c.scale(rx * w / length, rz * h / depth);
      const shade = c.createRadialGradient(0, 0, .5, 0, 0, 1.55);
      shade.addColorStop(0, 'rgba(58,30,16,.75)');
      shade.addColorStop(1, 'rgba(80,42,23,0)');
      c.fillStyle = shade;
      c.fillRect(-2, -2, 4, 4);
      c.restore();
    }
  }, 227, { repeat: false });
}

// Pale buff brick pavers, 0.2 by 0.1 m in running bond, dusty and chipped.
// One tile spans 1.6 m (111402 2.5 s, 111433 5.0 s).
export const PAVER_TILE = 1.6;
export function buffPavers() {
  return canvasMap(512, 512, (c, r, w, h) => {
    c.fillStyle = '#9e8d70';
    c.fillRect(0, 0, w, h);
    const cols = 8, rows = 16, pw = w / cols, ph = h / rows;
    const tones = ['#d9c39d', '#e0cba6', '#d2ba91', '#dbc7a4', '#cdb48a'];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col <= cols; col++) {
        const x = col * pw + (row % 2 ? pw / 2 : 0) - pw / 2;
        c.fillStyle = tones[Math.floor(r() * tones.length)];
        c.fillRect(x + 1.2, row * ph + 1.2, pw - 2.4, ph - 2.4);
      }
    }
    blot(c, r, w, h, 26, ['#efe1c4', '#b79f78', '#c7b08a'], 20, 90, .2);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = r() < .5 ? 'rgba(120,98,70,.3)' : 'rgba(250,240,220,.25)';
      c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
  }, 211);
}

// Orange-red laterite clay with dry cracks, tyre ruts and rubble. 3 m a tile.
export const CLAY_TILE = 3;
export function redClay() {
  return canvasMap(512, 512, (c, r, w, h) => {
    c.fillStyle = '#b87449';
    c.fillRect(0, 0, w, h);
    blot(c, r, w, h, 70, ['#cc8650', '#a65a36', '#d89a66', '#94502f'], 18, 70, .32);
    // Tyre ruts run along the walk.
    for (const y of [92, 118, 356, 382]) {
      c.fillStyle = 'rgba(88,44,26,.28)';
      c.fillRect(0, y, w, 8 + r() * 6);
    }
    c.strokeStyle = 'rgba(70,34,20,.5)';
    c.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      let x = r() * w, y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r() - .5) * 40;
        y += (r() - .5) * 40;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    const rubble = ['#8f8174', '#b2a28d', '#8b543b', '#786d61', '#b98c63'];
    for (let i = 0; i < 500; i++) {
      c.fillStyle = rubble[Math.floor(r() * rubble.length)];
      const s = 1 + r() * r() * 4;
      c.beginPath();
      c.ellipse(r() * w, r() * h, s, s * (.55 + r() * .4), r() * 3, 0, Math.PI * 2);
      c.fill();
    }
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = r() < .5 ? 'rgba(60,28,16,.28)' : 'rgba(230,170,120,.25)';
      c.fillRect(r() * w, r() * h, 1.4, 1.4);
    }
  }, 223);
}

// Damp soil floor of the open trench: dark at the walls, lighter in the middle.
// The map runs 0 to 1 across the trench width (111402 2.5 s).
export function trenchFloor() {
  return canvasMap(256, 64, (c, r, w, h) => {
    c.fillStyle = '#c08a58';
    c.fillRect(0, 0, w, h);
    blot(c, r, w, h, 40, ['#a8703f', '#d3a06c'], 6, 30, .4);
    blot(c, r, w, h, 60, ['#b07a48', '#cf9c68', '#9c6a3e'], 4, 22, .5);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = r() < .6 ? '#8d8983' : '#8a4a30';
      c.fillRect(r() * w, 8 + r() * (h - 16), 1 + r() * 4, 1 + r() * 3);
    }
  }, 227);
}

// Grey grit with dry leaves (111433 0 to 5 s). The pile uses a planar map, 4 m a tile.
export const GRIT_TILE = 4;
export function gritAndLeaves() {
  return canvasMap(512, 512, (c, r, w, h) => {
    c.fillStyle = '#8a857c';
    c.fillRect(0, 0, w, h);
    blot(c, r, w, h, 40, ['#9a958b', '#6f6b64', '#847d70'], 14, 60, .3);
    for (let i = 0; i < 9000; i++) {
      const k = r();
      c.fillStyle = k < .4 ? '#aaa59a' : k < .7 ? '#5b5750' : '#948a78';
      c.fillRect(r() * w, r() * h, 1 + r() * 2.2, 1 + r() * 2.2);
    }
    const leaves = ['#b99b3a', '#a7822c', '#8d6a2a', '#c8ad52'];
    for (let i = 0; i < 70; i++) {
      c.fillStyle = leaves[i % leaves.length];
      c.beginPath();
      c.ellipse(r() * w, r() * h, 5 + r() * 5, 2 + r() * 2, r() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  }, 229);
}

// Flat concrete ring paint wrapped once round the ring. Chips show the grey
// cement under the paint, mostly along the rims (111433 5.0 s).
export function ringPaint(paint, chip = '#a39d90') {
  return canvasMap(256, 128, (c, r, w, h) => {
    c.fillStyle = paint;
    c.fillRect(0, 0, w, h);
    blot(c, r, w, h, 14, ['rgba(255,255,255,1)', 'rgba(0,0,0,1)'], 10, 40, .08);
    for (let i = 0; i < 140; i++) {
      const edge = r() < .65;
      const y = edge ? (r() < .5 ? r() * 14 : h - r() * 14) : r() * h;
      c.fillStyle = r() < .8 ? chip : 'rgba(60,50,40,.55)';
      c.fillRect(r() * w, y, 1 + r() * 5, 1 + r() * 3);
    }
    c.fillStyle = chip;
    c.fillRect(0, 0, w, 3);
    c.fillRect(0, h - 3, w, 3);
  }, 233);
}

// Sheer shade-net: mostly open mesh with a yellow edge band along the top.
export function sheerNet() {
  return canvasMap(256, 160, (c, r, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(40,150,100,.54)';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 5) {
      c.fillStyle = 'rgba(14,92,62,.62)';
      c.fillRect(x, 0, 1.3, h);
    }
    for (let y = 0; y < h; y += 5) {
      c.fillStyle = 'rgba(30,125,85,.5)';
      c.fillRect(0, y, w, 1.1);
    }
    c.fillStyle = 'rgba(232,200,60,.95)';
    c.fillRect(0, 0, w, 6);
    c.fillStyle = 'rgba(30,125,85,.85)';
    c.fillRect(0, h - 3, w, 3);
  }, 237);
}

// Worn grey concrete with one joint across the walk per tile.
export const SLAB_TILE = 2.8;
export function walkSlab() {
  return canvasMap(256, 256, (c, r, w, h) => {
    speckle('#bdb7ab', ['#b0aa9e', '#c9c4b9', '#a59f94'], 2600, 1.6)(c, r, w, h);
    blot(c, r, w, h, 26, ['#a8a297', '#cbc6bb'], 14, 60, .2);
    c.fillStyle = 'rgba(80,74,66,.45)';
    c.fillRect(0, 0, 2, h);
  }, 419);
}

// Weathered white plaster of the factory wall: rust and damp run down from the
// coping and rise from the foot (YumWrTOYGYM, 16:21). One tile spans 12 m.
export const WALL_TILE = 12;
export function stainedWall() {
  return canvasMap(1024, 360, (c, r, w, h) => {
    speckle('#d5d0c4', ['#c4beb0', '#e2ded4', '#b7b0a2'], 9000, 2)(c, r, w, h);
    blot(c, r, w, h, 60, ['#b9b2a4', '#e6e2d8', '#a79f90'], 20, 110, .22);
    for (let i = 0; i < 90; i++) {
      const x = r() * w, length = h * (.15 + r() * .6), top = c.createLinearGradient(0, 0, 0, length);
      top.addColorStop(0, i % 3 ? 'rgba(74,70,62,.4)' : 'rgba(150,92,48,.42)');
      top.addColorStop(1, 'rgba(110,90,66,0)');
      c.fillStyle = top;
      c.fillRect(x, 0, 2 + r() * 12, length);
    }
    const foot = c.createLinearGradient(0, h * .72, 0, h);
    foot.addColorStop(0, 'rgba(140,92,56,0)');
    foot.addColorStop(1, 'rgba(120,74,44,.62)');
    c.fillStyle = foot;
    c.fillRect(0, h * .72, w, h * .28);
    // Precast panel joints every 3 m.
    c.fillStyle = 'rgba(70,64,56,.5)';
    for (let x = 0; x < w; x += w / 4) c.fillRect(x, 0, 3, h);
  }, 311);
}
