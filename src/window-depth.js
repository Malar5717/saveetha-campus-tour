import * as THREE from 'three';
import { NIGHT, shadeAfterDay } from './materials.js';

// Windows with depth on flat walls. Each pane sits back in its wall, the sun
// throws the shadow of the opening onto it, and a room lies behind the glass.
// Weak devices keep the painted panes by day. Set before building.
export const windowDepth = { value: true };
const SET_BACK = 0.17;

// `o` is a point on the pane inside a unit room and `dir` the view ray in room
// units. Returns the tone of whichever surface the ray meets.
const ROOM = `
  uniform float uNight;
  float cellHash(vec2 id) { return fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); }
  vec3 roomTone(vec3 o, vec3 dir, float rnd) {
    // A ray along a wall never meets it, and must not divide by zero.
    dir = mix(dir, vec3(1e-5), vec3(lessThan(abs(dir), vec3(1e-5))));
    vec3 ts = (step(0., dir) - o) / dir;
    float t = min(min(ts.x, ts.y), ts.z);
    vec3 h = o + dir * t;
    vec3 paint = mix(vec3(.86, .83, .76), vec3(.72, .78, .82), step(.5, rnd)), tone;
    // A furniture band runs along each back wall.
    if (t == ts.z) tone = paint * (.78 + .22 * h.y) * (h.y < .3 ? .45 + .3 * rnd : 1.);
    else if (t == ts.x) tone = paint * .55;
    else if (dir.y < 0.) tone = vec3(.36, .31, .26) * (.7 + .3 * rnd);
    else tone = vec3(.9) * (1. + .9 * step(abs(h.x - .5), .14) * step(abs(h.z - .5), .2) * uNight);
    return tone * (1. - .5 * h.z);
  }
  // Daylight fades with distance from the window.
  vec3 dayRoom(vec3 tone) { return tone * (1. - uNight) * vec3(.15, .145, .135); }
  // No two panes hang quite true, so each mirrors its own piece of sky.
  vec3 hang(vec3 n, float rnd) { return normalize(n + (vec3(rnd, fract(rnd * 7.), fract(rnd * 13.)) - .5) * .05); }
`;
// Tinted, coated glazing: little diffuse, a strong sky reflection.
const GLAZE = (glass) => `
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .19, .21), ${glass});
  roughnessFactor = mix(roughnessFactor, .04, ${glass});
  metalnessFactor = mix(metalnessFactor, .85, ${glass});`;

// For walls whose texture packs cols x rows cells a tile, one window in each.
// Roughness and metalness share one texture.
// `win` gives the opening as fractions of a cell: left, right, bottom, top.
export function facadeWindows(mat, layout) {
  if (windowDepth.value) wallWindows(mat, layout, true);
  else shadeAfterDay(mat, (m) => wallWindows(m, layout, false));
}

function wallWindows(mat, { cols, rows, win }, recessed) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev?.(sh, r);
    sh.uniforms.uCells = { value: new THREE.Vector2(cols, rows) };
    sh.uniforms.uWin = { value: new THREE.Vector4(win[0], win[2], win[1], win[3]) };
    sh.uniforms.uNight = NIGHT;
    const at = (map, uv) => `textureGrad(${map}, ${uv}, uvX, uvY)`;
    sh.fragmentShader = `uniform vec2 uCells;\nuniform vec4 uWin;\n${ROOM}` + sh.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 uvX = dFdx(vMapUv), uvY = dFdy(vMapUv), wallUv = vMapUv;
        vec3 ray = normalize(-vViewPosition), face = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), turned = face;
        // Cells per metre along the wall, from screen derivatives.
        vec3 across = vec3(0.), upward = vec3(0.), q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
        float flatWall = uvX.x * uvY.y - uvY.x * uvX.y, sunned = 1.;
        if (abs(flatWall) > 1e-10) {
          vec3 dPdu = (q0 * uvY.y - q1 * uvX.y) / flatWall, dPdv = (q1 * uvX.x - q0 * uvY.x) / flatWall;
          across = dPdu / dot(dPdu, dPdu) * uCells.x;
          upward = dPdv / dot(dPdv, dPdv) * uCells.y;
          ${recessed ? `
          vec2 spot = fract(fract(vMapUv) * uCells);
          // Too far away to tell, so the wall goes flat.
          float back = ${SET_BACK} * (1. - smoothstep(.05, .12, max(length(q0), length(q1))));
          if (back > 0. && all(greaterThan(spot, uWin.xy)) && all(lessThan(spot, uWin.zw))) {
            vec2 slide = vec2(dot(ray, across), dot(ray, upward)) / max(dot(ray, -face), .04) * back;
            // A ray square to the wall never reaches the sides.
            slide = mix(slide, vec2(1e-5), vec2(lessThan(abs(slide), vec2(1e-5))));
            vec2 edge = (mix(uWin.xy, uWin.zw, step(0., slide)) - spot) / slide;
            float depth = clamp(min(edge.x, edge.y), 0., 1.);
            vec2 seen = spot + slide * depth, shift = seen - spot;
            if (depth < 1.) {
              // The side of the opening shows plaster and faces across it.
              bool side = edge.x < edge.y;
              vec2 out2 = side ? vec2(sign(slide.x), 0.) : vec2(0., sign(slide.y));
              turned = -normalize(side ? across * out2.x : upward * out2.y);
              shift += out2 * .07;
            }
            wallUv += shift / uCells;
            #if NUM_DIR_LIGHTS > 0
              vec3 sun = directionalLights[0].direction;
              vec2 lit = seen + vec2(dot(sun, across), dot(sun, upward)) / max(dot(sun, face), .04) * back * depth;
              vec2 soft = smoothstep(uWin.xy - .012, uWin.xy + .012, lit) * smoothstep(-uWin.zw - .012, -uWin.zw + .012, -lit);
              sunned = soft.x * soft.y;
            #endif
            // Less sky reaches the bottom of the recess.
            diffuseColor.rgb *= mix(1., .72, depth);
          }` : ''}
        }
        diffuseColor *= ${at('map', 'wallUv')};`)
      .replace('#include <roughnessmap_fragment>', `vec4 texelRoughness = ${at('roughnessMap', 'wallUv')};\nfloat roughnessFactor = roughness * texelRoughness.g;`)
      .replace('#include <metalnessmap_fragment>', `vec4 texelMetalness = texelRoughness;\nfloat metalnessFactor = metalness * texelMetalness.b;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (turned != face) normal = turned;')
      .replace('#include <emissivemap_fragment>', `
        #ifdef USE_EMISSIVEMAP
          totalEmissiveRadiance *= ${at('emissiveMap', 'wallUv')}.rgb;
        #endif
        {
          float glass = smoothstep(.55, .7, texelMetalness.b) * (1. - smoothstep(.1, .25, texelRoughness.g));
          if (glass > 0. && abs(flatWall) > 1e-10) {
            vec2 cell = fract(wallUv) * uCells;
            float rnd = cellHash(floor(cell) + floor(wallUv) * uCells);
            vec3 tone = roomTone(vec3(fract(cell), 0.), vec3(dot(ray, across), dot(ray, upward), max(dot(ray, -face), 1e-3) / 4.2), rnd);
            // Grazing rays and pane edges can overflow on some graphics cards,
            // and bloom would spread one bad pixel over the whole view.
            vec3 inside = clamp(dayRoom(tone) + tone * totalEmissiveRadiance * .4, 0., 3.);
            totalEmissiveRadiance = mix(totalEmissiveRadiance, inside, glass);
            ${GLAZE('glass')}
            normal = hang(normal, rnd);
          }
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= sunned;
        reflectedLight.directSpecular *= sunned;`);
  };
  mat.customProgramCacheKey = () => `windows${recessed}${prevKey}`;
}

// For instanced boxes in which every dark one is a pane of glass. After dark a
// seeded share of the rooms behind them glows.
export function paneWindows(mat) {
  if (windowDepth.value) paneRooms(mat, true);
  else shadeAfterDay(mat, (m) => paneRooms(m, false));
}

function paneRooms(mat, rooms) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = NIGHT;
    sh.vertexShader = `varying float vRoom, vGlass, vSeed;
      varying vec3 vSpot, vRay;
    ` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vRoom = vGlass = vSeed = 0.;
      vSpot = vRay = vec3(0.);
      #if defined(USE_INSTANCING) && defined(USE_INSTANCING_COLOR)
        vec3 ip = instanceMatrix[3].xyz;
        float h = fract(sin(dot(floor(ip * .5), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vSeed = h;
        vGlass = step(dot(instanceColor, vec3(.3, .59, .11)), .12) * step(.5, normal.z);
        vRoom = step(dot(instanceColor, vec3(.3, .59, .11)), .25) * step(.48, h) * (.55 + .45 * fract(h * 7.));
        // The eye seen from the pane, in metres along its width, height and depth.
        mat4 place = modelMatrix * instanceMatrix;
        vec3 size = vec3(length(place[0].xyz), length(place[1].xyz), length(place[2].xyz));
        vSpot = position * size;
        vRay = (cameraPosition - vec3(0., groundRise(place[3].xz), 0.) - place[3].xyz) * mat3(place[0].xyz / size.x, place[1].xyz / size.y, place[2].xyz / size.z);
      #endif`);
    sh.fragmentShader = `varying float vRoom, vGlass, vSeed;\nvarying vec3 vSpot, vRay;\n${ROOM}` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 glow = mix(vec3(1., .84, .62), vec3(.86, .92, 1.), step(.75, vRoom)) * vRoom * uNight * 2.4;
      ${rooms ? `
      if (vGlass > .5) {
        // A room 3 m wide, 3.2 m high and 4.5 m deep, its sill .95 m up.
        vec3 look = normalize(vSpot - vRay) / vec3(3., 3.2, -4.5);
        vec3 tone = roomTone(vec3(vSpot.xy / vec2(3., 3.2) + .5, 0.), vec3(look.xy, max(look.z, 1e-3)), vSeed);
        glow = clamp(dayRoom(tone) + tone * glow * .4, 0., 3.);
        ${GLAZE('1.')}
        normal = hang(nonPerturbedNormal, vSeed);
      }` : ''}
      totalEmissiveRadiance += glow;`);
  };
  mat.customProgramCacheKey = () => `panes${rooms}`;
}
