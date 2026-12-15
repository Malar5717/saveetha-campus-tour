import * as THREE from 'three';
import { blockToWorld, BLOCK } from './site.js';
import { MeshBuilder, ringSolid } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';

// Approximate positions from the campus visual audit, in scene metres.
export const CLOCK = { x: 44, z: 239, r: 7 };
export const SEC_SIGN = blockToWorld(75, -12);

function labelTexture(draw, width = 1024, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const c = canvas.getContext('2d');
  draw(c, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildCampusFeatures(tex) {
  const group = new THREE.Group();
  group.name = 'campus-identity-and-inner-amphitheatre';
  const colliders = { circles: [], obbs: [], arcs: [] };
  const stone = new MeshBuilder(), band = new MeshBuilder();
  // Semicircle opens north; breaks form radial aisles and keep the central path open.
  const sectors = [[Math.PI / 2 + .08, 2.04], [2.18, 2.85], [3.43, 4.10], [4.24, 3 * Math.PI / 2 - .08]];
  for (let row = 0; row < 5; row++) {
    const inner = 10 + row * 2.15, outer = inner + 2.15, y = .22 + row * .24;
    for (const [th0, th1] of sectors) {
      ringSolid({ rIn: inner, rOut: outer, y0: 0, y1: y, th0, th1, faces: 'tiose', su: 1.3, sv: .5 }, stone);
      ringSolid({ rIn: inner, rOut: inner + .12, y0: y + .006, y1: y + .006, th0, th1, faces: 't' }, band);
      if (row >= 2) colliders.arcs.push({ x: 0, z: 0, rIn: inner, rOut: outer, mid: (th0 + th1) / 2, half: (th1 - th0) / 2 });
    }
  }
  group.add(mesh(stone.build(), concreteMaterial(tex, '#a7a49b', { roughness: .97 }), { name: 'inner-stone-seating' }));
  group.add(mesh(band.build(), concreteMaterial(tex, '#565953', { roughness: .95 }), { name: 'stone-tier-edges', cast: false }));

  // Tilted planted clock face and striped kerb: the clock is distinct from the fountain.
  const clock = new THREE.Group(); clock.position.set(CLOCK.x, 0, CLOCK.z);
  const kerb = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, .38, 32), new THREE.MeshStandardMaterial({ color: '#d9d2b8', roughness: 1 }));
  kerb.position.y = .19; clock.add(kerb);
  const turfGeometry = new THREE.CylinderGeometry(6.7, 6.7, 1, 48);
  const positions = turfGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const z = positions.getZ(i);
    positions.setY(i, positions.getY(i) > 0 ? 2.25 - z * Math.tan(.3) : .38);
  }
  turfGeometry.computeVertexNormals();
  const turf = new THREE.Mesh(turfGeometry, new THREE.MeshStandardMaterial({ color: '#436d34', roughness: 1 }));
  clock.add(turf);
  const faceTexture = labelTexture((c,w,h) => {
    c.fillStyle = '#426b35'; c.fillRect(0,0,w,h);
    c.fillStyle = '#b64330'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 76px Georgia';
    for (let n=1;n<=12;n++) { const a=n*Math.PI/6; c.fillText(String(n),w/2+Math.sin(a)*w*.405,h/2-Math.cos(a)*h*.39); }
    c.strokeStyle = '#eeeadd'; c.lineCap = 'round'; c.lineWidth = 13;
    c.beginPath(); c.moveTo(w/2,h/2); c.lineTo(w/2+w*.19,h/2-h*.19); c.moveTo(w/2,h/2); c.lineTo(w/2-w*.07,h/2-h*.27); c.stroke();
  },1024,1024);
  const face = new THREE.Mesh(new THREE.CircleGeometry(5.55, 48), new THREE.MeshStandardMaterial({ map: faceTexture, roughness: 1, side: THREE.DoubleSide }));
  face.rotation.x = -Math.PI / 2 + .3; face.position.set(0,2.27,0); clock.add(face);
  group.add(clock); colliders.circles.push({ ...CLOCK });

  const sign = new THREE.Group(); sign.position.set(SEC_SIGN.x,0,SEC_SIGN.z); sign.rotation.y = Math.PI / 2 - BLOCK.a;
  const base = new THREE.Mesh(new THREE.BoxGeometry(10,.45,1.1), new THREE.MeshStandardMaterial({ color:'#eee9dc', roughness:.9 })); base.position.y=.23; sign.add(base);
  const label = labelTexture((c,w,h) => {
    c.clearRect(0,0,w,h); c.textAlign='center'; c.textBaseline='middle';
    c.font='bold 115px sans-serif'; c.fillStyle='#f8f6ef'; c.fillText('\u0b9a\u0bbf\u0bb1\u0baa\u0bcd\u0baa\u0bc1',w*.31,h*.51);
    c.font='bold 170px sans-serif'; c.fillStyle='#b63228'; c.fillText('SEC',w*.74,h*.53);
  });
  const letters = new THREE.Mesh(new THREE.PlaneGeometry(9.5,2.35), new THREE.MeshStandardMaterial({ map:label, transparent:true, side:THREE.DoubleSide, roughness:.8, alphaTest:.05 }));
  letters.position.y=1.58; sign.add(letters); group.add(sign);
  const c = Math.cos(BLOCK.a), s = Math.sin(BLOCK.a);
  colliders.obbs.push({ x:SEC_SIGN.x,z:SEC_SIGN.z,hu:.55,hv:5,ux:c,uz:s });
  return { group, colliders };
}
