// 3D 툰 그림체 시안 (2026-11-11 밤 · 대표 선택 "3D 툰 시안") — 카드 그림체(선화 · 몇 단의 명암 · 그림자 색 · 종이 결)에 놀이 화면을 맞추는 첫 단계.
// 공룡 놀이(v2)와 UFO 놀이(ufo)가 주소 ?look=toon 일 때만 쓴다. 모형 · 재질 · 규칙은 그대로다.
//  ① 빛을 단으로: three 셰이더 조각의 "빛이 닿는 정도"와 "그림자"를 계단으로 바꾼다(재질을 바꾸지 않으므로 도시 색칠 자료의 색 돌아오기 · 밤 불빛도 그대로).
//  ② 후처리 한 단계(ToonPost): 윤곽선(물체 가장자리 + 꺾인 면) · 어두운 곳을 보라 남색으로 · 아주 옅은 종이 결(움직이지 않는 무늬).
// 기준 그림체 = 공룡 카드 스티커(lab/dino-card-3d/art · assets/cards/v2): 남보라 외곽선 #2b1680 · 두 단 명암 · 또렷한 하얀 광택(docs/룩-붙이기-정밀연구-2026-11-11.md "뼈대 다섯 가지"의 외곽선색).
// enableToonLighting() 은 장면의 재질이 처음 그려지기(컴파일) 전에 한 번 불러야 한다.
import * as THREE from 'three';
import { Post2 } from '../../v2/src/post2.js';
import { FullscreenQuad, BAKE_VERT } from './bake.js';

let lit = false;
export function enableToonLighting() {
  if (lit) return true;
  const C = THREE.ShaderChunk;
  // 빛이 닿는 정도 0~1 → 그늘 · 반그늘 · 밝음 세 단. 그늘도 낮처럼 밝게(11/11 밤 대표: "화면이 어둡다, 야간에 달리는 것 같다")
  const FN = '\nfloat toonNL( float d ) { return 0.42 + smoothstep( 0.0, 0.04, d ) * 0.2 + smoothstep( 0.33, 0.39, d ) * 0.38; }\nfloat toonSh( float s ) { return 0.55 + 0.45 * smoothstep( 0.4, 0.6, s ); }\nvec3 toonSpec( vec3 s ) { float m = max( s.r, max( s.g, s.b ) ); return s / max( m, 1e-4 ) * smoothstep( 0.55, 0.7, m ) * 1.3; }\n';
  const NL = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  const SH0 = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
  let n = 0;
  for (const k of ['lights_physical_pars_fragment', 'lights_lambert_pars_fragment', 'lights_phong_pars_fragment']) if (C[k].includes(NL)) { C[k] = C[k].split(NL).join('float dotNL = toonNL( saturate( dot( geometryNormal, directLight.direction ) ) );'); n++; }
  if (C.lights_fragment_begin.includes(SH0)) { C.lights_fragment_begin = C.lights_fragment_begin.split(SH0).join(SH0.replace('? getShadow(', '? toonSh( getShadow(').replace(') : 1.0;', ') ) : 1.0;')); n++; }
  // 반사광: 공룡 스티커처럼 또렷한 하얀 광택 조각(부드러운 번짐 대신)
  const SP = 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );';
  if (C.lights_physical_pars_fragment.includes(SP)) { C.lights_physical_pars_fragment = C.lights_physical_pars_fragment.split(SP).join('reflectedLight.directSpecular += irradiance * toonSpec( BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material ) );'); n++; }
  C.lights_pars_begin = FN + C.lights_pars_begin;
  lit = true;
  if (n < 5) console.warn('[toon] 셰이더 조각 일부를 못 찾았어요', n);
  return n >= 4;
}

const INK_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc;     // rgb + a = 선형 깊이(m) — 접촉 음영 단계 결과
uniform sampler2D tDepth;   // 장면 깊이
uniform vec2 uRes;
uniform float uNear, uFar, uInk, uW, uPaper, uShadeK;
uniform vec3 uInkCol, uShade;
float lin(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec4 c0 = texture2D(tSrc, vUv); vec3 c = c0.rgb;
  vec2 px = uW / uRes;
  float zc = lin(texture2D(tDepth, vUv).x);
  float zl = lin(texture2D(tDepth, vUv - vec2(px.x, 0.0)).x), zr = lin(texture2D(tDepth, vUv + vec2(px.x, 0.0)).x);
  float zd = lin(texture2D(tDepth, vUv - vec2(0.0, px.y)).x), zu = lin(texture2D(tDepth, vUv + vec2(0.0, px.y)).x);
  // 바깥 윤곽: 이웃이 나보다 확 멀면 내가 물체 가장자리
  float sil = smoothstep(0.025, 0.06, (max(max(zl, zr), max(zu, zd)) - zc) / zc);
  // 꺾인 면: 1/z 는 평면 위에서 화면을 따라 곧게 변한다 → 두 번 차이가 크면 면이 꺾인 곳
  float wc = 1.0 / zc, lap = abs(1.0 / zl + 1.0 / zr - 2.0 * wc) + abs(1.0 / zu + 1.0 / zd - 2.0 * wc);
  float crease = smoothstep(0.012, 0.035, lap / wc);
  float ink = max(sil, crease * 0.45) * (1.0 - smoothstep(45.0, 180.0, zc)) * uInk;   // 꺾인 면 선은 약하게(숲 잎이 보라 잡음이 되지 않게)
  // 어두운 곳을 카드의 그림자 색(보라 남색)으로
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, c * uShade, (1.0 - smoothstep(0.02, 0.2, l)) * uShadeK);
  c = mix(c, uInkCol, ink);   // 선 색 = 공룡 카드 스티커의 남보라 외곽선
  // 종이 결: 화면에 붙은 고정 무늬(깜박이지 않는다)
  vec2 q = gl_FragCoord.xy;
  float g = hash(floor(q / 2.0)) * 0.55 + hash(floor(q / 7.0) + 17.0) * 0.45;
  c *= 1.0 + (g - 0.5) * uPaper;
  gl_FragColor = vec4(c, c0.a);
}`;

// Post2(접촉 음영 → 초점 흐림 → 빛 번짐 → 톤) 사이에 윤곽선 · 그림자 색 · 종이 결 단계를 끼운다
export class ToonPost extends Post2 {
  constructor(renderer, opt) {
    super(renderer, opt);
    this.ink = new THREE.ShaderMaterial({ vertexShader: BAKE_VERT, fragmentShader: INK_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: 0.5 }, uFar: { value: 2600 },
        uInk: { value: 1 }, uW: { value: 1 }, uPaper: { value: 0.05 }, uShadeK: { value: 0.12 }, uInkCol: { value: new THREE.Color('#2b1680') }, uShade: { value: new THREE.Color('#7a6cc0') } } });
    this.qInk = new FullscreenQuad(this.ink);
  }
  setSize(w, h) {
    const same = this.rt && this.w === w && this.h === h;
    super.setSize(w, h); if (same && this.rtC) return;
    this.rtC?.dispose();
    this.rtC = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.ink.uniforms.uRes.value.set(w, h); this.ink.uniforms.uW.value = Math.max(1.5, h / 420);
  }
  render(scene, camera, time, { focus = 9, blur = 0.85 } = {}) {
    const r = this.r;
    r.setRenderTarget(this.rt); r.render(scene, camera);
    const a = this.ao.uniforms; a.tColor.value = this.rt.texture; a.tDepth.value = this.rt.depthTexture; a.uNear.value = camera.near; a.uFar.value = camera.far; a.uProj.value = camera.projectionMatrix.elements[5];
    r.setRenderTarget(this.rtA); this.qAO.render(r);
    const k = this.ink.uniforms; k.tSrc.value = this.rtA.texture; k.tDepth.value = this.rt.depthTexture; k.uNear.value = camera.near; k.uFar.value = camera.far;
    r.setRenderTarget(this.rtC); this.qInk.render(r);
    const d = this.dof.uniforms; d.tSrc.value = this.rtC.texture; d.uFocus.value = focus; d.uInf.value = blur;
    r.setRenderTarget(this.rtB); this.qDOF.render(r);
    const u = this.final.uniforms;
    u.tBloom.value = this.bloom.render(r, this.rtB.texture, this.w, this.h); u.tColor.value = this.rtB.texture; u.uTime.value = time;
    r.setRenderTarget(null); this.qFinal.render(r);
  }
}
