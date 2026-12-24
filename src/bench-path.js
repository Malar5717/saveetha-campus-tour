import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK, CROSS_DRIVE, WALK, WALK_BANDS, WALK_LIFT, blockToWorld, walkLocal, walkPoint, walkObb } from './site.js';
import { buildBenchWorks, HEAPS, BENCH_S, GRATE_S } from './bench-works.js';
import {
  canvasMap, speckle, yardEarth, wornConcrete, stripTiles, gardenSoil, wornLine, redClay, sheerNet,
  CONCRETE_TILE, STRIP_TILE, SOIL_TILE, CLAY_TILE,
} from './roadside-textures.js';

export { BENCH_S };
// Seat top about 0.45 m: a person sits with the thigh level (111523 4.0 s).
export const BENCH = { length: 2.5, depth: .68, top: .45, slab: .09 };
// The seats by the porch are shorter, on two round posts, with a clear gap between
// them (111523 0 and 5 s). Length estimated against the seat height.
export const PORCH_SEAT = { length: 1.8, posts: [-.55, .55] };

// Arc length where the yard earth stops and the garden soil starts, either side of the cross drive.
const YARD_END = walkLocal(CROSS_DRIVE.u0, CROSS_DRIVE.v0).s, GARDEN_START = walkLocal(CROSS_DRIVE.u1, CROSS_DRIVE.v0 + 1.3).s;

// Low shade net on poles. Each run is a list of [s, height] ties, w metres
// outward. The 111433 clip shows partial, bowed net 1.5 to 2 m high near the
// canteen. Round the bend one long net hangs right behind the seats, from the last
// garden seats to the orange wall (111433 11.25 and 12 s, 111523 0 to 3 s).
// Heights and tie points are estimates.
export const NET_RUNS = [
  { w: -1.5, ties: [[3, 1.5], [7.5, 1.85], [12, 1.7], [15.5, 1.9]] },
  { w: -1.5, ties: [[18, 1.7], [22.5, 1.9], [27, 1.6], [32, 1.85]] },
  { w: -2.1, ties: [[83.4, 2.15], [87.2, 1.8], [91, 1.95], [94.6, 1.8], [WALK.turn + 3, 1.95], [WALK.turn + 6.5, 1.75], [WALK.exit + 1, 1.95],
    [WALK.exit + 4.5, 1.85], [WALK.exit + 8, 2], [WALK.exit + 11.5, 1.8]] },
];

export function shadeNetGeometry() {
  const panels = [];
  for (const run of NET_RUNS) {
    for (let i = 1; i < run.ties.length; i++) {
      const [start, left] = run.ties[i - 1], [end, right] = run.ties[i];
      const panel = new THREE.PlaneGeometry(1, 1, 24, 4);
      const { position, uv } = panel.attributes;
      for (let j = 0; j < position.count; j++) {
        const t = uv.getX(j), rise = uv.getY(j);
        const s = start + (end - start) * t;
        const bow = Math.sin(Math.PI * t);
        const top = left + (right - left) * t - bow * (end - start) * .065;
        const fold = bow * (.08 * Math.sin(s * 5 + rise) - .16 * (1 - rise));
        const p = walkPoint(s, run.w - fold);
        position.setXYZ(j, p.u, .06 + (top - .06) * rise, p.v);
        uv.setX(j, (s - start) / 2.5);
      }
      panel.computeVertexNormals();
      panels.push(panel);
    }
  }
  return mergeGeometries(panels);
}

// Every board stands just behind the seats, parallel to the walk, with the print
// towards the path. Offsets from the seats are estimates.
// Red 36 LPA board: behind the second seat before the right turn. Placement
// (20 December 2026) and the female graduate (23 December 2026) come from the contributor.
export const PLACEMENT_BANNER = { s: BENCH_S.filter(s => s + BENCH.length / 2 < WALK.turn).at(-2), w: -1.15, width: 2.8, bottom: 1, height: 2.4 };
// 44 LPA highlights board: behind the first seats after the turn, towards the doors.
export const ENTRANCE_BANNER = { s: WALK.exit + 3.4, w: -1.15, width: 3.45, bottom: .88, height: 2.6 };
// Past it stand the white workshop board, in front of the two palms, and a dark
// board against the orange wall (15 December 2026, clip 111523 at 0 and 4.7 s).
export const WORKSHOP_BANNER = { s: WALK.exit + 7.7, w: -1.15, width: 2.3, bottom: 1, height: 2.3, pixels: [1024, 1024] };
export const FAR_BANNER = { s: WALK.exit + 11.2, w: -1.15, width: 2.6, bottom: 1, height: 2.4 };

// Pill shapes by hand: CanvasRenderingContext2D.roundRect is missing in Safari 15.
function pill(c, left, top, width, height, fill, r = height / 2) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(left + r, top);
  c.arcTo(left + width, top, left + width, top + height, r);
  c.arcTo(left + width, top + height, left, top + height, r);
  c.arcTo(left, top + height, left, top, r);
  c.arcTo(left, top, left + width, top, r);
  c.closePath();
  c.fill();
}

// A drawn graduate with long hair and folded arms, where the printed banner
// carries the student's photograph. No real likeness or name is used.
function achiever(c, x, base, { glow: tint = '120,160,255', jacket = '#1c1f27', lapel = '#30343f', sleeves = ['#272b35', '#2f3440'] } = {}) {
  const glow = c.createRadialGradient(x, base - 260, 40, x, base - 260, 300);
  glow.addColorStop(0, `rgba(${tint},.35)`);
  glow.addColorStop(1, `rgba(${tint},0)`);
  c.fillStyle = glow;
  c.fillRect(x - 320, base - 560, 640, 560);
  const skin = '#b27b57';
  // Long hair falls behind the shoulders, so it goes in before the jacket.
  c.fillStyle = '#17120f';
  c.beginPath();
  c.moveTo(x - 78, base - 400);
  c.bezierCurveTo(x - 100, base - 330, x - 112, base - 250, x - 96, base - 205);
  c.lineTo(x + 96, base - 205);
  c.bezierCurveTo(x + 112, base - 250, x + 100, base - 330, x + 78, base - 400);
  c.closePath();
  c.fill();
  c.fillStyle = skin;
  c.fillRect(x - 30, base - 330, 60, 60);
  // Jacket: broad shoulders tapering to the bottom edge of the board.
  c.fillStyle = jacket;
  c.beginPath();
  c.moveTo(x - 175, base);
  c.lineTo(x - 165, base - 230);
  c.quadraticCurveTo(x - 150, base - 285, x - 60, base - 295);
  c.lineTo(x + 60, base - 295);
  c.quadraticCurveTo(x + 150, base - 285, x + 165, base - 230);
  c.lineTo(x + 175, base);
  c.closePath();
  c.fill();
  // Open collar and white shirt.
  c.fillStyle = '#eef1f4';
  c.beginPath();
  c.moveTo(x - 42, base - 296);
  c.lineTo(x + 42, base - 296);
  c.lineTo(x, base - 170);
  c.closePath();
  c.fill();
  c.strokeStyle = lapel;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(x - 46, base - 292);
  c.lineTo(x - 8, base - 175);
  c.moveTo(x + 46, base - 292);
  c.lineTo(x + 8, base - 175);
  c.stroke();
  // Folded forearms across the chest, with the hands at the elbows.
  pill(c, x - 165, base - 165, 330, 70, sleeves[0]);
  pill(c, x - 150, base - 140, 300, 58, sleeves[1]);
  c.fillStyle = skin;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + s * 118, base - 132, 26, 20, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Head with long parted hair, without facial detail.
  c.fillStyle = skin;
  c.beginPath();
  c.ellipse(x, base - 380, 66, 82, 0, 0, Math.PI * 2);
  c.fill();
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + s * 64, base - 378, 12, 20, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#17120f';
  c.beginPath();
  c.ellipse(x, base - 432, 70, 40, 0, Math.PI, Math.PI * 2);
  c.fill();
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + s * 4, base - 470);
    c.bezierCurveTo(x + s * 96, base - 470, x + s * 92, base - 370, x + s * 104, base - 222);
    c.quadraticCurveTo(x + s * 80, base - 196, x + s * 62, base - 222);
    c.bezierCurveTo(x + s * 74, base - 330, x + s * 66, base - 400, x + s * 4, base - 446);
    c.closePath();
    c.fill();
  }
}

// Red placement board and offer amount confirmed by the contributor.
function placementBoard(c) {
  const { width: w, height: h } = c.canvas;
  const sky = c.createLinearGradient(0, 0, w * .4, h);
  sky.addColorStop(0, '#ff3644');
  sky.addColorStop(1, '#90051c');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,170,145,.16)';
  c.lineWidth = 26;
  for (const x of [520, 640, 760]) {
    c.beginPath();
    c.moveTo(x, h);
    c.lineTo(x + 300, 0);
    c.stroke();
  }
  achiever(c, 800, h - 34);

  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#ffffff';
  c.font = 'bold 66px Arial, sans-serif';
  c.fillText('SAVEETHA', 56, 108);
  c.fillText('ENGINEERING', 56, 178);
  c.fillText('COLLEGE', 56, 248);
  const tag = (text, x, y, fill, ink) => {
    c.font = 'bold 28px Arial, sans-serif';
    const tw = c.measureText(text).width;
    c.fillStyle = fill;
    c.fillRect(x, y - 30, tw + 24, 40);
    c.fillStyle = ink;
    c.fillText(text, x + 12, y);
  };
  tag('AUTONOMOUS', 56, 296, '#d3262e', '#ffffff');
  tag('ANNA UNIVERSITY', 56, 344, '#f5c518', '#90051c');

  c.fillStyle = '#f5a623';
  c.font = '34px Arial, sans-serif';
  c.fillText('Congratulations on securing a', 56, 414);
  c.fillStyle = '#ffffff';
  c.font = 'bold 54px Arial, sans-serif';
  c.fillText('MARQUEE OFFER', 56, 474);
  c.fillStyle = '#f5c518';
  c.font = 'bold 150px Arial, sans-serif';
  c.fillText('₹36 LPA', 48, 620);

  c.fillStyle = '#f2f2f2';
  c.fillRect(0, h - 34, w, 34);
  c.fillStyle = '#92061b';
  c.font = 'bold 20px Arial, sans-serif';
  c.fillText('Saveetha Engineering College, Thandalam', 56, h - 11);
}

// A drawn student at a laptop, where the printed banner carries a photograph.
// No real likeness or name is used.
function student(c, x, base) {
  c.fillStyle = '#c9ccd0';
  c.beginPath();
  c.moveTo(x - 190, base);
  c.quadraticCurveTo(x - 185, base - 250, x - 60, base - 270);
  c.lineTo(x + 60, base - 270);
  c.quadraticCurveTo(x + 185, base - 250, x + 190, base);
  c.closePath();
  c.fill();
  c.fillStyle = '#b98a6c';
  c.fillRect(x - 26, base - 300, 52, 40);
  c.beginPath();
  c.ellipse(x, base - 350, 58, 72, 0, 0, Math.PI * 2);
  c.fill();
  // Dark hair tied up in a bun, glasses as two thin rims.
  c.fillStyle = '#3a2620';
  c.beginPath();
  c.ellipse(x, base - 392, 64, 42, 0, Math.PI, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(x + 8, base - 446, 34, 28, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#4a3a34';
  c.lineWidth = 4;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + s * 24, base - 352, 19, 15, 0, 0, Math.PI * 2);
    c.stroke();
  }
  // Laptop lid seen from behind at the lower edge.
  pill(c, x - 150, base - 110, 300, 110, '#9ea3a8', 8);
}

// 15 December frame 6: name and a yellow affiliation strip at the top left,
// four white rounded rows on the left half and the photograph on the right.
function highlightsBoard(c) {
  const background = c.createLinearGradient(0, 0, 1024, 683);
  background.addColorStop(0, '#2b2a33');
  background.addColorStop(.6, '#5d4c4b');
  background.addColorStop(1, '#8a7466');
  c.fillStyle = background;
  c.fillRect(0, 0, 1024, 683);
  student(c, 760, 610);
  c.fillStyle = '#9da1a6';
  c.fillRect(0, 610, 1024, 73);
  c.fillStyle = '#fff';
  c.font = 'bold 40px Arial';
  c.fillText('SAVEETHA', 34, 58);
  c.fillText('ENGINEERING COLLEGE', 34, 102);
  c.fillStyle = '#f2d230';
  c.fillRect(34, 116, 470, 30);
  c.fillStyle = '#2b2a33';
  c.font = 'bold 21px Arial';
  c.fillText('AFFILIATED TO ANNA UNIVERSITY', 46, 139, 450);
  c.fillStyle = '#ffd84a';
  c.font = 'bold 44px Arial';
  c.fillText('Placement Highlights', 34, 200);
  // Printed figures in the 15 December banner, not live placement data.
  const rows = [
    ['\u20b944', 'Lakhs', 'Highest Salary', '#d8226a'],
    ['97', '%', 'Placement Record', '#1f9a5c'],
    ['\u20b95.36', 'Lakhs', 'Avg. Salary', '#2457b8'],
    ['652+', '', 'Companies Visited', '#d8222e'],
  ];
  rows.forEach(([value, unit, label, ink], i) => {
    const y = 224 + i * 96;
    pill(c, 34, y, 500, 84, '#fbfbfb', 16);
    c.fillStyle = ink;
    c.beginPath();
    c.arc(34, y + 42, 18, 0, Math.PI * 2);
    c.fill();
    c.font = 'bold 60px Arial';
    c.fillText(value, 66, y + 64, 230);
    const end = 72 + Math.min(230, c.measureText(value).width);
    c.font = 'bold 24px Arial';
    c.fillText(unit, end, y + 34);
    c.fillStyle = '#6b6f76';
    c.font = '27px Arial';
    c.fillText(label, end, y + 66, 520 - end);
  });
}

// Workshop poster supplied by the contributor on 23 December 2026. A plain
// figure and simple emblems stand in for the portrait and the official seals.
function workshopBoard(c) {
  const ink = '#1d2350', pink = '#d81b60';
  c.fillStyle = '#fdfdfe';
  c.fillRect(0, 0, 1024, 1024);
  const band = c.createLinearGradient(0, 0, 1024, 0);
  band.addColorStop(0, '#ef5a4c');
  band.addColorStop(1, '#b3205f');
  c.fillStyle = band;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(620, 0);
  c.bezierCurveTo(430, 10, 330, 62, 190, 50);
  c.quadraticCurveTo(70, 42, 0, 96);
  c.closePath();
  c.fill();
  c.fillRect(0, 1008, 1024, 16);

  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const line = (text, x, y, font, fill, width) => {
    c.font = font;
    c.fillStyle = fill;
    c.fillText(text, x, y, width);
  };
  // Head and shoulders without a face.
  c.fillStyle = '#2a2d36';
  c.beginPath();
  c.ellipse(352, 192, 62, 52, 0, Math.PI, Math.PI * 2);
  c.fill();
  c.fillStyle = '#b98a6c';
  c.beginPath();
  c.ellipse(352, 116, 28, 36, 0, 0, Math.PI * 2);
  c.fill();
  // Round state emblem and red institute badge.
  for (const [radius, fill] of [[56, '#2e8b57'], [47, '#fbf3dc'], [30, '#c98f2b']]) {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(528, 138, radius, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#c4c7d0';
  c.fillRect(606, 82, 2, 112);
  c.fillStyle = '#c62828';
  c.beginPath();
  c.ellipse(698, 122, 54, 40, 0, 0, Math.PI * 2);
  c.fill();
  line('EDII-TN', 698, 132, 'bold 26px Arial', '#ffffff', 92);
  line('Entrepreneurship', 698, 184, 'bold 17px Arial', '#c62828', 130);

  line('Entrepreneurship Development and Innovation Institute Tamil Nadu (EDII-TN)', 512, 242, 'bold 25px Arial', ink, 920);
  line('& Saveetha Engineering College (Autonomous)', 512, 274, 'bold 25px Arial', ink, 920);
  line('Under', 512, 314, 'italic 28px Georgia', '#222222');
  line('TAMILNADU YOUTH INNOVATION AND ENTREPRENEURSHIP', 512, 356, 'bold 24px Arial', ink, 860);
  line('DEVELOPMENT PROGRAMME (TNYIEDP)', 512, 386, 'bold 24px Arial', ink, 860);
  line('Organizes', 512, 426, 'italic 28px Georgia', '#222222');
  line('Two Days Innovation & Entrepreneurship Development Cell', 512, 470, 'bold 28px Arial', pink, 840);
  line('Leaders Development', 512, 568, 'bold 72px Arial', ink, 740);
  c.fillStyle = pink;
  c.beginPath();
  c.moveTo(318, 596);
  c.lineTo(736, 596);
  c.lineTo(712, 678);
  c.lineTo(294, 678);
  c.closePath();
  c.fill();
  line('Workshop', 515, 660, 'italic bold 66px Arial', '#ffffff', 370);
  // Bursts at both ends of the title.
  c.strokeStyle = pink;
  c.lineWidth = 9;
  for (const side of [-1, 1]) {
    for (const [dx, dy] of [[34, -4], [20, -30]]) {
      c.beginPath();
      c.moveTo(512 + side * 380, 512);
      c.lineTo(512 + side * (380 + dx), 512 + dy);
      c.stroke();
    }
  }
  line('Strengthen Leadership I Foster Innovation I Build Entrepreneurial Skills', 512, 724, 'bold 22px Arial', ink, 780);
  c.fillStyle = '#7c86a8';
  c.fillRect(212, 740, 600, 2);

  ['Day 1', 'Day 2', 'Venue'].forEach((text, i) => line(text, [330, 528, 740][i], 780, 'bold 21px Arial', '#222222'));
  pill(c, 158, 792, 708, 72, pink, 8);
  c.fillStyle = '#ffffff';
  c.fillRect(432, 798, 2, 60);
  c.fillRect(632, 798, 2, 60);
  pill(c, 194, 808, 44, 40, '#ffffff', 6);
  c.fillStyle = pink;
  c.fillRect(200, 820, 32, 22);
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(666, 820, 14, 0, Math.PI * 2);
  c.moveTo(653, 826);
  c.lineTo(666, 852);
  c.lineTo(679, 826);
  c.fill();
  line('17.12.2026', 330, 824, 'bold 24px Arial', '#ffffff');
  line('Virtual Mode', 330, 850, 'bold 19px Arial', '#ffffff');
  line('18.12.2026', 528, 824, 'bold 24px Arial', '#ffffff');
  line('Physical Mode', 528, 850, 'bold 19px Arial', '#ffffff');
  line('Lines Hall,', 760, 824, 'bold 24px Arial', '#ffffff');
  line('SEC', 760, 850, 'bold 24px Arial', '#ffffff');

  pill(c, 40, 894, 140, 78, '#22a63a', 14);
  line('Host', 110, 928, 'bold 21px Arial', '#ffffff');
  line('Institute', 110, 954, 'bold 21px Arial', '#ffffff');
  c.fillStyle = '#1976b8';
  c.beginPath();
  c.arc(250, 918, 24, 0, Math.PI * 2);
  c.fill();
  c.textAlign = 'left';
  line('SAVEETHA', 284, 916, 'bold 31px Arial', ink, 180);
  line('ENGINEERING COLLEGE', 284, 944, 'bold 27px Arial', ink, 326);
  c.fillStyle = '#d3262e';
  c.fillRect(474, 892, 136, 24);
  c.fillStyle = '#f5d90a';
  c.fillRect(228, 953, 382, 26);
  c.textAlign = 'center';
  line('AUTONOMOUS', 542, 911, 'bold 17px Arial', '#ffffff', 124);
  line('AFFILIATED TO ANNA UNIVERSITY', 419, 973, 'bold 19px Arial', ink, 360);
  line('25', 698, 934, 'bold 50px Arial', '#c62828');
  line('YEARS', 698, 956, 'bold 19px Arial', ink);
  line('spark', 872, 948, 'bold 62px Arial', '#26308f', 200);
  c.fillStyle = '#26308f';
  c.fillRect(800, 962, 146, 14);
}

// The dark board by the orange wall. The frame shows the college name over a yellow
// strip, pale blocks of text on the left and a long-haired woman in a pink top on the
// right. The words cannot be read. The contributor named it as the 36 LPA board
// on 23 December 2026, so it repeats the red board's offer. Layout is estimated.
function farBoard(c) {
  const { width: w, height: h } = c.canvas;
  const shade = c.createLinearGradient(0, 0, w, h);
  shade.addColorStop(0, '#14181b');
  shade.addColorStop(.55, '#252d30');
  shade.addColorStop(1, '#1a1f22');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
  achiever(c, 772, h, { glow: '150,178,176', jacket: '#b0637c', lapel: '#8d4a62', sleeves: ['#a0566f', '#aa5e77'] });

  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#dfe4e6';
  c.font = 'bold 52px Arial, sans-serif';
  c.fillText('SAVEETHA', 48, 86);
  c.font = 'bold 36px Arial, sans-serif';
  c.fillText('ENGINEERING COLLEGE', 48, 130, 430);
  c.fillStyle = '#e3bd3c';
  c.fillRect(48, 146, 430, 36);
  c.fillStyle = '#1a1f22';
  c.font = 'bold 23px Arial, sans-serif';
  c.fillText('AFFILIATED TO ANNA UNIVERSITY', 58, 172, 410);

  c.fillStyle = '#c9d0d3';
  c.font = '32px Arial, sans-serif';
  c.fillText('Congratulations on securing a', 48, 286, 430);
  pill(c, 48, 322, 430, 76, '#d5dbdd', 6);
  c.fillStyle = '#1a1f22';
  c.font = 'bold 48px Arial, sans-serif';
  c.fillText('MARQUEE OFFER', 66, 377, 394);
  pill(c, 48, 424, 430, 152, '#dccfa4', 6);
  c.fillStyle = '#1a1f22';
  c.font = 'bold 116px Arial, sans-serif';
  c.fillText('₹36 LPA', 62, 542, 402);
}

// The print faces the walk, outward across it. The board, posts and
// brace share one group so the banner stays a few draw calls.
function buildPlacementBanner(scene, obbs, b, draw) {
  const p = walkPoint(b.s, b.w), centre = blockToWorld(p.u, p.v);
  const f = walkPoint(b.s, b.w + 1), ahead = blockToWorld(f.u, f.v);
  const yaw = Math.atan2(ahead.x - centre.x, ahead.z - centre.z);
  const group = new THREE.Group();
  group.position.set(centre.x, 0, centre.z);
  group.rotation.y = yaw;
  group.name = 'placement-banner';

  const steel = new THREE.MeshStandardMaterial({ color: 0x5f6466, metalness: .55, roughness: .45 });
  const back = new THREE.MeshStandardMaterial({ color: 0x9a9c9e, roughness: .9 });
  const front = new THREE.MeshStandardMaterial({ map: canvasMap(...(b.pixels || [1024, 683]), draw), roughness: .62 });
  if (front.map) front.map.wrapS = front.map.wrapT = THREE.ClampToEdgeWrapping;
  const top = b.bottom + b.height;
  const board = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, .03), [back, back, back, back, front, back]);
  board.position.y = b.bottom + b.height / 2;
  group.add(board);
  const parts = [];
  const frame = (w, h, x, y, z = -.04) => parts.push(new THREE.BoxGeometry(w, h, .05).translate(x, y, z));
  for (const x of [-b.width / 2 - .03, b.width / 2 + .03]) frame(.07, top + .1, x, (top + .1) / 2, -.02);
  for (const y of [b.bottom - .03, top + .03]) frame(b.width + .12, .05, 0, y);
  group.add(new THREE.Mesh(mergeGeometries(parts), steel));
  group.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  scene.add(group);
  obbs.push({ x: centre.x, z: centre.z, hu: b.width / 2 + .1, hv: .1, ux: Math.cos(yaw), uz: -Math.sin(yaw) });
}

// Flat band of the walk between w0 and w1 metres outward, from arc length s0
// to s1, in world coordinates. The map repeats every `tile` metres, or runs 0 to
// 1 across the band when `span` is set. Curves use steps of up to 0.5 m.
function ribbon(s0, s1, w0, w1, y, tile, span = false) {
  const breaks = [WALK.run, WALK.turn, WALK.exit].filter(s => s0 < s && s < s1);
  const rows = [s0, ...breaks, s1];
  const stations = [];
  rows.forEach((s, i) => {
    stations.push(s);
    if (i + 1 < rows.length && s >= WALK.run) {
      const n = Math.ceil((rows[i + 1] - s) / .5);
      for (let k = 1; k < n; k++) stations.push(s + (rows[i + 1] - s) * k / n);
    }
  });
  const position = [], uv = [], index = [];
  for (const s of stations) {
    for (const w of [w0, w1]) {
      const p = walkPoint(s, w), c = blockToWorld(p.u, p.v);
      position.push(c.x, y, c.z);
      uv.push(s / tile, span ? (w - w0) / (w1 - w0) : w / tile);
    }
  }
  for (let i = 0; i + 1 < stations.length; i++) {
    const a = 2 * i;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function walkSide(w) {
  const vertices = [], indices = [];
  const count = Math.ceil(WALK.end / .5);
  for (let i = 0; i <= count; i++) {
    const s = WALK.end * i / count, p = walkPoint(s, w), c = blockToWorld(p.u, p.v);
    vertices.push(c.x, 0, c.z, c.x, WALK_LIFT, c.z);
    if (i < count) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Faded yellow and black paint covers only the road face, above the concrete footing
// (111402 14 s, 111433 12 s). Bevel and wear are estimates.
function kerbGeometry() {
  const [inner, outer] = WALK_BANDS.kerb;
  const vertices = [], colors = [], indices = [];
  const footing = new THREE.Color(0x71665a), concrete = new THREE.Color(0xb5aa96);
  for (let s = 0; s < WALK.end; s++) {
    const paint = new THREE.Color(s % 2 ? 0xb8923f : 0x57534c);
    const profile = [
      [inner, WALK_LIFT, concrete], [outer - .025, WALK_LIFT, concrete],
      [outer, WALK_LIFT - .025, concrete], [outer, .075, paint],
      [outer, .075, concrete], [outer, 0, footing],
    ];
    for (const i of [0, 1, 2, 4]) {
      const a = vertices.length / 3;
      for (const station of [s, Math.min(s + 1, WALK.end)]) {
        for (const [w, y, color] of [profile[i], profile[i + 1]]) {
          const p = walkPoint(station, w), c = blockToWorld(p.u, p.v);
          vertices.push(c.x, y, c.z);
          colors.push(color.r, color.g, color.b);
        }
      }
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function contactStrip(w0, w1, y, fadeOut) {
  const g = ribbon(0, WALK.end, w0, w1, y, 1, true);
  const colors = [];
  for (let i = 0; i < g.attributes.uv.count; i++) {
    const t = g.attributes.uv.getY(i);
    colors.push(1, 1, 1, fadeOut ? 1 - t : t);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  return g;
}

// The benches and drain grates sit on the ledge of the roadside walk. Everything
// follows the centre line in site.js, so the row bends round the garden with it.
export function buildBenchPath(scene, obbs, kerbs = []) {
  const groups = new Map();
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .88, ...extra });
  // These layers lie within centimetres of the paving, which is itself depth
  // offset. Each needs a stronger offset or it vanishes at walking angles.
  const over = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 });
  const granite = canvasMap(256, 96, speckle('#1a1a1b', ['#2b2b2c', '#222223', '#101011'], 1500, .45));
  // Polished black slabs that mirror the sky and the boards (111433 11.25 s, 111523 0 s).
  const stone = material(0xffffff, { map: granite, roughness: .22, metalness: 0, envMapIntensity: 5 });
  const rim = material(0x4a4a49, { roughness: .72 });
  const concrete = material(0xcdc8bd);
  const post = material(0xc9bfac);
  const steel = material(0x5d554d, { metalness: .2, roughness: .8, ...over(8) });
  const recess = material(0x0c0907, { roughness: 1, ...over(6) });
  const net = material(0x3d4540, { metalness: .4, roughness: .55 });
  const add = (mat, s, w, y, len, h, wid, dh = 0) => {
    if (!groups.has(mat)) groups.set(mat, []);
    const p = walkPoint(s, w);
    groups.get(mat).push({ u: p.u, v: p.v, h: p.h + dh, y, len, hgt: h, wid });
  };

  const paving = material(0xffffff, { map: wornConcrete(), roughness: .94, ...over(5) });
  const tiles = material(0xffffff, { map: stripTiles(), roughness: .92, ...over(5) });
  const soil = material(0xffffff, { map: redClay(), roughness: .98, ...over(5) });
  const bands = WALK_BANDS;
  const verge = new THREE.Mesh(ribbon(0, YARD_END, ...bands.soil, .058, CLAY_TILE), soil);
  verge.receiveShadow = true;
  scene.add(verge);
  // Bare soil covers the whole garden, from the seats back to the orange wall.
  const [tipU, tipV] = BLOCK.head.tip;
  const outline = [new THREE.Vector2(CROSS_DRIVE.u1, CROSS_DRIVE.v1), new THREE.Vector2(tipU, -tipV)];
  for (let s = WALK.end; s > GARDEN_START; s -= .5) {
    const p = walkPoint(s, bands.soil[1]);
    outline.push(new THREE.Vector2(p.u, p.v));
  }
  outline.push(new THREE.Vector2(CROSS_DRIVE.u1, walkPoint(GARDEN_START, bands.soil[1]).v));
  const bed = new THREE.ShapeGeometry(new THREE.Shape(outline)), at = bed.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i), v = at.getY(i), c = blockToWorld(u, v);
    at.setXYZ(i, c.x, .058, c.z);
    bed.attributes.uv.setXY(i, u / SOIL_TILE, v / SOIL_TILE);
  }
  bed.computeVertexNormals();
  const garden = new THREE.Mesh(bed, material(0xffffff, { map: gardenSoil(), roughness: 1, side: THREE.DoubleSide, ...over(5) }));
  garden.receiveShadow = true;
  garden.name = 'bench-garden-soil';
  scene.add(garden);
  // Open earth behind the walk, stopping short of the estimated block faces. Its
  // columns run straight back from the walk so the arc closes up to the cross drive.
  const depth = WALK.r - WALK.v - 27.7;
  const position = [], uvs = [], index = [];
  for (const [from, to] of [[0, WALK.yard], [WALK.yard, YARD_END]]) {
    const start = position.length / 3, count = Math.ceil((to - from) / 1.5);
    for (let i = 0; i <= count; i++) {
      const s = from + (to - from) * i / count, near = walkPoint(s, bands.soil[0]);
      const back = from ? -27.7 : -46.3;
      for (const [v, w] of [[back, WALK.v - WALK.r - back], [near.v, bands.soil[0]]]) {
        const c = blockToWorld(near.u, v);
        position.push(c.x, .055, c.z);
        uvs.push(s / YARD_END, 1 + w / depth);
      }
      const a = start + 2 * i;
      if (i < count) index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  ground.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  ground.setIndex(index);
  ground.computeVertexNormals();
  const yard = new THREE.Mesh(ground, material(0xffffff, {
    map: yardEarth(YARD_END, depth, HEAPS), roughness: 1, ...over(5),
  }));
  yard.receiveShadow = true;
  yard.name = 'bench-yard-earth';
  scene.add(yard);
  // Worn concrete under the seats, with a narrow tiled strip along the kerb.
  const TILED = 1.5;
  const pavers = new THREE.Mesh(ribbon(0, WALK.end, bands.ledge[0], TILED, WALK_LIFT, CONCRETE_TILE), paving);
  pavers.name = 'roadside-walk-pavers';
  const strip = new THREE.Mesh(ribbon(0, WALK.end, TILED, bands.strip[1], WALK_LIFT, STRIP_TILE), tiles);
  const line = new THREE.Mesh(ribbon(2, WALK.exit + 5, 3, 3.13, .05, 6), material(0xffffff, {
    map: wornLine(), roughness: .9, transparent: true, depthWrite: false, ...over(9),
  }));
  // The line map runs once across the paint.
  const lineUv = line.geometry.attributes.uv;
  for (let i = 0; i < lineUv.count; i++) lineUv.setY(i, i % 2);
  for (const m of [pavers, strip, line]) {
    m.receiveShadow = true;
    scene.add(m);
  }
  scene.add(new THREE.Mesh(walkSide(bands.ledge[0]), material(0xaaa397, { side: THREE.DoubleSide })));

  // Close the riser where the raised path meets the lower entrance paving.
  const [inside, outside] = [bands.ledge[0], bands.kerb[1]];
  for (const s of [.02, WALK.end - .02]) {
    add(concrete, s, (inside + outside) / 2, WALK_LIFT / 2, .04, WALK_LIFT - .002, outside - inside);
  }

  function seat(s) {
    const { depth, slab } = BENCH, porch = s > WALK.exit;
    const length = porch ? PORCH_SEAT.length : BENCH.length, top = WALK_LIFT + BENCH.top;
    add(stone, s, 0, top - slab / 2, length, slab, depth);
    for (const side of [-1, 1]) {
      add(rim, s, side * (depth / 2 - .015), top + .006, length, .012, .03);
      add(rim, s + side * (length / 2 - .015), 0, top + .006, .03, .012, depth - .06);
    }
    obbs.push({ ...walkObb(s, 0, length / 2, depth / 2), maxY: top, surface: true, seat: { canTurn: true } });
    // Three square posts round the garden, two round ones by the porch.
    for (const offset of porch ? PORCH_SEAT.posts : [-.9, 0, .9]) {
      add(porch ? post : concrete, s + offset, 0, WALK_LIFT + (BENCH.top - slab) / 2, .17, BENCH.top - slab, .17);
    }
  }
  BENCH_S.forEach(seat);

  // One long grate fills each gap in the row. Thick bars and closer
  // cross ties leave a grid of slots (111433 11.25 s). About 1.5 by 1.05 m, scaled against a seat.
  for (const s of GRATE_S) {
    add(recess, s, 0, WALK_LIFT + .001, 1.5, .009, 1.05);
    for (const side of [-1, 1]) {
      add(steel, s, side * .5, WALK_LIFT + .015, 1.5, .03, .05);
      add(steel, s + side * .725, 0, WALK_LIFT + .015, .05, .03, 1.05);
    }
    for (let i = 1; i < 10; i++) add(steel, s + (i - 5) * .145, 0, WALK_LIFT + .012, .03, .024, 1);
    for (let i = 1; i < 6; i++) add(steel, s, (i - 3) * .167, WALK_LIFT + .015, 1.44, .028, .06);
  }

  buildBenchWorks(scene, obbs);
  NET_RUNS.forEach(({ w, ties }) => {
    for (const [s, height] of ties) add(net, s, w, height / 2, .06, height, .06);
    for (let i = 1; i < ties.length; i++) {
      const a = ties[i - 1][0], b = ties[i][0];
      obbs.push(walkObb((a + b) / 2, w, (b - a) / 2, .06));
    }
  });

  const kerb = new THREE.Mesh(kerbGeometry(), material(0xffffff, { vertexColors: true }));
  kerb.name = 'roadside-kerb';
  kerb.castShadow = kerb.receiveShadow = true;
  scene.add(kerb);
  const [kIn, kOut] = bands.kerb;
  const kMid = (kIn + kOut) / 2;
  // The zones reach just above the path so stepping down counts too. The kerb is
  // longer than the centre line on the bends, so its zones are shorter and stretched to meet.
  for (const [from, to, step, stretch] of [
    [0, WALK.run, 2, 1], [WALK.run, WALK.turn, 2, (WALK.r + kMid) / WALK.r],
    [WALK.turn, WALK.exit, .7, (WALK.turnR + kMid) / WALK.turnR], [WALK.exit, WALK.end, 2, 1],
  ]) {
    const count = Math.ceil((to - from) / step), half = (to - from) / count / 2;
    for (let i = 0; i < count; i++) {
      kerbs.push({ ...walkObb(from + half * (2 * i + 1), kMid, half * stretch + .05, (kOut - kIn) / 2), maxY: WALK_LIFT + .02 });
    }
  }

  // Fade from the foot of each face onto the road and the higher soil strip.
  const road = bands.kerb[1], soilEdge = bands.ledge[0];
  const shade = mergeGeometries([
    contactStrip(road - .005, road + .16, .032, true),
    contactStrip(soilEdge - .14, soilEdge + .005, .059, false),
  ]);
  scene.add(new THREE.Mesh(shade, new THREE.MeshBasicMaterial({
    color: 0x291d12, vertexColors: true, transparent: true, opacity: .55, depthWrite: false, ...over(6),
  })));

  const up = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const box = new THREE.BoxGeometry(1, 1, 1), drum = new THREE.CylinderGeometry(.5, .5, 1, 14);
  for (const [mat, parts] of groups) {
    const mesh = new THREE.InstancedMesh(mat === post ? drum : box, mat, parts.length);
    parts.forEach((part, i) => {
      const p = blockToWorld(part.u, part.v);
      place.set(p.x, part.y, p.z);
      scale.set(part.len, part.hgt, part.wid);
      rotation.setFromAxisAngle(up, -(BLOCK.a + part.h));
      matrix.compose(place, rotation, scale);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const mesh = new THREE.Mesh(shadeNetGeometry(), material(0xffffff, {
    map: sheerNet(), side: THREE.DoubleSide, transparent: true, depthWrite: false,
  }));
  mesh.rotation.y = -BLOCK.a;
  mesh.position.set(BLOCK.x, 0, BLOCK.z);
  mesh.receiveShadow = true;
  scene.add(mesh);
  buildPlacementBanner(scene, obbs, ENTRANCE_BANNER, highlightsBoard);
  buildPlacementBanner(scene, obbs, WORKSHOP_BANNER, workshopBoard);
  buildPlacementBanner(scene, obbs, FAR_BANNER, farBoard);
  buildPlacementBanner(scene, obbs, PLACEMENT_BANNER, placementBoard);
}
