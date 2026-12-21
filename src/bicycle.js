import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const CRUISE_SPEED = 8;
export const SPRINT_SPEED = 11;
export const RIDER_EYE = 1.72;
export const BIKE_RADIUS = 0.55;
// A kerb or step higher than this stops the bicycle, in metres.
export const BIKE_CLIMB = 0.12;

const PEDALLING = 3.6, BRAKING = 9, COASTING = 0.9, BACKING = 1.3;
// Sideways grip in m/s2. It widens the turn as the bicycle speeds up.
const GRIP = 7;
const WHEELBASE = 1.04, WHEEL = 0.33;
const GEAR = 4.2; // Metres travelled for one turn of the pedals.
const CRANK = { y: 0.3, z: 0.05, arm: 0.165 };
const HIP = { y: 0.93, z: 0.2 };
const GRIP_AT = { y: 1.03, z: -0.36 };
const LEAN_ON_STAND = 0.14;

export const newRide = (heading) => ({ heading, speed: 0, steer: 0, lean: 0, crank: 0, roll: 0, rise: 0, pedalling: false });

// Advances the bicycle by one frame. Turning left is a negative steer input.
export function stepRide(ride, { throttle, steer, sprint }, dt) {
  const top = sprint ? SPRINT_SPEED : CRUISE_SPEED;
  ride.pedalling = throttle > 0.1 && ride.speed < top + 0.2;
  if (throttle > 0.1) {
    const goal = top * throttle;
    ride.speed = ride.speed < goal ? Math.min(goal, ride.speed + PEDALLING * dt) : Math.max(goal, ride.speed - COASTING * 2 * dt);
  } else if (throttle < -0.1) {
    ride.speed = ride.speed > 0 ? Math.max(0, ride.speed - BRAKING * dt) : Math.max(-BACKING, ride.speed - PEDALLING * dt);
  } else ride.speed = Math.sign(ride.speed) * Math.max(0, Math.abs(ride.speed) - COASTING * dt);
  const limit = Math.min(0.7, Math.atan((GRIP * WHEELBASE) / Math.max(1, ride.speed ** 2)));
  ride.steer += (-steer * limit - ride.steer) * (1 - Math.exp(-9 * dt));
  const rate = (ride.speed * Math.tan(ride.steer)) / WHEELBASE;
  ride.heading += rate * dt;
  ride.lean += (Math.atan((ride.speed * rate) / 9.8) * 0.85 - ride.lean) * (1 - Math.exp(-8 * dt));
  ride.roll += (ride.speed * dt) / WHEEL;
  if (ride.pedalling) ride.crank += (Math.max(1.6, ride.speed) * dt * Math.PI * 2) / GEAR;
  return rate * dt;
}

// Angles of a two-part limb hanging from a joint so its end reaches (dy, dz).
function reach(dy, dz, upper, lower, bend) {
  const d = Math.min(upper + lower - 0.002, Math.hypot(dy, dz)), aim = Math.atan2(-dz, -dy);
  const a = Math.acos(Math.min(1, (upper * upper + d * d - lower * lower) / (2 * upper * d)));
  const b = Math.PI - Math.acos(Math.max(-1, Math.min(1, (upper * upper + lower * lower - d * d) / (2 * upper * lower))));
  return [aim + a * bend, -b * bend];
}

// Keeps the shoes on the pedals and the hands on the grips.
export function riderPose(ride) {
  const tilt = -0.36;
  const foot = (phase) => reach(CRANK.y + Math.cos(phase) * CRANK.arm + 0.02 - HIP.y, CRANK.z + 0.045 - Math.sin(phase) * CRANK.arm - HIP.z, 0.4, 0.43, 1);
  const [lThigh, lShin] = foot(ride.crank), [rThigh, rShin] = foot(ride.crank + Math.PI);
  const shoulder = { y: HIP.y + 0.48 * Math.cos(tilt), z: HIP.z + 0.48 * Math.sin(tilt) };
  const [arm, elbow] = reach(GRIP_AT.y - shoulder.y, GRIP_AT.z - shoulder.z, 0.27, 0.27, -1);
  return {
    hipX: 0, hipY: HIP.y, hipZ: HIP.z, torsoTilt: tilt, torsoYaw: 0, lThigh, rThigh, lShin, rShin,
    lShPitch: arm - tilt, rShPitch: arm - tilt, lShRoll: 0, rShRoll: 0, lElbow: elbow, rElbow: elbow, headNod: 0.26,
  };
}

function tube(a, b, r) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), along = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r, r, along.length(), 7);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
  return g.translate(...from.add(to).multiplyScalar(0.5).toArray());
}

const paint = (geometry, hex) => {
  const c = new THREE.Color(hex), count = geometry.attributes.position.count, colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
};

function wheelGeometry() {
  const parts = [paint(new THREE.TorusGeometry(WHEEL - 0.02, 0.02, 7, 26).rotateY(Math.PI / 2), 0x1b1c1e),
    paint(new THREE.TorusGeometry(WHEEL - 0.045, 0.009, 5, 26).rotateY(Math.PI / 2), 0xb9bec2),
    paint(new THREE.CylinderGeometry(0.024, 0.024, 0.09, 8).rotateZ(Math.PI / 2), 0x8f959a)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, r = WHEEL - 0.045;
    parts.push(paint(tube([i % 2 ? 0.02 : -0.02, 0, 0], [0, Math.cos(a) * r, Math.sin(a) * r], 0.0025), 0xc4c9cc));
  }
  return mergeGeometries(parts);
}

const STAND_DOWN = new THREE.Vector3(-0.14, -0.3, 0.06);
const STAND_FOLDED = new THREE.Quaternion().setFromUnitVectors(STAND_DOWN.clone().normalize(), new THREE.Vector3(-0.08, 0.05, 1).normalize());

// A plain city bicycle. It illustrates riding and does not copy a campus bicycle.
export function createBicycle() {
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 });
  const group = new THREE.Group();
  group.name = 'bicycle';
  group.visible = false;
  const add = (parent, geometry) => {
    const mesh = new THREE.Mesh(geometry, metal);
    mesh.castShadow = false;
    parent.add(mesh);
    return mesh;
  };
  const FRAME = 0x1f6f63, DARK = 0x24272a, STEEL = 0xaab0b4;
  const rear = [0, WHEEL, WHEELBASE / 2], crank = [0, CRANK.y, CRANK.z], seat = [0, 0.78, 0.2], head = [0, 0.8, -0.31];
  add(group, mergeGeometries([
    paint(tube(crank, seat, 0.017), FRAME), paint(tube(crank, [0, 0.66, -0.35], 0.021), FRAME),
    paint(tube(seat, head, 0.018), FRAME), paint(tube([0, 0.64, -0.355], [0, 0.88, -0.29], 0.022), FRAME),
    ...[-0.05, 0.05].flatMap((x) => [
      paint(tube([x, rear[1], rear[2]], [x * 0.6, crank[1], crank[2]], 0.01), FRAME),
      paint(tube([x, rear[1], rear[2]], [x * 0.5, seat[1], seat[2]], 0.009), FRAME),
      paint(tube([x * 1.6, 0.72, 0.3], [x * 1.6, 0.72, 0.7], 0.007), STEEL),
      paint(tube([x, rear[1], rear[2]], [x * 1.6, 0.72, 0.66], 0.006), STEEL)]),
    paint(tube(seat, [0, 0.86, 0.215], 0.013), STEEL),
    paint(new THREE.SphereGeometry(1, 10, 6).scale(0.085, 0.032, 0.13).translate(0, 0.88, 0.22), DARK),
    paint(new THREE.TorusGeometry(WHEEL + 0.025, 0.012, 4, 14, Math.PI * 0.8).rotateY(-Math.PI / 2).rotateX(0.2).translate(...rear), FRAME),
    paint(new THREE.CylinderGeometry(0.095, 0.095, 0.008, 18).rotateZ(Math.PI / 2).translate(0.055, CRANK.y, CRANK.z), STEEL),
  ]));
  // The stand swings back along the frame for riding and down to hold a parked bicycle.
  const stand = add(group, paint(tube([0, 0, 0], STAND_DOWN.toArray(), 0.008), STEEL));
  stand.name = 'stand';
  stand.position.set(-0.06, 0.32, 0.3);
  const wheel = wheelGeometry();
  const rearWheel = add(group, wheel);
  rearWheel.position.set(...rear);

  const steering = new THREE.Group();
  steering.position.set(0, 0, -WHEELBASE / 2 + 0.12);
  group.add(steering);
  const front = -0.12;
  add(steering, mergeGeometries([
    ...[-0.05, 0.05].map((x) => paint(tube([x, WHEEL, front], [x * 0.7, 0.68, 0.045], 0.011), FRAME)),
    paint(tube([0, 0.86, 0.09], [0, 0.98, 0.1], 0.013), STEEL),
    paint(tube([-0.17, 0.99, 0.08], [0.17, 0.99, 0.08], 0.012), STEEL),
    ...[-1, 1].flatMap((s) => [paint(tube([s * 0.17, 0.99, 0.08], [s * 0.27, 1.02, 0.12], 0.012), STEEL),
      paint(tube([s * 0.2, 1.0, 0.09], [s * 0.3, 1.025, 0.15], 0.018), DARK)]),
    paint(new THREE.SphereGeometry(0.028, 9, 6).translate(-0.12, 1.02, 0.08), 0xd8b24a),
    paint(new THREE.TorusGeometry(WHEEL + 0.025, 0.012, 4, 14, Math.PI * 0.6).rotateY(-Math.PI / 2).rotateX(-0.35).translate(0, WHEEL, front), FRAME),
    paint(new THREE.CylinderGeometry(0.042, 0.03, 0.06, 10).rotateX(Math.PI / 2).translate(0, 0.86, -0.02), 0xf4efdc),
  ]));
  const frontWheel = add(steering, wheel);
  frontWheel.position.set(0, WHEEL, front);

  const pedals = new THREE.Group();
  pedals.position.set(...crank);
  group.add(pedals);
  const pedalPads = [];
  for (const s of [-1, 1]) {
    add(pedals, paint(tube([s * 0.075, 0, 0], [s * 0.075, s * CRANK.arm, 0], 0.01), STEEL));
    const pad = add(pedals, paint(new THREE.BoxGeometry(0.09, 0.02, 0.085), DARK));
    pad.position.set(s * 0.12, s * CRANK.arm, 0);
    pedalPads.push(pad);
  }

  return {
    group,
    update(x, y, z, ride) {
      group.visible = true;
      stand.quaternion.copy(STAND_FOLDED);
      group.position.set(x, y, z);
      group.rotation.set(0, ride.heading, ride.lean);
      steering.rotation.y = ride.steer;
      rearWheel.rotation.x = frontWheel.rotation.x = -ride.roll;
      // The left pedal is at the top when the rider's left foot is, crank angle 0.
      pedals.rotation.x = Math.PI - ride.crank;
      for (const pad of pedalPads) pad.rotation.x = -pedals.rotation.x;
    },
    park() {
      stand.quaternion.identity();
      group.rotation.z = LEAN_ON_STAND;
      steering.rotation.y = 0.35;
    },
  };
}
