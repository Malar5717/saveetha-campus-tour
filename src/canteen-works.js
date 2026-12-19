import * as THREE from 'three';
import { rng } from './rng.js';

// Construction yard between the Engineering Canteen gate, the college's south-west
// corner and Tree Canteen, as filmed on 15 Dec 2026 (#54). Coordinates are canteen
// local metres: x along the shop row, z from the counters toward the college.
// The college's west face stands at x -19 from z 29 and Tree Canteen begins near z 30.
// All sizes are estimates read from handheld video.
export const GATE = { x: -17.6, z: 7.5, w: 4.2, h: 1.9, spike: .45 };
// The yard steps around the back of Cassandra at x -15.3 up to z 11.
export const YARD = { x0: -45, x1: -8, z0: -2, z1: 30, notch: { x: -15.3, z: 11 } };
export const SHED = { x: -28, z: 19, w: 9, d: 18, h: 3.9 };
const FENCE_X = SHED.x + SHED.w / 2 + 1.4;
const SCAFFOLD = { x0: -19.8, x1: -10, z: 28.3, h: 26.4, bay: 1.8, lift: 2 };

// One closed sliding leaf on a ground track: heavy frame, square wire mesh, zigzag
// braces, spear tips and a fixed bar panel on its west side. Sizes are estimates.
function gate({ box, tube, add, transform, obstacle }) {
  const { x, z, w, h, spike } = GATE, left = x - w / 2, right = x + w / 2, mid = h * .42;
  // Posts, then top, middle and bottom rails of about 60 mm square tube.
  for (const px of [left - .08, right + .08]) box('dark', .14, h + .35, .14, px, (h + .35) / 2, z);
  for (const y of [.2, mid, h - .04]) box('dark', w, .07, .06, x, y, z);
  for (const px of [left + .03, right - .03, x]) box('dark', .06, h - .2, .06, px, (h + .2) / 2, z);
  // Wire mesh about 100 mm square, set just behind the frame.
  for (let u = .1; u < w; u += .1) box('dark', .01, h - .25, .01, left + u, (h + .2) / 2, z + .03);
  for (let y = .3; y < h - .05; y += .1) box('dark', w, .01, .01, x, y, z + .03);
  // Zigzag braces: in each half the bays climb one way, then fall back.
  const bays = 10;
  for (const [y0, y1] of [[.2, mid - .035], [mid + .035, h - .04]]) {
    for (let i = 0; i < bays; i++) {
      const x0 = left + i * w / bays, x1 = x0 + w / bays;
      tube('dark', [x0, i % 2 ? y1 : y0, z - .02], [x1, i % 2 ? y0 : y1, z - .02], .014);
    }
  }
  // Spear-tipped bars standing about 0.45 m above the top rail.
  const tip = new THREE.ConeGeometry(.03, .12, 4);
  for (let u = .1; u < w; u += .15) {
    box('dark', .02, spike, .02, left + u, h + spike / 2, z);
    add('dark', transform(tip.clone().translate(left + u, h + spike + .06, z)));
  }
  // Fixed bar panel running 2.4 m west from the leaf's west post.
  const fx0 = left - .15, fx1 = left - 2.4;
  for (let fx = fx1; fx < fx0; fx += .13) box('dark', .022, h + .1, .022, fx, (h + .1) / 2, z);
  for (const y of [.15, h + .05]) box('dark', fx0 - fx1, .05, .05, (fx0 + fx1) / 2, y, z);
  obstacle((fx0 + fx1) / 2, z, fx0 - fx1, .1);
  // Track runs west so the leaf can slide clear, with two wheels under each end.
  box('steel', w * 2, .04, .08, x - w * .5, .02, z);
  const wheel = new THREE.CylinderGeometry(.06, .06, .04, 10).rotateX(Math.PI / 2);
  for (const dx of [-w / 2 + .35, w / 2 - .35]) {
    box('dark', .22, .06, .1, x + dx, .13, z);
    for (const wx of [-.07, .07]) add('steel', transform(wheel.clone().translate(x + dx + wx, .07, z)));
  }
  wheel.dispose();
  tip.dispose();
  obstacle(x, z, w + .4, .2);
}

// Low white building with roof tanks and a black bar fence facing the path.
function shed({ box, add, transform, obstacle }) {
  const { x, z, w, d, h } = SHED, front = x + w / 2;
  box('white', w, h, d, x, h / 2, z);
  box('white', w + .5, .18, d + .5, x, h + .09, z);
  for (const dz of [-6, 0, 6]) {
    box('shutter', .05, 2.5, 2.8, front + .03, 1.25, z + dz);
    box('dark', .05, .9, 1.6, front + .03, 2.5, z + dz + 2.2);
  }
  const tank = new THREE.CylinderGeometry(.55, .55, 1, 10);
  for (const dz of [-5, -3.6]) add('dark', transform(tank.clone().translate(x + 1.5, h + .68, z + dz)));
  tank.dispose();
  obstacle(x, z, w, d);
  const z0 = z - d / 2 + 1, z1 = z + d / 2 - 3;
  for (let zz = z0; zz <= z1; zz += .12) box('dark', .025, 1.8, .025, FENCE_X, .9, zz);
  for (const y of [.15, 1.75]) box('dark', .05, .05, z1 - z0, FENCE_X, y, (z0 + z1) / 2);
  obstacle(FENCE_X, (z0 + z1) / 2, .1, z1 - z0);
}

// Tube scaffold on the college's south-west corner, with brick and steel on the sand.
function works({ box, tube, add, transform, circles, world }) {
  const { x0, x1, z, h, bay, lift } = SCAFFOLD;
  for (const off of [0, -1.1]) {
    for (let x = x0; x <= x1 + .01; x += bay) tube('steel', [x, 0, z + off], [x, h, z + off], .024);
    for (let y = lift; y <= h; y += lift) {
      tube('steel', [x0, y, z + off], [x1, y, z + off], .024);
      box('wood', x1 - x0, .04, .9, (x0 + x1) / 2, y + .05, z - .55);
    }
  }
  for (let y = 0; y < h - lift; y += lift * 2) tube('steel', [x0, y, z - 1.1], [x1, y + lift * 2, z - 1.1], .02);
  // The bare blockwork of the new section behind the tubes.
  box('block', x1 - x0, h - 1, .2, (x0 + x1) / 2, (h - 1) / 2, z + .55);
  const random = rng(5401);
  const pile = new THREE.ConeGeometry(1, 1, 9);
  for (const [x, zz, r, ph] of [[-14, 23.5, 1.7, .9], [-16.5, 21, 1.1, .6], [-12, 20.5, .9, .5]]) {
    add('brick', transform(pile.clone().scale(r, ph, r * .8).translate(x, ph / 2, zz)));
    circles.push({ ...world(x, zz), r: r * .8, maxY: ph });
  }
  pile.dispose();
  for (let i = 0; i < 6; i++) {
    const beam = new THREE.BoxGeometry(4, .14, .14).rotateY(.35 * (random() - .5)).translate(-14 + random() * 1.5, .07 + .14 * (i % 2), 17 + i * .22);
    add('dark', transform(beam));
  }
  box('green', 2.6, .12, 1.4, -11.8, .06, 17.4);
}

// Sand over the yard with a trodden path from the gate to Tree Canteen.
function sand({ transform }) {
  const { x0, x1, z0, z1 } = YARD, w = x1 - x0, d = z1 - z0;
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = Math.round(512 * d / w);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b98f61';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const random = rng(5402);
  // Soft patches of damp and dry sand, then loose grit on top.
  ctx.filter = 'blur(6px)';
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = random() < .5 ? 'rgba(222,186,140,0.22)' : 'rgba(120,82,52,0.16)';
    ctx.beginPath();
    ctx.arc(random() * canvas.width, random() * canvas.height, 6 + random() * 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = random() < .5 ? 'rgba(236,206,164,0.35)' : 'rgba(96,66,42,0.3)';
    ctx.fillRect(random() * canvas.width, random() * canvas.height, 1, 1);
  }
  const s = canvas.width / w, px = (x, z) => [(x - x0) * s, (z - z0) * s];
  ctx.strokeStyle = 'rgba(146,104,68,0.55)';
  ctx.lineWidth = 2.6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...px(GATE.x, GATE.z));
  ctx.quadraticCurveTo(...px(-21, 10), ...px(-21, 16));
  ctx.lineTo(...px(-21, z1));
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const { notch } = YARD;
  const outline = [[x0, z0], [notch.x, z0], [notch.x, notch.z], [x1, notch.z], [x1, z1], [x0, z1]];
  // Shape y holds -z so the tilt leaves the face pointing up.
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, .07, 0);
  const { position, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getX(i) - x0) / w, 1 - (position.getZ(i) - z0) / d);
  transform(g);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: .96 }));
  mesh.receiveShadow = true;
  return mesh;
}

export function buildCanteenWorks(ctx) {
  gate(ctx);
  shed(ctx);
  works(ctx);
  ctx.scene.add(sand(ctx));
}
