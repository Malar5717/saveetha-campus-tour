import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStudentBodies } from '../src/student-bodies.js';
import { figureShapes } from '../src/figure.js';

const student = (id, z, extra = {}) => ({ id, gender: id % 2 ? 'female' : 'male', look: id % 6, x: 0, y: 0, z, yaw: 0, speed: 0, phase: 0, lift: 0, headYaw: 0, state: 'walk', ...extra });
const cameraAt = (z) => ({ position: new THREE.Vector3(0, 1.6, z) });
function setup(tier = 'high') {
  const bodies = createStudentBodies(new THREE.Group(), { tier });
  const crowd = bodies.group.getObjectByName('student-crowd');
  return {
    bodies,
    crowd,
    jointed: () => bodies.group.children.filter((o) => o.name === 'student' && o.visible),
    far: () => Array.from({ length: 128 }, (_, i) => i).filter((i) => i % 2 === 0 && crowd.getVisibleAt(i)).map((i) => i / 2),
  };
}
// World points under the shoes of the one jointed figure on show.
function soles(figure) {
  figure.updateMatrixWorld(true);
  const shoes = [];
  figure.traverse((o) => { if (o.geometry === figureShapes().sole) shoes.push(o); });
  return shoes.map((shoe) => new THREE.Vector3(0, -0.4325, 0).applyMatrix4(shoe.matrixWorld));
}

test('only the nearest few are jointed, up to the tier limit', () => {
  const students = Array.from({ length: 25 }, (_, i) => student(i, -2 - i));
  for (const [tier, limit] of [['low', 2], ['mid', 3], ['high', 5]]) {
    const view = setup(tier);
    view.bodies.update(0.016, students, cameraAt(0));
    assert.deepEqual(view.jointed().map((o) => Math.round(-o.position.z) - 2).sort((a, b) => a - b), [...Array(limit).keys()]);
    assert.deepEqual(view.far(), [...Array(25).keys()].slice(limit));
  }
});

test('a jointed figure is not traded for a barely nearer student', () => {
  const view = setup('low');
  const students = [student(0, -5), student(1, -6), student(2, -7)];
  view.bodies.update(0.016, students, cameraAt(0));
  students[2].z = -5.5;
  view.bodies.update(0.016, students, cameraAt(0));
  assert.deepEqual(view.far(), [2]);
  students[2].z = -3;
  view.bodies.update(0.016, students, cameraAt(0));
  assert.deepEqual(view.far(), [1]);
});

test('students past sight are hidden, without flicker at the edge', () => {
  const view = setup(), students = [student(0, 0)];
  const at = (d) => { view.bodies.update(0.016, students, cameraAt(d)); return view.far().length; };
  assert.equal(at(111), 0);
  assert.equal(at(100), 1);
  assert.equal(at(111), 1);
  assert.equal(at(114), 0);
  assert.equal(at(111), 0);
});

test('a planted foot stays where it is while the body walks over it', () => {
  const view = setup(), walker = student(0, 0, { speed: 1.3 });
  for (let i = 0; i < 100; i++) view.bodies.update(0.05, [walker], cameraAt(3));
  let last = null;
  // The left foot is down for the first half of a cycle and the right for the second.
  for (let k = 1; k < 40; k++) {
    const turn = k / 40, side = turn < 0.5 ? 0 : 1;
    walker.phase = turn * Math.PI * 2;
    walker.z = -turn * 1.4;
    view.bodies.update(0.016, [walker], cameraAt(3));
    const foot = soles(view.jointed()[0])[side];
    if (last?.side === side) assert.ok(Math.hypot(foot.x - last.foot.x, foot.z - last.foot.z) < 0.012, `slid at ${turn}`);
    assert.ok(foot.y > -0.02 && foot.y < 0.05, `off the ground by ${foot.y}`);
    last = { side, foot };
  }
});

test('a standing student has both soles on the ground and a jump lifts them', () => {
  const view = setup(), walker = student(0, 0, { y: 2 });
  view.bodies.update(0.016, [walker], cameraAt(3));
  for (const foot of soles(view.jointed()[0])) assert.ok(Math.abs(foot.y - 2) < 0.01);
  const standing = view.bodies.headAt(0, new THREE.Vector3()).y;
  assert.ok(standing > 3.4 && standing < 3.7);
  walker.lift = 0.5;
  view.bodies.update(0.016, [walker], cameraAt(3));
  for (const foot of soles(view.jointed()[0])) assert.ok(foot.y > 2.5);
  assert.ok(view.bodies.headAt(0, new THREE.Vector3()).y > standing + 0.45);
});

test('heads turn, near and far', () => {
  const view = setup('low'), matrix = new THREE.Matrix4(), turn = new THREE.Euler(0, 0, 0, 'YXZ');
  const students = [student(0, -2, { headYaw: 0.8 }), student(1, -3), student(2, -50, { yaw: 0.3, headYaw: -0.6 })];
  view.bodies.update(0.016, students, cameraAt(0));
  const near = view.jointed().find((o) => o.position.z === -2);
  let head = null;
  near.traverse((o) => { if (o.geometry === figureShapes().head) head = o.parent; });
  assert.equal(head.rotation.y, 0.8);
  view.crowd.getMatrixAt(5, matrix);
  assert.ok(Math.abs(turn.setFromRotationMatrix(matrix.extractRotation(matrix)).y + 0.3) < 1e-5);
});

test('students can leave, and unknown ids have no head', () => {
  const view = setup('low');
  view.bodies.update(0.016, [student(7, -2), student(8, -3), student(9, -50)], cameraAt(0));
  assert.equal(view.bodies.headAt(3, new THREE.Vector3()), null);
  view.bodies.update(0, [], cameraAt(0));
  assert.equal(view.jointed().length, 0);
  assert.deepEqual(view.far(), []);
  assert.equal(view.bodies.headAt(7, new THREE.Vector3()), null);
});
