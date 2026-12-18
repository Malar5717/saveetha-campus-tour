import * as THREE from 'three';
import { MeshBuilder, box, ringSolid, radial, cyl } from './geometry.js';
import { blockToWorld } from './site.js';
import { concreteMaterial, mesh } from './materials.js';
import { GREY_COURT, REAR_COURT, buildRearCourt } from './court-rear.js';
import { rng } from './rng.js';
import {
  paverTexture, contactTexture, streakTexture, redPaintTexture, carvedStoneTextures, soilTexture,
  contactQuad, contactRing, streakBand, blobQuad, decalMaterial, FrondBuilder, arecaClump, broadleafClump, stemGeometry,
} from './court-weather.js';
import { courtTextures, CELL } from './court-textures.js';
import { LeafBuilder } from './court-plants.js';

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
  const lawn = new MeshBuilder(), coping = new MeshBuilder(), greyPaving = new MeshBuilder();
  const contact = new MeshBuilder(), pools = new MeshBuilder(), streaks = new MeshBuilder(), fronds = new FrondBuilder(), stems = [];
  const paving = new MeshBuilder(), brick = new MeshBuilder(), band = new MeshBuilder();
  const battens = new MeshBuilder(), equipment = new MeshBuilder(), vents = new MeshBuilder();
  const edging = new MeshBuilder(), granite = new MeshBuilder(), tufts = new LeafBuilder(), ct = courtTextures(), tr = rng(47);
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
        if(ci===GREY_COURT) blobQuad(pools,e.axis==='u'?e.at-e.sign*.2:t,e.axis==='u'?t:e.at-e.sign*.2,1.1);
      }
    });
    if (ci===GREY_COURT) {
      box(greyPaving, c.u0, c.u1, .05, .064, c.v0, c.v1, { faces: 't', su: 2.4 });
      // Dirt gathers where the floor meets the galleries and where it meets the beds.
      for (const [dark, rect] of [['u0',{u0:c.u0,u1:c.u0+.9,v0:c.v0,v1:c.v1}],['u1',{u0:c.u1-.9,u1:c.u1,v0:c.v0,v1:c.v1}],
        ['v0',{u0:c.u0,u1:c.u1,v0:c.v0,v1:c.v0+.9}],['v1',{u0:c.u0,u1:c.u1,v0:c.v1-.9,v1:c.v1}]]) contactQuad(contact, { ...rect, dark, y: .068 });
      // Rain runs down the grey fascia and slab edges of the upper floors.
      for (const e of edges) for (let k=1;k<B.floors;k++) streakBand(streaks,e,e.start,e.end,k*B.floorH,k*B.floorH+.78,.03);
    }
    // Low red beds run alongside the grey galleries, clear of the centre.
    // The court is longer along u, so the beds run along u beside the long walls.
    if (ci===GREY_COURT) for (const w of [c.v0+.45,c.v1-.45]) {
      const bed=(b,x,y0,y1,i,opts)=>box(b,c.u0+i,c.u1-i,y0,y1,w-x,w+x,opts);
      bed(planters,.42,.04,.48,1.0,{su:1.6});
      bed(coping,.44,.48,.53,1.0);
      bed(soil,.32,.53,.54,1.08,{su:1.2});
      contactRing(contact,{u0:c.u0+1,u1:c.u1-1,v0:w-.42,v1:w+.42},.45,.068);
      // Areca palms and broad-leaf plants alternate along the bed, as in the 15 December views.
      const r=rng(Math.round(w*10));
      for (let u=c.u0+1.6;u<c.u1-1.2;u+=1.3+r()*.5) {
        const z=w+(r()-.5)*.16;
        if (r()<.45) arecaClump(fronds,stems,u,.53,z,1.6+r()*1.2,r,{spread:.5});
        else broadleafClump(fronds,u,.53,z,.8+r()*.45,r);
        broadleafClump(fronds,u+.8+r()*.3,.53,w+(r()-.5)*.2,.4+r()*.25,r,{tone:.9});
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
          // A tapered sandstone planter on a dark granite-topped red plinth. The carved
          // script on the sides is an abstract texture, not readable text.
          box(planters,u-1.44,u+1.44,.04,.49,v-1.44,v+1.44,{su:1.6});
          box(coping,u-1.47,u+1.47,.49,.56,v-1.47,v+1.47);
          contactRing(contact,{u0:u-1.47,u1:u+1.47,v0:v-1.47,v1:v+1.47},.55,.068);
          for(let side=0;side<4;side++){
            const a=side*Math.PI/2;
            const p=(x,y,d=0)=>new THREE.Vector3(x,y,1.02-(y-.56)*.105+d)
              .applyAxisAngle(new THREE.Vector3(0,1,0),a).add(new THREE.Vector3(u,0,v));
            const normal=new THREE.Vector3(Math.sin(a),.105,Math.cos(a)).normalize();
            stone.quad([p(-1.02,.56),p(1.02,.56),p(.873,1.96),p(-.873,1.96)],normal,[[0,0],[1,0],[1,1],[0,1]]);
          }
          box(coping,u-.91,u+.91,1.95,2,v-.91,v+.91);
          box(soil,u-.79,u+.79,2,2.01,v-.79,v+.79,{su:1.2});
          // Plants overflow the top rim.
          const rp=rng(77);
          for (let i=0;i<7;i++) {
            const a=i*Math.PI*2/7+rp();
            broadleafClump(fronds,u+Math.sin(a)*.5,2,v+Math.cos(a)*.5,.7+rp()*.35,rp);
          }
          arecaClump(fronds,stems,u,2,v,1.3,rp,{spread:.6});
          circles.push({...blockToWorld(u,v),r:1.77});
        } else {
          box(planters,u-1.65,u+1.65,.04,.52,v-1.1,v+1.1,{su:1.6});
          box(coping,u-1.69,u+1.69,.52,.58,v-1.13,v+1.13);
          box(soil,u-1.54,u+1.54,.58,.59,v-.98,v+.98,{su:1.2});
          contactRing(contact,{u0:u-1.69,u1:u+1.69,v0:v-1.13,v1:v+1.13},.5,.068);
          const rb=rng(Math.round(u*13));
          for (let i=0;i<6;i++) broadleafClump(fronds,u+(rb()-.5)*2.4,.58,v+(rb()-.5)*1.5,.6+rb()*.5,rb);
          for (const du of [-.9,.9]) arecaClump(fronds,stems,u+du,.58,v+(rb()-.5)*.8,1.5+rb(),rb,{spread:.6});
          circles.push({...blockToWorld(u,v),r:1.88});
        }
        continue;
      }
      if(ci===4 && u===c.u) {
        // A flat mown lawn in a zigzag, bordered by a wide cream concrete strip.
        const up=new THREE.Vector3(0,1,0), uv=[[0,0],[1,0],[1,1],[0,1]];
        const point=(r,a,y)=>new THREE.Vector3(u+r*Math.sin(a),y,v+r*Math.cos(a));
        const wuv=(...p)=>p.map((q)=>[q.x/1.2,q.z/1.2]);
        const W=.25;
        for(let i=0;i<24;i++) {
          const a=i*Math.PI/12, b=(i+1)*Math.PI/12;
          const ra=i%2?2.18:2.45, rb=i%2?2.45:2.18;
          const f=[point(0,a,.105),point(ra-W,a,.105),point(rb-W,b,.105),point(0,b,.105)];
          lawn.quad(f,up,wuv(...f));
          edging.quad([point(ra,a,.04),point(rb,b,.04),point(rb,b,.125),point(ra,a,.125)],radial((a+b)/2),uv);
          edging.quad([point(ra-W,a,.125),point(ra,a,.125),point(rb,b,.125),point(rb-W,b,.125)],up,uv);
          edging.quad([point(ra-W,a,.105),point(rb-W,b,.105),point(rb-W,b,.125),point(ra-W,a,.125)],radial((a+b)/2).negate(),uv);
          for(let k=0;k<4;k++) {
            const t=(k+tr()*.8)/4, rr=ra+(rb-ra)*t-W-.04, an=a+(b-a)*t, p=point(rr,an,.105), cell=CELL.tuft+Math.floor(tr()*3);
            tufts.card({x:p.x,y:p.y-.004,z:p.z,az:tr()*3.14,len:.05+tr()*.03,wid:.14,pitch:1.1,droop:.4,cell,tint:[1,1,.95],base:.65,n:2});
          }
        }
        circles.push({...blockToWorld(u,v),r:2.45});
        continue;
      }
      ringSolid({...bed,rIn:r-.12,rOut:r,y0:.04,y1:.53,faces:'oit',su:1.76,sv:.64},ci===4?brick:planters);
      ringSolid({...bed,rIn:r-.15,rOut:r+.035,y0:.53,y1:.6,faces:'oit'},ci===4?granite:rail);
      ringSolid({...bed,rOut:r-.12,y0:.44,y1:.45,faces:'t'},soil);
      if(ci===4) {
        // Mown grass fills each ring up to the coping.
        const up=new THREE.Vector3(0,1,0);
        for(let i=0;i<24;i++) {
          const a=i*Math.PI/12, b=(i+1)*Math.PI/12, f=[cyl(0,a,.575,u,v),cyl(r-.14,a,.575,u,v),cyl(r-.14,b,.575,u,v),cyl(0,b,.575,u,v)];
          lawn.quad(f,up,f.map((q)=>[q.x/1.2,q.z/1.2]));
        }
        for(let i=0;i<14;i++) {
          const a=i*.45, p=cyl(r-.2,a,.575,u,v), cell=CELL.tuft+i%3;
          tufts.card({x:p.x,y:p.y-.004,z:p.z,az:a+1.5,len:.06,wid:.16,pitch:1.1,droop:.4,cell,tint:[1,1,.95],base:.65,n:2});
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
  group.add(mesh(planters.build(), new THREE.MeshStandardMaterial({ map: redPaintTexture(), roughness: .5 }), { name: 'court-raised-planters' }));
  group.add(mesh(coping.build(), new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: .38, metalness: 0 }), { name: 'court-bed-coping' }));
  group.add(mesh(brick.build(), ct
    ? new THREE.MeshStandardMaterial({ map: ct.brick.map, bumpMap: ct.brick.bump, bumpScale: 1.2, roughness: .88 })
    : concreteMaterial(tex,'#d4552c',{paint:true}), { name: 'orange-brick-tree-rings' }));
  add(band,'#c4154f','court-magenta-band');
  group.add(mesh(soil.build(), new THREE.MeshStandardMaterial({ map: soilTexture(), roughness: 1 }), { name: 'court-soil', cast: false }));
  add(fascia,'#777f87','grey-gallery-fronts');
  add(bars,'#e0ddd2','gallery-staggered-rails');
  const carved = carvedStoneTextures();
  group.add(mesh(stone.build(), new THREE.MeshStandardMaterial({ map: carved.map, bumpMap: carved.bump, bumpScale: 1.4, roughness: .92 }), { name: 'court-sandstone' }));
  group.add(mesh(greyPaving.build(), new THREE.MeshStandardMaterial({
    map: paverTexture({ seed: 21, base: [240, 208, 192], tone: .05, dirt: .1, joint: '#b4a498', jointDirt: .12 }), roughness: .94,
  }), { name: 'grey-court-paving', cast: false }));
  group.add(mesh(fronds.build(), new THREE.MeshStandardMaterial({
    map: tex.frond, alphaTest: .31, side: THREE.DoubleSide, vertexColors: true, roughness: .75, envMapIntensity: .5,
  }), { name: 'court-bed-plants', cast: false }));
  group.add(mesh(stemGeometry(stems), new THREE.MeshStandardMaterial({ color: '#6c8548', side: THREE.DoubleSide, roughness: .85 }), { name: 'court-bed-stems', cast: false }));
  const decals = (b, map, name, order, alphaMap = null) => {
    const m = mesh(b.build(), decalMaterial(map, alphaMap ? { alphaMap, color: '#241c16', opacity: .5 } : {}), { name, cast: false, receive: false });
    m.renderOrder = order;
    group.add(m);
  };
  decals(contact, contactTexture(), 'court-ground-grime', 2);
  decals(pools, null, 'court-column-pools', 2, tex.blob);
  decals(streaks, streakTexture(), 'court-rain-streaks', 2);
  group.add(mesh(lawn.build(), new THREE.MeshStandardMaterial(ct ? { map: ct.lawn, roughness: 1 } : { color: '#71924a', roughness: 1 }), { name: 'orange-court-garden', cast: false }));
  group.add(mesh(granite.build(), new THREE.MeshStandardMaterial({ color: '#1a1e21', roughness: .22, metalness: .15 }), { name: 'orange-brick-ring-caps' }));
  group.add(mesh(edging.build(), new THREE.MeshStandardMaterial({ color: '#f1e6c9', roughness: .95 }), { name: 'orange-court-edging' }));
  if (!tufts.empty) group.add(mesh(tufts.build(), new THREE.MeshStandardMaterial({ map: ct?.atlas ?? null, alphaTest: .4, vertexColors: true, side: THREE.DoubleSide, roughness: .9 }), { name: 'orange-court-tufts', cast: false }));
  add(equipment,'#c9c9c1','court-condenser-housings');
  add(vents,'#515a59','court-condenser-vents');
  group.add(mesh(battens.build(),new THREE.MeshBasicMaterial({color:'#fff9e6'}),{
    name:'gallery-ceiling-lights',cast:false,receive:false
  }));
  for (const m of [...buildRearCourt(B, tex).children]) group.add(m);
  return group;
}
