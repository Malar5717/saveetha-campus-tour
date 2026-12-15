import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK, LOBBY, blockObb, blockToWorld, INTERIOR_ROOMS } from './site.js';
import { MeshBuilder, ringSolid, fan, box } from './geometry.js';
import { makeCanvas, canvasTexture, rng } from './textures.js';

// The ground floor behind the college's glass drum. No plan of the inside is
// public. The glazed lobby, stone floor, lift and stair doors and one corridor
// toward the inner courtyard are a plausible arrangement, not a survey.
// Geometry is built in block coordinates: local x is u, local z is v.

const D = BLOCK.drum;
const L = LOBBY;
const C = L.corridor;
// Room locations are illustrative; the footage is not a floor plan.
const Y0 = L.floor;
const phiBack = Math.acos((L.back - D.u) / L.r);
const at = (r, phi) => [D.u + r * Math.cos(phi), D.v + r * Math.sin(phi)];
const thOf = (phi) => Math.PI / 2 - phi;

function stoneTexture() {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const r = rng(611);
  const tile = S / 4;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const k = 0.94 + r() * 0.1;
      ctx.fillStyle = `rgb(${Math.round(222 * k)},${Math.round(208 * k)},${Math.round(184 * k)})`;
      ctx.fillRect(i * tile, j * tile, tile, tile);
      // The lobby footage shows dark square inserts in a pale polished floor.
      if (i % 2 === 0 && j % 2 === 0) {
        ctx.fillStyle = '#746358';
        ctx.fillRect(i * tile, j * tile, tile, tile);
      }
      ctx.strokeStyle = 'rgba(150,128,100,0.22)';
      for (let v = 0; v < 3; v++) {
        ctx.lineWidth = 0.6 + r() * 1.4;
        ctx.beginPath();
        let x = i * tile + r() * tile, y = j * tile;
        ctx.moveTo(x, y);
        for (let s = 0; s < 8; s++) {
          x += (r() - 0.5) * 26;
          y += tile / 8;
          ctx.lineTo(Math.min(Math.max(x, i * tile), (i + 1) * tile), y);
        }
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = 'rgba(120,104,84,0.55)';
  for (let i = 0; i <= 4; i++) {
    ctx.fillRect(i * tile - 1, 0, 2, S);
    ctx.fillRect(0, i * tile - 1, S, 2);
  }
  return canvasTexture(c);
}

function ceilingTexture() {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efeee9';
  ctx.fillRect(0, 0, S, S);
  const r = rng(612);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(150,150,140,${0.08 + r() * 0.1})`;
    ctx.fillRect(r() * S, r() * S, 1.5, 1.5);
  }
  ctx.fillStyle = '#c9c8c1';
  for (let i = 0; i <= 2; i++) {
    ctx.fillRect(i * 128 - 2, 0, 4, S);
    ctx.fillRect(0, i * 128 - 2, S, 4);
  }
  return canvasTexture(c);
}

function noticeTexture() {
  const c = makeCanvas(256, 160);
  const ctx = c.getContext('2d');
  const r = rng(613);
  ctx.fillStyle = '#b48a5c';
  ctx.fillRect(0, 0, 256, 160);
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = `rgba(90,60,30,${r() * 0.25})`;
    ctx.fillRect(r() * 256, r() * 160, 1.5, 1.5);
  }
  const papers = ['#f4f2ea', '#f2efe4', '#e8eef4', '#f6efc9', '#f4f2ea'];
  for (let i = 0; i < 9; i++) {
    const w = 38 + r() * 30, h = 46 + r() * 24;
    const x = 10 + (i % 5) * 48 + r() * 6, y = 10 + Math.floor(i / 5) * 76 + r() * 8;
    ctx.fillStyle = papers[i % papers.length];
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(60,60,70,0.35)';
    for (let k = 0; k < 6; k++) ctx.fillRect(x + 5, y + 8 + k * 6, w * (0.4 + r() * 0.45), 2);
    ctx.fillStyle = '#b3261e';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvasTexture(c, { repeat: false });
}

function labelTexture(text, bg, fg) {
  const c = makeCanvas(256, 80);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 80);
  ctx.fillStyle = fg;
  ctx.font = 'bold 46px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 42, 236);
  return canvasTexture(c, { repeat: false });
}

// The plane faces +z before the yaw turn.
function plate(group, map, w, h, x, y, z, yaw, emissive = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: emissive ? '#ffffff' : '#000000', emissiveMap: emissive ? map : null, emissiveIntensity: emissive }));
  m.rotation.y = yaw;
  m.position.set(x, y, z);
  group.add(m);
}

export function buildInterior(tex) {
  const group = new THREE.Group();
  group.name = 'college-interior';
  group.position.set(BLOCK.x, 0, BLOCK.z);
  group.rotation.y = -BLOCK.a;

  const floor = new MeshBuilder();
  const ceiling = new MeshBuilder();
  const walls = new MeshBuilder();
  const dado = new MeshBuilder();
  const wood = new MeshBuilder();
  const steel = new MeshBuilder();
  const dark = new MeshBuilder();
  const mullions = new MeshBuilder();
  const glass = new MeshBuilder();
  const lights = new MeshBuilder();
  const mat = new MeshBuilder();
  const trophyGold = new MeshBuilder();

  // Lobby: a D-shaped hall inside the glass ring, closed by a back wall.
  const outline = [];
  for (let k = 0; k <= 48; k++) outline.push(at(L.r + 0.1, -phiBack + (2 * phiBack * k) / 48));
  fan(floor, outline, Y0 + 0.005, { su: 3.2 });
  fan(ceiling, outline, L.ceiling, { su: 1.2, down: true });

  const gap = Math.asin(3.35 / L.glassR);
  for (const [a, b] of [[-phiBack, -gap], [gap, phiBack]]) {
    ringSolid({ rIn: L.glassR, rOut: L.glassR + 0.02, y0: Y0, y1: L.ceiling, faces: 'i', th0: thOf(b), th1: thOf(a), cx: D.u, cz: D.v }, glass);
    const n = Math.max(2, Math.round(((b - a) * L.glassR) / 1.55));
    for (let k = 0; k <= n; k++) {
      const [u, v] = at(L.glassR - 0.05, a + ((b - a) * k) / n);
      box(mullions, u - 0.04, u + 0.04, Y0, L.ceiling, v - 0.04, v + 0.04);
    }
    for (const y of [Y0 + 0.08, 2.95]) ringSolid({ rIn: L.glassR - 0.1, rOut: L.glassR, y0: y - 0.05, y1: y + 0.05, faces: 'itb', th0: thOf(b), th1: thOf(a), cx: D.u, cz: D.v }, mullions);
  }
  // Skirting along the glass so the floor edge meets a frame, not a hard line.
  ringSolid({ rIn: L.glassR - 0.12, rOut: L.r + 0.2, y0: Y0, y1: Y0 + 0.02, faces: 't', th0: thOf(phiBack), th1: thOf(-phiBack), cx: D.u, cz: D.v }, dark);

  // Back wall with the corridor opening on the door axis.
  const vEdge = Math.sqrt(L.glassR ** 2 - (L.back - D.u) ** 2) - 0.05;
  const wb = L.back;
  for (const s of [-1, 1]) {
    const [v0, v1] = s < 0 ? [-vEdge, -C.half] : [C.half, vEdge];
    box(walls, wb - 0.3, wb, Y0, L.ceiling, v0, v1);
    box(dark, wb, wb + 0.012, Y0, Y0 + 0.12, v0, v1, { faces: 'e' });
  }
  box(wood, wb - 0.3, wb + 0.06, C.ceiling, L.ceiling, -C.half - 0.2, C.half + 0.2);
  for (const s of [-1, 1]) box(wood, wb - 0.3, wb + 0.06, Y0, C.ceiling, s * C.half - 0.1, s * C.half + 0.1);

  // Two lifts and a stair door, left of the corridor as one enters.
  for (const v of [-5.2, -7.9]) {
    box(dark, wb, wb + 0.05, Y0, Y0 + 2.45, v - 0.85, v + 0.85, { faces: 'tnsew' });
    box(steel, wb + 0.05, wb + 0.07, Y0, Y0 + 2.2, v - 0.6, v + 0.6, { faces: 'e' });
    box(dark, wb + 0.05, wb + 0.075, Y0 + 2.2, Y0 + 2.2 + 0.006, v - 0.004, v + 0.004, { faces: 'e' });
    box(steel, wb, wb + 0.04, Y0 + 1.0, Y0 + 1.25, v + 0.95, v + 1.05, { faces: 'e' });
  }
  for (const v of [-6.55]) box(dark, wb + 0.05, wb + 0.07, Y0 + 2.55, Y0 + 2.8, v - 0.3, v + 0.3, { faces: 'e' });
  const stairV = 5.6;
  box(wood, wb, wb + 0.06, Y0, Y0 + 2.25, stairV - 0.68, stairV + 0.68, { faces: 'tnsew' });
  box(walls, wb + 0.06, wb + 0.08, Y0, Y0 + 2.15, stairV - 0.58, stairV + 0.58, { faces: 'e' });
  box(dark, wb + 0.08, wb + 0.1, Y0 + 1.2, Y0 + 1.9, stairV + 0.05, stairV + 0.35, { faces: 'e' });
  box(steel, wb + 0.08, wb + 0.13, Y0 + 1.0, Y0 + 1.04, stairV - 0.48, stairV - 0.28, { faces: 'tnsew' });

  // Reception counter to the right of the doors, staff side toward the back.
  const desk = { u0: 49.4, u1: 50.3, v0: 6.4, v1: 10.6 };
  box(wood, desk.u0, desk.u1, Y0, Y0 + 1.06, desk.v0, desk.v1);
  box(steel, desk.u0 - 0.12, desk.u1 + 0.05, Y0 + 1.06, Y0 + 1.1, desk.v0 - 0.08, desk.v1 + 0.08);
  box(dark, desk.u1 + 0.002, desk.u1 + 0.004, Y0 + 0.08, Y0 + 0.14, desk.v0, desk.v1, { faces: 'e' });
  box(wood, desk.u0 - 1.6, desk.u0 - 1.0, Y0, Y0 + 0.75, desk.v0 + 0.3, desk.v1 - 0.3);
  box(dark, desk.u0 - 0.55, desk.u0 - 0.15, Y0, Y0 + 0.48, 8.3, 8.7);
  box(dark, desk.u0 - 0.6, desk.u0 - 0.1, Y0 + 0.48, Y0 + 0.56, 8.25, 8.75);
  box(dark, desk.u0 - 0.62, desk.u0 - 0.56, Y0 + 0.56, Y0 + 1.15, 8.25, 8.75);

  // Waiting benches of perforated steel, a common lobby fitting.
  const benches = [];
  for (const u0 of [47.2, 52.2]) {
    const v = -10.2;
    // Individual dark upholstered seats in a silver beam frame.
    for (let seat = 0; seat < 4; seat++) {
      const x = u0 + 0.04 + seat * 0.64;
      box(dark, x, x + 0.58, Y0 + 0.43, Y0 + 0.48, v - 0.22, v + 0.22);
      box(dark, x, x + 0.58, Y0 + 0.50, Y0 + 0.91, v - 0.27, v - 0.22);
      box(steel, x - 0.025, x + 0.605, Y0 + 0.91, Y0 + 0.94, v - 0.28, v - 0.21);
    }
    box(steel, u0, u0 + 2.6, Y0 + 0.40, Y0 + 0.43, v - 0.24, v + 0.24);
    for (const du of [0.65, 1.3, 1.95]) {
      box(dark, u0 + du - 0.018, u0 + du + 0.018, Y0 + 0.43, Y0 + 0.91, v - 0.28, v - 0.22);
      box(dark, u0 + du - 0.018, u0 + du + 0.018, Y0 + 0.46, Y0 + 0.49, v - 0.24, v + 0.24);
    }
    for (const du of [0.15, 2.45]) box(dark, u0 + du - 0.03, u0 + du + 0.03, Y0, Y0 + 0.42, v - 0.2, v + 0.2);
    box(dark, u0 + 0.1, u0 + 2.5, Y0 + 0.1, Y0 + 0.14, v - 0.03, v + 0.03);
    benches.push(blockObb(u0, u0 + 2.6, v - 0.3, v + 0.3));
  }

  // The lobby tour shows pale turquoise glazing, yellow reveals and a large
  // academic banner above linked chairs. The span is fitted to this model.
  const display=makeCanvas(1024,192), ctx=display.getContext('2d');
  ctx.fillStyle='#133553';ctx.fillRect(0,0,1024,192);
  for(let i=0;i<16;i++){
    ctx.fillStyle=['#f4e8c7','#f4f1e6','#a7ced0'][i%3];
    const x=i*64;
    for(const y of [0,192]){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+64,y);
      ctx.lineTo(x+32,y===0?19:173);ctx.fill();
    }
  }
  ctx.font='bold 31px Arial';ctx.fillStyle='#f7d069';
  ctx.fillText('SAVEETHA ENGINEERING COLLEGE',46,73);
  ctx.font='bold 52px Arial';ctx.fillStyle='#faf9ef';
  ctx.fillText('Flexible learning',44,137);
  ctx.font='bold 78px Arial';ctx.fillStyle='#a9d8dc';ctx.fillText('SEC',804,125);
  plate(group,canvasTexture(display,{repeat:false}),7.72,1.23,50.95,3.01,-10.64,0,.17);
  const reveal=new MeshBuilder();
  for(const u of [46.82,55.08]) box(reveal,u-.18,u+.18,Y0,L.ceiling,-11.02,-10.55);
  box(walls,46.98,54.91,2.32,L.ceiling,-10.95,-10.68);
  for(let i=0;i<=6;i++)box(steel,47+i*1.315,47.04+i*1.315,Y0,2.32,-10.89,-10.81);
  const frosted=new THREE.Mesh(new THREE.BoxGeometry(7.93,2.32-Y0,.04),
    new THREE.MeshStandardMaterial({color:'#96c6c3',emissive:'#284445',roughness:.71}));
  frosted.position.set(50.965,(2.32+Y0)/2,-10.89);
  group.add(frosted);
  group.add(new THREE.Mesh(reveal.build(),new THREE.MeshStandardMaterial({color:'#d7a629',roughness:.83})));
  benches.push(blockObb(46.64,55.26,-11.02,-10.55));

  // Timber-framed glazed trophy cabinet along the lobby edge.
  const caseU = wb + 0.18, caseV0 = 7.0, caseV1 = 11.8;
  box(wood, caseU, caseU + 0.68, Y0, Y0 + 0.58, caseV0, caseV1);
  box(wood, caseU, caseU + 0.68, Y0 + 2.43, Y0 + 2.53, caseV0, caseV1);
  for (const v of [caseV0, 8.2, 9.4, 10.6, caseV1]) {
    box(wood, caseU, caseU + 0.68, Y0 + 0.58, Y0 + 2.43, v - 0.035, v + 0.035);
  }
  for (const y of [Y0 + 0.62, Y0 + 1.48]) {
    box(wood, caseU, caseU + 0.68, y, y + 0.045, caseV0, caseV1);
    for (let i = 0; i < 12; i++) {
      const v = caseV0 + .2 + i * .4;
      const height = 0.18 + (i % 3) * 0.06;
      box(dark, caseU + 0.35, caseU + 0.51, y + 0.045, y + 0.08, v - 0.075, v + 0.075);
      box(trophyGold, caseU + 0.40, caseU + 0.46, y + 0.08, y + 0.13, v - 0.025, v + 0.025);
      const cup = { cx: caseU + .43, cz: v, segments: 8 };
      ringSolid({ ...cup, rOut: .055, y0: y+.13, y1: y+height, faces: 'o' }, trophyGold);
      ringSolid({ ...cup, rIn: .055, rOut: .081, y0: y+height-.035, y1: y+height, faces: 'ot' }, trophyGold);
    }
  }
  box(glass, caseU + 0.69, caseU + 0.70, Y0 + 0.6, Y0 + 2.43, caseV0, caseV1, { faces: 'e' });

  // Structural columns carrying the drum floors above.
  const columns = [-95, -35, 35, 95].map((d) => at(9, (d * Math.PI) / 180));
  for (const [u, v] of columns) ringSolid({ rOut: 0.38, y0: Y0, y1: L.ceiling, faces: 'o', segments: 18, cx: u, cz: v, su: 1.2, sv: 1.2 }, walls);

  // Notice boards and a wall screen on the back wall.
  const notice = noticeTexture();
  for (const v of [-11.6, 10.6]) {
    box(wood, wb, wb + 0.04, Y0 + 1.05, Y0 + 2.15, v - 0.95, v + 0.95, { faces: 'tnsew' });
    plate(group, notice, 1.8, 1.0, wb + 0.045, Y0 + 1.6, v, Math.PI / 2);
  }
  box(dark, wb, wb + 0.07, Y0 + 1.45, Y0 + 2.4, 13.2 - 0.85, 13.2 + 0.85, { faces: 'tnsew' });

  // Entrance mat inside the doors.
  box(mat, 58.6, 61.2, Y0, Y0 + 0.012, -1.8, 1.8, { faces: 'tnsew' });

  // Corridor behind the lobby, through the wing to a window on the courtyard.
  box(floor, C.u0, wb, Y0 - 0.1, Y0 + 0.005, -C.half, C.half, { su: 3.2, faces: 't' });
  box(ceiling, C.u0, wb - 0.3, C.ceiling, C.ceiling + 0.02, -C.half, C.half, { su: 1.2, faces: 'b' });
  for (const s of [-1, 1]) {
    const room = s > 0 ? INTERIOR_ROOMS.classroom : INTERIOR_ROOMS.lab;
    for (const [a,b] of [[C.u0, room.door0], [room.door1, wb - 0.3]]) {
      box(walls, a, b, Y0, C.ceiling, s > 0 ? C.half : -C.half - 0.2, s > 0 ? C.half + 0.2 : -C.half);
      box(dado, a, b, Y0, Y0 + 1.15, s > 0 ? C.half - 0.012 : -C.half, s > 0 ? C.half : -C.half + 0.012, { faces: s > 0 ? 'nt' : 'st' });
      box(dark, a, b, Y0, Y0 + 0.1, s > 0 ? C.half - 0.016 : -C.half, s > 0 ? C.half : -C.half + 0.016, { faces: s > 0 ? 'nt' : 'st' });
    }
    box(walls, room.door0, room.door1, Y0 + 2.35, C.ceiling, s > 0 ? C.half : -C.half - 0.2, s > 0 ? C.half + 0.2 : -C.half);
    for (const u of [room.door0, room.door1]) box(wood, u - 0.06, u + 0.06, Y0, Y0 + 2.35, s*C.half - 0.12, s*C.half + 0.12);
    box(wood, room.door0, room.door1, Y0 + 2.3, Y0 + 2.4, s*C.half - 0.12, s*C.half + 0.12);
    for (const u of [26.4, 31.6, 36.8]) {
      if (u + 0.62 > room.door0 && u - 0.62 < room.door1) continue;
      const face = s * C.half;
      const n = s > 0 ? 'n' : 's';
      box(wood, u - 0.62, u + 0.62, Y0, Y0 + 2.3, face - s * 0.05, face, { faces: 'tew' + n });
      box(wood, u - 0.5, u + 0.5, Y0, Y0 + 2.15, face - s * 0.07, face - s * 0.05, { faces: n });
      box(dark, u + 0.05, u + 0.3, Y0 + 1.35, Y0 + 1.9, face - s * 0.075, face - s * 0.07, { faces: n });
      box(steel, u - 0.42, u - 0.3, Y0 + 1.0, Y0 + 1.03, face - s * 0.12, face - s * 0.07, { faces: 'tbew' + n });
    }
  }
  // Room fittings follow the video references; locations remain hypothetical.
  const classroom = INTERIOR_ROOMS.classroom, lab = INTERIOR_ROOMS.lab;
  const furnitureObbs = [], chair = new MeshBuilder(), laminate=new MeshBuilder();
  const daylight=new MeshBuilder(), porcelain=new MeshBuilder(), screens=new MeshBuilder();
  for (const r of [classroom, lab]) {
    box(floor, r.u0, r.u1, Y0 - 0.1, Y0 + 0.005, r.v0, r.v1, { faces: 't', su: 3.2 });
    box(ceiling, r.u0, r.u1, C.ceiling, C.ceiling + 0.02, r.v0, r.v1, { faces: 'b', su: 1.2 });
    for (const u of [r.u0, r.u1]) box(walls, u - 0.1, u + 0.1, Y0, C.ceiling, r.v0, r.v1);
    const outer = r === classroom ? r.v1 : r.v0;
    box(walls, r.u0, r.u1, Y0, C.ceiling, outer - 0.1, outer + 0.1);
    for (let u = r.u0 + 1.2; u < r.u1 - 0.5; u += 2.4) {
      for (let v = r.v0 + 1.3; v < r.v1 - 0.5; v += 2.7) box(lights, u - 0.3, u + 0.3, C.ceiling - 0.015, C.ceiling - 0.005, v - 0.3, v + 0.3, { faces: 'b' });
      box(dark, u - 0.65, u + 0.65, Y0 + 1.35, Y0 + 2.75, outer - 0.13, outer + 0.13);
      box(daylight, u - 0.60, u + 0.60, Y0 + 1.42, Y0 + 2.68, outer - 0.14, outer + 0.14);
      box(dark,u-.61,u+.61,Y0+2.36,Y0+2.39,outer-.15,outer+.15);
      box(porcelain,u-.71,u+.71,Y0+1.29,Y0+1.35,outer-.25,outer+.25);
      for(let i=-5;i<=5;i++)
        box(porcelain,u+i*.104-.009,u+i*.104+.009,Y0+1.42,Y0+2.68,outer-.144,outer+.144);
      for (const du of [-0.4, 0, 0.4]) box(dark, u + du - 0.014, u + du + 0.014, Y0 + 1.42, Y0 + 2.68, outer - 0.15, outer + 0.15);
    }
  }
  // The classroom footage shows an interior observation window beside the
  // benches; its position in this illustrative room remains approximate.
  box(wood, classroom.u1 - 0.13, classroom.u1 - 0.10, Y0 + 1.20, Y0 + 2.75, 3.3, 8.8, { faces: 'w' });
  box(daylight, classroom.u1 - 0.145, classroom.u1 - 0.13, Y0 + 1.28, Y0 + 2.67, 3.38, 8.72, { faces: 'w' });
  for (const v of [5.15, 6.95])
    box(wood, classroom.u1 - 0.16, classroom.u1 - 0.145, Y0 + 1.28, Y0 + 2.67, v - 0.025, v + 0.025, { faces: 'w' });
  // Smart classroom with whiteboard and dark bench desks.
  box(dark, classroom.u0 + 0.11, classroom.u0 + 0.16, Y0 + 1.25, Y0 + 2.75, 4, 8.2);
  box(porcelain, classroom.u0 + 0.16, classroom.u0 + 0.18, Y0 + 1.32, Y0 + 2.68, 4.08, 8.12);
  box(steel,25.67,25.82,Y0+1.26,Y0+1.3,4,8.2);
  box(dark,25.73,25.78,Y0+1.3,Y0+1.325,5.1,5.3);
  box(steel, 25.8, 26.2, C.ceiling - 0.35, C.ceiling - 0.25, 5.8, 6.2);
  for (const u of [27.0, 28.7, 30.4]) for (const v of [4.0, 6.7]) {
    box(dark, u, u + 0.62, Y0 + 0.72, Y0 + 0.78, v, v + 1.95);
    box(dark, u + 0.75, u + 1.12, Y0 + 0.44, Y0 + 0.49, v, v + 1.95);
    box(dark, u + 1.07, u + 1.12, Y0 + 0.49, Y0 + 0.93, v, v + 1.95);
    for (const z of [v + 0.12, v + 1.8]) {
      box(steel, u + 0.06, u + 0.1, Y0, Y0 + 0.72, z, z + 0.04);
      box(steel, u + 0.96, u + 1.0, Y0, Y0 + 0.44, z, z + 0.04);
    }
    furnitureObbs.push(blockObb(u, u + 1.12, v, v + 1.95));
  }
  // Lobed pale teacher table as seen in the smart-class footage.
  const topShape = new THREE.Shape();
  topShape.moveTo(-0.50, -0.65);
  topShape.bezierCurveTo(-0.82, -0.62, -0.85, -0.30, -0.61, -0.18);
  topShape.bezierCurveTo(-0.42, -0.08, -0.42, 0.08, -0.61, 0.18);
  topShape.bezierCurveTo(-0.85, 0.30, -0.82, 0.62, -0.50, 0.65);
  topShape.bezierCurveTo(-0.20, 0.68, -0.14, 0.49, 0, 0.49);
  topShape.bezierCurveTo(0.14, 0.49, 0.20, 0.68, 0.50, 0.65);
  topShape.bezierCurveTo(0.82, 0.62, 0.85, 0.30, 0.61, 0.18);
  topShape.bezierCurveTo(0.42, 0.08, 0.42, -0.08, 0.61, -0.18);
  topShape.bezierCurveTo(0.85, -0.30, 0.82, -0.62, 0.50, -0.65);
  topShape.bezierCurveTo(0.20, -0.68, 0.14, -0.49, 0, -0.49);
  topShape.bezierCurveTo(-0.14, -0.49, -0.20, -0.68, -0.50, -0.65);
  const teacherTop = new THREE.Mesh(new THREE.ExtrudeGeometry(topShape, { depth: 0.045, bevelEnabled: false, curveSegments: 6 }),
    new THREE.MeshStandardMaterial({ color: '#d3a97a', roughness: 0.48, emissive: '#392919' }));
  teacherTop.rotation.x = -Math.PI / 2;
  teacherTop.position.set(26.25, Y0 + 0.73, 8.9);
  teacherTop.scale.set(0.55, 0.8, 1);
  teacherTop.name = 'teacher-table-top';
  teacherTop.receiveShadow = true;
  group.add(teacherTop);
  furnitureObbs.push(blockObb(25.82,26.68,8.37,9.43));
  box(laminate, 26.05, 26.45, Y0, Y0 + 0.73, 8.70, 9.10);
  box(laminate, 25.91, 26.59, Y0 + 0.04, Y0 + 0.10, 8.72, 9.08);
  box(porcelain, 30.8, 32.25, Y0 + 2.66, Y0 + 2.96, 9.65, 9.88);
  box(dark, 30.92, 32.12, Y0 + 2.68, Y0 + 2.72, 9.62, 9.65);
  // Pale partitions and upholstered chairs in the computer lab footage.
  for (const u of [34.5, 37.5]) for (const v of [-8.1, -5.4]) {
    box(laminate, u, u + 1.8, Y0 + 0.73, Y0 + 0.79, v, v + 0.85);
    box(laminate,u,u+1.8,Y0+.15,Y0+1.19,v,v+.045);
    box(laminate,u+.89,u+.925,Y0+.79,Y0+1.13,v+.045,v+.75);
    for(const edge of [u,u+1.76]) box(laminate,edge,edge+.04,Y0,Y0+1.02,v,v+.84);
    for (const x of [u + 0.08, u + 1.68]) for (const z of [v + 0.08, v + 0.73]) box(steel, x, x + 0.05, Y0, Y0 + 0.73, z, z + 0.05);
    for (const x of [u + 0.25, u + 1.05]) {
      box(dark, x, x + 0.56, Y0 + 0.96, Y0 + 1.35, v + 0.12, v + 0.17);
      box(screens,x+.017,x+.543,Y0+.99,Y0+1.334,v+.17,v+.174);
      box(dark,x+.14,x+.42,Y0+.79,Y0+.81,v+.07,v+.3);
      box(dark,x-.14,x-.014,Y0+.79,Y0+1.16,v+.11,v+.54);
      box(steel,x-.115,x-.04,Y0+1.09,Y0+1.1,v+.54,v+.545);
      box(dark,x+.53,x+.59,Y0+.79,Y0+.824,v+.45,v+.56);
      box(steel, x + 0.24, x + 0.31, Y0 + 0.79, Y0 + 0.96, v + 0.13, v + 0.19);
      // Leads drop behind the monitor toward the adjacent tower.
      box(dark, x + 0.26, x + 0.278, Y0 + 0.82, Y0 + 1.02, v + 0.095, v + 0.112);
      box(dark, x - 0.07, x + 0.27, Y0 + 0.81, Y0 + 0.825, v + 0.095, v + 0.112);
      box(steel, x - 0.132, x - 0.125, Y0 + 0.88, Y0 + 1.04, v + 0.15, v + 0.19);
      box(dark, x + 0.04, x + 0.49, Y0 + 0.8, Y0 + 0.82, v + 0.40, v + 0.58);
      box(chair, x + 0.03, x + 0.51, Y0 + 0.43, Y0 + 0.49, v + 1.00, v + 1.48);
      box(chair, x + 0.03, x + 0.51, Y0 + 0.49, Y0 + 1.02, v + 1.43, v + 1.49);
      box(dark, x + 0.24, x + 0.30, Y0 + 0.08, Y0 + 0.43, v + 1.2, v + 1.26);
      box(dark,x+.02,x+.52,Y0+.045,Y0+.09,v+1.19,v+1.27);
      for (const dx of [-0.015, 0.535]) {
        box(dark, x + dx, x + dx + 0.035, Y0 + 0.46, Y0 + 0.69, v + 1.20, v + 1.24);
        box(dark, x + dx - 0.01, x + dx + 0.045, Y0 + 0.68, Y0 + 0.72, v + 1.03, v + 1.31);
      }
      for(const dx of [.04,.46]) box(dark,x+dx,x+dx+.04,Y0,Y0+.06,v+1.02,v+1.45);
    }
    furnitureObbs.push(blockObb(u, u + 1.8, v, v + 1.5));
  }
  const win = { v: 1.05, y0: 1.3, y1: 2.85 };
  const end = C.u0;
  box(walls, end - 0.2, end, Y0, C.ceiling, -C.half, -win.v);
  box(walls, end - 0.2, end, Y0, C.ceiling, win.v, C.half);
  box(walls, end - 0.2, end, Y0, win.y0, -win.v, win.v);
  box(walls, end - 0.2, end, win.y1, C.ceiling, -win.v, win.v);
  box(dado, end, end + 0.012, Y0, Y0 + 1.15, -C.half, C.half, { faces: 'e' });
  box(mullions, end - 0.12, end + 0.04, win.y0 - 0.06, win.y0, -win.v, win.v);
  box(mullions, end - 0.12, end + 0.04, win.y1, win.y1 + 0.06, -win.v, win.v);
  for (const v of [-win.v, 0, win.v]) box(mullions, end - 0.12, end + 0.04, win.y0, win.y1, v - 0.03, v + 0.03);
  box(glass, end - 0.08, end - 0.06, win.y0, win.y1, -win.v, win.v, { faces: 'e' });
  box(steel, 25.0, 25.55, Y0, Y0 + 1.35, C.half - 0.48, C.half - 0.02);
  box(dark, 25.1, 25.45, Y0 + 1.0, Y0 + 1.12, C.half - 0.5, C.half - 0.47, { faces: 's' });
  box(dark, 34.1, 34.22, Y0 + 0.95, Y0 + 1.45, -C.half + 0.02, -C.half + 0.14);

  // Recessed 600 mm LED panels in the grid ceilings.
  for (let u = D.u - 15; u <= D.u + 15; u += 3.6) {
    for (let v = -15.6; v <= 15.6; v += 3.6) {
      if (u < wb + 0.9 || Math.hypot(u - D.u, v - D.v) > L.r - 1.2) continue;
      box(lights, u - 0.29, u + 0.29, L.ceiling - 0.012, L.ceiling - 0.006, v - 0.29, v + 0.29, { faces: 'b' });
    }
  }
  for (let u = C.u0 + 1.6; u < wb - 0.6; u += 2.6) box(lights, u - 0.29, u + 0.29, C.ceiling - 0.012, C.ceiling - 0.006, -0.29, 0.29, { faces: 'b' });

  const stone = stoneTexture();
  const ceilMap = ceilingTexture();
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
  // Ceiling shadows block the sun; emissive fill stands in for the bounce
  // light and fittings that a forward renderer does not model indoors.
  const parts = [
    [chair, std({color:'#99393a',emissive:'#381416'}), 'lab-chairs', false],
    [laminate,std({color:'#ddaf78',emissive:'#57391e'}),'lab-partitions',true],
    [screens,std({color:'#1a2732',roughness:.27,emissive:'#0c151e'}),'lab-displays',false],
    [porcelain,std({color:'#f1eee7',emissive:'#686866',roughness:.36}),'room-trim',false],
    [daylight,new THREE.MeshBasicMaterial({color:'#cbdeda'}),'diffuse-window-light',false],
    [floor, std({ map: stone, roughness: 0.47, envMapIntensity: 0.075, emissive: '#3a342b', emissiveMap: stone, emissiveIntensity: 0.9 }), 'lobby-floor', false],
    [ceiling, std({ map: ceilMap, emissive: '#ffffff', emissiveMap: ceilMap, emissiveIntensity: 0.2 }), 'lobby-ceiling', true],
    [walls, std({ map: tex.paint.map, color: '#dbd0b9', emissive: '#29261f', roughness: 0.85 }), 'lobby-walls', true],
    [dado, std({ color: '#b9b4a6', emissive: '#2a2823', roughness: 0.6 }), 'corridor-dado', false],
    [wood, std({ color: '#8a5634', emissive: '#2a1a10', roughness: 0.55 }), 'lobby-wood', true],
    [trophyGold, std({ color: '#d5a93c', emissive: '#48320b', roughness: 0.28, metalness: 0.75 }), 'lobby-trophies', false],
    [steel, std({ color: '#b8bcbd', emissive: '#262829', roughness: 0.3, metalness: 0.7 }), 'lobby-steel', true],
    [dark, std({ color: '#2a2d2e', roughness: 0.4, metalness: 0.2 }), 'lobby-dark', false],
    [mullions, std({ color: '#8d9597', emissive: '#1c1e1f', roughness: 0.35, metalness: 0.6 }), 'lobby-mullions', false],
    [mat, std({ color: '#6b2a2c', emissive: '#1d0b0b', roughness: 0.95 }), 'entrance-mat', false],
    [lights, new THREE.MeshBasicMaterial({ color: '#fffbef' }), 'ceiling-lights', false],
  ];
  for (const [b, material, name, cast] of parts) {
    if (b.empty) continue;
    const m = new THREE.Mesh(b.build(), material);
    m.name = name;
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
  }
  const pane = new THREE.Mesh(glass.build(), new THREE.MeshStandardMaterial({ color: '#a9bfc2', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }));
  pane.name = 'lobby-glazing';
  pane.renderOrder = 4;
  group.add(pane);

  // Wayfinding inside: exit signs over the doors and at the corridor mouth.
  plate(group, labelTexture('CLASSROOM', '#364e61', '#ffffff'), 1.05, 0.19, 28.1, Y0 + 2.53, C.half - 0.015, Math.PI);
  plate(group, labelTexture('COMPUTER LAB', '#364e61', '#ffffff'), 1.2, 0.19, 36.8, Y0 + 2.53, -C.half + 0.015, 0);
  const exit = labelTexture('EXIT', '#1f7a3f', '#ffffff');
  plate(group, exit, 0.62, 0.2, D.u + L.glassR - 0.25, 3.3, 0, -Math.PI / 2, 0.9);
  plate(group, exit, 0.62, 0.2, wb - 0.6, C.ceiling - 0.2, 0, -Math.PI / 2, 0.9);
  plate(group, labelTexture('SAVEETHA ENGINEERING COLLEGE', '#14375c', '#ffffff'), 3.6, 0.65, wb + 0.08, Y0 + 2.75, -11.0, Math.PI / 2, 0.2);
  plate(group, labelTexture('Lifts', '#2b3134', '#f1f1ee'), 0.6, 0.19, wb + 0.03, Y0 + 2.62, -9.25, Math.PI / 2);
  plate(group, labelTexture('Stairs', '#2b3134', '#f1f1ee'), 0.6, 0.19, wb + 0.07, Y0 + 2.45, stairV, Math.PI / 2);
  plate(group, labelTexture('ADMISSIONS OFFICE', '#a3242a', '#ffffff'), 2.55, 0.31, wb + 0.08, 3.55, 0, Math.PI / 2);
  plate(group, labelTexture('Reception', '#2b3134', '#f1f1ee'), 0.9, 0.28, desk.u1 + 0.006, Y0 + 0.7, 8.5, Math.PI / 2);

  const w = (u, v) => blockToWorld(u, v);
  const obbs = [
    blockObb(wb - 0.3, wb, -24, -C.half),
    blockObb(wb - 0.3, wb, C.half, 24),
    ...[[C.u0, classroom.door0], [classroom.door1, wb]].map(([a,b]) => blockObb(a, b, C.half, C.half + 0.2)),
    ...[[C.u0, lab.door0], [lab.door1, wb]].map(([a,b]) => blockObb(a, b, -C.half - 0.2, -C.half)),
    ...[classroom, lab].flatMap(r => [blockObb(r.u0 - 0.1, r.u0 + 0.1, r.v0, r.v1), blockObb(r.u1 - 0.1, r.u1 + 0.1, r.v0, r.v1), blockObb(r.u0, r.u1, (r === classroom ? r.v1 : r.v0) - 0.1, (r === classroom ? r.v1 : r.v0) + 0.1)]),
    ...furnitureObbs,
    blockObb(C.u0 - 0.6, C.u0, -24, 24),
    blockObb(C.u0 - 0.6, wb, 23.6, 24),
    blockObb(C.u0 - 0.6, wb, -24, -23.6),
    blockObb(desk.u0 - 1.6, desk.u1 + 0.1, desk.v0 - 0.1, desk.v1 + 0.1),
    blockObb(25.0, 25.55, C.half - 0.5, C.half),
    blockObb(61.35, 61.85, -3.4, -1.68),
    blockObb(61.35, 61.85, 1.68, 3.4),
    blockObb(caseU, caseU + 0.72, caseV0, caseV1),
    ...benches,
  ];
  const circles = columns.map(([u, v]) => ({ ...w(u, v), r: 0.4 }));
  const dc = blockToWorld(D.u, D.v);
  const mid = Math.PI / 2 - BLOCK.a;
  const doorGap = Math.asin(1.72 / L.glassR);
  const half = (phiBack + 0.03 - doorGap) / 2;
  const arcs = [-1, 1].map((s) => ({ ...dc, rIn: L.glassR - 0.2, rOut: L.glassR + 0.25, mid: mid - s * (doorGap + half), half }));
  return { group, colliders: { obbs, circles, arcs } };
}
