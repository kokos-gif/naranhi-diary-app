// rnd2nd(같은 팀 three.js R&D, 2026-09) final.js에서 가져와 그대로 쓴다. 고친 곳은 주석으로 표시한다.
// Final pass: bloom add, chromatic fringe, exposure, tone mapping (three's AgX / ACES),
// colour grade (cool shadows, warm highlights), vignette, grain, dither, sRGB encode.
import * as THREE from 'three';
import { BAKE_VERT } from './bake.js';
import { GLSL_HASH, GLSL_NOISE } from './glsl.js';
// 11/10 그림일기 필터(uPaint): 물감 칠처럼 면을 뭉치고(쿠와하라), 가장자리를 색연필 선처럼 살짝 누르고,
// 종이 결 · 마른 붓 자국 · 그늘 빗금을 얹고, 화면 가장자리를 종이색으로 남긴다. 무늬는 화면에 고정이라 프레임마다 떨지 않는다.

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
uniform float uPaint;
${GLSL_HASH}
${GLSL_NOISE}
#include <tonemapping_pars_fragment>

vec3 samp( vec2 uv ) { return min( texture2D( tColor, uv ).rgb, vec3( 6.0 ) ); }
float lum( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
// 쿠와하라: 네 귀퉁이 평균 중 가장 고른 쪽을 고른다 → 면은 뭉치고 경계는 남는다
vec3 kuwa( vec2 uv, vec2 px, float rad ) {
	vec3 best = vec3( 0.0 );
	float bv = 1e9;
	for ( int q = 0; q < 4; q ++ ) {
		vec2 sg = vec2( ( q == 0 || q == 2 ) ? -1.0 : 1.0, q < 2 ? -1.0 : 1.0 );
		vec3 m = vec3( 0.0 ), s2 = vec3( 0.0 );
		for ( int i = 0; i < 4; i ++ ) {
			vec2 o = vec2( ( i == 0 || i == 2 ) ? 0.2 : 0.9, i < 2 ? 0.2 : 0.9 );
			vec3 c = samp( uv + sg * o * rad * px );
			m += c; s2 += c * c;
		}
		m *= 0.25; s2 = abs( s2 * 0.25 - m * m );
		float v = s2.r + s2.g + s2.b;
		if ( v < bv ) { bv = v; best = m; }
	}
	return best;
}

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
	// 그림일기 필터 ①: 붓 흔들림 + 면 뭉치기 + 가장자리 세기 재기
	vec2 px = 1.0 / uRes;
	vec2 pp = gl_FragCoord.xy * ( 1080.0 / uRes.y );   // 해상도와 무관한 무늬 크기
	float ink = 0.0;
	if ( uPaint > 0.001 ) {
		float k = uRes.y / 1080.0;
		vec2 wob = vec2( vnoise2( pp / 9.0 ), vnoise2( pp / 9.0 + 31.7 ) ) - 0.5;
		vec2 uvp = uv + wob * px * 2.6 * k * uPaint;
		hdr = mix( hdr, kuwa( uvp, px, 3.0 * k ), 0.9 * uPaint );
		float e = 1.6 * k;
		float gx = lum( samp( uvp + vec2( px.x * e, 0.0 ) ) ) - lum( samp( uvp - vec2( px.x * e, 0.0 ) ) );
		float gy = lum( samp( uvp + vec2( 0.0, px.y * e ) ) ) - lum( samp( uvp - vec2( 0.0, px.y * e ) ) );
		ink = smoothstep( 0.1, 0.42, length( vec2( gx, gy ) ) / ( 0.22 + lum( hdr ) ) );
	}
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

	// 그림일기 필터 ②: 물감·종이
	float tex = 0.0;
	if ( uPaint > 0.001 ) {
		// 불투명 물감처럼 어두운 곳을 살짝 띄운다
		c = mix( c, c * 0.95 + 0.028, uPaint );
		// 색연필 선: 경계를 따뜻한 갈색으로 누른다. 선이 군데군데 끊긴다
		float broken = smoothstep( 0.2, 0.62, vnoise2( pp / 3.2 ) );
		c = mix( c, c * vec3( 0.44, 0.35, 0.38 ), ink * broken * 0.42 * uPaint );
		// 종이 결 + 가로 섬유
		float paper = fbm2( pp / 3.4, 3 ) * 0.6 + vnoise2( pp / 1.4 ) * 0.4;
		float fibre = vnoise2( vec2( pp.x / 46.0, pp.y / 2.2 ) );
		tex = ( paper - 0.5 ) * 0.9 + ( fibre - 0.5 ) * 0.35;
		c *= 1.0 + tex * 0.11 * uPaint;
		// 마른 붓 자국: 비스듬히 지나간 옅은 결
		float br = vnoise2( vec2( dot( pp, vec2( 0.94, 0.34 ) ) / 70.0, dot( pp, vec2( -0.34, 0.94 ) ) / 5.0 ) );
		c *= 1.0 + ( br - 0.5 ) * 0.07 * uPaint;
		// 그늘에만 색연필 빗금
		float hat = smoothstep( 0.55, 0.9, sin( dot( pp, vec2( 0.7, 0.7 ) ) * 0.9 + vnoise2( pp / 24.0 ) * 6.0 ) * 0.5 + 0.5 );
		c *= 1.0 - hat * smoothstep( 0.3, 0.04, lum( c ) ) * 0.15 * uPaint;
	}

	// vignette (elliptical, soft). 그림일기 필터에서는 약하게(가장자리는 종이가 맡는다)
	float v = smoothstep( 0.95, 0.2, length( cc * vec2( 1.0, 0.82 ) ) * 1.18 );
	c *= mix( 1.0, v, uVignette * ( 1.0 - 0.6 * uPaint ) );

	// 그림일기 필터 ③: 화면 가장자리에 종이가 남는다(붓이 닿지 않은 듯 들쭉날쭉)
	if ( uPaint > 0.001 ) {
		vec2 ed = min( uv, 1.0 - uv ) * uRes / uRes.y;
		float edge = min( ed.x, ed.y ) + ( fbm2( pp / 40.0, 3 ) - 0.5 ) * 0.03;
		float mask = smoothstep( 0.004, 0.034, edge );
		c = mix( vec3( 0.91, 0.85, 0.73 ) * ( 1.0 + tex * 0.06 ), c, mix( 1.0, mask, uPaint ) );
	}

	vec3 outc = srgbEncode( c );
	// film grain: stronger in the darks, luminance only (그림일기 필터에서는 줄인다 — 종이 결은 떨지 않는다)
	float gn = hash13( vec3( gl_FragCoord.xy, floor( uTime * 24.0 ) ) ) - 0.5;
	outc += gn * uGrain * ( 1.0 - 0.7 * uPaint ) * ( 1.0 - 0.7 * luma );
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
			uPaint: { value: 0 },
		},
		depthTest: false,
		depthWrite: false,
	} );

}
