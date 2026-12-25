import { BENCH } from './bench-path.js';
import { CONCRETE_RING, RING_STACKS } from './bench-works.js';
import { WALK, blockToWorld, walkPoint } from './site.js';
import { canStand } from './stand.js';
import { createStudentBodies } from './student-bodies.js';
import { createMinds } from './student-minds.js';
import { createStudentTalk } from './student-talk.js';
import { groundRise } from './terrain.js';
import { floorAt } from './walk.js';

const COUNT = 5;
// Metres. Shoulders need less room than the visitor's walking radius.
const RADIUS = 0.25;
// The visitor stops this far from the middle of a student, plus their own radius.
const SOLID = 0.15;
// Footprint of a ridden two-wheeler, which has no box of its own.
const TWO_WHEELER = { hu: 0.35, hv: 0.95 };

// Metres out from the seats. The path is open except beside the concrete rings,
// where one person at a time fits between a ring and the seats.
const OPEN = { w: 1.15, lane: 0.4 };
const seatEdge = BENCH.depth / 2, ringEdge = CONCRETE_RING.w - CONCRETE_RING.radius;
const TIGHT = { w: (seatEdge + ringEdge) / 2, lane: 0 };

// The bench walk from the canteens to the porch, clear of the inspection boxes.
export function benchRoute() {
  const route = [];
  for (let s = 3.4; s <= WALK.end - 1.5; s += 0.5) {
    const ring = Math.min(...RING_STACKS.map((r) => Math.abs(r.s - s)));
    const t = Math.min(1, Math.max(0, (ring - 1) / 2)), open = t * t * (3 - 2 * t);
    const p = walkPoint(s, TIGHT.w + (OPEN.w - TIGHT.w) * open), { x, z } = blockToWorld(p.u, p.v);
    route.push({ x, y: floorAt(x, z), z, lane: TIGHT.lane + (OPEN.lane - TIGHT.lane) * open });
  }
  return route;
}

// Invented students on the canteen walk. They are not a count of real people.
export function createStudents({ scene, q, world, camera, canvas, button, bubble }) {
  const minds = createMinds({ count: COUNT, route: benchRoute(), seed: 134 });
  const bodies = createStudentBodies(scene, q);
  const talk = createStudentTalk({
    button, bubble, camera, canvas,
    onTalk: (id, seconds) => minds.talkTo(id, seconds),
    // Bodies stand on level ground, and the drawing bends to the slope.
    headAt(id, out) {
      bodies.headAt(id, out);
      out.y += groundRise(out.x, out.z);
      return out;
    },
  });
  const car = { x: 0, z: 0, heading: 0, speed: 0, hu: 0, hv: 0 };
  const around = {
    visitor: null, vehicle: null, groundAt: floorAt,
    canStand: (x, z) => canStand(x, z, floorAt(x, z), world, RADIUS),
  };

  for (const student of minds.students) student.r = SOLID;
  const nobody = [];

  return {
    students: minds.students,
    // `visitor` is where the viewer stands or drives, or null from the air.
    // `ride` is the vehicle in use. `canTalk` is false while something else has the screen.
    update(dt, { visitor, ride, canTalk, outdoors }) {
      bodies.group.visible = outdoors;
      world.people = outdoors ? minds.students : nobody;
      if (!outdoors) {
        talk.update(dt, minds.students, null);
        return;
      }
      around.visitor = ride ? null : visitor;
      around.vehicle = ride ? car : null;
      if (ride) {
        const { hu, hv } = ride.spec.box ?? TWO_WHEELER;
        car.x = visitor.x;
        car.z = visitor.z;
        car.heading = ride.heading;
        car.speed = ride.speed;
        car.hu = hu;
        car.hv = hv;
      }
      minds.step(dt, around);
      bodies.update(dt, minds.students, camera);
      talk.update(dt, minds.students, canTalk ? around.visitor : null);
    },
  };
}
