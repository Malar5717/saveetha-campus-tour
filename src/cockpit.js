import * as THREE from 'three';
import { makeCanvas, canvasTexture } from './textures.js';
import { skin, loft, pipe, turned, Parts, RUBBER, PLASTIC, GLOSS, CHROME } from './loft.js';

// The cabin a driver sees from inside: dashboard, wheel, dials, pillars, roof
// lining, doors and seats. It follows the shell of the car it sits in. Local +Z
// is the front, so the right-hand seat of an Indian car is on -X. The layout is
// a generic small car and copies no real one.
const SEAT_X = -0.36;
const CLOTH = { rough: [0.92, 0] }, VINYL = { rough: [0.7, 0] };
const BLACK = '#17181a', DARK = '#25272a', SAND = '#8f8575', LINING = '#9a968c';
const WHEEL = { y: 0.83, z: 0.46, r: 0.172, tilt: 0.42 };
const DIALS = { y: 0.97, z: 0.585, w: 0.29, h: 0.097, tilt: 0.12 };
const TOP_KMH = 160, SWEEP = 2.2;

const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

function dialFace() {
  const c = makeCanvas(768, 256), ctx = c.getContext('2d');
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
  return canvasTexture(c, { repeat: false });
}

function trimInside(parts, shape, at) {
  const [screenTop, screenBase] = shape.front, [rearBase, rearTop] = shape.rearGlass, [doorRear, doorFront] = shape.side;
  const edge = (s, z) => { const [x, y] = at(z)[5]; return [s * x * 0.965, y - 0.024, z]; };
  // Roof lining, then the pillars and rails around the glass.
  parts.add(skin(span(screenTop - 0.01, rearTop + 0.01, 10).map((z) => {
    const [, , , , , a, b, c] = at(z);
    return [[a[0], a[1]], [b[0], b[1]], [c[0], c[1]], [-b[0], b[1]], [-a[0], a[1]]].map(([x, y]) => [x * 0.96, y - 0.03, z]);
  })), LINING, CLOTH);
  for (const s of [-1, 1]) {
    parts.add(pipe(span(screenBase + 0.02, screenTop, 6).map((z) => edge(s, z)), 0.028, 9, 14), '#5b5954', VINYL);
    parts.add(pipe(span(screenTop, rearTop, 6).map((z) => edge(s, z)), 0.03, 8, 14), LINING, CLOTH);
    parts.add(pipe(span(rearTop, rearBase, 5).map((z) => edge(s, z)), 0.06, 8, 12), LINING, CLOTH);
    for (const z of shape.posts) {
      const [x, y] = at(z)[4];
      parts.add(pipe([[s * x * 0.95, y - 0.04, z], edge(s, z)], 0.042, 8), z > -0.5 ? LINING : BLACK, VINYL);
    }
    // Doors: a dark top along the glass, then a cloth panel with an armrest.
    const door = (points, colour, finish) => parts.add(skin(span(doorRear - 0.1, doorFront + 0.16, 14).map((z) => {
      const [x, y] = at(z)[4];
      return points.map(([inset, drop, level]) => [s * (x - inset), level ?? y - drop, z]);
    })), colour, finish);
    door([[0.012, 0.01], [0.06, -0.002], [0.095, 0.02], [0.105, 0.07], [0.1, 0.14]], DARK, VINYL);
    door([[0.1, 0.14], [0.095, 0.2], [0.1, 0, 0.62], [0.16, 0, 0.605], [0.165, 0, 0.57], [0.1, 0, 0.55], [0.09, 0, 0.28]], SAND, CLOTH);
    parts.add(pipe([[s * 0.71, 0.74, 0.36], [s * 0.695, 0.745, 0.42], [s * 0.71, 0.74, 0.48]], 0.009, 7), '#b9bdc0', CHROME);
  }
}

function dashboard(parts) {
  const across = (profile, colour, finish, half = 0.765) => parts.add(skin(span(-half, half, 12).map((x) => {
    // The dashboard wraps round towards the doors.
    const wrap = 0.05 * (Math.abs(x) / half) ** 4;
    return profile.map(([z, y]) => [x, y, z - wrap]);
  })), colour, finish);
  across([[1.06, 0.93], [0.92, 0.95], [0.74, 0.957], [0.65, 0.952], [0.6, 0.938], [0.577, 0.915], [0.575, 0.875]], DARK, VINYL);
  across([[0.575, 0.875], [0.57, 0.868], [0.575, 0.858]], '#a9adb0', CHROME);
  across([[0.575, 0.858], [0.585, 0.76], [0.64, 0.65], [0.74, 0.5], [0.8, 0.3]], SAND, VINYL);
  // Hood over the dials.
  parts.add(loft([[0.93, 0.86, 0.12, 0.012, 3], [0.945, 0.76, 0.165, 0.045, 3], [0.962, 0.64, 0.176, 0.066, 3.4], [0.968, 0.552, 0.178, 0.07, 3.6], [0.968, 0.544, 0.172, 0.065, 3.6], [0.968, 0.556, 0.163, 0.057, 3.6], [0.968, 0.6, 0.158, 0.053, 3.6]], { x: SEAT_X, sides: 32, steps: 3 }), BLACK, VINYL);
  const box = (w, h, d, x, y, z, colour, finish = PLASTIC, tilt = 0) => parts.add(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), colour, finish);
  // Air vents with slats, the screen, and three round controls below it.
  for (const x of [-0.65, -0.125, 0.125, 0.65]) {
    const z = 0.581 - 0.05 * (Math.abs(x) / 0.765) ** 4;
    box(0.13, 0.044, 0.02, x, 0.897, z, '#0b0c0d');
    for (let k = -1; k <= 1; k++) box(0.122, 0.003, 0.012, x, 0.897 + k * 0.013, z - 0.007, '#2c2f32', PLASTIC, 0.35);
  }
  box(0.22, 0.13, 0.02, 0, 0.79, 0.57, '#050607', GLOSS, 0.08);
  for (const x of [-0.065, 0, 0.065]) {
    parts.add(turned([[0.021, 0], [0.019, 0.022], [0, 0.023]], 18).rotateY(Math.PI / 2).translate(x, 0.69, 0.615), '#3c3f42', PLASTIC);
  }
  box(0.4, 0.004, 0.006, 0.4, 0.8, 0.575, '#4b453b');
  // Stalks and column behind the steering wheel.
  parts.add(pipe([[SEAT_X, WHEEL.y - 0.01, WHEEL.z + 0.03], [SEAT_X, WHEEL.y - 0.07, 0.68]], 0.042, 12), BLACK, PLASTIC);
  for (const s of [-1, 1]) parts.add(pipe([[SEAT_X, WHEEL.y - 0.01, WHEEL.z + 0.07], [SEAT_X + s * 0.15, WHEEL.y + 0.03, WHEEL.z + 0.045]], 0.007, 7), BLACK, PLASTIC);
  // Tunnel, gear lever and handbrake.
  parts.add(loft([[0.33, 0.8, 0.09, 0.1, 4], [0.33, 0.2, 0.09, 0.1, 4], [0.34, -0.34, 0.09, 0.13, 4]], { sides: 14, steps: 2 }), BLACK, VINYL);
  parts.add(pipe([[0, 0.42, 0.34], [0, 0.6, 0.3]], 0.009, 7), '#8b8f92', CHROME);
  parts.add(new THREE.SphereGeometry(0.026, 14, 10).scale(1, 1.15, 1).translate(0, 0.615, 0.297), BLACK, GLOSS);
  parts.add(pipe([[0.03, 0.44, -0.12], [0.03, 0.5, 0.1]], 0.014, 8), BLACK, RUBBER);
  // Floor, footwell and rear shelf.
  box(1.4, 0.02, 2.3, 0, 0.27, -0.25, '#1b1a19', CLOTH);
  box(1.44, 0.7, 0.02, 0, 0.6, 1.0, '#101112', CLOTH);
}

function seats(parts) {
  const seat = (x, w, z) => {
    parts.add(loft([[0.42, z + 0.32, w * 0.8, 0.04, 3], [0.45, z + 0.26, w, 0.08, 3.2], [0.43, z, w, 0.09, 3.2], [0.42, z - 0.16, w * 0.9, 0.07, 3]], { x, sides: 18 }), SAND, CLOTH);
    parts.add(loft([[0.44, z - 0.13, w * 0.9, 0.06, 3, 1.3], [0.62, z - 0.2, w, 0.075, 3, 1.3], [0.88, z - 0.29, w * 0.95, 0.07, 3, 1.3], [1.02, z - 0.34, w * 0.7, 0.04, 3, 1.3]], { x, sides: 18 }), SAND, CLOTH);
  };
  const rest = (x, z) => parts.add(loft([[1.07, z, 0.07, 0.03, 3, 1.3], [1.12, z - 0.01, 0.12, 0.05, 3, 1.3], [1.22, z - 0.03, 0.1, 0.035, 3, 1.3]], { x, sides: 14 }), SAND, CLOTH);
  for (const x of [SEAT_X, -SEAT_X]) {
    seat(x, 0.25, -0.02);
    rest(x, -0.37);
    rest(x * 1.05, -1.22);
  }
  seat(0, 0.66, -0.86);
}

// `at` gives the outline of the shell at a distance along it, and `one` wraps a
// shape in the material that all car fittings share.
export function cockpit(shape, at, one) {
  const parts = new Parts();
  trimInside(parts, shape, at);
  dashboard(parts);
  seats(parts);
  // Rear-view mirror, turned towards the driver.
  const roof = at(shape.front[0] + 0.08)[7][1];
  parts.add(pipe([[0, roof - 0.02, shape.front[0] + 0.06], [0, roof - 0.1, shape.front[0] + 0.05]], 0.009, 7), BLACK, PLASTIC);
  const mirror = (g, colour, finish) => parts.add(g.rotateY(0.32).rotateX(0.12).translate(0, roof - 0.125, shape.front[0] + 0.03), colour, finish);
  mirror(loft([[0, 0.012, 0.09, 0.02, 3], [0, 0, 0.115, 0.03, 3.5], [0, -0.01, 0.11, 0.028, 3.5]], { sides: 20, steps: 2 }), BLACK, PLASTIC);
  mirror(new THREE.PlaneGeometry(0.2, 0.046).rotateY(Math.PI).translate(0, 0, -0.0115), '#b7c3ca', CHROME);

  const rim = new Parts(), tube = new THREE.TorusGeometry(WHEEL.r, 0.0155, 12, 48);
  rim.add(tube, BLACK, { rough: [0.62, 0] });
  for (const a of [0.05, Math.PI - 0.05, -Math.PI / 2]) {
    rim.add(loft([[0, 0.05, 0.03, 0.01, 3], [0, 0.11, 0.021, 0.008, 3], [0, WHEEL.r, 0.024, 0.009, 3]], { sides: 10, steps: 2 })
      .rotateX(-Math.PI / 2).rotateZ(a - Math.PI / 2).translate(0, 0, 0.012), DARK, PLASTIC);
  }
  rim.add(new THREE.SphereGeometry(1, 24, 12).scale(0.072, 0.062, 0.026).translate(0, 0, 0.006), BLACK, PLASTIC);
  rim.add(new THREE.CircleGeometry(0.018, 24).rotateY(Math.PI).translate(0, 0, -0.021), '#b9bdc0', CHROME);

  // The dials face the driver, so their own +X runs to the driver's right.
  const dials = new THREE.Group();
  dials.position.set(SEAT_X, DIALS.y, DIALS.z);
  dials.rotation.set(DIALS.tilt, Math.PI, 0, 'YXZ');
  const face = new THREE.MeshBasicMaterial(typeof document === 'undefined' ? {} : { map: dialFace(), color: '#b9b9b9' });
  dials.add(new THREE.Mesh(new THREE.PlaneGeometry(DIALS.w, DIALS.h), face));
  const needle = new THREE.Mesh(new THREE.PlaneGeometry(0.0022, 0.036).translate(0, 0.014, 0), new THREE.MeshBasicMaterial({ color: '#ff5a36' }));
  needle.position.set((230 / 768 - 0.5) * DIALS.w, (0.5 - 132 / 256) * DIALS.h, 0.002);
  dials.add(needle);

  const steering = new THREE.Group(), wheel = one(rim.build());
  steering.position.set(SEAT_X, WHEEL.y, WHEEL.z);
  steering.rotation.x = WHEEL.tilt;
  steering.add(wheel);
  return {
    cabin: [one(parts.build()), dials, steering],
    // Turns the wheel with the front tyres and the needle with the speed in m/s.
    drive(steer, speed) {
      wheel.rotation.z = -steer * 7;
      needle.rotation.z = SWEEP - Math.min(1, Math.abs(speed) * 3.6 / TOP_KMH) * SWEEP * 2;
    },
  };
}
