// 하늘 돔(rnd2nd sky.js 방식을 낮 하늘로): 그라데이션 · 해 광륜(HDR이라 블룸이 잡힌다) · fbm 뭉게구름이 흘러간다 · 밤엔 별.
// 카메라를 따라다니고 깊이를 쓰지 않는다. 안개 색은 지평선 색과 맞춘다.
import * as THREE from 'three';
import { GLSL_HASH, GLSL_NOISE } from './glsl.js';

const VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_Position.z = gl_Position.w * 0.99999;
}`;

const FRAG = /* glsl */`
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uSunDir, uSunColor;
uniform float uTime, uNight, uCloud, uGrey;
${GLSL_HASH}
${GLSL_NOISE}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y, hc = clamp(h, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(hc, 0.5));
  col = mix(col, uHorizon * 0.92, smoothstep(0.0, -0.08, h));
  // 해: 원반 + 넓은 광륜(밤엔 달처럼 작고 푸르게)
  float cs = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(cs, 900.0) * 18.0 + pow(cs, 60.0) * 0.55 + pow(cs, 6.0) * 0.18) * (1.0 - uGrey * 0.7);
  // 뭉게구름: 하늘 높이로 펼친 평면 위 fbm, 천천히 흐른다
  vec2 p = d.xz / max(h + 0.12, 0.05) * 1.6 + vec2(uTime * 0.012, uTime * 0.004);
  float n = fbm2(p, 6) * 0.75 + fbm2(p * 2.3 + 7.0, 4) * 0.35;
  float c = smoothstep(0.62 - uCloud * 0.35, 0.95 - uCloud * 0.3, n) * smoothstep(0.0, 0.12, h);
  float lit = clamp(0.55 + 0.6 * (fbm2(p * 1.4 + 3.0, 3) - 0.35) + cs * 0.35, 0.0, 1.0);
  vec3 cloud = mix(mix(vec3(0.62, 0.68, 0.8), vec3(0.75, 0.78, 0.86), uGrey), mix(vec3(1.25, 1.22, 1.18), vec3(0.92, 0.94, 0.98), uGrey), lit);
  cloud = mix(cloud, cloud * vec3(0.32, 0.36, 0.55), uNight);
  col = mix(col, cloud, c * 0.92);
  // 붓으로 그은 띠구름(11/10): 해가 낮을 때 지평선 위에 해 빛깔로 가로 결이 생긴다(노을 · 해 진 뒤)
  float low = 1.0 - smoothstep(0.08, 0.5, uSunDir.y);
  float st = fbm3(vec3(d.x * 2.6 + uTime * 0.003, h * 17.0, d.z * 2.6), 4);
  float band = smoothstep(0.5, 0.74, st) * smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(0.22, 0.55, h));
  col = mix(col, uSunColor * 1.15 + vec3(0.1, 0.02, 0.1), band * low * 0.6 * (1.0 - uGrey));
  // 별(밤)
  if (uNight > 0.0) {
    vec3 sp = d * 220.0, cell = floor(sp), rnd = hash33(cell);
    if (rnd.x > 0.982 && h > 0.05) {
      float dd = length(sp - (cell + 0.25 + 0.5 * hash33(cell + 7.1)));
      col += vec3(1.0, 0.96, 0.88) * smoothstep(0.35, 0.0, dd) * (0.6 + 0.4 * sin(uTime * (1.5 + 3.0 * rnd.y) + rnd.z * 40.0)) * 1.6 * uNight * (1.0 - c);
    }
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const PART = {
  day: { zenith: '#3f8fe0', horizon: '#cfeaff', sun: [1.0, 0.93, 0.78], el: 0.7, night: 0, cloud: 0.55 },
  dusk: { zenith: '#5a6fc4', horizon: '#ffc79a', sun: [1.0, 0.62, 0.35], el: 0.12, night: 0, cloud: 0.5 },
  night: { zenith: '#0e1838', horizon: '#3a4a82', sun: [0.55, 0.65, 1.0], el: 0.55, night: 1, cloud: 0.4 },
};

export function makeSky() {
  const u = {
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Vector3() },
    uTime: { value: 0 }, uNight: { value: 0 }, uCloud: { value: 0.5 }, uGrey: { value: 0 },
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 24), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }));
  // 언제나 맨 먼저, 깊이 검사 없이 그린다(MSAA 후처리 타깃에서 깊이 검사를 켜면 땅을 덮었다)
  mesh.frustumCulled = false; mesh.renderOrder = -1e6;
  return {
    mesh, u,
    // 시간대·비. 반환값 = 안개에 쓸 지평선 색
    set(part, rain, az = -0.6) {
      const p = PART[part] ?? PART.day;
      u.uZenith.value.set(p.zenith); u.uHorizon.value.set(p.horizon);
      if (rain) { u.uZenith.value.lerp(new THREE.Color('#8a97a8'), 0.7); u.uHorizon.value.lerp(new THREE.Color('#c3ccd6'), 0.6); }
      u.uSunDir.value.set(Math.cos(az) * Math.cos(p.el), Math.sin(p.el), Math.sin(az) * Math.cos(p.el)).normalize();
      u.uSunColor.value.set(...p.sun);
      u.uNight.value = p.night; u.uCloud.value = rain ? 0.95 : p.cloud; u.uGrey.value = rain ? 1 : 0;
      return u.uHorizon.value;
    },
    // 섞인 빛(gfx/mood.js)을 그대로 받는다. 반환값 = 안개에 쓸 지평선 색
    apply(m, az = -0.6) {
      u.uZenith.value.copy(m.zen); u.uHorizon.value.copy(m.hor);
      u.uSunDir.value.set(Math.cos(az) * Math.cos(m.el), Math.sin(m.el), Math.sin(az) * Math.cos(m.el)).normalize();
      u.uSunColor.value.copy(m.sun);
      u.uNight.value = m.night; u.uCloud.value = m.cloud; u.uGrey.value = m.grey;
      return u.uHorizon.value;
    },
    update(cam, t) { mesh.position.copy(cam.position); u.uTime.value = t; },
  };
}
