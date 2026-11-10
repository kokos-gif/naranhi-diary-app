// 기록 시각에 따라 흐르는 빛 (2026-11-10)
// 출발 시각 + 주행 시간으로 "지금 몇 시"를 구하고, 그 시각의 하늘·해·색보정 값을 섞어 돌려준다.
// 터널을 하나 지날 때마다 빛의 장(章)이 바뀐다. 어두운 터널 한가운데에서 갈아 끼워 이음매가 안 보인다. 비·터널 안도 여기서 섞는다.
// 화면만 바꾼다. 놀이 규칙(lv.daypart · 고리 · 공룡)은 건드리지 않는다. 난수 없음 → 같은 기록 = 같은 빛.
import * as THREE from 'three';

const NUM = ['el', 'night', 'cloud', 'grey', 'sunI', 'hemiI', 'env', 'exposure', 'sat', 'contrast', 'vignette', 'grain', 'ca', 'bloom'];
const COL = ['zen', 'hor', 'hemi'];
const VEC = ['sun', 'lift', 'gain'];
const mk = o => ({ ...o, grey: 0, zen: new THREE.Color(o.zen), hor: new THREE.Color(o.hor), hemi: new THREE.Color(o.hemi), sun: new THREE.Vector3(...o.sun), lift: new THREE.Vector3(...o.lift), gain: new THREE.Vector3(...o.gain) });

// 열쇠 장면 6개. day·dusk·night 값은 예전 sky.js PART · post.js GRADE 와 같다(낮 기록의 화면이 달라지지 않게).
const RAW = {
  dawn: { zen: '#5d8fd8', hor: '#ffd9c2', hemi: '#ffe9dc', sun: [1.0, 0.8, 0.62], el: 0.15, night: 0, cloud: 0.45, sunI: 2.0, hemiI: 0.95, env: 0.35, exposure: 1.02, sat: 1.13, contrast: 0.15, vignette: 0.36, grain: 0.012, ca: 0.003, bloom: 0.2, lift: [0.012, 0.008, 0.024], gain: [1.05, 1.0, 0.95] },
  day: { zen: '#3f8fe0', hor: '#cfeaff', hemi: '#e4f3ff', sun: [1.0, 0.93, 0.78], el: 0.7, night: 0, cloud: 0.55, sunI: 2.5, hemiI: 1.0, env: 0.45, exposure: 1.05, sat: 1.12, contrast: 0.14, vignette: 0.32, grain: 0.01, ca: 0.003, bloom: 0.16, lift: [0.006, 0.01, 0.022], gain: [1.03, 1.01, 0.97] },
  gold: { zen: '#4c86d6', hor: '#ffe3b0', hemi: '#fff0d6', sun: [1.0, 0.78, 0.5], el: 0.3, night: 0, cloud: 0.5, sunI: 2.3, hemiI: 0.98, env: 0.4, exposure: 1.03, sat: 1.16, contrast: 0.15, vignette: 0.34, grain: 0.011, ca: 0.003, bloom: 0.2, lift: [0.01, 0.008, 0.022], gain: [1.06, 1.0, 0.93] },
  dusk: { zen: '#5a6fc4', hor: '#ffc79a', hemi: '#ffe2c4', sun: [1.0, 0.62, 0.35], el: 0.12, night: 0, cloud: 0.5, sunI: 2.0, hemiI: 1.0, env: 0.35, exposure: 1.0, sat: 1.14, contrast: 0.16, vignette: 0.38, grain: 0.012, ca: 0.003, bloom: 0.2, lift: [0.012, 0.006, 0.026], gain: [1.06, 0.99, 0.93] },
  // 해 진 뒤 남은 빛: 지평선은 자홍, 머리 위는 보라. 밤으로 넘어가는 다리
  glow: { zen: '#3b2f7a', hor: '#ff7f8e', hemi: '#d9b8ff', sun: [1.0, 0.45, 0.5], el: 0.04, night: 0.45, cloud: 0.5, sunI: 1.2, hemiI: 0.8, env: 0.25, exposure: 0.98, sat: 1.16, contrast: 0.14, vignette: 0.4, grain: 0.014, ca: 0.0035, bloom: 0.26, lift: [0.016, 0.008, 0.036], gain: [1.05, 0.97, 1.04] },
  night: { zen: '#0e1838', hor: '#3a4a82', hemi: '#9fb4ff', sun: [0.55, 0.65, 1.0], el: 0.55, night: 1, cloud: 0.4, sunI: 0.75, hemiI: 0.5, env: 0.15, exposure: 0.8, sat: 1.02, contrast: 0.14, vignette: 0.42, grain: 0.016, ca: 0.004, bloom: 0.3, lift: [0.008, 0.014, 0.05], gain: [0.86, 0.97, 1.14] },   // 11/10: 하늘이 어두워진 만큼 땅도 푸르게 가라앉힌다(그림책 밤 — 길과 차는 또렷하게)
};
const S = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, mk(v)]));
export const newMood = () => mk(RAW.day);

// 하루의 흐름(시각 → 열쇠 장면). 10월 하순 수도권: 해 뜸 6:50 · 해 짐 17:40
const LINE = [[0, 'night'], [6.3, 'night'], [7.2, 'dawn'], [8.6, 'day'], [15.4, 'day'], [16.7, 'gold'], [17.5, 'dusk'], [18.15, 'glow'], [19.3, 'night'], [24, 'night']];
const sm = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const dayEl = h => 0.25 + 0.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, (h - 6.8) / 10.9)));   // 낮 동안 해 높이
const hourAt = (log, t, T) => {
  const [h, m] = String(log.start ?? '12:00').split(':').map(Number);
  return (((h || 0) + (m || 0) / 60 + ((log.durationMin ?? 60) / 60) * Math.min(1, Math.max(0, t / T))) % 24 + 24) % 24;
};

// 터널을 지나면 바뀌는 빛의 장. 낮 기록용 · 밤 기록용(둘은 밤 정도에 따라 섞인다)
const ch = o => ({ ...o, zen: new THREE.Color(o.zen), hor: new THREE.Color(o.hor), hemi: new THREE.Color(o.hemi), gain: o.gain ? new THREE.Vector3(...o.gain) : null });
const CHAP_DAY = [null,
  ch({ zen: '#3a7fe0', hor: '#ffe9c8', hemi: '#fff2dc', gain: [1.05, 1.0, 0.94], cloud: 0.18, k: 0.55 }),   // 오후 햇살 · 뭉게구름
  ch({ zen: '#2a78e8', hor: '#d6f4ff', hemi: '#e8fbff', gain: [1.0, 1.02, 1.02], cloud: -0.2, k: 0.6 })];    // 맑게 갠 파란 하늘
const CHAP_NIGHT = [null,
  ch({ zen: '#0a1232', hor: '#2a3c80', hemi: '#9fb4ff', cloud: -0.1, k: 0.6 }),                               // 별이 또렷한 깊은 밤
  ch({ zen: '#0b2b3c', hor: '#2c7480', hemi: '#a6ecec', gain: [0.96, 1.03, 1.05], cloud: -0.1, k: 0.7 })];   // 청록 밤
const RAIN_ZEN_D = new THREE.Color('#8a97a8'), RAIN_HOR_D = new THREE.Color('#c3ccd6'), RAIN_ZEN_N = new THREE.Color('#1c2438'), RAIN_HOR_N = new THREE.Color('#3b4560');
const SODIUM = new THREE.Vector3(1.12, 0.98, 0.8), SODIUM_C = new THREE.Color('#ffd9a0'), TMP = new THREE.Color();

// a → b 로 k 만큼. out 이 a 와 같아도 된다(제자리 섞기)
export function mixMood(a, b, k, out = a) {
  for (const n of NUM) out[n] = a[n] + (b[n] - a[n]) * k;
  for (const c of COL) out[c].lerpColors(a[c], b[c], k);
  for (const v of VEC) out[v].lerpVectors(a[v], b[v], k);
  return out;
}
function tint(out, c, w) {
  const k = c.k * w;
  if (k <= 0) return;
  out.zen.lerp(c.zen, k); out.hor.lerp(c.hor, k); out.hemi.lerp(c.hemi, k);
  if (c.gain) out.gain.lerp(c.gain, k);
  out.cloud += (c.cloud ?? 0) * w;
}

// 지금 이 순간의 목표 빛. t = 판 시각(초), s = 코스 위 거리(m), rain = 비 구간 여부
export function moodTarget(lv, t, s, rain, out) {
  const h = hourAt(lv.log, t, lv.T_DRIVE);
  let i = 0;
  while (i < LINE.length - 2 && h >= LINE[i + 1][0]) i++;
  const [h0, a] = LINE[i], [h1, b] = LINE[i + 1], k = sm((h - h0) / Math.max(1e-6, h1 - h0));
  mixMood(S[a], S[b], k, out);
  const el = n => (n === 'day' ? dayEl(h) : S[n].el);
  out.el = el(a) + (el(b) - el(a)) * k;

  let chap = 0, inTunnel = false;
  for (const tn of lv.tunnels) {
    if (s > (tn.s1 + tn.s2) / 2) chap++;
    if (s > tn.s1 - 50 && s < tn.s2 + 5) inTunnel = true;
  }
  if (chap) { const c = ((chap - 1) % 2) + 1, n = out.night; tint(out, CHAP_DAY[c], 1 - n); tint(out, CHAP_NIGHT[c], n); }

  if (rain) {
    const n = out.night;
    out.zen.lerp(TMP.lerpColors(RAIN_ZEN_D, RAIN_ZEN_N, n), 0.7);
    out.hor.lerp(TMP.lerpColors(RAIN_HOR_D, RAIN_HOR_N, n), 0.6);
    out.cloud = 0.95; out.grey = 1; out.sunI *= 0.6; out.sat -= 0.05; out.bloom += 0.03;
  }
  if (inTunnel) {   // 터널 안: 어둡고 주황빛(나트륨등). 나오면 다시 밝아진다
    out.exposure *= 0.74; out.gain.lerp(SODIUM, 0.6); out.hemi.lerp(SODIUM_C, 0.5); out.sunI *= 0.5; out.bloom += 0.1; out.vignette += 0.16;
  }
  out.cloud = Math.min(1, Math.max(0, out.cloud));
  out.hour = h;
  return out;
}
