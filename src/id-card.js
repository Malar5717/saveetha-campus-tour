import * as THREE from 'three';
import { collegeSeal } from './coach.js';
import { pipe } from './loft.js';
import { canvasTexture, makeCanvas } from './textures.js';

const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const { lerp } = THREE.MathUtils;

// A made-up student card. It carries no real name, number or photograph.
function cardFace() {
  const canvas = makeCanvas(256, 384), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f7f8f5';
  ctx.fillRect(0, 0, 256, 384);
  ctx.fillStyle = '#164a86';
  ctx.fillRect(0, 0, 256, 96);
  ctx.save();
  ctx.translate(44, 48);
  ctx.scale(0.36, 0.36);
  collegeSeal(ctx);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 27px Arial';
  ctx.fillText('SAVEETHA', 88, 34);
  ctx.font = 'bold 14px Arial';
  ctx.fillText('ENGINEERING', 88, 58);
  ctx.fillText('COLLEGE', 88, 76);
  ctx.fillStyle = '#c4d5e4';
  ctx.fillRect(72, 118, 112, 130);
  ctx.fillStyle = '#41566c';
  ctx.beginPath();
  ctx.arc(128, 168, 27, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(128, 249, 48, 44, 0, Math.PI, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = '#164a86';
  ctx.textAlign = 'center';
  ctx.font = 'bold 32px Arial';
  ctx.fillText('STUDENT', 128, 280);
  ctx.fillStyle = '#26323d';
  for (let i = 0, x = 48; x < 206; i++, x += 4 + (i * 7) % 5) ctx.fillRect(x, 312, 1 + (i * 5) % 3, 40);
  return canvasTexture(canvas, { repeat: false });
}

// The card on its lanyard, worn on the avatar's chest from the first time it is put on.
export function createIdCard(avatar) {
  const group = new THREE.Group();
  group.name = 'id-card';
  const ribbon = new THREE.MeshStandardMaterial({ color: '#1b58a4', roughness: 0.7 });
  const neck = [[0, 0.505, 0.082], [0.07, 0.505, 0.045], [0.098, 0.47, -0.03], [0.075, 0.38, -0.118], [0.03, 0.25, -0.143], [0, 0.205, -0.148],
    [-0.03, 0.25, -0.143], [-0.075, 0.38, -0.118], [-0.098, 0.47, -0.03], [-0.07, 0.505, 0.045], [0, 0.505, 0.082]];
  group.add(new THREE.Mesh(pipe(neck, 0.0075, 6, 60), ribbon));
  const front = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 });
  if (typeof document !== 'undefined') front.map = cardFace();
  const card = new THREE.Group();
  card.position.set(0, 0.132, -0.152);
  const holder = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.134, 0.006), ribbon);
  // Printed on both sides, so the student can read it too.
  const print = new THREE.PlaneGeometry(0.084, 0.126).translate(0, 0, 0.0035);
  const faces = [new THREE.Mesh(print, front), new THREE.Mesh(print.clone().rotateY(Math.PI), front)];
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.01).translate(0, 0.072, 0), new THREE.MeshStandardMaterial({ color: '#b9bec2', roughness: 0.3, metalness: 0.9 }));
  card.add(holder, ...faces, clip);
  group.add(card);
  group.visible = false;
  avatar.torso.add(group);

  const hold = new THREE.Vector3();
  let amount = 0;
  return {
    group,
    get worn() { return amount === 1; },
    // 0 is out of sight, 1 is on. In between it is held up, lifted over the head and let down.
    set(k) {
      amount = k;
      group.visible = k > 0.02;
      const held = smooth(k / 0.12), up = smooth((k - 0.26) / 0.24), down = smooth((k - 0.54) / 0.2), wide = 1 + 0.75 * up * (1 - down);
      group.position.set(0, lerp(lerp(lerp(-0.35, 0.24, held), 0.42, up), 0, down), lerp(lerp(-0.27, -0.05, up), 0, down));
      group.scale.set(wide, 1, wide);
      card.rotation.x = 0.5 * up * (1 - down) + 0.12 * Math.sin(k * 40) * (1 - smooth((k - 0.7) / 0.3)) * down;
    },
    // Both hands carry the lanyard, then let go. The right one straightens the card.
    hands() {
      if (amount <= 0 || amount >= 1) return;
      const letGo = 1 - smooth((amount - 0.72) / 0.1), first = smooth(amount / 0.12);
      for (const side of ['left', 'right']) {
        const s = side === 'left' ? -1 : 1;
        avatar.torso.updateWorldMatrix(true, true);
        if (letGo > 0) avatar.reach(side, group.localToWorld(hold.set(s * 0.115, 0.43, -0.05)), first * letGo);
        else if (s > 0) avatar.reach(side, card.localToWorld(hold.set(0.03, -0.05, -0.04)), Math.sin(Math.PI * smooth((amount - 0.82) / 0.18)));
      }
    },
  };
}
