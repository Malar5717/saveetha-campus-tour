import * as THREE from 'three';
import { rng } from './rng.js';

// Construction yard between the Engineering Canteen gate, the college's south-west
// corner and Tree Canteen, as filmed on 15 Dec 2026 (#54). Coordinates are canteen
// local metres: x along the shop row, z from the counters toward the college.
// The college's west face stands at x -19 from z 29 and Tree Canteen begins near z 30.
// All sizes are estimates read from handheld video.
export const GATE = { x: -17.6, z: 7.5, w: 5, h: 2.3, spike: .32 };
// The yard steps around the back of Cassandra at x -15.3 up to z 11.
export const YARD = { x0: -45, x1: -8, z0: -2, z1: 30, notch: { x: -15.3, z: 11 } };
export const SHED = { x: -28, z: 19, w: 9, d: 18, h: 3.9 };
const FENCE_X = SHED.x + SHED.w / 2 + 1.4;
const SCAFFOLD = { x0: -19.8, x1: -10, z: 28.3, h: 26.4, bay: 1.8, lift: 2 };

// One sliding leaf on a ground track: square wire mesh, zigzag braces and spear tips.
function gate({ box, tube, add, transform, obstacle }) {
  const { x, z, w, h, spike } = GATE, left = x - w / 2;
  for (const dx of [-w / 2 - .1, w / 2 + .1]) box('dark', .16, h + .3, .16, x + dx, (h + .3) / 2, z);
  for (const y of [.18, h]) box('dark', w, .07, .06, x, y, z);
  for (const dx of [-w / 2, -w / 6, w / 6, w / 2]) box('dark', .06, h - .18, .06, x + dx, (h + .18) / 2, z);
  for (let u = .125; u < w; u += .125) box('dark', .012, h - .25, .012, left + u, (h + .18) / 2, z + .02);
  for (let y = .33; y < h; y += .15) box('dark', w, .012, .012, x, y, z + .02);
  // Zigzag braces across each third, as on the photographed leaf.
  for (let i = 0; i < 6; i++) {
    const x0 = left + i * w / 6, x1 = x0 + w / 6;
    tube('dark', [x0, i % 2 ? h : .18, z], [x1, i % 2 ? .18 : h, z], .018);
  }
  const tip = new THREE.ConeGeometry(.035, .12, 5);
  for (let u = .2; u < w; u += .25) {
    box('dark', .025, spike, .025, left + u, h + spike / 2, z);
    add('dark', transform(tip.clone().translate(left + u, h + spike + .06, z)));
  }
  tip.dispose();
  // Track runs west so the leaf can slide clear of the opening.
  box('steel', w * 2.1, .04, .08, x - w * .55, .02, z);
  for (const dx of [-w / 3, w / 3]) box('dark', .18, .14, .1, x + dx, .09, z);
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
// Tube counts, heap sizes and beam lengths are estimates from handheld video.
function works({ box, tube, add, transform, circles, world }) {
  const { x0, x1, z, h, bay, lift } = SCAFFOLD;
  const random = rng(5401);
  const span = x1 - x0, mid = (x0 + x1) / 2;
  // Outer and inner standards, ledgers every lift and wooden boards on the outer row.
  for (const off of [0, -1.1]) {
    for (let x = x0; x <= x1 + .01; x += bay) tube('steel', [x, 0, z + off], [x, h + 1.2 + random() * 1.4, z + off], .024);
    for (let y = lift / 2; y <= h; y += lift / 2) tube('steel', [x0, y, z + off], [x1 + .2 + random() * .6, y, z + off], .024);
  }
  for (let y = lift; y <= h; y += lift) {
    box('wood', span, .04, .9, mid, y + .05, z - .55);
    // Transoms tie the two rows together at every standard.
    for (let x = x0; x <= x1 + .01; x += bay) tube('steel', [x, y, z - 1.1], [x, y, z], .02);
  }
  // Long diagonals on the face, alternating direction every two lifts, as in the frames.
  const run = bay * 2;
  for (let y = 0; y < h - lift; y += lift) {
    const flip = (y / lift) % 2;
    for (let x = x0; x + run <= x1 + .01; x += run) {
      tube('steel', [flip ? x + run : x, y, z - 1.1], [flip ? x : x + run, y + lift, z - 1.1], .02);
    }
  }
  // Side-on braces across the depth of the corner, and a few leaning bamboo-style props.
  for (let y = 0; y < h - lift; y += lift * 3) {
    tube('steel', [x1, y, z - 1.1], [x1, y + lift * 3, z], .02);
    tube('steel', [x0, y + lift * 3, z - 1.1], [x0, y, z], .02);
  }
  for (let i = 0; i < 5; i++) {
    const x = x0 + .6 + i * 2.1 + random() * .5;
    tube('wood', [x, 0, z - 2.4], [x + .2, 5 + random() * 4, z - 1.1], .045);
  }
  // Loose tube ends and uneven standards sticking out at the top.
  for (let i = 0; i < 6; i++) {
    const y = h - random() * 6, x = x0 + random() * span;
    tube('steel', [x, y, z - 1.1], [x + (random() - .5) * .5, y + .3, z - 1.1 - .8 - random() * 1.2], .02);
  }
  // The bare blockwork of the new section behind the tubes.
  box('block', span, h - 1, .2, mid, (h - 1) / 2, z + .55);

  // Heaps of broken brick: jittered low-poly lumps plus loose brick-sized boxes.
  // Kept east of x -19 so the trodden path at x -21 stays clear.
  const lump = new THREE.IcosahedronGeometry(1, 2);
  const heap = (cx, cz, r, ph, lumps) => {
    for (let i = 0; i < lumps; i++) {
      const a = random() * Math.PI * 2, d = Math.sqrt(random()) * r * .75;
      const k = 1 - d / (r * 1.1), s = r * (.35 + .35 * random());
      const g = lump.clone();
      const p = g.attributes.position;
      for (let v = 0; v < p.count; v++) {
        const j = .86 + .28 * random();
        p.setXYZ(v, p.getX(v) * j, Math.max(p.getY(v) * j, -.25), p.getZ(v) * j);
      }
      g.scale(s * (1 + random() * .5), ph * (.3 + .5 * k) * (.7 + random() * .4), s * (1 + random() * .5));
      g.rotateY(random() * Math.PI);
      g.translate(cx + Math.cos(a) * d, ph * .25 * k, cz + Math.sin(a) * d * .8);
      g.computeVertexNormals();
      add('brick', transform(g));
    }
    for (let i = 0; i < lumps * 3; i++) {
      const a = random() * Math.PI * 2, d = Math.sqrt(random()) * r;
      const k = Math.max(0, 1 - d / (r * 1.1)), s = .12 + random() * .2;
      const g = new THREE.BoxGeometry(s * 1.6, s * .6, s).rotateY(random() * 3).rotateZ((random() - .5) * .8);
      g.translate(cx + Math.cos(a) * d, ph * .85 * k + s * .3, cz + Math.sin(a) * d * .8);
      if (random() < .3) add('block', transform(g)); else add('brick', transform(g.toNonIndexed()));
    }
    // Several circles follow the heap so the walker climbs gradually, not onto one disc.
    circles.push({ ...world(cx, cz), r: r * .7, maxY: ph * .9 });
    for (const [dx, dz] of [[-.55, .2], [.55, -.15]]) {
      circles.push({ ...world(cx + dx * r, cz + dz * r), r: r * .35, maxY: ph * .55 });
    }
  };
  heap(-14.2, 23.6, 2.6, 1.5, 22);
  heap(-17.4, 21.2, 1.3, .8, 8);
  heap(-11.6, 20.4, 1.1, .7, 7);
  heap(-12.2, 26.4, 1.2, .6, 6);
  lump.dispose();
  // Scattered brick and paver chips spreading toward the path edge.
  for (let i = 0; i < 40; i++) {
    const x = -19.2 + random() * 8.5, zz = 18.5 + random() * 8, s = .1 + random() * .12;
    add('brick', transform(new THREE.BoxGeometry(s * 1.8, s * .6, s).rotateY(random() * 3).translate(x, s * .3, zz).toNonIndexed()));
  }

  // Loose I-beams lying in the sand, and a bound stack of beams near the gate side.
  for (let i = 0; i < 5; i++) {
    const len = 3 + random() * 2.5;
    const beam = new THREE.BoxGeometry(len, .14, .14).rotateY((random() - .5) * .5).rotateZ(i === 4 ? .35 : 0);
    add('dark', transform(beam.translate(-13.6 + random() * 1.5, .1 + .14 * (i % 2), 14.8 + i * .35)));
  }
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4 - r; c++) box('dark', .14, .14, 3.8, -12.3 + c * .15 + r * .075, .1 + r * .15, 17.6);
  }
  // Green tarp, loosely folded, and a coil of black cable.
  box('green', 2.6, .1, 1.4, -11.8, .05, 16.2);
  add('green', transform(new THREE.BoxGeometry(1.4, .12, .9).rotateY(.4).rotateZ(.12).translate(-12.8, .14, 16.7)));
  add('green', transform(new THREE.BoxGeometry(.9, .08, .6).rotateY(-.5).translate(-11, .12, 15.7)));
  add('dark', transform(new THREE.TorusGeometry(.22, .03, 5, 12).rotateX(Math.PI / 2).translate(-15.5, .04, 15.2)));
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
