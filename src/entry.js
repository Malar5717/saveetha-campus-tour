import * as THREE from 'three';
import { box, MeshBuilder, ringSolid } from './geometry.js';
import { mesh } from './materials.js';
import { BLOCK, COLLEGE_ENTRY as E, LOBBY } from './site.js';

// The college doors are automatic sliders, as in R44, shown open. The two
// leaves sit retracted in front of the fixed side lights, leaving a 3.3 m
// opening into the lobby.
function openSliders(entry) {
  const frames = new MeshBuilder(), trim = new MeshBuilder(), glass = new MeshBuilder(), track = new MeshBuilder();
  const width = 6.6, h = 3.37, half = width / 2, open = 1.65, doorH = 2.75;
  for (const s of [-1, 1]) {
    for (const x of [s * open, s * half]) box(frames, x - .035, x + .035, 0, doorH, -.02, .07);
    box(glass, s * open, s * half, .06, doorH - .05, .02, .03, { faces: 'ns' });
    const x0 = s > 0 ? open + .05 : -half + .1, x1 = s > 0 ? half - .1 : -open - .05;
    box(frames, x0, x1, 0, .06, .1, .16);
    box(frames, x0, x1, doorH - .06, doorH, .1, .16);
    for (const x of [x0, x1]) box(frames, x - .03, x + .03, 0, doorH, .1, .16);
    box(glass, x0, x1, .06, doorH - .06, .125, .135, { faces: 'ns' });
    box(trim, s * half - .16, s * half + .16, 0, h, -.46, .22);
  }
  box(frames, -half, half, doorH - .05, doorH + .05, -.02, .1);
  box(frames, -half, half, h - .1, h, -.02, .1);
  box(glass, -half, half, doorH + .05, h - .1, .02, .03, { faces: 'ns' });
  box(track, -half + .1, half - .1, doorH, doorH + .22, .08, .3);
  box(track, -.5, .5, doorH + .05, doorH + .1, .3, .31, { faces: 's' });
  const add = (b, o) => entry.add(mesh(b.build(), new THREE.MeshStandardMaterial({ roughness: .5, ...o }), { name: 'entry-detail', cast: false }));
  add(trim, { color: '#e9e7e2', roughness: .64, userData: { weathered: true } });
  add(frames, { color: '#a1a098', roughness: 1, metalness: 0 });
  add(track, { color: '#c9c9c3', roughness: 1, metalness: 0 });
  const pane = new THREE.Mesh(glass.build(), new THREE.MeshStandardMaterial({ color: '#9fb5b8', transparent: true, opacity: .22, roughness: 1, metalness: 0, depthWrite: false }));
  pane.renderOrder = 4;
  entry.add(pane);
  return { width, h, doorH, open };
}

// Local +Z faces the drive. The university glazed backing stands in for its
// unmodelled lobby; the college doors open onto the walkable one.
export function entryDoors(college) {
  const entry = new THREE.Group();
  entry.name = college ? 'college-entry' : 'university-entry';
  if (college) {
    collegeSign(entry, openSliders(entry));
    entranceFittings(entry);
    return entry;
  }
  const trim = new MeshBuilder(), frames = new MeshBuilder(), pulls = new MeshBuilder();
  const backing = new MeshBuilder(), strip = new MeshBuilder();
  const width = college ? 6.6 : 6.2;
  const h = college ? 3.37 : 2.88;
  const half = width / 2;
  const pitch = width / 6;
  const doorH = h - .62;
  box(backing,-half,half,0,h,-.16,0);
  for (let i=-3;i<=3;i++){
    const x=i*pitch;
    box(frames,x-.035,x+.035,0,doorH,0,.09);
    if (!(i%2)) box(frames,x-.035,x+.035,doorH,h,0,.08);
  }
  for (const y of [.07, doorH, h-.05]) box(frames,-half,half,y-.05,y+.05,0,.105);
  for(const s of [-1,1]){
    const x=s*half;
    box(trim,x-.16,x+.16,0,h,-.46,.22);
    for(const center of [-2*pitch,0,2*pitch]){
      const u=center+s*.115;
      box(pulls,u-.021,u+.021,.71,1.52,.145,.19);
      for(const y of [.79,1.44]) box(pulls,u-.02,u+.02,y,y+.04,.01,.16);
    }
  }
  for(let i=-3;i<3;i++) {
    const x=i*pitch;
    box(strip,x+.055,x+pitch-.055,1.03,1.115,.002,.008);
    box(frames,x+.035,x+pitch-.035,.08,.235,0,.025);
  }
  const add=(b,color,options={})=>entry.add(mesh(b.build(),new THREE.MeshStandardMaterial({
    color,roughness:.64,...options
  }),{name:'entry-detail',cast:false}));
  add(trim,'#e2d9c5');
  add(frames,'#a1a098',{metalness:.36});
  add(pulls,'#ded9c4',{roughness:.34,metalness:.4});
  add(backing,'#304147',{roughness:.3,metalness:.28,emissive:'#1b2423'});
  add(strip,'#a7b6ae');
  return entry;
}

function collegeSign(entry, { width, h, doorH, open }) {
  // The field view shows a printed surround on the fixed panels. Keep the
  // sliding opening clear and recreate only the colours and typography.
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  const wash = ctx.createLinearGradient(0, 0, 0, canvas.height);
  wash.addColorStop(0, '#25285d');
  wash.addColorStop(.48, '#0c5894');
  wash.addColorStop(1, '#278564');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 1536, 768);
  const warm = ctx.createLinearGradient(0, 150, 0, 768);
  warm.addColorStop(0, '#1c4179');
  warm.addColorStop(1, '#b66022');
  ctx.fillStyle = warm;
  ctx.fillRect(1152, 145, 384, 623);
  const gap = canvas.width * open * 2 / width;
  ctx.clearRect((canvas.width - gap) / 2, canvas.height * (1 - doorH / h), gap, canvas.height);
  ctx.fillStyle = '#f4f1de';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px Arial';
  ctx.fillText('Flexi Learn', 192, 235);
  ctx.font = 'bold 28px Arial';
  ctx.fillText('Modular Education', 1344, 235);
  ctx.textAlign = 'left';
  ctx.font = 'bold 51px Arial';
  ctx.fillText('SAVEETHA', 64, 60);
  ctx.fillText('ENGINEERING COLLEGE', 64, 116);
  ctx.font = 'bold 32px Arial';
  ctx.fillText('AUTONOMOUS', 895, 78);
  ctx.fillStyle = '#dcd575';
  ctx.fillRect(1180, 41, 317, 61);
  ctx.fillStyle = '#202823';
  ctx.font = 'bold 19px Arial';
  ctx.fillText('AFFILIATED TO', 1195, 64);
  ctx.font = 'bold 27px Arial';
  ctx.fillText('ANNA UNIVERSITY', 1195, 94, 286);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, h),
    new THREE.MeshStandardMaterial({ map, alphaTest: .5, roughness: .92, emissiveMap: map, emissive: '#696969' }));
  sign.position.set(0, h / 2, .33);
  entry.add(sign);
}

// Big boards cover the two white end walls of the porch (104623, 17 and 39 s).
function wallBoard(entry, canvas, side) {
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 6.2), new THREE.MeshStandardMaterial({ map, roughness: .7, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .18 }));
  board.position.set(side * 15.9, 3.7 - LOBBY.floor, BLOCK.head.notch[0] + .23 - E.originU);
  board.name = 'porch-wall-board';
  entry.add(board);
}

// The placement board. Its small print and the recruiter names cannot be read in the clip,
// so they stay as plain bars, and the portrait is left out.
function placementBoard(entry) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 1107;
  const ctx = c.getContext('2d'), text = (s, x, y, font, color = '#ffffff') => { ctx.fillStyle = color; ctx.font = font; ctx.fillText(s, x, y); };
  const wash = ctx.createLinearGradient(0, 0, 0, c.height);
  wash.addColorStop(0, '#1a1418'); wash.addColorStop(.55, '#1f1a3a'); wash.addColorStop(1, '#1c2263');
  ctx.fillStyle = wash; ctx.fillRect(0, 0, c.width, c.height);
  text('SAVEETHA', 40, 66, 'bold 46px Arial');
  text('ENGINEERING COLLEGE', 40, 104, 'bold 31px Arial');
  ctx.fillStyle = '#d9d53a'; ctx.fillRect(40, 118, 372, 10);
  text('EXCELLENCE IN PLACEMENT', 40, 202, 'bold 41px Arial', '#e8a08c');
  ctx.fillStyle = '#6d6a78'; ctx.fillRect(40, 424, 688, 3); ctx.fillRect(382, 244, 3, 352);
  for (const [value, first, second, x, y] of [['97%', 'Placement', 'Record', 40, 318], ['₹34', 'Lakhs', 'Highest Salary', 420, 318], ['₹5.36', 'Lakhs', 'Avg. Salary', 40, 502], ['652+', 'Companies', 'Visited', 420, 502]]) {
    text(value, x, y, 'bold 84px Arial', '#dfe04a');
    text(first, x, y + 38, 'bold 30px Arial');
    text(second, x, y + 72, 'bold 30px Arial');
  }
  text('TOP 10 PLACEMENTS', 176, 672, 'bold 41px Arial', '#dfe04a');
  for (let i = 0; i < 10; i++) {
    const x = 40 + Math.floor(i / 5) * 352, y = 702 + (i % 5) * 72;
    ctx.fillStyle = '#2f49a8'; ctx.fillRect(x, y, 46, 54);
    text(String(i + 1), x + (i === 9 ? 6 : 14), y + 38, 'bold 30px Arial');
    ctx.fillStyle = '#eceaf2'; ctx.fillRect(x + 54, y, 270, 54);
    ctx.fillStyle = '#8d8ba4'; ctx.fillRect(x + 72, y + 21, 104, 13); ctx.fillRect(x + 214, y + 21, 84, 13);
  }
  wallBoard(entry, c, 1);
}

// Achievement board, pots, steps and stainless rails frame the broad approach.
function entranceFittings(entry) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#191521'; ctx.fillRect(0,0,768,1024);
  ctx.fillStyle = '#faf4dd'; ctx.font = 'bold 32px Arial';
  ctx.fillText('SAVEETHA',32,54);
  ctx.font = 'bold 25px Arial'; ctx.fillText('ENGINEERING COLLEGE',32,86);
  ctx.textAlign = 'right'; ctx.fillText('COUNSELLING CODE',738,43);
  ctx.font = 'bold 48px Arial'; ctx.fillText('1216',738,92);
  ctx.textAlign = 'center'; ctx.fillStyle = '#f6d782'; ctx.font = 'bold 46px Arial';
  ctx.fillText('CENTRES OF EXCELLENCE',384,158);
  ctx.fillStyle = '#fff'; ctx.font = 'italic 34px Arial'; ctx.fillText('For Futuristic Learning',384,204);
  // The 15 December 2026 front view shows two columns of small panels.
  // The distant photograph does not make every panel legible.
  const titles = [
    'AI / ML', 'AR / VR', 'INDUSTRIAL IOT', 'ARM MICRO CONTROLLER',
    'BLOCKCHAIN', 'DRONE TECHNOLOGY', 'RENEWABLE ENERGY', 'BIG DATA ANALYTICS',
    'CHIP DESIGN', 'FULL STACK DEVELOPMENT', 'CENTRE FOR GenAI', 'MOBILE APP DEV.',
    '3D DESIGN & PRINTING', 'ELECTRIC VEHICLE', 'MEMS DESIGN', 'MICRO FLUIDICS',
  ];
  const colors = ['#272c57', '#723146', '#225773', '#523659', '#22455a', '#743047'];
  for (let i = 0; i < titles.length; i++) {
    const x = 22 + (i % 2) * 364, y = 225 + Math.floor(i / 2) * 96;
    const shade = ctx.createLinearGradient(x, y, x + 348, y + 84);
    shade.addColorStop(0, colors[i % colors.length]); shade.addColorStop(1, '#0a1021');
    ctx.fillStyle = shade; ctx.fillRect(x, y, 348, 86);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px Arial';
    ctx.fillText(titles[i], x + 174, y + 48, 320);
  }
  wallBoard(entry, c, -1);
  placementBoard(entry);
  const pots=new MeshBuilder();
  for (const x of E.potCenters) {
    const center={cx:x,cz:E.potDepth,segments:16};
    ringSolid({...center,rOut:.205,y0:0,y1:.34,faces:'ot'},pots);
    ringSolid({...center,rOut:.235,y0:.31,y1:.39,faces:'ot'},pots);
  }
  entry.add(mesh(pots.build(),new THREE.MeshStandardMaterial({color:'#ac5130',roughness:.8}),{name:'entry-pots'}));
  // Straight treads and the separate ramp meet the same raised landing.
  const stone = new THREE.MeshStandardMaterial({ color: '#a58a76', roughness: .78 });
  const treads = new MeshBuilder(), nosings = new MeshBuilder();
  box(treads, E.stepLeft, E.stepRight, -LOBBY.floor, 0, E.landingStart, E.stepStart);
  const depth = (E.outerEnd-E.stepStart)/(E.risers-1);
  for(let i=1;i<E.risers;i++){
    const end=E.stepStart+i*depth;
    const top = -i * LOBBY.floor / E.risers;
    box(treads,E.stepLeft,E.stepRight,-LOBBY.floor,top,end-depth,end);
    box(nosings,E.stepLeft,E.stepRight,top+.001,top+.004,end-.025,end, {faces:'t'});
  }
  box(treads, E.rampX0, E.stepLeft, -LOBBY.floor, 0, E.landingStart, E.landingEnd);
  entry.add(mesh(treads.build(), stone, {name:'entry-steps', cast:false}));
  entry.add(mesh(nosings.build(), new THREE.MeshStandardMaterial({color:'#796157', roughness:.8}), {name:'entry-step-edges', cast:false}));
  const rampLength = E.outerEnd - E.landingEnd;
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(E.rampX1-E.rampX0, .12, Math.hypot(rampLength, LOBBY.floor)), stone);
  ramp.rotation.x = Math.atan2(LOBBY.floor, rampLength);
  ramp.position.set((E.rampX0+E.rampX1)/2, -LOBBY.floor/2-.06/Math.cos(ramp.rotation.x), (E.landingEnd+E.outerEnd)/2);
  ramp.name = 'entry-ramp';
  ramp.receiveShadow = true;
  entry.add(ramp);
  const metal = new THREE.MeshStandardMaterial({ color: '#b8c0c1', metalness: .55, roughness: .35 });
  const bar = (a, b, radius) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 8), metal);
    m.position.copy(from).add(to).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    entry.add(m);
  };
  for (const x of [E.rampX0, E.rampX1]) {
    const rampY = z => -(z - E.landingEnd) * LOBBY.floor / rampLength;
    for (const z of [E.landingEnd, E.landingEnd+rampLength/2, E.outerEnd]) bar([x, rampY(z), z], [x, rampY(z) + .91, z], .035);
    bar([x, .91, E.landingEnd], [x, .91-LOBBY.floor, E.outerEnd], .045);
    bar([x, .58, E.landingEnd], [x, .58-LOBBY.floor, E.outerEnd], .025);
  }
}
