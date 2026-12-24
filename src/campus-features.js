import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK, blockObb, blockToWorld, SEC_SIGN, SEC_FOUNTAIN, FOUNTAIN_WALL, fountainPoint } from './site.js';
import { windTime } from './wind.js';
import { rng } from './rng.js';
import { MeshBuilder, ringSolid } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';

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

const FOUNTAIN_RIM = { width: .34, height: .36, bulge: .75 };
const FOUNTAIN_POOL = .27;

// Pool kerb from one wall end to the other, bowed towards the road.
function fountainRim() {
  const end = FOUNTAIN_WALL.at(-1), n = 14;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n * 2 - 1, slope = -2 * FOUNTAIN_RIM.bulge * t / end.x;
    return { x: end.x * t, z: end.z + FOUNTAIN_RIM.bulge * (1 - t * t), h: Math.atan(slope) };
  });
}

// Honed stone in six slabs for every four metres. UVs are in metres.
function slabTexture(seed, [red, green, blue]) {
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
  }, W, H);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / metres, 1 / 2);
  return texture;
}

// Teal glass mosaic behind the falling water.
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
  const colliders = { circles: [], obbs: [] }, rim = fountainRim();
  const strip = (path, step, width, extra) => {
    for (let i = 0; i + 1 < path.length; i += step) {
      const a = path[i], b = path[Math.min(i + step, path.length - 1)];
      const p = fountainPoint(a.x, a.z), q = fountainPoint(b.x, b.z), length = Math.hypot(q.x - p.x, q.z - p.z);
      colliders.obbs.push({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, hu: length / 2, hv: width / 2,
        ux: (q.x - p.x) / length, uz: (q.z - p.z) / length, ...extra(a, b) });
    }
  };
  strip(FOUNTAIN_WALL, 1, SEC_FOUNTAIN.thick, (a, b) => ({ maxY: Math.max(a.y, b.y) }));
  // People can sit on the pool kerb. The water behind it stays blocked.
  strip(rim, 2, FOUNTAIN_RIM.width, () => ({ maxY: FOUNTAIN_RIM.height, surface: true, seat: true }));
  for (const [x, z, r] of [[0, .45, .85], [-1.35, .65, .75], [1.35, .65, .75], [-2.5, .95, .35], [2.5, .95, .35]]) {
    colliders.circles.push({ ...fountainPoint(x, z), r, noHeadHit: true });
  }
  return colliders;
}

function buildFountain() {
  const f = SEC_FOUNTAIN, at = fountainPoint(0, 0), wall = FOUNTAIN_WALL, rim = fountainRim();
  const group = new THREE.Group();
  group.name = 'sec-fountain';
  group.position.set(at.x, 0, at.z);
  group.rotation.y = Math.PI / 2 - BLOCK.a;
  const add = (geometry, material, name, cast = true) => group.add(mesh(geometry, material, { name, cast }));

  const slate = new THREE.MeshPhysicalMaterial({ map: slabTexture(93, [104, 116, 117]), roughness: .42, clearcoat: .3, clearcoatRoughness: .35 });
  const buff = new THREE.MeshStandardMaterial({ map: slabTexture(95, [196, 170, 134]), roughness: .82 });
  add(sweep(wall, f.thick, () => 0, (p) => p.y - .05), slate, 'fountain-wall');
  add(mergeGeometries([
    sweep(wall, f.thick + .1, (p) => p.y - .05, (p) => p.y),
    sweep(wall, f.thick + .07, () => 0, () => .06),
    new THREE.BoxGeometry(1.62, .06, .24).translate(0, .82, f.back + .2).toNonIndexed(),
  ].map((g) => g.index ? g.toNonIndexed() : g)), new THREE.MeshStandardMaterial({ map: slabTexture(96, [168, 174, 170]), roughness: .6 }), 'fountain-coping');
  // The kerb is sunk between the wall ends, so the two never share a face.
  add(sweep(rim, FOUNTAIN_RIM.width, () => 0, () => FOUNTAIN_RIM.height), buff, 'fountain-rim');
  const lawnEdge = new THREE.RingGeometry(f.r - .1, f.r, 72).rotateX(-Math.PI / 2).translate(0, .09, 0);
  const lawnSide = new THREE.CylinderGeometry(f.r, f.r, .09, 72, 1, true).translate(0, .045, 0);
  add(mergeGeometries([lawnEdge, lawnSide]), new THREE.MeshStandardMaterial({ color: '#b9a182', roughness: .9 }), 'fountain-lawn-edge', false);

  const niche = new THREE.PlaneGeometry(1.5, .56).translate(0, .52, f.back + f.thick / 2 + .006);
  add(niche, new THREE.MeshPhysicalMaterial({ map: mosaicTexture(), roughness: .2, clearcoat: .8, clearcoatRoughness: .1 }), 'fountain-mosaic', false);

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
  // The shape lies in x and -z, then turns flat.
  const pool = new THREE.ShapeGeometry(new THREE.Shape([...wall, ...[...rim].reverse()].map((p) => new THREE.Vector2(p.x, -p.z))))
    .rotateX(-Math.PI / 2).translate(0, FOUNTAIN_POOL, 0);
  const water = mesh(pool, new THREE.MeshStandardMaterial({
    color: '#3f7f80', roughness: .06, metalness: .05, normalMap: ripples, normalScale: new THREE.Vector2(.35, .35),
  }), { name: 'fountain-water', cast: false });
  group.add(water);

  // A streaked sheet falls from the stone lip in front of the mosaic. The photo does not show
  // the water running, so the lip and the sheet are estimates.
  const falling = waterTexture((c, n) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, n, n);
    const r = rng(92);
    for (let i = 0; i < 160; i++) {
      const x = r() * n, w = .6 + r() * 1.6, y = r() * n, h = n * (.2 + r() * .45);
      c.fillStyle = `rgba(255,255,255,${.2 + r() * .45})`;
      c.fillRect(x, y, w, h);
      c.fillRect(x, y - n, w, h);
    }
  }, 128, 4, 1);
  const lip = f.back + .31;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.44, .56).translate(0, .53, lip), new THREE.MeshBasicMaterial({
    color: '#e4f1f3', alphaMap: falling, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide,
  }));
  sheet.name = 'fountain-sheet';
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .3).rotateX(-Math.PI / 2).translate(0, FOUNTAIN_POOL + .01, lip + .04), new THREE.MeshBasicMaterial({
    color: '#f4fbfb', alphaMap: falling.clone(), transparent: true, opacity: .5, depthWrite: false,
  }));
  foam.name = 'fountain-foam';
  group.add(sheet, foam);

  // Advance the water with the shared wind clock while the fountain is drawn.
  water.onBeforeRender = () => {
    const t = windTime.value;
    ripples.offset.set(t * .02, t * .03);
    falling.offset.y = t * .9;
    foam.material.alphaMap.offset.x = t * .05;
  };

  return group;
}

// The red letter extends down over the plinth in the close view (flqiz3CWzG8, 0:08).
function buildSecSign(colliders) {
  const { u, v, width, depth, base, height } = SEC_SIGN;
  const at = blockToWorld(u, v);
  const sign = new THREE.Group();
  sign.name = 'sirappu-sec';
  sign.rotation.y = Math.PI / 2 - BLOCK.a;
  sign.position.set(at.x, 0, at.z);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width, base, depth),
    new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: .86 }));
  plinth.position.y = base / 2;
  sign.add(plinth);
  const map = labelTexture(c => {
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#fffefa';
    c.font = 'bold 165px "Nirmala UI", sans-serif';
    c.fillText('\u0b9a\u0bbf', 15, 175, 120);
    c.fillText('\u0baa\u0bcd\u0baa\u0bc1', 358, 175, 205);
    c.fillStyle = '#cd1220';
    c.font = 'bold 205px Arial';
    c.fillText('SEC', 582, 175, 424);
    c.strokeStyle = '#cd1220';
    c.lineWidth = 24;
    c.beginPath();
    c.moveTo(191, 172);
    c.bezierCurveTo(84, 133, 175, 5, 241, 100);
    c.bezierCurveTo(312, -2, 444, 127, 216, 233);
    c.stroke();
  });
  // Cut-out layers stack up to solid letters. The thickness is an estimate.
  const layers = 9, letters = new THREE.InstancedMesh(new THREE.PlaneGeometry(width, 1.6),
    new THREE.MeshStandardMaterial({ map, alphaTest: .45, side: THREE.DoubleSide, roughness: .5 }), layers);
  for (let i = 0; i < layers; i++) {
    letters.setMatrixAt(i, new THREE.Matrix4().setPosition(0, 0, -i * .011));
    letters.setColorAt(i, new THREE.Color().setScalar(i ? .5 : 1));
  }
  letters.castShadow = letters.receiveShadow = true;
  letters.position.set(0, height - .8, depth / 2 + .012);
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
  return { group, colliders };
}
