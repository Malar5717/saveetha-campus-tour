// Draws the contributors banner, one card per person. render.mjs runs it in Chrome.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const { people, frames: N, more } = await (await fetch('people.json')).json();
const COLOURS = [0xffa23a, 0x38d6c4];
if (more) people.push({ login: '', name: `+${more} more` });

// Up to five cards share a row. Larger groups split into even rows of at most six.
const count = people.length;
const rows = count <= 5 ? 1 : Math.max(2, Math.ceil(count / 6)), cols = Math.ceil(count / rows);
const seats = people.map((_, i) => {
  const long = count % rows || rows, before = long * cols; // The first rows hold one more when the split is uneven.
  if (i < before) return { row: Math.floor(i / cols), at: i % cols, inRow: cols };
  return { row: long + Math.floor((i - before) / (cols - 1)), at: (i - before) % (cols - 1), inRow: cols - 1 };
});
const STEP_X = 2.55, STEP_Y = 3.1;
const viewW = Math.max(11.2, cols * STEP_X + 1.2), scale = viewW / 11.2;
const viewH = .45 + rows * STEP_Y + 1.7 * scale, bottom = -.65;
const W = 1280, H = 2 * Math.round(W * viewH / viewW / 2);
const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no image ' + s)); i.src = s; });
const tex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t;
};
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); document.body.append(r.domElement);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, W / H, .1, 200);
const distance = viewW * 1.035, middle = bottom + viewH / 2;
cam.fov = 2 * Math.atan(viewH / 2 / distance) * 180 / Math.PI; cam.updateProjectionMatrix();
cam.position.set(0, middle, distance); cam.lookAt(0, middle, 0);

// The campus model at dusk, behind the cards.
const back = await load('back.png');
const wallH = viewH * (distance + 5) / distance * 1.02, wallW = wallH * W / H, skyH = Math.round(1600 * H / W);
const sky = tex(1600, skyH, (c) => {
  // Fill the frame from the middle of the campus view.
  const fit = Math.max(1600 / 800, skyH / 375), w = 1600 / fit, h = skyH / fit;
  c.filter = 'saturate(1.25) contrast(1.1)'; c.drawImage(back, 650 - w / 2, 290 - h / 2, w, h, 0, 0, 1600, skyH); c.filter = 'none';
  const wash = (mode, stops) => { c.globalCompositeOperation = mode; const g = c.createLinearGradient(0, 0, 0, skyH); for (const [p, k] of stops) g.addColorStop(p, k); c.fillStyle = g; c.fillRect(0, 0, 1600, skyH); };
  const top = 340 / skyH;
  wash('multiply', [[0, '#33477a'], [.35, '#a08fa6'], [.7, '#6f6a86'], [1, '#0c1a1f']]);
  wash('source-over', [[0, 'rgba(7,14,26,.92)'], [top * .5, 'rgba(7,14,26,.55)'], [top, 'rgba(7,14,26,0)'], [.7, 'rgba(5,14,17,.3)'], [1, 'rgba(4,10,12,1)']]);
});
const wall = new T.Mesh(new T.PlaneGeometry(wallW, wallH), new T.MeshBasicMaterial({ map: sky }));
wall.position.set(0, middle, -5); scene.add(wall);
scene.add(new T.AmbientLight(0xffffff, .5));
const key = new T.DirectionalLight(0xfff1dc, 2); key.position.set(-3, 6, 8); scene.add(key);

const CW = 2.05, CH = 2.62, cards = [];
const vertexShader = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fragmentShader = 'uniform float t,dim;uniform vec3 col;varying vec2 u;void main(){float d=fract(u.x-t);float s=pow(d,7.)+pow(fract(d+.5),7.);gl_FragColor=vec4((col*(1.15+1.6*s)+vec3(.9)*s*s)*dim,1.);}';
// First and last initial, for everyone who has not opted in to a photo.
const initials = (name) => {
  const words = name.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  return [...new Set([words[0], words.at(-1)])].map((word) => [...new Intl.Segmenter().segment(word || '?')][0].segment.toUpperCase()).join('');
};
for (const [i, { login, name, photo }] of people.entries()) {
  const { row, at, inRow } = seats[i], colour = COLOURS[(at + row) % 2], img = photo && await load(`avatar-${login}`), css = '#' + new T.Color(colour).getHexString();
  const face = tex(820, 1048, (c) => {
    c.fillStyle = '#0e1b20'; c.fillRect(0, 0, 820, 1048);
    const text = (value, y, weight, size, fill) => {
      c.textAlign = 'center'; c.fillStyle = fill;
      for (let px = size; px > 30; px -= 2) { c.font = `${weight} ${px}px "Segoe UI","Noto Sans","Noto Sans Tamil",Arial,sans-serif`; if (c.measureText(value).width <= 740) break; }
      c.fillText(value, 410, y, 740);
    };
    if (!login) { text(name, 550, 600, 150, '#fff'); return; }
    c.save(); c.beginPath(); c.roundRect(40, 40, 740, 740, 44); c.clip();
    if (img) c.drawImage(img, 40, 40, 740, 740);
    else {
      const g = c.createLinearGradient(40, 40, 780, 780); g.addColorStop(0, '#24464c'); g.addColorStop(1, '#13262b');
      c.fillStyle = g; c.fillRect(40, 40, 740, 740);
      text(initials(name), 520, 600, 320, css);
    }
    c.restore();
    text(name, 886, 600, 80, '#fff');
    text('@' + login, 970, 500, 54, css);
  });
  const build = (dim) => {
    const g = new T.Group(), w = CW / 2 + .055, h = CH / 2 + .055, q = .14, shape = new T.Shape();
    const slab = new T.Mesh(new RoundedBoxGeometry(CW + .1, CH + .1, .3, 6, .1), new T.MeshStandardMaterial({ color: new T.Color(0x14262c).multiplyScalar(dim), roughness: .35, metalness: .5 }));
    shape.moveTo(-w + q, -h); shape.lineTo(w - q, -h); shape.quadraticCurveTo(w, -h, w, -h + q); shape.lineTo(w, h - q); shape.quadraticCurveTo(w, h, w - q, h);
    shape.lineTo(-w + q, h); shape.quadraticCurveTo(-w, h, -w, h - q); shape.lineTo(-w, -h + q); shape.quadraticCurveTo(-w, -h, -w + q, -h);
    const points = shape.getSpacedPoints(240).slice(0, -1).map((p) => new T.Vector3(p.x, p.y, 0));
    const mat = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, dim: { value: dim }, col: { value: new T.Color(colour) } }, vertexShader, fragmentShader });
    const rim = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 480, .032, 8, true), mat); rim.position.z = .15;
    const plate = new T.Mesh(new T.PlaneGeometry(CW - .06, CH - .06), new T.MeshBasicMaterial({ map: face, color: new T.Color().setScalar(.88 * dim) })); plate.position.z = .152;
    g.add(slab, rim, plate); g.userData.mat = mat; return g;
  };
  const place = at - (inRow - 1) / 2;
  const x = place * STEP_X, y = CH / 2 + .22 + (rows - 1 - row) * STEP_Y, z = Math.abs(place) * .38 - .2, up = build(1);
  scene.add(up); cards.push({ card: up, x, y, z, i, place });
  // Only the front row stands close enough to the floor to be mirrored in it.
  if (row < rows - 1) continue;
  const down = build(.2);
  const mirror = new T.Group(); mirror.scale.y = -1; mirror.add(down);
  down.traverse((o) => { if (o.material) o.material.side = T.DoubleSide; });
  scene.add(mirror); cards.push({ card: down, x, y, z, i, place });
  const k = new T.Color(colour).getStyle().replace('rgb(', '').replace(')', '');
  const pool = new T.Mesh(new T.PlaneGeometry(3.6, 2), new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    map: tex(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, `rgba(${k},.42)`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }),
  }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(x, .01, z + .3); scene.add(pool);
}
const title = new T.Mesh(new T.PlaneGeometry(9.2, .92), new T.MeshBasicMaterial({
  transparent: true, map: tex(1840, 184, (c) => { c.textAlign = 'center'; c.fillStyle = '#f7ead2'; c.font = '400 104px Georgia'; c.fillText('The people building the campus', 920, 128, 1800); }),
}));
title.scale.setScalar(scale); title.position.set(0, bottom + viewH - .95 * scale, -.2); scene.add(title);

const comp = new EffectComposer(r, new T.WebGLRenderTarget(W, H, { samples: 8, type: T.HalfFloatType }));
comp.addPass(new RenderPass(scene, cam));
comp.addPass(new UnrealBloomPass(new T.Vector2(W, H), .62, .55, .9));
comp.addPass(new OutputPass());
for (let f = 0; f < N; f++) {
  const t = f / N, a = t * Math.PI * 2;
  for (const { card, x, y, z, i, place } of cards) {
    card.position.set(x, y + Math.sin(a + i * 1.2) * .05, z);
    card.rotation.y = -place * Math.min(.17, .5 / cols) + Math.sin(a + i * .9) * .24;
    card.userData.mat.uniforms.t.value = t / 2 + i * .13;
  }
  comp.render();
  const blob = await new Promise((ok) => r.domElement.toBlob(ok, 'image/png'));
  await fetch('/save?n=' + f, { method: 'POST', body: blob });
}
await fetch('/done', { method: 'POST' });
