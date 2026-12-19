import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './rng.js';

// Construction yard between the Engineering Canteen gate, the college's south-west
// corner and Tree Canteen, as filmed on 15 Dec 2026 (#54). Coordinates are canteen
// local metres: x along the shop row, z from the counters toward the college.
// The college's west face stands at x -19 from z 29 and Tree Canteen begins near z 30.
// All sizes are estimates read from handheld video.
// The gate line runs from Cassandra (x -15.1) west to the shed corner: a full-height
// turnstile, the sliding leaf, a second turnstile, then a tall fixed bar panel.
export const GATE = { x: -18.6, z: 7.5, w: 4, h: 1.9, spike: .45 };
// Turnstile centres along the gate line; each cage is 1.5 m wide.
export const TURNSTILES = [-15.85, -21.4];
const CAGE = { half: .75, r: .68, h: 2.3, wings: 3 };
// The yard steps around the back of Cassandra at x -15.3 up to z 11.
export const YARD = { x0: -45, x1: -8, z0: -2, z1: 30, notch: { x: -15.3, z: 11 } };
// The shed's south end meets the gate line; its rolling shutter faces the canteen.
export const SHED = { x: -28, z: 16.7, w: 9, d: 18, h: 3.9 };
const SAND_Y = .07;
const HEAPS = [
  [-14.2, 23.6, 2.6, 1.5, 22], [-17.4, 21.2, 1.3, .8, 8],
  [-11.6, 20.4, 1.1, .7, 7], [-12.2, 26.4, 1.2, .6, 6],
];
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
  // Tall fixed bar panel from the west turnstile to the shed, about 2.35 m.
  const bars = (x0, x1, top) => {
    for (let fx = x0 + .06; fx < x1; fx += .13) box('dark', .025, top, .025, fx, top / 2, z);
    for (const y of [.15, top - .25]) box('dark', x1 - x0, .05, .05, (x0 + x1) / 2, y, z);
    box('dark', .1, top + .05, .1, x0, (top + .05) / 2, z);
    obstacle((x0 + x1) / 2, z, x1 - x0, .1);
  };
  bars(SHED.x + SHED.w / 2, TURNSTILES[1] - CAGE.half, h + spike);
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

// Full-height turnstile: a roofed cage with curved bar combs on both sides of
// a rotor of three barred wings. The rotor gap lets walkers through along z.
function turnstile(cx, { box, circles, world, scene, mats, angle }) {
  const { z } = GATE, { half, r, h, wings } = CAGE;
  for (const dx of [-half, half]) box('dark', .08, h, .08, cx + dx, h / 2, z);
  box('dark', half * 2 + .1, .08, r * 2 + .3, cx, h, z);
  // Comb arcs on the east and west sides, opposite the open passage ends.
  for (const side of [-1, 1]) {
    for (let a = -.9; a <= .9; a += .18) {
      const bx = cx + side * (r + .06) * Math.cos(a), bz = z + (r + .06) * Math.sin(a);
      box('dark', .025, h - .1, .025, bx, (h - .1) / 2, bz);
      circles.push({ ...world(bx, bz), r: .05 });
    }
  }
  const rotor = [];
  rotor.push(new THREE.CylinderGeometry(.05, .05, h - .15, 8).translate(0, (h - .15) / 2, 0));
  for (let i = 0; i < wings; i++) {
    const a = i * Math.PI * 2 / wings;
    for (let y = .25; y < h - .2; y += .15) {
      const arm = new THREE.BoxGeometry(r - .06, .025, .025).translate((r - .06) / 2 + .05, y, 0);
      rotor.push(arm.rotateY(a));
    }
  }
  const geometry = mergeGeometries(rotor);
  rotor.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(geometry, mats.dark);
  const centre = world(cx, z);
  mesh.position.set(centre.x, 0, centre.z);
  mesh.rotation.y = -angle;
  mesh.castShadow = true;
  scene.add(mesh);
  return turnstileDrive(mesh, centre, angle);
}

// Animate one wing per crossing. This models passage, not a measured motor speed.
export function turnstileDrive(mesh, centre, angle) {
  const { half, r, wings } = CAGE;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const travel = (x, z) => THREE.MathUtils.clamp((z - centre.z) * cos - (x - centre.x) * sin, -r, r);
  const radiansPerMetre = Math.PI / (wings * r);
  return (fromX, fromZ, pos) => {
    const lateral = (pos.x - centre.x) * cos + (pos.z - centre.z) * sin;
    if (Math.abs(lateral) >= half) return;
    mesh.rotation.y += (travel(pos.x, pos.z) - travel(fromX, fromZ)) * radiansPerMetre;
  };
}

// Low white building with roof tanks, its front along the dirt path.
// Opening positions and ledge depths are estimated from the 15 Dec 2026 frames (metres).
function shed({ box, add, transform, obstacle }) {
  const { x, z, w, d, h } = SHED, front = x + w / 2;
  box('white', w, h, d, x, h / 2, z);
  // Flat roof slab with a low parapet.
  box('white', w + .5, .18, d + .5, x, h + .09, z);
  box('white', .2, .4, d + .5, front + .15, h + .38, z);
  box('white', .2, .4, d + .5, x - w / 2 - .15, h + .38, z);
  for (const s of [-1, 1]) box('white', w + .5, .4, .2, x, h + .38, z + s * (d / 2 + .15));
  // Deep fascia hanging .55 m below the front eave.
  box('white', .5, .55, d + .5, front + .2, h - .27, z);
  box('white', .1, .35, d, front + .05, .17, z);
  // Openings along the front: [offset from shed centre along z, width, kind].
  const openings = [[-7.2, 1.8, 'window'], [-4.2, 2.4, 'shutter'], [-1.2, 2.4, 'bay'],
    [1.6, 1, 'door'], [4, 1.8, 'window'], [7, 1.8, 'window']];
  for (const [dz, ow, kind] of openings) {
    const oz = z + dz, head = kind === 'window' ? 2.5 : 2.6, sill = kind === 'window' ? 1 : 0;
    // Sunshade chajja: a slab projecting about .6 m, wider than the opening.
    box('white', .6, .1, ow + .5, front + .3, head + .15, oz);
    if (kind === 'window') {
      const mid = (head + sill) / 2, tall = head - sill;
      box('dark', .08, tall, ow, front + .04, mid, oz);
      box('window', .09, tall - .2, ow - .2, front + .045, mid, oz);
      for (let u = -ow / 2 + .15; u < ow / 2; u += .15) box('dark', .03, tall - .2, .02, front + .1, mid, oz + u);
      for (const y of [sill + .6, sill + 1.1]) box('dark', .03, .02, ow - .2, front + .1, y, oz);
      box('white', .25, .08, ow + .3, front + .12, sill - .04, oz);
    } else if (kind === 'shutter') {
      box('dark', .1, head, ow + .2, front + .04, head / 2, oz);
      box('shutter', .08, head - .1, ow, front + .08, (head - .1) / 2, oz);
      for (let y = .2; y < head - .1; y += .12) box('dark', .01, .015, ow, front + .13, y, oz);
    } else if (kind === 'bay') {
      // Open dark bay beside a rough masonry pier, as in the path-side frames.
      box('dark', .1, head, ow, front + .04, head / 2, oz);
      box('wall', .3, head, .35, front + .15, head / 2, oz + ow / 2 + .17);
    } else {
      box('dark', .1, head - .1, ow + .2, front + .04, (head - .1) / 2, oz);
      box('blue', .08, head - .3, ow - .1, front + .08, (head - .3) / 2, oz);
      box('wall', .7, .15, ow + .4, front + .35, .075, oz);
      box('wall', .4, .3, ow + .4, front + .2, .15, oz);
    }
  }
  // Small projecting slab ledge between the bay and the door.
  box('white', .5, .1, .9, front + .25, 2.1, z + .2);
  // Roof tanks on low stands.
  const tank = new THREE.CylinderGeometry(.55, .55, 1, 10);
  for (const dz of [-5, -3.6, 3.5]) {
    add('dark', transform(tank.clone().translate(x + 1.5, h + .98, z + dz)));
    box('white', .8, .4, .8, x + 1.5, h + .6, z + dz);
  }
  tank.dispose();
  // Rolling shutter in the south end wall, seen past the gate from the canteen.
  const south = z - d / 2, sw = 3, sx = front - 2.6;
  box('dark', sw + .2, 2.8, .1, sx, 1.4, south - .04);
  box('shutter', sw, 2.7, .08, sx, 1.35, south - .08);
  for (let y = .2; y < 2.7; y += .12) box('dark', sw, .015, .01, sx, y, south - .13);
  box('white', sw + .6, .1, .6, sx, 2.95, south - .3);
  obstacle(x + .2, z, w + .4, d);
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
  for (const pile of HEAPS) heap(...pile);
  lump.dispose();
  // Scattered brick and paver chips spreading toward the path edge.
  for (let i = 0; i < 40; i++) {
    const x = -19.2 + random() * 8.5, zz = 18.5 + random() * 8, s = .1 + random() * .12;
    add('brick', transform(new THREE.BoxGeometry(s * 1.8, s * .6, s).rotateY(random() * 3).translate(x, SAND_Y + s * .3, zz).toNonIndexed()));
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
  // Flat broken pieces alongside the beams in the 15 Dec view from the gate.
  const debris = rng(5405);
  for (let i = 0; i < 19; i++) {
    const slab = i < 7;
    const width = slab ? .35 + debris() * .5 : .12 + debris() * .18;
    const height = slab ? .045 : .025;
    const piece = new THREE.BoxGeometry(width, height, width * (.5 + .35 * debris()));
    piece.rotateY(debris() * Math.PI);
    piece.translate(-13.5 + debris() * 3.2, SAND_Y + height / 2, 14.5 + debris() * 4.8);
    add(slab ? 'wall' : 'block', transform(piece));
  }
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
  // Brick-dust halos spreading outward from the heap centres onto the surrounding sand.
  const dustRng = rng(5403);
  ctx.filter = 'blur(5px)';
  for (const [hx, hz, hr] of HEAPS) {
    for (let i = 0; i < 20; i++) {
      const a = dustRng() * Math.PI * 2, d = hr * (.6 + dustRng() * 1.3);
      const [dpx, dpz] = px(hx + Math.cos(a) * d, hz + Math.sin(a) * d);
      ctx.fillStyle = `rgba(160,88,42,${(.07 + dustRng() * .09).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dpx, dpz, 3 + dustRng() * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.filter = 'none';
  // A soft transition keeps the worn strip from looking like a painted line.
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...px(GATE.x, GATE.z));
  ctx.quadraticCurveTo(...px(-21, 10), ...px(-21, 16));
  ctx.lineTo(...px(-21, z1));
  ctx.filter = 'blur(9px)';
  ctx.strokeStyle = 'rgba(130,90,55,.24)';
  ctx.lineWidth = 4 * s;
  ctx.stroke();
  ctx.filter = 'blur(5px)';
  ctx.strokeStyle = 'rgba(220,184,132,.32)';
  ctx.lineWidth = 2.3 * s;
  ctx.stroke();
  ctx.filter = 'none';
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const { notch } = YARD;
  const outline = [[x0, z0], [notch.x, z0], [notch.x, notch.z], [x1, notch.z], [x1, z1], [x0, z1]];
  // Shape y holds -z so the tilt leaves the face pointing up.
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, SAND_Y, 0);
  const { position, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getX(i) - x0) / w, 1 - (position.getZ(i) - z0) / d);
  transform(g);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: .96 }));
  mesh.receiveShadow = true;
  return mesh;
}

export function buildCanteenWorks(ctx) {
  gate(ctx);
  const turnstiles = TURNSTILES.map((cx) => turnstile(cx, ctx));
  shed(ctx);
  works(ctx);
  ctx.scene.add(sand(ctx));
  return turnstiles;
}
