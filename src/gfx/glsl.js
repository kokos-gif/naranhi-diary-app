// rnd2nd(같은 팀 three.js R&D, 2026-09) glsl.js에서 가져와 그대로 쓴다. 고친 곳은 주석으로 표시한다.
// Shared GLSL snippets. Hashes are sine-free (Dave Hoskins) so they are stable on all GPUs.

export const GLSL_HASH = /* glsl */`
float hash12( vec2 p ) {
	vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
	p3 += dot( p3, p3.yzx + 33.33 );
	return fract( ( p3.x + p3.y ) * p3.z );
}
float hash13( vec3 p3 ) {
	p3 = fract( p3 * 0.1031 );
	p3 += dot( p3, p3.zyx + 31.32 );
	return fract( ( p3.x + p3.y ) * p3.z );
}
vec2 hash22( vec2 p ) {
	vec3 p3 = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) );
	p3 += dot( p3, p3.yzx + 33.33 );
	return fract( ( p3.xx + p3.yz ) * p3.zy );
}
vec3 hash32( vec2 p ) {
	vec3 p3 = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) );
	p3 += dot( p3, p3.yxz + 33.33 );
	return fract( ( p3.xxy + p3.yzz ) * p3.zyx );
}
vec3 hash33( vec3 p3 ) {
	p3 = fract( p3 * vec3( 0.1031, 0.1030, 0.0973 ) );
	p3 += dot( p3, p3.yxz + 33.33 );
	return fract( ( p3.xxy + p3.yxx ) * p3.zyx );
}
float ign( vec2 px ) {
	return fract( 52.9829189 * fract( dot( px, vec2( 0.06711056, 0.00583715 ) ) ) );
}
`;

// Non-periodic noise for runtime shaders.
export const GLSL_NOISE = /* glsl */`
float vnoise2( vec2 p ) {
	vec2 i = floor( p ); vec2 f = fract( p );
	vec2 u = f * f * ( 3.0 - 2.0 * f );
	float a = hash12( i ), b = hash12( i + vec2( 1.0, 0.0 ) );
	float c = hash12( i + vec2( 0.0, 1.0 ) ), d = hash12( i + vec2( 1.0, 1.0 ) );
	return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );
}
float gnoise2( vec2 p ) {
	vec2 i = floor( p ); vec2 f = fract( p );
	vec2 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	vec2 g00 = hash22( i ) * 2.0 - 1.0;
	vec2 g10 = hash22( i + vec2( 1.0, 0.0 ) ) * 2.0 - 1.0;
	vec2 g01 = hash22( i + vec2( 0.0, 1.0 ) ) * 2.0 - 1.0;
	vec2 g11 = hash22( i + vec2( 1.0, 1.0 ) ) * 2.0 - 1.0;
	float n00 = dot( g00, f );
	float n10 = dot( g10, f - vec2( 1.0, 0.0 ) );
	float n01 = dot( g01, f - vec2( 0.0, 1.0 ) );
	float n11 = dot( g11, f - vec2( 1.0, 1.0 ) );
	return 1.4 * mix( mix( n00, n10, u.x ), mix( n01, n11, u.x ), u.y );
}
float vnoise3( vec3 p ) {
	vec3 i = floor( p ); vec3 f = fract( p );
	vec3 u = f * f * ( 3.0 - 2.0 * f );
	float n000 = hash13( i );
	float n100 = hash13( i + vec3( 1.0, 0.0, 0.0 ) );
	float n010 = hash13( i + vec3( 0.0, 1.0, 0.0 ) );
	float n110 = hash13( i + vec3( 1.0, 1.0, 0.0 ) );
	float n001 = hash13( i + vec3( 0.0, 0.0, 1.0 ) );
	float n101 = hash13( i + vec3( 1.0, 0.0, 1.0 ) );
	float n011 = hash13( i + vec3( 0.0, 1.0, 1.0 ) );
	float n111 = hash13( i + vec3( 1.0, 1.0, 1.0 ) );
	return mix(
		mix( mix( n000, n100, u.x ), mix( n010, n110, u.x ), u.y ),
		mix( mix( n001, n101, u.x ), mix( n011, n111, u.x ), u.y ), u.z );
}
float fbm2( vec2 p, int oct ) {
	float s = 0.0, a = 0.5, n = 0.0;
	for ( int i = 0; i < 8; i ++ ) {
		if ( i >= oct ) break;
		s += a * gnoise2( p ); n += a;
		p = mat2( 1.6, 1.2, - 1.2, 1.6 ) * p + 17.1;
		a *= 0.5;
	}
	return s / n;
}
float fbm3( vec3 p, int oct ) {
	float s = 0.0, a = 0.5, n = 0.0;
	for ( int i = 0; i < 8; i ++ ) {
		if ( i >= oct ) break;
		s += a * vnoise3( p ); n += a;
		p = p * 2.03 + vec3( 11.7, 3.1, 7.9 );
		a *= 0.5;
	}
	return s / n;
}
`;

// Periodic (tileable) noise for texture baking. 'per' is the integer lattice period.
export const GLSL_PERIODIC = /* glsl */`
vec2 pmod2( vec2 i, vec2 per ) { return mod( mod( i, per ) + per, per ); }
float gnoiseP( vec2 p, vec2 per ) {
	vec2 i = floor( p ); vec2 f = fract( p );
	vec2 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	vec2 g00 = hash22( pmod2( i, per ) ) * 2.0 - 1.0;
	vec2 g10 = hash22( pmod2( i + vec2( 1.0, 0.0 ), per ) ) * 2.0 - 1.0;
	vec2 g01 = hash22( pmod2( i + vec2( 0.0, 1.0 ), per ) ) * 2.0 - 1.0;
	vec2 g11 = hash22( pmod2( i + vec2( 1.0, 1.0 ), per ) ) * 2.0 - 1.0;
	float n00 = dot( g00, f );
	float n10 = dot( g10, f - vec2( 1.0, 0.0 ) );
	float n01 = dot( g01, f - vec2( 0.0, 1.0 ) );
	float n11 = dot( g11, f - vec2( 1.0, 1.0 ) );
	return 1.4 * mix( mix( n00, n10, u.x ), mix( n01, n11, u.x ), u.y );
}
float vnoiseP( vec2 p, vec2 per ) {
	vec2 i = floor( p ); vec2 f = fract( p );
	vec2 u = f * f * ( 3.0 - 2.0 * f );
	float a = hash12( pmod2( i, per ) );
	float b = hash12( pmod2( i + vec2( 1.0, 0.0 ), per ) );
	float c = hash12( pmod2( i + vec2( 0.0, 1.0 ), per ) );
	float d = hash12( pmod2( i + vec2( 1.0, 1.0 ), per ) );
	return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );
}
// fBm where every octave keeps the tile period (frequency doubles, period doubles).
float fbmP( vec2 p, vec2 per, int oct, float gain ) {
	float s = 0.0, a = 0.5, n = 0.0;
	for ( int i = 0; i < 10; i ++ ) {
		if ( i >= oct ) break;
		s += a * gnoiseP( p, per ); n += a;
		p *= 2.0; per *= 2.0; a *= gain;
	}
	return s / n;
}
float ridgedP( vec2 p, vec2 per, int oct ) {
	float s = 0.0, a = 0.5, n = 0.0;
	for ( int i = 0; i < 10; i ++ ) {
		if ( i >= oct ) break;
		float v = 1.0 - abs( gnoiseP( p, per ) );
		s += a * v * v; n += a;
		p *= 2.0; per *= 2.0; a *= 0.5;
	}
	return s / n;
}
// Cellular noise: x = F1, y = F2, zw = id of nearest cell
vec4 worleyP( vec2 p, vec2 per, float jitter ) {
	vec2 i = floor( p ); vec2 f = fract( p );
	float d1 = 8.0, d2 = 8.0; vec2 id = vec2( 0.0 );
	for ( int y = - 1; y <= 1; y ++ )
	for ( int x = - 1; x <= 1; x ++ ) {
		vec2 o = vec2( float( x ), float( y ) );
		vec2 cell = pmod2( i + o, per );
		vec2 r = o + 0.5 + jitter * ( hash22( cell ) - 0.5 ) - f;
		float d = dot( r, r );
		if ( d < d1 ) { d2 = d1; d1 = d; id = cell; } else if ( d < d2 ) { d2 = d; }
	}
	return vec4( sqrt( d1 ), sqrt( d2 ), id );
}
`;
