import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BUS, BUS_LOT, SEC_COURT, treeBeds, SEC_CAR_WHEELS, busBays, secCars, secBikes } from './site.js';
import { makeCanvas, canvasTexture, valueNoise, rng } from './textures.js';

function contact(ctx, x, z, width, depth, opacity) {
  ctx.save();
  ctx.translate(x, z);
  ctx.scale(width, depth);
  const fade = ctx.createRadialGradient(0, 0, 0.22, 0, 0, 1);
  fade.addColorStop(0, 'rgba(29,21,16,' + opacity + ')');
  fade.addColorStop(1, 'rgba(29,21,16,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function vehicleShadows(ctx, bays, wheels) {
  for (const { x, z, hu, hv } of bays) {
    for (const end of [-1, 1]) {
      contact(ctx, x, z + end * hv * 0.43, hu * 1.58, hv * 0.88, 0.9);
      for (const side of [-1, 1]) {
        contact(ctx, x + side * wheels.halfTrack, z + end * wheels.halfWheelbase, 0.48, 0.63, 0.94);
      }
    }
  }
}

function courtShadows() {
  const { x0, x1, z0, z1 } = SEC_COURT;
  const canvas = makeCanvas(256, 512);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / (x1 - x0), canvas.height / (z1 - z0));
  ctx.translate(-x0, -z0);
  vehicleShadows(ctx, secCars, SEC_CAR_WHEELS);
  for (const { x, z } of secBikes) contact(ctx, x, z, 0.58, 1.4, 0.8);
  for (const { x, z } of treeBeds) contact(ctx, x, z, 5, 4, 0.42);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0),
    new THREE.MeshBasicMaterial({ map: canvasTexture(canvas, { repeat: false }), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set((x0 + x1) / 2, 0.065, (z0 + z1) / 2);
  return shadow;
}

function sand() {
  const { x0, x1, z0, z1, stepX, stepZ } = BUS_LOT;
  const w = x1 - x0, d = z1 - z0;
  const canvas = makeCanvas(2048, 512);
  const ctx = canvas.getContext('2d');
  const noise = valueNoise(251);
  const random = rng(252);
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      const grain = (random() - 0.5) * 16 + (noise(x / 9, y / 9, 256, 256) - 0.5) * 12;
      const shade = grain + (noise(x / 73, y / 55, 256, 256) - 0.5) * 34;
      pixels.data[i] = 180 + shade;
      pixels.data[i + 1] = 140 + shade;
      pixels.data[i + 2] = 102 + shade;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.scale(canvas.width / w, canvas.height / d);
  ctx.translate(-x0, -z0);
  // Faint paired wheel tracks turn from the aisle into individual bays.
  for (const { x, z } of busBays) {
    const dir = z < stepZ ? 1 : -1;
    const turn = 9 + random() * 9;
    const run = 12 + random() * 5;
    for (const offset of [-0.95, 0.95]) {
      ctx.beginPath();
      ctx.moveTo(x + offset, z - dir * 4);
      ctx.quadraticCurveTo(x + offset, z + dir * run, x + turn, z + dir * (run - offset));
      ctx.strokeStyle = 'rgba(91,61,37,0.2)';
      ctx.lineWidth = 0.32;
      ctx.stroke();
      ctx.lineWidth = 0.12;
      ctx.strokeStyle = 'rgba(247,215,162,0.15)';
      ctx.stroke();
    }
  }
  // Broken parallel ruts in the centre, with coarser stones on the margins.
  for (let j = 0; j < 44; j++) {
    const x = stepX + random() * (x1 - stepX);
    const z = stepZ + (random() - 0.5) * 9;
    const span = 4 + random() * 21;
    const bend = random() * 2 - 1;
    for (const offset of [-0.93, 0.93]) {
      ctx.beginPath();
      ctx.moveTo(x, z + offset);
      ctx.quadraticCurveTo(x + span / 2, z + offset, x + span, z + offset + bend);
      ctx.lineWidth = 0.25;
      ctx.strokeStyle = 'rgba(87,55,35,0.1)';
      ctx.stroke();
    }
  }
  for (let i = 0; i < 3700; i++) {
    const x = x0 + random() * w, z = z0 + random() * d;
    const r = 0.04 + random() ** 5 * 0.19;
    ctx.fillStyle = random() < 0.7 ? 'rgba(76,53,39,0.26)' : 'rgba(247,219,178,0.48)';
    ctx.beginPath();
    ctx.ellipse(x, z, r, r * 0.53, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  vehicleShadows(ctx, busBays, BUS);
  const outline = new THREE.Shape();
  outline.moveTo(stepX, -z0);
  outline.lineTo(x1, -z0);
  outline.lineTo(x1, -z1);
  outline.lineTo(x0, -z1);
  outline.lineTo(x0, -stepZ);
  outline.lineTo(stepX, -stepZ);
  const geometry = new THREE.ShapeGeometry(outline);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - x0) / w, (uv.getY(i) + z1) / d);
  geometry.rotateX(-Math.PI / 2).translate(0, BUS_LOT.y, 0);
  // A small repeating grain keeps close views sharp without a huge lot map.
  const size = 512;
  const grit = makeCanvas(size, size);
  const g = grit.getContext('2d');
  const grains = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const ripple = noise(x / 32, y / 16, 16, 32);
      const clump = noise(x / 4, y / 4, 128, 128);
      grains.data[i] = 110 + 55 * ripple + 52 * clump + 65 * random();
      grains.data[i + 3] = 255;
    }
  }
  g.putImageData(grains, 0, 0);
  for (let i = 0; i < 1200; i++) {
    const x = random() * size, y = random() * size;
    const r = 0.55 + random() ** 4 * 3.3;
    g.fillStyle = random() < 0.75 ? '#654535' : '#f8ecd4';
    g.beginPath();
    g.ellipse(x, y, r, r * 0.62, random() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  const gritMap = canvasTexture(grit, { srgb: false, aniso: 8 });
  gritMap.repeat.set(w / 5, d / 5);
  const lot = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    map: canvasTexture(canvas, { repeat: false }), bumpMap: gritMap,
    bumpScale: 0.78, roughness: 1,
  }));
  // The same fine grain provides pigment and surface relief in direct sun.
  lot.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb *= 0.19 + 1.01 * texture2D(bumpMap, vBumpMapUv).r;'
    );
  };
  lot.receiveShadow = true;
  return lot;
}

const yellow = '#e6b337';

// The contributor's front three-quarter photo shows the blue header, low
// wipers and black mirrors. The lower fascia follows the Saveetha fleet view
// on p. 9 of the transportation policy. Smaller fittings are approximate.
function coachPaint() {
  const canvas = makeCanvas(2048, 1536);
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  const black = '#141c20';
  // Green stores roughness. Glass, paint and dusty lower panels share one atlas.
  const finish = makeCanvas(1024, 768);
  const mask = finish.getContext('2d');
  mask.fillStyle = '#777777';
  mask.fillRect(0, 0, 1024, 768);
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function glass(x, y, w, h) {
    rect(x, y, w, h, black);
    mask.fillStyle = '#111111';
    mask.fillRect(x + 3, y + 3, w - 6, h - 6);
    c.clearRect(x + 3, y + 3, w - 6, h - 6);
  }
  rect(0, 0, 1024, 768, yellow);
  c.textAlign = 'center';
  for (const top of [0, 256]) {
    c.save();
    c.translate(0, top);
    mask.setTransform(1, 0, 0, 1, 0, top);
    rect(10, 21, 1004, 118, black);
    for (let i = 0; i < 10; i++) {
      const x = 15 + i * 100;
      glass(x, 24, 94, 111);
      rect(x, 59, 94, 4, black);
      rect(x + 46, 60, 3, 73, black);
      rect(x, 205, 1, 42, '#bd7b15');
      rect(x + 9, 211, 10, 3, '#845515');
    }
    rect(0, 140, 1024, 2, '#856422');
    rect(0, 187, 1024, 2, '#8a3724');
    rect(0, 239, 1024, 4, '#705734');
    c.font = 'bold 19px Arial';
    c.fillStyle = '#24394e';
    c.fillText('SAVEETHA UNIVERSITY', 512, 170);
    for (const x of [179, 845]) {
      c.beginPath();
      c.arc(x, 250, 55, Math.PI, 2 * Math.PI);
      c.fillStyle = black;
      c.fill();
    }
    if (top === 256) {
      rect(923, 18, 97, 148, yellow);
      glass(932, 38, 72, 97);
      rect(932, 106, 72, 3, black);
      rect(927, 28, 3, 158, '#a77b24');
    }
    if (top === 0) {
      rect(36, 22, 96, 225, black);
      for (const x of [39, 85]) {
        glass(x, 26, 44, 108);
        glass(x, 137, 44, 95);
      }
    }
    c.restore();
  }
  c.translate(0, 512);
  mask.setTransform(1, 0, 0, 1, 0, 512);
  function disc(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function panel(points, color) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }

  const nose = c.createLinearGradient(0, 143, 0, 256);
  nose.addColorStop(0, '#a37925');
  nose.addColorStop(0.07, '#e1b443');
  nose.addColorStop(0.3, '#d7a52e');
  nose.addColorStop(0.64, '#bc8824');
  nose.addColorStop(0.68, '#ebbd50');
  nose.addColorStop(1, '#aa7224');
  rect(0, 142, 256, 114, nose);
  glass(7, 8, 242, 148);
  const header = c.createLinearGradient(0, 10, 0, 38);
  header.addColorStop(0, '#132552');
  header.addColorStop(1, '#243d78');
  rect(10, 11, 236, 27, header);
  c.fillStyle = '#f4f4f0';
  c.font = '21px Arial';
  for (const [i, letter] of [...'SAVEETHA'].entries()) c.fillText(letter, 72 + i * 16, 32);
  for (const x of [46, 210]) {
    disc(x, 24, 7, '#7b8ca7');
    disc(x, 24, 6, '#203563');
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      disc(x + 3.5 * Math.sin(angle), 24 + 3.5 * Math.cos(angle), 0.85, '#b8c3cd');
    }
  }
  rect(10, 151, 236, 5, '#121618');
  rect(14, 156, 228, 16, '#d8a536');
  c.fillStyle = '#211d17';
  c.font = 'bold 12px Arial';
  c.fillText('COLLEGE BUS', 128, 168, 74);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(128, 0);
    c.scale(side, 1);
    panel([[89, 158], [91, 155], [41, 139], [39, 141]], '#101416');
    panel([[41, 141], [45, 138], [66, 146], [65, 147]], '#555b59');
    panel([[6, 137], [100, 142], [100, 144], [6, 139]], '#12171b');
    disc(90, 156, 3, '#171a1d');
    c.restore();
  }
  panel([[64, 174], [192, 174], [185, 196], [71, 196]], '#15181a');
  panel([[72, 199], [184, 199], [180, 210], [76, 210]], '#8f6824');
  for (let y = 178; y < 196; y += 4) rect(70, y, 116, 1, '#474952');
  for (let y = 200; y < 210; y += 3) rect(76, y, 104, 1, '#efc858');
  rect(13, 214, 230, 1.4, '#5f512f');
  rect(15, 216, 226, 2.2, '#b8b6a1');
  rect(24, 219, 208, 1, '#7f672d');
  for (const side of [-1, 1]) {
    c.save();
    c.translate(128, 0);
    c.scale(side, 1);
    panel([[60, 191], [113, 182], [111, 205], [58, 210]], '#231f1c');
    for (const x of [69, 87, 103]) {
      const y = 198 - (x - 69) * 0.11;
      const lens = c.createRadialGradient(x - 1, y + 3, 0, x, y, 7.6);
      lens.addColorStop(0, '#d6d5c6');
      lens.addColorStop(0.42, x === 103 ? '#d78118' : '#809099');
      lens.addColorStop(0.68, '#323c42');
      lens.addColorStop(0.85, '#989e9b');
      lens.addColorStop(1, '#252b2e');
      disc(x, y, 7.6, lens);
      rect(x - 4, y - 3, 7, 0.8, '#c7d5df');
    }
    disc(84, 231, 6, '#624a27');
    disc(84, 231, 4, '#302e28');
    c.restore();
  }
  c.translate(256, 0);
  mask.translate(256, 0);
  glass(16, 18, 224, 99);
  rect(27, 132, 202, 24, '#28557b');
  c.fillStyle = '#ffffff';
  c.font = 'bold 17px Arial';
  c.fillText('SAVEETHA', 128, 150);
  for (let y = 169; y < 214; y += 5) rect(48, y, 160, 3, '#39312a');
  for (const x of [19, 218]) {
    rect(x, 163, 19, 57, black);
    for (const y of [174, 192, 209]) disc(x + 9, y, 7, y === 192 ? '#ffa020' : '#d33924');
  }
  rect(256, 0, 256, 256, '#8ca1ac');
  rect(512, 0, 256, 256, black);
  mask.setTransform(1, 0, 0, 1, 0, 0);
  mask.fillStyle = '#ababab';
  for (const top of [0, 256]) mask.fillRect(0, top + 202, 1024, 54);
  c.setTransform(2, 0, 0, 2, 0, 0);
  const speck = rng(256);
  for (const y of [0, 256]) {
    const dust = c.createLinearGradient(0, y + 192, 0, y + 256);
    dust.addColorStop(0, 'rgba(134,92,54,0)');
    dust.addColorStop(1, 'rgba(134,92,54,0.42)');
    rect(0, y + 192, 1024, 64, dust);
    for (let i = 0; i < 5000; i++) {
      rect(speck() * 1024, y + 252 - speck() ** 2 * 53, 0.9, 0.7, 'rgba(82,56,27,0.3)');
    }
  }
  // Road dust gathers below the bumper, especially around the tow eyes.
  c.globalCompositeOperation = 'source-atop';
  for (let j = 0; j < 6000; j++) {
    rect(256 * speck(), 763 - 84 * speck() ** 2, 0.6, 0.6, 'rgba(67,45,26,0.22)');
  }
  return {
    map: canvasTexture(canvas, { repeat: false }),
    roughnessMap: canvasTexture(finish, { repeat: false, srgb: false }),
  };
}

function busWheels() {
  // Revolve the tyre, rim and recessed hub together around the axle.
  const profile = [[0, -0.15], [0.46, -0.15], [0.5, -0.11], [0.5, 0.11],
    [0.45, 0.16], [0.31, 0.16], [0.3, 0.17], [0.23, 0.14], [0.14, 0.14], [0.13, 0.18], [0, 0.18]];
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 16);
  const colors = [];
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const ring = i % profile.length;
    const spoke = Math.floor(i / profile.length) % 2 === 0;
    const dark = ring < 6 || ring === 8 || (ring === 7 && !spoke);
    const color = dark ? '#232323' : '#898677';
    colors.push(...new THREE.Color(color).toArray());
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.65,
  }), busBays.length * 4);
}

// Shared fittings use coach-local metres, with +Z facing the aisle.
function coachFittings() {
  const parts = [];
  function add(geometry, color) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const colors = new Float32Array(g.attributes.position.count * 3);
    const tint = new THREE.Color(color);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function box(x, y, z, w, h, d, color, tilt = 0) {
    add(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), color);
  }
  const front = BUS.length / 2;
  const trim = '#22272b';
  add(new RoundedBoxGeometry(2.41, 0.17, 0.36, 2, 0.079)
    .translate(0, 0.525, front - 0.155), '#c7932e');
  for (let j = 0; j < 3; j++) {
    box(0, 1.134 + j * 0.036, front - 0.074, 0.91 + j * 0.035, 0.012, 0.051, '#444442');
  }
  box(0, 1.47, 0, 2.32, 0.11, 10.19, trim);
  box(0, 2.99, 0, 2.26, 0.07, 10.06, '#494943');
  box(0, 2.79, -5.12, 2.27, 0.32, 0.09, trim);
  box(0, 2.85, 5.08, 2.25, 0.18, 0.08, trim);
  box(0, 1.62, front - 0.58, 2.18, 0.24, 0.64, '#252b2f');
  box(-0.68, 1.81, front - 0.72, 0.073, 0.24, 0.084, trim, -0.4);
  box(-0.68, 1.9, front - 0.75, 0.4, 0.038, 0.034, trim);
  add(new THREE.TorusGeometry(0.207, 0.019, 5, 18).rotateX(-0.9).translate(-0.68, 1.9, front - 0.75), trim);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 10; row++) {
      const z = -4.7 + row * 0.91;
      box(side * 0.69, 1.92, z, 0.86, 0.73, 0.12, '#28323a', -0.12);
      box(side * 0.69, 2.3, z - 0.05, 0.77, 0.13, 0.14, '#424849');
    }
    box(side * 1.08, 2.86, 0, 0.27, 0.26, 9.94, '#343939');
    for (let i = 1; i < 10; i++) box(side * 1.2, 2.21, (i - 5) * 1.06, 0.065, 1.17, 0.06, trim);
    for (const axle of [-BUS.halfWheelbase, BUS.halfWheelbase]) {
      const hub = new THREE.CylinderGeometry(0.11, 0.11, 0.045, 12).rotateZ(Math.PI / 2);
      add(hub.translate(side * 1.37, BUS_LOT.y + 0.5, axle), '#554938');
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const bolt = new THREE.CircleGeometry(0.022, 6).rotateY(side * Math.PI / 2);
        add(bolt.translate(side * 1.363, BUS_LOT.y + 0.5 + 0.156 * Math.sin(angle),
          axle + 0.156 * Math.cos(angle)), '#292729');
      }
    }
    box(side * 0.88, 3.046, front - 0.226, 0.129, 0.067, 0.08, trim);
    box(side * 0.88, 3.047, front - 0.179, 0.088, 0.036, 0.018, '#e9d9ac');
    const arm = new THREE.CubicBezierCurve3(
      new THREE.Vector3(side * 1.19, 2.92, front - 0.51),
      new THREE.Vector3(side * 1.49, 3.02, front - 0.42),
      new THREE.Vector3(side * 1.46, 2.96, front + 0.08),
      new THREE.Vector3(side * 1.43, 2.72, front + 0.08)
    );
    add(new THREE.TubeGeometry(arm, 9, 0.066, 8, false), yellow);
    add(new RoundedBoxGeometry(0.212, 0.47, 0.17, 1, 0.064)
      .translate(side * 1.43, 2.52, front + 0.075), '#171a1e');
    box(side * 1.43, 2.52, front - 0.012, 0.168, 0.39, 0.01, '#475962');
    box(side * 1.43, 2.54, front + 0.161, 0.105, 0.027, 0.008, '#acaeaa');
    box(side * 1.443, 2.925, front - 0.23, 0.043, 0.038, 0.105, '#9e401e');
  }
  return mergeGeometries(parts);
}

export function addBusParking(scene, obbs, piece) {
  scene.add(sand(), courtShadows());
  const { width, height, length, clearance } = BUS;
  const body = new RoundedBoxGeometry(width, height, length, 2, 0.23);
  // RoundedBoxGeometry face order is +X, -X, +Y, -Y, +Z, -Z.
  const tiles = [[0, 0, 1024], [0, 256, 1024], [512, 512, 256], [768, 512, 256], [0, 512, 256], [256, 512, 256]];
  const uv = body.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const [x, y, w] = tiles[Math.floor(i * 6 / uv.count)];
    uv.setXY(i, (x + 1 + uv.getX(i) * (w - 2)) / 1024, 1 - (y + 255 - uv.getY(i) * 254) / 768);
  }
  // Rake the screen and preserve smooth corner normals across UV seams.
  const position = body.attributes.position;
  const normals = body.attributes.normal;
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i);
    if (z < length / 2 - 0.3) continue;
    const rake = Math.max(0, position.getY(i) + 0.25) * 0.11;
    position.setZ(i, z - rake - 0.09 * (position.getX(i) / (width / 2)) ** 2);
    n.fromBufferAttribute(normals, i);
    n.x += 0.14 * position.getX(i) * n.z;
    n.y += 0.11 * n.z;
    n.normalize();
    normals.setXYZ(i, n.x, n.y, n.z);
  }
  const coaches = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({
    ...coachPaint(), alphaTest: 0.5, userData: { parkingReflection: 0.13 },
  }), busBays.length);
  const glass = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({
    color: '#283a39', roughness: 0.14, transparent: true, opacity: 0.82,
    depthWrite: false, userData: { parkingReflection: 0.14 },
  }), busBays.length);
  // Keep the detailed interiors in short sections so the whole fleet isn't
  // drawn when just the end of a row is visible from the gate.
  const fittings = coachFittings();
  const trim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.54 });
  const sections = new Map();
  for (const bay of busBays) {
    const key = Math.floor((bay.x - BUS_LOT.x0) / 42) * 2 + Number(bay.z > BUS_LOT.stepZ);
    if (!sections.has(key)) sections.set(key, []);
    sections.get(key).push(bay);
  }
  for (const bays of sections.values()) {
    const batch = new THREE.InstancedMesh(fittings, trim, bays.length);
    bays.forEach(({ x, z, facing }, i) => batch.setMatrixAt(i, new THREE.Matrix4().makeScale(facing, 1, facing).setPosition(x, 0, z)));
    batch.receiveShadow = true;
    scene.add(batch);
  }
  const wheels = busWheels();
  let wheel = 0;
  busBays.forEach(({ x, z, facing }, i) => {
    const transform = new THREE.Matrix4().makeScale(facing, 1, facing).setPosition(x, clearance + height / 2, z);
    coaches.setMatrixAt(i, transform);
    const fade = 0.84 + 0.14 * Math.sin(i * 2.65);
    coaches.setColorAt(i, new THREE.Color(fade, fade, fade * 0.95));
    glass.setMatrixAt(i, transform.scale(new THREE.Vector3(0.994, 0.995, 0.997)));
    piece(x, 0.42, z, 1.93, 0.32, length - 1, '#292b2a');
    for (const side of [-1, 1]) {
      const end = z + side * length / 2;
      if (side !== facing) piece(x, 0.53, end - side * 0.13, 2.24, 0.12, 0.24, yellow);
      piece(x, 0.69, end - side * 0.018, 0.47, 0.12, 0.065, '#bf9026');
      for (const dx of [-0.2, 0.2]) piece(x + dx, 0.69, end + side * 0.018, 0.018, 0.018, 0.01, '#413e33');
      piece(x, 3.2, z + side * 1.95, 1.25, 0.12, 1.65, '#b7c1c1');
      for (let j = -2; j <= 2; j++) piece(x, 3.265, z + side * 1.95 + j * 0.12, 0.96, 0.015, 0.06, '#596770');
      for (const axle of [-BUS.halfWheelbase, BUS.halfWheelbase]) {
        const matrix = new THREE.Matrix4().makeRotationZ(-side * Math.PI / 2);
        wheels.setMatrixAt(wheel++, matrix.setPosition(x + side * BUS.halfTrack, BUS_LOT.y + 0.5, z + axle));
      }
    }
  });
  coaches.castShadow = coaches.receiveShadow = true;
  wheels.castShadow = wheels.receiveShadow = true;
  scene.add(coaches, wheels, glass);
  obbs.push(...busBays);
}

// On high quality, capture the aisle once for view-dependent reflections.
// The other presets use the existing sky environment.
let parking = null;
export function captureParking(renderer, scene, campus) {
  const target = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
  const camera = new THREE.CubeCamera(0.3, 4200, target);
  camera.position.set(secCars[0].x, 2.1, BUS_LOT.stepZ);
  camera.update(renderer, scene);
  for (const { material } of campus.children) {
    const intensity = material?.userData?.parkingReflection;
    if (!intensity) continue;
    material.envMap = target.texture;
    material.envMapIntensity = intensity;
    material.needsUpdate = true;
  }
  parking?.dispose();
  parking = target;
}
