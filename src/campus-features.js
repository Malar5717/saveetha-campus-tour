import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK, blockObb, blockToWorld, SEC_SIGN, SEC_FOUNTAIN } from './site.js';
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

// Grey stone basin with a two-tier bowl, falling water sheets and a central jet.
// The form follows common campus fountains; it is not traced from a photograph.
function waterTexture(draw, size, repeatX, repeatY) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

function buildFountain(tex) {
  const f = SEC_FOUNTAIN, at = blockToWorld(f.u, f.v);
  const group = new THREE.Group();
  group.name = 'sec-fountain';
  group.position.set(at.x, 0, at.z);
  const lathe = (points, segments = 48) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const stone = concreteMaterial(tex, '#d6d0c2', { roughness: .86 });
  stone.side = THREE.DoubleSide;

  // Basin wall with a broad coping, then the stacked pedestal and two bowls.
  const basin = lathe([[2.16, .42], [2.16, .5], [2.22, .58], [f.r, .58], [f.r + .04, .52], [f.r, 0]]);
  const pedestal = lathe([
    [.42, .4], [.36, .52], [.26, .62], [.24, 1.02], [.36, 1.1], [.8, 1.2], [1.02, 1.3], [1.08, 1.4], [1, 1.4], [.16, 1.4],
    [.13, 1.42], [.13, 1.8], [.24, 1.86], [.5, 1.96], [.55, 2.04], [.48, 2.04], [.1, 2.04], [.08, 2.06], [.08, 2.22], [.14, 2.27], [0, 2.36],
  ]);
  for (const [geometry, name] of [[basin, 'fountain-basin'], [pedestal, 'fountain-pedestal']]) {
    const part = new THREE.Mesh(geometry, stone);
    part.name = name;
    part.castShadow = part.receiveShadow = true;
    group.add(part);
  }

  // Pool and bowl surfaces share one rippled material.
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
  }, 256, 3, 3);
  const surfaces = [[2.16, .46], [1, 1.37], [.48, 2.01]].map(([radius, y]) => new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2).translate(0, y, 0));
  const water = new THREE.Mesh(mergeGeometries(surfaces), new THREE.MeshStandardMaterial({
    color: '#4f8f97', roughness: .08, metalness: .05, normalMap: ripples, normalScale: new THREE.Vector2(.45, .45), transparent: true, opacity: .88,
  }));
  water.name = 'fountain-water';
  water.receiveShadow = true;
  group.add(water);

  // Streaked sheets pour from both bowl rims; the jet rises from the finial.
  const streaks = waterTexture((c, n) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, n, n);
    const r = rng(92);
    for (let i = 0; i < 160; i++) {
      const x = r() * n, w = .6 + r() * 1.6, y = r() * n, h = n * (.2 + r() * .45);
      c.fillStyle = `rgba(255,255,255,${.2 + r() * .45})`;
      c.fillRect(x, y, w, h);
      c.fillRect(x, y - n, w, h);
    }
  }, 128, 10, 1);
  const sheetMaterial = (map) => new THREE.MeshBasicMaterial({
    color: '#e4f1f3', alphaMap: map, transparent: true, opacity: .8, depthWrite: false,
  });
  const falling = streaks, rising = streaks.clone();
  rising.repeat.set(2, 1);
  const sheets = new THREE.Mesh(mergeGeometries([
    new THREE.CylinderGeometry(1.1, 1.26, .92, 48, 1, true).translate(0, .92, 0),
    new THREE.CylinderGeometry(.56, .7, .64, 32, 1, true).translate(0, 1.7, 0),
  ]), sheetMaterial(falling));
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(.03, .07, .9, 12, 1, true).translate(0, 2.8, 0), sheetMaterial(rising));
  sheets.name = 'fountain-sheets';
  jet.name = 'fountain-jet';
  group.add(sheets, jet);

  // White water where the sheets land.
  const foam = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.55, 48).rotateX(-Math.PI / 2).translate(0, .47, 0), new THREE.MeshBasicMaterial({
    color: '#f4fbfb', alphaMap: streaks.clone(), transparent: true, opacity: .55, depthWrite: false,
  }));
  foam.name = 'fountain-foam';
  group.add(foam);

  // Advance the water with the shared wind clock while the fountain is drawn.
  water.onBeforeRender = () => {
    const t = windTime.value;
    ripples.offset.set(t * .02, t * .013);
    falling.offset.y = t * .9;
    rising.offset.y = -t * 1.6;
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
  const fountain = buildFountain(tex);
  group.add(fountain);
  // Basin rim (0.58 m tall, 0.34 m wide) is jumpable and walkable; inner water stays blocked
  // (r = 2.0 + walker radius 0.35 keeps feet centered on the 2.16–2.50 m stone coping).
  colliders.arcs.push({ x: fountain.position.x, z: fountain.position.z, rIn: 2.16, rOut: SEC_FOUNTAIN.r, mid: 0, half: Math.PI, maxY: .58, surface: true, seat: true });
  colliders.circles.push({ x: fountain.position.x, z: fountain.position.z, r: 2.0, noHeadHit: true });
  return { group, colliders };
}
