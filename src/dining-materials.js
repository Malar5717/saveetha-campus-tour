import * as THREE from 'three';
import { rng, canvasTexture, makeCanvas } from './textures.js';

// The sheltered dining floor looks dusty and warm in the field footage.
// Bake the contact shade into its top face so phones need no extra shadow pass.
export function diningFloor() {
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
  // Sand reaches the tiled edge by Cassandra in the 15 Dec gate view.
  const dust = ctx.createLinearGradient(-18, 0, -15, 0);
  dust.addColorStop(0, '#b98f61');
  dust.addColorStop(.42, 'rgba(185,143,97,.58)');
  dust.addColorStop(1, 'rgba(185,143,97,0)');
  ctx.fillStyle = dust;
  for (let z = -2; z < 11; z += .05) {
    const spread = 2.1 + .42 * Math.sin(3 * z) + random() * .55;
    ctx.globalAlpha = Math.min(1, (z + 2) / 1.4) * (.87 + random() * .13);
    ctx.fillRect(-18, z, spread, .08);
  }
  ctx.globalAlpha = 1;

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
export function membraneMap(paint) {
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
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = .55;
  ctx.drawImage(paint.image,0,0,512,512);
  return canvasTexture(canvas);
}

// Keep sub-metre relief separate from the large contact-shadow map.
// The square paving visible at the counter fades under dust towards the gate.
export function pavingDetail(concrete) {
  const canvas = makeCanvas(512,512);
  const ctx = canvas.getContext('2d');
  const random = rng(7181);
  ctx.fillStyle = '#a5a5a5';
  ctx.fillRect(0,0,512,512);
  for (let y=0; y<512; y+=64) {
    for (let x=0; x<512; x+=64) {
      const tone = 213+Math.floor(random()*41);
      ctx.fillStyle = 'rgb('+tone+','+tone+','+tone+')';
      ctx.fillRect(x+1,y+1,62,62);
      ctx.fillStyle = '#fafafa';
      ctx.fillRect(x+2,y+2,60,1);
      ctx.fillRect(x+2,y+2,1,60);
      ctx.fillStyle = 'rgba(40,40,40,.19)';
      ctx.fillRect(x+1,y+62,62,1);
      ctx.fillRect(x+62,y+1,1,62);
    }
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = .65;
  ctx.drawImage(concrete.image,0,0,512,512);
  const detail = canvasTexture(canvas,{srgb:false});
  detail.repeat.set(18,8);
  return detail;
}

// The camera looks up at weathered off-white enamel. Runoff collects under
// the rim, with thinner streaks down the length of each inclined support.
export function enamel(paint) {
  const canvas = makeCanvas(512,512);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(paint.image,0,0,512,512);
  const random = rng(1111);
  for (let i=0; i<150; i++) {
    const x=random()*512, y=random()**3*512;
    const stain=ctx.createLinearGradient(0,y,0,y+120);
    stain.addColorStop(0,'rgba(96,68,45,.062)');
    stain.addColorStop(1,'rgba(110,81,52,0)');
    ctx.fillStyle=stain;
    ctx.fillRect(x,y,1+random()*5,120);
  }
  for (let i=0; i<320; i++) {
    const x=random()*512, y=random()*512;
    ctx.fillStyle='rgba(72,56,40,.38)';
    ctx.fillRect(x,y,random()**4*11+1,1+random());
  }
  const lip = ctx.createLinearGradient(0,0,0,512);
  lip.addColorStop(0,'rgba(77,55,38,.55)');
  lip.addColorStop(.055,'rgba(77,55,38,0)');
  lip.addColorStop(.94,'rgba(77,55,38,0)');
  lip.addColorStop(1,'rgba(77,55,38,.26)');
  ctx.fillStyle=lip;
  ctx.fillRect(0,0,512,512);
  return canvasTexture(canvas);
}

// One repeating group of overlapping clay tiles. Mipmaps keep the distant
// courses from breaking up into the thin lines of the old box ribs.
export function tileRoof() {
  const canvas = makeCanvas(512,512);
  const ctx = canvas.getContext('2d');
  const random = rng(110727);
  ctx.fillStyle='#4b3128';
  ctx.fillRect(0,0,512,512);
  for (let y=0; y<512; y+=64) {
    for (let x=0; x<512; x+=64) {
      const roll=ctx.createLinearGradient(x,0,x+64,0);
      roll.addColorStop(0,'#563931');
      roll.addColorStop(.14,'#ac7460');
      roll.addColorStop(.30,'#97604f');
      roll.addColorStop(.55,'#70483b');
      roll.addColorStop(.91,'#865746');
      roll.addColorStop(1,'#5b392d');
      ctx.fillStyle=roll;
      ctx.fillRect(x,y,64,64);
      ctx.fillStyle='rgba(53,32,28,'+random()*.23+')';
      ctx.fillRect(x,y,64,64);
      const base=y+57;
      const seam=new Path2D();
      seam.moveTo(x,base);
      seam.quadraticCurveTo(x+12,base-9,x+25,base);
      seam.quadraticCurveTo(x+47,base+8,x+64,base);
      ctx.strokeStyle='#46291f';
      ctx.lineWidth=9;
      ctx.stroke(seam);
      ctx.translate(0,-5);
      ctx.strokeStyle='#c99376';
      ctx.lineWidth=4;
      ctx.stroke(seam);
      ctx.translate(0,5);
    }
  }
  const map=canvasTexture(canvas);
  map.repeat.set(15,1.625);
  return new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.012,roughness:.86});
}

export function tableFinish() {
  const canvas = makeCanvas(512,128);
  const ctx = canvas.getContext('2d');
  const random = rng(727);
  ctx.fillStyle = '#714b35';
  ctx.fillRect(0,0,512,128);
  for (let i=0; i<650; i++) {
    ctx.fillStyle = random()>.5 ? 'rgba(220,174,134,.07)' : 'rgba(52,28,22,.11)';
    ctx.fillRect(random()*550-75,random()*128,25+random()*210,.3+random());
  }
  for (let i=0; i<48; i++) {
    const y=random()*128;
    ctx.beginPath();
    ctx.moveTo(0,y);
    ctx.bezierCurveTo(165,y+random()*10-5,318,y-6,512,y);
    ctx.strokeStyle='rgba(44,21,10,.19)';
    ctx.lineWidth=.4+random();
    ctx.stroke();
  }
  const map=canvasTexture(canvas);
  return new THREE.MeshStandardMaterial({map, bumpMap:map, bumpScale:.001, roughness:.61, vertexColors:true});
}

// A restrained brushed finish for the serving ledge and cylindrical tins.
// The footage does not resolve brands or text on the shelving.
export function steelFinish() {
  const canvas=makeCanvas(256,128);
  const ctx=canvas.getContext('2d');
  const sheen=ctx.createLinearGradient(0,0,256,0);
  const tones=['#77746d','#afa99c','#e7e4d7','#9f9e98','#706f67','#cdc8be','#77746d'];
  tones.forEach((tone,i)=>sheen.addColorStop(i/(tones.length-1),tone));
  ctx.fillStyle=sheen;
  ctx.fillRect(0,0,256,128);
  const random=rng(711);
  for(let i=0;i<360;i++) {
    ctx.fillStyle=random()<.5?'rgba(248,244,224,.1)':'rgba(56,50,46,.08)';
    ctx.fillRect(random()*280-70,random()*128,random()*110,.65);
  }
  return new THREE.MeshStandardMaterial({map:canvasTexture(canvas),roughness:.43,metalness:.55});
}
