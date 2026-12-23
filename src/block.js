import * as THREE from 'three';
import { BLOCK, COLLEGE_ENTRY, LOBBY, blockObb, blockToWorld, galleryObbs, headSide } from './site.js';
import { MeshBuilder, cap, rect, box, footprint, loopWalls, loopBand } from './geometry.js';
import { concreteMaterial, mesh, shadeAfterDay, NIGHT } from './materials.js';
import { solarArray } from './ring.js';
import { buildDrum, frontColumns } from './drum.js';
import { entryDoors } from './entry.js';
import { buildInterior } from './interior.js';
import { buildCourtyards } from './courtyard.js';
import { GREY_COURT, REAR_COURT, rearPlanterRun } from './court-rear.js';
import { buildSmallCourts } from './court-small.js';
import { buildMiddleCourts } from './court-middle.js';

const PARAPET = 0.9;

const WALL = 0.4;

// Wall box centred on the line between two block points.
function wallObb([u0, v0], [u1, v1]) {
  const a = Math.atan2(v1 - v0, u1 - u0) + BLOCK.a;
  return { ...blockToWorld((u0 + u1) / 2, (v0 + v1) / 2), hu: Math.hypot(u1 - u0, v1 - v0) / 2, hv: WALL / 2, ux: Math.cos(a), uz: Math.sin(a) };
}

// Walls round the lobby wings and the head. A return at the notch meets the lobby
// glass, so the space behind the orange wall stays closed.
const notchReturn = (side) => {
  const { u } = BLOCK.drum, r = LOBBY.glassR, notch = BLOCK.head.notch;
  return [notch, [notch[0], Math.sqrt(r * r - (notch[0] - u) ** 2)]].map(([x, v]) => [x, side * v]);
};
function headObbs() {
  const { root } = BLOCK.head;
  const wings = BLOCK.wings.filter((w) => w.lobby);
  return [-1, 1].flatMap((side) => {
    const path = headSide(side);
    return [
      ...wings.map((w) => wallObb([w.u0, side * (w.v1 - WALL / 2)], [w.u1, side * (w.v1 - WALL / 2)])),
      wallObb([wings[0].u1, side * root[1]], [wings[0].u1, side * wings[0].v1]),
      ...path.slice(1).map((p, i) => wallObb(path[i], p)),
      wallObb(...notchReturn(side)),
    ];
  });
}

// The outer walls with the head in place of the flat end of the last wing.
function perimeterLoop(loops) {
  const rear = Math.min(...BLOCK.wings.map((w) => w.u0)), root = BLOCK.head.root[0];
  const loop = loops.find((l) => l.some((e) => e.a[0] === rear));
  const kinds = ['orange', 'orange', 'return'];
  return loop.flatMap((e) => {
    if (e.a[0] !== root || e.b[0] !== root) return [e];
    const from = Math.sign(e.a[1]), out = headSide(from), back = headSide(-from).reverse();
    return [
      ...kinds.map((kind, i) => ({ a: out[i], b: out[i + 1], kind })),
      { a: out[3], b: back[0], kind: 'join' },
      ...kinds.map((_, i) => ({ a: back[i], b: back[i + 1], kind: kinds[2 - i] })),
    ];
  });
}

// Window recesses face out from the perimeter. Each sill sits proud of the
// wall, so it casts a real shadow when seen along the side of the wing.
function wingWindows(group, loop, B) {
  const parts = [];
  for(const {a,b,kind} of loop) {
    if(kind==='join'||kind==='return') continue;
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(len<(kind==='orange'?4:2.4)) continue;
    const dx=(b[0]-a[0])/len, dz=(b[1]-a[1])/len;
    const count=Math.max(1,Math.round(len/(kind==='orange'? 3.35:3.05)));
    const pitch=len/count;
    const w=Math.min(pitch*.67,kind==='orange'?1.27:1.92);
    const h=kind==='orange'?1.48:1.68;
    for(let i=0;i<count;i++) for(let k=0;k<B.floors;k++){
      // The frontage photos show three window columns on the orange wall, each
      // set at its own height. The long white elevations retain aligned rows.
      const fromGlass = Math.abs(a[1])<Math.abs(b[1]) ? i : count-1-i;
      const drop = kind==='orange' ? [0,.5,-.45][fromGlass%3] : 0;
      const along=(i+.5)*pitch, y=k*B.floorH+1.83+drop;
      const piece=(u,v,depth,width,height,thickness,color)=>{
        const x=a[0]+dx*(along+u)+dz*depth;
        const z=a[1]+dz*(along+u)-dx*depth;
        const m=new THREE.Matrix4().makeRotationY(-Math.atan2(dz,dx));
        m.scale(new THREE.Vector3(width,height,thickness)).setPosition(x,y+v,z);
        parts.push({m,color});
      };
      const shade=(k*17+i*13)%11;
      piece(0,0,.036,w,h,.06,shade<2?'#817f71':shade<5?'#384347':'#243136');
      for(const side of [-1,1]) piece(side*w/2,0,.105,.105,h+.1,.21,'#e6dfd1');
      piece(0,h/2,.165,w+.22,.11,.34,'#eae4d7');
      piece(0,-h/2,.115,w+.2,.12,.24,'#b2ada2');
      piece(0,0,.084,.046,h,.04,'#9faaa9');
      if(kind!=='orange') piece(0,h*.26,.085,w,.04,.045,'#939e9c');
    }
  }
  const windowMat=new THREE.MeshStandardMaterial({roughness:.74});
  // Dark panes are glass. After dark a seeded share of the rooms behind them glows.
  shadeAfterDay(windowMat,(mat)=>{
    mat.onBeforeCompile=(sh)=>{
      sh.uniforms.uNight=NIGHT;
      sh.vertexShader='varying float vRoom;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vRoom = 0.;
        #if defined(USE_INSTANCING) && defined(USE_INSTANCING_COLOR)
          vec3 ip = instanceMatrix[3].xyz;
          float h = fract(sin(dot(floor(ip * .5), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float glass = step(dot(instanceColor, vec3(.3, .59, .11)), .25);
          vRoom = glass * step(.48, h) * (.55 + .45 * fract(h * 7.));
        #endif`);
      sh.fragmentShader='uniform float uNight;\nvarying float vRoom;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance += mix(vec3(1., .84, .62), vec3(.86, .92, 1.), step(.75, vRoom)) * vRoom * uNight * 2.4;`);
    };
    mat.customProgramCacheKey=()=>'room-windows';
  });
  const windows=new THREE.InstancedMesh(new THREE.BoxGeometry(),windowMat,parts.length);
  parts.forEach(({m,color},i)=>{windows.setMatrixAt(i,m); windows.setColorAt(i,new THREE.Color(color));});
  windows.name='wing-window-surrounds';
  windows.castShadow=windows.receiveShadow=true;
  group.add(windows);
}

// The block's own colliders: walls, flanks, garden rails, ramp rails, entrance
// pots and drum columns. They need no DOM, so tests check the set buildBlock uses.
export function blockColliders() {
  const B = BLOCK, D = B.drum, garden = B.courts[GREY_COURT];
  // The lobby wings hold the walkable corridor; the interior supplies its walls.
  // The wing behind the rear court is split to leave its upper gallery open.
  const obbs = B.wings.filter((w) => !w.lobby)
    .flatMap(w=>w.u1===B.courts[REAR_COURT].u0 ? galleryObbs() : [blockObb(w.u0,w.u1,w.v0,w.v1)]);
  obbs.push(...headObbs());
  for(const v of [garden.v0+.45,garden.v1-.45])
    obbs.push(blockObb(garden.u0+1,garden.u1-1,v-.42,v+.42));
  const rearRun=rearPlanterRun(B.courts[REAR_COURT]);
  obbs.push(blockObb(rearRun.u0,rearRun.u1,rearRun.v0,rearRun.v1));
  for (const x of [COLLEGE_ENTRY.rampX0,COLLEGE_ENTRY.rampX1]) {
    const v=D.v-x;
    obbs.push({ ...blockObb(COLLEGE_ENTRY.originU+COLLEGE_ENTRY.landingEnd,COLLEGE_ENTRY.originU+COLLEGE_ENTRY.outerEnd,v-.05,v+.05), maxY: .55 });
  }
  const circles=[];
  for (const x of COLLEGE_ENTRY.potCenters) {
    circles.push({ ...blockToWorld(COLLEGE_ENTRY.originU + COLLEGE_ENTRY.potDepth, -x), r: .235, maxY: .62 });
  }
  for(const [u,v] of frontColumns()) circles.push({...blockToWorld(u,v),r:.52});
  return { obbs, circles };
}

export function buildBlock(tex, quality) {
  const B = BLOCK;
  const H = B.height;
  const group = new THREE.Group();
  group.name = 'curved-block';
  group.position.set(B.x, 0, B.z);
  group.rotation.y = -B.a;

  const roof = new MeshBuilder();
  const trim = new MeshBuilder();
  const fac = { su: 12, sv: 4 * B.floorH };
  const fp = footprint(B.wings);
  const perimeter = perimeterLoop(fp.loops), courtLoops = fp.loops.filter(l=>l.every(e=>e.a[0]!==B.head.root[0]));
  wingWindows(group,perimeter,B);
  const outer = new MeshBuilder(), ends = new MeshBuilder();
  for (const side of [-1, 1]) {
    const [[u, v], [, glass]] = notchReturn(side);
    box(outer, u - WALL / 2, u + WALL / 2, 0, B.drum.ledge, Math.min(v, glass), Math.max(v, glass));
  }
  const isJoin = (k) => k === 'join';
  const isOpen = (k) => k !== 'white';
  for (const loop of [perimeter, ...courtLoops]) {
    // The courtyard elevations are constructed as recessed open galleries.
    if (loop === perimeter) loopWalls(k=>isJoin(k)?null:k==='orange'?ends:outer, loop, 0, H, fac);
    loopBand(trim, loop, H, H + PARAPET, 0.3, 0.06, { bottom: false, skip: isJoin });
    loopBand(trim, loop, 3.2, 3.75, 0, 0.14, { inner: false, skip: isOpen });
  }
  for (const c of fp.cells) cap(roof, rect(c.u0, c.u1, c.v0, c.v1), H);

  // Roof rooms seen in the drone photos, two beside the rear court and two behind the head.
  const cores = [[-18.5, -21.4, 7, 7], [-18.5, 21.4, 7, 7], [44.6, -20.6, 4, 6], [44.6, 20.6, 4, 6]];
  for (const [u, v, w, d] of cores) box(trim, u - w / 2, u + w / 2, H, H + 3.4, v - d / 2, v + d / 2, { faces: 'tnsew' });

  const panels = [];
  const nearCore = (u, v) => cores.some(([cu, cv, w, d]) => Math.abs(u - cu) < w / 2 + 1.6 && Math.abs(v - cv) < d / 2 + 1.2);
  for (const w of B.wings) {
    if (!w.solar) continue;
    for (let v = w.v0 + 1.6; v < w.v1 - 1.2; v += 1.3) {
      if ((v - w.v0 - 1.6) % 7.8 > 6.4) continue;
      for (let u = w.u0 + 2; u < w.u1 - 1.6; u += 2.05) {
        if ((u - w.u0 - 2) % 14.35 > 12.2 || nearCore(u, v)) continue;
        panels.push({ x: u, y: H + 0.32, z: v, yaw: 0 });
      }
    }
  }

  const beds=[];
  group.add(buildCourtyards(B, tex, beds, quality));
  group.add(buildSmallCourts(B, tex, quality));
  const middle = buildMiddleCourts(tex, quality);
  group.add(middle.group);
  const drum = buildDrum(B.drum, H, tex, roof);
  panels.push(...drum.panels);

  const roofMat = concreteMaterial(tex, '#a55f46', { roughness: 0.93 });
  const trimMat = concreteMaterial(tex, '#f3eee4', { paint: true });

  group.add(mesh(outer.build(),concreteMaterial(tex,'#eae8dd',{paint:true}),{name:'outer-wings'}));
  group.add(mesh(ends.build(),concreteMaterial(tex,'#c9673b',{paint:true}),{name:'terracotta-ends'}));
  group.add(mesh(roof.build(), roofMat, { name: 'roof', cast: false }));
  group.add(mesh(trim.build(), trimMat, { name: 'parapets' }));
  for (const m of drum.meshes) group.add(m);
  group.add(solarArray(panels));

  const doors=entryDoors(true);
  doors.rotation.y=Math.PI/2;
  doors.position.set(COLLEGE_ENTRY.originU,.45,B.drum.v);
  group.add(doors);
  const inside = buildInterior(tex);
  const shell = blockColliders();
  const circles=[...inside.colliders.circles,...beds,...shell.circles];
  return { group, interior: inside.group, colliders: { obbs: [...shell.obbs, ...inside.colliders.obbs, ...middle.colliders.obbs], circles, arcs: inside.colliders.arcs } };
}
