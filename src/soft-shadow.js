import { ShaderChunk } from 'three';

// Three.js softens shadows with five samples and a random turn per pixel, which
// leaves a visible hatch on plain walls and paving. This tent filter reads nine
// weighted samples at fixed places, so the edge is smooth and has no noise.
const TENT = `
        vec2 texel = 1. / shadowMapSize, at = shadowCoord.xy * shadowMapSize, cell = floor(at + .5), f = at + .5 - cell;
        vec3 wu = vec3(4. - 3. * f.x, 7., 1. + 3. * f.x), wv = vec3(4. - 3. * f.y, 7., 1. + 3. * f.y);
        vec3 du = vec3((3. - 2. * f.x) / wu.x - 2., (3. + f.x) / wu.y, f.x / wu.z + 2.);
        vec3 dv = vec3((3. - 2. * f.y) / wv.x - 2., (3. + f.y) / wv.y, f.y / wv.z + 2.);
        vec2 spread = texel * shadowRadius * .5;
        cell = (cell - .5) * texel;
        #define TENT_TAP(i, j) wu[i] * wv[j] * texture(shadowMap, vec3(cell + vec2(du[i], dv[j]) * spread, shadowCoord.z))
        shadow = (TENT_TAP(0, 0) + TENT_TAP(1, 0) + TENT_TAP(2, 0) + TENT_TAP(0, 1) + TENT_TAP(1, 1) + TENT_TAP(2, 1) + TENT_TAP(0, 2) + TENT_TAP(1, 2) + TENT_TAP(2, 2)) / 144.;
        #undef TENT_TAP
`;

// Call before the first material compiles.
export function smoothShadows() {
  const chunk = ShaderChunk.shadowmap_pars_fragment;
  const from = chunk.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), mark = ') * 0.2;', to = chunk.indexOf(mark, from);
  if (from < 0 || to < 0) return;
  ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, from) + TENT + chunk.slice(to + mark.length);
}
