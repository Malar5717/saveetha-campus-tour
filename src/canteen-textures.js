import * as THREE from 'three';
import { rng } from './rng.js';

// Canvas textures for the construction yard (#54). Colours and wear come from the
// 15 Dec 2026 frames. Nothing is shipped as an image.
const sheet = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const texture = (c, { repeat = false } = {}) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

// Orange-red earth with damp patches, tyre and foot tracks, gravel and slate, a grey
// crusher-dust band by the college and soft contact shadows under the site clutter.
// `marks` lists the shadow ellipses [x, z, rx, rz, yaw, alpha] in yard metres.
export function earthTexture({ x0, x1, z0, z1 }, { trodden, heaps, marks }) {
  const w = x1 - x0, d = z1 - z0, c = sheet(1024, Math.round(1024 * d / w));
  const ctx = c.getContext('2d'), s = c.width / w;
  const px = (x, z) => [(x - x0) * s, (z - z0) * s];
  const random = rng(5402);
  ctx.fillStyle = '#7d6149';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.filter = 'blur(8px)';
  for (let i = 0; i < 300; i++) {
    const r = random();
    ctx.fillStyle = r < .4 ? 'rgba(176,142,108,0.22)' : r < .75 ? 'rgba(58,42,32,0.26)' : 'rgba(128,86,58,0.12)';
    ctx.beginPath();
    ctx.arc(random() * c.width, random() * c.height, 8 + random() * 34, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grey crusher dust where the college ground begins, fading out southward.
  ctx.filter = 'blur(14px)';
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(150,146,136,${(.12 + random() * .14).toFixed(2)})`;
    const [bx, bz] = px(x0 + random() * w, z1 - random() * 3.2);
    ctx.beginPath();
    ctx.arc(bx, bz, 14 + random() * 34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  // Tyre tracks run side by side along the trodden path, then footprints beside them.
  ctx.lineCap = 'round';
  for (const off of [-.62, .5]) {
    ctx.beginPath();
    ctx.moveTo(...px(trodden.x0 + off * .5, trodden.z0));
    ctx.quadraticCurveTo(...px(trodden.x + off, trodden.zc), ...px(trodden.x + off, trodden.zEnd));
    ctx.lineTo(...px(trodden.x + off, z1));
    ctx.filter = 'blur(2px)';
    ctx.strokeStyle = 'rgba(70,38,26,0.18)';
    ctx.lineWidth = .24 * s;
    ctx.stroke();
    ctx.filter = 'none';
    ctx.setLineDash([.05 * s, .09 * s]);
    ctx.strokeStyle = 'rgba(48,26,18,0.16)';
    ctx.lineWidth = .2 * s;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (let i = 0; i < 260; i++) {
    const z = trodden.zEnd - 5 + random() * (z1 - trodden.zEnd + 5), x = trodden.x + (random() - .5) * 3.4;
    const [fx, fz] = px(x, z);
    ctx.fillStyle = random() < .5 ? 'rgba(78,44,30,0.3)' : 'rgba(168,138,106,0.22)';
    ctx.beginPath();
    ctx.ellipse(fx, fz, .07 * s, .16 * s, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine grit, then angular gravel and slate chips.
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = random() < .5 ? 'rgba(210,184,150,0.3)' : 'rgba(70,40,28,0.3)';
    ctx.fillRect(random() * c.width, random() * c.height, 1.5, 1.5);
  }
  for (let i = 0; i < 3200; i++) {
    const r = random(), size = .8 + random() * 1.6, cx = random() * c.width, cz = random() * c.height;
    ctx.fillStyle = r < .5 ? 'rgba(132,126,116,0.85)' : r < .8 ? 'rgba(64,68,76,0.85)' : 'rgba(196,174,148,0.8)';
    ctx.beginPath();
    ctx.moveTo(cx, cz);
    ctx.lineTo(cx + size, cz + random() * size * .6);
    ctx.lineTo(cx + size * random(), cz + size);
    ctx.fill();
  }
  // Brick dust spreads from the heaps.
  const dust = rng(5403);
  ctx.filter = 'blur(5px)';
  for (const [hx, hz, hr] of heaps) {
    for (let i = 0; i < 20; i++) {
      const a = dust() * Math.PI * 2, r = hr * (.6 + dust() * 1.3);
      const [dx, dz] = px(hx + Math.cos(a) * r, hz + Math.sin(a) * r);
      ctx.fillStyle = `rgba(150,98,66,${(.08 + dust() * .1).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dx, dz, 3 + dust() * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Soft worn strip along the path so it does not read as a painted line.
  ctx.beginPath();
  ctx.moveTo(...px(trodden.x0, trodden.z0));
  ctx.quadraticCurveTo(...px(trodden.x, trodden.zc), ...px(trodden.x, trodden.zEnd));
  ctx.lineTo(...px(trodden.x, z1));
  ctx.filter = 'blur(10px)';
  ctx.strokeStyle = 'rgba(168,138,106,0.22)';
  ctx.lineWidth = 3.2 * s;
  ctx.stroke();
  ctx.filter = 'blur(6px)';
  for (const [mx, mz, rx, rz, yaw, alpha] of marks) {
    ctx.fillStyle = `rgba(30,16,10,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(...px(mx, mz), rx * s, rz * s, yaw, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  return texture(c);
}

// White plaster with a dark grime band to 0.6 m and rain streaks from the fascia.
// Mapped onto each wall face, so the band height is a fraction of the wall height.
export function plasterTexture(wallHeight) {
  const c = sheet(256, 256), ctx = c.getContext('2d'), random = rng(5410);
  ctx.fillStyle = '#e8e6dc';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    const x = random() * 256, len = 40 + random() * 150;
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, `rgba(96,90,80,${(.1 + random() * .14).toFixed(2)})`);
    g.addColorStop(1, 'rgba(96,90,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 1 + random() * 3, len);
  }
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(150,140,124,${(.05 + random() * .07).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(random() * 256, 40 + random() * 200, 5 + random() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  const band = 256 * .6 / wallHeight, base = ctx.createLinearGradient(0, 256 - band * 1.3, 0, 256);
  base.addColorStop(0, 'rgba(58,52,44,0)');
  base.addColorStop(.55, 'rgba(58,52,44,0.5)');
  base.addColorStop(1, 'rgba(40,36,30,0.82)');
  ctx.fillStyle = base;
  ctx.fillRect(0, 256 - band * 1.3, 256, band * 1.3);
  return texture(c);
}

// Grey hollow-block wall with mortar joints and dark window openings, one tile for
// the whole face. Block 0.4 x 0.2 m, floors 3.2 m apart.
export function blockTexture(width, height) {
  const w = 512, h = 1024, c = sheet(w, h), ctx = c.getContext('2d'), random = rng(5411);
  const pxm = w / width, rows = Math.round(height / .2), rowH = h / rows;
  ctx.fillStyle = '#b4b0a4';
  ctx.fillRect(0, 0, w, h);
  for (let r = 0; r < rows; r++) {
    const shift = r % 2 ? .2 : 0;
    for (let x = -.4 + shift; x < width; x += .4) {
      const v = 128 + random() * 26;
      ctx.fillStyle = `rgb(${v},${v - 3},${v - 10})`;
      ctx.fillRect(x * pxm + .6, h - (r + 1) * rowH + .6, .4 * pxm - 1.2, rowH - 1.2);
    }
  }
  ctx.fillStyle = 'rgba(30,26,22,0.88)';
  for (let floor = 1; floor * 3.2 < height - 1; floor++) {
    for (let x = 1.1; x < width - 1; x += 3.1) ctx.fillRect(x * pxm, h - (floor * 3.2 + 1.5) / height * h, 1.4 * pxm, 1.3 / height * h);
  }
  return texture(c);
}

// Woven net or wire mesh. White with an alpha mask, tinted per vertex. `line` is
// the share of each cell that stays solid.
export function weaveTexture(line = .28) {
  const c = sheet(64, 64), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = '#fff';
  const t = Math.max(2, Math.round(64 * line));
  ctx.fillRect(0, 0, 64, t);
  ctx.fillRect(0, 0, t, 64);
  const tex = texture(c, { repeat: true });
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

// Fine knitted safety netting: opaque, with darker threads between the cells.
export function fabricTexture() {
  const c = sheet(64, 64), ctx = c.getContext('2d');
  ctx.fillStyle = '#e4e4e4';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#8c8c8c';
  ctx.fillRect(0, 0, 64, 10);
  ctx.fillRect(0, 0, 10, 64);
  return texture(c, { repeat: true });
}
