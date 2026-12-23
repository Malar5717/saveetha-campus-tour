import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createWalkerAvatar } from './avatar.js';
import { diningPoint } from './food-sites.js';
import { SHOPS } from './menus.js';

export const COUNTER_TOP = 1.08;
// Local z behind the serving counter, and where the cooking happens beside him.
export const KEEPER_Z = 8.12;
export const STATION = { dx: 0.5, z: 7.72 };

const SHIRTS = { cassandra: 0xe9e4d6, cafe: 0x2f6f9f, sankar: 0xe8b64a, gg: 0x8fa9c9 };
// The awning keeps the counters dark, so the people behind them are painted lighter.
const LIFT = 1.55;
const UP = new THREE.Vector3(0, 1, 0);

const forward = (() => { const a = diningPoint(0, 0), b = diningPoint(0, 1); return { x: b.x - a.x, z: b.z - a.z }; })();
export const KEEPER_YAW = Math.atan2(forward.x, forward.z);
export const CUSTOMER_YAW = Math.atan2(-forward.x, -forward.z);

// Eyes, and a mouth that opens for talking and chewing.
export function addFace(head, { moustache = false } = {}) {
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.6 });
  const face = new THREE.Group();
  for (const x of [-0.052, 0.052]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), dark);
    eye.scale.set(0.8, 1.15, 0.5);
    eye.position.set(x, 0.203, -0.139);
    face.add(eye);
  }
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 6), new THREE.MeshStandardMaterial({ color: 0x7c2f2a, roughness: 0.8 }));
  mouth.position.set(0, 0.128, -0.122);
  face.add(mouth);
  if (moustache) {
    const hair = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0115, 6, 12, Math.PI), dark);
    hair.scale.set(1.15, 0.6, 1);
    hair.position.set(0, 0.146, -0.136);
    face.add(hair);
  }
  head.add(face);
  const open = (amount) => mouth.scale.set(1 - amount * 0.25, 0.16 + amount * 0.62, 0.4);
  open(0);
  return { group: face, open };
}

// A checked towel over the left shoulder.
function towel() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  c.fillStyle = '#f4efe4';
  c.fillRect(0, 0, 64, 64);
  c.fillStyle = '#c8322b99';
  for (let i = 4; i < 64; i += 16) { c.fillRect(i, 0, 6, 64); c.fillRect(0, i, 64, 6); }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
  const parts = [
    new THREE.BoxGeometry(0.12, 0.3, 0.016).rotateX(0.05).translate(-0.12, 0.38, -0.215),
    new THREE.BoxGeometry(0.12, 0.016, 0.4).translate(-0.12, 0.537, -0.01),
    new THREE.BoxGeometry(0.12, 0.34, 0.016).translate(-0.12, 0.36, 0.205),
  ];
  return new THREE.Mesh(mergeGeometries(parts), material);
}

// Freezes the avatar as it stands into one mesh with painted corners.
function bake(root) {
  root.updateMatrixWorld(true);
  const parts = [];
  const visit = (o) => {
    if (!o.visible) return;
    if (o.isMesh) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      const colors = new Float32Array(g.attributes.position.count * 3);
      const c = o.material.map ? new THREE.Color(0xe7c9bd) : o.material.color;
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      parts.push(g.setAttribute('color', new THREE.BufferAttribute(colors, 3)));
    }
    o.children.forEach(visit);
  };
  visit(root);
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

const metal = () => new THREE.MeshStandardMaterial({ color: 0xc9cdd0, roughness: 0.32, metalness: 0.55 });
const lathe = (points, n = 22) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), n);

// A gas stove with a pan, a mixer, and the two tumblers of a stretched coffee.
function buildStation() {
  const root = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide });
  const steel = metal();
  steel.side = THREE.DoubleSide;
  const add = (to, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };

  const cook = new THREE.Group();
  add(cook, new THREE.BoxGeometry(0.42, 0.07, 0.36), steel, 0, 0.035);
  add(cook, new THREE.TorusGeometry(0.085, 0.012, 6, 20).rotateX(Math.PI / 2), dark, 0, 0.08);
  const flame = add(cook, new THREE.ConeGeometry(0.1, 0.05, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x4aa3ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }), 0, 0.1);
  add(cook, lathe([[0, 0.11], [0.1, 0.113], [0.17, 0.165], [0.178, 0.17]]), dark);
  add(cook, new THREE.CylinderGeometry(0.011, 0.014, 0.2, 7).rotateZ(Math.PI / 2 - 0.12), dark, 0.27, 0.178);
  const bitGeometry = new THREE.BoxGeometry(0.02, 0.011, 0.016);
  const bits = Array.from({ length: 34 }, (_, i) => {
    const mesh = add(cook, bitGeometry, null);
    const a = i * 2.4, r = 0.13 * Math.sqrt((i + 0.5) / 34);
    return { mesh, a, r, hop: (i * 0.618) % 1 };
  });
  const bitMaterials = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ roughness: 0.7 }));
  bits.forEach((bit, i) => { bit.mesh.material = bitMaterials[i % 3]; });

  const blend = new THREE.Group();
  add(blend, new THREE.CylinderGeometry(0.075, 0.09, 0.1, 14), new THREE.MeshStandardMaterial({ color: 0xd9dcdd, roughness: 0.45 }), 0, 0.05);
  add(blend, new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd23b2f }), 0, 0.055, -0.085);
  const drink = add(blend, new THREE.CylinderGeometry(0.066, 0.052, 0.13, 14), new THREE.MeshStandardMaterial({ roughness: 0.4 }), 0, 0.18);
  add(blend, new THREE.CylinderGeometry(0.076, 0.056, 0.22, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8f3f5, transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide }), 0, 0.215);
  add(blend, new THREE.CylinderGeometry(0.08, 0.078, 0.022, 14), dark, 0, 0.335);

  const pour = new THREE.Group();
  const tumbler = () => add(pour, lathe([[0, 0], [0.028, 0], [0.036, 0.085], [0.034, 0.085], [0.026, 0.006], [0, 0.006]], 16), steel);
  const high = tumbler(), low = tumbler();
  const stream = add(pour, new THREE.CylinderGeometry(0.0055, 0.0035, 1, 7), new THREE.MeshStandardMaterial({ roughness: 0.4 }));

  const puff = document.createElement('canvas');
  puff.width = puff.height = 64;
  const c = puff.getContext('2d'), glow = c.createRadialGradient(32, 32, 2, 32, 32, 31);
  glow.addColorStop(0, 'rgba(255,255,255,.55)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, 64, 64);
  const puffMap = new THREE.CanvasTexture(puff);
  const steam = Array.from({ length: 7 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMap, transparent: true, depthWrite: false, opacity: 0 }));
    root.add(sprite);
    return { sprite, at: i / 7 };
  });

  const ladle = new THREE.Group();
  add(ladle, new THREE.CylinderGeometry(0.006, 0.006, 0.26, 6), steel, 0, 0.1);
  add(ladle, new THREE.BoxGeometry(0.06, 0.006, 0.05), steel, 0, -0.03);
  root.add(cook, blend, pour, ladle);

  return { root, cook, blend, pour, ladle, flame, bits, bitMaterials, drink, high, low, stream, steam };
}

export function createKeepers(scene) {
  const place = (x, z) => diningPoint(x, z);
  const live = createWalkerAvatar('male', { skin: 0xb97a52, hair: 0x1b1614, sleeveInner: 0xb97a52, accent: 0xffffff, bottom: 0x3a4a63, shoe: 0x3b2a20, top: 0xffffff });
  const face = addFace(live.head, { moustache: true });
  live.torso.add(towel());
  const shirt = live.materials.top;
  const lifted = new Set();
  live.group.traverse((o) => {
    if (o.isMesh && o.material.color && !lifted.has(o.material)) { lifted.add(o.material); o.material.color.multiplyScalar(LIFT); }
  });
  const wear = (shop) => shirt.color.setHex(SHIRTS[shop.id]).multiplyScalar(LIFT);
  const stand = (shop, dt, lean = 0) => {
    const p = place(shop.x, KEEPER_Z - lean);
    live.update({ x: p.x, y: 0, z: p.z, yaw: KEEPER_YAW, speed: 0, runPhase: 0, flight: null, ground: 0, rolling: null, rollBlend: 0, stunDuration: 1 }, dt);
  };

  // Everyone who is not serving stands still as a single mesh.
  const row = new THREE.Group();
  row.name = 'canteen-keepers';
  const still = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const idle = new Map();
  live.group.visible = true;
  for (const shop of SHOPS) {
    wear(shop);
    stand(shop, 0);
    const mesh = new THREE.Mesh(bake(live.group), still);
    idle.set(shop, mesh);
    row.add(mesh);
  }
  live.group.visible = false;
  const station = buildStation();
  station.root.visible = false;
  scene.add(row, live.group, station.root);

  const target = new THREE.Vector3(), other = new THREE.Vector3(), mid = new THREE.Vector3();
  let serving = null, clock = 0;

  // Local spots at this shop, in metres from the middle of its counter.
  const spot = (out, dx, y, z) => { const p = place(serving.x + dx, z); return out.set(p.x, y, p.z); };

  return {
    row,
    avatar: live,
    // act: { prep, work 0..1, offer 0..1, talk 0..1, item }
    update(dt, shop, near, act = {}) {
      row.visible = near;
      if (serving !== shop) {
        if (serving) idle.get(serving).visible = true;
        serving = shop;
        live.group.visible = Boolean(shop);
        if (shop) { idle.get(shop).visible = false; wear(shop); }
      }
      station.root.visible = Boolean(shop && act.prep && act.prep !== 'pick' && act.work > 0);
      if (!shop) return;
      clock += dt;
      const { prep, work = 0, offer = 0, talk = 0, item } = act;
      stand(shop, dt, 0.1 * offer);
      face.open(talk);
      if (station.root.visible) {
        const p = place(shop.x + STATION.dx, STATION.z);
        station.root.position.set(p.x, COUNTER_TOP, p.z);
        station.root.rotation.y = KEEPER_YAW;
        for (const kind of ['cook', 'blend', 'pour']) station[kind].visible = kind === prep;
        station.ladle.visible = prep === 'cook';
        const color = item?.color ?? 0xd6b070;
        if (prep === 'cook') {
          station.bitMaterials[0].color.setHex(color);
          station.bitMaterials[1].color.setHex(color).multiplyScalar(0.8);
          station.bitMaterials[2].color.setHex(0x6f9a4a);
          station.flame.scale.y = 1 + 0.35 * Math.sin(clock * 31);
          for (const { mesh, a, r, hop } of station.bits) {
            const turn = a + clock * 1.7, jump = Math.max(0, Math.sin(clock * 5.2 + hop * 6.3)) ** 6;
            mesh.position.set(Math.cos(turn) * r, 0.128 + r * r * 1.2 + jump * 0.09, Math.sin(turn) * r);
            mesh.rotation.set(jump * 5, turn, 0);
          }
          const swing = clock * 5.2;
          spot(target, STATION.dx + Math.cos(swing) * 0.06, COUNTER_TOP + 0.3 + Math.sin(swing * 2) * 0.015, STATION.z + 0.07 + Math.sin(swing) * 0.05);
          live.reach('right', target, work);
          live.hand('right', mid);
          station.root.worldToLocal(station.ladle.position.copy(mid)).y -= 0.12;
          station.ladle.rotation.set(0.25, 0, Math.cos(swing) * 0.25);
          spot(other, STATION.dx - 0.62, COUNTER_TOP + 0.12, STATION.z + 0.14);
          live.reach('left', other, work * 0.8);
        } else if (prep === 'blend') {
          station.drink.material.color.setHex(color);
          station.drink.scale.y = 1 + 0.14 * Math.sin(clock * 40);
          station.blend.position.x = Math.sin(clock * 70) * 0.002;
          spot(target, STATION.dx - 0.02, COUNTER_TOP + 0.38, STATION.z + 0.02);
          live.reach('right', target, work);
        } else {
          // One tumbler climbs while the other drops, and the coffee stretches between.
          const lift = 0.5 - 0.5 * Math.cos(clock * 2.6);
          spot(target, 0.1, 1.36 + 0.24 * lift, 7.74);
          spot(other, 0.02, 1.26 - 0.1 * lift, 7.74);
          live.reach('right', target, work);
          live.reach('left', other, work);
          live.hand('right', mid);
          station.root.worldToLocal(station.high.position.copy(mid));
          live.hand('left', mid);
          station.root.worldToLocal(station.low.position.copy(mid));
          station.high.position.z -= 0.05;
          station.low.position.z -= 0.05;
          station.high.position.y -= 0.02;
          station.low.position.y -= 0.04;
          station.high.rotation.z = 0.5 + 1.2 * lift;
          const top = station.high.position, bottom = station.low.position;
          const lip = target.set(top.x - 0.03, top.y + 0.02, top.z), cup = other.set(bottom.x, bottom.y + 0.03, bottom.z);
          const drop = Math.max(0.01, lip.distanceTo(cup));
          station.stream.visible = lift > 0.15;
          station.stream.material.color.setHex(color);
          station.stream.position.lerpVectors(lip, cup, 0.5);
          station.stream.quaternion.setFromUnitVectors(UP, lip.sub(cup).normalize());
          station.stream.scale.y = drop;
        }
        for (const { sprite, at } of station.steam) {
          const t = (clock * 0.45 + at) % 1;
          const hot = prep !== 'blend';
          sprite.visible = hot;
          sprite.position.set(Math.sin(at * 40 + t * 3) * 0.05 + (prep === 'pour' ? -0.45 : 0), 0.2 + t * 0.55, Math.cos(at * 23 + t * 2) * 0.04);
          sprite.scale.setScalar(0.1 + t * 0.22);
          sprite.material.opacity = 0.5 * Math.sin(Math.PI * t) * work;
        }
      }
      if (offer > 0) {
        spot(target, -0.03, 1.27, 7.62);
        live.reach('right', target, offer);
      }
    },
    hand: (out) => live.hand('right', out),
  };
}
