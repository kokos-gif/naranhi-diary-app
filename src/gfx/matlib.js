// rnd2nd(같은 팀 three.js R&D, 2026-09) matlib.js에서 가져와 그대로 쓴다. 고친 곳은 주석으로 표시한다.
// Material patching on top of MeshStandardMaterial. Every scene material goes through
// patch() so that wind, world-space varyings and wet/moss logic are shared and so that the
// matching shadow-depth material displaces vertices identically.
import * as THREE from 'three';
import { GLSL_HASH, GLSL_NOISE } from './glsl.js';

export const G = {
	uTime: { value: 0 },
	// xz wind direction, strength, gustiness
	uWind: { value: new THREE.Vector4( 0.83, - 0.55, 1.0, 1.0 ) },
	uWetness: { value: 0.7 },
	uMoonDir: { value: new THREE.Vector3( 0, 1, 0 ) },
	uMoonColor: { value: new THREE.Color( 1, 1, 1 ) },
};

export const GLSL_WIND = /* glsl */`
uniform float uTime;
uniform vec4 uWind;
float windGust( vec3 wp ) {
	float t = uTime;
	return 0.55 + 0.45 * sin( t * 0.31 + dot( wp.xz, vec2( 0.045, 0.03 ) ) ) * sin( t * 0.17 + wp.x * 0.013 + 1.3 );
}
// bend: large slow sway (in metres at full strength); flutter: small fast jitter; phase: per-branch offset
vec3 windOffset( vec3 wp, float bend, float flutter, float phase ) {
	float t = uTime;
	vec2 dir = uWind.xy;
	float g = windGust( wp ) * uWind.w + ( 1.0 - uWind.w );
	float sway = sin( t * 0.9 + phase + dot( wp.xz, dir ) * 0.07 ) * 0.55 + sin( t * 2.1 + phase * 1.7 ) * 0.2;
	vec3 off = vec3( dir.x, 0.0, dir.y ) * bend * uWind.z * ( g * 0.75 + sway * 0.45 );
	off += vec3( sin( t * 6.3 + phase * 11.0 + wp.y * 1.3 ), 0.6 * sin( t * 8.7 + phase * 7.0 ), cos( t * 7.4 + phase * 5.0 + wp.x ) ) * flutter * uWind.z * ( 0.35 + 0.65 * g );
	return off;
}
`;

export const GLSL_SURF = /* glsl */`
vec3 decodeNormalTS( vec4 s, float strength ) {
	vec2 xy = ( s.xy * 2.0 - 1.0 ) * strength;
	return vec3( xy, sqrt( max( 1.0 - dot( xy, xy ), 0.0 ) ) );
}
vec3 perturbWorld( vec3 N, vec3 T, vec3 B, vec3 nTS ) {
	T = normalize( T - N * dot( N, T ) );
	B = normalize( B - N * dot( N, B ) - T * dot( T, B ) );
	return normalize( T * nTS.x + B * nTS.y + N * nTS.z );
}
vec3 worldToView( vec3 n ) { return normalize( ( viewMatrix * vec4( n, 0.0 ) ).xyz ); }
vec3 viewToWorld( vec3 n ) { return normalize( ( vec4( n, 0.0 ) * viewMatrix ).xyz ); }
`;

// Replaces <project_vertex>: world position first so displacement happens in world space.
function projectChunk( displace ) {

	return /* glsl */`
	vec4 wPos = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		wPos = batchingMatrix * wPos;
	#endif
	#ifdef USE_INSTANCING
		wPos = instanceMatrix * wPos;
	#endif
	wPos = modelMatrix * wPos;
	{
		${displace}
	}
	vec4 mvPosition = viewMatrix * wPos;
	gl_Position = projectionMatrix * mvPosition;
	`;

}

const WORLDPOS_CHUNK = /* glsl */`
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = wPos;
#endif
`;

// Instance origin in world space (for per-instance phase/variation).
export const GLSL_INSTANCE_ORIGIN = /* glsl */`
vec3 instanceOrigin() {
	vec4 o = vec4( 0.0, 0.0, 0.0, 1.0 );
	#ifdef USE_INSTANCING
		o = instanceMatrix * o;
	#endif
	return ( modelMatrix * o ).xyz;
}
`;

/**
 * spec: {
 *   key, uniforms, defines,
 *   vPars, vMain (runs after begin_vertex, can edit 'transformed'), vDisplace (edits wPos.xyz), vOut (after projection),
 *   fPars, fMap (after map_fragment), fAlpha (before alphatest), fRough (after roughness), fMetal (after metalness),
 *   fNormal (after normal_fragment_maps; 'normal' is view space), fEmissive (after emissivemap), fLight (after
 *   lights_fragment_end; may edit reflectedLight), fOut (after opaque_fragment; edits gl_FragColor)
 * }
 */
export function patch( material, spec ) {

	material.userData.spec = spec;
	material.onBeforeCompile = ( shader ) => {

		Object.assign( shader.uniforms, G, spec.uniforms || {} );
		if ( spec.defines ) shader.defines = Object.assign( shader.defines || {}, spec.defines );
		let vs = shader.vertexShader;
		vs = vs.replace( '#include <common>', '#include <common>\n' + GLSL_HASH + GLSL_WIND + GLSL_INSTANCE_ORIGIN +
			'\nvarying vec3 vWorld;\nvarying vec3 vObj;\n' + ( spec.vPars || '' ) );
		vs = vs.replace( '#include <begin_vertex>', '#include <begin_vertex>\nvObj = transformed;\n' + ( spec.vMain || '' ) );
		vs = vs.replace( '#include <project_vertex>', projectChunk( spec.vDisplace || '' ) + '\nvWorld = wPos.xyz;\n' + ( spec.vOut || '' ) );
		vs = vs.replace( '#include <worldpos_vertex>', WORLDPOS_CHUNK );
		shader.vertexShader = vs;

		let fs = shader.fragmentShader;
		fs = fs.replace( '#include <common>', '#include <common>\n' + GLSL_HASH + GLSL_NOISE + GLSL_SURF +
			'\nuniform float uTime;\nuniform vec4 uWind;\nuniform float uWetness;\nuniform vec3 uMoonDir;\nuniform vec3 uMoonColor;\nvarying vec3 vWorld;\nvarying vec3 vObj;\n' + ( spec.fPars || '' ) );
		if ( spec.fMap ) fs = fs.replace( '#include <map_fragment>', '#include <map_fragment>\n' + spec.fMap );
		if ( spec.fAlpha ) fs = fs.replace( '#include <alphatest_fragment>', spec.fAlpha + '\n#include <alphatest_fragment>' );
		if ( spec.fRough ) fs = fs.replace( '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + spec.fRough );
		if ( spec.fMetal ) fs = fs.replace( '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + spec.fMetal );
		if ( spec.fNormal ) fs = fs.replace( '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + spec.fNormal );
		if ( spec.fEmissive ) fs = fs.replace( '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + spec.fEmissive );
		if ( spec.fLightPars ) fs = fs.replace( '#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + spec.fLightPars );
		if ( spec.fLight ) fs = fs.replace( '#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + spec.fLight );
		if ( spec.fOut ) fs = fs.replace( '#include <opaque_fragment>', '#include <opaque_fragment>\n' + spec.fOut );
		shader.fragmentShader = fs;

	};

	material.customProgramCacheKey = () => spec.key;
	return material;

}

// Shadow-map material that applies the same vertex displacement as the visible material.
export function depthMaterialFor( spec ) {

	const m = new THREE.MeshDepthMaterial( { depthPacking: THREE.RGBADepthPacking } );
	m.onBeforeCompile = ( shader ) => {

		Object.assign( shader.uniforms, G, spec.uniforms || {} );
		if ( spec.defines ) shader.defines = Object.assign( shader.defines || {}, spec.defines );
		let vs = shader.vertexShader;
		vs = vs.replace( '#include <common>', '#include <common>\n' + GLSL_HASH + GLSL_WIND + GLSL_INSTANCE_ORIGIN +
			'\nvarying vec3 vWorld;\nvarying vec3 vObj;\n' + ( spec.vPars || '' ) );
		vs = vs.replace( '#include <begin_vertex>', '#include <begin_vertex>\nvObj = transformed;\n' + ( spec.vMainDepth !== undefined ? spec.vMainDepth : ( spec.vMain || '' ) ) );
		vs = vs.replace( '#include <project_vertex>', projectChunk( spec.vDisplace || '' ) + '\nvWorld = wPos.xyz;\n' + ( spec.vOutDepth || '' ) );
		shader.vertexShader = vs;

	};

	m.customProgramCacheKey = () => 'depth-' + spec.key;
	return m;

}

// Convenience: build a standard material + its depth twin, applied to a mesh.
export function makeMaterial( params, spec ) {

	const m = patch( new THREE.MeshStandardMaterial( params ), spec );
	m.userData.depth = spec.vDisplace ? depthMaterialFor( spec ) : null;
	return m;

}

export function applyShadowMaterial( mesh ) {

	const d = mesh.material.userData && mesh.material.userData.depth;
	if ( d ) mesh.customDepthMaterial = d;
	return mesh;

}
