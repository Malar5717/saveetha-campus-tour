import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SEC_CAR_WHEELS } from './site.js';
import { cockpit } from './cockpit.js';
import { makeCanvas, canvasTexture } from './textures.js';
import { curve, spread, skin, smoothSeams, loft, pipe, turned, Parts, lacquer, fittingsMaterial, RUBBER, PLASTIC, GLOSS, CHROME, ALLOY } from './loft.js';

// Two generic shapes of the kind parked on campus: a hatchback and a small
// saloon. Local +Z is the front and all sizes are metres.
const WHEEL = 0.312, ARCH = 0.352, AXLE = SEC_CAR_WHEELS.halfWheelbase, TRACK = SEC_CAR_WHEELS.halfTrack - 0.075;
const SHAPES = {
  hatch: {
    half: 1.96,
    top: [[-1.96, 0.98], [-1.9, 1.03], [-1.68, 1.29], [-1.52, 1.44], [-1.2, 1.5], [-0.5, 1.53], [0, 1.505], [0.3, 1.43], [0.68, 1.21], [1.03, 1.0], [1.12, 0.968], [1.5, 0.905], [1.8, 0.81], [1.96, 0.72]],
    rearGlass: [-1.86, -1.55], front: [0.3, 1.01], side: [-1.44, 0.88], posts: [-1.03, -0.13],
  },
  saloon: {
    half: 2.02,
    top: [[-2.02, 0.97], [-1.95, 1.0], [-1.6, 1.035], [-1.46, 1.06], [-1.15, 1.25], [-0.86, 1.41], [-0.5, 1.475], [-0.1, 1.475], [0.25, 1.41], [0.65, 1.2], [1.02, 0.99], [1.12, 0.958], [1.55, 0.89], [1.86, 0.8], [2.02, 0.71]],
    rearGlass: [-1.43, -0.9], front: [0.24, 1.0], side: [-1.18, 0.86], posts: [-0.98, -0.1],
  },
};
// Rows across the body, from sill to roof centre line, and their mesh density.
const DENSITY = { near: { cross: [2, 3, 3, 2, 5, 3, 3], along: 58, rings: 7, tyre: 28 }, far: { cross: [1, 1, 1, 1, 2, 1, 1], along: 22, rings: 3, tyre: 12 } };

function sections(shape) {
  const H = shape.half, top = curve(shape.top);
  const belt = curve([[-H, 0.93], [-1.2, 0.945], [0, 0.905], [1, 0.865], [H, 0.65]]);
  const width = curve([[-H, 0.735], [-1.8, 0.81], [-1.35, 0.858], [-0.6, 0.86], [0.6, 0.86], [1.34, 0.862], [1.72, 0.83], [H, 0.7]]);
  const sill = curve([[-H, 0.31], [-1.7, 0.25], [-1, 0.2], [1, 0.2], [1.7, 0.21], [H, 0.24]]);
  return (z) => {
    const w = width(z), t = top(z), b = Math.min(belt(z), t - 0.045), s = sill(z);
    // How much of the cabin stands above the waist line here.
    const g = THREE.MathUtils.smoothstep(t - belt(z), 0.05, 0.5), mix = THREE.MathUtils.lerp;
    return [
      [w * 0.9, s], [w * 0.975, s + 0.12], [w, 0.55], [w * 0.985, b - 0.07], [w * 0.95, b],
      [mix(w * 0.83, 0.6, g), t - mix(0.022, 0.062, g)], [mix(w * 0.5, 0.42, g), t - mix(0.006, 0.014, g)], [0, t],
    ];
  };
}

// Texture sheet: the unwrapped side and roof on top, both ends below.
const SHEET = [2048, 1024];
const endUv = (x, y, rear) => [((rear ? -x : x) + 1) / 4 + (rear ? 0.5 : 0), Math.min(0.498, Math.max(0.002, (y - 0.12) / 2))];

function bodyShell(shape, density) {
  const at = sections(shape), H = shape.half, half = [];
  for (let i = 0; i <= density.along; i++) {
    const t = i / density.along * 2 - 1;
    // More rows near both ends, where the plan curves in.
    const z = H * (t * 0.72 + 0.28 * Math.sin(t * Math.PI / 2));
    half.push([z, spread(at(z), density.cross)]);
  }
  const parts = [];
  for (const side of [1, -1]) {
    parts.push(skin(half.map(([z, row]) => row.map(([x, y]) => [side * x, y, z])),
      (i, j, p) => [(p[2] / H + 1) / 2, 0.5 + 0.5 * half[0][1][Math.round(j * (half[0][1].length - 1))][2]], side > 0));
  }
  // Each end closes with a rounded cushion that starts on the last section.
  for (const rear of [false, true]) {
    const row = half[rear ? 0 : half.length - 1][1], z = rear ? -H : H, depth = rear ? 0.085 : 0.115;
    const loop = [...row.map(([x, y]) => [x, y]), ...row.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
    loop.push(loop[0]);
    const cy = 0.5, rows = [];
    for (let k = 0; k <= density.rings; k++) {
      const r = Math.sin((1 - k / density.rings) * Math.PI / 2), bulge = depth * (1 - r ** 5) ** 0.5;
      rows.push(loop.map(([x, y]) => [x * r, cy + (y - cy) * r, z + (rear ? -bulge : bulge)]));
    }
    parts.push(skin(rows, (i, j, p) => endUv(p[0], p[1], rear), !rear));
  }
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  smoothSeams(g);
  return g;
}

// Paints glass, shut lines, lamps, grille and plates onto the shell.
function carPaint(shape, hatch) {
  const [W, Hpx] = SHEET, c = makeCanvas(W, Hpx), f = makeCanvas(W / 2, Hpx / 2);
  const ctx = c.getContext('2d'), fin = f.getContext('2d');
  fin.scale(0.5, 0.5);
  const both = (draw, colour, finish) => { ctx.fillStyle = colour; draw(ctx); if (finish) { fin.fillStyle = finish; draw(fin); } };
  // Finish colours: red lacquer, green roughness, blue body colour.
  const PAINT = 'rgb(255,110,255)', GLASS = 'rgb(255,14,0)', BLACK = 'rgb(0,150,0)', LAMP = 'rgb(255,40,0)', PLATE = 'rgb(40,130,0)';
  both((k) => k.fillRect(0, 0, W, Hpx), '#ffffff', PAINT);
  const H = shape.half, at = sections(shape), fx = (z) => (z / H + 1) / 2 * W;
  // v runs in cross-section units, 0 at the sill and 7 at the roof centre.
  const fy = (s) => Hpx / 2 * (1 - s / 7);
  const rowAt = (z, y) => { const q = at(z); for (let i = 0; i < 7; i++) if (y <= q[i + 1][1]) return i + Math.max(0, (y - q[i][1]) / (q[i + 1][1] - q[i][1])); return 7; };
  const poly = (pts) => (k) => { k.beginPath(); for (const [x, y] of pts) k.lineTo(x, y); k.closePath(); k.fill(); };

  // Windscreen and rear glass, with a black printed border.
  for (const [a, b] of [shape.front, shape.rearGlass]) {
    both((k) => k.fillRect(fx(a), 0, fx(b) - fx(a), fy(5.12)), '#0b0d0e', BLACK);
    both((k) => k.fillRect(fx(a) + 7, 0, fx(b) - fx(a) - 14, fy(5.3)), '#1a2326', GLASS);
  }
  // Side glass between the waist line and the roof rail.
  const [z0, z1] = shape.side;
  const glass = (a, b, inset = 0) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) pts.push([fx(a + (b - a) * i / 12), fy(4.12 + inset)]);
    for (let i = 12; i >= 0; i--) pts.push([fx(a + (b - a) * i / 12), fy(4.86 - inset)]);
    return poly(pts);
  };
  both(glass(z0 - 0.03, z1 + 0.05, -0.05), '#0c0e0f', BLACK);
  const cuts = [z0, ...shape.posts, z1];
  for (let i = 0; i + 1 < cuts.length; i++) both(glass(cuts[i] + 0.035, cuts[i + 1] - 0.035, 0.02), '#161e21', GLASS);
  // Chrome strip under the side glass.
  both((k) => k.fillRect(fx(z0), fy(4.09), fx(z1) - fx(z0), 4), '#a9adb0', LAMP);

  // Shut lines: a dark gap with a lit lower edge.
  const line = (pts, w = 3.2) => {
    for (const [dx, colour, width] of [[1.8, 'rgba(255,255,255,.55)', 2], [0, 'rgba(12,13,14,.88)', w]]) {
      ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath();
      pts.forEach(([z, s]) => ctx.lineTo(fx(z) + dx, fy(s)));
      ctx.stroke();
    }
  };
  const doors = hatch ? [[0.93, 0.98], [-0.13, -0.13], [-1.0, -0.86]] : [[0.92, 0.97], [-0.1, -0.1], [-0.98, -0.82]];
  for (const [up, down] of doors) line([[up, 4.05], [up, 3], [down, 1.6], [down, 0.62]]);
  line([[0.96, 0.62], [doors[2][1], 0.62]]);
  line([[1.05, 5], [1.05, 7]], 5);
  line([[1.05, 4.95], [1.55, 4.8], [H - 0.04, 4.6]]);
  if (hatch) line([[-1.55, 5.05], [-1.9, 4.6], [-H, 4.4]]);
  else { line([[-1.47, 5], [-1.47, 7]], 4); line([[-1.47, 4.95], [-H, 4.5]]); }
  // Fuel flap, and a soft crease along the doors.
  ctx.strokeStyle = 'rgba(12,13,14,.7)'; ctx.lineWidth = 2; ctx.strokeRect(fx(-1.42), fy(3.6), 62, 34);
  const crease = ctx.createLinearGradient(0, fy(3.1), 0, fy(2.55));
  crease.addColorStop(0, 'rgba(255,255,255,0)'); crease.addColorStop(0.45, 'rgba(255,255,255,.25)'); crease.addColorStop(0.55, 'rgba(0,0,0,.2)'); crease.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = crease; ctx.fillRect(fx(-1.75), fy(3.1), fx(1.75) - fx(-1.75), fy(2.55) - fy(3.1));

  // Black sill trim, then the wheel openings with a dark lip.
  both((k) => k.fillRect(0, fy(0.55), W, fy(0) - fy(0.55)), '#17191a', BLACK);
  for (const z of [-AXLE, AXLE]) {
    const round = (r) => { const pts = []; for (let i = 0; i <= 36; i++) { const a = i / 36 * Math.PI; pts.push([fx(z + Math.cos(a) * r), fy(rowAt(z + Math.cos(a) * r, WHEEL + Math.sin(a) * r))]); } pts.push([fx(z - r), fy(0)], [fx(z + r), fy(0)]); return poly(pts); };
    both(round(ARCH + 0.03), '#131516', BLACK);
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; round(ARCH)(ctx); ctx.globalCompositeOperation = 'source-over';
  }

  // Ends, 512 px to the metre.
  const end = (rear) => { const ox = rear ? W / 2 : 0; return { x: (v) => ox + (v + 1) * 512, y: (v) => Hpx - (v - 0.12) * 512 }; };
  const F = end(false), R = end(true);
  const shapeOn = (E, pts, s) => poly(pts.map(([x, y]) => [E.x(s * x), E.y(y)]));
  // Front: slim upper grille, wide lower intake, lamps and fog lamps.
  both(shapeOn(F, [[-0.44, 0.635], [0.44, 0.635], [0.38, 0.55], [-0.38, 0.55]], 1), '#0d0f10', BLACK);
  ctx.fillStyle = '#c9cdd0'; for (const y of [0.632, 0.592]) ctx.fillRect(F.x(-0.42), F.y(y), 0.84 * 512, 5);
  both((k) => { k.beginPath(); k.ellipse(F.x(0), F.y(0.6), 27, 19, 0, 0, 7); k.fill(); }, '#d8dbdd', LAMP);
  both(shapeOn(F, [[-0.5, 0.4], [0.5, 0.4], [0.42, 0.265], [-0.42, 0.265]], 1), '#0e1011', BLACK);
  ctx.fillStyle = '#2b2f31'; for (let y = 0.285; y < 0.39; y += 0.026) ctx.fillRect(F.x(-0.44), F.y(y), 0.88 * 512, 4);
  both((k) => k.fillRect(F.x(-0.7), F.y(0.235), 1.4 * 512, 40), '#16181a', BLACK);
  for (const s of [-1, 1]) {
    both(shapeOn(F, [[0.45, 0.6], [0.72, 0.68], [0.74, 0.56], [0.5, 0.535]], s), '#22282b', LAMP);
    for (const [x, y, r] of [[0.53, 0.575, 0.034], [0.62, 0.6, 0.04]]) {
      const g = ctx.createRadialGradient(F.x(s * x), F.y(y), 1, F.x(s * x), F.y(y), r * 512);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#cfd8dd'); g.addColorStop(0.8, '#6d777c'); g.addColorStop(1, '#d5dade');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(F.x(s * x), F.y(y), r * 512, 0, 7); ctx.fill();
    }
    both(shapeOn(F, [[0.66, 0.655], [0.725, 0.67], [0.735, 0.6], [0.68, 0.59]], s), '#d98a2e', LAMP);
    both((k) => { k.beginPath(); k.ellipse(F.x(s * 0.58), F.y(0.34), 25, 21, 0, 0, 7); k.fill(); }, '#0f1112', BLACK);
    both((k) => { k.beginPath(); k.ellipse(F.x(s * 0.58), F.y(0.34), 17, 15, 0, 0, 7); k.fill(); }, '#aab4b9', LAMP);
    // Tail lamps: red outer, clear reverse and amber turn sections.
    both(shapeOn(R, [[0.44, 0.86], [0.74, 0.9], [0.75, 0.68], [0.52, 0.7]], s), '#8f0d14', LAMP);
    both(shapeOn(R, [[0.5, 0.835], [0.6, 0.845], [0.6, 0.775], [0.53, 0.775]], s), '#e8e2dd', LAMP);
    both(shapeOn(R, [[0.62, 0.845], [0.72, 0.86], [0.72, 0.8], [0.62, 0.79]], s), '#c96f24', LAMP);
    both(shapeOn(R, [[0.5, 0.4], [0.64, 0.41], [0.64, 0.38], [0.5, 0.37]], s), '#a01018', LAMP);
  }
  both((k) => k.fillRect(R.x(-0.72), R.y(0.33), 1.44 * 512, 90), '#17191a', BLACK);
  ctx.strokeStyle = 'rgba(12,13,14,.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(R.x(-0.72), R.y(0.56)); ctx.lineTo(R.x(0.72), R.y(0.56)); ctx.stroke();
  both((k) => k.fillRect(R.x(-0.3), R.y(0.8), 0.6 * 512, 9), '#c9cdd0', LAMP);
  both((k) => { k.beginPath(); k.ellipse(R.x(0), R.y(0.87), 24, 17, 0, 0, 7); k.fill(); }, '#d8dbdd', LAMP);
  // Plates carry no characters, so no real vehicle is shown.
  for (const [E, y] of [[F, 0.485], [R, 0.74]]) {
    both((k) => k.fillRect(E.x(-0.25), E.y(y), 0.5 * 512, 54), '#e9e8e2', PLATE);
    ctx.strokeStyle = '#26282a'; ctx.lineWidth = 3; ctx.strokeRect(E.x(-0.25) + 3, E.y(y) + 3, 0.5 * 512 - 6, 48);
    ctx.fillStyle = 'rgba(40,42,45,.75)';
    for (let i = 0; i < 9; i++) if (i !== 2 && i !== 6) ctx.fillRect(E.x(-0.215) + i * 25, E.y(y) + 16, 15, 23);
  }
  // Road dust, heaviest along the sills.
  ctx.globalCompositeOperation = 'source-atop';
  for (const [y, h] of [[fy(2.2), fy(0) - fy(2.2)], [Hpx - 130, 130]]) {
    const dust = ctx.createLinearGradient(0, y, 0, y + h);
    dust.addColorStop(0, 'rgba(150,122,92,0)'); dust.addColorStop(1, 'rgba(150,122,92,.4)');
    ctx.fillStyle = dust; ctx.fillRect(0, y, W, h);
  }
  ctx.globalCompositeOperation = 'source-over';
  const map = canvasTexture(c, { repeat: false }), finish = canvasTexture(f, { repeat: false, srgb: false });
  return lacquer(map, finish, { alphaTest: 0.5, clearcoatRoughness: 0.025, shadowSide: THREE.DoubleSide });
}

function carWheel(parts, x, z, density) {
  const s = Math.sign(x), put = (g, colour, o) => parts.add(g.translate(x, WHEEL, z), colour, o);
  const flip = (g) => (s < 0 ? g.rotateY(Math.PI) : g);
  put(flip(turned([[0.2, -0.09], [0.29, -0.095], [0.306, -0.082], [0.312, -0.06], [0.312, 0.06], [0.306, 0.082], [0.285, 0.097], [0.232, 0.094], [0.222, 0.086]], density.tyre)), '#17181a', RUBBER);
  put(flip(turned([[0.222, 0.086], [0.212, 0.084], [0.205, 0.05], [0.19, -0.03], [0, -0.03]], density.tyre)), '#54585b', ALLOY);
  put(flip(turned([[0.15, 0.012], [0.15, 0], [0, 0]], density.tyre)), '#6b625a', { rough: [0.55, 0.5] });
  if (density === DENSITY.far) return put(flip(turned([[0.2, 0.05], [0.05, 0.072], [0, 0.074]], 10)), '#aeb3b6', ALLOY);
  // Five split spokes that dish towards the hub.
  for (let k = 0; k < 5; k++) for (const d of [-0.17, 0.17]) {
    const a = k / 5 * Math.PI * 2 + d;
    const spoke = loft([[0.045, 0.066, 0.03, 0.014, 3], [0.12, 0.068, 0.021, 0.012, 3], [0.21, 0.074, 0.026, 0.01, 3]].map(([r, dx, t, w, e]) => [r, 0, t, w, e]), { sides: 8, steps: 2 });
    const p = spoke.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.064 + 0.012 * p.getY(i) / 0.207);
    put(flip(spoke.rotateX(a - (d / 0.17) * 0.12)), '#b9bdc0', ALLOY);
  }
  put(flip(turned([[0.052, 0.05], [0.05, 0.078], [0.028, 0.086], [0, 0.087]], 16)), '#aeb2b5', ALLOY);
}

function carFittings(shape, density, wheels = true) {
  const parts = new Parts(), H = shape.half, near = density === DENSITY.near;
  const box = (w, h, d, x, y, z, colour, o = PLASTIC) => parts.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour, o);
  box(1.36, 0.1, 2 * H - 0.3, 0, 0.27, 0, '#0c0d0e', RUBBER);
  for (const s of [-1, 1]) for (const z of [-AXLE, AXLE]) {
    if (wheels) carWheel(parts, s * TRACK, z, density);
    // Closed liner, so no daylight shows through the wheel opening.
    const liner = new THREE.CylinderGeometry(ARCH + 0.02, ARCH + 0.02, 0.3, near ? 18 : 10, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
    const back = liner.clone(); back.index.array.reverse();
    for (const g of [liner, back]) parts.add(g.translate(s * 0.68, WHEEL, z), '#090a0a', RUBBER);
    box(0.02, 0.62, 0.8, s * 0.54, 0.42, z, '#08090a', RUBBER);
  }
  if (!near) return parts.build();
  for (const s of [-1, 1]) {
    parts.add(loft([[0.985, 0.66, 0.02, 0.035, 2.6], [1.0, 0.7, 0.085, 0.058, 2.8], [1.0, 0.76, 0.06, 0.04, 2.5]], { sides: 12, steps: 3, x: s * 0.93 }), '#1a1c1e', GLOSS);
    parts.add(new THREE.CircleGeometry(1, 28).scale(0.077, 0.049, 1).rotateY(Math.PI).translate(s * 0.93, 1.0, 0.697), '#aab7bf', CHROME);
    parts.add(pipe([[s * 0.8, 0.94, 0.74], [s * 0.88, 0.97, 0.72]], 0.018, 6), '#15171a', PLASTIC);
    for (const z of shape === SHAPES.hatch ? [0.03, -0.86] : [0.05, -0.84]) {
      parts.add(pipe([[s * 0.848, 0.775, z - 0.09], [s * 0.882, 0.78, z - 0.06], [s * 0.882, 0.78, z + 0.06], [s * 0.848, 0.775, z + 0.09]], 0.0125, 6, 8), '#c4c8cb', { rough: [0.22, 0.6] });
    }
    // Wipers rest along the bottom of the windscreen.
    parts.add(pipe([[s * 0.32 - 0.12, 1.012, 1.03], [s * 0.32 + 0.1, 1.045, 0.97], [s * 0.32 + 0.38, 1.05, 0.955]], 0.009, 5, 8), '#0e0f10', PLASTIC);
  }
  parts.add(pipe([[0, shape === SHAPES.hatch ? 1.49 : 1.44, -1.02], [0, shape === SHAPES.hatch ? 1.6 : 1.55, -1.16]], 0.006, 5), '#111', PLASTIC);
  parts.add(turned([[0.026, -0.1], [0.03, 0.02], [0.022, 0.02], [0.022, -0.1]], 12).rotateY(Math.PI / 2).translate(-0.48, 0.24, -H - 0.03), '#8f9294', CHROME);
  return parts.build();
}

const paints = {};
let trim;
const fittings = () => trim ??= fittingsMaterial({ side: THREE.DoubleSide });

function paintOf(kind) {
  // Unit tests build the shapes without a page to paint on.
  if (typeof document !== 'undefined') paints[kind] ??= carPaint(SHAPES[kind], kind === 'hatch');
  const paint = paints[kind] ?? new THREE.MeshStandardMaterial();
  paint.userData.parkingReflection = 1;
  return paint;
}

// Returns the painted body first, because it takes the colour of each car.
export function carMeshes(count, hatch, { far = false } = {}) {
  const kind = hatch ? 'hatch' : 'saloon', shape = SHAPES[kind], density = far ? DENSITY.far : DENSITY.near;
  return [
    new THREE.InstancedMesh(bodyShell(shape, density), paintOf(kind), count),
    new THREE.InstancedMesh(carFittings(shape, density), fittings(), count),
  ];
}

// The same car in separate pieces, for driving. The wheels turn on their own
// axles and the cabin fills the shell for a driver looking out.
export function carPieces(kind) {
  const shape = SHAPES[kind], one = (g, material = fittings()) => new THREE.InstancedMesh(g, material, 1);
  const wheels = [-1, 1].flatMap((side) => {
    const parts = new Parts();
    carWheel(parts, side * TRACK, 0, DENSITY.near);
    const g = parts.build().translate(-side * TRACK, -WHEEL, 0);
    return [AXLE, -AXLE].map((z) => ({ mesh: one(g), at: [side * TRACK, WHEEL, z], steers: z > 0 }));
  });
  return {
    wheels,
    hull: [one(bodyShell(shape, DENSITY.near), paintOf(kind)), one(carFittings(shape, DENSITY.near, false))],
    ...cockpit(shape, sections(shape), one),
  };
}
