import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// An interpretive interior, deliberately independent of a campus location.
export function buildSolai() {
  const group=new THREE.Group(), ceiling=new THREE.Group(); ceiling.name='solai-ceiling'; group.add(ceiling);
  const boxes=[],circles=[],obbs=[];
  const colors={floor:0xa77a4d,grain:0x795639,wall:0xd5cabb,cream:0xeee6d6,black:0x28282a,orange:0xd77732,glass:0x819594,metal:0x7c817c,wood:0x876344,white:0xf4eee1,pink:0xd25287,seat:0xe47ba7,gold:0xd7a84b,food:0xb77a42,green:0x61804e,light:0xffe3a2};
  const materials=Object.fromEntries(Object.entries(colors).map(([k,color])=>[k,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide})]));
  const parts={}, overhead={};
  const add=(key,geo,top=false)=>{const bucket=top?overhead:parts;(bucket[key] ||= []).push(geo);};
  const box=(key,w,h,d,x,y,z,top=false)=>add(key,new THREE.BoxGeometry(w,h,d).translate(x,y,z),top);
  const cyl=(key,r1,r2,h,x,y,z,top=false)=>add(key,new THREE.CylinderGeometry(r1,r2,h,12).translate(x,y,z),top);
  const obstacle=(x,z,w,d,extra)=>obbs.push({x,z,hu:w/2,hv:d/2,ux:1,uz:0,...extra});
  box('floor',24,.15,36,0,-.075,0);
  // Narrow seams and alternating boards suggest a polished wood floor.
  for(let x=-11.75;x<12;x+=.5) box('grain',.018,.004,36,x,.005,0);
  for(let z=-17.5;z<18;z+=2) for(let x=-11.5;x<12;x+=1) box('grain',.48,.005,.015,x,.007,z+((Math.round(x*2)%2)*.6));
  box('wall',.18,5,36,-12,2.5,0); box('wall',.18,5,36,12,2.5,0);
  box('wall',24,5,.18,0,2.5,-18);box('wall',9,5,.18,-7.5,2.5,18);box('wall',9,5,.18,7.5,2.5,18);
  obstacle(-12,0,.18,36);obstacle(12,0,.18,36);obstacle(0,-18,24,.18);obstacle(-7.5,18,9,.18);obstacle(7.5,18,9,.18);
  box('black',24,.2,36,0,5.05,0,true);
  for(const z of [-15,-9,-3,3,9,15]) {
    box('light',20,.045,.08,0,4.91,z,true);
    for(const x of [-6,6]) {cyl('metal',.025,.025,.6,x,4.65,z,true);cyl('gold',.22,.12,.25,x,4.3,z,true);cyl('light',.13,.13,.1,x,4.14,z,true);}
  }
  // Counters along both walls retain a wide, unobstructed central route.
  for(const side of [-1,1]) for(const z of [-12,-5,2,9]) {
    const x=side*10.4;
    box('orange',2.9,1.05,5.8,x,.525,z);box('white',3,.1,5.9,x,1.1,z);
    box('black',.13,1.05,5.8,side*11.88,3.65,z);
    box('cream',.08,.12,5.5,side*11.78,3.65,z);
    box('glass',.08,1.3,5.2,side*11.75,2.25,z);
    for(const dz of [-2.5,0,2.5]) box('metal',.09,1.45,.06,side*11.68,2.25,z+dz);
    // Display trays and small food items, visible from the aisle.
    for(const dz of [-1.8,-.9,0,.9,1.8]) {
      box('metal',.7,.06,.65,side*9.85,1.18,z+dz);
      cyl('food',.18,.24,.1,side*9.85,1.26,z+dz);
    }
    obstacle(x,z,2.9,5.8);
  }
  // Dining tables and chairs sit between the counters and the central aisle.
  for(const side of [-1,1]) for(const z of [-12,-6,0,6,12]) {
    const x=side*5.4;
    box('white',2.2,.1,2.5,x,.76,z);box('metal',.12,.72,.12,x,.37,z);
    for(const dz of [-1.7,1.7]) {
      box('seat',1.2,.11,.6,x,.48,z+dz);box('pink',1.2,.65,.1,x,.82,z+dz+Math.sign(dz)*.25);
      for(const dx of [-.48,.48]) for(const d of [-.2,.2]) box('metal',.045,.45,.045,x+dx,.23,z+dz+d);
    }
    obstacle(x,z,2.2,2.5,{maxY:.81,surface:true});
    for(const dz of [-1.7,1.7]) {
      obstacle(x,z+dz,1.2,.6,{maxY:.535,surface:true,seat:{faceX:0,faceZ:-Math.sign(dz)}});
      obstacle(x,z+dz+Math.sign(dz)*.25,1.2,.1,{minY:.535,maxY:1.15});
    }
  }
  // The photographed sign is the only named frontage in this interpretation.
  const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=256;
  const ctx=signCanvas.getContext('2d');ctx.fillStyle='#1e2424';ctx.fillRect(0,0,1024,256);ctx.fillStyle='#e8e7ff';ctx.shadowColor='#b7c7ff';ctx.shadowBlur=18;ctx.font='bold 126px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('SOLAI HALL',512,135);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(7,1.75),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(signCanvas)}));sign.position.set(0,3.35,-17.88);group.add(sign);
  for(const [bucket,parent] of [[parts,group],[overhead,ceiling]]) for(const [key,geos] of Object.entries(bucket)) {
    const geometry=mergeGeometries(geos);geos.forEach(g=>g.dispose());parent.add(new THREE.Mesh(geometry,materials[key]));
  }
  return {group,boxes,circles,obbs};
}
