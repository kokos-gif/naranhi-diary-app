// rnd2nd(같은 팀 three.js R&D, 2026-09) bloom.js에서 가져와 그대로 쓴다. 고친 곳은 주석으로 표시한다.
// Physically-based style bloom: soft-threshold prefilter, 13-tap downsample chain,
// tent-filter upsample chain (Jimenez 2014). All HDR half-float.
import * as THREE from 'three';
import { BAKE_VERT, FullscreenQuad } from './bake.js';

const PREFILTER = /* glsl */`
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform vec4 uThresh; // threshold, knee, clamp, -
vec3 karis( vec3 c ) { return c / ( 1.0 + max( max( c.r, c.g ), c.b ) * 0.25 ); }
void main() {
	vec3 a = texture2D( tSrc, vUv + uTexel * vec2( - 1.0, - 1.0 ) ).rgb;
	vec3 b = texture2D( tSrc, vUv + uTexel * vec2( 1.0, - 1.0 ) ).rgb;
	vec3 c = texture2D( tSrc, vUv + uTexel * vec2( - 1.0, 1.0 ) ).rgb;
	vec3 d = texture2D( tSrc, vUv + uTexel * vec2( 1.0, 1.0 ) ).rgb;
	vec3 col = ( karis( a ) + karis( b ) + karis( c ) + karis( d ) ) * 0.25;
	col = min( col, vec3( uThresh.z ) );
	float br = max( max( col.r, col.g ), col.b );
	float soft = clamp( br - uThresh.x + uThresh.y, 0.0, 2.0 * uThresh.y );
	soft = soft * soft / ( 4.0 * uThresh.y + 1e-5 );
	float contrib = max( soft, br - uThresh.x ) / max( br, 1e-5 );
	gl_FragColor = vec4( col * contrib, 1.0 );
}
`;

const DOWN = /* glsl */`
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uTexel;
void main() {
	vec2 t = uTexel;
	vec3 a = texture2D( tSrc, vUv + t * vec2( - 2.0, 2.0 ) ).rgb;
	vec3 b = texture2D( tSrc, vUv + t * vec2( 0.0, 2.0 ) ).rgb;
	vec3 c = texture2D( tSrc, vUv + t * vec2( 2.0, 2.0 ) ).rgb;
	vec3 d = texture2D( tSrc, vUv + t * vec2( - 2.0, 0.0 ) ).rgb;
	vec3 e = texture2D( tSrc, vUv ).rgb;
	vec3 f = texture2D( tSrc, vUv + t * vec2( 2.0, 0.0 ) ).rgb;
	vec3 g = texture2D( tSrc, vUv + t * vec2( - 2.0, - 2.0 ) ).rgb;
	vec3 h = texture2D( tSrc, vUv + t * vec2( 0.0, - 2.0 ) ).rgb;
	vec3 i = texture2D( tSrc, vUv + t * vec2( 2.0, - 2.0 ) ).rgb;
	vec3 j = texture2D( tSrc, vUv + t * vec2( - 1.0, 1.0 ) ).rgb;
	vec3 k = texture2D( tSrc, vUv + t * vec2( 1.0, 1.0 ) ).rgb;
	vec3 l = texture2D( tSrc, vUv + t * vec2( - 1.0, - 1.0 ) ).rgb;
	vec3 m = texture2D( tSrc, vUv + t * vec2( 1.0, - 1.0 ) ).rgb;
	vec3 col = e * 0.125 + ( a + c + g + i ) * 0.03125 + ( b + d + f + h ) * 0.0625 + ( j + k + l + m ) * 0.125;
	gl_FragColor = vec4( col, 1.0 );
}
`;

const UP = /* glsl */`
varying vec2 vUv;
uniform sampler2D tSrc;   // lower (smaller) mip being upsampled
uniform sampler2D tBase;  // current level
uniform vec2 uTexel;      // texel of tSrc
uniform float uRadius;
uniform float uMix;
void main() {
	vec2 t = uTexel * uRadius;
	vec3 s = texture2D( tSrc, vUv + vec2( - t.x, t.y ) ).rgb
	       + texture2D( tSrc, vUv + vec2( 0.0, t.y ) ).rgb * 2.0
	       + texture2D( tSrc, vUv + vec2( t.x, t.y ) ).rgb
	       + texture2D( tSrc, vUv + vec2( - t.x, 0.0 ) ).rgb * 2.0
	       + texture2D( tSrc, vUv ).rgb * 4.0
	       + texture2D( tSrc, vUv + vec2( t.x, 0.0 ) ).rgb * 2.0
	       + texture2D( tSrc, vUv + vec2( - t.x, - t.y ) ).rgb
	       + texture2D( tSrc, vUv + vec2( 0.0, - t.y ) ).rgb * 2.0
	       + texture2D( tSrc, vUv + vec2( t.x, - t.y ) ).rgb;
	s /= 16.0;
	vec3 base = texture2D( tBase, vUv ).rgb;
	gl_FragColor = vec4( base + s * uMix, 1.0 );
}
`;

export class Bloom {

	constructor( levels = 6 ) {

		this.levels = levels;
		this.down = [];
		this.up = [];
		const mk = ( frag, uniforms ) => new THREE.ShaderMaterial( { vertexShader: BAKE_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false } );
		this.prefilter = mk( PREFILTER, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: new THREE.Vector4( 0.9, 0.6, 40, 0 ) } } );
		this.downMat = mk( DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } } );
		this.upMat = mk( UP, { tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1.0 }, uMix: { value: 1.0 } } );
		this.quad = new FullscreenQuad( this.prefilter );

	}

	setSize( w, h ) {

		for ( const rt of [ ...this.down, ...this.up ] ) rt.dispose();
		this.down = [];
		this.up = [];
		let cw = Math.max( 1, Math.floor( w / 2 ) ), ch = Math.max( 1, Math.floor( h / 2 ) );
		for ( let i = 0; i < this.levels; i ++ ) {

			const opt = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };
			this.down.push( new THREE.WebGLRenderTarget( cw, ch, opt ) );
			this.up.push( new THREE.WebGLRenderTarget( cw, ch, opt ) );
			cw = Math.max( 1, Math.floor( cw / 2 ) );
			ch = Math.max( 1, Math.floor( ch / 2 ) );

		}

	}

	render( renderer, srcTex, srcW, srcH ) {

		const q = this.quad;
		q.material = this.prefilter;
		this.prefilter.uniforms.tSrc.value = srcTex;
		this.prefilter.uniforms.uTexel.value.set( 1 / srcW, 1 / srcH );
		renderer.setRenderTarget( this.down[ 0 ] );
		q.render( renderer );
		q.material = this.downMat;
		for ( let i = 1; i < this.levels; i ++ ) {

			const s = this.down[ i - 1 ];
			this.downMat.uniforms.tSrc.value = s.texture;
			this.downMat.uniforms.uTexel.value.set( 1 / s.width, 1 / s.height );
			renderer.setRenderTarget( this.down[ i ] );
			q.render( renderer );

		}

		q.material = this.upMat;
		let src = this.down[ this.levels - 1 ];
		for ( let i = this.levels - 2; i >= 0; i -- ) {

			this.upMat.uniforms.tSrc.value = src.texture;
			this.upMat.uniforms.tBase.value = this.down[ i ].texture;
			this.upMat.uniforms.uTexel.value.set( 1 / src.width, 1 / src.height );
			this.upMat.uniforms.uMix.value = 0.85;
			renderer.setRenderTarget( this.up[ i ] );
			q.render( renderer );
			src = this.up[ i ];

		}

		return this.up[ 0 ].texture;

	}

}
