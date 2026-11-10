// v2 후처리 (2026-11-10): 장면(MSAA·HDR·깊이) → 접촉 음영 → 초점 흐림(깊이 기반) → 빛 번짐 → 톤 보정.
// 멀리 있는 것을 안개로 하얗게 날리지 않고, 실제 카메라처럼 초점 거리에서 멀수록 흐려지게 한다(얇은 렌즈 식).
// 종이 결·붓 필터는 쓰지 않는다(uPaint = 0). 빛 번짐·톤 보정은 v1 모듈을 그대로 쓴다.
import * as THREE from 'three';
import { FullscreenQuad, BAKE_VERT } from '../../src/gfx/bake.js';
import { Bloom } from '../../src/gfx/bloom.js';
import { createFinalMaterial } from '../../src/gfx/final.js';

const LIN = /* glsl */`
uniform float uNear, uFar;
float lin(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }`;

// 접촉 음영: 둘레 12곳의 깊이를 보고, 나보다 조금 앞에 있는 이웃이 많으면 어둡게(틈·처마 밑·바퀴 밑). 무늬는 고정이라 지글거리지 않는다.
// 결과의 알파에 선형 깊이(m)를 담아 다음 단계가 한 번에 읽는다
const AO_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uRes;
uniform float uAO, uProj;
${LIN}
void main() {
  vec3 c = texture2D(tColor, vUv).rgb;
  float z = lin(texture2D(tDepth, vUv).x), ao = 0.0;
  if (uAO > 0.0 && z < uFar * 0.4) {
    float rpx = clamp(uProj * 0.8 / z * uRes.y * 0.5, 2.0, 48.0);   // 0.8m 반경을 화면 픽셀로
    for (int i = 0; i < 12; i++) {
      float fi = float(i) + 0.5, r = sqrt(fi / 12.0) * rpx, a = fi * 2.39996;
      float d = z - lin(texture2D(tDepth, vUv + vec2(cos(a), sin(a)) * r / uRes).x);   // 양수 = 이웃이 더 앞
      ao += smoothstep(0.03, 0.3, d) * (1.0 - smoothstep(0.5, 1.4, d));
    }
    ao = ao / 12.0 * (1.0 - smoothstep(60.0, 160.0, z));
  }
  gl_FragColor = vec4(c * (1.0 - ao * uAO), z);
}`;

// 초점 흐림: 흐림 반지름 = uInf × |1 − 초점거리/거리| (무한대에서 uInf, 초점에서 0). 원판 모양으로 32곳을 모은다
const DOF_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uRes;
uniform float uFocus, uInf, uMaxR;
float cocOf(float z) { float k = 1.0 - uFocus / max(z, 0.05); return clamp(uInf * (k < 0.0 ? -k * 0.45 : k), 0.0, 1.0); }
void main() {
  vec4 c0 = texture2D(tSrc, vUv);
  float R = cocOf(c0.a) * uMaxR * uRes.y / 1080.0;
  if (R < 0.6) { gl_FragColor = vec4(c0.rgb, 1.0); return; }
  vec3 acc = c0.rgb; float ws = 1.0;
  for (int i = 0; i < 32; i++) {
    float fi = float(i) + 0.5, r = sqrt(fi / 32.0), a = fi * 2.39996;
    vec4 s = texture2D(tSrc, vUv + vec2(cos(a), sin(a)) * r * R / uRes);
    // 나보다 앞에 있고 초점이 맞은(선명한) 이웃은 섞지 않는다 → 또렷한 우리 차가 흐린 배경으로 번지지 않는다
    float w = s.a < c0.a - 0.4 ? smoothstep(0.02, 0.3, cocOf(s.a)) + 0.01 : 1.0;
    acc += s.rgb * w; ws += w;
  }
  gl_FragColor = vec4(acc / ws, 1.0);
}`;

const GRADE = {
  day: { uToneMap: 2, uExposure: 1.02, uSat: 1.08, uContrast: 0.16, uVignette: 0.3, uGrain: 0.0, uCA: 0.002, uBloom: 0.14, lift: [0.006, 0.01, 0.022], gain: [1.03, 1.01, 0.97] },
  dusk: { uToneMap: 2, uExposure: 0.98, uSat: 1.1, uContrast: 0.18, uVignette: 0.36, uGrain: 0.0, uCA: 0.002, uBloom: 0.22, lift: [0.012, 0.006, 0.026], gain: [1.06, 0.99, 0.93] },
  night: { uToneMap: 2, uExposure: 0.92, uSat: 1.06, uContrast: 0.14, uVignette: 0.42, uGrain: 0.0, uCA: 0.003, uBloom: 0.34, lift: [0.01, 0.014, 0.04], gain: [0.94, 0.99, 1.1] },
};

export class Post2 {
  constructor(renderer, { msaa = 4 } = {}) {
    this.r = renderer; this.msaa = msaa;
    this.bloom = new Bloom(6);
    this.final = createFinalMaterial(); this.final.uniforms.uPaint.value = 0;
    this.ao = new THREE.ShaderMaterial({ vertexShader: BAKE_VERT, fragmentShader: AO_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tColor: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: 0.3 }, uFar: { value: 2600 }, uAO: { value: 0.85 }, uProj: { value: 2 } } });
    this.dof = new THREE.ShaderMaterial({ vertexShader: BAKE_VERT, fragmentShader: DOF_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uFocus: { value: 9 }, uInf: { value: 0.85 }, uMaxR: { value: 13 } } });
    this.qAO = new FullscreenQuad(this.ao); this.qDOF = new FullscreenQuad(this.dof); this.qFinal = new FullscreenQuad(this.final);
    this.w = this.h = 0;
  }
  grade(part) {
    const g = GRADE[part] ?? GRADE.day, u = this.final.uniforms;
    for (const k of ['uToneMap', 'uExposure', 'uSat', 'uContrast', 'uVignette', 'uGrain', 'uCA', 'uBloom']) u[k].value = g[k];
    u.uLift.value.set(...g.lift); u.uGain.value.set(...g.gain);
  }
  // 섞인 빛(v1 gfx/mood.js)의 색보정 값을 그대로 받는다
  gradeWith(m) {
    const u = this.final.uniforms;
    u.uToneMap.value = 2; u.uExposure.value = m.exposure; u.uSat.value = m.sat; u.uContrast.value = m.contrast; u.uVignette.value = m.vignette; u.uGrain.value = 0; u.uCA.value = 0.002; u.uBloom.value = m.bloom;
    u.uLift.value.copy(m.lift); u.uGain.value.copy(m.gain);
  }
  setSize(w, h) {
    if (this.rt && this.w === w && this.h === h) return;
    for (const t of [this.rt, this.rtA, this.rtB]) t?.dispose();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.msaa, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h) });
    const opt = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rtA = new THREE.WebGLRenderTarget(w, h, opt); this.rtB = new THREE.WebGLRenderTarget(w, h, opt);
    this.bloom.setSize(w, h);
    for (const m of [this.ao, this.dof, this.final]) m.uniforms.uRes.value.set(w, h);
    this.w = w; this.h = h;
  }
  // focus = 초점 거리(m) · blur = 흐림 세기 0~1(0 이면 끔)
  render(scene, camera, time, { focus = 9, blur = 0.85 } = {}) {
    const r = this.r;
    r.setRenderTarget(this.rt); r.render(scene, camera);
    const a = this.ao.uniforms; a.tColor.value = this.rt.texture; a.tDepth.value = this.rt.depthTexture; a.uNear.value = camera.near; a.uFar.value = camera.far; a.uProj.value = camera.projectionMatrix.elements[5];
    r.setRenderTarget(this.rtA); this.qAO.render(r);
    const d = this.dof.uniforms; d.tSrc.value = this.rtA.texture; d.uFocus.value = focus; d.uInf.value = blur;
    r.setRenderTarget(this.rtB); this.qDOF.render(r);
    const u = this.final.uniforms;
    u.tBloom.value = this.bloom.render(r, this.rtB.texture, this.w, this.h); u.tColor.value = this.rtB.texture; u.uTime.value = time;
    r.setRenderTarget(null); this.qFinal.render(r);
  }
}
