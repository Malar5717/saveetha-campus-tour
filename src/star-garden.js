import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { concreteMaterial, mesh } from './materials.js';
import { weather } from './weather.js';
import { valueNoise, fbm, interlockingPavers, canvasTexture } from './textures.js';
import { rng } from './rng.js';
import { BARE, BEDS, BED_RIM, HEDGE, HEDGES, STAR, gardenHeight, inside, moundHeight, toEdge } from './garden-site.js';

// Cuts a polygon into small tiles, so it can carry a mound or a change of colour.
function tiles(points, size, height, tone) {
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]), position = [], color = [];
  const put = ([x, z]) => {
    position.push(x, height(x, z), z);
    color.push(...tone(x, z));
  };
  const cut = (shape, axis, limit, sign) => shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length], da = (a[axis] - limit) * sign, db = (b[axis] - limit) * sign, out = da >= 0 ? [a] : [];
    if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    return out;
  });
  for (let x = Math.min(...xs); x < Math.max(...xs); x += size) {
    const strip = cut(cut(points, 0, x, 1), 0, x + size, -1);
    if (strip.length < 3) continue;
    for (let z = Math.min(...zs); z < Math.max(...zs); z += size) {
      const cell = cut(cut(strip, 1, z, 1), 1, z + size, -1);
      if (cell.length < 3) continue;
      const faces = THREE.ShapeUtils.triangulateShape(cell.map((p) => new THREE.Vector2(...p)), []);
      for (const [a, b, c] of faces) {
        const [p, q, r] = [cell[a], cell[b], cell[c]], turn = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
        if (Math.abs(turn) > 1e-7) for (const v of turn < 0 ? [p, q, r] : [p, r, q]) put(v);
      }
    }
  }
  const g = new THREE.BufferGeometry(), normal = new Float32Array(position.length), uv = new Float32Array(position.length / 3 * 2), e = .25;
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i], z = position[i + 2], n = new THREE.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
    normal.set([n.x, n.y, n.z], i);
    uv.set([x, -z], i / 3 * 2);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}

const scaleUV = (g, k) => {
  for (let i = 0, uv = g.attributes.uv; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k);
  return g;
};

const noise = valueNoise(5107);
const drift = (x, z, metres) => fbm(noise, ((x / metres) % 1 + 1) % 1, ((z / metres) % 1 + 1) % 1, 8, 8, 4);
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const linear = (hex) => new THREE.Color(hex).toArray();

// Where the pavers are red: x, z, radius. The rest are cream (imagery of March 2026).
const RED = [[-174, 17, 9], [-154, 45, 9], [-157, 53, 9], [-150, 38, 6], [-131, 20, 9], [-134.5, 37, 7], [-117, 27, 8], [-125, 35, 5], [-113, 77, 8], [-108, 73, 5]];

// Every stone takes its own shade. `laid` carries how red the ground is, how near the
// kerb, and how dusty.
function paving(tex) {
  const g = tiles(STAR, .9, () => .05, (x, z) => [
    Math.max(0, ...RED.map(([a, b, r]) => 1 - Math.hypot(x - a, z - b) / r)),
    1 - Math.min(1, Math.min(toEdge(STAR, x, z), ...BEDS.map((bed) => (inside(bed.points, x, z) ? 0 : toEdge(bed.points, x, z)))) / 2.4),
    drift(x + 31, z - 17, 34),
  ]);
  g.setAttribute('laid', g.attributes.color);
  g.deleteAttribute('color');
  const map = canvasTexture(interlockingPavers(), { aniso: tex.paving.map.anisotropy });
  const material = new THREE.MeshStandardMaterial({ map, roughness: .93, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 });
  material.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec3 laid;\nvarying vec3 vLaid;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLaid = laid;');
    sh.fragmentShader = `varying vec3 vLaid;
      float stoneHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      ${sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      // One tile of the drawing holds 8 by 16 staggered stones.
      vec2 course = vMapUv * vec2(8., 16.);
      vec2 stone = vec2(floor(course.x - mod(floor(course.y), 2.) * .5), floor(course.y));
      float seen = 1. - smoothstep(.35, 1.1, max(fwidth(course.x), fwidth(course.y)));
      float shade = mix(.5, stoneHash(stone), seen), other = mix(.5, stoneHash(stone + 41.), seen);
      float red = smoothstep(.02, .24, vLaid.x + (vLaid.z - .46) * .9 + (other - .5) * .24);
      vec3 laidColor = mix(vec3(.40, .305, .205), vec3(.43, .135, .105), red);
      // Dust and dry cement lie over both colours. Soil gathers along the kerbs.
      laidColor = mix(laidColor, vec3(.45, .35, .25), smoothstep(.52, .7, vLaid.z + (shade - .5) * .12) * .45);
      laidColor = mix(laidColor, vec3(.13, .095, .06), smoothstep(.3, 1., vLaid.y + (other - .5) * .3) * .75);
      diffuseColor.rgb = laidColor * diffuseColor.rgb / vec3(.565, .456, .33) * (.8 + .4 * shade);`)}`;
  };
  material.customProgramCacheKey = () => 'star-paving';
  return mesh(scaleUV(g, 1 / 1.7), weather(material, { dust: 1.6 }), { name: 'star-garden-paving', cast: false });
}

// Dry leaves from the trees around, thickest along the kerbs.
function leaves(q) {
  const random = rng(4417), leaf = new THREE.PlaneGeometry(.1, .046, 2, 1).rotateX(-Math.PI / 2), spots = [], total = q.tier === 'low' ? 400 : 2200;
  for (const i of [1, 4]) leaf.attributes.position.setY(i, .012);
  leaf.computeVertexNormals();
  while (spots.length < total) {
    const x = -178 + random() * 72, z = 11 + random() * 68, near = BEDS.reduce((d, bed) => Math.min(d, toEdge(bed.points, x, z)), toEdge(STAR, x, z));
    if (inside(STAR, x, z) && !gardenHeight(x, z) && random() < .12 + .88 * Math.exp(-near * 1.8)) spots.push([x, z]);
  }
  const m = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), total), at = new THREE.Object3D();
  spots.forEach(([x, z], i) => {
    at.position.set(x, .075, z);
    at.rotation.set((random() - .5) * .3, random() * 6.283, 0);
    at.scale.setScalar(.7 + random() * .9);
    at.updateMatrix();
    m.setMatrixAt(i, at.matrix);
    m.setColorAt(i, new THREE.Color(['#8a6a3a', '#6e4f2c', '#a58845', '#59452c', '#7c7440'][i % 5]));
  });
  return Object.assign(m, { name: 'star-garden-leaves', receiveShadow: true });
}

// Multiplied over the green grass picture, so dry turf and soil lift the red and blue.
const GRASS = [.62, .72, .4], DRY = [1.25, .95, .7], SOIL = [2.7, 1.35, 2.1];

function lawns(tex) {
  const parts = BEDS.map((bed) => tiles(bed.points, .8, (x, z) => (inside(bed.points, x, z) ? moundHeight(bed, x, z) : BED_RIM), (x, z) => {
    const patchy = drift(x, z, 40), bare = Math.max(0, ...BARE.map(([a, b, r]) => 1 - Math.hypot(x - a, z - b) / r));
    const turf = mix(GRASS, DRY, smooth(.4, .62, patchy) * .85);
    return mix(turf, SOIL, bed.planted ? .55 : smooth(.08, .4, bare + (drift(x + 9, z, 16) - .5) * 1.1));
  }));
  const material = new THREE.MeshStandardMaterial({ map: tex.grass, vertexColors: true, roughness: 1, envMapIntensity: .7 });
  return mesh(scaleUV(mergeGeometries(parts), 1 / 4.3), material, { name: 'star-garden-lawns', cast: false });
}

// A low plastered edge along a line, `bottom` metres below and `top` metres above `level`.
function edging(line, wide, level, top, bottom, closed) {
  const parts = [];
  for (let i = 0; i < line.length - (closed ? 0 : 1); i++) {
    const [ax, az] = line[i], [bx, bz] = line[(i + 1) % line.length], length = Math.hypot(bx - ax, bz - az), n = closed ? 1 : Math.ceil(length / 1.6);
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = level(x, z);
      parts.push(new THREE.BoxGeometry(length / n + wide * .6, top + bottom, wide).rotateY(-Math.atan2(bz - az, bx - ax)).translate(x, y + (top - bottom) / 2, z));
    }
  }
  return parts;
}

const wall = ([ax, az], [bx, bz], half) => {
  const length = Math.hypot(bx - ax, bz - az);
  return { x: (ax + bx) / 2, z: (az + bz) / 2, hu: length / 2, hv: half, ux: (bx - ax) / length, uz: (bz - az) / length };
};

export const gardenColliders = () => ({
  kerbs: BEDS.flatMap(({ points }) => points.map((a, i) => ({ ...wall(a, points[(i + 1) % points.length], .08), maxY: BED_RIM }))),
  obbs: HEDGES.flatMap((line) => line.slice(1).map((b, i) => ({ ...wall(line[i], b, HEDGE.half), maxY: HEDGE.height }))),
});

export function buildStarGarden(scene, tex, q, obbs, kerbs) {
  const edges = BEDS.flatMap((bed) => [
    ...edging(bed.points, .16, () => BED_RIM, .05, BED_RIM + .05, true),
    ...bed.walls.flatMap((line) => edging(line, .13, (x, z) => moundHeight(bed, x, z), .17, .3, false)),
  ]);
  scene.add(paving(tex), leaves(q), lawns(tex), mesh(mergeGeometries(edges), concreteMaterial(tex, '#fff4e4', { paint: true }), { name: 'star-garden-edges' }));
  const solid = gardenColliders();
  obbs.push(...solid.obbs);
  kerbs.push(...solid.kerbs);
}
