// 공기 속에 떠다니는 것들 (2026-11-10): 낮에는 햇빛에 반짝이는 꽃가루, 밤에는 깜빡이는 반딧불.
// 점 420개가 카메라 둘레 상자 안을 떠다니고, 상자를 벗어나면 반대편에서 다시 나온다(비처럼 카메라를 따라간다).
// 자리는 기록 id 로 만든 시드 난수에서 온다 → 같은 기록 = 같은 자리. 연출일 뿐 놀이 규칙과 무관하다.
import * as THREE from 'three';

const VERT = /* glsl */`
attribute vec3 aSeed;
uniform vec3 uCam;
uniform float uTime, uNight, uScale, uAmt;
varying float vA;
void main() {
  vec3 box = vec3(150.0, 1.0, 150.0);
  vec3 p = position + vec3(sin(uTime * 0.3 + aSeed.x * 6.28) * 2.0, 0.0, cos(uTime * 0.27 + aSeed.z * 6.28) * 2.0);
  p.xz = mod(p.xz - uCam.xz + box.xz * 0.5, box.xz) - box.xz * 0.5 + uCam.xz;
  // 반딧불은 낮게(0.8~7m), 꽃가루는 높이까지(0.8~19m)
  p.y = 0.8 + fract(aSeed.y + sin(uTime * 0.21 + aSeed.x * 6.28) * 0.04) * mix(18.0, 6.0, uNight);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z;
  gl_PointSize = uScale * mix(0.8, 1.5, uNight) * (0.6 + aSeed.z) / max(d, 1.0);
  float blink = mix(0.6 + 0.4 * sin(uTime * 0.9 + aSeed.z * 40.0), smoothstep(0.2, 0.9, sin(uTime * (1.2 + aSeed.x * 2.0) + aSeed.z * 40.0) * 0.5 + 0.5), uNight);
  vA = blink * uAmt * smoothstep(75.0, 55.0, length(p.xz - uCam.xz)) * smoothstep(5.0, 14.0, d);
}`;
const FRAG = /* glsl */`
uniform float uNight;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.0, length(c));
  a *= a;
  vec3 col = mix(vec3(1.0, 0.96, 0.82) * 0.55, vec3(0.85, 1.5, 0.45) * 2.4, uNight);
  gl_FragColor = vec4(col * a * vA, 1.0);
}`;

export function makeMotes(rng, count = 420) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos.set([(rng() - 0.5) * 150, 0, (rng() - 0.5) * 150], i * 3);
    seed.set([rng(), rng(), rng()], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
  const u = { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uNight: { value: 0 }, uScale: { value: 200 }, uAmt: { value: 1 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  points.frustumCulled = false;
  return {
    points,
    // bufH = 그리기 버퍼 높이(점 크기를 화면 크기에 맞춘다). rain 이면 서서히 사라진다
    update(cam, time, night, rain, bufH, dt) {
      u.uCam.value.copy(cam.position); u.uTime.value = time; u.uNight.value = night;
      u.uScale.value = 0.2 * bufH;
      u.uAmt.value += ((rain ? 0 : 1) - u.uAmt.value) * Math.min(1, dt * 1.5);
    },
  };
}
