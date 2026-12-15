import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOOD_FOOTPRINTS } from './food-sites.js';
import { buildTreeCanteen, treeSeats } from './tree-canteen.js';
import { rng } from './rng.js';

// The sheltered dining floor looks dusty and warm in the field footage.
// Bake the contact shade into its top face so phones need no extra shadow pass.
function diningFloor() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const random = rng(718);

  ctx.scale(canvas.width / 48, canvas.height / 22);
  ctx.translate(18, 11);
  // In the aisle pan the road edge is open to the sky. Light falls off
  // towards the serving bays and returns at the open ends of the roof.
  const spill = ctx.createLinearGradient(0,-11,0,9);
  spill.addColorStop(0, '#fff3d4');
  spill.addColorStop(.19, '#dec5a2');
  spill.addColorStop(.46, '#ad9274');
  spill.addColorStop(.82, '#907861');
  spill.addColorStop(1, '#554639');
  ctx.fillStyle = spill;
  ctx.fillRect(-18,-11,48,22);
  const ends = ctx.createLinearGradient(-18,0,30,0);
  ends.addColorStop(0, 'rgba(255,226,185,.82)');
  ends.addColorStop(.18, 'rgba(255,226,185,0)');
  ends.addColorStop(.62, 'rgba(255,226,185,0)');
  ends.addColorStop(1, 'rgba(255,226,185,.7)');
  ctx.fillStyle = ends;
  ctx.fillRect(-18,-11,48,22);
  for (let i = 0; i < 18000; i++) {
    const size = i < 900 ? .65 : .055;
    ctx.fillStyle = random() < .5 ? 'rgba(98,70,47,.055)' : 'rgba(255,238,210,.10)';
    ctx.beginPath();
    ctx.ellipse(random() * 48 - 18, random() * 22 - 11, size * random(), size * random(), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Light joints show through the dust in front of the serving bays.
  ctx.fillStyle = 'rgba(100,77,53,.09)';
  for (let x=-15; x<15; x+=.32) ctx.fillRect(x,-10,.025,18);
  for (let z=-10; z<8; z+=.32) ctx.fillRect(-15,z,30,.025);
  function shade(x, z, width, depth) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(width, depth);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, 'rgba(47,32,20,.46)');
    shadow.addColorStop(1, 'rgba(47,32,20,0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  function tableShadow(x,z) {
    shade(x,z+.18,2.35,1.57);
    for (const side of [-1,1]) {
      const seat = z+side*.78;
      shade(x,seat+.08,1.93,.36);
      for (const dx of [-1,1]) {
        shade(x+dx,z+side*.57,.13,.52);
      }
    }
  }
  return { map, shade, tableShadow };
}

// The December pan shows seams radiating from each collar. Keeping them in
// the membrane UVs avoids gaps between the curved surface and straight ribs.
function membraneMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const random = rng(111113);
  ctx.translate(256, 256);
  const wash = ctx.createRadialGradient(0, 0, 24, 0, 0, 340);
  wash.addColorStop(0, '#aa947b');
  wash.addColorStop(.24, '#e1d2ba');
  wash.addColorStop(.68, '#fff9e9');
  wash.addColorStop(1, '#ded6c6');
  ctx.fillStyle = wash;
  ctx.fillRect(-256, -256, 512, 512);
  for (let i=0; i<32; i++) {
    ctx.fillStyle = 'rgba(106,74,40,.35)';
    ctx.fillRect(0, -.72, 365, 1.44);
    ctx.fillStyle = 'rgba(255,250,231,.28)';
    ctx.fillRect(0, .72, 365, 1);
    ctx.rotate(Math.PI/16);
  }
  // Diffuse occlusion from the truss chords around each fabric panel.
  for (let i=0; i<4; i++) {
    const hem = ctx.createLinearGradient(0,-256,0,-225);
    hem.addColorStop(0, 'rgba(70,53,35,.38)');
    hem.addColorStop(1, 'rgba(70,53,35,0)');
    ctx.fillStyle = hem;
    ctx.fillRect(-256,-256,512,31);
    ctx.rotate(Math.PI/2);
  }
  for (let i=0; i<6000; i++) {
    ctx.fillStyle = 'rgba(92,62,31,.065)';
    ctx.fillRect(random()*512-256, random()*512-256, 1+random()*2, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function tableFinish() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const random = rng(727);
  ctx.fillStyle = '#644535';
  ctx.fillRect(0,0,512,128);
  for (let i=0; i<650; i++) {
    ctx.fillStyle = random()>.5 ? 'rgba(220,174,134,.07)' : 'rgba(52,28,22,.11)';
    ctx.fillRect(random()*550-75,random()*128,25+random()*210,.3+random());
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map, roughness:.56, vertexColors:true});
}

// Broad light from the roadside and the open end, evaluated in canteen
// coordinates before batching. Darken the shaft where it meets the drum.
function shadeSupport(g, frame) {
  const {position, normal} = g.attributes;
  const colors = new Float32Array(position.count*3);
  for (let i=0; i<position.count; i++) {
    const y = position.getY(i);
    const side = -.52*normal.getX(i)-.85*normal.getZ(i);
    const sky = Math.max(0, .5+.5*side);
    const light = .34 + 1.92*sky**1.6;
    const contact = frame ? .3+.55*Math.min(1,y/.4) :
      y<.2 ? .53 : y>2.55 && y<2.9 ? .64 : 1;
    const bounce = Math.max(0,-normal.getY(i));
    colors[3*i] = contact*(light*1.08+.2*bounce);
    colors[3*i+1] = contact*(light+.11*bounce);
    colors[3*i+2] = contact*(light*(.84+.16*sky)+.05*bounce);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors,3));
}

// The layouts interpret photographic evidence within approximate search footprints.
export function buildFoodCourts(scene, tex) {
  const circles=[], boxes=[], obbs=[], trees=[];
  const materials={
    paving:0xc7c2b5, white:0xe7e6dd, fabric:0xf0eee5, steel:0x696e6d,
    dark:0x343632, wood:0x826b53, wall:0xd5c8b0, roof:0x99735e,
    glass:0x36443f, maroon:0x8d4d45, green:0x477b4a, blue:0x527b8e,
    red:0xb86651, yellow:0xb7a654, shutter:0x65615a, counter:0xb6aaa0, awning:0x765546,
    orange:0xb83821, window:0x63716e, lamp:0xffedd2,
    frame:0xdedcd3
  };
  const mats=Object.fromEntries(Object.entries(materials).map(([k,color])=>[k,new THREE.MeshStandardMaterial({color,roughness:.85,side:THREE.DoubleSide})]));
  mats.paving.map=tex.paving.map;
  // Warm daylight transmitted by the canopy fabric, visible from below.
  mats.fabric.emissive.setHex(0x97866b);
  mats.lamp.emissive.setHex(0x433932);
  Object.assign(mats.window,{transparent:true,opacity:.45,depthWrite:false,roughness:.32});
  const all={};
  const add=(key,g)=>{(all[key] ||= []).push(g);};
  for(const f of FOOD_FOOTPRINTS) {
    const angle=Math.atan2(f.uz,f.ux);
    const world=(x,z)=>({x:f.x+x*f.ux-z*f.uz,z:f.z+x*f.uz+z*f.ux});
    const transform=g=>g.rotateY(-angle).translate(f.x,0,f.z);
    const box=(key,w,h,d,x,y,z,rx=0)=>add(key,transform(new THREE.BoxGeometry(w,h,d).rotateX(rx).translate(x,y,z)));
    const cyl=(key,r,h,x,y,z)=>add(key,transform(new THREE.CylinderGeometry(r,r,h,10).translate(x,y,z)));
    const obstacle=(x,z,w,d)=>obbs.push({...world(x,z),hu:w/2,hv:d/2,ux:f.ux,uz:f.uz});
    const post=(x,z,h=3.5)=>{cyl('steel',.085,h,x,h/2,z);circles.push({...world(x,z),r:.12});};
    const table=(x,z,len=3.3)=>{
      box('wood',len,.09,.78,x,.79,z);
      for(const dx of [-len*.37,len*.37]) for(const dz of [-.28,.28]) box('steel',.06,.75,.06,x+dx,.39,z+dz);
      for(const dz of [-.85,.85]) {box('wood',len,.08,.35,x,.47,z+dz);for(const dx of [-len*.37,len*.37]) box('steel',.06,.45,.06,x+dx,.23,z+dz);}
      obstacle(x,z,len,2.05);
    };
    const stall=(x,z,w=5,d=3.2)=>{
      box('wall',w,2.8,.15,x,1.4,z+d/2); box('wall',.15,2.8,d,x-w/2,1.4,z); box('wall',.15,2.8,d,x+w/2,1.4,z);
      box('dark',w-.25,1.65,.06,x,1.8,z+d/2-.1); box('wall',w,1,.5,x,.5,z-d/2+.25); box('white',w,.1,.65,x,1.05,z-d/2+.2);
      box('roof',w+.4,.12,d+.65,x,3.05,z,.13);
      for(let i=0;i<7;i++) box('wood',w+.4,.025,.025,x,3.29-i*.055,z-1.5+i*.48);
      // Recessed service area, header, display shelves and steel food containers.
      const front=z-d/2;
      box('maroon',w-.15,.43,.18,x,2.66,front);
      box('steel',w-.4,.08,.42,x,1.67,front+.86);
      box('glass',w*.35,.45,.38,x-w*.22,1.32,front+.28);
      for(const dx of [-.39,-.21,.21,.39]) box('steel',.045,1.6,.055,x+w*dx,1.83,front+.04);
      for(const dx of [.05,.16,.27]){
        cyl('steel',.16,.31,x+dx*w,1.26,front+.25);
        cyl('white',.17,.04,x+dx*w,1.43,front+.25);
      }
      obstacle(x,z,w,d);
    };
    const canopy=(x,z,w,d,y=3.6,peak=1.5)=>{
      // A stretched membrane droops between the high mast and the eaves.
      const g=new THREE.PlaneGeometry(w,d,24,24).rotateX(-Math.PI/2);
      const pos=g.attributes.position;
      for (let i=0;i<pos.count;i++){
        const u=2*pos.getX(i)/w, v=2*pos.getZ(i)/d;
        const rho=Math.max(Math.abs(u),Math.abs(v));
        const crown=Math.pow(1-rho,2.1);
        pos.setY(i,y+peak*crown-.26*(u*u+v*v-2*u*u*v*v));
      }
      g.computeVertexNormals();g.translate(x,0,z);add('fabric',transform(g.toNonIndexed()));
      cyl('steel',.08,peak+.22,x,y+peak/2,z);
      for(const dx of [-1,1]) for(const dz of [-1,1]){
        const start=new THREE.Vector3(x,y+.04,z);
        const end=new THREE.Vector3(x+dx*(w/2-.18),y-.05,z+dz*(d/2-.18));
        const delta=end.clone().sub(start);
        const beam=new THREE.CylinderGeometry(.04,.04,delta.length(),6);
        beam.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));
        beam.translate(...start.lerp(end,.5).toArray());add('steel',transform(beam));
      }
      for(const dx of [-w/2+.18,w/2-.18]) for(const dz of [-d/2+.18,d/2-.18]) post(x+dx,z+dz,y);
      box('steel',w,.09,.09,x,y,z-d/2);box('steel',w,.09,.09,x,y,z+d/2);
    };
    if(f.id==='treeCanteen') {
      const court=buildTreeCanteen();
      court.position.set(f.x,0,f.z);
      court.rotation.y=-angle;
      scene.add(court);
      for(const {x,z} of treeSeats) {
        const p=world(x,z);
        trees.push({...p,s:.85+.12*Math.sin(x+z)});
        circles.push({...p,r:2.08});
      }
      obstacle(0,-17.1,22,3.6);
      // Narrow tables along the shed side, clear of both central aisles.
      for(const z of [-7,0,7,14]) {
        for(const side of [-1,0,1]) {
          const height=side ? .48 : .81;
          box('dark',side ? .32 : .72,.07,2.5,10.65+side*.72,height,z);
          for(const dz of [-.95,.95]) box('steel',.08,height,.08,10.65+side*.72,height/2,z+dz);
        }
        obstacle(10.65,z,1.8,2.5);
      }
      box('paving',12,.06,3,0,.023,20.5);
      // Blue sheet awning along the white wing in the food-court drone shot.
      box('paving',3,.06,36,-13.5,.023,0);
      box('blue',3.2,.105,23,-13.32,3.24,4.5);
      for(let z=-6.9;z<16;z+=.26) box('steel',3.18,.033,.032,-13.32,3.305,z);
      for(const z of [-6.8,-1.2,4.5,10.2,15.8]) {
        post(-11.94,z,3.2);
        box('steel',3.08,.1,.075,-13.38,3.14,z);
      }
      box('steel',.13,.18,23,-11.79,3.15,4.5);
      // Bare strip and extra tables alongside the court, toward the hall.
      box('paving',5,.06,31,14.5,.019,1);
      for(const z of [-10,-3,4,11]) table(14.35,z,2.55);
    } else if(f.id==='secFood') {
      // Engineering canteen and the separate cafe to its west.
      const tube=(k,a,b,r=.04)=>{
        const v=new THREE.Vector3(...a), delta=new THREE.Vector3(...b).sub(v);
        const g=new THREE.CylinderGeometry(r,r,delta.length(),r>.12?20:7);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize()));
        g.translate(...v.addScaledVector(delta,.5).toArray());
        if (k==='post' || k==='frame') shadeSupport(g,k==='frame');
        add(k,transform(g));
      };
      const floor = diningFloor();
      mats.post = new THREE.MeshStandardMaterial({
        color:0xfaf5eb, vertexColors:true, roughness:.81
      });
      mats.frame.vertexColors = true;
      mats.tabletop = tableFinish();
      const cloth = membraneMap();
      mats.membrane = new THREE.MeshStandardMaterial({
        map:cloth, emissiveMap:cloth, emissive:0x9b8a70, roughness:1, side:THREE.DoubleSide
      });
      mats.dining = new THREE.MeshStandardMaterial({ map: floor.map, roughness: 1 });
      box('dining',48,.08,22,6,.04,0);
      for(const x of [-10,0,10,20,28]){
        for(const z of x>10?[-5]:[-5,5]){
          const w=x===28?6:10;
          // One inclined shaft per drum, leaning in from the aisle edge.
          // Collar size, pitch and spacing are estimated from the ground pan.
          const slope = -Math.sign(z)*.32;
          const neck = 3.55;
          const axis = y => z+(y-neck)*slope;
          const shaft = (key, radius, low, high) =>
            tube(key,[x,low,axis(low)],[x,high,axis(high)],radius);
          const g=new THREE.PlaneGeometry(w,10,32,32).rotateX(-Math.PI/2);
          const p=g.attributes.position;
          for(let i=0;i<p.count;i++){
            const u=p.getX(i)*2/w,v=p.getZ(i)/5;
            const t=Math.min(1,Math.max(0,(Math.hypot(u,v)-.116)/.884));
            const sag=(1-t)**2.7;
            p.setY(i,4.85-(4.85-neck+slope*p.getZ(i))*sag+.22*(u*v)**2);
          }
          g.computeVertexNormals();
          add('membrane',transform(g.toNonIndexed().translate(x,0,z)));
          shaft('post',.155,.01,2.85);
          shaft('post',.625,2.68,3.58);
          shaft('post',.638,2.66,2.69);
          shaft('steel',.62,2.7,2.725);
          shaft('post',.65,3.48,3.55);
          shaft('steel',.17,.08,.18);
          floor.shade(x,axis(.08)+.19,.94,1.35);
          floor.shade(x,axis(.08),.36,.38);
          // Cover the shaft from the paving through torso height.
          obstacle(x,axis(.9),.32,.32+Math.abs(slope)*1.8);
          box('steel',w,.09,.09,x,4.85,z-5);
          box('steel',.09,.09,10,x-w/2,4.85,z);
          // The photographed perimeter has inclined masts above the fabric,
          // tied back to the roof edge. Keep them outside the walking route.
          if(z===-5 && x!==28){
            tube('steel',[x-w/2,4.85,z-5],[x-w/2+1.25,6.65,z-3.8],.045);
            tube('steel',[x-w/2+1.25,6.65,z-3.8],[x-w/2+3.1,4.85,z-5],.025);
          }
          // Paired chords and diagonals make the exposed perimeter truss legible.
          box('steel',w,.065,.065,x,4.4,z-5);
          box('steel',.065,.065,10,x-w/2,4.4,z);
          for(let k=0;k<10;k++){
            const a=k%2?4.85:4.4, b=k%2?4.4:4.85;
            tube('steel',[x-w/2+k*w/10,a,z-5],[x-w/2+(k+1)*w/10,b,z-5],.026);
            tube('steel',[x-w/2,a,z-5+k],[x-w/2,b,z-4+k],.026);
          }
          for(const side of [-1,1]){
            const lx=x+side*w*.31,lz=z-3.25;
            tube('dark',[lx,4.95,lz],[lx,4.08,lz],.012);
            const bell=new THREE.CylinderGeometry(.075,.195,.17,12);
            add('dark',transform(bell.translate(lx,4.02,lz)));
            cyl('lamp',.153,.012,lx,3.93,lz);
          }
          tube('dark',[x+2,4.87,z],[x+2,3.78,z],.018);
          cyl('dark',.16,.13,x+2,3.75,z);
          for(let blade=0;blade<3;blade++){
            const a=blade*Math.PI*2/3;
            tube('dark',[x+2,3.73,z],[x+2+Math.cos(a)*.82,3.73,z+Math.sin(a)*.82],.045);
          }
        }
      }
      // The exposed edge catches more daylight than the counter side.
      const slab = (x, height, depth, centre, thickness) => {
        const g = new THREE.BoxGeometry(2.9,thickness,depth).translate(x,height,centre);
        const {position,normal} = g.attributes;
        const colors = new Float32Array(position.count*3);
        for (let i=0; i<position.count; i++) {
          const sky = (10-position.getZ(i))/20;
          const end = Math.abs(position.getX(i))/15;
          const light = (.52+sky*sky+end**3*.48)*(normal.getY(i)>0 ? 1 : .64);
          colors.set([light,light*.98,light*.94],3*i);
        }
        g.setAttribute('color',new THREE.BufferAttribute(colors,3));
        add('tabletop',transform(g));
      };
      for(const x of [-12.6,-7.4,-2.6,2.6,7.4,12.6])for(const z of [-7.4,-2.4,1.25,4.9]){
        floor.tableShadow(x,z);
        slab(x,.81,.76,z,.055);
        for (const dz of [-.21,.21]) tube('steel',[x-1.28,.765,z+dz],[x+1.28,.765,z+dz],.022);
        for(const side of [-1,1]){
          slab(x,.49,.34,z+side*.78,.075);
          tube('frame',[x-1.15,.43,z+side*.78],[x+1.15,.43,z+side*.78],.035);
          for(const dx of [-1,1]){
            const bends = [[.21,.77],[.27,.32],[.38,.13],[.74,.13],[.88,.22],[.82,.45]];
            const curve = new THREE.CatmullRomCurve3(bends.map(([offset,y]) =>
              new THREE.Vector3(x+dx,y,z+side*offset)));
            const frame = new THREE.TubeGeometry(curve,10,.032,6,false);
            shadeSupport(frame,true);
            add('frame',transform(frame));
          }
        }
        obstacle(x,z,2.9,1.9);
      }
      // A continuous row of service bays, beneath one low brown pitched awning.
      box('wall',30,3,.18,0,1.5,10.5);
      box('wall',.18,3,3,-15,1.5,9);
      box('wall',.18,3,3,15,1.5,9);
      // Overlapping courses on the shop roof, rising away from the fascia.
      box('awning',30.4,.14,3.95,0,3.63,8.92,-.34);
      for (let i=0; i<13; i++) {
        box('roof',30.4,.055,.35,0,3.09+i*.105,7.08+i*.295,-.28);
      }
      for (let i=0; i<122; i++) {
        box('awning',.043,.048,4,-15.1+i*.25,3.75,8.92,-.34);
      }
      box('awning',30.4,.28,.16,0,2.91,7.05);
      // The mast above Cassandra ends at the eaves, clear of the queue.
      const joint = [-10.7,4.03,7.65];
      tube('steel',[-11,3.07,7.22],joint,.075);
      for (const dx of [-1,1]) {
        tube('steel',joint,[-10+dx*5,4.4,7.65],.045);
      }
      const stock = rng(110718);
      for(const x of [-12,-6,0,6,12]){
        const trim=x===-12?'orange':'dark';
        const open=x===-12 || x===0;
        box(x===-12?'orange':'wall',5.9,.98,.48,x,.52,7.62);
        box(trim,5.95,.16,.22,x,2.76,7.32);
        for(const dx of open ? [-2.93,2.93] : [-2.93,0,2.93]) box(trim,.105,1.78,.12,x+dx,1.87,7.31);
        box('counter',5.9,.08,.65,x,1.04,7.55);
        box('dark',5.85,2.18,.1,x,1.92,10.32);
        floor.shade(x,7.4,4,.86);
        if (open) {
          box('dark',5.86,.08,3,x,2.84,8.83);
          for (const dx of [-2.86,2.86]) box('dark',.09,1.86,2.9,x+dx,1.94,8.9);
          // Keep the opening clear between the two shelf stacks.
          for (const dx of [-1.95,1.95]) {
            for (let row=0; row<3; row++) {
              const y=1.12+row*.41;
              box('wood',1.67,.045,.46,x+dx,y,9.78);
              for (let i=0; i<7; i++) {
                const h=.13+stock()*.2;
                const color=['maroon','yellow','wall','wood'][Math.floor(stock()*4)];
                box(color,.17,h,.2,x+dx-.66+i*.22,y+.02+h/2,9.74);
              }
            }
          }
          for (const dx of [-2.32,-1.78,1.55,2.06]) {
            const h=.18+stock()*.19;
            cyl('steel',.15,h,x+dx,1.08+h/2,7.66);
            cyl('counter',.16,.025,x+dx,1.09+h,7.66);
          }
        } else {
          box('window',5.84,1.68,.035,x,1.85,7.35);
          for(let y=1.12;y<2.5;y+=.13) box('steel',5.62,.018,.025,x,y,10.25);
        }
        obstacle(x,9,5.95,3);
      }
      // The two signs appear in the same pan. The interval between the
      // counters is approximate. Neither sign identifies the separate cafe.
      function shopSign(x, width, catering) {
        const fascia = document.createElement('canvas');
        fascia.width = 1024;
        fascia.height = 128;
        const label = fascia.getContext('2d');
        label.fillStyle = catering ? '#551c32' : '#b33720';
        label.fillRect(0, 0, 1024, 128);
        label.textAlign = 'center';
        label.shadowColor = '#240e0b';
        label.shadowBlur = 6;
        label.shadowOffsetY = 4;
        if (catering) {
          label.fillStyle = '#ffe44d';
          label.font = '900 78px Arial';
          label.fillText('SANKAR CATERING', 512, 81, 884);
          label.fillStyle = '#ffe8ef';
          for (let i=0; i<8; i++) label.fillRect(70+i*111, 98, 106, 17);
        } else {
          label.fillStyle = '#fff1dc';
          label.font = 'bold 88px Arial';
          label.fillText('Cassandra', 535, 93);
          label.beginPath();
          label.arc(184,64,62,0,2*Math.PI);
          label.fill();
          label.strokeStyle = '#732c1a';
          label.lineWidth = 6;
          label.beginPath();
          label.arc(184,64,39,.7,5.65);
          label.stroke();
          for (const u of [860,946]) {
            label.fillRect(u-33,31,66,66);
            label.fillStyle = '#bd642a';
            label.beginPath();
            label.ellipse(u,65,22,12,0,0,Math.PI*2);
            label.fill();
            label.fillStyle = '#543524';
            label.beginPath();
            label.arc(u,66,23,0,Math.PI);
            label.fill();
            label.fillStyle = '#fff1dc';
          }
        }
        const map = new THREE.CanvasTexture(fascia);
        map.colorSpace = THREE.SRGBColorSpace;
        const panel = new THREE.PlaneGeometry(width,.74).rotateY(Math.PI).translate(x,2.67,6.88);
        scene.add(new THREE.Mesh(transform(panel), new THREE.MeshBasicMaterial({map})));
      }
      shopSign(-12, 5.96, false);
      shopSign(0, 6, true);
      const gateX = -17.6;
      for (let i=0; i<=16; i++) box('dark',.036,1.86,.04,gateX+.52+i*.12,1,7.5);
      for (let i=0; i<10; i++) {
        const x=gateX-2.5+i*.3;
        tube('dark',[x,.16,7.5],[x+.3,1.85,7.5],.012);
        tube('dark',[x,1.85,7.5],[x+.3,.16,7.5],.012);
      }
      box('dark',5,.04,.04,gateX,1,7.5);
      for (const y of [.16,1.85]) box('dark',5,.065,.06,gateX,y,7.5);
      for (const x of [gateX-2.5,gateX,gateX+2.5]) box('dark',.1,1.95,.1,x,1,7.5);
      obstacle(gateX,7.5,5,.1);
      // Keep the existing approach to the separate cafe clear.
      box('paving',23,.07,6,-29,.035,6);
      box('paving',23,.075,16,-40,.0375,19);
      box('paving',6,.07,2,-40,.035,10);
      stall(-44,22,9,4);
      const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=96;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#503931';ctx.fillRect(0,0,1024,96);
      ctx.fillStyle='#fff9e4';ctx.font='bold 64px Arial';ctx.textAlign='center';ctx.fillText('ENGINEERING CAFE',512,71);
      const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
      const sign=new THREE.Mesh(transform(new THREE.PlaneGeometry(8,.75).rotateY(Math.PI).translate(-44,2.66,19.87)),new THREE.MeshBasicMaterial({map}));
      scene.add(sign);
      // Temporary hoarding, no assumed shops on the two construction plots.
      for(let i=0;i<12;i++)box('green',.11,2.15,.98,-34,1.1,12+i);
      obstacle(-34,17.5,.15,12);
    } else if(f.id==='roadFood') {
      box('paving',39,.08,15,0,.04,0);
      for(const x of [-12.5,0,12.5]) canopy(x,-.6,12,8,3.2,1.1);
      for(const x of [-14,-8,-2,4,10,16]) table(x,-.8,3.4);
      for(const x of [-12,-4,4,12]) stall(x,5.3,4.5,3);
      // Cream and maroon stripes on the photographed kiosk.
      for(let y=.25;y<2.8;y+=.5) box('maroon',4.45,.18,.04,-12,y,3.78);
    } else if(f.id==='drumFood') {
      box('paving',19,.08,15,0,.04,0);
      for(const x of [-9,9]) for(const z of [-7,7]) post(x,z,3.5);
      const net=new THREE.PlaneGeometry(18,14,20,16).rotateX(-Math.PI/2);
      const pos=net.attributes.position;
      for(let i=0;i<pos.count;i++) pos.setY(i,3.55-.44*(1-(pos.getX(i)/9)**2)*(1-(pos.getZ(i)/7)**2));
      net.computeVertexNormals();add('green',transform(net));
      mats.green.transparent=true;mats.green.opacity=.77;
      for(const z of [-7,7]) box('steel',18,.07,.07,0,3.53,z);
      for(const x of [-9,9]) box('steel',.07,.07,14,x,3.53,0);
      for(const x of [-5,0,5]) for(const z of [-3,3]) {
        cyl('wood',.7,.1,x,.8,z);cyl('steel',.07,.75,x,.4,z);
        for(const dx of [-1.25,1.25]) {cyl(x===0?'blue':x<0?'red':'yellow',.47,.68,x+dx,.34,z);cyl('dark',.48,.06,x+dx,.7,z);}
        obstacle(x,z,3.6,1.2);
      }
      stall(0,6,6,2);
    } else {
      box('paving',23,.08,9,0,.04,0);
      for(const x of [-7,0,7]) stall(x,2,6,4);
      for(const x of [-7,0,7]) {box('blue',6,.35,.08,x,3.1,-.04);box('steel',5.8,.06,.08,x,2.65,-.05);}
    }
  }
  for(const [key,geos] of Object.entries(all)) {
    const merged=mergeGeometries(geos); geos.forEach(g=>g.dispose());
    if(!merged) throw new Error('Could not merge food court geometry for '+key);
    if(key==='paving'){
      const {position,uv}=merged.attributes;
      for(let i=0;i<uv.count;i++) uv.setXY(i,position.getX(i)/3,-position.getZ(i)/3);
    }
    const mesh=new THREE.Mesh(merged,mats[key]);mesh.castShadow=key!=='paving' && key!=='dining';mesh.receiveShadow=true;scene.add(mesh);
  }
  return {circles,boxes,obbs,trees};
}
