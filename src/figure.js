import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loft, pipe, smoothSeams } from './loft.js';

// Body shapes for the walking figure, in metres with -Z in front. Every shape
// hangs from the joint that moves it. They show a student in general and copy
// no real person.
const UPRIGHT = Math.PI / 2;
const step = THREE.MathUtils.smoothstep;
const bell = (d, width) => Math.exp(-((d / width) ** 2));

// A round body along Y. Each station is [y, z, half width, half depth, squareness].
const tall = (stations, sides = 16, steps = 4) => outward(loft(stations.map(([y, z, w, d, e = 2]) => [y, z, w, d, e, UPRIGHT]), { sides, steps }));

// Turns the skin the right way round. A negative volume means it faces inwards.
function outward(g) {
  const p = g.attributes.position, { array: index } = g.index, [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  let volume = 0;
  for (let i = 0; i < index.length; i += 3) volume += a.fromBufferAttribute(p, index[i]).dot(b.fromBufferAttribute(p, index[i + 1]).cross(c.fromBufferAttribute(p, index[i + 2])));
  if (volume >= 0) return g;
  index.reverse();
  g.computeVertexNormals();
  smoothSeams(g);
  return g;
}

// Folds in cloth: `depth` gives their size at a height.
function fold(g, depth, seed) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const crease = Math.sin(y * 46 + Math.sin(a * 2 + seed) * 2.4) * 0.6 + Math.sin(y * 21 - a * 3 + seed * 2) * 0.5 + Math.sin(a * 7 + y * 12 + seed) * 0.35;
    const d = crease * depth(y);
    p.setXYZ(i, x + n.getX(i) * d, y, z + n.getZ(i) * d);
  }
  g.computeVertexNormals();
  smoothSeams(g);
  return g;
}

const paint = (g, colorAt) => {
  const p = g.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) (typeof colorAt === 'string' ? c.set(colorAt) : c.set(...colorAt(p.getX(i), p.getY(i), p.getZ(i)))).toArray(colors, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
};

// Skull and face. (x, y, z) is a direction from the middle of the head.
const HEAD = { y: 0.175, w: 0.077, h: 0.118, d: 0.097 };
function skull(x, y, z) {
  const low = step(-y, 0.05, 1), front = step(-z, 0.1, 0.75);
  let px = x * HEAD.w * (1 - 0.25 * low), py = y * HEAD.h, pz = z * HEAD.d;
  // The jaw stays forward and the nape goes in under the back of the head.
  pz *= z > 0 ? 1 - 0.36 * low : 1 - 0.06 * low;
  pz *= z > 0 ? 1.05 : 1 + 0.42 * step(-y, 0.35, 0.95);
  const side = Math.abs(px);
  let out = 0;
  out -= 0.0085 * bell(side - 0.031, 0.015) * bell(py - 0.013, 0.011);
  out += 0.003 * bell(side - 0.03, 0.02) * bell(py - 0.031, 0.007);
  out += 0.004 * bell(side - 0.043, 0.016) * bell(py + 0.014, 0.018);
  // Bridge, tip and wings of the nose.
  out += (0.006 + 0.0125 * step(0.02 - py, 0, 0.04)) * bell(px, 0.0085) * step(py, -0.031, -0.021) * step(0.03 - py, 0, 0.012);
  out += 0.006 * bell(side - 0.011, 0.007) * bell(py + 0.021, 0.007);
  out += 0.0035 * bell(px, 0.024) * bell(py + 0.052, 0.011);
  out += 0.004 * bell(px, 0.02) * bell(py + 0.092, 0.017);
  return [px, HEAD.y + py, pz - out * front];
}

function sphere(across, down, at) {
  const g = new THREE.SphereGeometry(1, across, down), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals();
  smoothSeams(g);
  return g;
}

function headShape() {
  const face = paint(sphere(48, 36, skull), (x, y, z) => {
    if (z > -0.02) return [1, 1, 1];
    const dy = y - HEAD.y;
    const lips = bell(x, 0.021) * bell(dy + 0.052, 0.0062), socket = bell(Math.abs(x) - 0.031, 0.015) * bell(dy - 0.012, 0.011);
    const flush = bell(Math.abs(x) - 0.04, 0.02) * bell(dy + 0.02, 0.02) + bell(x, 0.012) * bell(dy + 0.024, 0.01);
    return [1 - 0.18 * lips - 0.16 * socket + 0.04 * flush, 1 - 0.46 * lips - 0.22 * socket - 0.05 * flush, 1 - 0.4 * lips - 0.2 * socket - 0.06 * flush];
  });
  const ears = [-1, 1].map((s) => {
    const ear = new THREE.TorusGeometry(0.019, 0.0062, 8, 18).scale(0.72, 1.3, 1.5);
    const cup = new THREE.SphereGeometry(0.017, 10, 8).scale(0.7, 1.3, 0.35);
    return [ear, cup].map((g) => paint(g.rotateY(s * 1.25).rotateX(-0.15).translate(s * 0.075, HEAD.y + 0.002, 0.012), '#f0dcd2'));
  }).flat();
  return mergeGeometries([face, ...ears]);
}

// Eyes with lids, and brows. They keep their own colours.
function eyeShapes() {
  const parts = [];
  for (const s of [-1, 1]) {
    const at = (g) => g.translate(s * 0.0315, HEAD.y + 0.0125, -0.0785);
    parts.push(paint(at(new THREE.SphereGeometry(0.0118, 18, 14)), '#e4ddd4'));
    const iris = new THREE.SphereGeometry(0.0123, 16, 10, 0, Math.PI * 2, 0, 0.5).rotateX(-Math.PI / 2 + 0.04);
    parts.push(paint(at(iris), '#20130d'));
    // A thin dark lash line along the upper lid.
    parts.push(paint(at(new THREE.TorusGeometry(0.0119, 0.0013, 6, 18, Math.PI * 0.9).rotateZ(0.16).scale(1, 0.52, 1).translate(0, 0.0006, -0.0068)), '#17100d'));
    const brow = pipe([[s * 0.013, 0.205, -0.1015], [s * 0.028, 0.2105, -0.0985], [s * 0.042, 0.209, -0.089], [s * 0.05, 0.204, -0.0795]], 0.0032, 6, 12).scale(1, 1, 1);
    parts.push(paint(brow, '#15100e'));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

const lids = () => mergeGeometries([-1, 1].map((s) => paint(new THREE.SphereGeometry(0.0132, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(0.34).translate(s * 0.0315, HEAD.y + 0.0128, -0.0785), '#dcc2b4')));

// Hair grows from the skull above a hairline and carries fine ridges.
function hair(female) {
  return sphere(68, 34, (x, y, z) => {
    const [px, py, pz] = skull(x, y, z), around = Math.atan2(x, -z);
    const away = Math.abs(around) / Math.PI;
    // The line runs over the forehead, dips before the ear and drops to the nape.
    const line = away < 0.36 ? THREE.MathUtils.lerp(female ? 0.6 : 0.56, 0.16, step(away, 0.12, 0.36)) : THREE.MathUtils.lerp(0.16, female ? -0.42 : -0.5, step(away, 0.42, 0.7));
    const grown = step(y, line - 0.05, line + 0.13);
    const top = step(y, 0.2, 0.95), front = step(-z, 0.2, 0.9);
    let thick = female ? 0.011 + 0.006 * top : 0.007 + 0.019 * top + 0.012 * front * step(y, 0.4, 0.75);
    if (female) thick -= 0.006 * bell(px, 0.006) * step(y, 0.5, 0.8);
    thick += (Math.sin(around * 34 + y * 7) + Math.sin(around * 57 - y * 11 + 1.3)) * (female ? 0.0007 : 0.0013);
    const d = grown * thick - (1 - grown) * 0.006;
    return [px + x * d, py + y * d * 1.05, pz + z * d];
  });
}

function handShape(side) {
  const parts = [tall([[0.035, 0, 0.022, 0.026], [0.015, 0, 0.021, 0.029], [-0.012, 0, 0.0165, 0.038, 2.5], [-0.04, 0, 0.014, 0.039, 2.6], [-0.05, 0, 0.01, 0.034, 2.4]], 12, 2)];
  for (let i = 0; i < 4; i++) {
    const z = -0.0285 + i * 0.019, long = [0.9, 1, 0.94, 0.74][i];
    parts.push(pipe([[0, -0.036, z], [side * 0.002, -0.036 - 0.03 * long, z], [side * -0.012, -0.036 - 0.054 * long, z], [side * -0.03, -0.036 - 0.062 * long, z]], 0.0087, 6, 6));
    parts.push(new THREE.SphereGeometry(0.0087, 6, 4).translate(side * -0.03, -0.036 - 0.062 * long, z));
  }
  parts.push(pipe([[0, 0.004, -0.026], [side * -0.008, -0.018, -0.045], [side * -0.017, -0.046, -0.047]], 0.0098, 8, 8), new THREE.SphereGeometry(0.0098, 8, 6).translate(side * -0.017, -0.046, -0.047));
  for (const g of parts) g.deleteAttribute('uv');
  return mergeGeometries(parts);
}

let shapes;
export function figureShapes() {
  if (shapes) return shapes;
  const shin = tall([[0.03, 0, 0.02, 0.02], [0.02, -0.004, 0.05, 0.052], [0, -0.002, 0.057, 0.06], [-0.1, 0.008, 0.055, 0.061], [-0.24, 0.008, 0.05, 0.055], [-0.345, 0.004, 0.053, 0.058], [-0.372, 0.002, 0.056, 0.061], [-0.374, 0.002, 0.048, 0.053]], 18, 5);
  shapes = {
    chestMale: fold(tall([[-0.115, 0.002, 0.15, 0.11, 2.5], [-0.118, 0.002, 0.168, 0.127, 2.5], [-0.02, 0, 0.166, 0.122, 2.4], [0.12, -0.003, 0.167, 0.118, 2.4], [0.28, -0.008, 0.182, 0.12, 2.5], [0.39, -0.005, 0.192, 0.114, 2.4], [0.45, 0.002, 0.184, 0.1, 2.2], [0.492, 0.009, 0.134, 0.082], [0.526, 0.01, 0.073, 0.066], [0.53, 0.01, 0.062, 0.058]], 28, 5),
      (y) => 0.0028 + 0.0032 * step(0.16 - y, 0, 0.2) - 0.002 * step(y, 0.4, 0.5), 1.7),
    chestFemale: fold(tall([[-0.135, 0.004, 0.15, 0.12, 2.4], [-0.138, 0.004, 0.174, 0.134, 2.4], [-0.02, 0.002, 0.165, 0.124, 2.4], [0.12, 0, 0.134, 0.099, 2.2], [0.27, -0.012, 0.146, 0.114, 2.2], [0.36, -0.011, 0.16, 0.112, 2.3], [0.445, 0.002, 0.156, 0.09, 2.2], [0.488, 0.008, 0.112, 0.072], [0.522, 0.01, 0.062, 0.058], [0.524, 0.01, 0.055, 0.052]], 28, 5),
      (y) => 0.0022 + 0.0024 * step(0.1 - y, 0, 0.2) - 0.0015 * step(y, 0.38, 0.48), 0.6),
    collar: new THREE.TorusGeometry(1, 0.12, 8, 30).rotateX(Math.PI / 2).scale(0.064, 0.05, 0.06),
    pelvis: tall([[-0.09, 0.004, 0.09, 0.08], [-0.05, 0.004, 0.146, 0.104, 2.4], [0.02, 0.002, 0.148, 0.104, 2.4], [0.06, 0, 0.135, 0.095]], 20, 3),
    thigh: fold(tall([[0.05, 0, 0.03, 0.04], [0.03, 0, 0.062, 0.085], [-0.05, 0.002, 0.069, 0.09], [-0.13, 0.001, 0.075, 0.086], [-0.2, 0, 0.074, 0.08], [-0.34, -0.002, 0.061, 0.066], [-0.42, -0.003, 0.055, 0.058], [-0.44, -0.002, 0.03, 0.03]], 18, 5), (y) => 0.0018 + 0.002 * bell(y + 0.02, 0.07) + 0.002 * bell(y + 0.4, 0.06), 0.4),
    shin: fold(shin, (y) => 0.0014 + 0.0024 * bell(y, 0.05) + 0.0034 * bell(y + 0.35, 0.06), 2.6),
    shoe: loft([[-0.392, 0.064, 0.01, 0.012], [-0.376, 0.056, 0.034, 0.042, 2.5], [-0.37, 0.015, 0.0385, 0.05, 2.5], [-0.378, -0.04, 0.042, 0.043, 2.5], [-0.393, -0.1, 0.0455, 0.029, 2.5], [-0.401, -0.15, 0.041, 0.021, 2.3], [-0.407, -0.182, 0.022, 0.013], [-0.41, -0.19, 0.006, 0.005]], { sides: 16, steps: 3 }).scale(1, 1, 0.9),
    sole: loft([[-0.42, 0.071, 0.012, 0.009, 3], [-0.42, 0.062, 0.035, 0.0125, 4], [-0.42, 0, 0.041, 0.0125, 4], [-0.42, -0.09, 0.0485, 0.0125, 4], [-0.42, -0.155, 0.043, 0.012, 4], [-0.419, -0.194, 0.018, 0.01, 3], [-0.418, -0.199, 0.005, 0.005]], { sides: 16, steps: 3 }).scale(1, 1, 0.9),
    teeSleeve: fold(tall([[0.034, 0, 0.0005, 0.0005], [0.0335, 0, 0.012, 0.014], [0.018, 0, 0.044, 0.053], [-0.02, 0, 0.059, 0.07], [-0.08, 0, 0.061, 0.07], [-0.185, 0, 0.065, 0.072], [-0.19, 0, 0.054, 0.06]], 18, 4), (y) => 0.002 + 0.002 * step(-y, 0.02, 0.12), 3.1),
    longSleeve: fold(tall([[0.032, 0, 0.0005, 0.0005], [0.0315, 0, 0.012, 0.014], [0.016, 0, 0.038, 0.047], [-0.02, 0, 0.05, 0.06], [-0.09, 0, 0.049, 0.054], [-0.2, 0, 0.043, 0.046], [-0.275, 0, 0.041, 0.043], [-0.3, 0, 0.02, 0.02]], 16, 4), (y) => 0.0014 + 0.0022 * step(-y, 0.12, 0.26), 0.9),
    forearm: fold(tall([[0.025, 0, 0.018, 0.018], [0.01, 0, 0.038, 0.04], [-0.04, 0, 0.042, 0.043], [-0.15, 0, 0.036, 0.037], [-0.225, 0, 0.032, 0.034], [-0.229, 0, 0.025, 0.027]], 16, 4), (y) => 0.0013 + 0.0016 * bell(y, 0.06), 2.2),
    flareSleeve: fold(tall([[0.025, 0, 0.018, 0.018], [0.01, 0, 0.038, 0.04], [-0.06, 0, 0.043, 0.045], [-0.16, 0, 0.049, 0.052], [-0.222, 0, 0.057, 0.061], [-0.223, 0, 0.05, 0.054]], 18, 4), (y) => 0.0014 + 0.003 * step(-y, 0.08, 0.2), 1.2),
    handLeft: handShape(-1),
    handRight: handShape(1),
    neck: tall([[-0.06, 0.012, 0.062, 0.06], [-0.01, 0.01, 0.049, 0.051], [0.05, 0.012, 0.045, 0.05], [0.12, 0.018, 0.044, 0.05]], 20, 4),
    head: headShape(),
    lids: lids(),
    eyes: eyeShapes(),
    hairMale: hair(false),
    hairFemale: hair(true),
    band: new THREE.TorusGeometry(0.0195, 0.0065, 8, 16).rotateX(0.5),
    tail: fold(tall([[0.004, -0.004, 0.012, 0.012], [-0.004, 0.012, 0.02, 0.02], [-0.05, 0.036, 0.031, 0.029], [-0.14, 0.046, 0.036, 0.03], [-0.25, 0.04, 0.03, 0.025], [-0.34, 0.026, 0.015, 0.013], [-0.37, 0.02, 0.003, 0.003]], 20, 5), () => 0.0016, 4.2),
  };
  return shapes;
}
