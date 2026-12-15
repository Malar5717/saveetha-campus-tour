import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Reuse the colour pass depth. A second campus render is too costly for a
// laptop, and the low and mobile presets keep the direct rendering path.
export function campusRenderer(renderer, scene, camera, enabled) {
  if (!enabled) {
    return () => renderer.render(scene, camera);
  }

  const size = new THREE.Vector2();
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthTexture: new THREE.DepthTexture(1, 1),
    samples: 2,
  });
  const uniforms = {
    image: { value: target.texture },
    depth: { value: target.depthTexture },
    projection: { value: camera.projectionMatrix },
    resolution: { value: size },
  };
  const composite = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D image, depth;
      uniform mat4 projection;
      uniform vec2 resolution;

      vec3 viewPosition(vec2 uv) {
        float z = texture2D(depth, uv).r * 2. - 1.;
        float d = projection[3][2] / (z + projection[2][2]);
        return vec3((uv * 2. - 1.) * d / vec2(projection[0][0], projection[1][1]), -d);
      }

      float contact(vec3 p, vec3 normal) {
        // A short spiral in screen space covers chair legs at eye level and
        // roof edges from above. Reject distant surfaces across silhouettes.
        float radius = clamp(-p.z * .075, .38, 2.5);
        float pixels = min(48., radius * resolution.y * projection[1][1] / (-2. * p.z));
        float angle = 6.283185 * fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
        vec2 direction = vec2(cos(angle), sin(angle));
        float occlusion = 0.;
        for (int i = 0; i < 12; i++) {
          float t = (float(i) + .5) / 12.;
          vec2 uv = coord + direction * (1. + t*t*pixels) / resolution;
          vec3 delta = viewPosition(uv) - p;
          float dist = max(length(delta), .0001);
          float facing = max(0., dot(normal, delta) / dist - .075);
          occlusion += facing * (1. - smoothstep(radius*.25, radius, dist));
          direction = mat2(-.73737, .67549, -.67549, -.73737) * direction;
        }
        return min(.56, occlusion * .17) * (1. - smoothstep(45., 125., -p.z));
      }

      void main() {
        vec3 p = viewPosition(coord);
        vec3 n = normalize(cross(dFdx(p), dFdy(p)));
        vec3 light = texture2D(image, coord).rgb;
        if (-p.z < 125.) light *= 1. - contact(p, n);
        gl_FragColor = vec4(light, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  renderer.info.autoReset = false;
  return () => {
    renderer.info.reset();
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    composite.render(renderer);
  };
}
