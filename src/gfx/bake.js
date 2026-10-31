// rnd2nd(같은 팀 three.js R&D, 2026-09) bake.js에서 가져와 그대로 쓴다. 고친 곳은 주석으로 표시한다.
// GPU baker: runs a fragment shader once into a render target. Used for every procedural
// texture (bark, mud, stone, shingles...) and for the terrain data maps.
import * as THREE from 'three';
import { GLSL_HASH, GLSL_NOISE, GLSL_PERIODIC } from './glsl.js';

const quadGeo = new THREE.BufferGeometry();
quadGeo.setAttribute( 'position', new THREE.Float32BufferAttribute( [ - 1, - 1, 0, 3, - 1, 0, - 1, 3, 0 ], 3 ) );
quadGeo.setAttribute( 'uv', new THREE.Float32BufferAttribute( [ 0, 0, 2, 0, 0, 2 ], 2 ) );

const quadCam = new THREE.OrthographicCamera( - 1, 1, 1, - 1, 0, 1 );

export const BAKE_VERT = /* glsl */`
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}
`;

export class FullscreenQuad {

	constructor( material ) {

		this.mesh = new THREE.Mesh( quadGeo, material );
		this.mesh.frustumCulled = false;

	}

	get material() {

		return this.mesh.material;

	}

	set material( m ) {

		this.mesh.material = m;

	}

	render( renderer ) {

		renderer.render( this.mesh, quadCam );

	}

}

/**
 * Bake a texture.
 * opts: { width, height, type, colorSpace, mipmaps, wrap, uniforms, defines, anisotropy }
 * The fragment shader gets vUv plus the hash / noise / periodic libraries prepended.
 */
export function bake( renderer, fragmentBody, opts = {} ) {

	const width = opts.width || 1024;
	const height = opts.height || width;
	const mipmaps = opts.mipmaps !== false;
	const rt = new THREE.WebGLRenderTarget( width, height, {
		type: opts.type || THREE.UnsignedByteType,
		format: THREE.RGBAFormat,
		colorSpace: opts.colorSpace || THREE.NoColorSpace,
		depthBuffer: false,
		stencilBuffer: false,
		generateMipmaps: mipmaps,
		minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : ( opts.nearest ? THREE.NearestFilter : THREE.LinearFilter ),
		magFilter: opts.nearest ? THREE.NearestFilter : THREE.LinearFilter,
		wrapS: opts.wrap || THREE.RepeatWrapping,
		wrapT: opts.wrap || THREE.RepeatWrapping,
		anisotropy: opts.anisotropy || 1,
	} );

	const material = new THREE.ShaderMaterial( {
		vertexShader: BAKE_VERT,
		fragmentShader: 'uniform vec2 uRes;\n' + GLSL_HASH + GLSL_NOISE + GLSL_PERIODIC + '\nvarying vec2 vUv;\n' + fragmentBody,
		uniforms: Object.assign( { uRes: { value: new THREE.Vector2( width, height ) } }, opts.uniforms || {} ),
		defines: opts.defines || {},
		depthTest: false,
		depthWrite: false,
	} );

	const quad = new FullscreenQuad( material );
	const prevRT = renderer.getRenderTarget();
	renderer.setRenderTarget( rt );
	quad.render( renderer );
	renderer.setRenderTarget( prevRT );
	material.dispose();

	rt.texture.name = opts.name || 'baked';
	return rt;

}

// Read a float render target back to the CPU (RGBA32F only).
export function readback( renderer, rt ) {

	const w = rt.width, h = rt.height;
	const out = new Float32Array( w * h * 4 );
	renderer.readRenderTargetPixels( rt, 0, 0, w, h, out );
	return out;

}
