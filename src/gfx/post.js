// 후처리(rnd2nd 파이프라인을 낮 장면용으로 줄인 것): MSAA HalfFloat HDR 타깃 → 블룸 밉체인 → 파이널(톤매핑·색보정·비네트).
// 볼류메트릭 안개·반사 패스는 차량 AP 부담 때문에 뺐다(docs/퀄리티-기준-rnd2nd-연구-2026-10-31.md).
import * as THREE from 'three';
import { FullscreenQuad } from './bake.js';
import { Bloom } from './bloom.js';
import { createFinalMaterial } from './final.js';

// 낮 그림책 톤: Neutral 톤매핑(색이 덜 바램) · 채도 조금 올림 · 그림자 살짝 푸르게 · 비네트 약하게 · 그레인·색수차 거의 없음
const GRADE = {
  day: { uToneMap: 2, uExposure: 1.05, uSat: 1.12, uContrast: 0.14, uVignette: 0.32, uGrain: 0.01, uCA: 0.003, uBloom: 0.16, lift: [0.006, 0.01, 0.022], gain: [1.03, 1.01, 0.97] },
  dusk: { uToneMap: 2, uExposure: 1.0, uSat: 1.14, uContrast: 0.16, uVignette: 0.38, uGrain: 0.012, uCA: 0.003, uBloom: 0.2, lift: [0.012, 0.006, 0.026], gain: [1.06, 0.99, 0.93] },
  night: { uToneMap: 2, uExposure: 0.95, uSat: 1.08, uContrast: 0.12, uVignette: 0.42, uGrain: 0.016, uCA: 0.004, uBloom: 0.26, lift: [0.01, 0.014, 0.04], gain: [0.98, 1.0, 1.06] },
};

export class Post {
  constructor(renderer, { msaa = 4, bloomLevels = 6 } = {}) {
    this.r = renderer;
    this.msaa = msaa;
    this.bloom = new Bloom(bloomLevels);
    this.final = createFinalMaterial();
    this.quad = new FullscreenQuad(this.final);
    this.rt = null;
    this.w = this.h = 0;
  }

  grade(part) {
    const g = GRADE[part] ?? GRADE.day, u = this.final.uniforms;
    for (const k of ['uToneMap', 'uExposure', 'uSat', 'uContrast', 'uVignette', 'uGrain', 'uCA', 'uBloom']) u[k].value = g[k];
    u.uLift.value.set(...g.lift); u.uGain.value.set(...g.gain);
  }

  // w·h = 그리기 버퍼 픽셀
  setSize(w, h) {
    if (this.rt && this.w === w && this.h === h) return;
    this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.msaa, depthBuffer: true });
    this.bloom.setSize(w, h);
    this.final.uniforms.uRes.value.set(w, h);
    this.w = w; this.h = h;
  }

  render(scene, camera, time) {
    const r = this.r;
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    const u = this.final.uniforms;
    u.tBloom.value = this.bloom.render(r, this.rt.texture, this.w, this.h);
    u.tColor.value = this.rt.texture;
    u.uTime.value = time;
    r.setRenderTarget(null);
    this.quad.render(r);
  }
}
