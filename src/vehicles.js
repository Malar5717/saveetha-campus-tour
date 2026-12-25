import * as THREE from 'three';
import { bikeBumpLift, bikeBumpPitch, bikeBumpRoll } from './bicycle.js';
import { bikePieces } from './bikes.js';
import { carPieces } from './cars.js';
import { pushOutOfObb } from './collision.js';
import { SEC_CAR_WHEELS } from './site.js';

// Parked motorcycles, scooters and cars that a visitor can take. Speeds and
// handling are chosen for the size of the campus and match no real model.
const TWO_WHEELER = {
  fade: 0.6, brake: 8, coast: 1.4, back: 1.2, grip: 7.5, lock: 0.6, turn: 6, lean: 0.95,
  radius: 0.42, reach: 0.55, kerb: 0.5, bounce: 0.7, side: -0.8, look: -0.12, follow: { distance: 4.1, height: 2.3 },
  box: { hu: 0.36, hv: 1, maxY: 1.1 }, stand: -0.11, motor: { idle: 34, top: 150, gears: [4, 7.5, 12, 20], volume: 0.16 },
};
const CAR = {
  name: 'car', cabin: true, cruise: 11, sprint: 18, push: 3.8, fade: 0.6, brake: 8, coast: 1.2, back: 3.5,
  // Tighter than a real car at walking pace, so every one can leave its bay.
  grip: 6, wheelbase: SEC_CAR_WHEELS.halfWheelbase * 2, lock: 1, turn: 4.5, lean: -0.1, wheel: 0.312,
  radius: 0.85, reach: 1.2, kerb: 1.4, bounce: 0.4, side: 1.4, look: -0.09, follow: { distance: 6.4, height: 2.6 },
  eye: { x: 0.36, y: 1.23, z: 0.13 }, lamps: { x: 0.62, r: 0.05, front: [0.6, 2], rear: [0.76, 2.06] }, box: { hu: 0.95, hv: 2.1, maxY: 1.55, noHeadHit: true }, stand: 0,
  motor: { idle: 26, top: 105, gears: [5, 9, 14, 22], volume: 0.11 },
};
export const VEHICLES = {
  motorcycle: {
    ...TWO_WHEELER, name: 'motorcycle', cruise: 11, sprint: 17, push: 4.4, wheelbase: 1.32, wheel: 0.3, eye: { x: 0, y: 1.52, z: 0.25 },
    lamps: { x: 0, r: 0.06, front: [0.88, 0.78], rear: [0.775, 0.91] },
    seat: { hip: { y: 0.935, z: 0.15 }, grip: { y: 1.05, z: -0.345 }, foot: { y: 0.365, z: 0.13 }, tilt: -0.3, nod: 0.22, knees: 0.26, elbows: 0.12 },
  },
  scooter: {
    ...TWO_WHEELER, name: 'scooter', cruise: 9.5, sprint: 14, push: 3.6, wheelbase: 1.19, wheel: 0.225, eye: { x: 0, y: 1.5, z: 0.3 },
    lamps: { x: 0, r: 0.05, front: [0.98, 0.58], rear: [0.685, 0.91] },
    seat: { hip: { y: 0.925, z: 0.1 }, grip: { y: 1.015, z: -0.38 }, foot: { y: 0.335, z: -0.17 }, tilt: -0.24, nod: 0.16, knees: 0.05, elbows: 0.12 },
  },
  hatch: CAR,
  saloon: CAR,
};

const HAND_REACH = 1.25;
const parked = [];

// The collision box of a vehicle that stands at height `y` with its nose along
// `heading`, where 0 is -Z.
export function vehicleBox(kind, { x, y = 0, z, heading }) {
  const { box } = VEHICLES[kind];
  return { x, z, ux: Math.cos(heading), uz: -Math.sin(heading), ...box, maxY: y + box.maxY };
}

// Lists copy `index` of a NearbyDetail `set` as free to take. `box` is its entry
// among the obstacles. A vehicle in use keeps the box but gives it no height.
export function parkVehicle(kind, set, index, { x, z, heading, box }) {
  parked.push({ kind, spec: VEHICLES[kind], set, index, x, z, heading, box, color: set.places[index].color });
}

// The closest free vehicle within reach of someone on foot, or null.
export function vehicleNear({ x, z }, list = parked) {
  let best = null, nearest = HAND_REACH;
  for (const v of list) {
    const dx = x - v.x, dz = z - v.z;
    if (v.taken || dx * dx + dz * dz > 16) continue;
    const { ux, uz, hu, hv } = v.box, u = Math.abs(dx * ux + dz * uz) - hu, w = Math.abs(-dx * uz + dz * ux) - hv;
    const d = Math.hypot(Math.max(0, u), Math.max(0, w));
    if (d < nearest) [best, nearest] = [v, d];
  }
  return best;
}

// Moves `p` out of any parked vehicle it stands in.
export function clearOfVehicles(p, radius) {
  for (const { box } of parked) if (box.maxY > 0) pushOutOfObb(p, radius, box);
}

const add = (parent, meshes) => { for (const m of meshes) { m.receiveShadow = true; parent.add(m); } };

function bikeRig(kind) {
  const spec = VEHICLES[kind], { pieces, pivots } = bikePieces(kind), group = new THREE.Group(), body = new THREE.Group();
  // Shapes face +Z and riders face -Z.
  body.rotation.y = Math.PI;
  group.add(body);
  const at = {};
  for (const name of ['steer', 'front', 'rear', 'stand']) {
    at[name] = new THREE.Group();
    at[name].position.fromArray(pivots[name]);
    (name === 'front' ? at.steer : body).add(at[name]);
    add(at[name], pieces[name]);
  }
  add(body, pieces.frame);
  at.front.position.sub(at.steer.position);
  const axis = new THREE.Vector3(0, Math.cos(pivots.rake), -Math.sin(pivots.rake));
  return {
    group,
    painted: [pieces.frame[0], pieces.steer[0]],
    update(ride) {
      group.rotation.set(ride.tilt + bikeBumpPitch(ride), ride.heading, ride.lean + bikeBumpRoll(ride), 'YXZ');
      at.steer.quaternion.setFromAxisAngle(axis, ride.steer);
      at.front.rotation.x = at.rear.rotation.x = ride.roll;
      at.stand.rotation.x = 1.35;
    },
    spec,
  };
}

function carRig(kind) {
  const spec = VEHICLES[kind], { hull, wheels, cabin, drive } = carPieces(kind), group = new THREE.Group();
  const chassis = new THREE.Group(), body = new THREE.Group();
  chassis.rotation.y = Math.PI;
  group.add(chassis);
  chassis.add(body, ...wheels.map(({ mesh, at }) => {
    mesh.position.fromArray(at);
    mesh.rotation.order = 'YXZ';
    mesh.receiveShadow = true;
    return mesh;
  }));
  add(body, hull);
  body.add(...cabin);
  return {
    group,
    painted: [hull[0]],
    update(ride) {
      group.rotation.set(ride.tilt + bikeBumpPitch(ride), ride.heading, 0, 'YXZ');
      // The body leans out of a bend and dips under braking. The wheels do not.
      body.rotation.set(-THREE.MathUtils.clamp(ride.surge * 0.0055, -0.045, 0.03), 0, -ride.lean, 'YXZ');
      for (const { mesh, steers } of wheels) mesh.rotation.set(ride.roll, steers ? THREE.MathUtils.clamp(ride.steer, -0.62, 0.62) : 0, 0);
      drive(ride.steer, ride.speed);
    },
    // From outside, the painted glass hides the cabin.
    inside(on) { for (const part of cabin) part.visible = on; },
    spec,
  };
}

const up = new THREE.Matrix4(), turn = new THREE.Quaternion(), tilt = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), spot = new THREE.Vector3();

// Where a parked vehicle stands. Two-wheelers lean left onto their side stand.
export function standMatrix(kind, { x, y, z, heading }, lean = VEHICLES[kind].stand) {
  turn.setFromEuler(tilt.set(0, heading + Math.PI, lean, 'YXZ'));
  return up.compose(spot.set(x, y, z), turn, one);
}

// Hands out vehicles. One moving copy of each kind is built on first use.
export function createGarage(parent, { onChange } = {}) {
  const rigs = {};
  return {
    near: vehicleNear,
    clear: clearOfVehicles,
    take(v) {
      v.taken = true;
      v.set.take(v.index);
      v.box.maxY = -Infinity;
      const rig = rigs[v.kind] ??= (v.spec.cabin ? carRig : bikeRig)(v.kind);
      if (!rig.group.parent) parent.add(rig.group);
      for (const mesh of rig.painted) {
        mesh.setColorAt(0, v.color);
        mesh.instanceColor.needsUpdate = true;
      }
      onChange?.();
      return {
        group: rig.group,
        inside: rig.inside,
        update(x, y, z, ride) {
          rig.group.visible = true;
          rig.group.position.set(x, y + bikeBumpLift(ride), z);
          rig.update(ride);
        },
        park() { rig.group.visible = false; },
      };
    },
    leave(v, place) {
      v.taken = false;
      Object.assign(v, { x: place.x, z: place.z, heading: place.heading });
      Object.assign(v.box, vehicleBox(v.kind, place));
      v.set.put(v.index, standMatrix(v.kind, place));
      onChange?.();
    },
  };
}
