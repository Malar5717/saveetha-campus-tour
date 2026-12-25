import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './rng.js';
import { concreteMaterial, mesh } from './materials.js';
import { canvasMap, speckle } from './roadside-textures.js';
import { chippedPaint, compoundPlaster, dryLeaf, grained, LEAF_TONES, roadSurface, soft, strew } from './hostel-road.js';
import { BIKE_COLOURS, LAMP_PARTS, standBikes } from './details.js';
import { deckHeight } from './terrain.js';
import { LAKE_ROAD, LAKE_ROAD_LENGTH, lakeRoadPoint, onLakeRoad, inPond } from './site.js';

// What the causeway along the pond looks like and what stands on it. site.js holds its line.
// The maintainer calls it the two-wheeler parking and a bridge beside the lake. The April 2025
// drone view gives the two tree rows and the flowering crowns, and an August 2025 photo from
// the north bank shows a pale wall behind the trees. Sizes, walls, levels and surfaces are
// estimates.
const { half, track, ramp: [FOOT, TOP] } = LAKE_ROAD;
// Across the deck, positive to the land side: a concrete lane, then the strip where bikes stand.
const STRIP = 1.2;
// Metres of lane one drawing covers.
const LANE_MAP = 28;
const WALL = .3, PARAPET = .25, CAP = .9, GROUND = null, LIFT = .024;

// Metres along the route where its westward run first reaches x.
function along(x) {
  let s = 0;
  while (s < LAKE_ROAD_LENGTH && lakeRoadPoint(s).x > x) s += .25;
  return s;
}
const rise = (s, w = 0) => { const p = lakeRoadPoint(s, w); return deckHeight(p.x, p.z); };
// Where the deck stands at least `by` metres above the ground beside it.
function raised(by) {
  let from = 0, to = along(TOP);
  while (from < to && rise(from) <= by) from += .25;
  while (to < LAKE_ROAD_LENGTH && rise(to) > by) to += .25;
  return [from, to];
}

// A strip of the route from s0 to s1 and from w0 to w1, bent along it. y0 and y1 are its
// bottom and top above the deck, or GROUND for a foot in the soil. Equal values make a flat
// surface. `uv` maps (s, w, height) to texture coordinates.
function bent(s0, s1, w0, w1, y0, y1, uv) {
  const steps = Math.max(1, Math.ceil(s1 - s0)), flat = y0 === y1;
  const g = flat ? new THREE.PlaneGeometry(1, 1, steps, 1).rotateX(-Math.PI / 2) : new THREE.BoxGeometry(1, 1, 1, steps, 1, 1);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const s = s0 + (at.getX(i) + .5) * (s1 - s0), w = (w0 + w1) / 2 - at.getZ(i) * (w1 - w0), p = lakeRoadPoint(s, w);
    const over = flat || at.getY(i) > 0 ? y1 : y0, y = over === GROUND ? -.4 : deckHeight(p.x, p.z) + over;
    at.setXYZ(i, p.x, y, p.z);
    if (uv) g.attributes.uv.setXY(i, ...uv(s, w, y));
  }
  g.computeVertexNormals();
  return g;
}

// The mesh already follows the ground, so drapeScene leaves it alone.
function add(scene, geometries, material, name, cast = true) {
  const m = mesh(mergeGeometries([geometries].flat()), material, { name, cast });
  m.userData.level = true;
  scene.add(m);
}

const flatOn = (material, units) => Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -units, polygonOffsetUnits: -units * 2 });

// Pale sand worn into two ruts, with a ragged edge where the soil takes over.
function sandTrack() {
  return canvasMap(256, 1024, (c, r, w, h) => {
    c.fillStyle = '#bda886';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) soft(c, r() * w, r() * h, 10 + r() * 34, 14 + r() * 80, i % 2 ? '130,108,78' : '214,198,166', .08 + r() * .12);
    for (const lane of [.3, .7]) for (let i = 0; i < 90; i++) soft(c, w * (lane + (r() - .5) * .08), r() * h, 14 + r() * 12, 40 + r() * 70, '222,208,180', .12);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = i % 3 ? 'rgba(96,80,58,.4)' : 'rgba(230,220,196,.45)';
      c.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
    }
    c.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < h; y += 5) for (const x of [0, w]) {
      c.beginPath();
      c.arc(x, y + r() * 5, 3 + r() ** 2 * 26, 0, 6.283);
      c.fill();
    }
  }, 2231);
}

// Dry soil with straw and a few green tufts, for the bank and the verges on the ramp.
function drySoil() {
  const base = speckle('#85704e', ['#a2915f', '#6c583b', '#5d6836', '#b4a072', '#77643f'], 9000, 3);
  return canvasMap(512, 512, (c, r, w, h) => {
    base(c, r, w, h);
    for (let i = 0; i < 160; i++) soft(c, r() * w, r() * h, 8 + r() * 42, 8 + r() * 42, i % 3 ? '150,128,86' : '74,84,44', .3);
    c.lineWidth = 1.2;
    for (let i = 0; i < 1800; i++) {
      const x = r() * w, y = r() * h;
      c.strokeStyle = i % 4 ? 'rgba(198,178,122,.6)' : 'rgba(92,106,50,.7)';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - .5) * 14, y + (r() - .5) * 14);
      c.stroke();
    }
  }, 2232);
}

// Soil that thins out from the right edge to the left.
function spilledSoil() {
  return canvasMap(128, 1024, (c, r, w, h) => {
    for (let i = 0; i < 900; i++) {
      const near = r() ** 1.8, size = 4 + r() * 22 * (1.1 - near);
      soft(c, w * (1 - near), r() * h, size, size * (1 + r() * 2.4), i % 3 ? '140,120,86' : '112,94,64', .3 * (1.1 - near));
    }
    for (let i = 0; i < 1600; i++) {
      c.fillStyle = i % 3 ? 'rgba(96,80,56,.6)' : 'rgba(176,158,120,.6)';
      c.fillRect(w * (1 - r() ** 2.2), r() * h, 1 + r() * 2, 1 + r() * 2);
    }
  }, 2236);
}

function surfaces(scene, tex, q) {
  const narrows = along(70), concrete = roadSurface(q, STRIP + half, LANE_MAP, { line: false });
  if (concrete) concrete.wrapT = THREE.MirroredRepeatWrapping;
  const lane = new THREE.MeshStandardMaterial({ map: concrete, color: new THREE.Color().setScalar(1.3), roughness: .95 });
  add(scene, bent(0, narrows, -half, STRIP, LIFT, LIFT, (s, w) => [(w + half) / (STRIP + half), s / LANE_MAP]),
    grained(flatOn(lane, 2), tex, [2.4 / (STRIP + half), 2.4 / LANE_MAP], { depth: .15 }), 'lake-road-lane', false);
  // Two-wheelers stand on packed soil beside the lane. Down the ramp the concrete ends and a
  // sandy track runs on between verges of the same soil.
  const soil = new THREE.MeshStandardMaterial({ map: drySoil(), color: '#e4d6bc', roughness: 1 });
  const ground = (s0, s1, w0) => bent(s0, s1, w0, half, LIFT, LIFT, (s, w) => [s / 4, w / 4]);
  add(scene, [ground(along(210), narrows, STRIP), ground(narrows, along(FOOT), -half)], grained(flatOn(soil, 2), tex, [.6, .6], { depth: .5 }), 'lake-road-soil', false);
  // Wheels carry the soil over the edge of the concrete.
  const dust = new THREE.MeshStandardMaterial({ map: spilledSoil(), color: '#e4d6bc', roughness: 1, transparent: true, depthWrite: false });
  add(scene, bent(along(210), narrows, STRIP - .8, STRIP + .02, LIFT + .006, LIFT + .006, (s, w) => [(w - STRIP + .8) / .82, s / 13]), flatOn(dust, 4), 'lake-road-dust', false);
  const sand = new THREE.MeshStandardMaterial({ map: sandTrack(), alphaTest: .5, roughness: 1 });
  add(scene, bent(narrows - 1.5, LAKE_ROAD_LENGTH, -track, track, LIFT + .008, LIFT + .008, (s, w) => [(w + track) / (2 * track), s / 14.4]),
    grained(flatOn(sand, 4), tex, [2.4 / 3.6, 2.4 / 14.4], { depth: .3 }), 'lake-road-track', false);
}

// Old cream cement plaster on the land side, up from the hostel yard, with piers toward the
// yard and a rough cap laid by hand.
function retainingWall(scene, tex, q) {
  const [from, to] = raised(.05), span = 58, height = CAP + 3.2 + .4;
  const map = compoundPlaster(q, span, height);
  if (map) map.wrapS = THREE.MirroredRepeatWrapping;
  const plaster = grained(new THREE.MeshStandardMaterial({ map, color: new THREE.Color('#e4e3da').multiplyScalar(1.45), roughness: .96 }), tex, [2.8 / span, 2.8 / height], { depth: .5, contrast: 1.8 });
  // The drawing hangs from the cap, so rain runs start there on the low stretches too.
  add(scene, bent(from, to, half, half + WALL, GROUND, CAP, (s, w, y) => {
    const p = lakeRoadPoint(s, w);
    return [s / span, 1 - (deckHeight(p.x, p.z) + CAP - y) / height];
  }), plaster, 'lake-road-wall');
  const random = rng(5151), cement = [];
  for (let s = from; s < to - .3; s += 3.05) cement.push(bent(s, s + .3, half, half + WALL + .08, GROUND, CAP + .02));
  for (let s = from; s < to - .01; s += .42) {
    cement.push(bent(s, Math.min(to, s + .43), half - random() * .04, half + WALL + .02 + random() * .06, CAP - .03 - random() * .04, CAP + .035 + random() * .05));
  }
  add(scene, cement, concreteMaterial(tex, '#efe6d2', { paint: true, bumpScale: .16 }), 'lake-road-cement');
}

// A low plastered parapet with a black steel railing on the pond side.
function parapet(scene, tex) {
  const [from, to] = raised(.05), inner = -half, outer = -half - PARAPET;
  add(scene, bent(from, to, outer, inner, -.35, .45, (s, w, y) => [s / 3, y / 3]), concreteMaterial(tex, '#e3ddcd', { paint: true, bumpScale: .1 }), 'lake-road-parapet');
  const steel = [bent(from, to, outer + .1, outer + .15, 1, 1.05), bent(from, to, outer + .11, outer + .14, .72, .75)];
  for (let s = from; s < to; s += 1.7) steel.push(bent(s, Math.min(to, s + .055), outer + .1, outer + .155, .44, 1.04));
  add(scene, steel, new THREE.MeshStandardMaterial({ color: '#17191a', roughness: .5, metalness: .6 }), 'lake-road-railing');
}

// How far the earth bank reaches from the parapet before it meets the pond kerb.
function bankWidth(s) {
  let width = 3.6;
  const wet = (w) => { const p = lakeRoadPoint(s, w); return inPond(p.x, p.z, .4); };
  while (width > .6 && wet(-half - PARAPET - width)) width -= .2;
  return width;
}
// Height above the ground at the share `t` of the way down the bank.
const bankRise = (s, t, width) => rise(s, -half - PARAPET - width * t) * (1 - t ** 1.3) - .12;

function bank(scene) {
  const [from, to] = raised(.2), steps = Math.ceil(to - from), random = rng(2233);
  const g = new THREE.PlaneGeometry(1, 1, steps, 4).rotateX(-Math.PI / 2), at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const s = from + (at.getX(i) + .5) * (to - from), t = at.getZ(i) + .5, width = bankWidth(s), w = -half - PARAPET + .06 - width * t, p = lakeRoadPoint(s, w);
    const lump = t > 0 && t < 1 ? (random() - .5) * .22 + Math.sin(s * 1.7 + t * 5) * .08 : 0;
    at.setXYZ(i, p.x, bankRise(s, t, width) + lump, p.z);
    g.attributes.uv.setXY(i, s / 4, w / 4);
  }
  g.computeVertexNormals();
  add(scene, g, new THREE.MeshStandardMaterial({ map: drySoil(), color: '#f2cdb2', roughness: 1 }), 'lake-road-bank');
}

// Both edges stop a walker on the raised part. From below, the yard wall and the whole bank
// do, so nobody steps up from the side. They stand high enough that no jump clears them.
function colliders(obbs) {
  const [from, to] = raised(.2);
  const solid = (s0, s1, w0, w1) => {
    const a = lakeRoadPoint(s0, (w0 + w1) / 2), b = lakeRoadPoint(s1, (w0 + w1) / 2), length = Math.hypot(b.x - a.x, b.z - a.z);
    obbs.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, hu: length / 2 + .15, hv: (w1 - w0) / 2, ux: (b.x - a.x) / length, uz: (b.z - a.z) / length, maxY: Math.max(rise(s0), rise(s1)) + 1.25 });
  };
  for (let s = from; s < to; s += 3) {
    const end = Math.min(to, s + 3);
    solid(s, end, half, half + WALL);
    solid(s, end, -half - PARAPET - Math.min(bankWidth(s), bankWidth(end)), -half);
  }
}

// Posts like the ones along the palm walk, set into the yard wall.
function lamps(scene) {
  const [from, to] = raised(.2), places = [];
  for (let s = from + 14; s < to - 6; s += 31) places.push(lakeRoadPoint(s, half + WALL / 2));
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 20), new THREE.MeshStandardMaterial({ roughness: .6 }), places.length * LAMP_PARTS.length);
  places.forEach((p, i) => LAMP_PARTS.forEach(([y, r, h, color], k) => {
    const n = i * LAMP_PARTS.length + k;
    posts.setMatrixAt(n, new THREE.Matrix4().makeScale(r, h, r).setPosition(p.x, deckHeight(p.x, p.z) + y, p.z));
    posts.setColorAt(n, new THREE.Color(color));
  }));
  posts.castShadow = posts.receiveShadow = true;
  posts.name = 'lake-road-lamps';
  scene.add(posts);
}

// A nearly full row of two-wheelers nosed toward the yard wall, with small gaps. The low
// tier keeps two in three.
function bikes(scene, q, obbs) {
  const random = rng(1607), bays = { motorcycle: [], scooter: [] };
  let n = 0;
  for (let s = along(166); s < along(112); s += .86 + random() * .18) {
    if (random() < .09) { s += .5; continue; }
    const kind = random() < .38 ? 'scooter' : 'motorcycle', w = 2.33 + (random() - .5) * .12;
    const p = lakeRoadPoint(s, w), out = lakeRoadPoint(s, w + 1);
    const yaw = Math.atan2(out.x - p.x, out.z - p.z) + (random() < .14 ? Math.PI : 0) + (random() - .5) * .22;
    const colour = BIKE_COLOURS[Math.floor(random() * BIKE_COLOURS.length)];
    if (q.tier === 'low' && n++ % 3 === 2) continue;
    bays[kind].push({ ...p, y: deckHeight(p.x, p.z) + LIFT, yaw, colour });
  }
  standBikes(scene, bays, obbs);
}

// Dry leaves and scraps of paper, mostly along the two edges.
function litter(scene, q) {
  const random = rng(2234), share = q.tier === 'low' ? .35 : 1, west = along(FOOT);
  const place = (y, scale, color) => () => {
    const s = random() * LAKE_ROAD_LENGTH, edge = s < west ? half : track, near = random() ** 2.4 * 1.2;
    const w = random() < .75 ? (random() < .5 ? near - edge + .06 : edge - near - .06) : (random() - .5) * edge * 1.8, p = lakeRoadPoint(s, w), k = .7 + random() * .9;
    return { ...p, y: deckHeight(p.x, p.z) + y, scale: scale.map((v) => v * k), lean: (random() - .5) * .3, color: color[Math.floor(random() * color.length)] };
  };
  const paint = () => new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide });
  strew(scene, random, 'lake-road-leaves', dryLeaf(), paint(), Math.round(2400 * share), place(LIFT + .014, [1, 1, 1], LEAF_TONES));
  strew(scene, random, 'lake-road-litter', new THREE.PlaneGeometry(.09, .06).rotateX(-Math.PI / 2), paint(), Math.round(70 * share), place(LIFT + .016, [1, 1, 1], ['#d9d6cc', '#b7bfc4', '#b9503f', '#cfc08a']));
}

// One line of worn painted stones along the yard side of the mouth.
function mouthKerb(scene, kerbs) {
  const stones = [];
  for (let s = 3, i = 0; s < 15; s += .5, i++) {
    const g = bent(s, s + .48, half, half + .22, -.05, .13), tone = new THREE.Color(i % 2 ? '#3d3b36' : '#b99a45');
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => tone.toArray()).flat(), 3));
    stones.push(g);
    const a = lakeRoadPoint(s, half + .11), b = lakeRoadPoint(s + .5, half + .11), length = Math.hypot(b.x - a.x, b.z - a.z);
    kerbs.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, hu: length / 2, hv: .11, ux: (b.x - a.x) / length, uz: (b.z - a.z) / length, maxY: .13 });
  }
  add(scene, stones, new THREE.MeshStandardMaterial({ map: chippedPaint(), vertexColors: true, roughness: .9 }), 'lake-road-kerb');
}

export function buildLakeRoad(scene, tex, q, obbs, kerbs) {
  surfaces(scene, tex, q);
  retainingWall(scene, tex, q);
  parapet(scene, tex);
  bank(scene);
  colliders(obbs);
  lamps(scene);
  bikes(scene, q, obbs);
  litter(scene, q);
  mouthKerb(scene, kerbs);
}

// x of the three yellow-orange crowns in the April 2025 drone view, read off against the pond.
const FLOWERING = [188, 123, 85];

// Two rows whose crowns meet over the road, rooted in the yard and in the bank, and shrubs
// on the bank. A crown starts about 2.9 m up at scale 1, so trees that start below the deck
// are stretched until the crown clears a rider on it.
function planting() {
  const random = rng(2214), trees = [], trunks = [], shrubs = [], blossom = [];
  const flowering = [...FLOWERING];
  for (const side of [1, -1]) {
    for (let s = along(197) + random() * 3; s < LAKE_ROAD_LENGTH - 2; s += 5 + random() * 3) {
      const low = lakeRoadPoint(s).x < FOOT, w = side * ((low ? 3.1 : 4.5) + random() * .8), size = random(), rot = random() * 6.283;
      const { x, z } = lakeRoadPoint(s, w);
      if (inPond(x, z, 1) || onLakeRoad(x, z, .5)) continue;
      // Sheds stand close behind the west bank, so its land-side trees are smaller.
      const scale = low && side > 0 ? .72 : .95 + size * .3;
      // On the pond side a root can stand part way up the earth bank.
      const width = bankWidth(s), t = (-w - half - PARAPET) / width;
      const up = side < 0 && t < 1 ? Math.max(0, bankRise(s, t, width) - .3) : 0;
      const sy = (low ? 1.15 + size * .25 : 1.35 + size * .35) + Math.max(0, rise(s) - up) * .25;
      const tree = { x, y: up, z, s: scale, sy, rot };
      trees.push(tree);
      trunks.push({ x, z, r: .35 });
      if (side > 0 && x <= flowering[0]) {
        flowering.shift();
        blossom.push({ x, z, y: up + 4.9 * sy - .4, s: .9 + size * .2, rot });
      }
    }
  }
  // The north bank photo shows the bank thick with scrub. Bushes are smaller near the parapet.
  const [from, to] = raised(.6);
  for (let s = from; s < to; s += .7 + random() * 1.3) {
    const width = bankWidth(s), t = .2 + random() * .75, p = lakeRoadPoint(s, -half - PARAPET - width * t);
    if (width < 1.2) continue;
    shrubs.push({ ...p, y: bankRise(s, t, width) - .15, s: .55 + t * .7 + random() * .5, rot: random() * 6.283 });
  }
  return { trees, trunks, shrubs, blossom };
}

// Height of the deck above the ground for a crown that would reach over it.
function deckBeside({ x, z }) {
  let most = 0;
  for (let s = 0; s < LAKE_ROAD_LENGTH; s += 2) {
    const q = lakeRoadPoint(s);
    if (Math.hypot(q.x - x, q.z - z) < 10) most = Math.max(most, deckHeight(q.x, q.z));
  }
  return most;
}

// Seeded plants on the road and its walls give way, and keep their places in the lists so that
// no other plant changes. Seeded trees on the low ground beside it grow taller, or their
// crowns would hang across the deck. The road's own plants go in after all of them.
export function plantLakeRoad(layout) {
  const taken = (p) => onLakeRoad(p.x, p.z, 1);
  for (const kind of ['palms', 'trees', 'shrubs', 'flowers', 'grass']) layout[kind] = layout[kind].map((p) => (taken(p) ? { ...p, hidden: true } : p));
  layout.trees = layout.trees.map((p) => {
    const rise = p.hidden ? 0 : deckBeside(p);
    return rise > .5 ? { ...p, sy: p.s + rise * .35 } : p;
  });
  const own = planting();
  for (const kind of ['trees', 'shrubs', 'trunks']) layout.courtPlants[kind].push(...own[kind]);
  layout.courtPlants.blossom = own.blossom;
  layout.trunks = [...layout.trunks.filter((p) => !taken(p)), ...own.trunks];
}
