import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './rng.js';
import { makeCanvas } from './textures.js';

// Twig sprays, drawn at true leaf size. One card is a twig of forty leaves, so
// a leaf on a near tree measures about nine centimetres.
// Distant plants use larger cards. Rows 3 and 4 of the sheet hold the same
// species as whole boughs, so their leaves stay small.
const GRID = [4, 4], CELL = 512, BOUGH = 8;
export const SPRAY = { mango: 0, neem: 1, pongam: 2, shrub: 3, ixora: 4, bougainvillea: 5, allamanda: 6, ashoka: 7 };
const KINDS = [
  { leaf: 0.1, wide: 0.36, hue: 84, sat: 36, lit: 24, pairs: 105 },
  { leaf: 0.078, wide: 0.32, hue: 78, sat: 40, lit: 27, pairs: 170 },
  { leaf: 0.08, wide: 0.56, hue: 82, sat: 38, lit: 25, pairs: 125 },
  { leaf: 0.098, wide: 0.48, hue: 88, sat: 38, lit: 24, pairs: 95 },
  { leaf: 0.13, wide: 0.46, hue: 98, sat: 38, lit: 23, pairs: 48, flower: ['#d2321e', '#e8512c', '#f0733a'], petal: 0.021, heads: 3 },
  { leaf: 0.09, wide: 0.56, hue: 98, sat: 38, lit: 29, pairs: 40, flower: ['#c4266f', '#dc4a93', '#e973ab'], petal: 0.04, heads: 8 },
  { leaf: 0.115, wide: 0.38, hue: 96, sat: 44, lit: 31, pairs: 48, flower: ['#edb51d', '#f6cc38', '#ffdd62'], petal: 0.044, heads: 3 },
  { leaf: 0.2, wide: 0.24, hue: 94, sat: 42, lit: 23, pairs: 40, hang: true },
];

function drawLeaf(ctx, x, y, angle, length, width, colour, r) {
  const light = colour.lit * (0.62 + r() * 0.7), hue = colour.hue + (r() - 0.6) * 16;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, 0.55 + r() * 0.45);
  const half = (s, l) => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(length * 0.22, s * width * 0.72, length * 0.62, s * width * 0.6, length, 0);
    ctx.closePath();
    ctx.fillStyle = `hsl(${hue} ${colour.sat}% ${l}%)`;
    ctx.fill();
  };
  half(1, light * 0.84);
  half(-1, light * 1.16);
  ctx.strokeStyle = `hsl(${hue - 8} ${colour.sat * 0.8}% ${light * 1.6}%)`;
  ctx.lineWidth = Math.max(1, width * 0.07);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length * 0.94, 0);
  ctx.stroke();
  ctx.restore();
}

function drawSpray(ctx, kind, r) {
  const tips = [];
  const twig = (x, y, angle, length, depth) => {
    const steps = 7, n = Math.round(kind.pairs * length / 1.7);
    let px = x, py = y, a = angle;
    const path = [[x, y, a]];
    for (let i = 0; i < steps; i++) {
      a += (r() - 0.5) * 0.5;
      px += Math.cos(a) * length / steps;
      py += Math.sin(a) * length / steps;
      path.push([px, py, a]);
      if (depth < 1 && i > 0 && i < steps - 1) twig(px, py, a + (i % 2 ? 1 : -1) * (0.6 + r() * 0.5), length * (0.62 - i * 0.05), depth + 1);
    }
    ctx.strokeStyle = '#4d4029';
    ctx.lineWidth = (depth ? 2.4 : 4.5);
    ctx.beginPath();
    path.forEach(([u, v]) => ctx.lineTo(u * CELL, v * CELL));
    ctx.stroke();
    for (let k = 0; k < n; k++) {
      const t = (k + 0.4) / n * steps, i = Math.min(steps - 1, Math.floor(t)), f = t - i;
      const u = path[i][0] + (path[i + 1][0] - path[i][0]) * f, v = path[i][1] + (path[i + 1][1] - path[i][1]) * f;
      let turn = path[i][2] + (k % 2 ? 1 : -1) * (0.25 + r() * 1.25);
      if (kind.hang) turn = turn * 0.35 + Math.PI / 2 * 0.65;
      const length2 = kind.leaf * (0.72 + r() * 0.5);
      drawLeaf(ctx, (u + (r() - 0.5) * 0.035) * CELL, (v + (r() - 0.5) * 0.035) * CELL, turn, length2 * CELL, length2 * kind.wide * CELL, kind, r);
    }
    tips.push([px, py]);
  };
  twig(0.5, 0.94, -Math.PI / 2, 0.74, 0);
  if (!kind.flower) return;
  for (let h = 0; h < kind.heads; h++) {
    const [x, y] = tips[h % tips.length];
    for (let k = 0; k < 30; k++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 0.075, w = kind.petal * (0.7 + r() * 0.5) * CELL;
      ctx.fillStyle = kind.flower[Math.floor(r() * 3)];
      ctx.save();
      ctx.translate((x + Math.cos(a) * d) * CELL, (y + Math.sin(a) * d) * CELL);
      ctx.rotate(r() * 6.283);
      for (let p = 0; p < 4; p++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.ellipse(w * 0.32, 0, w * 0.36, w * 0.22, 0, 0, 7); ctx.fill(); }
      ctx.restore();
    }
  }
}

// A bough is a fan of ragged side twigs, each a small copy of the near spray.
function drawBough(ctx, sheet, i, r) {
  const [cols] = GRID, x0 = (i % cols) * CELL, y0 = Math.floor(i / cols) * CELL;
  ctx.save();
  ctx.translate(x0, y0 + CELL * GRID[1] / 2);
  ctx.beginPath();
  ctx.rect(0, 0, CELL, CELL);
  ctx.clip();
  const n = 11;
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), side = k % 2 ? 1 : -1, scale = 0.34 * (0.7 + r() * 0.6);
    ctx.save();
    ctx.translate((0.5 + side * r() * 0.05) * CELL, (0.93 - t * 0.55) * CELL);
    ctx.rotate(side * (1.35 - t * 1.1 + (r() - 0.5) * 0.4));
    ctx.scale(scale * (r() < 0.5 ? -0.8 : 0.8), scale * 1.3);
    ctx.drawImage(sheet, x0, y0, CELL, CELL, -CELL / 2, -CELL * 0.94, CELL, CELL);
    ctx.restore();
  }
  ctx.restore();
}

export function sprayTexture(aniso = 4) {
  const [cols, rows] = GRID, c = makeCanvas(CELL * cols, CELL * rows), ctx = c.getContext('2d', { willReadFrequently: true }), r = rng(811);
  KINDS.forEach((kind, i) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL, CELL);
    ctx.clip();
    ctx.translate((i % cols) * CELL, Math.floor(i / cols) * CELL);
    drawSpray(ctx, kind, r);
    ctx.restore();
  });
  KINDS.forEach((kind, i) => drawBough(ctx, c, i, r));
  // Clear pixels take a leaf green, so no pale line appears on leaf edges.
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 40) { data[i] = 58; data[i + 1] = 78; data[i + 2] = 36; }
  const t = new THREE.DataTexture(new Uint8Array(data.buffer), c.width, c.height);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// Normals describe the crown, not the card, so both faces take the same light.
// Smaller mip levels average leaves with gaps, so far crowns would go bald.
// Lifting alpha with distance keeps them full.
export function keepCover(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')).replace('#include <alphatest_fragment>', `
    vec2 sprayTexel = vMapUv * vec2(${GRID[0] * CELL}., ${GRID[1] * CELL}.);
    float sprayLod = .5 * log2(max(dot(dFdx(sprayTexel), dFdx(sprayTexel)), dot(dFdy(sprayTexel), dFdy(sprayTexel))));
    diffuseColor.a *= 1. + max(0., sprayLod) * .13;
    #include <alphatest_fragment>`);
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

function unit(r) {
  const y = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - y * y);
  return V(Math.cos(a) * s, y, Math.sin(a) * s);
}

// A folded leaf card for each entry in `cards`. Normals follow the clump and
// crown, so the mass shades softly while each spray still catches light.
function sprayCards(cards, crown, { fold = true, shadeLow = 0.34 }) {
  const per = fold ? 6 : 4, position = new Float32Array(cards.length * per * 3), normal = new Float32Array(position.length), color = new Float32Array(position.length), uv = new Float32Array(cards.length * per * 2), index = [];
  const x = V(), y = V(), n = V(), p = V(), v = V(), q = V();
  cards.forEach((c, i) => {
    y.copy(c.up);
    x.crossVectors(y, c.out);
    if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
    x.normalize();
    n.crossVectors(x, y).normalize();
    if (n.dot(q.copy(c.p).sub(c.clump)) < 0) n.negate();
    const cu = c.cell % GRID[0], cv = Math.floor(c.cell / GRID[0]), across = fold ? [-0.5, 0, 0.5] : [-0.5, 0.5];
    for (let row = 0; row < 2; row++) across.forEach((s, k) => {
      const j = i * per + row * across.length + k;
      p.copy(c.p).addScaledVector(x, s * c.size).addScaledVector(y, (row - 0.06) * c.size).addScaledVector(n, s === 0 ? c.size * 0.16 : 0);
      if (row) p.addScaledVector(n, -c.size * 0.12);
      p.toArray(position, j * 3);
      v.copy(p).sub(crown.center).divide(crown.radii);
      const depth = Math.min(1.15, v.length());
      v.normalize().multiplyScalar(0.55).addScaledVector(q.copy(p).sub(c.clump).normalize(), 0.45).addScaledVector(n, 0.1).addScaledVector(UP, 0.3).normalize();
      v.toArray(normal, j * 3);
      const h = THREE.MathUtils.clamp((p.y - crown.center.y) / crown.radii.y * 0.5 + 0.5, 0, 1);
      const shade = (shadeLow + (1 - shadeLow) * THREE.MathUtils.smoothstep(depth, 0.3, 1)) * (0.66 + 0.42 * h) * c.light;
      color.set([shade * c.warm, shade, shade * (1.9 - c.warm) * 0.95], j * 3);
      uv.set([(cu + 0.01 + (s + 0.5) * 0.98) / GRID[0], (cv + 0.99 - row * 0.98) / GRID[1]], j * 2);
    });
    const a = i * per;
    if (fold) index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    else index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

// A tapering branch along a smooth path. `radius` maps 0..1 to metres.
function branch(points, radius, sides, steps, lobes = 0) {
  const path = new THREE.CatmullRomCurve3(points, false, 'centripetal'), g = new THREE.TubeGeometry(path, steps, 1, sides, false);
  const p = g.attributes.position, uv = g.attributes.uv, length = path.getLength(), c = V();
  const wrap = Math.max(1, Math.round(radius(0.3) * 6.283 / 0.5));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, rad = radius(t);
    path.getPointAt(t, c);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j, a = j / sides * 6.283;
      const w = rad * (1 + lobes * (0.05 * Math.sin(a * 3 + 1.3) + 0.16 * Math.exp(-t * length / 0.45) * Math.sin(a * 5)));
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * w, c.y + (p.getY(k) - c.y) * w, c.z + (p.getZ(k) - c.z) * w);
      uv.setXY(k, j / sides * wrap, t * length / 1.5);
    }
  }
  if (lobes) g.computeVertexNormals();
  return g;
}

export const TREES = [
  { kind: SPRAY.mango, radii: [5, 3, 5], fork: 2.9, clumps: 46, spread: 1.45, girth: 0.25, warm: 0.94 },
  { kind: SPRAY.neem, radii: [4.6, 3.1, 4.6], fork: 3.1, clumps: 42, spread: 1.4, girth: 0.21, warm: 1 },
  { kind: SPRAY.pongam, radii: [6, 2.7, 6], fork: 3, clumps: 54, spread: 1.5, girth: 0.27, warm: 0.98 },
  { kind: SPRAY.mango, radii: [4.7, 2.9, 4.4], fork: 2.7, clumps: 40, spread: 1.4, girth: 0.22, warm: 1.02 },
  { kind: SPRAY.pongam, radii: [5.2, 3.2, 5.4], fork: 3.3, clumps: 48, spread: 1.5, girth: 0.25, warm: 0.96 },
];
// The trees along the bench walk: slim leaning trunks that fork about 2 m up into
// long bent limbs under a thin, high crown (2025 walk, 111433 at 11 s). Sizes are
// estimates and stand on a scale of about 1.5.
export const OPEN_TREES = [
  { kind: SPRAY.neem, radii: [5, 1.7, 5], fork: 1.65, lift: 1.3, lean: 1.3, limbs: 2, clumps: 34, spread: 1.4, cards: 0.6, girth: 0.13, limb: 0.58, warm: 1.08 },
  { kind: SPRAY.pongam, radii: [4.6, 1.9, 5.2], fork: 1.45, lift: 1.4, lean: 1.6, limbs: 3, clumps: 32, spread: 1.4, cards: 0.6, girth: 0.13, limb: 0.58, warm: 1.06 },
];
// Card count, card size and branch detail from near to far.
export const TREE_DETAIL = [
  { cards: 34, size: 0.92, sides: [16, 9, 6], steps: [14, 9, 5], twigs: true, fold: true },
  { cards: 24, size: 1.3, sides: [9, 5, 3], steps: [7, 5, 2], twigs: true, fold: false },
  { cards: 9, size: 2, sides: [6, 3, 3], steps: [4, 2, 1], twigs: false, fold: false },
  { cards: 3, size: 2.8, sides: [5, 3, 3], steps: [2, 1, 1], twigs: false, fold: false },
];

export function treePlan(r, spec) {
  const { lift = 0, lean: tilt = 0.5 } = spec;
  const radii = V(...spec.radii), center = V(0, spec.fork + radii.y * 0.72 + lift, 0), clumps = [];
  for (let i = 0; clumps.length < spec.clumps && i < 4000; i++) {
    const d = unit(r);
    if (d.y < -0.42) continue;
    const p = d.clone().multiplyScalar(0.52 + 0.4 * Math.cbrt(r())).multiply(radii).add(center);
    // Uneven lobes keep the outline natural.
    p.addScaledVector(d, 0.55 * Math.sin(d.x * 4.1 + d.z * 3.3 + spec.girth * 90));
    if (clumps.every((c) => c.p.distanceTo(p) > spec.spread * (i < 1500 ? 1 : 0.7))) clumps.push({ p, size: spec.spread * (0.78 + r() * 0.4), seed: Math.floor(r() * 1e6) });
  }
  const limbs = (spec.limbs ?? 4) + Math.floor(r() * 2), turn = r() * 6.283;
  const lean = V((r() - 0.5) * tilt, 0, (r() - 0.5) * tilt), fork = V(lean.x, spec.fork, lean.z);
  const main = Array.from({ length: limbs }, (_, k) => {
    const a = turn + k / limbs * 6.283 + (r() - 0.5) * 0.5, reach = 0.5 + r() * 0.16;
    const end = V(Math.cos(a) * radii.x * reach, center.y - spec.fork + radii.y * (0.05 + r() * 0.5), Math.sin(a) * radii.z * reach).add(V(0, fork.y, 0));
    const mid = fork.clone().lerp(end, 0.45).add(V((r() - 0.5) * 0.5, 0.35 + r() * 0.3, (r() - 0.5) * 0.5));
    return [fork.clone().add(V(0, -0.35, 0)), fork.clone().lerp(mid, 0.4).add(V(0, 0.08, 0)), mid, end];
  });
  main.push([fork.clone().add(V(0, -0.3, 0)), fork.clone().add(V(0.12, 0.9, -0.1)), center.clone().add(V((r() - 0.5), radii.y * 0.35, (r() - 0.5)))]);
  const twigs = clumps.map((c) => {
    let best = null;
    for (const limb of main) for (let k = 1; k < limb.length; k++) for (const t of [0.35, 0.7, 1]) {
      const at = limb[k - 1].clone().lerp(limb[k], t), d = at.distanceTo(c.p) + (at.y > c.p.y ? 0.8 : 0);
      if (!best || d < best.d) best = { at, d };
    }
    return [best.at, best.at.clone().lerp(c.p, 0.5).add(V((r() - 0.5) * 0.4, 0.22, (r() - 0.5) * 0.4)), c.p];
  });
  return { spec, clumps, main, twigs, trunk: [V(0, -0.2, 0), V(lean.x * 0.15, spec.fork * 0.35, lean.z * 0.5), V(lean.x * 0.75, spec.fork * 0.72, lean.z * 0.7), fork], crown: { center, radii: radii.clone().multiplyScalar(1.08) } };
}

export function treeGeometry(plan, level = 0) {
  const D = TREE_DETAIL[level], { spec } = plan, { girth, limb: thick = 0.62, cards: share = 1 } = spec, wood = [];
  wood.push(branch(plan.trunk, (t) => girth * (1 - 0.3 * t + 0.75 * Math.exp(-t * spec.fork / 0.32)), D.sides[0], D.steps[0], 1));
  for (const limb of plan.main) wood.push(branch(limb, (t) => girth * (thick * (1 - t) ** 0.8 + 0.12), D.sides[1], D.steps[1]));
  if (D.twigs) for (const twig of plan.twigs) wood.push(branch(twig, (t) => girth * (0.2 * (1 - t) + 0.05), D.sides[2], D.steps[2]));
  const cards = [];
  for (const clump of plan.clumps) {
    const r = rng(clump.seed);
    for (let k = 0; k < D.cards * share; k++) {
      const d = unit(r), p = d.clone().multiplyScalar(clump.size * (0.25 + 0.75 * Math.sqrt(r()))).multiply(V(1, 0.66, 1)).add(clump.p);
      // Sprays point outwards and droop a little under their own weight.
      const up = d.clone().multiplyScalar(0.7).add(p.clone().sub(plan.crown.center).normalize().multiplyScalar(0.55)).addScaledVector(unit(r), 0.5);
      up.y = up.y * 0.7 - 0.12;
      cards.push({ p, up: up.normalize(), out: unit(r).addScaledVector(UP, 1.1).normalize(), clump: clump.p, size: D.size * (0.72 + r() * 0.5), cell: spec.kind + (level ? BOUGH : 0), light: 0.94 + r() * 0.16, warm: spec.warm + (r() - 0.5) * 0.08 });
    }
  }
  return { trunk: mergeGeometries(wood), canopy: sprayCards(cards, plan.crown, { fold: D.fold }) };
}

// A loose garden bush: several stems, each ending in a mound of sprays.
// `fine` packs smaller sprays closer together. `lift` raises a clipped ball onto bare stems.
export function bushGeometry(r, { radii, height, kind, warm = 1, clipped = false, fine = 1, lift = 0 }, level = 0) {
  const D = [{ cards: 26, size: 0.36, fold: true }, { cards: 11, size: 0.56, fold: false }, { cards: 4, size: 0.86, fold: false }][level];
  const crown = { center: V(0, height * 0.42, 0), radii: V(radii, height * 0.62, radii) }, cards = [], stems = [];
  if (clipped) {
    // Shears leave short sprays that lie close to the surface.
    const shell = V(radii, height * 0.52, radii), middle = V(0, height * 0.48, 0), n = Math.round([230, 74, 26][level] * fine ** 1.6);
    for (let k = 0; k < n; k++) {
      const d = unit(r), p = d.clone().multiply(shell).multiplyScalar(0.84 + 0.1 * r()).add(middle);
      if (p.y < 0.04) continue;
      const up = unit(r).addScaledVector(d, 0.25).addScaledVector(UP, 0.4).normalize();
      cards.push({ p, up, out: d, clump: middle, size: D.size / fine * (0.62 + r() * 0.3), cell: kind + (level ? BOUGH : 0), light: 0.92 + r() * 0.26, warm: warm + (r() - 0.5) * 0.1 });
    }
    const canopy = sprayCards(cards, { center: middle, radii: shell }, { fold: D.fold, shadeLow: 0.3 }).translate(0, lift, 0);
    const stem = (a) => branch([V(Math.cos(a) * .08, -.05, Math.sin(a) * .08), V(Math.cos(a) * .16, lift * .6, Math.sin(a) * .16), V(Math.cos(a) * radii * .5, lift + height * .3, Math.sin(a) * radii * .5)], (t) => .045 * (1.3 - t), 6, 5);
    return { canopy, wood: lift ? mergeGeometries([.4, 1.9, 3.3, 5.1].map(stem)) : null };
  }
  const mounds = 9, turn = r() * 6.283;
  for (let m = 0; m < mounds; m++) {
    const a = turn + m * 2.39996, d = m === 0 ? 0 : 0.42 + 0.26 * r();
    const c = V(Math.cos(a) * radii * d, height * (m === 0 ? 0.72 : 0.3 + 0.38 * r()), Math.sin(a) * radii * d), s = radii * (0.36 + r() * 0.16);
    if (level === 0) stems.push([V(Math.cos(a) * 0.05, -0.05, Math.sin(a) * 0.05), V(c.x * 0.35, c.y * 0.5, c.z * 0.35), c]);
    const seed = rng(Math.floor(r() * 1e6));
    for (let k = 0; k < D.cards; k++) {
      const dir = unit(seed);
      dir.y = Math.abs(dir.y) * 0.9 - 0.25;
      const p = dir.clone().multiplyScalar(s * (0.45 + 0.5 * seed())).add(c);
      p.y = Math.max(0.05, p.y);
      const up = dir.clone().addScaledVector(unit(seed), 0.55).addScaledVector(UP, 0.35).normalize();
      cards.push({ p, up, out: unit(seed).addScaledVector(UP, 0.8).normalize(), clump: c, size: D.size * (0.75 + seed() * 0.5), cell: kind + (level ? BOUGH : 0), light: 0.9 + seed() * 0.3, warm: warm + (seed() - 0.5) * 0.12 });
    }
  }
  return { canopy: sprayCards(cards, crown, { fold: D.fold, shadeLow: 0.26 }), wood: stems.length ? mergeGeometries(stems.map((s) => branch(s, (t) => 0.014 * (1.2 - t), 5, 4))) : null };
}

// Money plant climbing a palm trunk: big glossy heart-shaped leaves that hang outwards.
export function vineGeometry(r, { from = .5, to = 7, girth = .24, leaves = 900 } = {}) {
  const position = [], normal = [], color = [];
  const outline = [[0, 0], [-.3, -.14], [-.5, .12], [-.42, .5], [0, 1], [.42, .5], [.5, .12], [.3, -.14]];
  for (let i = 0; i < leaves; i++) {
    const h = r() ** .8, a = r() * 6.283, y = from + (to - from) * h, size = (.1 + r() * .17) * (.7 + h * .55);
    const clump = .5 + .5 * Math.sin(a * 2 + y * 2.3) * Math.sin(y * 3.1 + a), deep = r() ** 1.4;
    const thick = .03 + (.1 + .34 * clump) * Math.min(1, h * 2.2) * deep, rad = girth + thick;
    const out = V(Math.cos(a), 0, Math.sin(a)), side = V(-out.z, 0, out.x).applyAxisAngle(out, (r() - .5) * 1.1);
    const down = V(0, -1, 0).addScaledVector(out, .25 + r() * .7).addScaledVector(side, (r() - .5) * .8).normalize();
    const face = V().crossVectors(side, down).normalize();
    if (face.dot(out) < 0) face.negate();
    const at = ([x, t]) => out.clone().multiplyScalar(rad).setY(y).addScaledVector(side, x * size).addScaledVector(down, t * size).addScaledVector(face, Math.abs(x) * size * .22 - t * t * size * .18);
    const light = (.3 + r() * .55) * (.35 + deep * .75), pale = r() < .22 ? 1 : 0;
    const tone = [(.17 + pale * .22) * light, (.27 + pale * .16) * light, (.06 + pale * .05) * light], n = face.clone().addScaledVector(UP, .35).normalize();
    for (let k = 1; k < outline.length; k++) for (const q of [outline[0], outline[k], outline[k % (outline.length - 1) + 1]]) {
      position.push(...at(q).toArray());
      normal.push(n.x, n.y, n.z);
      color.push(...(q === outline[0] ? tone.map((c) => c * 1.9) : k % 2 ? tone : tone.map((c) => c * .72)));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}

// A clump of spider lilies: long arching straps and a few white flowers on bare stalks.
export function lilyGeometry(r) {
  const position = [], normal = [], color = [];
  const strap = (a, length, width, lift, droop, base, tip) => {
    const out = V(Math.cos(a), 0, Math.sin(a)), side = V(-out.z, 0, out.x), p = V(out.x * 0.05, 0, out.z * 0.05), steps = 5, rows = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, pitch = lift - droop * t * t, w = width * Math.sqrt(1 - t * 0.98) / 2;
      rows.push([p.clone().addScaledVector(side, -w), p.clone().addScaledVector(side, w), out.clone().multiplyScalar(-Math.sin(pitch)).addScaledVector(UP, Math.cos(pitch) + 0.6).normalize(), t]);
      p.addScaledVector(out, Math.cos(pitch) * length / steps).addScaledVector(UP, Math.sin(pitch) * length / steps);
    }
    for (let i = 0; i < steps; i++) {
      const [a0, b0, n0, t0] = rows[i], [a1, b1, n1, t1] = rows[i + 1];
      for (const [q, n, t] of [[a0, n0, t0], [a1, n1, t1], [b0, n0, t0], [b0, n0, t0], [a1, n1, t1], [b1, n1, t1]]) {
        position.push(q.x, q.y, q.z);
        normal.push(n.x, n.y, n.z);
        color.push(...base.map((c, k) => c + (tip[k] - c) * t));
      }
    }
  };
  for (let i = 0; i < 64; i++) {
    const k = 0.75 + r() * 0.5;
    strap(i * 2.39996, 0.5 + r() * 0.35, 0.045, 0.75 + r() * 0.7, 1.1 + r() * 0.8, [0.05 * k, 0.11 * k, 0.025 * k], [0.16 * k, 0.3 * k, 0.07 * k]);
  }
  for (let i = 0; i < 3; i++) {
    const a = r() * 6.283, stalk = V(Math.cos(a) * 0.12, 0.62 + r() * 0.1, Math.sin(a) * 0.12);
    strap(a, stalk.y + 0.02, 0.014, 1.4, 0, [0.09, 0.2, 0.05], [0.2, 0.34, 0.12]);
    const from = position.length;
    for (let k = 0; k < 9; k++) strap(k * 0.698, 0.12, 0.016, 0.7, 1.6, [0.85, 0.86, 0.78], [0.9, 0.9, 0.86]);
    for (let k = from; k < position.length; k += 3) { position[k] += stalk.x; position[k + 1] += stalk.y; position[k + 2] += stalk.z; }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data] of Object.entries({ position, normal, color })) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  return g;
}

// Mast trees along the paths: a narrow spire of long hanging leaves.
export function spireGeometry(r, level = 0) {
  const D = [{ cards: 330, size: 0.78, fold: true }, { cards: 120, size: 1.25, fold: false }, { cards: 46, size: 2, fold: false }][level];
  const crown = { center: V(0, 4.9, 0), radii: V(1.15, 4.3, 1.15) }, cards = [];
  for (let k = 0; k < D.cards; k++) {
    const t = (k + r()) / D.cards, y = 1.1 + t * 7.5, w = 1.05 * Math.sin(Math.min(1, (1 - t) * 1.25 + 0.05) * Math.PI / 2) * Math.min(1, 0.45 + t * 4), a = k * 2.39996 + r();
    const p = V(Math.cos(a) * w * (0.45 + 0.5 * r()), y, Math.sin(a) * w * (0.45 + 0.5 * r()));
    const out = V(Math.cos(a), 0.15, Math.sin(a));
    // The spray cell already hangs, so cards stay upright and face outwards.
    cards.push({ p, up: V(-Math.cos(a) * 0.35, 0.9, -Math.sin(a) * 0.35).addScaledVector(unit(r), 0.22).normalize(), out: out.addScaledVector(unit(r), 0.5).normalize(), clump: V(0, y - 0.3, 0), size: D.size * (0.75 + r() * 0.5), cell: SPRAY.ashoka + (level > 1 ? BOUGH : 0), light: 0.88 + r() * 0.28, warm: 0.96 + (r() - 0.5) * 0.1 });
  }
  return { trunk: branch([V(0, -0.1, 0), V(0.03, 3, 0.02), V(0, 7.6, 0)], (t) => 0.15 * (1 - t * 0.8) + 0.08 * Math.exp(-t * 14), level ? 6 : 10, level ? 3 : 8), canopy: sprayCards(cards, crown, { fold: D.fold }) };
}
