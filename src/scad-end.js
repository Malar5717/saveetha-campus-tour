import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBuilder, box } from './geometry.js';
import { concreteMaterial, mesh } from './materials.js';
import * as T from './textures.js';

// The raised glazed end and V supports in SCAD drone photo 039. The satellite
// footprint and old photograph do not establish exact dimensions or position.
export function buildScadEnd(scene, tex) {
  const x = -4, z = -153, w = 17, d = 9, base = 7, top = 15;
  const frame = new MeshBuilder();
  box(frame, -w/2, w/2, base, base + .65, -d/2, d/2);
  box(frame, -w/2, w/2, top - .8, top, -d/2, d/2);
  for (const px of [-w/2, 0, w/2]) box(frame, px - .3, px + .3, base, top, -d/2, d/2);
  box(frame, -w/2, w/2, 10.8, 11.25, -d/2, d/2);
  const frameGeo = frame.build().translate(x, 0, z);
  scene.add(mesh(frameGeo, concreteMaterial(tex, '#d9d9d3', { paint: true }), { name: 'scad-end-frame' }));
  const glass = new MeshBuilder();
  box(glass, -w/2 + .2, w/2 - .2, base + .65, top - .8, -d/2 + .12, d/2 - .12);
  scene.add(mesh(glass.build().translate(x, 0, z), new THREE.MeshStandardMaterial({ color: '#34464a', roughness: .3, metalness: .35 }), { name: 'scad-end-glass' }));
  const beams = [];
  const beam = (a, b) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const dir = to.clone().sub(from);
    const g = new THREE.BoxGeometry(.55, dir.length(), .55);
    g.rotateZ(-Math.atan2(dir.x, dir.y));
    g.translate((from.x + to.x)/2 + x, (from.y + to.y)/2, (from.z + to.z)/2 + z);
    beams.push(g);
  };
  for (const side of [-1, 1]) {
    const zz = side * (d/2 - .6);
    beam([-w/2 + .7, base, zz], [-w/4, .2, zz]);
    beam([0, base, zz], [-w/4, .2, zz]);
    beam([0, base, zz], [w/4, .2, zz]);
    beam([w/2 - .7, base, zz], [w/4, .2, zz]);
  }
  scene.add(mesh(mergeGeometries(beams), concreteMaterial(tex, '#777c7a'), { name: 'scad-v-supports' }));
  const c = T.makeCanvas(512, 128), ctx = c.getContext('2d');
  ctx.fillStyle = '#273437'; ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#d5dddd'; ctx.font = 'bold 48px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SIMATS', 256, 48); ctx.fillText('SCAD', 256, 105);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 4.1), new THREE.MeshBasicMaterial({ map: T.canvasTexture(c) }));
  label.position.set(x, 11, z + d/2 + .02);
  scene.add(label);
  // Two conservative footings, rather than a solid collision box under the
  // elevated storeys. They also keep planted trunks out of the supports.
  return [-w/4, w/4].map(dx => ({ x: x + dx, z, hu: 1, hv: d/2, ux: 1, uz: 0 }));
}
