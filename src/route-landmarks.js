import * as THREE from 'three';
import { groundShade } from './materials.js';
import { rng } from './rng.js';

// Route landmarks for the approach to campus: an open forecourt that can carry
// a fuel canopy and pump islands.
// Nothing here names a real place, brand or distance. Callers pass the
// position, rotation, size and every line of text.
//
// Local frame of every builder: x runs along the frontage, z runs away from
// the road, y is up. The group sits at (x, 0, z) with rotation.y = rot, the
// same convention as CONTEXT buildings and contextObb in site.js.

export const FORECOURT_DEFAULTS = {
  x: 0,
  z: 0,
  rot: 0,
  width: 32,
  depth: 24,
  slabY: 0.06,
  surface: 'concrete',
  panel: 4.5,
  kerb: { height: 0.15, width: 0.3, stripes: true },
  drain: true,
  canopy: null,
  islands: null,
  kiosk: null,
  airStand: false,
  seed: 1,
  weathering: 0.6,
};

export const CANOPY_DEFAULTS = {
  width: 18,
  depth: 11,
  clearance: 5.2,
  fascia: 1.1,
  columns: [2, 2],
  columnSize: 0.45,
  centerZ: null,
  fasciaColor: '#e8e6df',
  trimColor: '#7b8086',
  soffitColor: '#d9d8d2',
  lights: true,
};

export const ISLAND_DEFAULTS = {
  count: 2,
  length: 5.6,
  width: 1.2,
  height: 0.2,
  spacing: 6.5,
  pumps: 2,
  bollards: true,
  pumpColor: '#d8d9d6',
  accentColor: '#5e6870',
};

export const KIOSK_DEFAULTS = {
  width: 5,
  depth: 3.6,
  height: 3.2,
  offsetX: null,
  offsetZ: null,
  wall: '#e7e1d3',
  roof: '#9a9488',
};

const toColor = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c));

function frame(x, z, rot) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return {
    point: (lx, lz) => ({ x: x + lx * c + lz * s, z: z - lx * s + lz * c }),
    obb: (lx, lz, w, d) => {
      const p = { x: x + lx * c + lz * s, z: z - lx * s + lz * c };
      return { x: p.x, z: p.z, hu: w / 2, hv: d / 2, ux: c, uz: -s };
    },
  };
}

// Collects unit boxes and cylinders as matrices with a colour each, then
// emits one InstancedMesh per primitive so a whole landmark costs a few draws.
class Batch {
  constructor() {
    this.boxes = [];
    this.rounds = [];
  }

  box(x, y, z, w, h, d, color, { ry = 0, rx = 0, rz = 0 } = {}) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    m.scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z);
    this.boxes.push([m, color]);
  }

  // Base-anchored box: y is the bottom face.
  block(x, y0, z, w, h, d, color, opt) {
    this.box(x, y0 + h / 2, z, w, h, d, color, opt);
  }

  cylinder(x, y0, z, r, h, color, { rz = 0, rx = 0 } = {}) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz));
    m.scale(new THREE.Vector3(r, h, r));
    const up = new THREE.Vector3(0, h / 2, 0).applyEuler(new THREE.Euler(rx, 0, rz));
    m.setPosition(x + up.x, y0 + up.y, z + up.z);
    this.rounds.push([m, color]);
  }

  emit(group, name, { roughness = 0.86, metalness = 0.04, shade = true } = {}) {
    const make = (geo, list, suffix) => {
      if (!list.length) return null;
      const mat = new THREE.MeshStandardMaterial({ roughness, metalness });
      if (shade) groundShade(mat, { reach: 1.4, floor: 0.72 });
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([m, c], i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, toColor(c));
      });
      im.instanceMatrix.needsUpdate = true;
      im.name = `${name}-${suffix}`;
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingBox();
      im.computeBoundingSphere();
      group.add(im);
      return im;
    };
    return {
      boxes: make(new THREE.BoxGeometry(), this.boxes, 'boxes'),
      rounds: make(new THREE.CylinderGeometry(1, 1, 1, 14), this.rounds, 'rounds'),
    };
  }
}

// Soft rounded-rectangle falloff, built as data so it also works in Node.
let contactTex = null;
function contactTexture() {
  if (contactTex) return contactTex;
  const S = 64;
  const d = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const u = Math.abs((i + 0.5) / S - 0.5) * 2;
      const v = Math.abs((j + 0.5) / S - 0.5) * 2;
      const e = Math.hypot(Math.max(u - 0.55, 0), Math.max(v - 0.55, 0)) / 0.45;
      const a = Math.pow(Math.max(0, 1 - e), 1.6);
      const k = (j * S + i) * 4;
      d[k] = d[k + 1] = d[k + 2] = 0;
      d[k + 3] = Math.round(a * 255);
    }
  }
  contactTex = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  contactTex.magFilter = THREE.LinearFilter;
  contactTex.minFilter = THREE.LinearFilter;
  contactTex.needsUpdate = true;
  return contactTex;
}

// Flat dark pads under each footprint. They ground objects when the shadow
// map is off or too coarse at a distance.
class Contacts {
  constructor() {
    this.list = [];
  }

  add(x, y, z, w, d, strength = 0.45, ry = 0) {
    this.list.push({ x, y, z, w, d, strength, ry });
  }

  emit(group, name) {
    if (!this.list.length) return null;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: contactTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      color: '#ffffff',
    });
    const im = new THREE.InstancedMesh(geo, mat, this.list.length);
    this.list.forEach((s, i) => {
      const m = new THREE.Matrix4().makeRotationY(s.ry);
      m.scale(new THREE.Vector3(s.w, 1, s.d)).setPosition(s.x, s.y, s.z);
      im.setMatrixAt(i, m);
      im.setColorAt(i, new THREE.Color(s.strength, s.strength, s.strength));
    });
    // Alpha comes from the map, strength scales opacity through the colour
    // channel, so the shader uses the instance colour as an alpha multiplier.
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n#ifdef USE_INSTANCING_COLOR\n diffuseColor.a *= vColor.r;\n diffuseColor.rgb = vec3(0.0);\n#endif',
      );
    };
    mat.customProgramCacheKey = () => 'route-contact';
    im.name = `${name}-contact`;
    im.renderOrder = 1;
    im.castShadow = im.receiveShadow = false;
    group.add(im);
    return im;
  }
}

// Slab colour map: tone variation, panel joints, tyre tracks along the lanes,
// and oil drips under the dispensers. Data texture, so Node can build it too.
function slabTexture({ width, depth, panel, surface, seed, weathering, drips, lanes }) {
  const r = rng(seed * 7919 + 3);
  const W = 256;
  const H = Math.max(64, Math.min(256, Math.round((W * depth) / width)));
  const data = new Uint8Array(W * H * 4);
  const base = surface === 'asphalt' ? [92, 92, 90] : [184, 178, 166];
  const tone = new Float32Array(W * H).fill(1);
  const blob = (cx, cz, rx, rz, amt) => {
    const i0 = Math.floor(((cx - rx) / width + 0.5) * W);
    const i1 = Math.ceil(((cx + rx) / width + 0.5) * W);
    const j0 = Math.floor((cz - rz) / depth * H);
    const j1 = Math.ceil((cz + rz) / depth * H);
    for (let j = Math.max(0, j0); j < Math.min(H, j1); j++) {
      for (let i = Math.max(0, i0); i < Math.min(W, i1); i++) {
        const x = (i / W - 0.5) * width;
        const z = (j / H) * depth;
        const e = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
        if (e < 1) tone[j * W + i] *= 1 - amt * (1 - e);
      }
    }
  };
  for (let n = 0; n < 40 * weathering; n++) {
    blob((r() - 0.5) * width, r() * depth, 0.6 + r() * 2.5, 0.6 + r() * 2.5, 0.05 + r() * 0.07);
  }
  for (const lane of lanes) {
    for (let z = 0; z < depth; z += 0.35) {
      for (const off of [-0.8, 0.8]) blob(lane + off + (r() - 0.5) * 0.15, z, 0.18, 0.3, 0.09 * weathering);
    }
  }
  for (const [dx, dz] of drips) {
    for (let k = 0; k < 4; k++) blob(dx + (r() - 0.5) * 1.4, dz + (r() - 0.5) * 1.6, 0.15 + r() * 0.35, 0.15 + r() * 0.3, 0.22 * weathering);
  }
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = (i / W) * width;
      const z = (j / H) * depth;
      let t = tone[j * W + i] * (0.95 + r() * 0.06);
      if (surface !== 'asphalt' && panel > 0) {
        const jx = Math.abs(((x + panel / 2) % panel) - panel / 2);
        const jz = Math.abs(((z + panel / 2) % panel) - panel / 2);
        const px = width / W;
        if (Math.min(jx, jz) < px * 0.7) t *= 0.62;
      }
      const k = (j * W + i) * 4;
      data[k] = Math.min(255, base[0] * t);
      data[k + 1] = Math.min(255, base[1] * t);
      data[k + 2] = Math.min(255, base[2] * t);
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function slabMesh({ width, depth, slabY, tex, surface }) {
  const geo = new THREE.BoxGeometry(width, slabY, depth);
  geo.translate(0, slabY / 2, depth / 2);
  // Only the top face carries the full map. The sides sample a thin strip,
  // which reads as the slab edge and costs nothing extra.
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    if (nor.getY(i) > 0.5) {
      uv.setXY(i, pos.getX(i) / width + 0.5, pos.getZ(i) / depth);
    }
  }
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: surface === 'asphalt' ? 0.93 : 0.88,
    metalness: 0,
  });
  const m = new THREE.Mesh(geo, mat);
  m.name = 'forecourt-slab';
  m.receiveShadow = true;
  m.castShadow = false;
  return m;
}

/**
 * Open forecourt with optional canopy, pump islands, kiosk and air stand.
 * Turn the canopy and the pumps on or off on their own to show a working
 * station, a former one with only the canopy, or a plain open lot.
 */
export function buildForecourt(options = {}) {
  const o = { ...FORECOURT_DEFAULTS, ...options };
  o.kerb = o.kerb === false ? null : { ...FORECOURT_DEFAULTS.kerb, ...(o.kerb || {}) };
  const canopy = o.canopy ? { ...CANOPY_DEFAULTS, ...(o.canopy === true ? {} : o.canopy) } : null;
  const islands = o.islands ? { ...ISLAND_DEFAULTS, ...(o.islands === true ? {} : o.islands) } : null;
  const kiosk = o.kiosk ? { ...KIOSK_DEFAULTS, ...(o.kiosk === true ? {} : o.kiosk) } : null;
  if (!(o.width > 0 && o.depth > 0)) throw new Error('buildForecourt: width and depth must be positive');

  const r = rng(o.seed);
  const F = frame(o.x, o.z, o.rot);
  const group = new THREE.Group();
  group.name = o.name || 'route-forecourt';
  group.position.set(o.x, 0, o.z);
  group.rotation.y = o.rot;

  const B = new Batch();
  const steel = new Batch();
  const C = new Contacts();
  const obbs = [];
  const circles = [];
  const y0 = o.slabY;
  const W = o.width;
  const D = o.depth;
  const canopyZ = canopy ? (canopy.centerZ ?? Math.min(D - canopy.depth / 2 - 1, D * 0.45)) : D * 0.45;

  // Islands sit under the canopy when there is one, otherwise mid-lot.
  const islandList = [];
  if (islands && islands.count > 0) {
    for (let i = 0; i < islands.count; i++) {
      const lx = (i - (islands.count - 1) / 2) * islands.spacing;
      islandList.push({ x: lx, z: canopyZ });
    }
  }

  const drips = [];
  const lanes = [];
  for (const isl of islandList) {
    if (islands.pumps > 0) {
      for (let k = 0; k < islands.pumps; k++) {
        const dz = (k - (islands.pumps - 1) / 2) * (islands.length * 0.55);
        drips.push([isl.x - 1.6, isl.z + dz], [isl.x + 1.6, isl.z + dz]);
      }
    }
    lanes.push(isl.x - islands.spacing / 2, isl.x + islands.spacing / 2);
  }
  if (!islandList.length) lanes.push(-W / 4, W / 4);

  const tex = slabTexture({ width: W, depth: D, panel: o.panel, surface: o.surface, seed: o.seed, weathering: o.weathering, drips, lanes });
  group.add(slabMesh({ width: W, depth: D, slabY: y0, tex, surface: o.surface }));

  // Kerb on the two sides and the back. The road side stays open as the
  // entry and exit, with a drain channel across it.
  if (o.kerb) {
    const k = o.kerb;
    const seg = 1.0;
    const run = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / seg));
      const ry = Math.atan2(-(bz - az), bx - ax);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const color = k.stripes ? (i % 2 ? '#1f2122' : '#e7e4da') : '#b9b2a3';
        B.block(ax + (bx - ax) * t, 0, az + (bz - az) * t, len / n - 0.012, y0 + k.height, k.width, color, { ry });
      }
    };
    run(-W / 2, 0.8, -W / 2, D);
    run(W / 2, 0.8, W / 2, D);
    run(-W / 2, D, W / 2, D);
  }
  if (o.drain) {
    B.block(0, y0 - 0.02, 0.35, W - 0.6, 0.025, 0.42, '#3a3c3b');
    const bars = Math.round((W - 0.6) / 0.09);
    for (let i = 0; i < bars; i += 1) {
      B.block(-W / 2 + 0.3 + (i + 0.5) * ((W - 0.6) / bars), y0, 0.35, 0.025, 0.012, 0.4, '#5c5e5c');
    }
  }

  // Pump islands: raised kerbed plinth, steel crash bollards at each end,
  // dispensers with a dark display, holstered nozzles and slack hoses.
  for (const isl of islandList) {
    const L = islands.length;
    const Wi = islands.width;
    const h = islands.height;
    B.block(isl.x, y0, isl.z, Wi, h, L, '#d3cdc0');
    B.block(isl.x, y0 + h, isl.z, Wi - 0.08, 0.015, L - 0.08, '#b6ae9e');
    for (const s of [-1, 1]) {
      B.block(isl.x + s * (Wi / 2 - 0.05), y0, isl.z, 0.1, h + 0.01, L, '#2b2d2e');
      B.block(isl.x, y0, isl.z + s * (L / 2 - 0.05), Wi, h + 0.01, 0.1, '#e2c23c');
    }
    C.add(isl.x, y0 + 0.004, isl.z, Wi + 1.0, L + 1.0, 0.35);
    obbs.push(F.obb(isl.x, isl.z, Wi, L));
    if (islands.bollards) {
      for (const s of [-1, 1]) {
        const bz = isl.z + s * (L / 2 + 0.35);
        steel.cylinder(isl.x, y0, bz, 0.085, 1.0, '#e0b52a');
        for (const band of [0.55, 0.8]) steel.cylinder(isl.x, y0 + band, bz, 0.088, 0.08, '#222324');
        C.add(isl.x, y0 + 0.004, bz, 0.6, 0.6, 0.4);
        const p = F.point(isl.x, bz);
        circles.push({ x: p.x, z: p.z, r: 0.12 });
      }
    }
    for (let k = 0; k < (islands.pumps || 0); k++) {
      const pz = isl.z + (k - (islands.pumps - 1) / 2) * (L * 0.55);
      const py = y0 + h;
      const bw = 0.62;
      const bd = 1.05;
      B.block(isl.x, py, pz, bw + 0.08, 0.12, bd + 0.08, '#4d5256');
      B.block(isl.x, py + 0.12, pz, bw, 1.25, bd, islands.pumpColor);
      B.block(isl.x, py + 1.37, pz, bw - 0.04, 0.6, bd - 0.06, islands.pumpColor);
      B.block(isl.x, py + 1.97, pz, bw + 0.04, 0.1, bd + 0.04, islands.accentColor);
      B.block(isl.x, py + 0.12, pz, bw + 0.015, 0.06, bd + 0.015, islands.accentColor);
      for (const s of [-1, 1]) {
        const fx = isl.x + s * (bw / 2 + 0.006);
        B.block(fx, py + 1.48, pz, 0.012, 0.36, 0.62, '#1b2226');
        B.block(fx, py + 1.5, pz - 0.05, 0.014, 0.08, 0.3, '#46525a');
        B.block(fx, py + 1.18, pz + 0.3, 0.014, 0.18, 0.22, '#2a3034');
        for (let n = 0; n < 2; n++) {
          const nz = pz - 0.28 + n * 0.22;
          B.block(isl.x + s * (bw / 2 + 0.06), py + 0.95, nz, 0.1, 0.16, 0.12, '#2a2c2d');
          B.box(isl.x + s * (bw / 2 + 0.11), py + 1.0, nz, 0.05, 0.2, 0.06, '#3c3f41', { rz: s * 0.5 });
          // Hose: slack loop down from the top and back to the nozzle.
          const hx = isl.x + s * (bw / 2 + 0.05);
          steel.cylinder(hx, py + 1.0, nz, 0.017, 0.95, '#151617', { rz: s * 0.12 });
        }
      }
      for (const s of [-1, 1]) B.block(isl.x, py + 0.3, pz + s * (bd / 2 + 0.004), bw - 0.1, 0.6, 0.008, '#c2c3c0');
      C.add(isl.x, py + 0.004, pz, bw + 0.25, bd + 0.25, 0.5);
    }
  }

  // Canopy: square steel columns with base plinths, a deep plain fascia
  // band, a pale soffit with recessed light panels and a roof deck.
  if (canopy) {
    const cw = canopy.width;
    const cd = canopy.depth;
    const top = y0 + canopy.clearance;
    const fh = canopy.fascia;
    const [nx, nz] = canopy.columns;
    const cs = canopy.columnSize;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const cx = nx > 1 ? -cw / 2 + 2 + (i * (cw - 4)) / (nx - 1) : 0;
        const cz = canopyZ + (nz > 1 ? -cd / 2 + 1.6 + (j * (cd - 3.2)) / (nz - 1) : 0);
        B.block(cx, y0, cz, cs + 0.3, 0.35, cs + 0.3, '#cfc9bc');
        steel.block(cx, y0 + 0.35, cz, cs, top - y0 - 0.35, cs, canopy.trimColor);
        C.add(cx, y0 + 0.004, cz, cs + 1.4, cs + 1.4, 0.5);
        obbs.push(F.obb(cx, cz, cs + 0.3, cs + 0.3));
      }
    }
    B.block(0, top, canopyZ, cw - 0.2, 0.04, cd - 0.2, canopy.soffitColor);
    B.block(0, top + 0.04, canopyZ, cw - 0.3, fh - 0.2, cd - 0.3, '#8d8f8e');
    B.block(0, top + fh - 0.16, canopyZ, cw - 0.1, 0.06, cd - 0.1, '#9a9b98');
    for (const s of [-1, 1]) {
      B.block(0, top, canopyZ + s * (cd / 2 - 0.06), cw, fh, 0.12, canopy.fasciaColor);
      B.block(s * (cw / 2 - 0.06), top, canopyZ, 0.12, fh, cd - 0.24, canopy.fasciaColor);
      B.block(0, top + fh - 0.08, canopyZ + s * (cd / 2 - 0.02), cw + 0.04, 0.08, 0.06, canopy.trimColor);
      B.block(s * (cw / 2 - 0.02), top + fh - 0.08, canopyZ, 0.06, 0.08, cd, canopy.trimColor);
      B.block(0, top - 0.02, canopyZ + s * (cd / 2 - 0.08), cw - 0.1, 0.05, 0.1, canopy.trimColor);
      // Rain streaks under the fascia drip edge.
      for (let n = 0; n < 10 * o.weathering; n++) {
        const sx = (r() - 0.5) * (cw - 1);
        const len = 0.2 + r() * 0.6;
        B.block(sx, top + fh - 0.1 - len, canopyZ + s * (cd / 2 + 0.002), 0.05 + r() * 0.12, len, 0.004, '#b9b7af');
      }
    }
    if (canopy.lights) {
      const rows = Math.max(1, Math.round(cd / 3.4));
      const cols = Math.max(1, Math.round(cw / 3.2));
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const lx = -cw / 2 + (i + 0.5) * (cw / cols);
          const lz = canopyZ - cd / 2 + (j + 0.5) * (cd / rows);
          B.block(lx, top - 0.025, lz, 0.6, 0.03, 0.6, '#f3f1ea');
        }
      }
    }
  }

  // Small cashier or service kiosk at the back of the lot.
  if (kiosk) {
    const kx = kiosk.offsetX ?? W / 2 - kiosk.width / 2 - 1.2;
    const kz = kiosk.offsetZ ?? D - kiosk.depth / 2 - 1.2;
    const { width: kw, depth: kd, height: kh } = kiosk;
    B.block(kx, y0, kz, kw + 0.2, 0.25, kd + 0.2, '#bdb6a7');
    B.block(kx, y0 + 0.25, kz, kw, kh - 0.25, kd, kiosk.wall);
    B.block(kx, y0 + kh, kz, kw + 0.7, 0.18, kd + 0.7, kiosk.roof);
    B.block(kx, y0 + 0.25, kz, kw + 0.01, 0.35, kd + 0.01, '#a69f90');
    B.block(kx - kw * 0.15, y0 + 1.0, kz - kd / 2 - 0.01, kw * 0.45, 1.2, 0.03, '#2b3438');
    B.block(kx + kw * 0.3, y0 + 0.25, kz - kd / 2 - 0.01, 0.9, 2.1, 0.03, '#5a5146');
    B.block(kx, y0 + kh - 0.2, kz - kd / 2 - 0.4, kw * 0.9, 0.06, 0.8, '#8d877c');
    for (let n = 0; n < 6 * o.weathering; n++) {
      const sx = kx + (r() - 0.5) * (kw - 0.4);
      B.block(sx, y0 + kh - 1.0, kz - kd / 2 - 0.006, 0.08 + r() * 0.2, 0.8 + r() * 0.4, 0.004, '#c8c0ae');
    }
    C.add(kx, y0 + 0.004, kz, kw + 1.6, kd + 1.6, 0.45);
    obbs.push(F.obb(kx, kz, kw + 0.2, kd + 0.2));
  }

  if (o.airStand) {
    const ax = -W / 2 + 1.6;
    const az = D - 2;
    B.block(ax, y0, az, 0.7, 0.15, 0.7, '#cfc9bc');
    steel.block(ax, y0 + 0.15, az, 0.14, 1.1, 0.14, '#4a5056');
    B.block(ax, y0 + 1.25, az, 0.36, 0.42, 0.2, '#e4e2dc');
    B.block(ax, y0 + 1.35, az - 0.105, 0.2, 0.12, 0.01, '#1e2428');
    steel.cylinder(ax + 0.2, y0 + 0.3, az, 0.12, 0.05, '#1a1b1c', { rz: Math.PI / 2 });
    C.add(ax, y0 + 0.004, az, 1.2, 1.2, 0.4);
    const p = F.point(ax, az);
    circles.push({ x: p.x, z: p.z, r: 0.4 });
  }

  const meshes = { ...B.emit(group, 'forecourt') };
  const steelMeshes = steel.emit(group, 'forecourt-steel', { roughness: 0.62, metalness: 0.35 });
  meshes.steelBoxes = steelMeshes.boxes;
  meshes.steelRounds = steelMeshes.rounds;
  meshes.contact = C.emit(group, 'forecourt');

  const clearanceObb = F.obb(0, D / 2, W, D);
  return {
    group,
    meshes,
    colliders: { obbs, circles },
    clearance: { obbs: [clearanceObb], pad: 1.5 },
    local: { width: W, depth: D, canopyZ, islands: islandList },
    extents: localExtents(group),
    drawCalls: group.children.length,
    dispose: () => disposeGroup(group),
  };
}

// Local-space bounds, ignoring the group transform. Instanced meshes report
// their true instance bounds through computeBoundingBox.
function localExtents(group) {
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  for (const obj of group.children) {
    if (!obj.isMesh) continue;
    obj.updateMatrix();
    let b;
    if (obj.isInstancedMesh) {
      if (!obj.boundingBox) obj.computeBoundingBox();
      b = obj.boundingBox.clone();
    } else {
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      b = obj.geometry.boundingBox.clone();
    }
    tmp.copy(b).applyMatrix4(obj.matrix);
    box.union(tmp);
  }
  return { min: box.min.toArray(), max: box.max.toArray() };
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.geometry.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m.map && m.map !== contactTex) m.map.dispose();
      m.dispose();
    }
  });
}
