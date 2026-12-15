import { entryDoors } from './entry.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RING, ringWingObb } from './site.js';
import { MeshBuilder, ringSolid, arcLattice, prism, cap, rect, radialRect, bendToArc, archBay, cyl, radial, tangent } from './geometry.js';
import * as T from './textures.js';
import { facadeMaterial, concreteMaterial, groundShade, mesh } from './materials.js';

export function buildRing(tex) {
  const R = RING;
  const H = R.floorH;
  const top = R.height;
  const half = R.half;
  const group = new THREE.Group();
  group.name = 'engineering-block';

  const lattice = new MeshBuilder();
  const white = new MeshBuilder();
  const rail = new MeshBuilder();
  const olive = new MeshBuilder();
  const cream = new MeshBuilder();
  const glass = new MeshBuilder();
  const roof = new MeshBuilder();
  const arc = { th0: -half, th1: half };
  const fac = { su: 12, sv: 4 * H };

  const rows = R.latticeRows;
  const lt = (rows + 1) * H;
  const lat = arcLattice({ rOut: R.rOut, depth: R.rOut - R.rLatIn, half, y0: H, rows, rowH: H, bayW: R.bayW, beamW: 0.5 }, lattice);
  latticeNodes(lattice, { rIn: R.rLatIn - 0.03, rOut: R.rOut + 0.04, half, y0: H, rows, rowH: H, bays: lat.bays, a: 0.42 });
  const post = 0.55 / R.rOut;
  ringSolid({ rIn: R.rLatIn - 0.03, rOut: R.rOut + 0.1, y0: H - 0.55, y1: lt - 0.45, th0: -half, th1: -half + post, faces: 'iose', segments: 1 }, lattice);
  ringSolid({ rIn: R.rLatIn - 0.03, rOut: R.rOut + 0.1, y0: H - 0.55, y1: lt - 0.45, th0: half - post, th1: half, faces: 'iose', segments: 1 }, lattice);
  for (let f = 1; f <= rows; f++) {
    const n = Math.round((2 * half * R.rEdge) / 8);
    for (let i = 1; i < n; i++) {
      const th = -half + (2 * half * i) / n;
      const w = 0.16 / R.rEdge;
      ringSolid({ rIn: R.rEdge, rOut: R.rLatIn + 0.05, y0: f * H + 0.75, y1: f * H + 1.05, th0: th - w, th1: th + w, faces: 'tbse', segments: 1 }, lattice);
    }
  }

  ringSolid({ rIn: R.rWall, rOut: R.rOut + 0.06, y0: H - 0.55, y1: H, faces: 'tbo', ...arc }, white);
  for (let f = 2; f <= rows; f++) ringSolid({ rIn: R.rWall, rOut: R.rEdge + 0.05, y0: f * H - 0.3, y1: f * H, faces: 'tbo', ...arc }, white);
  ringSolid({ rIn: R.rWall, rOut: R.roofOut, y0: lt - 0.45, y1: top, faces: 'bo', ...arc }, white);
  for (const [th0, th1] of [[-half, -half + 0.001], [half - 0.001, half]]) ringSolid({ rIn: R.rLatIn - 0.03, rOut: R.roofOut, y0: lt - 0.45, y1: top, th0, th1, faces: th0 < 0 ? 's' : 'e', segments: 1 }, white);
  ringSolid({ rIn: R.roofOut - 0.35, rOut: R.roofOut, y0: top, y1: top + R.parapet, faces: 'tiose', ...arc }, white);
  ringSolid({ rIn: R.roofOut - 0.05, rOut: R.roofOut + 0.12, y0: top + R.parapet - 0.25, y1: top + R.parapet + 0.05, faces: 'tbose', ...arc }, white);

  for (let f = 1; f <= rows; f++) corridorRail(rail, R.rEdge, -half, half, f * H);
  ringSolid({ rOut: R.rWall, y0: H, y1: lt, faces: 'o', vOffset: H, ...fac, ...arc }, olive);
  corridorArches(white, { R: R.rEdge - 0.55, half, bays: lat.bays, H, rows });
  ringSolid({ rOut: R.rWall, y0: 0, y1: H - 0.55, faces: 'o', su: 12, sv: H - 0.55, ...arc }, glass);

  ringSolid({ rIn: R.rIn, rOut: R.rIn, y0: 0, y1: top, faces: 'i', ...fac, ...arc }, cream);
  ringSolid({ rIn: R.rIn, rOut: R.rLatIn - 0.03, y0: 0, y1: top, faces: 'se', segments: 1, ...fac, ...arc }, cream);
  sunshades(white, R, H);

  const W = R.wells;
  const wellMid = (W.r0 + W.r1) / 2;
  const dth = W.w / 2 / wellMid;
  ringSolid({ rIn: R.rIn, rOut: W.r0, y0: top, y1: top, faces: 't', ...arc }, roof);
  ringSolid({ rIn: W.r1, rOut: R.roofOut, y0: top, y1: top, faces: 't', ...arc }, roof);
  const cuts = [...W.at].sort((a, b) => a - b);
  let from = -half;
  for (const a of cuts) {
    ringSolid({ rIn: W.r0, rOut: W.r1, y0: top, y1: top, faces: 't', th0: from, th1: a - dth }, roof);
    from = a + dth;
    const well = { th0: a - dth, th1: a + dth, y0: H, y1: top, segments: 4, ...fac };
    ringSolid({ rOut: W.r0, faces: 'o', ...well }, cream);
    ringSolid({ rIn: W.r1, rOut: W.r1, faces: 'i', ...well }, cream);
    ringSolid({ rIn: W.r0, rOut: W.r1, faces: 'SE', ...well }, cream);
    ringSolid({ rIn: W.r0, rOut: W.r1, y0: H, y1: H, th0: a - dth, th1: a + dth, faces: 't', segments: 4 }, roof);
  }
  ringSolid({ rIn: W.r0, rOut: W.r1, y0: top, y1: top, faces: 't', th0: from, th1: half }, roof);

  eastTower({ R, H, top, half, bays: lat.bays, fac, lattice, white, rail, olive, cream, roof });

  const obbs = [];
  for (const th of R.wings) {
    for (const [ra, rb, floors] of R.wingSteps) {
      const corners = radialRect(th, ra, rb, R.wingHalfW);
      prism(cream, corners, 0, floors * H, { ...fac, skip: [0] });
      cap(roof, corners, floors * H - (floors === R.floors ? 0.03 : 0));
    }
    obbs.push(ringWingObb(th, R.wingSteps[0][0], R.wingSteps[2][1]));
  }

  const cores = [[-100, 65, 7, 4.5], [40, 65, 6, 4], [100, 65, 7, 4.5], [-30, 58.5, 4, 3]];
  for (const [deg, rr, w, d] of cores) {
    const corners = radialRect((deg * Math.PI) / 180, rr + d / 2, rr - d / 2, w / 2);
    prism(white, corners, top, top + 3.2);
    cap(white, corners, top + 3.2);
  }

  const bays = [];
  const Rb = R.rOut - 0.8;
  const arcLen = 2 * half * Rb;
  let n = Math.round(arcLen / R.arcadeBay);
  if (n % 2 === 0) n++;
  const bw = arcLen / n;
  const bay = archBay({ width: bw, height: H - 0.55, opening: R.arcadeOpening, spring: 1.9, crown: 3.05, depth: 0.8 });
  const circles = [];
  for (let i = 0; i < n; i++) bays.push(bendToArc(bay.clone(), { R: Rb, s0: -arcLen / 2 + i * bw }));
  for (let i = 1; i < n; i++) {
    const th = (-arcLen / 2 + i * bw) / Rb;
    circles.push({ x: Math.sin(th) * (R.rOut - 0.4), z: Math.cos(th) * (R.rOut - 0.4), r: 0.95 });
  }
  bay.dispose();

  const concrete = concreteMaterial(tex, '#f4f1ea', { paint: true, roughness: 0.85 });
  const slabMat = concreteMaterial(tex, '#dcdcc6', { paint: true, roughness: 0.85 });
  const latticeMat = concreteMaterial(tex, '#f6f2e8', { roughness: 0.78, paint: true });
  const railMat = new THREE.MeshStandardMaterial({ color: '#181b19', metalness: .6, roughness: .45 });
  const roofMat = concreteMaterial(tex, '#8e8a82', { roughness: 0.96 });
  const oliveMat = facadeMaterial(T.facade({ seed: 5, wall: [118, 121, 100], frame: [226, 226, 214], win: [0.12, 0.88, 0.1, 0.84], mullions: 2, blinds: 0.5 }), { envMapIntensity: 0.9 });
  const creamTex = T.facade({ seed: 9, wall: [226, 218, 200], frame: [244, 242, 236], win: [0.22, 0.78, 0.25, 0.75], chajja: true });
  const creamMat = facadeMaterial(creamTex);
  const g = tex.glass;
  const glassMat = groundShade(new THREE.MeshStandardMaterial({ map: g.map, roughnessMap: g.rm, metalnessMap: g.rm, roughness: 1, metalness: 1, envMapIntensity: 1.1 }), { floor: 0.75 });

  const latticeMesh = mesh(lattice.build(), latticeMat, { name: 'diamond-lattice' });
  latticeMesh.userData.beams = lat.beams;
  group.add(latticeMesh);
  group.add(mesh(white.build(), slabMat, { name: 'slabs' }));
  group.add(mesh(mergeGeometries(bays), concrete, { name: 'arcade' }));
  group.add(mesh(rail.build(), railMat, { name: 'corridor-rails' }));
  const tiles = new MeshBuilder();
  for (let f = 1; f <= rows; f++) ringSolid({ rIn: R.rWall + .03, rOut: R.rEdge - .03, y0: f * H + .012, y1: f * H + .012, faces: 't', su: 1, ...arc }, tiles);
  group.add(mesh(tiles.build(), corridorTileMaterial(), { name: 'corridor-patterned-tiles', cast: false }));
  group.add(mesh(olive.build(), oliveMat, { name: 'corridor-wall' }));
  group.add(mesh(cream.build(), creamMat, { name: 'inner-facades' }));
  group.add(mesh(glass.build(), glassMat, { name: 'arcade-glass', cast: false }));
  group.add(mesh(roof.build(), roofMat, { name: 'roof', cast: false }));

  const P = R.porch;
  const red = new MeshBuilder();
  const porchWhite = new MeshBuilder();
  const slab = rect(P.x0, P.x1, P.z0, P.z1);
  prism(red, slab, P.y, P.y + 0.7, { skip: [0] });
  cap(red, slab, P.y + 0.7);
  cap(porchWhite, slab, P.y, { down: true });
  prism(porchWhite, rect(P.x0 - 0.05, P.x1 + 0.05, P.z1 - 0.3, P.z1 + 0.05), P.y - 0.25, P.y);
  for (const [x, z] of P.columns) {
    const c = rect(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
    prism(porchWhite, c, 0, P.y);
    circles.push({ x, z, r: 0.45 });
  }
  for (let i = 0; i < 3; i++) {
    const s = rect(-7 - i * 0.6, 7 + i * 0.6, R.rWall - .12, P.z0 + 1.6 + i * .6);
    prism(porchWhite, s, 0, 0.42 - i * 0.14);
    cap(porchWhite, s, 0.42 - i * 0.14);
  }
  const redMat = concreteMaterial(tex, '#c8553b', { roughness: 0.8, paint: true });
  group.add(mesh(red.build(), redMat, { name: 'porch-roof' }));
  group.add(mesh(porchWhite.build(), concrete, { name: 'porch-columns' }));

  const bannerTex = T.banner('SIMATS ENGINEERING');
  const fascia = new THREE.MeshStandardMaterial({ color: '#e5ddcc', roughness: 0.7 });
  const face = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.55, emissive: '#ffffff', emissiveMap: bannerTex, emissiveIntensity: 0.12 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(18.2, 1.65, 0.35), [fascia, fascia, fascia, fascia, face, fascia]);
  board.position.set(0, P.y + 0.67, P.z1 + 0.12);
  board.castShadow = true;
  group.add(board);

  const doors = entryDoors(false);
  doors.position.set(0,.42,R.rWall+.08);
  group.add(doors);

  const panels = [];
  const westRows = [57.6, 59.8, 70.2, 72.4, 74.6];
  for (const rr of westRows) {
    const step = 2.05 / rr;
    for (let th = -half + 0.03; th < -0.07; th += step) panels.push({ x: Math.sin(th) * rr, y: top + 0.32, z: Math.cos(th) * rr, yaw: th });
  }
  for (const th of R.wings.filter((t) => t < 0)) {
    const d = [Math.sin(th), Math.cos(th)];
    const t = [Math.cos(th), -Math.sin(th)];
    for (const [ra, rb, floors] of R.wingSteps.slice(0, 2)) {
      for (let rr = rb + 1; rr < ra - 0.6; rr += 1.3) {
        for (const s of [-4.2, -2.1, 0, 2.1, 4.2]) panels.push({ x: d[0] * rr + t[0] * s, y: floors * H + 0.32, z: d[1] * rr + t[1] * s, yaw: th });
      }
    }
  }
  group.add(solarArray(panels));

  return {
    group,
    beams: lat.beams,
    colliders: {
      arcs: [
        { x: 0, z: 0, rIn: R.rIn, rOut: R.rWall + 0.1, mid: 0, half },
        { x: 0, z: 0, rIn: R.rWall, rOut: R.rOut, mid: half - 0.004, half: 0.004 },
        { x: 0, z: 0, rIn: R.rWall, rOut: R.rOut, mid: -half + 0.004, half: 0.004 },
      ],
      circles,
      obbs,
    },
  };
}

// Slender black handrails leave the lattice and the view through it visible.
function corridorRail(b, r, th0, th1, y) {
  for (const h of [.48, 1.02]) ringSolid({ rIn: r - .055, rOut: r + .055, y0: y + h - .055, y1: y + h + .055, th0, th1, faces: 'tio' }, b);
  const n = Math.ceil((th1 - th0) * r / 2.6);
  for (let i = 0; i <= n; i++) {
    const th = th0 + (th1 - th0) * i / n, w = .045 / r;
    ringSolid({ rIn: r - .045, rOut: r + .045, y0: y, y1: y + 1.06, th0: th - w, th1: th + w, faces: 'tiose', segments: 1 }, b);
  }
}

function corridorTileMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  c.fillStyle = '#77776e'; c.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    c.fillStyle = (x + y) % 2 ? '#5e605a' : '#9a9a8d';
    c.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
    c.fillStyle = '#474b47';
    c.save(); c.translate(x * 32 + 16, y * 32 + 16); c.rotate(Math.PI / 4); c.fillRect(-4, -4, 8, 8); c.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, roughness: .6 });
}

let panelTex = null;
export function solarArray(list) {
  panelTex ||= T.solarPanel();
  const geo = new THREE.BoxGeometry(1.9, 0.06, 1.05);
  const mat = new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.32, metalness: 0.35, envMapIntensity: 1.2 });
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  list.forEach((it, i) => {
    e.set(0.2, it.yaw, 0, 'YXZ');
    q.setFromEuler(e);
    m.setMatrixAt(i, m4.compose(p.set(it.x, it.y, it.z), q, one));
  });
  m.castShadow = true;
  m.receiveShadow = true;
  m.computeBoundingSphere();
  m.name = 'solar';
  return m;
}

// Tall east end of the ring. Esri aerials show it framed by 2021, rising by
// 2023 and finished with the lattice on its outer face by March 2026. A
// September 2024 ground photo shows at least eight floors above the lattice
// line, still being built. Fourteen floors, the depth and the start angle come
// from shadow lengths and pixel counts, so all three are estimates.
const TOWER = { from: 37 * Math.PI / 180, floors: 14 };
function eastTower({ R, H, top, half, bays, fac, lattice, white, rail, olive, cream, roof }) {
  const step = (2 * half) / bays;
  const th0 = -half + Math.round((TOWER.from + half) / step) * step;
  const th1 = half;
  const arc = { th0, th1 };
  const tt = TOWER.floors * H;
  const rows = TOWER.floors - R.latticeRows - 1;
  const mid = (th0 + th1) / 2;
  const hw = (th1 - th0) / 2;
  const lat = arcLattice({ rOut: R.rOut, depth: R.rOut - R.rLatIn, mid, half: hw, y0: top, rows, rowH: H, bayW: R.bayW, beamW: 0.5 }, lattice);
  latticeNodes(lattice, { rIn: R.rLatIn - 0.03, rOut: R.rOut + 0.04, half: hw, mid, y0: top, rows, rowH: H, bays: lat.bays, a: 0.42 });
  const post = 0.55 / R.rOut;
  for (const [a, b] of [[th0, th0 + post], [th1 - post, th1]]) ringSolid({ rIn: R.rLatIn - 0.03, rOut: R.rOut + 0.1, y0: top, y1: tt - 0.45, th0: a, th1: b, faces: 'iose', segments: 1 }, lattice);
  for (let f = R.floors + 1; f < TOWER.floors; f++) {
    ringSolid({ rIn: R.rWall, rOut: R.rEdge + 0.05, y0: f * H - 0.3, y1: f * H, faces: 'tbo', ...arc }, white);
    corridorRail(rail, R.rEdge, th0, th1, f * H);
  }
  ringSolid({ rOut: R.rWall, y0: top, y1: tt, faces: 'o', vOffset: 0, ...fac, ...arc }, olive);
  ringSolid({ rIn: R.rIn, rOut: R.rIn, y0: top, y1: tt, faces: 'i', ...fac, ...arc }, cream);
  ringSolid({ rIn: R.rIn, rOut: R.rLatIn - 0.03, y0: top, y1: tt, faces: 'se', segments: 1, ...fac, ...arc }, cream);
  ringSolid({ rIn: R.rWall, rOut: R.roofOut, y0: tt - 0.45, y1: tt, faces: 'bo', ...arc }, white);
  ringSolid({ rIn: R.rLatIn - 0.03, rOut: R.roofOut, y0: tt - 0.45, y1: tt, th0, th1: th0 + 0.001, faces: 's', segments: 1 }, white);
  ringSolid({ rIn: R.rLatIn - 0.03, rOut: R.roofOut, y0: tt - 0.45, y1: tt, th0: th1 - 0.001, th1, faces: 'e', segments: 1 }, white);
  ringSolid({ rIn: R.roofOut - 0.35, rOut: R.roofOut, y0: tt, y1: tt + R.parapet, faces: 'tiose', ...arc }, white);
  ringSolid({ rIn: R.rIn - 0.2, rOut: R.rIn + 0.15, y0: tt, y1: tt + R.parapet, faces: 'tiose', ...arc }, white);
  ringSolid({ rIn: R.rIn, rOut: R.roofOut, y0: tt, y1: tt, faces: 't', ...arc }, roof);
  for (const [deg, w, d] of [[th0 + 0.09, 7, 5], [th1 - 0.12, 6, 4.5]]) {
    const corners = radialRect(deg, 68 + d / 2, 68 - d / 2, w / 2);
    prism(white, corners, tt, tt + 3.4);
    cap(white, corners, tt + 3.4);
  }
}

function latticeNodes(b, { rIn, rOut, half, y0, rows, rowH, bays, a, mid = 0 }) {
  const Rm = (rIn + rOut) / 2;
  const w = (2 * half * Rm) / bays;
  const s0 = -half * Rm;
  const off = [[0, a], [a, 0], [0, -a], [-a, 0]];
  const node = (s, y) => {
    const P = (r, k) => cyl(r, mid + (s + off[k][0]) / Rm, y + off[k][1]);
    const out = radial(mid + s / Rm);
    b.quad([0, 1, 2, 3].map((k) => P(rOut, k)), out, off.map(([x, z]) => [x / 3, z / 3]));
    b.quad([0, 1, 2, 3].map((k) => P(rIn, k)), out.clone().negate(), off.map(([x, z]) => [x / 3, z / 3]));
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      const mx = (off[k][0] + off[j][0]) / 2;
      const my = (off[k][1] + off[j][1]) / 2;
      const n = tangent(mid + s / Rm).multiplyScalar(mx).add(new THREE.Vector3(0, my, 0)).normalize();
      b.quad([P(rIn, k), P(rOut, k), P(rOut, j), P(rIn, j)], n, [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]]);
    }
  };
  for (let f = 0; f <= rows; f++) for (let i = 0; i <= bays; i++) node(s0 + i * w, y0 + f * rowH);
  for (let f = 0; f < rows; f++) for (let i = 0; i < bays; i++) node(s0 + (i + 0.5) * w, y0 + (f + 0.5) * rowH);
}

function corridorArches(b, { R, half, bays, H, rows }) {
  const arcLen = 2 * half * R;
  const n = Math.round(bays / 2);
  const bw = arcLen / n;
  const parts = [];
  const bay = archBay({ width: bw, height: H - 0.3, opening: bw - 0.7, spring: 2.1, crown: H - 0.62, depth: 0.3, curveSegments: 5 });
  for (let f = 1; f <= rows; f++) {
    for (let i = 0; i < n; i++) {
      const g = bay.clone();
      g.translate(0, f * H, 0);
      parts.push(bendToArc(g, { R, s0: -arcLen / 2 + i * bw }));
    }
  }
  bay.dispose();
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  parts.forEach((g) => g.dispose());
  const p = merged.attributes.position;
  const nn = merged.attributes.normal;
  const uv = merged.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    b.pos.push(p.getX(i), p.getY(i), p.getZ(i));
    b.nor.push(nn.getX(i), nn.getY(i), nn.getZ(i));
    b.uv.push(uv.getX(i), uv.getY(i));
  }
  merged.dispose();
}

function sunshades(b, R, H) {
  const pad = (R.wingHalfW + 0.4) / R.rIn;
  const cuts = [...R.wings].sort((x, y) => x - y);
  const spans = [];
  let from = -R.half + 0.01;
  for (const w of cuts) {
    spans.push([from, w - pad]);
    from = w + pad;
  }
  spans.push([from, R.half - 0.01]);
  for (let f = 0; f < R.floors; f++) {
    const y = f * H + 3.0;
    for (const [th0, th1] of spans) {
      ringSolid({ rIn: R.rIn - 1.15, rOut: R.rIn, y0: y, y1: y + 0.1, th0, th1, faces: 'tbise', su: 1, sv: 1 }, b);
      ringSolid({ rIn: R.rIn - 1.2, rOut: R.rIn - 1.05, y0: y - 0.18, y1: y + 0.12, th0, th1, faces: 'tbise', su: 1, sv: 1 }, b);
    }
  }
}
