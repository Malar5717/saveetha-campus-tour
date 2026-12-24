import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBuilder, ringSolid, cap, box } from './geometry.js';
import { BLOCK, headOutline } from './site.js';
import * as T from './textures.js';
import { clearGlass } from './loft.js';
import { concreteMaterial, groundShade, mesh, glowAtNight, finishAfterDay } from './materials.js';

// Sunlit paving throws light up on the outer porch ceiling. It fades towards the
// glass, and every surface that faces down shows the change.
function porchLight(mat, D, F = BLOCK.face) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, renderer) => {
    before(sh, renderer);
    sh.vertexShader = 'varying vec2 vPorch;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vPorch = vec2(length(position.xz - vec2(${D.u.toFixed(2)}, ${D.v.toFixed(2)})), position.y < ${(D.ledge + .4).toFixed(2)} ? max(0., -normal.y) : 0.);`);
    sh.fragmentShader = 'varying vec2 vPorch;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      float bounce = smoothstep(${D.entryR.toFixed(2)}, ${(F.u + F.colR - D.u + 1).toFixed(2)}, vPorch.x);
      outgoingLight *= mix(vec3(1.), mix(vec3(.4, .4, .42), vec3(1.2, 1.13, 1.), bounce), vPorch.y);
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => key + 'porch';
}

// Column centres along the glass front. The photos show seven.
export function frontColumns() {
  const f = BLOCK.face, half = f.half - .015;
  return Array.from({ length: f.columns }, (_, i) => {
    const phi = half * (2 * i / (f.columns - 1) - 1);
    return [f.u + f.colR * Math.cos(phi), f.v + f.colR * Math.sin(phi)];
  });
}

// The notches make the footprint concave. A centre fan would cross the side walls.
function frontSlab(builder, radius, height, down = false) {
  const outline = headOutline(radius);
  const points = outline.map(([u, v]) => new THREE.Vector2(u, v));
  for (const triangle of THREE.ShapeUtils.triangulateShape(points, [])) {
    cap(builder, triangle.map((i) => outline[i]), height, { down });
  }
}

// D is the recessed ground-floor glass. The floors above follow BLOCK.face.
export function buildDrum(D, H, tex, roof) {
  const F = BLOCK.face;
  const face = { th0: Math.PI / 2 - F.half, th1: Math.PI / 2 + F.half, cx: F.u, cz: F.v };
  const arc = { th0: Math.PI / 2 - D.half, th1: Math.PI / 2 + D.half, cx: D.u, cz: D.v };
  const white = new MeshBuilder();
  const spandrel = new MeshBuilder();
  const curtain = new MeshBuilder();
  const shop = new MeshBuilder();
  const clerestory = new MeshBuilder();
  const stone = new MeshBuilder();
  const soffit = new MeshBuilder();
  const accents = [new MeshBuilder(), new MeshBuilder(), new MeshBuilder(), new MeshBuilder()];
  // The entrance photograph shows two recessed rows of glazing beneath
  // one porch ceiling. The first projecting ledge covers both rows.
  const slab = D.ledge - .25;
  const transom = D.ground - .35;
  // Continue the paved portico at grade alongside the raised entrance.
  frontSlab(stone, F.colR + .3, .025);
  const crownTop = H + 0.8;
  const sp = 0.9;
  const band = (D.crown - D.ledge - 0.3 - 3 * sp) / 4;
  const floors = [1, 2, 3].map((k) => D.ledge + 0.3 + k * band + (k - 0.5) * sp);

  frontSlab(white, F.r, slab, true);
  ringSolid({ rIn: F.r, rOut: F.colR + 1.2, y0: slab, y1: D.crown, faces: 'se', ...face }, white);
  // The porch photograph shows shallow cross beams under the overhang.
  // Keep them above head height and merge them into one draw call.
  for (let v = -15; v <= 15; v += 5) {
    const u0 = D.u + Math.sqrt(Math.max(0, D.entryR ** 2 - v ** 2));
    const u1 = F.u + Math.sqrt(Math.max(0, (F.colR + .6) ** 2 - v ** 2));
    box(soffit, u0, u1, slab - .18, slab, v - .11, v + .11);
  }
  for (const u of [D.u + D.entryR + 1.8, D.u + D.entryR + 4.2]) {
    const v = Math.sqrt(Math.max(0, (F.colR + .6) ** 2 - (u - F.u) ** 2));
    box(soffit, u - .11, u + .11, slab - .18, slab, -v, v);
  }
  // The mid-level ledge projects only a little beyond the column faces.
  ringSolid({ rIn: F.r - 0.1, rOut: F.colR + 0.7, y0: D.ledge - 0.25, y1: D.ledge + 0.3, faces: 'tbose', ...face }, white);
  ringSolid({ rIn: F.r - 0.5, rOut: F.colR + 1.05, y0: D.crown, y1: crownTop - 0.3, faces: 'tbiose', ...face }, white);
  ringSolid({ rIn: F.r - 0.5, rOut: F.colR + 1.2, y0: crownTop - 0.3, y1: crownTop, faces: 'tbiose', ...face }, white);
  for (const y of floors) ringSolid({ rIn: F.r - 0.1, rOut: F.r + 0.22, y0: y - sp / 2, y1: y + sp / 2, faces: 'tbo', ...face }, spandrel);
  // The lowest upper-floor band changes colour across the face, visible in
  // the official cover and the 2026 aerial. The upper bands stay pale.
  const accentY = floors[0] - sp / 2;
  for (let i = 0; i < accents.length; i++) {
    const th0 = face.th0 + (face.th1 - face.th0) * i / accents.length;
    const th1 = face.th0 + (face.th1 - face.th0) * (i + 1) / accents.length;
    ringSolid({ rOut: F.r + 0.23, y0: accentY, y1: accentY + 0.48, faces: 'o', ...face, th0, th1 }, accents[i]);
  }

  const bands = [[D.ledge + 0.3, floors[0] - sp / 2], [floors[0] + sp / 2, floors[1] - sp / 2], [floors[1] + sp / 2, floors[2] - sp / 2], [floors[2] + sp / 2, D.crown]];
  for (const [floor, [y0, y1]] of bands.entries()) {
    const first = curtain.uv.length;
    ringSolid({ rOut: F.r, y0, y1, faces: 'o', su: 12, sv: y1 - y0, vOffset: y0, ...face }, curtain);
    // Vary the drawn curtains by whole panes, keeping the mullions aligned.
    for (let i = first; i < curtain.uv.length; i += 2) curtain.uv[i] += floor * 3 / 8;
  }

  ringSolid({ rOut: D.entryR, y0: transom, y1: slab, faces: 'o', su: 12, sv: slab - transom, vOffset: transom, ...arc }, clerestory);
  ringSolid({ rIn: D.entryR - .12, rOut: D.entryR + .22, y0: transom - .06, y1: transom + .35, faces: 'tbo', ...arc }, white);
  // The shopfront stops either side of the open entrance doors.
  const doorway = Math.asin(3.3 / D.entryR);
  for (const [th0, th1] of [[arc.th0, Math.PI / 2 - doorway], [Math.PI / 2 + doorway, arc.th1]]) {
    ringSolid({ rOut: D.entryR, y0: 0.45, y1: transom, faces: 'o', su: 12, sv: transom - 0.45, vOffset: 0.45, ...arc, th0, th1 }, shop);
    ringSolid({ rIn: D.entryR - .05, rOut: D.entryR + .05, y0: 0, y1: .45, faces: 'ot', ...arc, th0, th1 }, stone);
  }

  for (const side of [-1, 1]) {
    const th = Math.PI / 2 + side * doorway;
    ringSolid({ ...arc, rIn: D.entryR - .05, rOut: D.entryR + .36,
      y0: transom, y1: slab, th0: th - .012, th1: th + .012, faces: 'ose' }, white);
  }
  // White piers between the shopfront panes, clear of the doorway.
  const piers = 7, step = (arc.th1 - arc.th0 - 0.12) / piers;
  for (let i = 0; i < piers; i++) {
    if (i === (piers - 1) / 2) continue;
    const th = arc.th0 + 0.06 + (i + .5) * step;
    const r = D.entryR + 0.16;
    const w = 0.29 / r;
    ringSolid({ cx:D.u, cz:D.v, rIn: r - 0.4, rOut: r + 0.4, y0: 0.45, y1: slab, th0: th - w, th1: th + w, faces: 'ose', segments: 1, su: 1, sv: 1 }, white);
  }

  // Slim aluminium posts and one rail divide both rows of porch glazing.
  const frame = new MeshBuilder(), post = 0.025 / D.entryR, span = 1.5 / D.entryR;
  for (let th = arc.th0 + span / 2; th < arc.th1; th += span) {
    const door = Math.abs(th - Math.PI / 2) < doorway + post;
    ringSolid({ ...arc, rIn: D.entryR - .05, rOut: D.entryR + .045, y0: door ? transom : 0.45, y1: slab, th0: th - post, th1: th + post, faces: 'ose', segments: 1 }, frame);
  }
  for (const [th0, th1] of [[arc.th0, Math.PI / 2 - doorway], [Math.PI / 2 + doorway, arc.th1]]) {
    for (const y of [0.45, 2.55]) ringSolid({ ...arc, rIn: D.entryR - .04, rOut: D.entryR + .035, y0: y, y1: y + .05, th0, th1, faces: 'tbo' }, frame);
  }

  frontSlab(roof, F.r - 0.4, H);

  const grey = [];
  const maroon = [];
  const cylinder = (h, y0, [u, v], list) => {
    const g = new THREE.CylinderGeometry(0.5, 0.5, h, 40, 1, true);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) * h) / 4.8);
    g.translate(u, y0 + h / 2, v);
    list.push(g);
  };
  for (const spot of frontColumns()) {
    cylinder(D.ledge - 0.25, 0, spot, maroon);
    cylinder(D.crown - D.ledge - 0.3, D.ledge + 0.3, spot, grey);
  }

  const paint = (c, o = {}) => concreteMaterial(tex, c, { paint: true, roughness: 0.78, ...o });
  const cg = T.curtainGlass();
  // Lit from inside after dark: the curtains glow warm through the glass.
  const curtainMat = glowAtNight(groundShade(new THREE.MeshPhysicalMaterial({
    map: cg.map, normalMap: cg.relief, roughness: .95, clearcoat: 1, clearcoatRoughness: .02,
    clearcoatNormalMap: cg.tilt, envMapIntensity: .8,
  })), 1.6);
  finishAfterDay(curtainMat, { emissiveMap: cg.map, emissive: '#ffc58a' });
  const glazing = T.porchGlass();
  const shopMat = clearGlass({ color: '#25312e', opacity: .4 });
  const upperGlass = glowAtNight(new THREE.MeshPhysicalMaterial({ map: glazing, roughness: .6, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .8 }), 1.4);
  finishAfterDay(upperGlass, { emissiveMap: glazing, emissive: '#ffd6a8' });
  const porcelain = paint('#f6f4ee', { bumpScale: .07 });
  porcelain.emissive.set('#635f58');
  const beams = paint('#e2ddd2');
  for (const mat of [porcelain, beams]) porchLight(mat, D);
  const greyMat = new THREE.MeshPhysicalMaterial({ map: T.cladding(161), roughness: .55, clearcoat: .35, clearcoatRoughness: .3 });
  const maroonMat = groundShade(new THREE.MeshPhysicalMaterial({ map: T.cladding(163, { base: [84, 50, 45], joint: 0.2, polish: true }), roughness: .5, clearcoat: 1, clearcoatRoughness: .09 }));

  const meshes = [
    mesh(white.build(), porcelain, { name: 'drum-ledges' }),
    mesh(soffit.build(), beams, { name: 'porch-soffit-beams' }),
    mesh(spandrel.build(), paint('#ddd0ca'), { name: 'drum-spandrels' }),
    mesh(curtain.build(), curtainMat, { name: 'drum-glass', cast: false }),
    mesh(clerestory.build(), upperGlass, { name: 'porch-upper-glass', cast: false }),
    mesh(shop.build(), shopMat, { name: 'drum-entrance', cast: false }),
    mesh(frame.build(), new THREE.MeshStandardMaterial({ color: '#a4a9aa', roughness: .42, metalness: .5 }), { name: 'porch-frames', cast: false }),
    mesh(stone.build(), concreteMaterial(tex, '#b3a296', { roughness: 1 }), { name: 'drum-steps', cast: false }),
    mesh(mergeGeometries(grey), greyMat, { name: 'drum-columns' }),
    mesh(mergeGeometries(maroon), maroonMat, { name: 'drum-columns-base' }),
  ];
  const accentColors = ['#c97b53', '#94b8ad', '#a7c1a8', '#c2c6a0'];
  accents.forEach((builder, i) => meshes.push(mesh(builder.build(), paint(accentColors[i]), { name: 'drum-colour-band', cast: false })));
  [...grey, ...maroon].forEach((c) => c.dispose());

  const panels = [];
  for (let u = D.u + 5; u < D.u + 11.2; u += 2.05) {
    for (let v = -3.9; v <= 3.9; v += 1.3) panels.push({ x: u, y: H + 0.32, z: D.v + v, yaw: 0 });
  }
  return { meshes, panels };
}
