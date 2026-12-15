import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The trees are supplied by the surrounding landscape, centered in these planters.
export const treeSeats = [
  {x:-7,z:-10.5},{x:0,z:-10.5},{x:7,z:-10.5},
  {x:-7,z:-3.3},{x:0,z:-3.3},{x:7,z:-3.3},
  {x:-7,z:3.9},{x:0,z:3.9},{x:7,z:3.9},
  {x:-7,z:11.1},{x:0,z:11.1},{x:7,z:11.1}
];

function pavingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 512;
  const c = canvas.getContext('2d');
  c.fillStyle = '#aaa99d'; c.fillRect(0,0,512,512);
  // Repeating staggered, dog-bone joints, drawn once rather than as individual stones.
  c.lineWidth = 2; c.strokeStyle = '#898b80';
  for (let row=-1; row<17; row++) {
    const y=row*32, offset=(row%2)*32;
    for (let col=-1; col<9; col++) {
      const x=col*64+offset;
      c.beginPath(); c.moveTo(x,y); c.lineTo(x+24,y); c.lineTo(x+28,y+4);
      c.lineTo(x+36,y+4); c.lineTo(x+40,y); c.lineTo(x+64,y);
      c.lineTo(x+64,y+12); c.lineTo(x+60,y+16); c.lineTo(x+64,y+20);
      c.lineTo(x+64,y+32); c.lineTo(x+40,y+32); c.lineTo(x+36,y+28);
      c.lineTo(x+28,y+28); c.lineTo(x+24,y+32); c.lineTo(x,y+32);
      c.lineTo(x,y+20); c.lineTo(x+4,y+16); c.lineTo(x,y+12); c.closePath(); c.stroke();
    }
  }
  // Bake the sheltered patches under the benches directly into the paving.
  const court=document.createElement('canvas');
  court.width=1200; court.height=1900;
  const ctx=court.getContext('2d');
  for(let i=0;i<12;i++) for(let j=0;j<19;j++) ctx.drawImage(canvas,i*100,j*100,100,100);
  // Fine, irregular dust gives the paved court a lived-in surface.
  let seed=9137;
  const rand=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
  for(let i=0;i<1200;i++) {
    const x=rand()*1200, y=rand()*1900, r=2+rand()*15;
    ctx.fillStyle=rand()>.5?'rgba(91,77,58,.025)':'rgba(232,220,197,.035)';
    ctx.beginPath();ctx.ellipse(x,y,r,r*(.3+rand()*.6),rand()*3,0,Math.PI*2);ctx.fill();
  }
  for(const {x,z} of treeSeats) {
    const u=(x+12)*50, v=(z+19)*50;
    const shade=ctx.createRadialGradient(u,v,58,u,v,145);
    shade.addColorStop(0,'rgba(62,51,38,.22)');
    shade.addColorStop(.5,'rgba(76,64,49,.12)');
    shade.addColorStop(1,'rgba(54,40,28,0)');
    ctx.fillStyle=shade;ctx.fillRect(u-145,v-145,290,290);
  }
  const texture = new THREE.CanvasTexture(court);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildTreeCanteen() {
  const group = new THREE.Group(); group.name = 'Tree Canteen';
  const mats = {
    paving:new THREE.MeshStandardMaterial({map:pavingTexture(),color:0xe1d1bb,roughness:1}),
    red:new THREE.MeshStandardMaterial({color:0xb7191c,roughness:.85}),
    cap:new THREE.MeshStandardMaterial({color:0x222725,roughness:.28}),
    soil:new THREE.MeshStandardMaterial({color:0x887967,roughness:1}),
    wall:new THREE.MeshStandardMaterial({color:0xc6c3b9,roughness:.9}),
    roof:new THREE.MeshStandardMaterial({color:0xa7afb0,roughness:.85}),
    blue:new THREE.MeshStandardMaterial({color:0x174575,roughness:.8}),
    orange:new THREE.MeshStandardMaterial({color:0xd85a22,roughness:.85}),
    crimson:new THREE.MeshStandardMaterial({color:0xb92324,roughness:.85}),
    yellow:new THREE.MeshStandardMaterial({color:0xd7a12f,roughness:.85}),
    dark:new THREE.MeshStandardMaterial({color:0x282b2a,roughness:.9}),
    light:new THREE.MeshStandardMaterial({color:0xe2ddd0,roughness:.8}),
    wornRed:new THREE.MeshStandardMaterial({color:0x8f2928,roughness:1}),
    concrete:new THREE.MeshStandardMaterial({color:0xaaa79b,roughness:1}),
    glass:new THREE.MeshStandardMaterial({color:0x182326,roughness:.4}),
    trim:new THREE.MeshStandardMaterial({color:0x777b79,roughness:.8})
  };
  const batches = {};
  const add = (key,g) => { if (g.index) { const flat=g.toNonIndexed(); g.dispose(); g=flat; } (batches[key] ||= []).push(g); };
  const box = (key,w,h,d,x,y,z) => add(key,new THREE.BoxGeometry(w,h,d).translate(x,y,z));
  const ring = (key,outer,inner,height,x,y,z) => {
    const shape=new THREE.Shape();
    const hole=new THREE.Path();
    for(let i=0;i<8;i++) {
      const a=Math.PI/8+i*Math.PI/4;
      const px=Math.cos(a)*outer, py=Math.sin(a)*outer;
      if(i===0) shape.moveTo(px,py); else shape.lineTo(px,py);
    }
    shape.closePath();
    for(let i=7;i>=0;i--) {
      const a=Math.PI/8+i*Math.PI/4;
      const px=Math.cos(a)*inner, py=Math.sin(a)*inner;
      if(i===7) hole.moveTo(px,py); else hole.lineTo(px,py);
    }
    hole.closePath(); shape.holes.push(hole);
    const g=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:1});
    g.rotateX(-Math.PI/2).translate(x,y,z); add(key,g);
  };
  // Interlocking pavement; the building row occupies its far edge.
  box('paving',24,.08,38,0,.02,0);
  for(const {x,z} of treeSeats) {
    // Raised red octagonal tree pit, dark coping and a lower, separate bench ring.
    add('red',new THREE.CylinderGeometry(1.47,1.47,.75,8,1,false,Math.PI/8).translate(x,.375,z));
    add('soil',new THREE.CylinderGeometry(1.23,1.23,.035,8,1,false,Math.PI/8).translate(x,.757,z));
    ring('cap',1.53,1.23,.06,x,.75,z);
    ring('red',2.05,1.64,.13,x,.39,z);
    ring('cap',2.08,1.63,.055,x,.52,z);
    // Weathered foot of the painted masonry.
    ring('wornRed',1.48,1.42,.055,x,.045,z);
    for(let i=0;i<8;i++) {
      const a=Math.PI/8+i*Math.PI/4;
      box('red',.15,.4,.15,x+Math.cos(a)*1.85,.2,z+Math.sin(a)*1.85);
    }
  }
  // Low one-storey shopfronts facing the courtyard (+z).
  const back=-18.8, front=-15.5;
  box('wall',22,2.9,3.3,0,1.45,(back+front)/2);
  box('roof',22.5,.16,3.75,0,3.02,(back+front)/2);
  const shops=[
    {x:-8.8,w:4.4,color:'blue',shutter:'blue'},
    {x:-4.4,w:4.4,color:'orange',shutter:'dark'},
    {x:0,w:4.4,color:'crimson',shutter:'blue'},
    {x:4.4,w:4.4,color:'light',shutter:'dark'},
    {x:8.8,w:4.4,color:'yellow',shutter:'dark'}
  ];
  for(const [i,s] of shops.entries()) {
    box(s.color,s.w-.08,.8,.16,s.x,2.55,front+.09);
    box('wall',.15,2.15,.2,s.x-s.w/2+.1,1.08,front+.1);
    box('wall',.15,2.15,.2,s.x+s.w/2-.1,1.08,front+.1);
    // The photographed units mix closed shutters with a glazed service counter.
    if(i===3) {
      box('concrete',s.w-.45,.77,.08,s.x,.44,front+.1);
      box('glass',s.w-.45,1.17,.08,s.x,1.42,front+.1);
      for(const dx of [-1.25,0,1.25]) box('trim',.045,1.17,.035,s.x+dx,1.42,front+.16);
      box('trim',s.w-.45,.06,.12,s.x,.84,front+.17);
    } else {
      box(s.shutter,s.w-.65,1.95,.08,s.x,1.08,front+.1);
      for(let y=.21;y<2.04;y+=.105) box('trim',s.w-.68,.012,.012,s.x,y,front+.15);
      box('trim',s.w-.55,.07,.12,s.x,.12,front+.14);
      box('dark',.045,1.95,.08,s.x-(s.w-.65)/2,1.08,front+.15);
      box('dark',.045,1.95,.08,s.x+(s.w-.65)/2,1.08,front+.15);
    }
    // Unlettered sign panels retain the varied proportions of the row.
    if(i===2) {
      box('light',s.w*.56,.5,.035,s.x,2.57,front+.19);
      box('crimson',s.w*.48,.09,.025,s.x,2.4,front+.215);
    } else if(i===3) {
      box('dark',s.w*.59,.46,.035,s.x,2.57,front+.19);
    } else if(i===0) {
      box('light',s.w*.025,.46,.025,s.x-s.w*.32,2.57,front+.19);
    }
  }
  for(const [key,geometries] of Object.entries(batches)) {
    const geometry=mergeGeometries(geometries,false);
    geometries.forEach(g=>g.dispose());
    const mesh=new THREE.Mesh(geometry,mats[key]);
    mesh.receiveShadow=true; mesh.castShadow=key!=='paving'; group.add(mesh);
  }
  return group;
}
