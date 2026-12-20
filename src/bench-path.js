import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK, blockToWorld, blockObb } from './site.js';
import { rng } from './rng.js';

function canvasMap(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), rng(61));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

function speckle(base, dots, count, size) {
  return (c, r) => {
    const { width: w, height: h } = c.canvas;
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      c.fillStyle = dots[Math.floor(r() * dots.length)];
      c.fillRect(r() * w, r() * h, 1 + r() * size, 1 + r() * size);
    }
  };
}

// One panel of sagging shade net with its yellow top rope.
function netPanel(c) {
  const { width: w, height: h } = c.canvas;
  const top = (x) => 9 + 13 * Math.sin((Math.PI * x) / w);
  c.beginPath();
  for (let x = 0; x <= w; x += 8) c.lineTo(x, top(x));
  c.lineTo(w, h - 4);
  c.lineTo(0, h - 4);
  c.fillStyle = 'rgba(30,138,100,.72)';
  c.fill();
  c.save();
  c.clip();
  for (let x = 0; x < w; x += 5) {
    c.fillStyle = 'rgba(8,62,46,.45)';
    c.fillRect(x, 0, 1.5, h);
  }
  for (let y = 0; y < h; y += 5) {
    c.fillStyle = 'rgba(150,215,180,.22)';
    c.fillRect(0, y, w, 1);
  }
  for (let x = 14; x < w; x += 37) {
    c.fillStyle = x % 2 ? 'rgba(4,45,34,.3)' : 'rgba(190,235,205,.16)';
    c.fillRect(x, 0, 9, h);
  }
  c.restore();
  c.beginPath();
  for (let x = 0; x <= w; x += 8) c.lineTo(x, top(x));
  c.strokeStyle = '#c9bd4c';
  c.lineWidth = 3;
  c.stroke();
}

// Past the drum corner a placement banner faces people walking round from the
// entrance, with a row of three stone benches in front of it. Their ledge runs
// on to the roadside walk and the canteen row. Block coordinates. Positions and
// the banner size are estimates from the tour view in issue #12 and field
// photos of the benches.
export const ENTRANCE_SEATS = { u: 43.6, v: [-30.5, -34, -37.5], ledge: { u0: 43, u1: 44.2, v0: -41.3, v1: -29 } };
export const PLACEMENT_BANNER = { u: 40.2, v: -34, width: 3.6, bottom: .8, height: 2.4 };

// A drawn graduate in a dark suit with folded arms, where the printed banner
// carries the student's photograph. No real likeness or name is used.
function achiever(c, x, base) {
  const glow = c.createRadialGradient(x, base - 260, 40, x, base - 260, 300);
  glow.addColorStop(0, 'rgba(120,160,255,.35)');
  glow.addColorStop(1, 'rgba(120,160,255,0)');
  c.fillStyle = glow;
  c.fillRect(x - 320, base - 560, 640, 560);
  const skin = '#b27b57';
  c.fillStyle = skin;
  c.fillRect(x - 30, base - 330, 60, 60);
  // Jacket: broad shoulders tapering to the bottom edge of the board.
  c.fillStyle = '#1c1f27';
  c.beginPath();
  c.moveTo(x - 175, base);
  c.lineTo(x - 165, base - 230);
  c.quadraticCurveTo(x - 150, base - 285, x - 60, base - 295);
  c.lineTo(x + 60, base - 295);
  c.quadraticCurveTo(x + 150, base - 285, x + 165, base - 230);
  c.lineTo(x + 175, base);
  c.closePath();
  c.fill();
  // Open collar and white shirt.
  c.fillStyle = '#eef1f4';
  c.beginPath();
  c.moveTo(x - 42, base - 296);
  c.lineTo(x + 42, base - 296);
  c.lineTo(x, base - 170);
  c.closePath();
  c.fill();
  c.strokeStyle = '#30343f';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(x - 46, base - 292);
  c.lineTo(x - 8, base - 175);
  c.moveTo(x + 46, base - 292);
  c.lineTo(x + 8, base - 175);
  c.stroke();
  // Folded forearms across the chest, with the hands at the elbows.
  // Pill shapes by hand: CanvasRenderingContext2D.roundRect is missing in Safari 15.
  const pill = (left, top, width, height, fill) => {
    const r = height / 2;
    c.fillStyle = fill;
    c.beginPath();
    c.arc(left + r, top + r, r, Math.PI / 2, Math.PI * 1.5);
    c.arc(left + width - r, top + r, r, -Math.PI / 2, Math.PI / 2);
    c.closePath();
    c.fill();
  };
  pill(x - 165, base - 165, 330, 70, '#272b35');
  pill(x - 150, base - 140, 300, 58, '#2f3440');
  c.fillStyle = skin;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + s * 118, base - 132, 26, 20, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Head with short dark hair and a trimmed beard, without facial detail.
  c.fillStyle = skin;
  c.beginPath();
  c.ellipse(x, base - 380, 66, 82, 0, 0, Math.PI * 2);
  c.fill();
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + s * 64, base - 378, 12, 20, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#17120f';
  c.beginPath();
  c.ellipse(x, base - 432, 70, 40, 0, Math.PI, Math.PI * 2);
  c.fill();
  c.fillRect(x - 70, base - 434, 140, 18);
  c.globalAlpha = .55;
  c.beginPath();
  c.ellipse(x, base - 334, 50, 34, 0, 0, Math.PI);
  c.fill();
  c.globalAlpha = 1;
}

// Navy placement board in the style of the campus flex banners.
function placementBoard(c) {
  const { width: w, height: h } = c.canvas;
  const sky = c.createLinearGradient(0, 0, w * .4, h);
  sky.addColorStop(0, '#22348f');
  sky.addColorStop(1, '#0c1747');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(120,150,255,.16)';
  c.lineWidth = 26;
  for (const x of [520, 640, 760]) {
    c.beginPath();
    c.moveTo(x, h);
    c.lineTo(x + 300, 0);
    c.stroke();
  }
  achiever(c, 800, h - 34);

  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#ffffff';
  c.font = 'bold 66px Arial, sans-serif';
  c.fillText('SAVEETHA', 56, 108);
  c.fillText('ENGINEERING', 56, 178);
  c.fillText('COLLEGE', 56, 248);
  const tag = (text, x, y, fill, ink) => {
    c.font = 'bold 28px Arial, sans-serif';
    const tw = c.measureText(text).width;
    c.fillStyle = fill;
    c.fillRect(x, y - 30, tw + 24, 40);
    c.fillStyle = ink;
    c.fillText(text, x + 12, y);
  };
  tag('AUTONOMOUS', 56, 296, '#d3262e', '#ffffff');
  tag('ANNA UNIVERSITY', 56, 344, '#f5c518', '#0c1747');

  c.fillStyle = '#f5a623';
  c.font = '34px Arial, sans-serif';
  c.fillText('Congratulations on securing a', 56, 414);
  c.fillStyle = '#ffffff';
  c.font = 'bold 54px Arial, sans-serif';
  c.fillText('MARQUEE OFFER', 56, 474);
  c.fillStyle = '#f5c518';
  c.font = 'bold 150px Arial, sans-serif';
  c.fillText('₹44 LPA', 48, 620);

  c.fillStyle = '#f2f2f2';
  c.fillRect(0, h - 34, w, 34);
  c.fillStyle = '#1b2a6b';
  c.font = 'bold 20px Arial, sans-serif';
  c.fillText('Highest package · Saveetha Engineering College, Thandalam', 56, h - 11);
}

// A flex banner stretched on a steel frame with two square posts. The board
// faces +u, back along the drum walk towards the entrance.
function buildPlacementBanner(scene, obbs) {
  const b = PLACEMENT_BANNER;
  const group = new THREE.Group();
  const centre = blockToWorld(b.u, b.v);
  group.position.set(centre.x, 0, centre.z);
  group.rotation.y = Math.PI / 2 - BLOCK.a;
  group.name = 'placement-banner';

  const steel = new THREE.MeshStandardMaterial({ color: 0x5f6466, metalness: .55, roughness: .45 });
  const back = new THREE.MeshStandardMaterial({ color: 0x9a9c9e, roughness: .9 });
  const front = new THREE.MeshStandardMaterial({ map: canvasMap(1024, 683, placementBoard), roughness: .62 });
  front.map.wrapS = front.map.wrapT = THREE.ClampToEdgeWrapping;
  const top = b.bottom + b.height;
  const board = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, .03), [back, back, back, back, front, back]);
  board.position.y = b.bottom + b.height / 2;
  group.add(board);
  // Posts, rails and the centre brace share one mesh to keep draw calls down.
  const parts = [];
  const frame = (w, h, x, y, z = -.04) => parts.push(new THREE.BoxGeometry(w, h, .05).translate(x, y, z));
  for (const x of [-b.width / 2 - .03, b.width / 2 + .03]) frame(.07, top + .1, x, (top + .1) / 2, -.02);
  for (const y of [b.bottom - .03, top + .03]) frame(b.width + .12, .05, 0, y);
  frame(.04, b.height, 0, b.bottom + b.height / 2);
  group.add(new THREE.Mesh(mergeGeometries(parts), steel));
  group.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  scene.add(group);
  obbs.push(blockObb(b.u - .1, b.u + .1, b.v - b.width / 2 - .1, b.v + b.width / 2 + .1));
}

// The benches and drain grates sit on the inner side of the roadside walk.
// The clear pedestrian route runs along v = -43.
export function buildBenchPath(scene, obbs) {
  const groups = new Map();
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .88, ...extra });
  // These layers lie within centimetres of the paving, which is itself depth
  // offset. Each needs a stronger offset or it vanishes at walking angles.
  const over = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 });
  const granite = canvasMap(256, 96, speckle('#938e83', ['#a49e95', '#646059', '#c6bdac'], 1600, .85));
  const stone = material(0xffffff, { map: granite, roughness: .72 });
  const edge = material(0x59625d, { roughness: .5 });
  const concrete = material(0xbdbab0);
  const steel = material(0x5a524c, { metalness: .6, roughness: .5, ...over(8) });
  const pit = material(0x0d0c0b, { roughness: 1, ...over(6) });
  const post = material(0x3f5c4a);
  const curb = material(0xc4bda9);
  const add = (mat, u, y, v, w, h, d) => {
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat).push({ u, y, v, w, h, d });
  };

  // Flat strips in block coordinates: bare red soil under the trees and a
  // smooth concrete ledge that carries the seats and grates.
  const strip = (u0, u1, v0, v1, y, map, tile, offset) => {
    const geometry = new THREE.PlaneGeometry(u1 - u0, v1 - v0).rotateX(-Math.PI / 2);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (u1 - u0) / tile, uv.getY(i) * (v1 - v0) / tile);
    const centre = blockToWorld((u0 + u1) / 2, (v0 + v1) / 2);
    geometry.rotateY(-BLOCK.a).translate(centre.x, y, centre.z);
    const flat = new THREE.Mesh(geometry, material(0xffffff, {
      map, roughness: .96, ...over(offset),
    }));
    flat.receiveShadow = true;
    scene.add(flat);
  };
  const soil = canvasMap(256, 256, (c, r) => {
    speckle('#80563d', ['#94664a', '#6b4633', '#a98064', '#5d4534'], 5200, 3)(c, r);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = ['#a58a4e', '#7b7a3d', '#b59a63'][i % 3];
      c.beginPath();
      c.ellipse(r() * 256, r() * 256, 3 + r() * 3, 1.4, r() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  });
  strip(-26, 38, -41.3, -40.1, .058, soil, 2.2, 5);
  // The seat plinth in the walk-through is pale, weathered concrete, not
  // the dark asphalt of the drain openings beside it.
  const ledge = canvasMap(256, 256, speckle('#b6aa96', ['#c0b5a2', '#a89c89', '#c9bfad', '#9c9281'], 3000, 2));
  strip(-26, 38, -42.38, -41.3, .057, ledge, 1.6, 5);
  // The entrance seats stand on the same ledge, which turns the corner and
  // runs on to the roadside walk.
  const E = ENTRANCE_SEATS;
  strip(E.ledge.u0, E.ledge.u1, E.ledge.v0, E.ledge.v1, .057, ledge, 1.6, 5);
  strip(38, E.ledge.u1, -42.38, E.ledge.v0, .057, ledge, 1.6, 5);

  // Fine joints divide the poured ledge into slabs without obstructing the walk.
  const joint = material(0x8e8476, { ...over(7) });
  for (let u = -25; u < 38; u += 4) add(joint, u, .062, -41.84, .018, .004, 1.08);

  const benches = [30, 18.5, 10, 1.5, -7.5, -16];
  for (const u of [...benches, -23.5]) {
    // Matte stone slab on two short pale concrete posts.
    add(stone, u, .54, -41.72, 2.5, .075, .68);
    add(edge, u, .49, -41.72, 2.46, .03, .64);
    obbs.push({ ...blockObb(u - 1.25, u + 1.25, -42.06, -41.38), maxY: 0.58, surface: true, seat: { canTurn: true } });
  }
  // The entrance seats run along v, so slab length and depth swap axes.
  for (const v of E.v) {
    add(stone, E.u, .54, v, .68, .075, 2.5);
    add(edge, E.u, .49, v, .64, .03, 2.46);
    obbs.push({ ...blockObb(E.u - .34, E.u + .34, v - 1.25, v + 1.25), maxY: 0.58, surface: true, seat: { canTurn: true } });
  }

  // Drain grates interrupt the ledge between seats. Bars run along the walk and
  // sit almost flush, so they do not obstruct it.
  for (const u of [24.3, 14.25, 5.75, -3, -11.75, -19.75]) {
    add(pit, u, .061, -41.78, 2.7, .006, .9);
    for (let i = -3; i <= 3; i++) add(steel, u, .082, -41.78 + i * .115, 2.66, .022, .038);
    for (const s of [-1, 1]) {
      add(steel, u, .083, -41.78 + s * .45, 2.8, .03, .075);
      add(steel, u + s * 1.36, .083, -41.78, .08, .03, .9);
    }
    for (const offset of [-.45, .45]) add(steel, u + offset, .074, -41.78, .045, .018, .9);
  }

  for (let u = -26; u <= 38; u += 2.5) add(post, Math.min(u, 38), .76, -40.5, .06, 1.52, .06);
  add(post, 38, .76, -40.5, .06, 1.52, .06);
  obbs.push(blockObb(-26, 38, -40.54, -40.46));
  // A low, continuous roadside kerb lies outside the walking strip.
  add(curb, 5.5, .12, -44.17, 65, .18, .16);

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -BLOCK.a);
  const instance = (geometry, mat, parts, cast = true) => {
    const mesh = new THREE.InstancedMesh(geometry, mat, parts.length);
    parts.forEach((part, i) => {
      const p = blockToWorld(part.u, part.v);
      position.set(p.x, part.y, p.z);
      scale.set(part.w, part.h, part.d);
      matrix.compose(position, rotation, scale);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  for (const [mat, parts] of groups) instance(box, mat, parts);

  const legs = [...benches, -23.5].flatMap((u) => [-.82, .82].map((offset) => ({
    u: u + offset, y: .27, v: -41.72, w: .18, h: .42, d: .32,
  })));
  for (const v of E.v) for (const offset of [-.82, .82]) legs.push({ u: E.u, y: .27, v: v + offset, w: .32, h: .42, d: .18 });
  instance(box, concrete, legs);

  const panels = [];
  for (let u = -26; u < 38; u += 2.5) {
    const w = Math.min(2.5, 38 - u);
    panels.push({ u: u + w / 2, y: .76, v: -40.5, w, h: 1.5, d: 1 });
  }
  instance(new THREE.PlaneGeometry(1, 1), material(0xffffff, {
    map: canvasMap(256, 160, netPanel), side: THREE.DoubleSide, transparent: true, depthWrite: false,
  }), panels, false);
  buildPlacementBanner(scene, obbs);
}
