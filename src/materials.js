import * as THREE from 'three';

export function groundShade(mat, { reach = 2.6, floor = 0.6 } = {}) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = 'varying float vGroundY;\n' + sh.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      #ifdef USE_INSTANCING
        vGroundY = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;
      #else
        vGroundY = (modelMatrix * vec4(transformed, 1.0)).y;
      #endif`,
    );
    sh.fragmentShader = 'varying float vGroundY;\n' + sh.fragmentShader.replace(
      'vec4 diffuseColor = vec4( diffuse, opacity );',
      `vec4 diffuseColor = vec4( diffuse, opacity );
      diffuseColor.rgb *= mix(${floor.toFixed(3)}, 1.0, smoothstep(0.0, ${reach.toFixed(3)}, vGroundY));`,
    );
  };
  mat.customProgramCacheKey = () => `ground${reach}${floor}`;
  return mat;
}

export function facadeMaterial(t, { envMapIntensity = 1, color = '#ffffff' } = {}) {
  return groundShade(
    new THREE.MeshStandardMaterial({
      map: t.map,
      roughnessMap: t.rm,
      metalnessMap: t.rm,
      roughness: 1,
      // The packed map distinguishes glazing and frames from plaster, but
      // neither is bare metal. Keep the variation without metallic facades.
      metalness: 0.25,
      color,
      envMapIntensity,
    }),
  );
}

export function concreteMaterial(tex, color, { roughness = 0.9, paint = false, bumpScale = paint ? 0.055 : 0.13 } = {}) {
  const t = paint ? tex.paint : tex.concrete;
  return groundShade(
    new THREE.MeshStandardMaterial({
      map: t.map,
      bumpMap: t.bump,
      bumpScale,
      color,
      roughness,
      metalness: 0,
    }),
  );
}

export function mesh(geo, mat, { cast = true, receive = true, name } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (name) m.name = name;
  return m;
}

// Paint, plastic, stone and cladding are dielectrics. A part-metal value on
// them tints reflections with the base colour and reads as a plastic sheen
// under the sky probe. True metals and the glass stand-ins keep their values,
// and so do materials that drive metalness from a map.
export function settleFinishes(root) {
  const seen = new Set();
  root.traverse((o) => {
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) {
      if (!m || seen.has(m) || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) continue;
      seen.add(m);
      if (m.metalnessMap || m.transparent) continue;
      if (m.metalness > 0 && m.metalness < 0.5) {
        m.metalness = 0;
        m.roughness = Math.max(m.roughness, 0.42);
        m.needsUpdate = true;
      }
    }
  });
  return seen.size;
}
