import * as THREE from 'three';
import { groundRise } from './terrain.js';
import { LOBBY, COLLEGE_ENTRY, blockToWorld } from './site.js';

// Clear tropical night: deep blue zenith, a warm sodium glow from the city on
// the horizon, stars and a bright moon that also casts the night shadows.
export function buildNightSky() {
  const material = new THREE.ShaderMaterial({
    uniforms: { moonDir: { value: new THREE.Vector3(0, 1, 0) }, time: { value: 0 } },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = (modelMatrix * vec4(position, 0.)).xyz;
        vec4 p = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: `
      uniform vec3 moonDir;
      uniform float time;
      varying vec3 vDir;
      float hash(vec3 p) {
        p = fract(p * .3183099 + .1);
        p *= 17.;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.);
        vec3 col = mix(vec3(.022, .03, .055), vec3(.004, .007, .02), pow(h, .5));
        col += vec3(.05, .032, .022) * exp(-h * 9.);
        vec3 g = d * 260.;
        vec3 cell = floor(g);
        float s = hash(cell);
        float r = length(fract(g) - .5);
        float star = step(.985, s) * smoothstep(.42, .0, r) * smoothstep(.03, .25, h);
        float twinkle = .75 + .25 * sin(time * 1.7 + s * 300.);
        col += star * twinkle * (s - .985) * 160. * vec3(.85, .92, 1.);
        float m = dot(d, normalize(moonDir));
        col += vec3(1., .97, .9) * smoothstep(.99989, .99993, m) * 9.;
        col += vec3(.25, .3, .42) * pow(max(m, 0.), 400.) * .6 + vec3(.04, .05, .08) * pow(max(m, 0.), 12.);
        if (d.y < 0.) col = vec3(.026, .028, .04);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), material);
  sky.name = 'night-sky';
  sky.frustumCulled = false;
  sky.isSky = true;
  sky.visible = false;
  return sky;
}

// Ceiling panels in the lobby and corridor, as positions for the light pool.
export function interiorBulbs() {
  const out = [];
  for (const u of [43.5, 47.5, 51]) for (const v of [-5, 0, 5]) out.push({ ...blockToWorld(u, v), y: LOBBY.ceiling - 0.3, kind: 'room' });
  for (let u = LOBBY.corridor.u0 + 1.3; u < LOBBY.back; u += 3.6) out.push({ ...blockToWorld(u, 0), y: LOBBY.corridor.ceiling - 0.25, kind: 'room' });
  // Downlights under the entrance canopy, over the steps.
  for (const v of [-6, 6]) out.push({ ...blockToWorld(COLLEGE_ENTRY.originU + 3.2, v), y: 4.6, kind: 'porch' });
  return out;
}

const KINDS = {
  street: { color: '#ffe2bd', intensity: 70, distance: 26 },
  room: { color: '#f3f6ff', intensity: 30, distance: 14 },
  porch: { color: '#ffe4c4', intensity: 14, distance: 12 },
};

// A fixed handful of real point lights follows the viewer: each one moves to
// one of the nearest bulbs, so the shader cost stays constant while every lamp
// close to the camera lights walls, trees and people's faces properly.
export function createLightPool(scene, count) {
  const lights = [];
  for (let i = 0; i < count; i++) {
    const light = new THREE.PointLight('#ffffff', 0, 20, 2);
    light.name = 'pool-light';
    // Hidden lights leave the day shaders alone.
    light.visible = false;
    scene.add(light);
    lights.push(light);
  }
  let anchors = [];
  let level = { street: 0, room: 0 };
  const last = new THREE.Vector3(1e9, 0, 0);
  return {
    count,
    setAnchors(list, levels) {
      anchors = list;
      level = levels;
      last.set(1e9, 0, 0);
      for (const light of lights) light.visible = levels.street > 0;
    },
    update(focus) {
      if (!count || !level.street || focus.distanceToSquared(last) < 9) return;
      last.copy(focus);
      const near = anchors
        .map((a) => ({ a, d: (a.x - focus.x) ** 2 + (a.z - focus.z) ** 2 + (a.y - focus.y) ** 2 * 0.25 }))
        .sort((p, q) => p.d - q.d);
      lights.forEach((light, i) => {
        const pick = near[i]?.a;
        const k = pick && KINDS[pick.kind];
        if (!k || !level[pick.kind]) {
          light.intensity = 0;
          return;
        }
        light.position.set(pick.x, pick.y + groundRise(pick.x, pick.z), pick.z);
        light.color.set(k.color);
        light.distance = k.distance;
        light.intensity = k.intensity * level[pick.kind];
      });
    },
  };
}

// One dipped beam, plus glowing lenses, for whatever the visitor rides. It joins
// the shaders for the whole night, so getting on never makes them compile again.
export function createHeadlight(parent) {
  const group = new THREE.Group(), beam = new THREE.SpotLight('#ffedd2', 0, 55, 0.62, 0.85, 1.5);
  const disc = new THREE.CircleGeometry(1, 16);
  const lens = (colour, glow) => new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(glow) }), 2);
  const front = lens('#fff1dc', 9), rear = lens('#ff0a04', 0.8);
  const at = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY(Math.PI);
  let lit = null, aim = null;
  group.name = 'headlight';
  beam.visible = group.visible = false;
  group.add(beam, beam.target, front, rear);
  parent.add(group);
  // Vehicles ride with their nose along -Z.
  const place = ({ x, r, front: [fy, fz], rear: [ry, rz] }) => {
    [-x, x].forEach((side, i) => {
      front.setMatrixAt(i, at.makeScale(r, r, 1).premultiply(turn).setPosition(side, fy, -fz));
      rear.setMatrixAt(i, at.makeScale(r, r * 0.6, 1).setPosition(side, ry, rz));
    });
    front.instanceMatrix.needsUpdate = rear.instanceMatrix.needsUpdate = true;
    aim = [fy + 0.1, -fz];
    beam.target.position.z = -fz - 13;
  };
  return {
    beam,
    setNight(night) { beam.visible = group.visible = night; },
    update(ride, vehicle) {
      const lamps = (group.visible && ride?.spec.lamps) || null;
      front.visible = rear.visible = Boolean(lamps);
      beam.intensity = lamps ? 90 : 0;
      if (!lamps) return;
      if (lit !== lamps) place(lit = lamps);
      // Shaders bend the lenses to the slope, but not a light.
      const rise = groundRise(vehicle.position.x, vehicle.position.z);
      beam.position.set(0, aim[0] + rise, aim[1]);
      beam.target.position.y = rise - 0.4;
      group.position.copy(vehicle.position);
      group.quaternion.copy(vehicle.quaternion);
    },
  };
}
