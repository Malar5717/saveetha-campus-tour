import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './rng.js';
import { createTurnstile, ROTOR, STEP, WING_COUNT } from './turnstile.js';
import { earthTexture, plasterTexture, blockTexture, weaveTexture, fabricTexture } from './canteen-textures.js';

// Construction yard between the Engineering Canteen gate, the college's south-west
// corner and Tree Canteen, as filmed on 15 Dec 2026 (#54). Coordinates are canteen
// local metres: x along the shop row, z from the counters toward the college.
// The college's rear corner tower spans x -14.2 to -4.3 from z 20.2, and Tree Canteen begins near z 30.
// All sizes are estimates read from handheld video.
// The gate line runs from Cassandra (x -15.1) west to the shed corner: a full-height
// turnstile, the sliding leaf, a second turnstile, then a tall fixed bar panel.
// The leaf's top rail is about 2.15 m and its spears stand about 0.4 m above it.
export const GATE = { x: -18.6, z: 7.5, w: 4, h: 2.15, spike: .4 };
// Turnstile centres along the gate line; each cage is 1.5 m wide.
export const TURNSTILES = [-15.85, -21.4];
const CAGE = { half: .75, h: 2.25 };
// The yard steps around the back of Cassandra at x -15.3 up to z 11.
export const YARD = { x0: -45, x1: -8, z0: -2, z1: 30, notch: { x: -15.3, z: 11 } };
// The shed's south end meets the gate line; its rolling shutter faces the canteen.
export const SHED = { x: -28, z: 16.7, w: 9, d: 18, h: 3.9 };
const SAND_Y = .07;
const HEAPS = [
  [-17, 24.6, 2.6, 1.5, 22], [-16.6, 20.9, 1.3, .8, 8],
  [-15.7, 28.3, 1.1, .7, 7], [-17.6, 28.6, 1.2, .6, 6],
];
const SCAFFOLD = { x0: -14.1, x1: -4.3, z: 19.3, h: 26.4, bay: 1.8, lift: 2 };
const BEAMS = (() => {
  const random = rng(5406);
  return Array.from({ length: 5 }, (_, i) => ({
    len: 3 + random() * 2.5, x: -13.6 + random() * 1.5, z: 14.8 + i * .35,
    y: .08 + .1 * (i % 2), yaw: (random() - .5) * .5, tilt: i === 4 ? .35 : 0,
  }));
})();
const STACK = { x: -9.8, z: 15.6, len: 3.8 };
const NETS = [[-21.6, 14.2, 2.8, 1.7, .3, 0], [-22.3, 15.9, 1.6, 1, -.5, 2], [-20.5, 13.2, 1.1, .8, .9, 4]];
const COIL = { x: -15.5, z: 15.2 };
const TONES = [0x8a5a48, 0x9a6a4c, 0x80807a, 0x7a4a3a, 0xa07a5a, 0x6e6a64, 0x9a9488];

const tint = (g, color) => {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};

// Black powder-coat steel, rubble and netting are built here, not in the shared set.
function materials(mats) {
  const std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
  mats.iron = std({ color: 0x1f201e, roughness: .84, metalness: .08 });
  mats.scaffold = std({ color: 0x7e4b36, roughness: .72, metalness: .18 });
  mats.site = std({ vertexColors: true, roughness: .96 });
  mats.netting = std({ map: fabricTexture(), vertexColors: true, roughness: 1 });
  mats.net = std({ map: weaveTexture(), alphaTest: .45, vertexColors: true, roughness: .95 });
  mats.plaster = std({ map: plasterTexture(SHED.h), roughness: .92 });
  mats.blockwork = std({ map: blockTexture(SCAFFOLD.x1 - SCAFFOLD.x0, SCAFFOLD.h - 1), roughness: .95 });
}

// One closed sliding leaf on a ground track: heavy frame, square wire mesh, zigzag
// braces, spear tips, a padlock hasp and a fixed bar panel on its west side.
// Sizes are estimates.
function gate({ box, tube, add, transform, obstacle }) {
  const { x, z, w, h, spike } = GATE, left = x - w / 2, right = x + w / 2, mid = h * .42;
  // Posts, then top, middle and bottom rails of about 60 mm square tube.
  for (const px of [left - .08, right + .08]) {
    box('iron', .14, h + spike + .1, .14, px, (h + spike + .1) / 2, z);
    box('steel', .24, .012, .24, px, .006, z);
  }
  for (const y of [.2, mid, h - .04]) box('iron', w, .07, .06, x, y, z);
  for (const px of [left + .03, right - .03, x]) box('iron', .06, h - .2, .06, px, (h + .2) / 2, z);
  // Wire mesh about 100 mm square, set just behind the frame.
  for (let u = .1; u < w; u += .1) box('iron', .01, h - .25, .01, left + u, (h + .2) / 2, z + .03);
  for (let y = .3; y < h - .05; y += .1) box('iron', w, .01, .01, x, y, z + .03);
  // Zigzag braces: in each half the bays climb one way, then fall back.
  const bays = 10;
  for (const [y0, y1] of [[.2, mid - .035], [mid + .035, h - .04]]) {
    for (let i = 0; i < bays; i++) {
      const x0 = left + i * w / bays, x1 = x0 + w / bays;
      tube('iron', [x0, i % 2 ? y1 : y0, z - .02], [x1, i % 2 ? y0 : y1, z - .02], .014);
    }
  }
  // Spear-tipped bars standing about 0.4 m above the top rail.
  const tip = new THREE.ConeGeometry(.03, .12, 4);
  for (let u = .1; u < w; u += .15) {
    box('iron', .02, spike, .02, left + u, h + spike / 2, z);
    add('iron', transform(tip.clone().translate(left + u, h + spike + .06, z)));
  }
  // Padlock hasp on the closing edge, as in the close photo of the leaf.
  box('steel', .03, .14, .09, right - .02, h * .5, z - .05);
  box('steel', .05, .09, .04, right - .02, h * .5 - .13, z - .1);
  // Tall fixed bar panel from the west turnstile to the shed, level with the spear tips.
  const bars = (x0, x1, top) => {
    for (let fx = x0 + .06; fx < x1; fx += .13) box('iron', .025, top, .025, fx, top / 2, z);
    for (const y of [.15, top - .25]) box('iron', x1 - x0, .05, .05, (x0 + x1) / 2, y, z);
    box('iron', .1, top + .05, .1, x0, (top + .05) / 2, z);
    obstacle((x0 + x1) / 2, z, x1 - x0, .1);
  };
  bars(SHED.x + SHED.w / 2, TURNSTILES[1] - CAGE.half, h + spike);
  // Track runs west so the leaf can slide clear, with two wheels under each end.
  box('steel', w * 2, .04, .08, x - w * .5, .02, z);
  const wheel = new THREE.CylinderGeometry(.06, .06, .04, 10).rotateX(Math.PI / 2);
  for (const dx of [-w / 2 + .35, w / 2 - .35]) {
    box('iron', .22, .06, .1, x + dx, .13, z);
    for (const wx of [-.07, .07]) add('steel', transform(wheel.clone().translate(x + dx + wx, .07, z)));
  }
  wheel.dispose();
  tip.dispose();
  obstacle(x, z, w + .1, .2);
}

// Full-height turnstile in a barred cage. Footage shows an open top frame with a small
// hub block, vertical bars at about 0.11 m pitch, curved side panels and fine wire
// mesh on the lower 1.2 m of the outer panel (which panel is inferred from 727_t48).
// Fixed panels stand either side of the rotor. Walkers use the pockets between them.
// Wings are flat panels of vertical bars; src/turnstile.js turns the rotor mesh.
// Both cages turn half a revolution, so the open pocket is on the west. Cage 1's pocket
// and mesh face the leaf, as the man leaves it in 727_t48, 727_t54 and 727_pass. Cage 2's
// orientation is unverified. The east half is a fixed comb of flat bars the wings pass between.
function turnstile(cx, { add, box, transform, world, scene, mats, angle }) {
  const { z } = GATE, { h } = CAGE, { wall: R, wallHalf: W, wingLength } = ROTOR;
  const bar = .035, pitch = .12, rail = .045;
  const at = (a, r = R) => [cx + r * Math.cos(a), z + r * Math.sin(a)];
  const post = (x, zz) => {
    box('iron', .07, h, .07, x, h / 2, zz);
    box('steel', .2, .012, .2, x, .006, zz);
  };
  const chord = ([x0, z0], [x1, z1], y) => {
    const dx = x1 - x0, dz = z1 - z0;
    add('iron', transform(new THREE.BoxGeometry(Math.hypot(dx, dz) + .02, rail, rail)
      .rotateY(-Math.atan2(dz, dx)).translate((x0 + x1) / 2, y, (z0 + z1) / 2)));
  };
  for (const mid of [0, Math.PI]) {
    const count = Math.round(2 * W * R / pitch), arc = (i, n = count) => at(mid - W + 2 * W * i / n);
    for (let i = 0; i <= count; i++) {
      const [bx, bz] = arc(i);
      box('iron', bar, h - .1, bar, bx, .06 + (h - .1) / 2, bz);
    }
    for (const y of [.12, 1.12, h - .05]) for (let i = 0; i < 4; i++) chord(arc(i, 4), arc(i + 1, 4), y);
    for (const end of [0, count]) post(...arc(end));
    if (mid === Math.PI) {
      // Wire mesh about 50 mm square on the lower 1.2 m, drawn as a masked band.
      const band = new THREE.CylinderGeometry(R, R, 1.2, 28, 1, true, Math.PI / 2 - mid - W, 2 * W);
      const { uv } = band.attributes;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * W * R / .05, uv.getY(i) * 1.2 / .05);
      add('net', tint(transform(band.translate(cx, .72, z)), 0x0b0b0b));
    }
  }
  // Fixed comb on the closed (east) half, solid for walkers, with a second row of
  // flat bars set between the panel bars.
  for (let i = 0; i < 9; i++) {
    const a = -W + 2 * W * (i + .5) / 9, [bx, bz] = at(a, R - .12);
    add('iron', transform(new THREE.BoxGeometry(.014, h - .15, .06).rotateY(-a).translate(bx, .07 + (h - .15) / 2, bz)));
  }
  for (let zz = -ROTOR.combDepth; zz <= ROTOR.combDepth + .01; zz += .124) {
    box('iron', .014, h - .12, .05, cx - ROTOR.comb, .06 + (h - .12) / 2, z + zz);
  }
  chord([cx - ROTOR.comb, z - ROTOR.combDepth], [cx - ROTOR.comb, z + ROTOR.combDepth], h - .05);
  // Open top: front and back rails, a cross through the hub and a small hub block.
  for (const s of [-1, 1]) chord(at(Math.PI - s * W), at(s * W), h - .05);
  chord([cx - R, z], [cx + R, z], h - .05);
  chord([cx, z - R * Math.sin(W)], [cx, z + R * Math.sin(W)], h - .05);
  box('iron', .2, .1, .2, cx, h - .06, z);
  box('steel', .3, .012, .3, cx, .006, z);

  const parts = [new THREE.CylinderGeometry(.05, .05, h - .12, 8).translate(0, (h - .12) / 2 + .02, 0)];
  for (let k = 0; k < WING_COUNT; k++) {
    const wing = [];
    for (let t = .14; t < wingLength - .03; t += pitch) wing.push(new THREE.BoxGeometry(bar, h - .3, bar).translate(t, .08 + (h - .3) / 2, 0));
    wing.push(new THREE.BoxGeometry(.04, h - .22, .04).translate(wingLength - .02, .08 + (h - .22) / 2, 0));
    for (const y of [h - .14, h - .54, 1.1, .2]) wing.push(new THREE.BoxGeometry(wingLength - .06, .04, .03).translate((wingLength + .06) / 2, y, 0));
    for (const g of wing) parts.push(g.rotateY(-k * STEP));
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), mats.iron);
  parts.forEach((g) => g.dispose());
  const centre = world(cx, z);
  mesh.position.set(centre.x, 0, centre.z);
  mesh.castShadow = true;
  scene.add(mesh);
  return createTurnstile(centre, angle + Math.PI, mesh);
}

// Low white building with roof tanks, its front along the dirt path.
// Opening positions and ledge depths are estimated from the 15 Dec 2026 frames (metres).
function shed({ box, add, transform, obstacle }) {
  const { x, z, w, d, h } = SHED, front = x + w / 2;
  box('plaster', w, h, d, x, h / 2, z);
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
      // Depth in the dark: a lit back wall, a lintel beam, a work bench and a leaning ladder.
      box('shutter', .04, head * .62, ow * .6, front + .1, head * .38, oz);
      box('steel', .12, .14, ow, front + .1, head - .1, oz);
      box('wood', .5, .06, 1.1, front + .35, .7, oz - .2);
      box('wood', .45, .7, .05, front + .35, .35, oz - .72);
      for (const dz of [-.18, .18]) box('wood', .05, 2.2, .04, front + .3, 1.1, oz + ow * .15 + dz);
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
  const tank = new THREE.CylinderGeometry(.55, .55, 1, 12), lid = new THREE.ConeGeometry(.5, .35, 12);
  for (const dz of [-5, -3.6, 3.5]) {
    add('iron', transform(tank.clone().translate(x + 1.5, h + .98, z + dz)));
    add('iron', transform(lid.clone().translate(x + 1.5, h + 1.66, z + dz)));
    box('white', .8, .4, .8, x + 1.5, h + .6, z + dz);
  }
  tank.dispose();
  lid.dispose();
  // Rolling shutter in the south end wall, seen past the gate from the canteen.
  const south = z - d / 2, sw = 3, sx = front - 2.6;
  box('dark', sw + .2, 2.8, .1, sx, 1.4, south - .04);
  box('shutter', sw, 2.7, .08, sx, 1.35, south - .08);
  for (let y = .2; y < 2.7; y += .12) box('dark', sw, .015, .01, sx, y, south - .13);
  box('white', sw + .6, .1, .6, sx, 2.95, south - .3);
  for (const dx of [-.7, .7]) {
    box('dark', .9, .6, .08, sx + dx, 3.35, south - .04);
    box('window', .75, .45, .09, sx + dx, 3.35, south - .05);
  }
  add('shutter', transform(new THREE.CylinderGeometry(.04, .04, h, 8).translate(front - .1, h / 2, south - .06)));
  obstacle(x + .2, z, w + .4, d);
}

// Tube scaffold on the college's south-west corner, with brick and steel on the sand.
// Tube counts, heap sizes and beam lengths are estimates from handheld video.
export function buildYardWorks({ box, tube, add, transform, circles, world, obstacle }) {
  const { x0, x1, z, h, bay, lift } = SCAFFOLD;
  const random = rng(5401);
  const span = x1 - x0, mid = (x0 + x1) / 2;
  // Continuous rails at waist height block the full bay up to the blockwork.
  const front = z - 1.1, wallZ = z + .55, thickness = .2;
  const back = wallZ + thickness / 2;
  obstacle(mid, (front + back) / 2, span, back - front);
  // Outer and inner standards, ledgers every lift and wooden boards on the outer row.
  for (const row of [z, front]) {
    for (let x = x0; x <= x1 + .01; x += bay) tube('scaffold', [x, 0, row], [x, h + 1.2 + random() * 1.4, row], .024);
    for (let y = lift / 2; y <= h; y += lift / 2) tube('scaffold', [x0, y, row], [x1 + .2 + random() * .6, y, row], .024);
  }
  for (let y = lift; y <= h; y += lift) {
    box('wood', span, .04, .9, mid, y + .05, z - .55);
    // Transoms tie the two rows together at every standard.
    for (let x = x0; x <= x1 + .01; x += bay) tube('scaffold', [x, y, front], [x, y, z], .02);
  }
  // Long diagonals on the face, alternating direction every two lifts, as in the frames.
  const run = bay * 2;
  for (let y = 0; y < h - lift; y += lift) {
    const flip = (y / lift) % 2;
    for (let x = x0; x + run <= x1 + .01; x += run) {
      tube('scaffold', [flip ? x + run : x, y, front], [flip ? x : x + run, y + lift, front], .02);
    }
  }
  // Side-on braces across the depth of the corner, and a few leaning bamboo-style props.
  for (let y = 0; y < h - lift; y += lift * 3) {
    tube('scaffold', [x1, y, front], [x1, y + lift * 3, z], .02);
    tube('scaffold', [x0, y + lift * 3, front], [x0, y, z], .02);
  }
  for (let i = 0; i < 5; i++) {
    const x = x0 + .6 + i * 2.1 + random() * .5;
    const foot = z - 2.4, radius = .045;
    tube('wood', [x, 0, foot], [x + .2, 5 + random() * 4, front], radius);
    circles.push({ ...world(x, foot), r: radius });
  }
  // Loose tube ends and uneven standards sticking out at the top.
  for (let i = 0; i < 6; i++) {
    const y = h - random() * 6, x = x0 + random() * span;
    tube('scaffold', [x, y, front], [x + (random() - .5) * .5, y + .3, front - .8 - random() * 1.2], .02);
  }
  // Transom ends stand about a metre past the outer face on every other lift.
  for (let y = lift * 2; y <= h; y += lift * 2) {
    for (let x = x0; x <= x1 + .01; x += bay) tube('scaffold', [x, y, front], [x, y, z - 2.1], .02);
  }
  // The bare blockwork of the new section behind the tubes, with rebar and a safety net.
  box('blockwork', span, h - 1, thickness, mid, (h - 1) / 2, wallZ);
  for (let x = x0 + .2; x < x1; x += .45 + random() * .4) {
    tube('scaffold', [x, h - 1, z + .5], [x, h - .1 + random() * .9, z + .5], .008);
  }
  const skirt = new THREE.PlaneGeometry(span + 1, 4, 30, 8);
  const sp = skirt.attributes.position, su = skirt.attributes.uv;
  for (let v = 0; v < sp.count; v++) {
    sp.setZ(v, .25 * Math.sin(sp.getX(v) * 1.7) * (1 + sp.getY(v) / 4));
    su.setXY(v, su.getX(v) * (span + 1) * 8, su.getY(v) * 32);
  }
  skirt.computeVertexNormals();
  add('net', tint(transform(skirt.translate(mid + .3, h - 1.4, z - 1.25)), 0x2f8a3a));

  // Heaps of broken brick and concrete: a dusty grey core under many angular pieces,
  // each up to about 0.3 m with its own tone. Kept east of x -19 so the trodden path at
  // x -21 stays clear.
  const dust = new THREE.ConeGeometry(1, 1, 9, 1, true);
  const tone = new THREE.Color(), grey = [0x8a8780, 0x77736c, 0xa09a8e];
  const shard = (x, y, z, size) => {
    const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, seed = random() * 9;
    for (let v = 0; v < p.count; v++) {
      const j = .72 + .5 * Math.abs(Math.sin(p.getX(v) * 12.9 + p.getY(v) * 78.2 + p.getZ(v) * 37.7 + seed));
      p.setXYZ(v, p.getX(v) * j, p.getY(v) * j, p.getZ(v) * j);
    }
    g.scale(size * (1 + random()), size * (.35 + .5 * random()), size * (.6 + .7 * random()));
    g.rotateX(random() * 6.3).rotateY(random() * 6.3).rotateZ(random() * 6.3).translate(x, y, z);
    g.computeVertexNormals();
    const base = random() < .3 ? grey[Math.floor(random() * grey.length)] : TONES[Math.floor(random() * TONES.length)];
    const colors = new Float32Array(p.count * 3);
    for (let v = 0; v < p.count; v += 3) {
      tone.set(base).multiplyScalar(.7 + .45 * random());
      for (let k = 0; k < 3; k++) tone.toArray(colors, (v + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    add('site', transform(g));
  };
  const heap = (cx, cz, r, ph, lumps) => {
    const core = dust.clone().scale(r * 1.05, ph * .7, r * .85).translate(cx, ph * .35, cz);
    add('site', tint(transform(core.toNonIndexed()), 0x8a8478));
    for (let i = 0; i < lumps * 16; i++) {
      const a = random() * Math.PI * 2, d = Math.sqrt(random()) * r * .98;
      const top = ph * .75 * Math.max(0, 1 - (d / (r * 1.05)) ** 1.6);
      shard(cx + Math.cos(a) * d, top * .9 + .04 + random() * .1, cz + Math.sin(a) * d * .8, .07 + random() ** 2 * .18);
    }
    // Several circles follow the heap so the walker climbs gradually, not onto one disc.
    circles.push({ ...world(cx, cz), r: r * .7, maxY: ph * .9 });
    for (const [dx, dz] of [[-.55, .2], [.55, -.15]]) {
      circles.push({ ...world(cx + dx * r, cz + dz * r), r: r * .35, maxY: ph * .55 });
    }
  };
  for (const pile of HEAPS) heap(...pile);
  dust.dispose();
  // Scattered brick and paver chips spreading toward the path edge.
  for (let i = 0; i < 40; i++) shard(-19.2 + random() * 8.5, SAND_Y + .02, 18.5 + random() * 8, .04 + random() * .06);

  // Loose I-beams lying in the sand, and a bound stack of beams near the gate side.
  for (const { len, x, y, z: depth, yaw, tilt } of BEAMS) {
    for (const offset of [-.065, 0, .065]) {
      const beam = new THREE.BoxGeometry(len, offset ? .018 : .12, offset ? .14 : .018);
      beam.translate(0, offset, 0).rotateZ(tilt).rotateY(yaw);
      add('iron', transform(beam.translate(x, SAND_Y + y + len * Math.sin(tilt) / 2, depth)));
    }
  }
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4 - r; c++) box('iron', .05, .1, STACK.len, STACK.x + c * .06 + r * .03, SAND_Y + .05 + r * .1, STACK.z);
  }
  // Green safety net lying crumpled in thick folds, with a yellow edge.
  const green = new THREE.Color(0x2f8f45), yellow = new THREE.Color(0xd8bb2a);
  for (const [x, depth, w, d, yaw, phase] of NETS) {
    const nx = 26, nz = 14, net = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);
    const { position, uv } = net.attributes, colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const px = position.getX(i), pz = position.getZ(i);
      const fold = .1 * Math.abs(Math.sin(px * 5.2 + pz * 2.1 + phase)) + .09 * Math.abs(Math.sin(px * 2.3 - pz * 6.1 + phase * 2)) + .05 * Math.sin(px * 11 + pz * 9);
      position.setY(i, .04 + fold);
      uv.setXY(i, uv.getX(i) * w * 20, uv.getY(i) * d * 20);
      const col = i % (nx + 1), row = Math.floor(i / (nx + 1));
      const edge = col === 0 || col === nx || row === 0 || row === nz;
      tone.copy(edge ? yellow : green).multiplyScalar(edge ? 1 : .55 + 3 * fold);
      tone.toArray(colors, i * 3);
    }
    net.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    net.computeVertexNormals();
    add('netting', transform(net.rotateY(yaw).translate(x, SAND_Y, depth)));
  }
  // A coil about 0.7 m across and 0.5 m tall, wound in layers.
  for (let i = 0; i < 6; i++) {
    const loop = new THREE.TorusGeometry(.3 - .008 * i, .05, 6, 18).rotateX(Math.PI / 2);
    add('iron', transform(loop.translate(COIL.x, SAND_Y + .05 + .085 * i, COIL.z)));
  }
  // Plywood sheet on the sand and a wooden chair at the shed door.
  box('wood', 1.2, .02, .8, -18.2, SAND_Y + .01, 15.6);
  const chair = SHED.x + SHED.w / 2 + .75, chairZ = SHED.z + 1.6;
  box('wood', .45, .04, .45, chair, .46, chairZ);
  box('wood', .04, .5, .45, chair + .22, .72, chairZ);
  for (const dx of [-.2, .2]) for (const dz of [-.2, .2]) box('wood', .04, .44, .04, chair + dx, .22, chairZ + dz);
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
  const marks = HEAPS.map(([x, z, r]) => [x, z, r, r * .8, 0, .55]);
  for (const { x, z, len, yaw } of BEAMS) marks.push([x, z, len / 2, .16, -yaw, .65]);
  marks.push([STACK.x + .22, STACK.z, .5, STACK.len / 2, 0, .6]);
  const trodden = { x0: TURNSTILES[1], z0: GATE.z, x: -21, zc: 10, zEnd: 16 };
  const map = earthTexture(YARD, { trodden, heaps: HEAPS, marks });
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
  materials(ctx.mats);
  gate(ctx);
  const turnstiles = TURNSTILES.map((cx) => turnstile(cx, ctx));
  shed(ctx);
  buildYardWorks(ctx);
  ctx.scene.add(sand(ctx));
  return turnstiles;
}
