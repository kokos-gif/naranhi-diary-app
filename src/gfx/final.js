// rnd2nd(같은 팀 three.js R&D, 2026-09) final.js에서 가져와 그대로 쓴다. 고친 곳은 주석으로 표시한다.
// Final pass: bloom add, chromatic fringe, exposure, tone mapping (three's AgX / ACES),
// colour grade (cool shadows, warm highlights), vignette, grain, dither, sRGB encode.
import * as THREE from 'three';
import { BAKE_VERT } from './bake.js';
import { GLSL_HASH } from './glsl.js';

const FINAL_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tBloom;
uniform float uBloom;
uniform float uExposure;
uniform float uTime;
uniform vec2 uRes;
uniform float uCA;
uniform float uVignette;
uniform float uGrain;
uniform int uToneMap;
uniform float uLetterbox;
uniform vec3 uLift;
uniform vec3 uGain;
uniform float uSat;
uniform float uContrast;
${GLSL_HASH}
#include <tonemapping_pars_fragment>

vec3 srgbEncode( vec3 c ) {
	c = clamp( c, 0.0, 1.0 );
	return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
}

void main() {
	vec2 uv = vUv;
	vec2 cc = uv - 0.5;
	float r2 = dot( cc, cc );
	// chromatic fringe grows toward the frame edge
	vec2 off = cc * r2 * uCA;
	vec3 hdr;
	hdr.r = texture2D( tColor, uv - off ).r;
	hdr.g = texture2D( tColor, uv ).g;
	hdr.b = texture2D( tColor, uv + off ).b;
	vec3 bl = texture2D( tBloom, uv ).rgb;
	hdr += bl * uBloom;
	hdr *= uExposure;

	vec3 c;
	if ( uToneMap == 0 ) c = AgXToneMapping( hdr );
	else if ( uToneMap == 1 ) c = ACESFilmicToneMapping( hdr );
	else c = NeutralToneMapping( hdr );

	// grade (display-referred linear)
	float luma = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	c = mix( vec3( luma ), c, uSat );
	c = c * uGain + uLift * ( 1.0 - c );
	// gentle S-curve around mid grey in perceptual space
	vec3 p = pow( max( c, 0.0 ), vec3( 1.0 / 2.2 ) );
	p = mix( p, p * p * ( 3.0 - 2.0 * p ), uContrast );
	c = pow( p, vec3( 2.2 ) );

	// vignette (elliptical, soft)
	float v = smoothstep( 0.95, 0.2, length( cc * vec2( 1.0, 0.82 ) ) * 1.18 );
	c *= mix( 1.0, v, uVignette );

	vec3 outc = srgbEncode( c );
	// film grain: stronger in the darks, luminance only
	float gn = hash13( vec3( gl_FragCoord.xy, floor( uTime * 24.0 ) ) ) - 0.5;
	outc += gn * uGrain * ( 1.0 - 0.7 * luma );
	// dither to kill banding in the fog gradients
	outc += ( ign( gl_FragCoord.xy + fract( uTime * 13.7 ) * 64.0 ) - 0.5 ) / 255.0;
	// letterbox
	float lb = uLetterbox * 0.5 * ( 1.0 - ( uRes.x / uRes.y ) / 2.39 );
	if ( uv.y < lb || uv.y > 1.0 - lb ) outc = vec3( 0.0 );
	gl_FragColor = vec4( outc, 1.0 );
}
`;

export function createFinalMaterial() {

	return new THREE.ShaderMaterial( {
		vertexShader: BAKE_VERT,
		fragmentShader: FINAL_FRAG,
		uniforms: {
			tColor: { value: null },
			tBloom: { value: null },
			uBloom: { value: 0.12 },
			uExposure: { value: 1.0 },
			uTime: { value: 0 },
			uRes: { value: new THREE.Vector2( 1, 1 ) },
			uCA: { value: 0.012 },
			uVignette: { value: 0.55 },
			uGrain: { value: 0.035 },
			uToneMap: { value: 0 },
			uLetterbox: { value: 0 },
			uLift: { value: new THREE.Vector3( 0.012, 0.008, 0.03 ) },
			uGain: { value: new THREE.Vector3( 1.03, 1.0, 0.98 ) },
			uSat: { value: 1.12 },
			uContrast: { value: 0.18 },
		},
		depthTest: false,
		depthWrite: false,
	} );

}
