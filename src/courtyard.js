import * as THREE from 'three';
import { MeshBuilder, box, ringSolid, cyl, radial } from './geometry.js';
import { blockToWorld } from './site.js';
import { concreteMaterial, mesh } from './materials.js';
import { GREY_COURT, REAR_COURT, buildRearCourt } from './court-rear.js';
import { courtTextures, CELL } from './court-textures.js';
import { LeafBuilder } from './court-plants.js';
import { rng } from './rng.js';

// Court #4, with the creeper huts, has the same grey galleries as the grey court.
const HUT_COURT = 1;

// Recessed corridors give the court-facing elevations a physical gallery depth.
// Their exact circuit is inferred from the views in the courtyard tour.
export function buildCourtyards(B, tex, circles) {
  const group = new THREE.Group();
  group.name = 'court-galleries';
  const structure = new MeshBuilder(), orange = new MeshBuilder();
  const back = new MeshBuilder(), glass = new MeshBuilder(), rail = new MeshBuilder();
  const planters = new MeshBuilder(), soil = new MeshBuilder();
  const fascia = new MeshBuilder(), bars = new MeshBuilder(), stone = new MeshBuilder();
  const recess = new MeshBuilder(), lawn = new MeshBuilder(), foliage = new MeshBuilder();
  const paving = new MeshBuilder(), brick = new MeshBuilder(), band = new MeshBuilder();
  const battens = new MeshBuilder(), equipment = new MeshBuilder(), vents = new MeshBuilder();
  const edging = new MeshBuilder(), earth = new MeshBuilder(), tufts = new LeafBuilder(), ct = courtTextures(), tr = rng(47);
  const put = (builder, edge, t0, t1, y0, y1, d0, d1, opts) => {
    const {axis, at, sign} = edge;
    const a = at + sign*d0, b = at + sign*d1;
    if (axis === 'u') box(builder, Math.min(a,b), Math.max(a,b), y0,y1,t0,t1, opts);
    else box(builder,t0,t1,y0,y1,Math.min(a,b),Math.max(a,b), opts);
  };
  // Anything that ends at roof height leaves out its top face. The roof cap
  // already covers it, and two faces in one plane flicker from the air.
  const roofed = (y1) => (y1 >= B.height - 1e-6 ? { faces: 'bnsew' } : undefined);
  B.courts.forEach((c, ci) => {
    if (ci === 4) {
      box(paving, c.u0, c.u1, .05, .064, c.v0, c.v1, { faces: 't', su: 4.6 });
    }
    // Full-height magenta band on the far wall of the orange court (u4 photo).
    if (ci === 4) box(band, c.u0 - .04, c.u0, 0, B.height, c.v - 2.6, c.v + 2.6, { faces: 'ewns' });
    const edges = [
      {axis:'u',at:c.u0,sign:-1,start:c.v0,end:c.v1},
      {axis:'u',at:c.u1,sign:1,start:c.v0,end:c.v1},
      {axis:'v',at:c.v0,sign:-1,start:c.u0,end:c.u1},
      {axis:'v',at:c.v1,sign:1,start:c.u0,end:c.u1},
    ];
    edges.forEach((e) => {
      const len=e.end-e.start, n=Math.max(2,Math.round(len/4.1)), pitch=len/n;
      const terracotta=ci===4 && e.axis==='u';
      const greyGallery=ci===GREY_COURT || ci===HUT_COURT;
      for(let k=0;k<B.floors;k++) {
        const y=k*B.floorH;
        put(structure,e,e.start,e.end,y,y+.23,0,2.35);
        // Leave the end of the lobby corridor clear of the gallery backing.
        const corridor=ci===4 && e.axis==='u' && e.sign===1 && k===0;
        const wall=terracotta?orange:back;
        if(greyGallery && k>0) put(fascia,e,e.start,e.end,y+.20,y+.78,-.015,.13);
        if(corridor) {
          for(const [a,b] of [[e.start,-1.6],[1.6,e.end]]) put(wall,e,a,b,y+.23,y+B.floorH-.22,2.2,2.36);
        } else put(wall,e,e.start,e.end,y+.23,y+B.floorH-.22,2.2,2.36);
        if(terracotta && k>0) put(orange,e,e.start,e.end,y+.23,y+.99,0,.15);
        put(structure,e,e.start,e.end,y+B.floorH-.28,y+B.floorH,0,2.35,roofed(y+B.floorH));
        // The tour shows linear ceiling fittings and skirting in the covered
        // passage. Their spacing along this gallery is approximate.
        const gallery = ci===GREY_COURT && e.axis==='u' && e.sign===-1 && k===1;
        if(gallery) put(fascia,e,e.start,e.end,y+.23,y+.36,2.16,2.2);
        for(let i=0;i<n;i++) {
          const a=e.start+i*pitch, b=a+pitch;
          if(gallery) {
            const mid=(a+b)/2, ceiling=y+B.floorH-.28;
            put(fascia,e,mid-.65,mid+.65,ceiling-.06,ceiling,1,1.18);
            put(battens,e,mid-.6,mid+.6,ceiling-.09,ceiling-.06,1.025,1.155);
          }
          if(!corridor || a>=1.6 || b<=-1.6) put(glass,e,a+.55,b-.55,y+.8,y+2.8,2.17,2.20);
          if(!corridor || a>=1.6 || b<=-1.6) {
            const mid=(a+b)/2;
            put(rail,e,mid-.035,mid+.035,y+.8,y+2.8,2.10,2.18);
            put(rail,e,a+.55,b-.55,y+2.28,y+2.34,2.10,2.18);
            put(structure,e,a+.48,b-.48,y+.72,y+.8,2.02,2.21);
          }
          if(k===0) continue;
          // Alternating short uprights and pale horizontal rails in the grey courtyard.
          if(ci===REAR_COURT) continue;
          if(greyGallery){
            for(let row=0;row<4;row++){
              const h=y+.78+row*.19;
              put(bars,e,a+.15,b-.15,h,h+.033,-.052,-.013);
              if(row===3) continue;
              for(let t=a+(row%2?.6:1.1);t<b-.2;t+=1)
                put(bars,e,t-.016,t+.016,h,h+.19,-.05,-.015);
            }
            continue;
          }
          // Orange-court galleries have slender horizontal rails.
          for (const h of [0.48, 0.68, 0.88, 1.08])
            put(bars,e,a+.14,b-.14,y+h,y+h+.035,-.035,.035);
          for (const t of [a+.18,b-.18])
            put(rail,e,t-.025,t+.025,y+.25,y+1.14,-.03,.03);
          // Condensers project into the court, leaving the passage open.
          if (terracotta && i%2===0) {
            const mid=(a+b)/2;
            put(equipment,e,mid-.45,mid+.45,y+1.12,y+1.83,-.46,-.08);
            put(vents,e,mid-.32,mid+.32,y+1.22,y+1.73,-.475,-.46);
            for (let h=1.27;h<1.72;h+=.09)
              put(equipment,e,mid-.29,mid+.29,y+h,y+h+.018,-.49,-.475);
          }
        }
      }
      for(let i=0;i<=n;i++) {
        const t=e.start+i*pitch;
        put(structure,e,t-.18,t+.18,0,B.height,-.18,.22,roofed(B.height));
      }
    });
    // Low red beds run alongside the grey galleries, clear of the centre.
    // The court is longer along u, so the beds run along u beside the long walls.
    if (ci===GREY_COURT) for (const w of [c.v0+.45,c.v1-.45]) {
      const bed=(b,x,y0,y1,i)=>box(b,c.u0+i,c.u1-i,y0,y1,w-x,w+x);
      bed(planters,.42,.04,.48,1.0);
      bed(rail,.44,.48,.53,1.0);
      bed(soil,.32,.53,.54,1.08);
      // Low strap leaves remain inside the existing bed footprint.
      for (let u=c.u0+1.4;u<c.u1-1.2;u+=.65) {
        for (let i = 0; i < 9; i++) {
          const a = u * 7 + i * 2.4;
          const h = .29 + (i % 4) * .07;
          const leaf = (r, y, offset) => cyl(r, a, y, u, w).addScaledVector(radial(a + Math.PI / 2), offset);
          foliage.quad([leaf(.03,.54,-.035),leaf(.03,.54,.035),leaf(.32,.54+h,.008),leaf(.32,.54+h,-.008)],
            new THREE.Vector3(-h*Math.sin(a),.29,-h*Math.cos(a)).normalize(), [[0,0],[1,0],[1,1],[0,1]]);
        }
      }
      // The 15 December ground-floor views also show occasional broad leaves
      // among the narrow planting. Exact spacing within the bed is estimated.
      for (let u=c.u0+2.3;u<c.u1-1.5;u+=3.2) {
        for (let i=0;i<5;i++) {
          const a=i*Math.PI*2/5, h=.75+(i%2)*.18;
          const p=(r,y,offset)=>cyl(r,a,y,u,w).addScaledVector(radial(a+Math.PI/2),offset);
          foliage.quad([p(.02,.54,-.025),p(.02,.54,.025),p(.24,.54+h,.13),p(.24,.54+h,-.13)],
            new THREE.Vector3(-Math.sin(a),.3,-Math.cos(a)).normalize(), [[0,0],[1,0],[1,1],[0,1]]);
        }
      }
    }
    // The rear court has its own module, with no diagonal beds.
    if (ci===REAR_COURT) return;
    // Three separate raised beds align with the existing court trees.
    const du=(c.u1-c.u0)*.24, dv=(c.v1-c.v0)*.24;
    for(const [u,v] of [[c.u-du,c.v-dv],[c.u,c.v],[c.u+du,c.v+dv]]) {
      if(ci===1||ci===2) continue; // court-middle.js builds courts 3 and 4
      const r=1.15;
      const bed={cx:u,cz:v,segments:24};
      if(ci===GREY_COURT) {
        if(u===c.u) {
          // A tapered sandstone planter on a plinth. The recessed pattern
          // approximates the relief seen in the tour, without inventing text.
          box(planters,u-1.44,u+1.44,.04,.49,v-1.44,v+1.44);
          box(rail,u-1.47,u+1.47,.49,.56,v-1.47,v+1.47);
          for(let side=0;side<4;side++){
            const a=side*Math.PI/2;
            const p=(x,y,d=0)=>new THREE.Vector3(x,y,1.02-(y-.56)*.105+d)
              .applyAxisAngle(new THREE.Vector3(0,1,0),a).add(new THREE.Vector3(u,0,v));
            const normal=new THREE.Vector3(Math.sin(a),.105,Math.cos(a)).normalize();
            const uv=[[0,0],[1,0],[1,1],[0,1]];
            stone.quad([p(-1.02,.56),p(1.02,.56),p(.873,1.96),p(-.873,1.96)],normal,uv);
            // Abstract marks suggest the relief without inventing readable text.
            const mark=(x,y,w,h)=>recess.quad([p(x-w,y,.006),p(x+w,y,.006),
              p(x+w,y+h,.006),p(x-w,y+h,.006)],normal,uv);
            for(let i=-5;i<=5;i++) for(let j=0;j<7;j++) {
              const y=.65+j*.18, x=i*(.164-j*.0025), kind=((i+6)*7+j*3)%4;
              if(kind===0) { mark(x,y,.014,.12); mark(x,y+.095,.045,.017); }
              else if(kind===1) { mark(x,y+.025,.046,.018); mark(x,y+.07,.035,.018); }
              else if(kind===2) { mark(x-.03,y,.012,.11); mark(x+.03,y,.012,.11); mark(x,y+.045,.04,.014); }
              else { mark(x,y,.025,.075); mark(x,y+.09,.013,.025); }
            }
          }
          box(rail,u-.91,u+.91,1.95,2,v-.91,v+.91);
          box(soil,u-.79,u+.79,2,2.01,v-.79,v+.79);
          // Taper the leaves around the trunk within the upper rim.
          for (let i=0; i<36; i++) {
            const a = i*2.4, h = .24 + (i%5)*.05;
            const leaf = (r,y,w) => cyl(r,a,y,u,v).addScaledVector(radial(a+Math.PI/2),w);
            foliage.quad([leaf(.32,2,-.06),leaf(.32,2,.06),leaf(.68,2+h,.012),leaf(.68,2+h,-.012)],
              new THREE.Vector3(-h*Math.sin(a),.36,-h*Math.cos(a)).normalize(), [[0,0],[1,0],[1,1],[0,1]]);
          }
          circles.push({...blockToWorld(u,v),r:1.77});
        } else {
          box(planters,u-1.65,u+1.65,.04,.52,v-1.1,v+1.1);
          box(rail,u-1.69,u+1.69,.52,.58,v-1.13,v+1.13);
          box(soil,u-1.54,u+1.54,.58,.59,v-.98,v+.98);
          circles.push({...blockToWorld(u,v),r:1.88});
        }
        continue;
      }
      if(ci===4 && u===c.u) {
        // A round lawn inside a zigzag stone edging, ringed by low purple planting.
        const up=new THREE.Vector3(0,1,0), uv=[[0,0],[1,0],[1,1],[0,1]];
        const point=(r,a,y)=>new THREE.Vector3(u+r*Math.sin(a),y,v+r*Math.cos(a));
        const wuv=(...p)=>p.map((q)=>[q.x/1.2,q.z/1.2]);
        const R=1.75;
        for(let i=0;i<48;i++) {
          const a=i*Math.PI/24, b=(i+1)*Math.PI/24, f=[point(0,a,.105),point(R,a,.105),point(R,b,.105),point(0,b,.105)];
          lawn.quad(f,up,wuv(...f));
        }
        for(let i=0;i<24;i++) {
          const a=i*Math.PI/12, b=(i+1)*Math.PI/12;
          const ra=i%2?2.18:2.45, rb=i%2?2.45:2.18;
          const ring=[point(R-.02,a,.106),point(ra-.16,a,.106),point(rb-.16,b,.106),point(R-.02,b,.106)];
          earth.quad(ring,up,uv);
          edging.quad([point(ra,a,.04),point(rb,b,.04),point(rb,b,.114),point(ra,a,.114)],radial((a+b)/2),uv);
          edging.quad([point(ra-.16,a,.114),point(ra,a,.114),point(rb,b,.114),point(rb-.16,b,.114)],up,uv);
        }
        for(let i=0;i<520;i++) {
          const rr=Math.sqrt(tr())*(R-.04), a=tr()*6.283, p=point(rr,a,.105), az=tr()*3.14, cell=CELL.tuft+Math.floor(tr()*3), k=.9+tr()*.2;
          for(let j=0;j<3;j++) tufts.card({x:p.x,y:p.y-.005,z:p.z,az:az+j*1.047,len:.07+tr()*.06,wid:.2,pitch:1.2,droop:.35+tr()*.3,cell,tint:[k,k,k*.95],base:.6,n:2});
        }
        for(let i=0;i<130;i++) {
          const rr=R+.04+tr()*.3, a=tr()*6.283, p=point(rr,a,.105), az=tr()*3.14, k=.7+tr()*.25;
          for(let j=0;j<2;j++) tufts.card({x:p.x,y:p.y-.005,z:p.z,az:az+j*1.57,len:.13+tr()*.08,wid:.26,pitch:1.0,droop:.5,cell:CELL.purple,tint:[k,k*.95,k*.9],base:.6,n:2});
        }
        circles.push({...blockToWorld(u,v),r:2.45});
        continue;
      }
      ringSolid({...bed,rIn:r-.12,rOut:r,y0:.04,y1:.53,faces:'oit',su:1.76,sv:.64},ci===4?brick:planters);
      ringSolid({...bed,rIn:r-.15,rOut:r+.035,y0:.53,y1:.6,faces:'oit'},rail);
      ringSolid({...bed,rOut:r-.12,y0:.44,y1:.45,faces:'t'},soil);
      if(ci===4) {
        // Mown grass fills each ring up to the coping.
        const up=new THREE.Vector3(0,1,0);
        for(let i=0;i<24;i++) {
          const a=i*Math.PI/12, b=(i+1)*Math.PI/12, f=[cyl(0,a,.52,u,v),cyl(r-.14,a,.52,u,v),cyl(r-.14,b,.52,u,v),cyl(0,b,.52,u,v)];
          lawn.quad(f,up,f.map((q)=>[q.x/1.5,q.z/1.5]));
        }
        for(let i=0;i<140;i++) {
          const rr=Math.sqrt(tr())*(r-.2), a=tr()*6.283, p=cyl(rr,a,.52,u,v), az=tr()*3.14, cell=CELL.tuft+Math.floor(tr()*3), k=.9+tr()*.2;
          for(let j=0;j<3;j++) tufts.card({x:p.x,y:p.y-.005,z:p.z,az:az+j*1.047,len:.07+tr()*.06,wid:.2,pitch:1.2,droop:.35,cell,tint:[k,k,k*.95],base:.6,n:2});
        }
      }
      circles.push({...blockToWorld(u,v),r:r+.035});
    }
  });
  const add=(b,color,name,paint=true)=>group.add(mesh(b.build(),concreteMaterial(tex,color,{paint}),{name}));
  group.add(mesh(paving.build(), new THREE.MeshStandardMaterial({
    map: ct?.courtPavers.map ?? tex.courtPavers ?? null, bumpMap: ct?.courtPavers.bump ?? null, bumpScale: .6, roughness: .97,
  }), { name: 'court-paving', cast: false }));
  add(structure,'#e9e7df','gallery-slabs-and-columns');
  add(back,'#aaa9a2','gallery-recesses');
  add(orange,'#c9673b','orange-court-walls');
  add(glass,'#3d4a4b','gallery-room-fronts');
  add(rail,'#343c3d','gallery-railings');
  add(planters,'#a34638','court-raised-planters');
  group.add(mesh(brick.build(), ct
    ? new THREE.MeshStandardMaterial({ map: ct.brick.map, bumpMap: ct.brick.bump, bumpScale: 1.2, roughness: .88 })
    : concreteMaterial(tex,'#d4552c',{paint:true}), { name: 'orange-brick-tree-rings' }));
  add(band,'#c4154f','court-magenta-band');
  add(soil,'#51483a','court-soil',false);
  add(earth,'#6a5742','orange-court-earth',false);
  add(fascia,'#777f87','grey-gallery-fronts');
  add(bars,'#e0ddd2','gallery-staggered-rails');
  add(stone,'#d4a877','court-sandstone',false);
  add(recess,'#805635','court-relief',false);
  group.add(mesh(lawn.build(), new THREE.MeshStandardMaterial(tex.grass ? { map: tex.grass, roughness: 1 } : { color: '#71924a', roughness: 1 }), { name: 'orange-court-garden', cast: false }));
  add(edging,'#d6ccb4','orange-court-edging',false);
  if (!tufts.empty) group.add(mesh(tufts.build(), new THREE.MeshStandardMaterial({ map: ct?.atlas ?? null, alphaTest: .4, vertexColors: true, side: THREE.DoubleSide, roughness: .9 }), { name: 'orange-court-tufts', cast: false }));
  group.add(mesh(foliage.build(), new THREE.MeshStandardMaterial({
    color: '#66834a', side: THREE.DoubleSide, roughness: .92,
  }), { name: 'court-bed-leaves', cast: false }));
  add(equipment,'#c9c9c1','court-condenser-housings');
  add(vents,'#515a59','court-condenser-vents');
  group.add(mesh(battens.build(),new THREE.MeshBasicMaterial({color:'#fff9e6'}),{
    name:'gallery-ceiling-lights',cast:false,receive:false
  }));
  for (const m of [...buildRearCourt(B, tex).children]) group.add(m);
  return group;
}
