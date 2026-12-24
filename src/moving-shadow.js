import * as THREE from 'three';
import { renderOnGround } from './terrain.js';

// Sun shadows of the walker and the vehicle in use. The campus shadow map only
// redraws now and then, so anything that moves gets a small map of its own: its
// outline seen from the sun, laid on the ground as one soft transparent sheet.
const HALF = 3, LONGEST = 11, LIFT = 0.012;
const PIXELS = 384;

export function createMovingShadow(scene, sun, sunDir) {
  const target = new THREE.WebGLRenderTarget(PIXELS, PIXELS, { depthBuffer: false, generateMipmaps: false });
  const eye = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 0.1, 40), stage = new THREE.Scene();
  const flat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, depthTest: false, fog: false, toneMapped: false });
  const uniforms = {
    outline: { value: target.texture }, toOutline: { value: new THREE.Matrix4() },
    // Centre and direction of a vehicle, and half its width and length.
    under: { value: new THREE.Vector4() }, size: { value: new THREE.Vector2() },
  };
  const material = new THREE.ShadowMaterial({ color: '#05070a', opacity: 0.6, fog: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'varying vec3 vGround;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = `varying vec3 vGround;
      uniform sampler2D outline;
      uniform mat4 toOutline;
      uniform vec4 under;
      uniform vec2 size;
      float outlineAt(vec2 uv) {
        vec2 px = vec2(1.6 / ${PIXELS}.);
        float sum = 0.;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) sum += texture2D(outline, uv + vec2(i, j) * px).r * float((2 - abs(i)) * (2 - abs(j)));
        return sum / 16.;
      }
    ` + sh.fragmentShader.replace(/gl_FragColor = vec4\(.*?\) \);/, `
      vec2 uv = (toOutline * vec4(vGround, 1.)).xy;
      float inside = step(max(abs(uv.x - .5), abs(uv.y - .5)), .5);
      // Ground already in the shade of a tree or building stays as it is.
      float sunned = inside * outlineAt(uv) * opacity * getShadowMask();
      // Little sky light reaches the ground below a low floor.
      vec2 from = vGround.xz - under.xy, at = abs(vec2(from.x * under.w - from.y * under.z, from.x * under.z + from.y * under.w)) - size;
      float gap = length(max(at, 0.)) + min(max(at.x, at.y), 0.);
      float beneath = size.x > 0. ? .62 * (1. - smoothstep(-.3, .22, gap)) : 0.;
      gl_FragColor = vec4(color, max(sunned, beneath));`);
  };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 8, 8).rotateX(-Math.PI / 2), material);
  sheet.name = 'moving-shadow';
  sheet.receiveShadow = true;
  sheet.visible = false;
  sheet.renderOrder = 1;
  scene.add(sheet);

  // Stand-ins share the shapes and follow them, so nothing leaves its own scene.
  const doubles = new Map();
  const doublesOf = (group) => {
    if (!doubles.has(group)) {
      const list = [];
      group.traverse((o) => {
        if (!o.isMesh || o.material.isMeshBasicMaterial) return;
        const mesh = new THREE.Mesh(o.geometry, flat);
        mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = mesh.frustumCulled = false;
        stage.add(mesh);
        list.push({ from: o, mesh });
      });
      doubles.set(group, list);
    }
    return doubles.get(group);
  };
  // A first-person rider is hidden but still blocks the sun.
  const shown = (o, group) => { for (let p = o; p !== group; p = p.parent) if (!p.visible) return false; return true; };
  const grid = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const clear = new THREE.Color();

  return {
    sheet,
    // `casters` are groups in world space standing on (x, ground, z). `footprint`
    // gives { heading, hu, hv } of a vehicle whose floor is close to the ground.
    update(renderer, casters, { x, z }, ground, footprint) {
      sheet.visible = Boolean(casters?.length);
      if (!sheet.visible) return;
      for (const mesh of stage.children) mesh.visible = false;
      for (const group of casters) {
        group.updateMatrixWorld(true);
        for (const { from, mesh } of doublesOf(group)) {
          mesh.visible = shown(from, group);
          if (mesh.visible) mesh.matrixWorld.copy(from.matrixWorld);
        }
      }
      eye.position.set(x, ground + 0.9, z).addScaledVector(sunDir, 20);
      eye.lookAt(x, ground + 0.9, z);
      eye.updateMatrixWorld();
      uniforms.toOutline.value.multiplyMatrices(grid, eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      // A low sun throws the shadow far from the feet.
      const flatLength = Math.hypot(sunDir.x, sunDir.z) || 1, long = Math.min(LONGEST, 2.2 * flatLength / Math.max(0.05, sunDir.y));
      sheet.position.set(x - sunDir.x / flatLength * long / 2, ground + LIFT, z - sunDir.z / flatLength * long / 2);
      sheet.scale.set(HALF * 2 + long, 1, HALF * 2 + long);
      const { heading = 0, hu = 0, hv = 0 } = footprint ?? {};
      uniforms.under.value.set(x, z, Math.sin(heading), Math.cos(heading));
      uniforms.size.value.set(hu, hv);
      material.opacity = sun.intensity > 1 ? 0.62 : 0.3;
      const before = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), map = renderer.shadowMap.needsUpdate;
      renderer.getClearColor(clear);
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderOnGround(renderer, stage, eye, { x, z });
      renderer.setRenderTarget(before);
      renderer.setClearColor(clear, alpha);
      renderer.shadowMap.needsUpdate = map;
    },
  };
}
