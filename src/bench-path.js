import * as THREE from 'three';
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

// The benches and drain grates sit on the inner side of the roadside walk.
// The clear pedestrian route runs along v = -43.
export function buildBenchPath(scene, obbs) {
  const groups = new Map();
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .88, ...extra });
  // These layers lie within centimetres of the paving, which is itself depth
  // offset. Each needs a stronger offset or it vanishes at walking angles.
  const over = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 });
  const granite = canvasMap(256, 96, speckle('#242827', ['#303532', '#1e2220', '#383d39'], 550, .5));
  const stone = material(0xffffff, { map: granite, roughness: .2 });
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

  // Fine joints divide the poured ledge into slabs without obstructing the walk.
  const joint = material(0x8e8476, { ...over(7) });
  for (let u = -25; u < 38; u += 4) add(joint, u, .062, -41.84, .018, .004, 1.08);

  const benches = [30, 18.5, 10, 1.5, -7.5, -16];
  for (const u of [...benches, -23.5]) {
    // Polished dark slab on two short pale concrete posts.
    add(stone, u, .54, -41.72, 2.5, .075, .68);
    add(edge, u, .49, -41.72, 2.46, .03, .64);
    obbs.push(blockObb(u - 1.25, u + 1.25, -42.06, -41.38));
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

  const legs = [...benches, -23.5].flatMap((u) => [-.82, .82].flatMap((offset) => [
    { u: u + offset, y: .27, v: -41.72, w: .1, h: .42, d: .1 },
    { u: u + offset, y: .085, v: -41.72, w: .145, h: .055, d: .145 },
    { u: u + offset, y: .455, v: -41.72, w: .13, h: .045, d: .13 },
  ]));
  instance(new THREE.CylinderGeometry(1, 1, 1, 16), concrete, legs);

  const panels = [];
  for (let u = -26; u < 38; u += 2.5) {
    const w = Math.min(2.5, 38 - u);
    panels.push({ u: u + w / 2, y: .76, v: -40.5, w, h: 1.5, d: 1 });
  }
  instance(new THREE.PlaneGeometry(1, 1), material(0xffffff, {
    map: canvasMap(256, 160, netPanel), side: THREE.DoubleSide, transparent: true, depthWrite: false,
  }), panels, false);
}
