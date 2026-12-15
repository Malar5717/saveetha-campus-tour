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
  ctx.fillStyle = '#c6a076';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / 48, canvas.height / 22);
  ctx.translate(18, 11);
  for (let i = 0; i < 18000; i++) {
    const size = i < 900 ? .65 : .055;
    ctx.fillStyle = random() < .5 ? 'rgba(98,70,47,.055)' : 'rgba(255,238,210,.10)';
    ctx.beginPath();
    ctx.ellipse(random() * 48 - 18, random() * 22 - 11, size * random(), size * random(), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function shade(x, z, width, depth) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(width, depth);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, 'rgba(54,35,19,.38)');
    shadow.addColorStop(1, 'rgba(54,35,19,0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, shade };
}

// The layouts interpret photographic evidence within approximate search footprints.
export function buildFoodCourts(scene, tex) {
  const circles=[], boxes=[], obbs=[], trees=[];
  const materials={
    paving:0xc7c2b5, white:0xe7e6dd, fabric:0xf0eee5, steel:0x696e6d,
    dark:0x343632, wood:0x826b53, wall:0xd5c8b0, roof:0x99735e,
    glass:0x36443f, maroon:0x8d4d45, green:0x477b4a, blue:0x527b8e,
    red:0xb86651, yellow:0xb7a654, shutter:0x65615a, counter:0xb6aaa0, awning:0x765546,
    orange:0xc55a24, window:0x63716e, seam:0xa79a87, lamp:0xffedd2,
    tabletop:0x6e5544
  };
  const mats=Object.fromEntries(Object.entries(materials).map(([k,color])=>[k,new THREE.MeshStandardMaterial({color,roughness:.85,side:THREE.DoubleSide})]));
  mats.paving.map=tex.paving.map;
  // Warm daylight transmitted by the canopy fabric, visible from below.
  mats.fabric.emissive.setHex(0x97866b);
  mats.lamp.emissive.setHex(0xffdf9f);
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
        const g=new THREE.CylinderGeometry(r,r,delta.length(),7,1,k==='seam');
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize()));
        add(k,transform(g.translate(...v.addScaledVector(delta,.5).toArray())));
      };
      const floor = diningFloor();
      mats.dining = new THREE.MeshStandardMaterial({ map: floor.map, roughness: 1 });
      box('dining',48,.08,22,6,.04,0);
      for(const x of [-10,0,10,20,28]){
        for(const z of x>10?[-5]:[-5,5]){
          const w=x===28?6:10;
          // A single tensioned membrane, narrowing into the drum collar.
          const canopyY=(u,v)=>{
            const t=Math.min(1,Math.hypot(u,v));
            return 3.05+1.76*(1-(1-t)**3.25)+.26*(u*v)**2;
          };
          const g=new THREE.PlaneGeometry(w,10,26,26).rotateX(-Math.PI/2);
          const p=g.attributes.position;
          for(let i=0;i<p.count;i++){
            const u=p.getX(i)*2/w,v=p.getZ(i)/5;
            p.setY(i,canopyY(u,v));
          }
          g.computeVertexNormals();add('fabric',transform(g.toNonIndexed().translate(x,0,z)));
          for(let j=0;j<16;j++){
            const a=j*Math.PI/8,du=Math.cos(a),dv=Math.sin(a);
            const endpoint=1/Math.max(Math.abs(du),Math.abs(dv));
            const rib=t=>[x+du*t*w/2,canopyY(du*t,dv*t)-.017,z+dv*t*5];
            let last=rib(.065);
            for(const t of [.14,.24,.38,.55,.76,endpoint]){
              const next=rib(t);
              tube('seam',last,next,.012);
              last=next;
            }
          }
          cyl('white',.48,.73,x,3.21,z);
          for(const dx of [-1,1]){
            tube('white',[x+dx*.85,0,z],[x+dx*.24,3.2,z],.105);
            floor.shade(x+dx*.78,z,.58,.58);
            circles.push({...world(x+dx*.78,z),r:.16});
          }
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
            tube('dark',[lx,4.84,lz],[lx,4.08,lz],.012);
            const bell=new THREE.CylinderGeometry(.075,.195,.17,12);
            add('dark',transform(bell.translate(lx,4.02,lz)));
            cyl('lamp',.153,.012,lx,3.93,lz);
          }
          tube('dark',[x+2,4.58,z],[x+2,3.78,z],.018);
          cyl('dark',.16,.13,x+2,3.75,z);
          for(let blade=0;blade<3;blade++){
            const a=blade*Math.PI*2/3;
            tube('dark',[x+2,3.73,z],[x+2+Math.cos(a)*.82,3.73,z+Math.sin(a)*.82],.045);
          }
        }
      }
      for(const x of [-12.6,-7.4,-2.6,2.6,7.4,12.6])for(const z of [-7.4,-2.4,1.25,4.9]){
        // Dark seats and tops sit on a continuous bent white tube.
        floor.shade(x,z,2.1,1.42);
        box('tabletop',2.9,.075,.76,x,.81,z);
        for(const side of [-1,1]){
          box('tabletop',2.9,.075,.34,x,.49,z+side*.78);
          tube('white',[x-1.15,.43,z+side*.78],[x+1.15,.43,z+side*.78],.035);
          for(const dx of [-1,1]){
            const bends = [[.19,.78],[.31,.25],[.45,.12],[.77,.12],[.89,.21],[.82,.45]];
            const curve = new THREE.CatmullRomCurve3(bends.map(([offset,y]) =>
              new THREE.Vector3(x+dx,y,z+side*offset)));
            add('white',transform(new THREE.TubeGeometry(curve,10,.032,6,false)));
          }
        }
        obstacle(x,z,2.9,1.9);
      }
      // A continuous row of service bays, beneath one low brown pitched awning.
      box('wall',30,3,.18,0,1.5,10.5);
      box('wall',.18,3,3,-15,1.5,9);
      box('wall',.18,3,3,15,1.5,9);
      box('awning',30.4,.16,3.8,0,3.15,8.9,-.14);
      for(let i=0;i<96;i++) box('roof',.035,.06,3.79,-15+i*.316,3.24,8.9,-.14);
      box('awning',30.4,.4,.12,0,2.97,7.05);
      for(const x of [-12,-6,0,6,12]){
        const trim=x===-12?'orange':'dark';
        box(x===-12?'orange':'white',5.9,.92,.48,x,.46,7.62);
        if (x !== -12) box('window',5.84,1.68,.035,x,1.85,7.35);
        box(trim,5.95,.16,.22,x,2.76,7.32);
        for(const dx of x === -12 ? [-2.93,2.93] : [-2.93,0,2.93]) box(trim,.105,1.78,.12,x+dx,1.87,7.31);
        box('counter',5.9,.1,.65,x,.96,7.55);
        box('shutter',5.65,1.55,.08,x,1.78,10.35);
        for(let y=1.12;y<2.5;y+=.13) box('steel',5.62,.018,.025,x,y,10.29);
        for(const dx of [-1.2,0,1.2]){
          cyl('steel',.18,.27,x+dx,1.13,7.58);
          cyl('white',.19,.035,x+dx,1.28,7.58);
        }
        obstacle(x,9,5.95,3);
      }
      // The counter and grille share one continuous view. Their offset along
      // the site boundary remains estimated. Leave the cafe approach clear.
      const fascia = document.createElement('canvas');
      fascia.width = 768;
      fascia.height = 96;
      const label = fascia.getContext('2d');
      label.fillStyle = '#aa4026';
      label.fillRect(0, 0, 768, 96);
      label.fillStyle = '#fff1d1';
      label.font = 'bold 71px Arial';
      label.textAlign = 'center';
      label.fillText('Cassandra', 384, 73);
      const nameplate = new THREE.CanvasTexture(fascia);
      nameplate.colorSpace = THREE.SRGBColorSpace;
      const panel = new THREE.PlaneGeometry(5.96,.74).rotateY(Math.PI).translate(-12,2.63,6.97);
      scene.add(new THREE.Mesh(transform(panel), new THREE.MeshBasicMaterial({ map: nameplate })));
      const gateX = -17.6;
      for (let i = 0; i <= 24; i++) box('dark',.04,1.86,.04,gateX-2.5+i*5/24,1,7.5);
      for (const y of [.16,1.85]) box('dark',5,.065,.06,gateX,y,7.5);
      for (const x of [gateX-2.5,gateX,gateX+2.5]) box('dark',.1,1.95,.1,x,1,7.5);
      obstacle(gateX,7.5,5,.1);
      // Paved connection to the cafe, without a vehicle gate or parking.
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
