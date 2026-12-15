import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

// Mid-morning in Chennai, late in the year: the sun stands about 52 degrees up
// in the east-south-east. North is -z and east is +x in world space.
const SUN = { azimuth: 122, elevation: 52 };

export function sunDirection({ azimuth, elevation } = SUN) {
  const az = THREE.MathUtils.degToRad(azimuth);
  const el = THREE.MathUtils.degToRad(elevation);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

// Coastal humidity whitens the horizon and greys distant trees fast, so the
// sky is hazier than a temperate clear day and the fog takes its horizon tone.
export function setupDaylight(renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.55;

  const sunDir = sunDirection();
  const haze = new THREE.Color('#cbd2d3');
  scene.fog = new THREE.Fog(haze, 300, 1600);

  const sky = new Sky();
  sky.scale.setScalar(3000);
  const su = sky.material.uniforms;
  su.turbidity.value = 9;
  su.rayleigh.value = 1.6;
  su.mieCoefficient.value = 0.008;
  su.mieDirectionalG.value = 0.82;
  if (su.cloudCoverage) su.cloudCoverage.value = 0.24;
  if (su.cloudDensity) su.cloudDensity.value = 0.14;
  su.sunPosition.value.copy(sunDir);

  // The reflection probe sees the sky over a ground of lawn and laterite, so
  // shaded undersides pick up a warm bounce instead of pure sky blue.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(sky);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2500, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5a5438' }));
  ground.position.y = -1;
  envScene.add(ground);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.14;
  envScene.remove(ground);
  ground.geometry.dispose();
  ground.material.dispose();
  scene.add(sky);
  pmrem.dispose();

  // Pale paving and plaster bounce warm light into the covered galleries.
  // Give diffuse fill more weight than the blue sky probe in deep shade.
  const sun = new THREE.DirectionalLight('#fff1de', 4.05);
  sun.castShadow = true;
  scene.add(sun, sun.target);
  const fill = new THREE.HemisphereLight('#fffaf5', '#ebe3d6', 1.48);
  scene.add(fill);

  return { sun, sunDir, sky, fill, haze };
}
