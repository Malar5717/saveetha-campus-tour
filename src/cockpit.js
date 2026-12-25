import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gripArm } from './hands.js';
import { cut, sink, whole } from './shell.js';
import { makeCanvas, canvasTexture } from './textures.js';
import { skin, loft, pipe, turned, Parts, RUBBER, PLASTIC, GLOSS, CHROME } from './loft.js';

// The cabin a driver sees from inside: dashboard, wheel, dials, pillars, roof
// lining, doors and seats. Local +Z is the front, so the right-hand seat of an
// Indian car is on -X. The layout is a generic small car and copies no real one.
const SEAT_X = -0.36;
const CLOTH = { rough: [0.92, 0] }, VINYL = { rough: [0.66, 0] };
const BLACK = '#141517', DARK = '#202225', GREY = '#3a3c3f', SAND = '#a39a89', LINING = '#b3aea2';
const WHEEL = { y: 0.86, z: 0.44, r: 0.178, tilt: 0.42 };
const DIALS = { y: 0.982, z: 0.6, w: 0.29, h: 0.097, tilt: 0.16 };
const SCREEN = { y: 0.93, z: 0.584, w: 0.225, h: 0.128, tilt: 0.1 };
const TOP_KMH = 160, SWEEP = 2.2;

const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// Dials on the upper half of the sheet and the centre screen on the lower half.
function displays() {
  const c = makeCanvas(768, 696), ctx = c.getContext('2d');
  ctx.fillStyle = '#08090a';
  ctx.fillRect(0, 0, 768, 256);
  ctx.lineCap = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [x, marks, step, label] of [[230, 8, 20, 'km/h'], [538, 7, 1, 'x1000']]) {
    ctx.strokeStyle = '#6d7479';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, 132, 112, 0, 7); ctx.stroke();
    for (let i = 0; i <= marks * 2; i++) {
      const a = Math.PI * 1.5 - SWEEP + (i / marks) * SWEEP, major = i % 2 === 0, r = major ? 84 : 92;
      ctx.strokeStyle = label === 'x1000' && i >= marks * 2 - 2 ? '#d8402f' : '#e8ecee';
      ctx.lineWidth = major ? 5 : 3;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, 132 + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * 101, 132 + Math.sin(a) * 101); ctx.stroke();
      if (!major) continue;
      ctx.fillStyle = '#e8ecee';
      ctx.font = '600 21px sans-serif';
      ctx.fillText(String((i / 2) * step), x + Math.cos(a) * 63, 132 + Math.sin(a) * 63);
    }
    ctx.fillStyle = '#8f979c';
    ctx.font = '15px sans-serif';
    ctx.fillText(label, x, 190);
  }
  // The screen shows a plain road map with a heading arrow.
  ctx.save();
  ctx.translate(0, 260);
  ctx.beginPath(); ctx.rect(0, 0, 768, 436); ctx.clip();
  ctx.fillStyle = '#17232b';
  ctx.fillRect(0, 0, 768, 436);
  ctx.fillStyle = '#1d3a30';
  ctx.fillRect(470, 60, 298, 150);
  ctx.fillRect(130, 280, 210, 156);
  for (const [colour, width] of [['#0e161b', 34], ['#5d6d77', 24]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    for (const path of [[[430, 436], [430, 250], [400, 120], [400, 0]], [[90, 250], [768, 235]], [[600, 436], [620, 236], [560, 0]]]) {
      ctx.beginPath(); path.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke();
    }
  }
  ctx.fillStyle = '#4db4ff';
  ctx.beginPath(); [[430, 262], [456, 326], [430, 312], [404, 326]].forEach(([x, y]) => ctx.lineTo(x, y)); ctx.fill();
  ctx.fillStyle = '#0c1115';
  ctx.fillRect(0, 0, 90, 436);
  ctx.fillRect(0, 0, 768, 48);
  ctx.fillStyle = '#cfd8dd';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(45, 100 + i * 86, 19, 0, 7); ctx.fill(); }
  ctx.font = '600 26px sans-serif';
  ctx.fillText('Map', 430, 25);
  ctx.restore();
  return canvasTexture(c, { repeat: false });
}

// The inside of the body is the same shell moved inwards, so it always fits.
function lining(parts, { frame, door }) {
  const [roof, pillars] = cut(sink(frame, -0.03), (x, y) => 1.4 - y);
  parts.add(whole(roof), LINING, CLOTH);
  parts.add(whole(pillars), '#8d897f', VINYL);
  // Paint is drawn from outside only, so this dark layer closes the slit that
  // would show between the lining and the glass.
  parts.add(whole(sink(frame, -0.008)), BLACK, PLASTIC);
  const doors = cut(cut(door, (x, y, z, nx) => 0.55 - nx)[0], (x, y, z) => Math.max(z - 1.0, -1.28 - z))[0], inner = sink(doors, -0.085);
  const [top, rest] = cut(inner, (x, y) => 0.83 - y), [cloth, base] = cut(rest, (x, y) => 0.6 - y);
  parts.add(whole(top), DARK, VINYL);
  parts.add(whole(cloth), SAND, CLOTH);
  parts.add(whole(base), GREY, VINYL);
  for (const s of [-1, 1]) {
    // A ledge closes the gap between the door top and the glass.
    parts.add(skin(span(-1.3, 0.7, 12).map((z) => [[s * 0.74, 0.972 - z * 0.012, z], [s * 0.73, 0.962 - z * 0.012, z], [s * 0.715, 0.915 - z * 0.012, z], [s * 0.738, 0.8, z]])), DARK, VINYL);
    for (const [z, reach] of [[0.18, 0.3], [-0.72, 0.24]]) {
      parts.add(loft([[0.645, z - reach, 0.02, 0.012, 3], [0.65, z - reach + 0.06, 0.05, 0.028, 3.4], [0.655, z + reach - 0.1, 0.05, 0.03, 3.4], [0.675, z + reach, 0.02, 0.012, 3]], { x: s * 0.705, sides: 14, steps: 3 }), DARK, VINYL);
      parts.add(pipe([[s * 0.728, 0.765, z + 0.12], [s * 0.705, 0.77, z + 0.16], [s * 0.703, 0.77, z + 0.23], [s * 0.725, 0.765, z + 0.26]], 0.0085, 7), '#c3c7ca', CHROME);
      for (const k of [0, 1]) parts.add(new THREE.BoxGeometry(0.026, 0.008, 0.034).translate(s * 0.7, 0.688, z + 0.06 + k * 0.05), BLACK, GLOSS);
      parts.add(turned([[0.078, 0], [0.074, 0.008], [0.06, 0.004], [0, 0.007]], 22).rotateY(s > 0 ? Math.PI : 0).translate(s * 0.752, 0.45, z + 0.2), BLACK, PLASTIC);
    }
  }
}

function dashboard(parts) {
  const across = (profile, colour, finish, half = 0.745, n = 16) => parts.add(skin(span(-half, half, n).map((x) => {
    // The dashboard wraps round towards the doors and follows the windscreen.
    const wrap = 0.05 * (Math.abs(x) / half) ** 4;
    return profile.map(([z, y]) => { const deep = THREE.MathUtils.smoothstep(z, 0.72, 1.06); return [x * (1 - 0.16 * deep), y, z - wrap * (1 + 3 * deep)]; });
  })), colour, finish);
  across([[1.06, 0.935], [0.92, 0.95], [0.74, 0.955], [0.65, 0.948], [0.61, 0.934], [0.592, 0.912], [0.59, 0.88]], DARK, VINYL);
  across([[0.59, 0.88], [0.584, 0.874], [0.584, 0.866], [0.59, 0.86]], '#b4b8bb', CHROME);
  across([[0.59, 0.86], [0.598, 0.8], [0.612, 0.775]], '#5a5349', VINYL);
  across([[0.612, 0.775], [0.6, 0.768], [0.61, 0.72], [0.65, 0.63], [0.74, 0.5], [0.8, 0.3]], GREY, VINYL);
  // Hood over the dials.
  parts.add(loft([[0.93, 0.86, 0.12, 0.012, 3], [0.95, 0.76, 0.165, 0.045, 3], [0.972, 0.66, 0.176, 0.066, 3.4], [0.98, 0.566, 0.178, 0.07, 3.6], [0.98, 0.556, 0.172, 0.065, 3.6], [0.98, 0.568, 0.163, 0.057, 3.6], [0.98, 0.612, 0.158, 0.053, 3.6]], { x: SEAT_X, sides: 32, steps: 3 }), BLACK, VINYL);
  const box = (w, h, d, x, y, z, colour, finish = PLASTIC, tilt = 0) => parts.add(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), colour, finish);
  const ring = (w, h, r, x, y, z, colour, finish) => parts.add(loft([[y, z, w, h, 5], [y, z - 0.008, w, h, 5], [y, z - 0.008, w - r, h - r, 5], [y, z + 0.004, w - r, h - r, 5]], { x, sides: 28, steps: 1 }), colour, finish);
  // Air vents: a bright frame round dark slats.
  for (const x of [-0.655, -0.185, 0.185, 0.655]) {
    const z = 0.592 - 0.05 * (Math.abs(x) / 0.745) ** 4;
    ring(0.062, 0.027, 0.005, x, 0.905, z - 0.002, '#b4b8bb', CHROME);
    box(0.114, 0.044, 0.004, x, 0.905, z - 0.001, '#060708');
    for (let k = -1; k <= 1; k++) box(0.112, 0.0035, 0.014, x, 0.905 + k * 0.012, z - 0.006, '#34373a', PLASTIC, 0.35);
    box(0.012, 0.012, 0.012, x, 0.905, z - 0.014, '#6b7073');
  }
  // Centre screen in a glossy frame, then the climate knobs and buttons.
  parts.add(loft([[SCREEN.y, SCREEN.z + 0.05, 0.1, 0.06, 5], [SCREEN.y, SCREEN.z + 0.012, 0.126, 0.076, 6], [SCREEN.y, SCREEN.z + 0.003, 0.122, 0.072, 6], [SCREEN.y, SCREEN.z + 0.003, 0.001, 0.001, 6]], { sides: 32, steps: 1 }).translate(0, -SCREEN.y, -SCREEN.z).rotateX(SCREEN.tilt).translate(0, SCREEN.y, SCREEN.z), '#050607', GLOSS);
  box(0.29, 0.085, 0.02, 0, 0.73, 0.612, BLACK, GLOSS, -0.25);
  for (const x of [-0.1, 0, 0.1]) {
    const knob = (profile, colour, finish) => parts.add(turned(profile, 22).rotateY(Math.PI / 2).rotateX(-0.25).translate(x, 0.73, 0.6), colour, finish);
    knob([[0.03, 0], [0.029, 0.018], [0.025, 0.021], [0, 0.021]], '#2b2e31', PLASTIC);
    knob([[0.031, 0.004], [0.032, 0.008], [0.031, 0.011]], '#c3c7ca', CHROME);
    box(0.003, 0.016, 0.003, x, 0.741, 0.578, '#e8ecee', GLOSS);
  }
  for (let k = 0; k < 5; k++) box(0.03, 0.014, 0.008, -0.08 + k * 0.04, 0.665, 0.624, '#2b2e31', PLASTIC, -0.4);
  box(0.022, 0.012, 0.01, 0, 0.845, 0.588, '#a3141b', GLOSS);
  // Glove box, stalks and column.
  ring(0.17, 0.062, 0.004, 0.43, 0.7, 0.606, '#1c1e20', PLASTIC);
  box(0.07, 0.012, 0.012, 0.43, 0.735, 0.592, '#b4b8bb', CHROME);
  parts.add(pipe([[SEAT_X, WHEEL.y - 0.01, WHEEL.z + 0.03], [SEAT_X, WHEEL.y - 0.07, 0.68]], 0.044, 14), BLACK, PLASTIC);
  for (const s of [-1, 1]) {
    parts.add(pipe([[SEAT_X, WHEEL.y - 0.01, WHEEL.z + 0.07], [SEAT_X + s * 0.1, WHEEL.y + 0.012, WHEEL.z + 0.056], [SEAT_X + s * 0.165, WHEEL.y + 0.03, WHEEL.z + 0.045]], 0.0065, 8), BLACK, PLASTIC);
    parts.add(new THREE.SphereGeometry(1, 10, 8).scale(0.022, 0.009, 0.009).translate(SEAT_X + s * 0.155, WHEEL.y + 0.028, WHEEL.z + 0.046), '#2b2e31', PLASTIC);
  }
  // Tunnel, gear lever, handbrake and pedals.
  parts.add(loft([[0.34, 0.8, 0.09, 0.11, 4], [0.34, 0.2, 0.09, 0.11, 4], [0.35, -0.34, 0.09, 0.14, 4]], { sides: 18, steps: 2 }), DARK, VINYL);
  parts.add(turned([[0.045, 0], [0.036, 0.02], [0.018, 0.075], [0, 0.08]], 16).rotateZ(Math.PI / 2).translate(0, 0.44, 0.32), BLACK, VINYL);
  parts.add(pipe([[0, 0.5, 0.32], [0, 0.585, 0.295]], 0.0075, 8), '#b4b8bb', CHROME);
  parts.add(new THREE.SphereGeometry(0.025, 16, 12).scale(1, 1.25, 1).translate(0, 0.605, 0.29), BLACK, GLOSS);
  parts.add(pipe([[0.035, 0.46, -0.14], [0.035, 0.49, -0.02], [0.035, 0.53, 0.1]], 0.014, 10), BLACK, RUBBER);
  for (const [x, w] of [[-0.44, 0.045], [-0.35, 0.05], [-0.26, 0.05]]) box(w, 0.07, 0.012, x, 0.4, 0.78, '#1b1d1f', RUBBER, -0.5);
  // Floor, footwell and rear shelf.
  box(1.36, 0.02, 2.4, 0, 0.27, -0.25, '#1b1a19', CLOTH);
  box(1.14, 0.62, 0.02, 0, 0.58, 0.98, '#101112', CLOTH);
}

// Two front seats and a bench, light enough for every parked car.
export function seatShapes(parts, fine = false) {
  const sides = fine ? 24 : 12, steps = fine ? 4 : 2;
  const pad = (stations, x, colour) => parts.add(loft(stations, { x, sides, steps }), colour, CLOTH);
  const seat = (x, w, z) => {
    pad([[0.44, z + 0.34, w * 0.8, 0.035, 3], [0.462, z + 0.28, w * 0.96, 0.07, 3.2], [0.45, z, w * 0.96, 0.08, 3.2], [0.43, z - 0.16, w * 0.9, 0.07, 3]], x, SAND);
    pad([[0.45, z - 0.13, w * 0.88, 0.055, 3, 1.35], [0.62, z - 0.19, w * 0.96, 0.068, 3, 1.35], [0.86, z - 0.26, w * 0.94, 0.062, 3, 1.35], [1.0, z - 0.3, w * 0.76, 0.04, 3, 1.35], [1.02, z - 0.305, w * 0.6, 0.015, 3, 1.35]], x, SAND);
    // Darker side bolsters hold the shape of the seat.
    for (const s of fine ? [-1, 1] : []) {
      pad([[0.47, z + 0.3, 0.02, 0.03, 2.6], [0.5, z + 0.18, 0.034, 0.06, 2.6], [0.49, z - 0.1, 0.034, 0.06, 2.6]], x + s * w * 0.9, GREY);
      pad([[0.5, z - 0.12, 0.03, 0.05, 2.6, 1.35], [0.66, z - 0.165, 0.036, 0.07, 2.6, 1.35], [0.86, z - 0.235, 0.032, 0.055, 2.6, 1.35], [0.97, z - 0.285, 0.016, 0.02, 2.6, 1.35]], x + s * w * 0.88, GREY);
    }
  };
  const rest = (x, z) => {
    pad([[1.05, z, 0.07, 0.022, 3, 1.35], [1.08, z - 0.005, 0.115, 0.042, 3, 1.35], [1.17, z - 0.025, 0.105, 0.038, 3, 1.35], [1.205, z - 0.035, 0.06, 0.012, 3, 1.35]], x, SAND);
    if (fine) for (const s of [-1, 1]) parts.add(pipe([[x + s * 0.045, 1.0, z + 0.005], [x + s * 0.045, 1.09, z - 0.005]], 0.0055, 6), '#b4b8bb', CHROME);
  };
  for (const x of [SEAT_X, -SEAT_X]) {
    seat(x, 0.24, -0.06);
    rest(x, -0.375);
    rest(x * 1.02, -1.11);
  }
  seat(0, 0.66, -0.82);
}

// `one` wraps a shape in the material that all car fittings share.
export function cockpit(shape, body, one) {
  const parts = new Parts();
  lining(parts, body);
  dashboard(parts);
  seatShapes(parts, true);
  parts.add(new THREE.BoxGeometry(1.36, 0.02, 0.44).translate(0, 0.9, shape.rearShelf), GREY, CLOTH);
  // Rear-view mirror, turned towards the driver, and sun visors.
  const roof = shape.upper.at(-1)[0] - 0.108, front = 0.3;
  parts.add(pipe([[0, roof - 0.02, front + 0.06], [0, roof - 0.09, front + 0.05]], 0.009, 7), BLACK, PLASTIC);
  const mirror = (g, colour, finish) => parts.add(g.rotateY(0.32).rotateX(0.12).translate(0, roof - 0.105, front + 0.03), colour, finish);
  mirror(loft([[0, 0.012, 0.09, 0.02, 3], [0, 0, 0.115, 0.03, 3.5], [0, -0.01, 0.11, 0.028, 3.5]], { sides: 24, steps: 2 }), BLACK, PLASTIC);
  mirror(new THREE.PlaneGeometry(0.19, 0.04).rotateY(Math.PI).translate(0, 0, -0.0115), '#b7c3ca', { rough: [0.03, 1] });
  for (const x of [-0.33, 0.33]) parts.add(loft([[roof - 0.012, front - 0.02, 0.17, 0.008, 5], [roof - 0.002, front - 0.15, 0.17, 0.009, 5]], { x, sides: 16, steps: 1 }), '#c4bfb3', CLOTH);

  const rim = new Parts(), tube = new THREE.TorusGeometry(WHEEL.r, 0.0165, 14, 56);
  rim.add(tube, BLACK, { rough: [0.56, 0] });
  for (const a of [0.12, Math.PI - 0.12, -Math.PI / 2]) {
    const low = a < 0;
    rim.add(loft([[0, 0.04, 0.034, 0.012, 3.4], [0, 0.11, low ? 0.022 : 0.026, 0.009, 3.4], [0, WHEEL.r - 0.004, low ? 0.02 : 0.03, 0.009, 3.4]], { sides: 14, steps: 3 })
      .rotateX(-Math.PI / 2).rotateZ(a - Math.PI / 2).translate(0, 0, 0.012), low ? '#b4b8bb' : DARK, low ? CHROME : PLASTIC);
    if (!low) for (const k of [-0.011, 0.011]) rim.add(new THREE.BoxGeometry(0.036, 0.014, 0.006).translate(0.112, k, -0.001).rotateZ(a), '#34373a', GLOSS);
  }
  rim.add(loft([[0, 0.03, 0.05, 0.045, 3], [0, 0.0, 0.07, 0.058, 3.2], [0, -0.014, 0.062, 0.05, 3.2], [0, -0.02, 0.03, 0.024, 3]], { sides: 28, steps: 3 }), BLACK, VINYL);
  rim.add(new THREE.CircleGeometry(0.016, 24).rotateY(Math.PI).translate(0, 0, -0.0215), '#b9bdc0', CHROME);

  // The lit panels face the driver, so their own +X runs to the driver's right.
  const lit = new THREE.Group(), facing = (g, { y, z, tilt }, x) => g.rotateX(-tilt).rotateY(Math.PI).translate(x, y, z);
  const sheet = (g, v0, v1) => { const { uv } = g.attributes; for (let i = 0; i < 4; i++) uv.setY(i, v0 + (v1 - v0) * uv.getY(i)); return g; };
  const face = new THREE.MeshBasicMaterial(typeof document === 'undefined' ? { color: '#28333a' } : { map: displays(), color: '#b9b9b9' });
  lit.add(new THREE.Mesh(mergeGeometries([
    facing(sheet(new THREE.PlaneGeometry(DIALS.w, DIALS.h), 440 / 696, 1), DIALS, SEAT_X),
    facing(sheet(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), 0, 436 / 696), SCREEN, 0),
  ]), face));
  const needle = new THREE.Mesh(new THREE.PlaneGeometry(0.0024, 0.036).translate(0, 0.014, 0), new THREE.MeshBasicMaterial({ color: '#ff5a36' }));
  const pivot = new THREE.Group();
  pivot.position.set(SEAT_X, DIALS.y, DIALS.z);
  pivot.rotation.set(DIALS.tilt, Math.PI, 0, 'YXZ');
  needle.position.set((230 / 768 - 0.5) * DIALS.w, (0.5 - 132 / 256) * DIALS.h, 0.002);
  pivot.add(needle);
  lit.add(pivot);

  const steering = new THREE.Group(), wheel = one(rim.build());
  steering.position.set(SEAT_X, WHEEL.y, WHEEL.z);
  steering.rotation.x = WHEEL.tilt;
  steering.add(wheel);

  // The driver's arms, seen from the driver's own eyes only.
  const held = new Parts();
  for (const side of [-1, 1]) {
    const a = 0.3, elbow = new THREE.Vector3(side * 0.27, -0.1, -0.32).applyAxisAngle(new THREE.Vector3(1, 0, 0), -WHEEL.tilt);
    gripArm(held, { hand: [side * Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, 0], along: [-side * Math.sin(a), Math.cos(a), 0], elbow: elbow.toArray(), side, skin: '#b8835c', sleeve: '#f8fafc' });
  }
  const arms = one(held.build());
  arms.visible = false;
  steering.add(arms);
  return {
    cabin: [one(parts.build()), lit, steering],
    arms,
    // Turns the wheel with the front tyres and the needle with the speed in m/s.
    drive(steer, speed) {
      wheel.rotation.z = -steer * 7;
      // The hands follow a little and let the rim slide through.
      arms.rotation.z = THREE.MathUtils.clamp(-steer * 1.2, -0.4, 0.4);
      needle.rotation.z = SWEEP - Math.min(1, Math.abs(speed) * 3.6 / TOP_KMH) * SWEEP * 2;
    },
  };
}
