import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK, blockObb, blockToWorld, SEC_SIGN, SEC_FOUNTAIN, fountainPoint } from './site.js';
import { windTime } from './wind.js';
import { rng } from './rng.js';
import { MeshBuilder, ringSolid } from './geometry.js';
import { concreteMaterial, glowAtNight, mesh } from './materials.js';

// Approximate positions from the campus visual audit, in scene metres.
export const CLOCK = { x: 44, z: 239, r: 7 };

function labelTexture(draw, width = 1024, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const c = canvas.getContext('2d');
  draw(c, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function waterTexture(draw, size, repeatX, repeatY) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

// A strip that follows `path`, from half a width behind it to half a width in front.
// Each point carries its heading h; y0 and y1 give the bottom and top there.
function sweep(path, width, y0, y1) {
  const position = [], normal = [], uv = [], index = [];
  const quad = (corners, normals, uvs) => {
    const i = position.length / 3;
    corners.forEach((p, k) => { position.push(...p); normal.push(...normals[k]); uv.push(...uvs[k]); });
    const [p, q, , s] = corners.map((v) => new THREE.Vector3(...v));
    const flip = q.sub(p).cross(s.sub(p)).dot(new THREE.Vector3(...normals[0])) < 0;
    index.push(...(flip ? [i, i + 2, i + 1, i, i + 3, i + 2] : [i, i + 1, i + 2, i, i + 2, i + 3]));
  };
  let along = 0;
  const rows = path.map((p, i) => {
    if (i) along += Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z);
    const n = [-Math.sin(p.h), 0, Math.cos(p.h)], lo = y0(p), hi = y1(p);
    const at = (side, y) => [p.x + n[0] * side * width / 2, y, p.z + n[2] * side * width / 2];
    return { n, lo, hi, at, along };
  });
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    for (const side of [1, -1]) {
      const na = a.n.map((v) => v * side), nb = b.n.map((v) => v * side);
      quad([a.at(side, a.lo), b.at(side, b.lo), b.at(side, b.hi), a.at(side, a.hi)], [na, nb, nb, na],
        [[a.along, a.lo], [b.along, b.lo], [b.along, b.hi], [a.along, a.hi]]);
    }
    const up = [0, 1, 0], down = [0, -1, 0];
    quad([a.at(-1, a.hi), b.at(-1, b.hi), b.at(1, b.hi), a.at(1, a.hi)], [up, up, up, up],
      [[a.along, 0], [b.along, 0], [b.along, width], [a.along, width]]);
    if (a.lo > 0) quad([a.at(-1, a.lo), b.at(-1, b.lo), b.at(1, b.lo), a.at(1, a.lo)], [down, down, down, down],
      [[a.along, 0], [b.along, 0], [b.along, width], [a.along, width]]);
  }
  for (const [row, sign] of [[rows[0], -1], [rows.at(-1), 1]]) {
    const n = [row.n[2] * sign, 0, -row.n[0] * sign];
    quad([row.at(-1, row.lo), row.at(1, row.lo), row.at(1, row.hi), row.at(-1, row.hi)], [n, n, n, n],
      [[0, row.lo], [width, row.lo], [width, row.hi], [0, row.hi]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

const FOUNTAIN_JETS = 12;
const JET_RING = 1.02;
const ringPath = (r) => Array.from({ length: 49 }, (_, i) => {
  const a = i / 48 * Math.PI * 2;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, h: a + Math.PI / 2 };
});

// The four walls, each from its high end by the drum to its low end on the lawn.
const FOUNTAIN_WALLS = SEC_FOUNTAIN.wall.turns.map((h) => Array.from({ length: 13 }, (_, i) => {
  const { from, to, high, low } = SEC_FOUNTAIN.wall, t = i / 12, d = from + (to - from) * t;
  return { x: Math.cos(h) * d, z: Math.sin(h) * d, h, y: low + (high - low) * (1 - t) ** 1.6 };
}));

// Honed stone in six slabs for every four metres. UVs are in metres, and `course` is the
// height of one row of slabs.
function slabTexture(seed, [red, green, blue], course = 2) {
  const W = 1024, H = 512, metres = 4, r = rng(seed);
  const texture = labelTexture((c) => {
    for (let k = 0; k < 6; k++) {
      const tone = .92 + r() * .16;
      c.fillStyle = `rgb(${red * tone},${green * tone},${blue * tone})`;
      c.fillRect(k * W / 6, 0, W / 6 + 1, H);
    }
    for (let i = 0; i < 5200; i++) {
      const light = r() > .5;
      c.fillStyle = light ? `rgba(196,206,204,${.03 + r() * .1})` : `rgba(24,32,34,${.04 + r() * .12})`;
      c.beginPath();
      c.ellipse(r() * W, r() * H, 1 + r() * 9, .6 + r() * 2.4, r() * .5, 0, 7);
      c.fill();
    }
    // Damp and lime marks run down from the coping.
    for (let i = 0; i < 60; i++) {
      const x = r() * W, y = r() * H * .5, h = 40 + r() * 190, g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, `rgba(210,216,210,${.04 + r() * .1})`);
      g.addColorStop(1, 'rgba(210,216,210,0)');
      c.fillStyle = g;
      c.fillRect(x, y, 2 + r() * 9, h);
    }
    c.fillStyle = 'rgba(18,24,26,.6)';
    for (let k = 0; k < 6; k++) c.fillRect(k * W / 6, 0, 2.5, H);
    for (let y = course; y < 2; y += course) c.fillRect(0, H * (1 - y / 2), W, 2.5);
  }, W, H);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / metres, 1 / 2);
  return texture;
}

// Teal glass mosaic round the ledge.
function mosaicTexture() {
  const r = rng(94), cells = 32, size = 512, step = size / cells;
  const texture = labelTexture((c) => {
    c.fillStyle = '#23484a';
    c.fillRect(0, 0, size, size);
    for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
      const l = .72 + r() * .5;
      c.fillStyle = `rgb(${26 * l},${112 * l},${112 * l})`;
      c.fillRect(i * step + 1, j * step + 1, step - 2, step - 2);
    }
  }, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function fountainColliders() {
  const { pool, wall } = SEC_FOUNTAIN, centre = fountainPoint(0, 0), obbs = [];
  for (const path of FOUNTAIN_WALLS) for (let i = 3; i < path.length - 1; i += 3) {
    const a = path[i], b = path[i + 3], p = fountainPoint(a.x, a.z), q = fountainPoint(b.x, b.z), length = Math.hypot(q.x - p.x, q.z - p.z);
    obbs.push({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, hu: length / 2, hv: wall.thick / 2,
      ux: (q.x - p.x) / length, uz: (q.z - p.z) / length, maxY: a.y });
  }
  return {
    obbs,
    // People can sit on the pool kerb. Everything inside it stays blocked.
    arcs: [{ ...centre, rIn: pool.r - pool.kerb, rOut: pool.r, mid: 0, half: Math.PI, maxY: pool.y, surface: true, seat: true }],
    circles: [{ ...centre, r: pool.r - pool.kerb - .1, noHeadHit: true }],
  };
}

// Every drop is a quad on a ballistic path, stretched along its travel like a video frame
// blurs it. Drops slow down near the top, so the plume thickens there as it does in
// nYcwBdBZhzE at 0:03 to 0:12. Heights are estimates from that clip.
function fountainDrops(surface) {
  const G = 9.81, { drum, ledge, pool } = SEC_FOUNTAIN, r = rng(92), start = [], velocity = [], look = [];
  const drop = (x, y, z, height, spread, size, alpha) => {
    const up = Math.sqrt(2 * G * height), a = r() * Math.PI * 2, out = spread * Math.sqrt(r());
    start.push(x, y, z, (up + Math.sqrt(up * up + 2 * G * Math.max(0, y - surface))) / G);
    velocity.push(Math.cos(a) * out, up, Math.sin(a) * out);
    look.push(r(), size, alpha);
  };
  const jet = (x, z, y, height, count) => {
    for (let i = 0; i < count; i++) {
      const loose = r();
      drop(x, y, z, height * (1 - .3 * loose * loose), .04 + .3 * loose, .004 + r() * r() * .01, .35 + r() * .5);
    }
    // Fine mist hangs where the stream breaks up.
    for (let i = 0; i < count / 9; i++) drop(x, y, z, height * (.8 + r() * .18), .2, .08 + r() * .14, .03 + r() * .05);
  };
  for (let i = 0; i < FOUNTAIN_JETS; i++) {
    const a = i / FOUNTAIN_JETS * Math.PI * 2;
    jet(Math.cos(a) * JET_RING, Math.sin(a) * JET_RING, ledge.y + .16, 2.75 + .22 * Math.sin(i * 2.4), 520);
  }
  jet(0, 0, drum.y, 3.2, 900);
  // Splashes where the water lands in the pool.
  for (let i = 0; i < 420; i++) {
    const a = r() * Math.PI * 2, d = ledge.r + .04 + r() * r() * (pool.r - pool.kerb - ledge.r - .1);
    drop(Math.cos(a) * d, surface, Math.sin(a) * d, .03 + r() * .16, .3, .004 + r() * .008, .4 + r() * .5);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('dropStart', new THREE.InstancedBufferAttribute(new Float32Array(start), 4));
  g.setAttribute('dropVelocity', new THREE.InstancedBufferAttribute(new Float32Array(velocity), 3));
  g.setAttribute('dropLook', new THREE.InstancedBufferAttribute(new Float32Array(look), 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.4, 0), 3.4);
  const material = new THREE.MeshLambertMaterial({ color: '#e9f1ec', transparent: true, depthWrite: false });
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windTime;
    sh.vertexShader = `uniform float uTime;
attribute vec4 dropStart;
attribute vec3 dropVelocity, dropLook;
varying vec3 vDrop;
` + sh.vertexShader.replace('#include <project_vertex>', `float age = fract(uTime / dropStart.w + dropLook.x) * dropStart.w;
vec3 speed = dropVelocity - vec3(0., ${G} * age, 0.);
transformed = dropStart.xyz + dropVelocity * age - vec3(0., ${G / 2} * age * age, 0.);
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
vec2 travel = (modelViewMatrix * vec4(speed, 0.)).xy;
vec2 along = length(travel) > .001 ? normalize(travel) : vec2(0., 1.);
// Drops thinner than a pixel stay a pixel wide and fade instead.
float width = max(dropLook.y, -mvPosition.z * .0009);
vDrop = vec3(position.xy, dropLook.z * dropLook.y / width);
mvPosition.xy += vec2(along.y, -along.x) * position.x * width + along * position.y * (width + length(travel) * .011);
gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'varying vec3 vDrop;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.a *= vDrop.z * smoothstep(1., .15, length(vDrop.xy));`);
  };
  const drops = new THREE.Mesh(g, material);
  drops.name = 'fountain-jets';
  return drops;
}

function buildFountain() {
  const f = SEC_FOUNTAIN, { drum, ledge, pool, wall } = f, at = fountainPoint(0, 0);
  const group = new THREE.Group();
  group.name = 'sec-fountain';
  group.position.set(at.x, 0, at.z);
  group.rotation.y = Math.PI / 2 - BLOCK.a;
  const add = (geometry, material, name, cast = true) => group.add(mesh(geometry, material, { name, cast }));
  const each = (fn) => mergeGeometries(FOUNTAIN_WALLS.map(fn));

  const slate = new THREE.MeshPhysicalMaterial({ map: slabTexture(93, [104, 116, 117], .4), roughness: .42, clearcoat: .3, clearcoatRoughness: .35 });
  add(mergeGeometries([
    each((path) => sweep(path, wall.thick, () => 0, (p) => p.y - .05)),
    sweep(ringPath(drum.r - .1), .2, () => ledge.y, () => drum.y - .05),
  ]), slate, 'fountain-walls');
  const pale = new THREE.MeshStandardMaterial({ map: slabTexture(96, [198, 192, 178]), roughness: .6 });
  const nozzles = Array.from({ length: FOUNTAIN_JETS }, (_, i) => {
    const a = i / FOUNTAIN_JETS * Math.PI * 2;
    return new THREE.CylinderGeometry(.022, .032, .16, 8).translate(Math.cos(a) * JET_RING, ledge.y + .08, Math.sin(a) * JET_RING);
  });
  add(mergeGeometries([
    each((path) => sweep(path, wall.thick + .1, (p) => p.y - .05, (p) => p.y)),
    new THREE.CylinderGeometry(drum.r + .04, drum.r + .04, .05, 40).translate(0, drum.y - .025, 0),
    new THREE.CylinderGeometry(ledge.r + .04, ledge.r + .04, .05, 48).translate(0, ledge.y - .025, 0),
    ...nozzles,
  ]), pale, 'fountain-coping');
  add(sweep(ringPath(pool.r - pool.kerb / 2), pool.kerb, () => 0, () => pool.y), pale, 'fountain-kerb');
  const lawnEdge = new THREE.RingGeometry(f.r - .1, f.r, 72).rotateX(-Math.PI / 2).translate(0, .09, 0);
  const lawnSide = new THREE.CylinderGeometry(f.r, f.r, .09, 72, 1, true).translate(0, .045, 0);
  add(mergeGeometries([lawnEdge, lawnSide]), new THREE.MeshStandardMaterial({ color: '#b9a182', roughness: .9 }), 'fountain-lawn-edge', false);

  const tiles = mosaicTexture();
  tiles.repeat.set(12, .5);
  add(new THREE.CylinderGeometry(ledge.r, ledge.r, ledge.y - .05, 48, 1, true).translate(0, (ledge.y - .05) / 2, 0),
    new THREE.MeshPhysicalMaterial({ map: tiles, roughness: .2, clearcoat: .8, clearcoatRoughness: .1 }), 'fountain-mosaic', false);

  const ripples = waterTexture((c, n) => {
    c.fillStyle = 'rgb(128,128,255)';
    c.fillRect(0, 0, n, n);
    const r = rng(91);
    for (let i = 0; i < 260; i++) {
      const x = r() * n, y = r() * n, rad = 6 + r() * 26, tilt = r() * Math.PI;
      const g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(${128 + 40 * Math.cos(tilt)},${128 + 40 * Math.sin(tilt)},255,.55)`);
      g.addColorStop(1, 'rgba(128,128,255,0)');
      c.fillStyle = g;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, 256, .55, .55);
  const surface = pool.y - .1;
  const water = mesh(new THREE.RingGeometry(ledge.r - .05, pool.r - pool.kerb + .02, 48).rotateX(-Math.PI / 2).translate(0, surface, 0), new THREE.MeshStandardMaterial({
    color: '#3b7a72', roughness: .06, metalness: .05, normalMap: ripples, normalScale: new THREE.Vector2(.35, .35),
  }), { name: 'fountain-water', cast: false });
  group.add(water);

  const drops = fountainDrops(surface);
  group.add(drops);

  // Advance the water with the shared wind clock while the fountain is drawn.
  water.onBeforeRender = () => {
    const t = windTime.value;
    ripples.offset.set(t * .02, t * .03);
  };
  return group;
}

// The red letter and the last white one extend down over the plinth in the close view (flqiz3CWzG8, 0:08).
function buildSecSign(colliders) {
  const { u, v, width, depth, base, height } = SEC_SIGN;
  const at = blockToWorld(u, v);
  const sign = new THREE.Group();
  sign.name = 'sirappu-sec';
  sign.rotation.y = Math.PI / 2 - BLOCK.a;
  sign.position.set(at.x, 0, at.z);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width, base, depth),
    new THREE.MeshStandardMaterial({ color: '#c9c0ae', roughness: .86 }));
  plinth.position.y = base / 2;
  sign.add(plinth);
  const map = labelTexture(c => {
    // Outlines traced from ALlQaSZVbis at 0:03, in the pixels of that frame.
    c.scale(1.49, 1.49);
    c.translate(26, 227 - 553);
    const white = '#f6f5f0', red = '#b0101c';
    const draw = (width, d, colour = white) => {
      c.lineWidth = width;
      c.strokeStyle = colour;
      c.stroke(new Path2D(d));
    };
    draw(25, 'M-4 432H128M60 432C10 418 20 345 106 352M16 432V520C16 578 84 574 80 520V444M20 508C38 482 62 482 80 494');
    draw(33, 'M458 440V546H588V440M633 428V546H766M764 436V612');
    c.fillStyle = white;
    c.beginPath();
    c.arc(520, 388, 27, 0, 7);
    c.fill();
    const reds = [[42, 'M224 546C168 556 138 502 160 456C184 404 262 404 294 450M299 541V452C314 398 386 394 406 440C428 500 372 570 262 626'],
      [42, 'M914 414C892 380 858 384 860 418C862 456 928 458 926 506C924 546 880 548 862 510M1012 372V552M970 387H1128M970 536H1128M1012 461H1078M1275 410C1262 376 1166 372 1166 459C1166 548 1258 556 1296 496'],
      [20, 'M940 367V428M847 494V556M1118 370V436M1118 487V553M1076 434V488M1290 368V436']];
    // White edges go down first so the serifs join their letters.
    for (const [width, d] of reds) draw(width + 9, d);
    for (const [width, d] of reds) draw(width, d, red);
  }, 2048, 512);
  // Cut-out layers stack up to solid letters. The thickness is an estimate.
  const layers = 9, letters = new THREE.InstancedMesh(new THREE.PlaneGeometry(width, width / 4),
    // The letters are lit from inside after dark (VOb93X4tP20, 4:27).
    glowAtNight(new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, alphaTest: .45, side: THREE.DoubleSide, roughness: .5 }), .9), layers);
  for (let i = 0; i < layers; i++) {
    letters.setMatrixAt(i, new THREE.Matrix4().setPosition(0, 0, -i * .011));
    letters.setColorAt(i, new THREE.Color().setScalar(i ? .5 : 1));
  }
  letters.castShadow = letters.receiveShadow = true;
  // The canvas puts the foot of the letters 160 px above its lower edge.
  letters.position.set(0, base - width / 2048 * 160 + width / 8, depth / 2 + .012);
  sign.add(letters);
  const box = blockObb(u - depth / 2, u + depth / 2, v - width / 2, v + width / 2);
  colliders.obbs.push({ ...box, maxY: base, surface: true });
  colliders.obbs.push({ ...blockObb(u + depth / 2 - .06, u + depth / 2 + .06,
    v - width / 2, v + width / 2), minY: base, maxY: height });
  return sign;
}

export function buildCampusFeatures(tex) {
  const group = new THREE.Group();
  group.name = 'campus-identity-and-inner-amphitheatre';
  const colliders = { circles: [], obbs: [], arcs: [] };
  const stone = new MeshBuilder(), band = new MeshBuilder();
  // Semicircle opens north; breaks form radial aisles and keep the central path open.
  const sectors = [[Math.PI / 2 + .08, 2.04], [2.18, 2.85], [3.43, 4.10], [4.24, 3 * Math.PI / 2 - .08]];
  for (let row = 0; row < 5; row++) {
    const inner = 10 + row * 2.15, outer = inner + 2.15, y = .22 + row * .24;
    for (const [th0, th1] of sectors) {
      ringSolid({ rIn: inner, rOut: outer, y0: 0, y1: y, th0, th1, faces: 'tiose', su: 1.3, sv: .5 }, stone);
      ringSolid({ rIn: inner, rOut: inner + .12, y0: y + .006, y1: y + .006, th0, th1, faces: 't' }, band);
      colliders.arcs.push({ x: 0, z: 0, rIn: inner, rOut: outer, mid: (th0 + th1) / 2, half: (th1 - th0) / 2, maxY: y, surface: true, seat: { inward: true } });
    }
  }
  group.add(mesh(stone.build(), concreteMaterial(tex, '#a7a49b', { roughness: .97 }), { name: 'inner-stone-seating' }));
  group.add(mesh(band.build(), concreteMaterial(tex, '#565953', { roughness: .95 }), { name: 'stone-tier-edges', cast: false }));

  // Tilted planted clock face and striped kerb: the clock is distinct from the fountain.
  const clock = new THREE.Group(); clock.position.set(CLOCK.x, 0, CLOCK.z);
  const kerb = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, .38, 32), new THREE.MeshStandardMaterial({ color: '#d9d2b8', roughness: 1 }));
  kerb.position.y = .19; clock.add(kerb);
  const turfGeometry = new THREE.CylinderGeometry(6.7, 6.7, 1, 48);
  const positions = turfGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const z = positions.getZ(i);
    positions.setY(i, positions.getY(i) > 0 ? 2.25 - z * Math.tan(.3) : .38);
  }
  turfGeometry.computeVertexNormals();
  const turf = new THREE.Mesh(turfGeometry, new THREE.MeshStandardMaterial({ color: '#436d34', roughness: 1 }));
  clock.add(turf);
  const faceTexture = labelTexture((c,w,h) => {
    c.fillStyle = '#426b35'; c.fillRect(0,0,w,h);
    c.fillStyle = '#b64330'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 76px Georgia';
    for (let n=1;n<=12;n++) { const a=n*Math.PI/6; c.fillText(String(n),w/2+Math.sin(a)*w*.405,h/2-Math.cos(a)*h*.39); }
    c.strokeStyle = '#eeeadd'; c.lineCap = 'round'; c.lineWidth = 13;
    c.beginPath(); c.moveTo(w/2,h/2); c.lineTo(w/2+w*.19,h/2-h*.19); c.moveTo(w/2,h/2); c.lineTo(w/2-w*.07,h/2-h*.27); c.stroke();
  },1024,1024);
  const face = new THREE.Mesh(new THREE.CircleGeometry(5.55, 48), new THREE.MeshStandardMaterial({ map: faceTexture, roughness: 1, side: THREE.DoubleSide }));
  face.rotation.x = -Math.PI / 2 + .3; face.position.set(0,2.27,0); clock.add(face);
  group.add(clock); colliders.circles.push({ ...CLOCK });

  group.add(buildSecSign(colliders));
  group.add(buildFountain());
  const fountain = fountainColliders();
  colliders.obbs.push(...fountain.obbs);
  colliders.circles.push(...fountain.circles);
  colliders.arcs.push(...fountain.arcs);
  return { group, colliders };
}
