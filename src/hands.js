import * as THREE from 'three';
import { pipe } from './loft.js';

// Build the grasp in a local frame so it also fits an inclined steering rim.
export function gripArm(parts, { hand, along, elbow, side, skin, sleeve }) {
  const origin = new THREE.Vector3(...hand), from = new THREE.Vector3(...elbow);
  const across = new THREE.Vector3(...along).normalize();
  const forward = origin.clone().sub(from).projectOnPlane(across).normalize();
  const up = forward.clone().cross(across);
  if (up.y < 0) {
    across.negate();
    up.negate();
  }
  const frame = new THREE.Matrix4().makeBasis(across, up, forward).setPosition(origin);
  const pad = (x, y, z, w, h, d) => {
    const g = new THREE.SphereGeometry(1, 9, 6).scale(w, h, d).translate(x, y, z);
    parts.add(g.applyMatrix4(frame), skin);
  };
  pad(0, 0.021, -0.022, 0.047, 0.023, 0.051);
  pad(-side * 0.026, 0.002, -0.026, 0.024, 0.023, 0.033);
  for (let i = 0; i < 4; i++) {
    const x = side * (i - 1.5) * 0.021, r = 0.011 - (i === 3 ? 0.002 : 0);
    const finger = [[x, 0.027, -0.012], [x, 0.026, 0.012], [x, 0.009, 0.027],
      [x, -0.014, 0.024], [x, -0.024, 0.005]];
    parts.add(pipe(finger, r, 7, 10).applyMatrix4(frame), skin);
    pad(x, -0.024, 0.005, r, r, r);
  }
  const thumb = [[-side * 0.036, 0.01, -0.031], [-side * 0.047, -0.013, -0.019],
    [-side * 0.04, -0.028, 0], [-side * 0.019, -0.032, 0.008]];
  parts.add(pipe(thumb, 0.013, 7, 9).applyMatrix4(frame), skin);
  pad(...thumb.at(-1), 0.013, 0.013, 0.013);

  const axis = origin.clone().sub(from).normalize();
  const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const section = (start, end, top, bottom, colour) => {
    const g = new THREE.CylinderGeometry(top, bottom, end - start, 12);
    const centre = origin.clone().addScaledVector(axis, -(start + end) / 2);
    parts.add(g.applyQuaternion(rotation).translate(...centre.toArray()), colour);
  };
  section(0.028, 0.113, 0.029, 0.034, skin);
  section(0.085, 0.114, 0.037, 0.039, sleeve);
  section(0.11, origin.distanceTo(from), 0.041, 0.057, sleeve);
}
