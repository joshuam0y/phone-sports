// One look for every place: a summer evening by the sea. Wood and earth turn to pink and peach, grass to mint. What belongs to people keeps its colour: see keep().
import * as THREE from '../vendor/three.module.js';

const GLSL = `
#if ( defined( LAMBERT ) || defined( PHONG ) || defined( STANDARD ) ) && ! defined( KEEP_COLOR )
{
  vec3 q = sqrt( max( diffuseColor.rgb, vec3( 0. ) ) ); float hi = max( q.r, max( q.g, q.b ) ), lo = min( q.r, min( q.g, q.b ) ), d = hi - lo;
  if ( d > .04 && hi > .05 ) {
    float h = ( hi == q.r ? mod( ( q.g - q.b ) / d, 6. ) : hi == q.g ? ( q.b - q.r ) / d + 2. : ( q.r - q.g ) / d + 4. ) / 6., s = d / hi;
    float earth = smoothstep( .02, .05, h ) * ( 1. - smoothstep( .135, .17, h ) ) * smoothstep( .16, .3, s ) * ( 1. - smoothstep( .84, .97, hi ) );
    float leaf = smoothstep( .17, .23, h ) * ( 1. - smoothstep( .43, .47, h ) ) * smoothstep( .1, .25, s );
    vec3 want = mix( vec3( h, s, hi ), vec3( .955, s * .5, mix( hi, 1., .42 ) ), earth ); if ( earth > 0. ) want.x = .955;
    want = mix( want, vec3( .45, s * .78, mix( hi, 1., .16 ) ), leaf ); if ( leaf > 0. ) want.x = mix( h, .45, leaf );
    float sand = smoothstep( .04, .08, h ) * ( 1. - smoothstep( .15, .18, h ) ) * smoothstep( .1, .2, s ) * ( 1. - smoothstep( .42, .56, s ) ) * smoothstep( .84, .92, hi ) * ( 1. - earth );
    want = mix( want, vec3( .035, s * .62, mix( hi, 1., .3 ) ), sand ); if ( sand > 0. ) want.x = mix( h, .035, sand );
    vec3 k = abs( fract( want.x + vec3( 1., 2. / 3., 1. / 3. ) ) * 6. - 3. ), o = want.z * mix( vec3( 1. ), clamp( k - 1., 0., 1. ), want.y );
    diffuseColor.rgb = mix( diffuseColor.rgb, o * o, max( max( earth, leaf ), sand ) );
  }
}
#endif
`;
if (!THREE.ShaderChunk.color_fragment.includes('KEEP_COLOR')) THREE.ShaderChunk.color_fragment += GLSL;

/** For materials of people, team colours and anything that must look as it was painted. */
export const keep = (material) => { material.defines = { ...material.defines, KEEP_COLOR: '' }; return material; };
/** Skies, top to bottom: by day and in the evening. */
export const DAY = [[0, '#3fb8d8'], [0.36, '#a4e4ea'], [0.52, '#ffd0de'], [0.6, '#ffe6dc'], [1, '#ffe6dc']];
export const DUSK = [[0, '#5a4fc8'], [0.22, '#a765d6'], [0.4, '#ff7fb6'], [0.53, '#ffb19c'], [0.62, '#ffe0b8'], [1, '#ffe0b8']];
