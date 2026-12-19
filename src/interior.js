import * as THREE from 'three';
import { BLOCK, LOBBY, blockObb, blockToWorld, INTERIOR_ROOMS } from './site.js';
import { MeshBuilder, ringSolid, fan, box } from './geometry.js';
import { makeCanvas, canvasTexture, rng } from './textures.js';

// The ground floor behind the college's glass drum. No plan of the inside is
// public. The glazed lobby, stone floor, reception and connecting corridor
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
      if (i % 2 === 0 && j === 0) {
        ctx.fillStyle = '#806c59';
        ctx.fillRect(i * tile + 8, j * tile + 8, tile - 16, tile - 16);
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

function veneerTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  const random = rng(619);
  ctx.fillStyle = '#905536';
  ctx.fillRect(0, 0, 512, 256);
  for (let y=0; y<256; y++) {
    ctx.strokeStyle = random() > .5 ? 'rgba(53,21,12,.2)' : 'rgba(240,165,105,.17)';
    ctx.lineWidth = .5 + random()*1.8;
    ctx.beginPath();
    for (let x=0; x<=512; x+=8) ctx.lineTo(x, y+Math.sin(x*.025+y*.03)*2+random());
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(43,19,9,.35)';
  for (let y=0; y<256; y+=48) ctx.fillRect(0, y, 512, 1);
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

// December lobby pan, from the glazed side. Recreate the lettering without
// importing the photographs or reproducing unreadable accreditation marks.
function lobbyBanner(side) {
  const c = makeCanvas(1024, 420);
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 870, 420);
  bg.addColorStop(0, side ? '#161722' : '#301d32');
  bg.addColorStop(1, side ? '#242334' : '#70152f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  const line = (text, x, y, size, width, color = '#fcf8ed') => {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px Arial';
    ctx.fillText(text, x, y, width);
  };
  if (!side) {
    ctx.fillStyle = '#a71d32';
    ctx.fillRect(650, 55, 330, 58);
    line('AUTONOMOUS', 667, 98, 40, 295);
    line('SAVEETHA', 55, 117, 95, 570);
    line('ENGINEERING COLLEGE', 55, 209, 82, 920);
    ctx.fillStyle = '#e7e1d7';
    ctx.fillRect(0, 246, 1024, 75);
    line('SAVEETHA ENGINEERING COLLEGE', 45, 297, 40, 930, '#4b3134');
    ctx.fillStyle = '#201e32';
    ctx.fillRect(0, 338, 1024, 63);
    line('INDUSTRY 5.0', 30, 382, 40, 270, '#f2d864');
    line('Ready Curriculum Imparting 21st Century Skills', 321, 380, 29, 670);
  } else {
    const lines = side > 0
      ? ['Flexi Learn', 'Learners can select', 'Subject, Faculty, Schedule', 'and Domain Electives']
      : ['AI Supercomputing', 'NVIDIA DGX H100'];
    lines.forEach((text, i) => line(text, 55, 108+i*82, i ? 55 : 74, 710, i ? '#fff' : '#f3de6d'));
    ctx.strokeStyle = '#497696';
    for (let i=0; i<8; i++) {
      ctx.beginPath();
      ctx.ellipse(868, 225, 112, 44, i*.4, 0, 2*Math.PI);
      ctx.stroke();
    }
  }
  return canvasTexture(c, {repeat:false});
}

function labelTexture(text, bg, fg) {
  const width = text.length > 20 ? 960 : 256;
  const c = makeCanvas(width, 80);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, 80);
  ctx.fillStyle = fg;
  ctx.font = 'bold 46px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width/2, 42, width-20);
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

  const ivory = new MeshBuilder();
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
  const pots = new MeshBuilder();
  const recesses = new MeshBuilder();
  const random = rng(104757);

  // Lobby: a D-shaped hall inside the glass ring, closed by a back wall.
  const outline = [];
  for (let k = 0; k <= 48; k++) outline.push(at(L.r + 0.1, -phiBack + (2 * phiBack * k) / 48));
  fan(floor, outline, Y0 + 0.005, { su: 3.2 });
  fan(ivory, outline, L.ceiling, { down: true });
  for (const r of [L.glassR-4.2, L.glassR-3.6, L.glassR-.55]) {
    const angle = Math.asin(10 / r);
    ringSolid({cx:D.u, cz:D.v, rIn:r-.22, rOut:r, y0:L.ceiling-.14, y1:L.ceiling,
      th0:thOf(angle), th1:thOf(-angle), segments:36, faces:'ibo'}, ivory);
  }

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

  // The classroom corridor remains an estimated connection behind reception.
  const vEdge = Math.sqrt(L.glassR ** 2 - (L.back - D.u) ** 2) - 0.05;
  const wb = L.back;
  for (const s of [-1, 1]) {
    const [v0, v1] = s < 0 ? [-vEdge, -C.half] : [C.half, vEdge];
    box(walls, wb - 0.3, wb, Y0, L.ceiling, v0, v1);
    box(dark, wb, wb + 0.012, Y0, Y0 + 0.12, v0, v1, { faces: 'e' });
  }
  box(wood, wb - 0.3, wb + 0.06, C.ceiling, L.ceiling, -C.half - 0.2, C.half + 0.2);
  for (const s of [-1, 1]) box(wood, wb - 0.3, wb + 0.06, Y0, C.ceiling, s * C.half - 0.1, s * C.half + 0.1);

  // The entrance pan puts reception on axis. Positive v is left when
  // entering. The passages behind the two trophy displays are not surveyed.
  const desk = L.reception;
  const fixtures = [];
  const yellow = new MeshBuilder();
  const frost = new MeshBuilder();
  const notice = noticeTexture();
  const ledge = Y0 + 3.25;
  const pier = (u, v) => {
    box(yellow, u-.32, u+.32, Y0, Y0+2.52, v-.32, v+.32);
    box(ivory, u-.32, u+.32, Y0+2.52, L.ceiling, v-.32, v+.32);
    box(steel, u-.33, u+.33, Y0, Y0+.12, v-.33, v+.33);
    fixtures.push(blockObb(u-.33, u+.33, v-.33, v+.33));
  };
  box(ivory, desk.u0, desk.u1, Y0, Y0+1.01, -desk.half, desk.half);
  box(yellow, desk.u1, desk.u1+.02, Y0+.16, Y0+.84, -desk.half+.47, desk.half-.47);
  box(steel, desk.u1, desk.u1+.03, Y0, Y0+.11, -desk.half, desk.half);
  box(ivory, desk.u0-.08, desk.u1+.07, Y0+1.01, Y0+1.07, -desk.half-.05, desk.half+.05);
  box(dark, desk.u0+.04, desk.u0+.14, Y0+1.07, Y0+1.42, 1.6, 2.22);
  const back = desk.u0 - 1.85;
  box(wood, back-.18, back, Y0, ledge, -desk.half, desk.half);
  box(ivory, back, back+.09, Y0, ledge, -.8, .17);
  box(ivory, back, back+.09, Y0, ledge, .4, .88);
  plate(group, labelTexture('SAVEETHA', '#832b2e', '#fff3bb'), .94, .33, back+.1, Y0+2.14, -.31, Math.PI/2);
  box(recesses, desk.u1+.07, desk.u1+.75, Y0+.009, Y0+.012, -4.1, 4.1);
  box(ivory, back-.2, desk.u1, ledge, ledge+.36, -10, 10);
  box(walls, back-.2, desk.u1-.08, ledge+.36, L.ceiling, -10, 10);
  const bannerBottom = ledge+.62;
  const height = L.ceiling-bannerBottom;
  for (const side of [-1, 0, 1]) {
    plate(group, lobbyBanner(side), side ? 5.9 : 6.84, height,
      desk.u1-.06, bannerBottom+height/2, side*7, Math.PI/2, .26);
  }
  box(dark, desk.u1, desk.u1+.08, ledge+.02, ledge+.54, -.4, .55);
  box(frost, desk.u1+.08, desk.u1+.09, ledge+.055, ledge+.505, -.36, .51);
  const band = makeCanvas(1024, 80);
  const trim = band.getContext('2d');
  trim.fillStyle = '#f4e8c7';
  trim.fillRect(0, 0, 1024, 80);
  for (let x=0; x<1024; x+=80) {
    trim.fillStyle = ['#9bb8b8','#e2bfa5','#aaa99e','#fff6e2'][(x/80)%4];
    trim.beginPath();
    trim.moveTo(x-32, 0);
    trim.lineTo(x+48, 0);
    trim.lineTo(x+112, 80);
    trim.lineTo(x+32, 80);
    trim.fill();
  }
  const frieze = canvasTexture(band, {repeat:false});
  plate(group, frieze, 6.82, .62, desk.u1+.01, ledge+.31, 0, Math.PI/2, .22);
  for (const side of [-1, 1]) {
    plate(group, frieze, 5.91, .62, desk.u1+.01, ledge+.31, side*7, Math.PI/2, .22);
    const hub = side*2.14;
    box(ivory, back+.76, back+.81, ledge-.33, ledge, hub-.025, hub+.025);
    ringSolid({cx:back+.785, cz:hub, rOut:.112, y0:ledge-.41, y1:ledge-.33, faces:'bo', segments:10}, ivory);
    box(ivory, back+.72, back+.85, ledge-.4, ledge-.37, hub-.67, hub+.67);
  }
  box(ivory, back+.76, back+.81, ledge-.33, ledge, -.025, .025);
  box(ivory, back+.72, back+.85, ledge-.4, ledge-.37, -.67, .67);
  const directions = makeCanvas(1024, 96);
  const ctx = directions.getContext('2d');
  const signs = ['PRINCIPAL OFFICE','CAREER ENHANCEMENT','AI / ML','CLOUD COMPUTING'];
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'center';
  signs.forEach((title, i) => {
    const width = directions.width / signs.length;
    ctx.fillStyle = ['#57698b','#b46b42','#ad285e','#288466'][i];
    ctx.fillRect(i*width, 0, width, 96);
    ctx.fillStyle = '#fff';
    ctx.fillText(title, (i+.5)*width, 46, width-12);
    ctx.fillRect(i*width, 75, width, 21);
    ctx.fillStyle = '#393851';
    ctx.fillText('\u2190', (i+.5)*width, 91);
  });
  const directory = canvasTexture(directions, { repeat: false });
  for (const side of [-1, 1]) {
    const v = side * (desk.half + .34);
    pier(desk.u1-.31, v);
    box(wood, desk.u1-.48, desk.u1-.10, Y0, Y0+2.28, v+side*.99-.53, v+side*.99+.53);
    plate(group, notice, .84, 1.02, desk.u1-.09, Y0+1.46, v+side*.99, Math.PI/2);
    fixtures.push(blockObb(desk.u1-.48, desk.u1-.09, v+side*.99-.53, v+side*.99+.53));
    // Glass-fronted bays flank the timber backdrop. Keep a cross aisle
    // behind reception for the illustrative classroom and lab connection.
    const a = side * 7.7;
    box(frost, back-.16, back, Y0, ledge, a-2.24, a+2.24);
    fixtures.push(blockObb(back-.16, back, a-2.24, a+2.24));
    for (let j=-2; j<=2; j++) {
      const z = a + j*1.11;
      box(mullions, back, back+.04, Y0, ledge, z-.025, z+.025);
    }

    const end = side * L.displayV;
    pier(back+.3, end);
    // The pan shows deep shaded returns behind the signs. Their destinations
    // are unknown, so stop the recesses at the inside of the curved shell.
    const rear = side * 13.18;
    const inner = side * 10.34;
    const from = Math.min(inner, rear), to = Math.max(inner, rear);
    box(recesses, 48.8, 55.12, Y0, L.ceiling, rear-.1, rear+.1);
    box(walls, 48.8, 49, Y0, L.ceiling, from, to);
    box(wood, 52.9, 53.04, Y0, ledge, from, to);


    for (let i=0; i<3; i++) {
      const z = inner + side * (.45+i*.88);
      box(steel, 49, 49.08, Y0, ledge, z-.04, z+.04);
      box(wood, 52.82, 52.9, Y0, ledge, z-.035, z+.035);
    }
    // The side gallery runs back from the rail to the shaded return.
    // Clip its outer edge to the glass instead of crossing the facade.
    const gallery = [[48.8, inner]];
    for (let i=0; i<=12; i++) {
      const z = inner + (rear-inner)*i/12;
      gallery.push([D.u+Math.sqrt(L.glassR**2-z**2), z]);
    }
    gallery.push([48.8, rear]);
    fan(ivory, gallery, ledge, {down:true});
    fan(ivory, gallery, ledge+.17);
    const startAngle = Math.asin(inner/L.glassR);
    const endAngle = Math.asin(rear/L.glassR);
    ringSolid({cx:D.u, cz:D.v, rIn:L.glassR-.13, rOut:L.glassR-.08,
      th0:thOf(Math.max(startAngle,endAngle)), th1:thOf(Math.min(startAngle,endAngle)),
      segments:12, y0:ledge+.17, y1:L.ceiling, faces:'i'}, recesses);
    box(lights, 50.87, 51.08, ledge-.02, ledge, end*1.13-.1, end*1.13+.1);
    fixtures.push(blockObb(48.8,55.12,rear-.1,rear+.1), blockObb(48.8,49,from,to),
      blockObb(52.9,53.04,from,to));
    for (const u of L.potRow) {
      const pot = { cx:u, cz:side*L.potV, segments:12 };
      ringSolid({ ...pot, rOut:.14, y0:Y0, y1:Y0+.24, faces:'o' }, pots);
      ringSolid({ ...pot, rOut:.16, y0:Y0+.23, y1:Y0+.28, faces:'ot' }, pots);
      fixtures.push(blockObb(u-.16,u+.16,pot.cz-.16,pot.cz+.16));
    }
    box(ivory, back, 57.3, ledge, ledge+.26, end-.53, end+.53);
    for (let i=0; i<4; i++) {
      const y = ledge+.4+i*.31;
      box(steel, back, 57.25, y, y+.035, end-.03, end+.03);
    }
    for (let u=back+.5; u<57.3; u+=1.43) {
      box(steel, u-.025, u+.025, ledge+.26, ledge+1.34, end-.03, end+.03);
    }
    const yaw = side > 0 ? Math.PI : 0;
    plate(group, directory, 7.55, .82, 53.35, ledge+.18, end-side*.54, yaw, .16);
    if (side < 0) plate(group, labelTexture('ADMISSION OFFICE', '#a62538', '#fff'),
      2.65, .52, 51.22, ledge-.54, end+.55, yaw, .24);

    // Cabinet fronts face one another across the hall, leaving a passage
    // on the reception side of each one.
    const front = end - side*.58;
    const z0 = Math.min(end, front), z1 = Math.max(end, front);
    const start = 52.65, finish = 56.95;
    box(wood, start, finish, Y0, Y0+.56, z0, z1);
    const shelves = start + 1.25;
    box(wood, start, shelves, Y0+.56, Y0+1.83, z0, z1);
    box(steel, start+.21, shelves-.21, Y0+.89, Y0+1.55, front-.03, front+.03);
    box(recesses, shelves, finish, Y0+.56, Y0+2.83, end-.035, end+.035);
    for (let j=0; j<=4; j++) {
      const u = shelves + j*(finish-shelves)/4;
      box(wood, u-.037, u+.037, Y0+.56, Y0+2.84, z0, z1);
    }
    for (let row=0; row<=4; row++) {
      const y = Y0+.56+row*.56;
      box(wood, shelves, finish, y, y+.04, z0, z1);
      if (row === 4) break;
      for (let i=0; i<8; i++) {
        const u = shelves + (i+.5)*(finish-shelves)/8;
        const z = end-side*.35;
        const height = .3 + random()*.21;
        const metal = random() < .23 ? steel : trophyGold;
        box(dark, u-.084, u+.084, y+.04, y+.1, z-.078, z+.078);
        const cup = { cx: u, cz: z, segments: 8 };
        ringSolid({ ...cup, rOut: .027, y0: y+.1, y1: y+height-.12, faces: 'o' }, metal);
        const radius = .06 + random()*.04;
        if ((i+row)%3 !== 1) {
          for (const sign of [-1,1]) {
            const x = u + sign*radius;
            box(metal, x-.035,x+.035,y+height-.04,y+height-.027,z-.01,z+.01);
            const h = x+sign*.031;
            box(metal,h-.008,h+.008,y+height-.092,y+height-.027,z-.01,z+.01);
            box(metal,x-.04,x+.04,y+height-.1,y+height-.09,z-.01,z+.01);
          }
        }
        const rim = (a,r,h) => new THREE.Vector3(u+Math.sin(a)*r,y+h,z+Math.cos(a)*r);
        for (let k=0; k<8; k++) {
          const a = k*Math.PI/4, b = (k+1)*Math.PI/4;
          const n = new THREE.Vector3(Math.sin((a+b)/2), -.45, Math.cos((a+b)/2)).normalize();
          metal.quad([rim(a,.025,height-.12),rim(b,.025,height-.12),rim(b,radius,height),rim(a,radius,height)],
            n, [[0,0],[1,0],[1,1],[0,1]]);
        }
        ringSolid({ ...cup, rIn:radius-.012, rOut:radius+.005, y0:y+height-.012, y1:y+height, faces:'ot' }, metal);
      }
    }
    for (let i=0; i<3; i++) {
      const cx = start+.21+i*.4, cz = end-side*.29;
      ringSolid({cx,cz,rOut:.042,y0:Y0+1.83,y1:Y0+2.1,faces:'o',segments:8},trophyGold);
      ringSolid({cx,cz,rOut:.105,y0:Y0+2.1,y1:Y0+2.26,faces:'otb',segments:8},trophyGold);
    }
    fixtures.push(blockObb(start-.04, finish+.04, z0-.04, z1+.04));

    // The linked chairs follow the glazed perimeter, facing inward.
    for (const offset of [4.65, 7.55]) {
      const angle = side * Math.asin(offset / (L.glassR-.9));
      const [u, z] = at(L.glassR-.9, angle);
      const part = (builder, x0, x1, h0, h1, t0, t1) => {
        const first = builder.pos.length;
        box(builder, x0, x1, h0+Y0, h1+Y0, t0, t1);
        for (let i=first; i<builder.pos.length; i+=3) {
          for (const values of [builder.pos, builder.nor]) {
            const x = values[i], t = values[i+2];
            values[i] = x*Math.cos(angle) - t*Math.sin(angle) + (values === builder.pos ? u : 0);
            values[i+2] = x*Math.sin(angle) + t*Math.cos(angle) + (values === builder.pos ? z : 0);
          }
        }
      };
      for (let i=0; i<4; i++) {
        const t = (i-1.5)*.6;
        part(dark, -.28, .21, .43, .49, t-.28, t+.28);
        part(dark, .2, .26, .47, .94, t-.28, t+.28);
        part(steel, -.22, .22, .64, .67, t-.3, t-.265);
        part(steel, -.22, -.19, .47, .65, t-.3, t-.265);
      }
      part(steel, -.07, .07, .37, .43, -1.2, 1.2);
      for (const t of [-.91,.91]) {
        part(steel, -.035, .035, 0, .42, t-.035, t+.035);
        part(steel, -.27, .25, 0, .055, t-.05, t+.05);
      }
      fixtures.push({ ...blockToWorld(u,z), hu:.3, hv:1.2, ux:Math.cos(BLOCK.a+angle), uz:Math.sin(BLOCK.a+angle) });
    }
  }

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
    furnitureObbs.push({ ...blockObb(u, u + 1.12, v, v + 1.95), maxY: Y0 + 0.93 });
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
  furnitureObbs.push({ ...blockObb(25.82,26.68,8.37,9.43), maxY: Y0 + 0.78 });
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
    furnitureObbs.push({ ...blockObb(u, u + 1.8, v, v + 1.5), maxY: Y0 + 1.35 });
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
    [pots, std({ color: '#a34d30' }), 'cabinet-planters', false],
    [recesses, std({ color: '#654636', emissive: '#362418' }), 'lobby-recesses', true],
    [yellow, std({ color: '#d3b451', emissive: '#57461e', roughness: .62 }), 'reception-panels', true],
    [ivory, std({ color: '#fff9ee', emissive: '#68625b', roughness: .6 }), 'reception-trim', true],
    [frost, std({ color: '#b6cdc3', emissive: '#59665e', roughness: .54 }), 'lobby-frosted-glass', true],
    [chair, std({color:'#99393a',emissive:'#381416'}), 'lab-chairs', false],
    [laminate,std({color:'#ddaf78',emissive:'#57391e'}),'lab-partitions',true],
    [screens,std({color:'#1a2732',roughness:.27,emissive:'#0c151e'}),'lab-displays',false],
    [porcelain,std({color:'#f1eee7',emissive:'#686866',roughness:.36}),'room-trim',false],
    [daylight,new THREE.MeshBasicMaterial({color:'#cbdeda'}),'diffuse-window-light',false],
    [floor, std({ map: stone, color: '#ffeed4', roughness: .36, envMapIntensity: .08, emissive: '#715631', emissiveMap: stone, emissiveIntensity: 0.9 }), 'lobby-floor', false],
    [ceiling, std({ map: ceilMap, emissive: '#ffffff', emissiveMap: ceilMap, emissiveIntensity: 0.2 }), 'lobby-ceiling', true],
    [walls, std({ map: tex.paint.map, color: '#dbd0b9', emissive: '#29261f', roughness: 0.85 }), 'lobby-walls', true],
    [dado, std({ color: '#b9b4a6', emissive: '#2a2823', roughness: 0.6 }), 'corridor-dado', false],
    [wood, std({ map: veneerTexture(), emissive: '#2a1a10', roughness: 0.55 }), 'lobby-wood', true],
    [trophyGold, std({ color: '#d5a93c', emissive: '#886322', roughness: 0.31, metalness: 0.56 }), 'lobby-trophies', false],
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
    blockObb(back-.18, desk.u1+.07, -desk.half-.05, desk.half+.05),
    blockObb(25.0, 25.55, C.half - 0.5, C.half),
    blockObb(61.35, 61.85, -3.4, -1.68),
    blockObb(61.35, 61.85, 1.68, 3.4),
    ...fixtures,
  ];
  const dc = blockToWorld(D.u, D.v);
  const mid = Math.PI / 2 - BLOCK.a;
  const doorGap = Math.asin(1.72 / L.glassR);
  const half = (phiBack + 0.03 - doorGap) / 2;
  const arcs = [-1, 1].map((s) => ({ ...dc, rIn: L.glassR - 0.2, rOut: L.glassR + 0.25, mid: mid - s * (doorGap + half), half }));
  return { group, colliders: { obbs, circles: [], arcs } };
}
