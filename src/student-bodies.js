import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createWalkerAvatar } from './avatar.js';

// Invented students. A few nearest the camera use the walker's jointed figure,
// and the rest are low-polygon copies of it baked in a few poses. Every far body
// and head shares one batch, so a crowd costs one draw call.
const JOINTED = { low: 2, mid: 3, high: 5 };
const CAPACITY = 64;
// Metres from the camera. The second of each pair is where it lets go again.
const SHOW = 108, HIDE = 112;
const JOIN = 30, LEAVE = 34;
// How much nearer a newcomer must be to take a jointed figure from someone.
const KEEP = 1.5;

const POSES = 8, STANDING = POSES;
// Metres. One cycle of `phase` carries the body STRIDE forward, and a foot stays
// down for half of it, so the planted foot travels back exactly as far.
const STRIDE = 1.4;
const THIGH = 0.4, SHIN = 0.37, SOLE = 0.0625;
const STAND_HIP = THIGH + SHIN + SOLE;
const NECK = 0.508, HEAD_CENTRE = 0.187, HEAD_SCALE = 1.07;

// Joint names of the left and right side, spelled out so no string is made per frame.
const SIDES = ['l', 'r'].map((side) => Object.fromEntries(['Thigh', 'Shin', 'Foot', 'ShPitch', 'ShRoll', 'Elbow'].map((name) => [name, side + name])));

// Six everyday outfits. A short sleeve shows skin below the elbow.
const LOOKS = [
  { skin: 0xa56e47, hair: 0x120e0d, male: { top: 0x2f5d8a, bottom: 0xa8916b, shoe: 0x4a3426, short: false }, female: { top: 0x8a2f45, bottom: 0x28344a, shoe: 0xd9d4c8 } },
  { skin: 0xc8936a, hair: 0x1c130e, male: { top: 0xe8e6de, bottom: 0x2a2c33, shoe: 0x1d1b1a, short: false }, female: { top: 0xd29a2e, bottom: 0xe6dfcf, shoe: 0x8a5a38 } },
  { skin: 0x8d5a3b, hair: 0x0e0c0c, male: { top: 0x8c2f2b, bottom: 0x3a567a, shoe: 0xd5d5d2, short: true }, female: { top: 0x1f7a78, bottom: 0x22242a, shoe: 0x3b2a20 } },
  { skin: 0xb9805a, hair: 0x14100e, male: { top: 0x7d8288, bottom: 0x23272f, shoe: 0xb9bcc0, short: true }, female: { top: 0xc4587a, bottom: 0x25324f, shoe: 0xf1efe9 } },
  { skin: 0x9a6340, hair: 0x0e0c0c, male: { top: 0x5f6b38, bottom: 0x3b3a3c, shoe: 0x2b211b, short: false }, female: { top: 0x6b5a96, bottom: 0x3f5f86, shoe: 0x2e2d33 } },
  { skin: 0xd09c72, hair: 0x24170f, male: { top: 0xc9892b, bottom: 0x27344f, shoe: 0x6b4a32, short: true }, female: { top: 0x3f7d46, bottom: 0xb9a88a, shoe: 0x5a3b2a } },
];
const GENDERS = ['male', 'female'];
const variantOf = (s) => (s.gender === 'female' ? LOOKS.length : 0) + s.look;

function palette(look, gender, out = {}) {
  const { skin, hair, [gender]: wear } = LOOKS[look];
  return Object.assign(out, { skin, hair, top: wear.top, accent: wear.top, sleeveInner: wear.short ? skin : wear.top, bottom: wear.bottom, shoe: wear.shoe });
}

// Joint angles of a relaxed walk, blended from standing by `walking` 0..1 and
// tucked up by a jump of `lift` metres. Fills and returns `out`.
function stride(phase, walking, lift, out) {
  const turn = phase / (Math.PI * 2), tuck = Math.min(1, lift / 0.4), swing = Math.cos(phase) * walking;
  const hip = STAND_HIP + (0.801 - 0.026 * Math.cos(phase * 2) - STAND_HIP) * walking;
  out.hipX = out.hipZ = 0;
  out.hipY = hip;
  out.torsoTilt = -0.05 * walking;
  out.torsoYaw = 0.05 * swing;
  for (let side = 0; side < 2; side++) {
    const u = (((turn + side * 0.5) % 1) + 1) % 1, t = (u % 0.5) * 2;
    let ahead, height, toe;
    if (u < 0.5) {
      // Planted: straight back under the body, the ankle rising only where the leg runs out.
      ahead = STRIDE * (0.25 - u);
      height = Math.max(SOLE, hip - Math.sqrt((THIGH + SHIN) ** 2 - ahead ** 2));
      toe = Math.sign(ahead) * (height - SOLE) * 6;
    } else {
      ahead = STRIDE * 0.25 * -Math.cos(Math.PI * t);
      height = SOLE + 0.027 + 0.06 * Math.sin(Math.PI * t);
      toe = 0.16 * -Math.cos(Math.PI * t);
    }
    ahead *= walking;
    const down = hip - SOLE - (height - SOLE) * walking;
    const reach = Math.min(Math.hypot(ahead, down), THIGH + SHIN);
    const knee = Math.acos(THREE.MathUtils.clamp((reach ** 2 - THIGH ** 2 - SHIN ** 2) / (2 * THIGH * SHIN), -1, 1));
    const thigh = Math.atan2(ahead, down) + Math.atan2(SHIN * Math.sin(knee), THIGH + SHIN * Math.cos(knee));
    const key = SIDES[side], sign = side ? 1 : -1;
    out[key.Thigh] = thigh + tuck * (side ? 0.5 : 0.95);
    out[key.Shin] = -knee - tuck * (side ? 1.2 : 1.6);
    out[key.Foot] = toe * walking;
    // Each arm swings against the leg on its own side.
    out[key.ShPitch] = sign * 0.3 * swing + tuck * 0.5;
    out[key.ShRoll] = sign * (0.09 + tuck * 0.5);
    out[key.Elbow] = 0.16 + 0.12 * walking + 0.08 * sign * swing + tuck * 0.5;
  }
  return out;
}

// The far figure, built on the same joints as the jointed one.
function lowFigure(gender) {
  const female = gender === 'female';
  const root = new THREE.Group();
  const joint = (parent, x, y, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const part = (parent, geometry, key, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry);
    mesh.userData.key = key;
    mesh.position.set(0, y, z);
    parent.add(mesh);
    return mesh;
  };
  const tube = (top, bottom, length, sides = 6) => new THREE.CylinderGeometry(top, bottom, length, sides, 1);
  const pelvis = joint(root, 0, STAND_HIP);
  part(pelvis, tube(0.124, 0.11, 0.15, 8).scale(1, 1, 0.72), 'bottom', -0.015);
  const legs = [-0.082, 0.082].map((x) => {
    const hip = joint(pelvis, x, 0), knee = joint(hip, 0, -THIGH), ankle = joint(knee, 0, -SHIN);
    part(hip, tube(0.078, 0.057, THIGH), 'bottom', -THIGH / 2);
    part(knee, tube(0.057, 0.048, SHIN), 'bottom', -SHIN / 2);
    part(ankle, new THREE.BoxGeometry(0.084, 0.06, 0.24), 'shoe', -SOLE + 0.03, -0.05);
    return { hip, knee, ankle };
  });
  const torso = joint(pelvis, 0, 0);
  const [waist, chest] = female ? [0.14, 0.158] : [0.162, 0.188];
  part(torso, tube(waist * 0.86, waist, 0.3, 8).scale(1, 1, 0.68), 'top', 0.07);
  part(torso, tube(chest, waist * 0.86, 0.22, 8).scale(1, 1, 0.64), 'top', 0.33);
  part(torso, tube(0.07, chest, 0.085, 8).scale(1, 1, 0.64), 'top', 0.482);
  const arms = [-1, 1].map((s) => {
    const shoulder = joint(torso, s * (female ? 0.155 : 0.186), 0.45), elbow = joint(shoulder, 0, -0.27);
    part(shoulder, new THREE.SphereGeometry(0.058, 6, 4), 'top');
    part(shoulder, tube(0.056, 0.044, 0.28), 'top', -0.14);
    part(elbow, tube(0.042, female ? 0.05 : 0.032, 0.24), female ? 'top' : 'sleeveInner', -0.12);
    part(elbow, new THREE.BoxGeometry(0.034, 0.09, 0.064), 'skin', -0.285);
    return { shoulder, elbow };
  });
  const head = joint(root, 0, 0);
  part(head, tube(0.045, 0.052, 0.12), 'skin', 0.04);
  part(head, new THREE.SphereGeometry(1, 10, 8).scale(0.076, 0.115, 0.094), 'skin', 0.175);
  // A cap tipped back, so it covers the nape and leaves the face.
  part(head, new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.52).rotateX(female ? 0.62 : 0.45).scale(0.088, female ? 0.13 : 0.133, 0.107), 'hair', 0.18, 0.006);
  if (female) part(head, tube(0.034, 0.008, 0.36).rotateX(-0.12), 'hair', 0.04, 0.13);
  return { root, head, pelvis, torso, legs, arms };
}

function poseFigure({ pelvis, torso, legs, arms }, j) {
  pelvis.position.y = j.hipY;
  pelvis.rotation.y = j.torsoYaw * 0.35;
  torso.rotation.set(j.torsoTilt, j.torsoYaw * 0.65, 0);
  legs.forEach(({ hip, knee, ankle }, i) => {
    const key = SIDES[i];
    hip.rotation.x = j[key.Thigh];
    knee.rotation.x = j[key.Shin];
    ankle.rotation.x = j[key.Foot] - j[key.Thigh] - j[key.Shin];
  });
  arms.forEach(({ shoulder, elbow }, i) => {
    const key = SIDES[i];
    shoulder.rotation.set(j[key.ShPitch], 0, j[key.ShRoll]);
    elbow.rotation.x = j[key.Elbow];
  });
}

// Merges a posed figure into one geometry with painted corners, seen from `from`.
function bake(from, colors) {
  from.updateMatrixWorld(true);
  const back = from.matrixWorld.clone().invert(), local = new THREE.Matrix4(), color = new THREE.Color(), parts = [];
  from.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(local.multiplyMatrices(back, o.matrixWorld));
    g.deleteAttribute('uv');
    color.setHex(colors[o.userData.key]);
    const painted = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < painted.length; i += 3) color.toArray(painted, i);
    parts.push(g.setAttribute('color', new THREE.BufferAttribute(painted, 3)));
  });
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

// One batch holding a body for every variant and pose, and a head for every variant.
function createCrowd() {
  const bodies = [], heads = [], joints = {};
  for (const gender of GENDERS) {
    const figure = lowFigure(gender);
    // The head is placed by itself, so it can turn.
    figure.root.remove(figure.head);
    for (let look = 0; look < LOOKS.length; look++) {
      const colors = palette(look, gender);
      const poses = [];
      for (let pose = 0; pose <= POSES; pose++) {
        poseFigure(figure, stride((pose / POSES) * Math.PI * 2, pose === STANDING ? 0 : 1, 0, joints));
        poses.push(bake(figure.root, colors));
      }
      bodies.push(poses);
      heads.push(bake(figure.head, colors));
    }
  }
  const all = [...bodies.flat(), ...heads];
  const total = (count) => all.reduce((n, g) => n + count(g), 0);
  const batch = new THREE.BatchedMesh(CAPACITY * 2, total((g) => g.attributes.position.count), total((g) => g.index.count), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  batch.name = 'student-crowd';
  batch.sortObjects = false;
  // Students roam, so a bounding sphere measured once would be wrong.
  batch.frustumCulled = false;
  const add = (g) => {
    const id = batch.addGeometry(g);
    g.dispose();
    return id;
  };
  const bodyIds = bodies.map((poses) => poses.map(add)), headIds = heads.map(add);
  // Two instances per student: the body, then the head.
  for (let i = 0; i < CAPACITY * 2; i++) batch.setVisibleAt(batch.addInstance(headIds[0]), false);
  return { batch, bodyIds, headIds };
}

export function createStudentBodies(parent, q) {
  const group = new THREE.Group();
  group.name = 'students';
  parent.add(group);
  const limit = JOINTED[q.tier];

  const slots = Array.from({ length: limit }, () => {
    const colors = palette(0, 'male');
    const avatar = createWalkerAvatar('male', colors);
    avatar.group.name = 'student';
    avatar.group.traverse((o) => { o.castShadow = false; });
    group.add(avatar.group);
    return { avatar, colors, variant: 0, student: -1 };
  });
  const { batch, bodyIds, headIds } = createCrowd();
  const blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.27, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1d241c, transparent: true, opacity: 0.26, depthWrite: false }), CAPACITY);
  blobs.name = 'student-shadows';
  blobs.frustumCulled = false;
  blobs.count = 0;
  group.add(batch, blobs);

  const shown = new Uint8Array(CAPACITY), jointed = new Int8Array(CAPACITY).fill(-1), walking = new Float32Array(CAPACITY);
  const heads = new Float32Array(CAPACITY * 3);
  const picked = new Int16Array(limit), scores = new Float64Array(limit);
  const joints = {};
  const state = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, runPhase: 0, flight: null, ground: 0, rolling: null, rollBlend: 0, joints };
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  let list = [], count = 0;

  function place(x, y, z, yaw, scale = 1) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    return dummy.matrix;
  }

  // Hands the jointed figures to the nearest students, without swapping back and forth.
  function choose(students, camera) {
    let n = 0;
    for (let i = 0; i < count; i++) {
      const s = students[i], d = Math.hypot(camera.position.x - s.x, camera.position.z - s.z);
      shown[i] = d < (shown[i] ? HIDE : SHOW) ? 1 : 0;
      if (d >= (jointed[i] >= 0 ? LEAVE : JOIN)) continue;
      const score = jointed[i] >= 0 ? d - KEEP : d;
      if (n === limit && score >= scores[n - 1]) continue;
      let k = n < limit ? n++ : n - 1;
      for (; k > 0 && scores[k - 1] > score; k--) { scores[k] = scores[k - 1]; picked[k] = picked[k - 1]; }
      scores[k] = score;
      picked[k] = i;
    }
    for (const slot of slots) {
      let stays = false;
      for (let k = 0; k < n; k++) stays ||= picked[k] === slot.student;
      if (stays) continue;
      if (slot.student >= 0) jointed[slot.student] = -1;
      slot.student = -1;
      slot.avatar.group.visible = false;
    }
    for (let k = 0; k < n; k++) {
      const i = picked[k];
      if (jointed[i] >= 0) continue;
      const free = slots.findIndex((slot) => slot.student < 0);
      slots[free].student = i;
      jointed[i] = free;
    }
  }

  function draw(i, s, dt) {
    walking[i] += ((s.state === 'talk' ? 0 : Math.min(1, s.speed / 0.6)) - walking[i]) * (1 - Math.exp(-8 * dt));
    const w = walking[i], y = s.y + s.lift;
    stride(s.phase, w, s.lift, joints);
    // The torso leans a little, which carries the neck forward.
    const lean = -Math.sin(joints.torsoTilt) * NECK;
    const nx = s.x - Math.sin(s.yaw) * lean, nz = s.z - Math.cos(s.yaw) * lean, ny = y + joints.hipY + NECK * Math.cos(joints.torsoTilt);
    heads[i * 3] = nx;
    heads[i * 3 + 1] = ny + HEAD_CENTRE;
    heads[i * 3 + 2] = nz;

    const slot = jointed[i] >= 0 ? slots[jointed[i]] : null;
    const far = Boolean(shown[i]) && !slot;
    batch.setVisibleAt(i * 2, far);
    batch.setVisibleAt(i * 2 + 1, far);
    const variant = variantOf(s);
    if (slot) {
      if (slot.variant !== variant) {
        slot.variant = variant;
        const gender = GENDERS[Math.floor(variant / LOOKS.length)];
        palette(variant % LOOKS.length, gender, slot.colors);
        slot.avatar.setGender(gender);
      }
      state.x = s.x;
      state.y = y;
      state.z = s.z;
      state.yaw = s.yaw;
      slot.avatar.update(state, dt);
      slot.avatar.head.rotation.y = s.headYaw;
      slot.avatar.group.visible = true;
    } else if (far) {
      const step = Math.round((s.phase / (Math.PI * 2)) * POSES);
      batch.setGeometryIdAt(i * 2, bodyIds[variant][w < 0.5 ? STANDING : ((step % POSES) + POSES) % POSES]);
      batch.setGeometryIdAt(i * 2 + 1, headIds[variant]);
      batch.setMatrixAt(i * 2, place(s.x, y, s.z, s.yaw));
      batch.setMatrixAt(i * 2 + 1, place(nx, ny, nz, s.yaw + s.headYaw, HEAD_SCALE));
    }
    blobs.setMatrixAt(i, place(s.x, s.y + 0.02, s.z, 0, shown[i] ? Math.max(0, 1 - s.lift / 3) : 0));
  }

  return {
    group,
    // `students` are the records of student-minds.js, `dt` is in seconds.
    update(dt, students, camera) {
      list = students;
      const next = Math.min(students.length, CAPACITY);
      for (let i = next; i < count; i++) {
        batch.setVisibleAt(i * 2, false);
        batch.setVisibleAt(i * 2 + 1, false);
        shown[i] = 0;
        walking[i] = 0;
        if (jointed[i] >= 0) {
          slots[jointed[i]].student = -1;
          slots[jointed[i]].avatar.group.visible = false;
          jointed[i] = -1;
        }
      }
      count = blobs.count = next;
      choose(students, camera);
      for (let i = 0; i < count; i++) draw(i, students[i], dt);
      blobs.instanceMatrix.needsUpdate = true;
    },
    // The middle of a student's head as last drawn, on level ground. Null if there is no such student.
    headAt(id, out) {
      for (let i = 0; i < count; i++) if (list[i].id === id) return out.fromArray(heads, i * 3);
      return null;
    },
  };
}
