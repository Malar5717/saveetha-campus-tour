import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Scene } from 'three';
import { BICYCLE, newRide, stepRide } from '../src/bicycle.js';
import { moveAndDetect, moveLongAndDetect } from '../src/collision.js';
import { rng } from '../src/rng.js';
import { BOUND, bikeSlots, LOT, busBays, divider, secBikes, secCars, treeBeds } from '../src/site.js';
import { createGarage, parkVehicle, vehicleBox, VEHICLES } from '../src/vehicles.js';

const EXIT_DISTANCE = 15;
const MAX_REVERSALS = 2;
const STEP = 0.25;
const POSITION_CELL = STEP;
const GRID_WIDTH = 2 * Math.ceil((EXIT_DISTANCE + STEP) / POSITION_CELL) + 1;
const HEADING_CELLS = 48;
const FULL_TURN = 2 * Math.PI;
const DIRECTIONS = [1, -1];

function parkedCarSpots() {
  const random = rng(253);
  return secCars.map(({ x, z, facing, turn }, index) => {
    const kind = index % 3 === 1 ? 'hatch' : 'saloon';
    const heading = (facing > 0 ? Math.PI : 0) + (random() - 0.5) * 0.06 - turn;
    // parkCars also draws an X offset and a paint colour for each car.
    random();
    random();
    return { x, z, heading, kind, label: `car ${index + 1}` };
  });
}

function parkedBikeSpots() {
  const random = rng(515);
  // The bus-side row uses the same random sequence before the court row.
  for (const _ of bikeSlots()) {
    if (random() < 0.24) continue;
    for (let draw = 0; draw < 4; draw++) random();
  }
  return secBikes.map(({ x, z }, index) => {
    const kind = random() < 0.38 ? 'scooter' : 'motorcycle';
    const heading = (random() - 0.5) * 0.26 - LOT.turn;
    random();
    return { x, z, heading, kind, label: `two-wheeler ${index + 1}` };
  });
}

const cars = parkedCarSpots();
const bikes = parkedBikeSpots();
const parked = [...cars, ...bikes].map((spot) => ({ spot, box: vehicleBox(spot.kind, spot) }));

function openWorld(obbs = []) {
  return { circles: [], boxes: [], obbs, arcs: [], polygons: [], foliage: [], bound: BOUND };
}

function parkingObstacles(start, reach, radius) {
  const boxes = [...busBays, ...treeBeds, divider, ...parked.filter(({ spot }) => spot !== start).map(({ box }) => box)];
  return boxes.filter(({ x, z, hu, hv }) =>
    Math.hypot(x - start.x, z - start.z) <= EXIT_DISTANCE + STEP + reach + radius + Math.hypot(hu, hv));
}

function stateKey({ x, z, heading, direction }, start) {
  const ix = Math.round((x - start.x) / POSITION_CELL);
  const iz = Math.round((z - start.z) / POSITION_CELL);
  const angle = Math.round(heading / FULL_TURN * HEADING_CELLS) % HEADING_CELLS;
  return ((ix * GRID_WIDTH + iz) * HEADING_CELLS + (angle + HEADING_CELLS) % HEADING_CELLS) * 2 + (direction > 0 ? 1 : 0);
}

function canExit(start) {
  const spec = VEHICLES[start.kind];
  const { reach = 0, radius, wheelbase } = spec;
  const world = openWorld(parkingObstacles(start, reach, radius));
  const ride = newRide(0, spec);
  // Settle steering at rest to get the low-speed limit from the game.
  stepRide(ride, { throttle: 0, steer: -1 }, 10);
  const turnPerStep = STEP * Math.tan(ride.steer) / wheelbase;
  const arcChord = turnPerStep ? STEP * Math.sin(turnPerStep / 2) / (turnPerStep / 2) : STEP;
  // The game offsets the course of a long vehicle from its nose direction.
  const courseOffset = reach ? Math.atan(Math.tan(ride.steer) / 2) : 0;
  const steering = [
    { turn: 0, offset: 0, chord: STEP },
    { turn: turnPerStep, offset: courseOffset, chord: arcChord },
    { turn: -turnPerStep, offset: -courseOffset, chord: arcChord },
  ];
  const seen = new Map();
  const buckets = Array.from({ length: Math.ceil(EXIT_DISTANCE / STEP) }, () => []);
  buckets[0].push({ ...start, direction: 0, reversals: 0 });
  let farthest = 0;

  // Follow states farthest from the bay first. A less costly visit can still
  // reopen a cell and use the remaining direction changes.
  while (farthest >= 0) {
    const current = buckets[farthest].pop();
    if (!current) {
      farthest--;
      continue;
    }
    if (seen.get(stateKey(current, start)) < current.reversals) continue;
    for (const direction of DIRECTIONS) {
      const reversals = current.reversals + Number(current.direction !== 0 && current.direction !== direction);
      if (reversals > MAX_REVERSALS) continue;
      for (const { turn, offset, chord } of steering) {
        const heading = current.heading + direction * turn;
        const ux = -Math.sin(heading), uz = -Math.cos(heading);
        const course = (current.heading + heading) / 2 + offset;
        const dx = -Math.sin(course) * direction * chord, dz = -Math.cos(course) * direction * chord;
        const end = { x: current.x + dx, z: current.z + dz, heading, direction, reversals };
        const key = stateKey(end, start);
        if (seen.get(key) <= reversals) continue;
        const probe = { x: current.x, z: current.z };
        const { hit } = reach
          ? moveLongAndDetect(probe, dx, dz, { ux, uz, reach, radius }, world)
          : moveAndDetect(probe, dx, dz, radius, world);
        if (hit) continue;
        const distance = Math.hypot(end.x - start.x, end.z - start.z);
        if (distance >= EXIT_DISTANCE) return true;
        const bucket = Math.floor(distance / STEP);
        seen.set(key, reversals);
        buckets[bucket].push(end);
        farthest = Math.max(farthest, bucket);
      }
    }
  }
  return false;
}

function blockedSpots(spots) {
  return spots.filter((spot) => !canExit(spot)).map(({ label }) => label);
}

test('every car can drive at least 15 m from its bay with at most two reversals', () => {
  assert.deepEqual(blockedSpots(cars), []);
});

test('every two-wheeler can drive at least 15 m from its place with at most two reversals', () => {
  assert.deepEqual(blockedSpots(bikes), []);
});

test('leaving a vehicle moves and rotates its collision box and changes where it can be found', () => {
  const kind = cars[0].kind;
  const start = { ...cars[0], y: 0.05 };
  const end = { ...start, x: start.x + EXIT_DISTANCE, heading: Math.PI / 2 };
  const box = vehicleBox(kind, start);
  const world = openWorld([box]);
  const set = { places: [{ color: new Color() }], take() {}, put() {} };
  const garage = createGarage(new Scene());
  parkVehicle(kind, set, 0, { ...start, box });
  const vehicle = garage.near(start);
  assert.ok(vehicle);

  garage.take(vehicle);
  assert.equal(garage.near(start), null);
  garage.leave(vehicle, end);

  assert.equal(world.obbs[0], vehicle.box);
  assert.deepEqual(box, {
    x: end.x,
    z: end.z,
    ux: Math.cos(end.heading),
    uz: -Math.sin(end.heading),
    ...VEHICLES[kind].box,
    maxY: end.y + VEHICLES[kind].box.maxY,
  });
  assert.equal(vehicle.heading, end.heading);
  assert.equal(garage.near(end), vehicle);
  assert.equal(garage.near(start), null);
});

function boxesOverlap(a, b) {
  // Rectangles are separate if either local axis of either box has a gap.
  const dx = b.x - a.x, dz = b.z - a.z;
  const axes = [[a.ux, a.uz], [-a.uz, a.ux], [b.ux, b.uz], [-b.uz, b.ux]];
  const extent = (box, x, z) =>
    box.hu * Math.abs(x * box.ux + z * box.uz) + box.hv * Math.abs(z * box.ux - x * box.uz);
  return axes.every(([x, z]) => Math.abs(dx * x + dz * z) < extent(a, x, z) + extent(b, x, z));
}

test('parked vehicle collision boxes start without overlaps', () => {
  for (const [index, a] of parked.entries()) {
    for (const b of parked.slice(index + 1)) {
      assert.ok(!boxesOverlap(a.box, b.box), `${a.spot.label} overlaps ${b.spot.label}`);
    }
  }
});

test('releasing throttle brings cars to a smooth stop while bicycles keep coasting with momentum', () => {
  const car = newRide(0, VEHICLES.saloon);
  const bike = newRide(0, BICYCLE);
  car.speed = VEHICLES.saloon.cruise;
  bike.speed = BICYCLE.cruise;

  // Release throttle for 2 seconds.
  for (let i = 0; i < 120; i++) {
    stepRide(car, { throttle: 0, steer: 0, sprint: false }, 1 / 60);
    stepRide(bike, { throttle: 0, steer: 0, sprint: false }, 1 / 60);
  }
  assert.equal(car.speed, 0, `car should come to a stop within 2 s of releasing throttle, got ${car.speed.toFixed(2)}`);
  assert.ok(bike.speed > 5, `bicycle should keep coasting with momentum, got ${bike.speed.toFixed(2)}`);

  // Adding steering (W + A) while cruising does not brake the car sharply.
  const turning = newRide(0, VEHICLES.saloon);
  turning.speed = VEHICLES.saloon.cruise;
  const diag = Math.SQRT1_2;
  for (let i = 0; i < 15; i++) stepRide(turning, { throttle: diag, steer: -diag, sprint: false }, 1 / 60);
  assert.ok(turning.speed > 10.2, `W + A should ease gently rather than brake hard, got ${turning.speed.toFixed(2)}`);

  // Pressing W while reversing stops faster than letting go of S.
  const revBrake = newRide(0, VEHICLES.saloon);
  const revCoast = newRide(0, VEHICLES.saloon);
  revBrake.speed = revCoast.speed = -VEHICLES.saloon.back;
  for (let i = 0; i < 15; i++) {
    stepRide(revBrake, { throttle: 1, steer: 0, sprint: false }, 1 / 60);
    stepRide(revCoast, { throttle: 0, steer: 0, sprint: false }, 1 / 60);
  }
  assert.ok(Math.abs(revBrake.speed) < Math.abs(revCoast.speed), 'pressing W in reverse should brake faster than coasting');
});
