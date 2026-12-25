import * as THREE from 'three';
import { NIGHT, nightGlow, finishes, bounce } from './materials.js';
import { NearbyDetail } from './nearby.js';
import { parkVehicle } from './vehicles.js';
import { createTurnstile } from './turnstile.js';
import { createLeafBurst, foliageDisturb, leafGlow } from './vegetation.js';
import { windTime } from './wind.js';
import { buildLawn } from './lawn.js';
import { rippleWater } from './campus-features.js';
import { liftShade } from './drum.js';

// Opens a campus that campus-save.js wrote. Everything the opening view shows sits in the
// "near" files. The "far" files hold the shapes and surfaces of the rest.

// Shader values that the running tour changes. Saved materials join these again by name.
export const LIVE = { wind: windTime, disturb: foliageDisturb, night: NIGHT, leaf: leafGlow };
// Work that a mesh does just before it is drawn, by mesh name.
export const DRAW_HOOKS = { 'fountain-water': rippleWater, 'lobby-shade': liftShade };
// Built again on opening, because they move all the time and cost little.
export const REBUILT = ['foliage-leaf-burst', 'lawn-blades'];

const MATERIALS = { MeshStandardMaterial: THREE.MeshStandardMaterial, MeshPhysicalMaterial: THREE.MeshPhysicalMaterial, MeshBasicMaterial: THREE.MeshBasicMaterial, MeshLambertMaterial: THREE.MeshLambertMaterial, MeshPhongMaterial: THREE.MeshPhongMaterial, MeshDepthMaterial: THREE.MeshDepthMaterial };
const VALUES = { Vector2: THREE.Vector2, Vector3: THREE.Vector3, Vector4: THREE.Vector4, Color: THREE.Color, Euler: THREE.Euler, Matrix3: THREE.Matrix3, Matrix4: THREE.Matrix4 };

const gunzip = (blob) => new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

// Fetches the saved campus for `tier`, or gives null when the page has to build its own.
export async function fetchCampus(tier, stamp, base = 'campus') {
  if (!stamp || typeof DecompressionStream === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
  const get = (name) => fetch(`${base}/${tier}/${name}?${stamp}`).then((r) => {
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return r.blob();
  });
  try {
    const paint = get('near.paint');
    paint.catch(() => {});
    const pack = readHead(await gunzip(await get('near.shape')));
    if (pack.head.stamp !== stamp) return null;
    return { ...pack, paint, far: async () => new Uint8Array(await gunzip(await get('far.shape'))), farPaint: () => get('far.paint'), fine: () => get('fine.paint') };
  } catch {
    return null;
  }
}

// A saved file starts with the length of its description, then the description.
export function readHead(buffer) {
  const length = new DataView(buffer).getUint32(0, true), bytes = new Uint8Array(buffer);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)), (_, v) => (v === '+inf' ? Infinity : v === '-inf' ? -Infinity : v));
  return { head, bytes: bytes.subarray(4 + length) };
}

// Whole numbers travel as differences from the entry before, split into byte planes.
export function readNumbers(bytes, [at, n, planes, size, step], whole = false) {
  const p = bytes.subarray(at, at + n * planes), out = whole ? new Uint32Array(n) : new Float32Array(n), last = new Int32Array(size), k = whole ? 1 : 1 / step;
  for (let i = 0, c = 0; i < n; i++) {
    let v = p[i];
    if (planes > 1) v |= p[n + i] << 8;
    if (planes > 2) v |= p[2 * n + i] << 16;
    if (planes > 3) v |= p[3 * n + i] << 24;
    last[c] = last[c] + ((v >>> 1) ^ -(v & 1)) | 0;
    out[i] = last[c] * k;
    if (++c === size) c = 0;
  }
  return out;
}

function fillGeometry(geometry, bytes, d) {
  for (const [name, a] of Object.entries(d.attrs)) geometry.setAttribute(name, new THREE.BufferAttribute(readNumbers(bytes, a), a[3]));
  for (const [name, a] of Object.entries(d.each || {})) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(readNumbers(bytes, a), a[3]));
  const index = readNumbers(bytes, d.index, true);
  geometry.setIndex(new THREE.BufferAttribute(geometry.attributes.position.count < 65536 ? new Uint16Array(index) : index, 1));
  for (const g of d.groups || []) geometry.addGroup(...g);
  if (d.range) geometry.setDrawRange(...d.range);
  geometry.boundingSphere = d.sphere ? new THREE.Sphere(new THREE.Vector3(...d.sphere), d.sphere[3]) : null;
}

function fillInstances(mesh, bytes, d) {
  if (d.im) mesh.instanceMatrix.array.set(readNumbers(bytes, d.im));
  if (d.ic) mesh.instanceColor = new THREE.InstancedBufferAttribute(readNumbers(bytes, d.ic), d.ic[3]);
  mesh.boundingSphere = null;
}

export function openCampus({ head, bytes, paint, far, farPaint, fine }, { scene, renderer, q, aniso }) {
  const images = head.images.map((d) => ({ ...d, users: [] }));
  const textures = head.textures.map((d) => {
    if (d.probe) {
      const t = new THREE.CubeTexture([]);
      t.isPMREMTexture = true;
      t.mipmaps = Array.from({ length: d.levels }, (_, i) => ({ width: d.probe >> i, height: d.probe >> i }));
      return t;
    }
    const t = new THREE.Texture();
    for (const [k, v] of Object.entries(d.props)) {
      if (Array.isArray(v)) t[k].fromArray(v);
      else t[k] = v;
    }
    t.anisotropy = Math.min(aniso, t.anisotropy);
    t.userData.up = t.flipY;
    t.flipY = false;
    images[d.image].users.push(t);
    return t;
  });

  const read = (v) => {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(read);
    if (v.tex !== undefined) return textures[v.tex];
    if (v.is) return new VALUES[v.is]().fromArray(v.v);
    if (v.floats) return new Float32Array(v.floats);
    return Object.fromEntries(Object.entries(v.plain).map(([k, x]) => [k, read(x)]));
  };
  const shader = ({ vs, fs, uniforms }) => {
    const own = Object.fromEntries(Object.entries(uniforms).map(([k, u]) => [k, u.live ? LIVE[u.live] : { value: read(u.value) }]));
    return {
      onBeforeCompile: (sh) => {
        sh.vertexShader = head.texts[vs];
        sh.fragmentShader = head.texts[fs];
        Object.assign(sh.uniforms, own);
      },
      customProgramCacheKey: () => `saved${vs}-${fs}`,
    };
  };
  const materials = head.materials.map((d) => {
    const m = new MATERIALS[d.type]();
    for (const [k, v] of Object.entries(d.props)) {
      const value = read(v);
      if (value !== null && v.is && m[k]) m[k].copy(value);
      else m[k] = value;
    }
    return d.shader ? Object.assign(m, shader(d.shader)) : m;
  });

  const geometries = head.geometries.map((d) => {
    const g = d.copies ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
    if (d.copies) g.instanceCount = d.copies;
    if (!d.far) fillGeometry(g, bytes, d);
    return g;
  });
  const material = (m) => (Array.isArray(m) ? m.map((i) => materials[i]) : materials[m]);
  const group = new THREE.Group(), waiting = [];
  const objects = [];
  for (const d of head.objects) {
    let o;
    if (d.g === undefined) o = new THREE.Group();
    else if (d.room === undefined) o = new THREE.Mesh(geometries[d.g], material(d.m));
    else {
      o = new THREE.InstancedMesh(geometries[d.g], material(d.m), d.room);
      o.count = d.n;
      if (!d.far) fillInstances(o, bytes, d);
    }
    objects.push(o);
    o.name = d.name || '';
    if (d.at) o.position.fromArray(d.at);
    if (d.turn) o.rotation.fromArray(d.turn);
    if (d.scale) o.scale.fromArray(d.scale);
    if (d.matrix) {
      o.matrixAutoUpdate = false;
      o.matrix.fromArray(d.matrix);
    }
    o.visible = !d.hidden;
    o.castShadow = Boolean(d.cast);
    o.receiveShadow = Boolean(d.receive);
    o.renderOrder = d.order || 0;
    o.frustumCulled = !d.loose;
    Object.assign(o.userData, d.data);
    if (d.depth !== undefined) o.customDepthMaterial = materials[d.depth];
    // No camera or ray meets a mesh without layers, and "visible" stays free for the tour.
    if (d.far) {
      o.layers.mask = 0;
      waiting.push([o, d]);
    }
    DRAW_HOOKS[d.name]?.(o);
    (d.p < 0 ? group : objects[d.p]).add(o);
  }
  scene.add(group);

  const sets = head.nearby.map(({ levels, matrices, colors, tintAll }) => {
    const at = readNumbers(bytes, matrices), tone = colors && readNumbers(bytes, colors);
    const places = Array.from({ length: at.length / 16 }, (_, i) => ({ matrix: new THREE.Matrix4().fromArray(at, i * 16), color: tone ? new THREE.Color().fromArray(tone, i * 3) : undefined }));
    return new NearbyDetail(null, levels.map(({ meshes, within }) => ({ within, meshes: meshes.map((i) => objects[i]) })), places, { tintAll });
  });
  const { world } = head;
  for (const [kind, set, index, x, z, heading, box] of head.parked) parkVehicle(kind, sets[set], index, { x, z, heading, box: world.obbs[box] });
  world.rotors = head.turnstiles.map(({ x, z, angle, view }) => createTurnstile({ x, z }, angle, objects[view]));

  const night = head.night;
  for (const [m, intensity, day] of night.glow) nightGlow.push({ mat: materials[m], intensity, day });
  for (const [m, intensity] of night.bounce) bounce.push({ mat: materials[m], intensity });
  for (const { m, props, day, shaders } of night.finishes) {
    const both = [props, day].map((side, i) => ({ ...read(side), ...(shaders && shader(shaders[i])) }));
    finishes.push({ mat: materials[m], props: both[0], day: both[1] });
  }
  if (head.lawn) buildLawn(group, textures[head.lawn.grass], textures[head.lawn.macro], head.lawn.size, windTime, q);

  const paintAll = async (blob, later) => {
    for (const [i, d] of head.textures.entries()) if (d.probe && Boolean(d.far) === later) await fillProbe(renderer, textures[i], d, blob);
    const mine = images.filter((e) => Boolean(e.far) === later);
    // The opening waits for every picture anyway. Later ones leave room for frames.
    if (later) for (const e of mine) await paintImage(blob, e, e.small);
    else await Promise.all(mine.map((e) => paintImage(blob, e, e.small)));
  };

  return {
    group, world,
    porch: objects[head.porch], interior: objects[head.interior],
    lamps: head.lamps, beams: head.beams, trees: head.trees, bark: head.bark.map((i) => objects[i]),
    leafBurst: createLeafBurst(group),
    day: read(head.day), sky: textures[head.sky],
    // Resolves once the surfaces of the opening view are in place.
    painted: () => paint.then((blob) => paintAll(blob, false)),
    // Fills in the rest. `ready(meshes)` prepares them for drawing before they appear.
    async whole(ready, pause) {
      const [rest, blob] = await Promise.all([far(), farPaint()]);
      for (const [i, d] of head.geometries.entries()) {
        if (!d.far) continue;
        fillGeometry(geometries[i], rest, d);
        await pause();
      }
      for (const [o, d] of waiting) if (d.room !== undefined) fillInstances(o, rest, d);
      await paintAll(blob, true);
      await ready(waiting.map(([o]) => o));
    },
    // Swaps in the full-size surfaces, one a pause.
    async sharpen(pause) {
      const blob = await fine();
      for (const e of images) if (e.full) {
        await paintImage(blob, e, e.full);
        await pause();
      }
    },
  };
}

const bitmap = (blob, up) => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: up ? 'flipY' : 'from-image' });
const part = (blob, [at, n]) => blob.slice(at, at + n, 'image/webp');
async function pixels(blob) {
  const b = await bitmap(blob), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(b, 0, 0);
  return x.getImageData(0, 0, b.width, b.height).data;
}

function fill(t, source, mipmaps = []) {
  // The driver rejects a larger picture in the place of a small one.
  if (t.version) t.dispose();
  t.source = source;
  t.mipmaps = mipmaps;
  t.needsUpdate = true;
}

async function paintImage(blob, { users }, d) {
  if (!users.length) return;
  if (!d.levels) {
    for (const up of [true, false]) {
      const some = users.filter((t) => t.userData.up === up);
      if (!some.length) continue;
      const source = new THREE.TextureSource(await bitmap(part(blob, d.rgb), up));
      for (const t of some) fill(t, source);
    }
    return;
  }
  // Cutouts keep colour under their clear parts, so colour and coverage travel apart.
  const [rgb, a] = await Promise.all([pixels(part(blob, d.rgb)), d.a && pixels(part(blob, d.a))]), wide = d.levels[0][0];
  let y = 0;
  const levels = d.levels.map(([width, height]) => {
    const data = new Uint8Array(width * height * 4);
    for (let r = 0; r < height; r++) {
      const from = (y + r) * wide * 4;
      data.set(rgb.subarray(from, from + width * 4), r * width * 4);
      if (a) for (let i = 0; i < width; i++) data[(r * width + i) * 4 + 3] = a[from + i * 4];
    }
    y += height;
    return { data, width, height };
  });
  for (const t of users) {
    t.isDataTexture = true;
    fill(t, new THREE.TextureSource(levels[0]), levels.length > 1 ? levels : []);
  }
}

// Reflections come blurred already, one level for each roughness.
async function fillProbe(renderer, t, d, blob) {
  const all = new Uint32Array(await gunzip(blob.slice(d.at[0], d.at[0] + d.at[1]))), sizes = t.mipmaps;
  let at = 0;
  const levels = Array.from({ length: d.levels }, (_, l) => Array.from({ length: 6 }, () => {
    const n = d.probe >> l;
    return new THREE.DataTexture(all.subarray(at, at += n * n), n, n, THREE.RGBFormat, THREE.UnsignedInt5999Type);
  }));
  Object.assign(t, { image: levels[0], mipmaps: levels.slice(1).map((image) => ({ image })), format: THREE.RGBFormat, type: THREE.UnsignedInt5999Type, flipY: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true });
  renderer.initTexture(t);
  // three.js reads the number of blur levels here and must not convert the map again.
  t.mipmaps = sizes;
  t.isRenderTargetTexture = true;
}
