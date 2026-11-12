// UFO 놀이 상대 (2026-11-11 r2): 생김새와 상대하는 법이 서로 다른 UFO 6종 + 친구 고래선.
// r2(코덱스 리뷰 · 개선안 반영): 원반 하나에 색만 바꾸던 모양을 역할마다 큰 형태부터 다르게 했다.
//   정찰선 = 작은 삼각 쐐기(얇은 날개) · 돌진선 = 긴 기수 + 큰 뒤 추진부 · 끈적이선 = 둥근 저장통 + 집게(세로로 길다) ·
//   방패선 = 큰 앞판 + 작은 몸통(앞판이 좌우로 흔들려 틈이 생긴다) · 집게선 = 벌어진 두 팔 + 가운데 연결부 · 큰 우주선 = 큰 몸통 + 부속 셋 · 고래선 = 친구.
// 별빛 방울은 비행기 앞으로 나간다(game.js). 그래서 상대는 비행기 앞쪽, 공격할 수 있는 곳으로 들어온다.
// 공격은 "준비(예고) → 확정된 공격 → 빈틈". 공격 경로는 예고가 끝나기 전에 고정되고, 날아가는 동안 따라오지 않는다.
// 카드 등급: C = 돌려보내기 · B = 그 UFO 에 맞는 대응 성공 · A = 그 대응을 끝까지 해냄(KIND[].B · .A 가 조건 설명).
// 아이에게 맞는 표현: UFO 는 다치지 않는다. 다 맞으면 어지러워져(별이 빙글) 하늘 위 집으로 날아간다. "폭격" 같은 말은 쓰지 않는다.
// 좌표는 우리 차 기준: x = 옆(+ 오른쪽), z = 앞(+), y = 높이. 모든 자리 · 순서는 기록과 플레이에서 나온다(난수 없음).
// 저장 id 는 예전 그대로다(bomber = 끈적이선 · tractor = 집게선 · mother = 큰 우주선) — 예전 도감(escort-ufo-grades)을 그대로 읽는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// hp = 작은 방울 몇 발 · pts = 점수 · col = 카드 색 · B / A = 등급 조건(아이에게 보여 주는 말)
export const KIND = {
  scout: { hp: 3, pts: 100, name: '정찰선', short: '정찰', col: '#36c9c2', B: '건너가는 중에 돌려보냈어요', A: '한 무리를 다 건너기 전에!' },
  dasher: { hp: 8, pts: 300, name: '돌진선', short: '돌진', col: '#ff5d73', B: '돌진을 피하고 맞혔어요', A: '한 번도 안 부딪혔어요!' },
  bomber: { hp: 10, pts: 160, name: '끈적이선', short: '끈적이', col: '#ff9f43', B: '끈적이 방울을 막았어요', A: '방울을 하나도 안 놓쳤어요!' },
  shield: { hp: 6, pts: 240, name: '방패선', short: '방패', col: '#4a7bff', B: '판 틈으로 맞혔어요', A: '찌릿 광선을 막았어요!' },
  tractor: { hp: 8, pts: 220, name: '집게선', short: '집게', col: '#8b6cff', B: '집게 광선을 끊었어요', A: '짐을 한 번도 안 뺏겼어요!' },
  mother: { hp: 40, pts: 1500, name: '큰 우주선', short: '큰배', col: '#a9a3d9', B: '광선을 막았어요', A: '광선을 두 번 막았어요!' },
  whale: { hp: 0, pts: 600, name: '구름 고래선', short: '고래선', col: '#6fc0ff', B: '함께 날았어요', A: '함께 날았어요' },
};
const TEACH = {
  scout: '정찰선이 앞을 가로질러요! 좌우로 날아 줄을 맞춰요',
  dasher: '돌진선! 빨간 줄이 오면 옆으로 비켜요. 멈춘 틈에 맞혀요',
  bomber: '끈적이선이 방울을 던져요! 방울을 쏴서 막거나 비행기로 가로막아요',
  shield: '방패선은 앞판이 단단해요! 판이 비켜날 때 쏘거나, 꾹 눌렀다 떼서 큰 방울로 깨요',
  tractor: '집게선이 지붕 짐을 노려요! 차 뒤로 가서 위로 쏴요',
};

// 별 모양(별빛 방울 속 별 · 어지러운 별)
export function starGeo(r1 = 0.42, r2 = 0.19, depth = 0.14) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? r2 : r1; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 }); g.center(); return g;
}

// ── 모양 ──
const STD = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.22, ...o });
const GLOW = (color, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3 });
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 2, Math.max(0.005, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)));
function put(parent, geo, m, p = [0, 0, 0], r = [0, 0, 0], s = null) {
  const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); if (s) o.scale.set(...s); o.castShadow = true; parent.add(o); return o;
}
// 옆에서 본 윤곽(반지름, 앞뒤)을 돌려 만든 몸통. 앞 = +z
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateX(Math.PI / 2);
// 위에서 본 평면 모양(x, 앞)을 두께만큼 세운 판. 가운데가 y 0
function flat(pts, depth, bevel = 0.04) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 }).rotateX(Math.PI / 2).translate(0, depth / 2, 0);
}
const saucerGeo = (r, h) => new THREE.LatheGeometry([[0.001, -0.36], [0.5, -0.42], [0.86, -0.2], [1, 0], [0.9, 0.12], [0.55, 0.3], [0.001, 0.36]].map(([x, y]) => new THREE.Vector2(x * r, y * h)), 40);
const domeGeo = r => new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
const glassM = () => new THREE.MeshStandardMaterial({ color: '#c9f4ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.4, depthWrite: false });
// 작은 외계인(초록 얼굴 · 큰 눈 · 더듬이). 앞 = +z. 정찰선 · 큰 우주선 조종석에만 쓴다
function alien(parent, s, y, tip = '#ff6b9a') {
  const g = new THREE.Group(); g.scale.setScalar(s); g.position.y = y; parent.add(g);
  const skin = STD('#8df06a', { roughness: 0.55, metalness: 0 }), eye = STD('#16202c', { roughness: 0.15 }), shine = GLOW('#ffffff', 1);
  put(g, new THREE.SphereGeometry(0.3, 16, 12), skin, [0, 0.05, 0], [0, 0, 0], [1, 1.08, 1]);
  for (const sx of [-1, 1]) { put(g, new THREE.SphereGeometry(0.1, 10, 8), eye, [sx * 0.12, 0.1, 0.24], [0, 0, 0], [1, 1.35, 0.6]); put(g, new THREE.SphereGeometry(0.03, 6, 5), shine, [sx * 0.12 + 0.03, 0.15, 0.3]); }
  for (const sx of [-1, 1]) { put(g, new THREE.CylinderGeometry(0.018, 0.018, 0.24, 5), skin, [sx * 0.1, 0.42, 0], [0, 0, -sx * 0.3]); put(g, new THREE.SphereGeometry(0.055, 8, 6), GLOW(tip, 1.4), [sx * 0.17, 0.55, 0]); }
  return g;
}
// 깜빡이는 불빛(두 색이 번갈아)
function blinkers(parent, pts, ca, cb, size = 0.09) {
  const a = GLOW(ca, 2.2), b = GLOW(cb, 2.2), g = new THREE.Group(); parent.add(g);
  pts.forEach((p, i) => put(g, new THREE.SphereGeometry(size, 8, 6), i % 2 ? b : a, p));
  return { g, a, b };
}
const ring = (r, y, n) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [Math.cos(t) * r, y, Math.sin(t) * r]; });

// kind 별 모형. 돌려주는 m: root · rad(맞는 범위 m) · height · flash(k) · update(dt) · dizzy(on) · setBeam(k, len, tilt) · claw(k) · breakShield() · dispose()
export function makeUfo(kind, scale = 1) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g); g.scale.setScalar(scale);
  const spin = [], bodies = [];
  let rad = 1, height = 1, beam = null, plate = null, lights = null, jets = null, goo = null, claws = null, clawK = 0, clawT = 0;
  const body = c => { const m = STD(c); bodies.push(m); return m; };
  if (kind === 'scout') {   // 정찰선: 작은 삼각 쐐기 · 얇은 날개 · 작은 물방울 조종석 · 뒤 꼬리 날개 둘
    const B = body('#36c9c2'), under = STD('#1f4f63'), edge = STD('#eafcff', { roughness: 0.3 });
    put(g, flat([[0, 1.25], [1.2, -0.72], [0.42, -0.5], [0, -0.78], [-0.42, -0.5], [-1.2, -0.72]], 0.08, 0.035), B);
    put(g, flat([[0, 1.18], [1.08, -0.66], [-1.08, -0.66]], 0.04, 0.02), under, [0, -0.07, 0]);
    put(g, new THREE.ConeGeometry(0.36, 2.1, 4).rotateX(Math.PI / 2), B, [0, 0.1, 0.05], [0, 0, Math.PI / 4], [1, 0.55, 1]);
    for (const sx of [-1, 1]) put(g, flat([[0, 0.95], [0.34, -0.55], [-0.02, -0.4]], 0.03, 0.015), edge, [sx * 0.06, 0.07, 0], [0, sx * 0.02, 0], [sx, 1, 1]);
    alien(g, 0.42, 0.16); put(g, domeGeo(0.3), glassM(), [0, 0.18, 0.15], [0, 0, 0], [1, 0.9, 1.25]);
    for (const sx of [-1, 1]) put(g, rbox(0.05, 0.4, 0.42, 0.02), under, [sx * 0.36, 0.22, -0.58], [0.25, 0, -sx * 0.4]);
    for (const sx of [-1, 1]) put(g, new THREE.SphereGeometry(0.09, 8, 6), GLOW('#7cf0ff', 1.8), [sx * 0.2, 0.06, -0.74]);
    lights = blinkers(g, [[-1.12, 0.03, -0.66], [1.12, 0.03, -0.66]], '#ff6b9a', '#ffe14d');
    rad = 1.25; height = 0.8;
  } else if (kind === 'dasher') {   // 돌진선: 긴 기수 · 몸통 · 큰 뒤 추진 고리 · 젖힌 날개 · 앞 가리개 눈(앞뒤가 바로 보인다)
    const B = body('#ff5d73'), metal = STD('#d3d9e4', { metalness: 0.65, roughness: 0.25 }), yel = STD('#ffd23f');
    put(g, lathe([[0.001, 2.4], [0.16, 2.08], [0.4, 1.42], [0.58, 0.55], [0.62, -0.4], [0.56, -1.2], [0.7, -1.52], [0.001, -1.58]]), B, [0, 0, 0], [0, 0, 0], [1, 0.72, 1]);
    put(g, rbox(0.12, 0.06, 3.0, 0.03), STD('#ffffff'), [0, 0.44, 0.2]);
    put(g, new THREE.TorusGeometry(0.74, 0.17, 10, 30), metal, [0, 0, -1.62]);
    jets = GLOW('#6be6ff', 1.2); put(g, new THREE.CircleGeometry(0.6, 24), jets, [0, 0, -1.68], [0, Math.PI, 0]);
    for (const sx of [-1, 1]) put(g, flat([[sx * 0.45, 0.25], [sx * 1.45, -0.95], [sx * 0.5, -0.8]], 0.06, 0.03), yel, [0, -0.02, 0]);
    put(g, flat([[0, 0.3], [0.05, -0.75], [-0.05, -0.75]], 0.05, 0.03).rotateZ(Math.PI / 2), yel, [0, 0.55, -1.0], [0, 0, 0], [1, 1.4, 1]);
    put(g, rbox(0.74, 0.16, 0.56, 0.07), STD('#141a26', { roughness: 0.08, metalness: 0.5 }), [0, 0.36, 0.9], [-0.28, 0, 0]);
    lights = blinkers(g, [[-0.17, 0.41, 1.07], [0.17, 0.41, 1.07]], '#fff2a8', '#ffb3b3', 0.06);
    rad = 1.35; height = 1.0;
  } else if (kind === 'bomber') {   // 끈적이선: 세로로 긴 투명 저장통(속에 빛나는 끈적이) · 띠 둘 · 위 프로펠러 · 아래 집게 둘 · 통에 붙은 두 눈
    const F = body('#ff9f43');
    put(g, new THREE.CapsuleGeometry(0.72, 0.8, 8, 20), STD('#ffe9c9', { transparent: true, opacity: 0.42, roughness: 0.08, depthWrite: false }));
    goo = GLOW('#5cff7a', 0.8); put(g, new THREE.SphereGeometry(0.56, 18, 14), goo, [0, -0.12, 0], [0, 0, 0], [1, 1.25, 1]);
    for (const y of [0.42, -0.5]) put(g, new THREE.TorusGeometry(0.75, 0.09, 8, 28), F, [0, y, 0], [Math.PI / 2, 0, 0]);
    put(g, new THREE.CylinderGeometry(0.42, 0.7, 0.32, 20), F, [0, 0.98, 0]);
    put(g, new THREE.CylinderGeometry(0.5, 0.4, 0.26, 18), F, [0, -1.12, 0]);
    for (const sx of [-1, 1]) { put(g, new THREE.SphereGeometry(0.13, 12, 10), STD('#ffffff', { roughness: 0.2 }), [sx * 0.24, 0.62, 0.62]); put(g, new THREE.SphereGeometry(0.06, 8, 6), STD('#16202c', { roughness: 0.1 }), [sx * 0.24, 0.63, 0.74]); }
    const rotor = new THREE.Group(); rotor.position.y = 1.32; g.add(rotor);
    put(rotor, new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), STD('#4a3c2c'), [0, -0.1, 0]);
    for (let i = 0; i < 3; i++) put(rotor, rbox(0.16, 0.04, 0.95, 0.02).translate(0, 0, 0.48), STD('#ffd23f'), [0, 0, 0], [0, (i * Math.PI * 2) / 3, 0]);
    spin.push([rotor, 'y', 9]);
    claws = [];
    for (const sx of [-1, 1]) {
      const c = new THREE.Group(); c.position.set(sx * 0.3, -1.18, 0); g.add(c); claws.push([c, sx]);
      put(c, rbox(0.14, 0.7, 0.16, 0.05), STD('#6b4a2c'), [0, -0.32, 0]);
      put(c, new THREE.ConeGeometry(0.11, 0.38, 8), STD('#ffd23f'), [-sx * 0.1, -0.74, 0], [0, 0, -sx * 2.3]);
    }
    lights = blinkers(g, ring(0.76, 0.42, 8), '#ffe14d', '#ff6b9a', 0.07);
    rad = 1.05; height = 2.6;
  } else if (kind === 'shield') {   // 방패선: 큰 굽은 앞판(가운데 육각 빛) · 뒤에 작은 둥근 몸통과 외눈 · 양옆 작은 분사
    const B = body('#4a7bff');
    plate = new THREE.Group(); g.add(plate);
    put(plate, new THREE.CylinderGeometry(1.9, 1.9, 2.3, 26, 1, true, -1.0, 2.0).translate(0, 0, -1.25), STD('#86b6ff', { metalness: 0.55, roughness: 0.22, side: THREE.DoubleSide }));
    put(plate, new THREE.CylinderGeometry(1.92, 1.92, 0.12, 26, 1, true, -1.0, 2.0).translate(0, 1.12, -1.25), GLOW('#9ff3ff', 1.2));
    put(plate, new THREE.CylinderGeometry(1.92, 1.92, 0.12, 26, 1, true, -1.0, 2.0).translate(0, -1.12, -1.25), GLOW('#9ff3ff', 1.2));
    put(plate, new THREE.CircleGeometry(0.42, 6), GLOW('#bff8ff', 1.6), [0, 0, 0.67]);
    put(g, new THREE.SphereGeometry(0.62, 22, 16), B, [0, 0, -0.62]);
    put(g, new THREE.TorusGeometry(0.64, 0.08, 8, 26), STD('#ffd23f'), [0, 0, -0.62], [Math.PI / 2, 0, 0]);
    put(g, new THREE.SphereGeometry(0.2, 14, 10), STD('#ffffff', { roughness: 0.2 }), [0, 0.12, -0.08]); put(g, new THREE.SphereGeometry(0.1, 10, 8), STD('#16202c', { roughness: 0.1 }), [0, 0.12, 0.08]);
    for (const sx of [-1, 1]) put(g, new THREE.SphereGeometry(0.16, 10, 8), GLOW('#7cf0ff', 1.5), [sx * 0.62, -0.28, -0.95]);
    lights = blinkers(g, [[-0.5, 0.45, -0.9], [0.5, 0.45, -0.9]], '#7cf0ff', '#ffffff', 0.07);
    rad = 1.55; height = 1.6;
  } else if (kind === 'tractor') {   // 집게선: 뒤 가운데 동그란 몸통 · 앞으로 벌어진 두 팔(가운데가 비었다) · 몸통 아래 빛나는 연결부(약점) · 아래로 내리는 광선
    const B = body('#8b6cff'), arm = STD('#b9a6ff');
    put(g, new THREE.SphereGeometry(0.66, 22, 16), B, [0, 0, -0.75], [0, 0, 0], [1, 0.72, 1]);
    put(g, new THREE.TorusGeometry(0.68, 0.08, 8, 26), STD('#ffe14d'), [0, 0, -0.75], [Math.PI / 2, 0, 0]);
    put(g, rbox(0.62, 0.14, 0.32, 0.06), STD('#141a26', { roughness: 0.08, metalness: 0.5 }), [0, 0.2, -0.22]);
    for (const sx of [-1, 1]) {
      put(g, new THREE.CapsuleGeometry(0.2, 1.25, 6, 12).rotateX(Math.PI / 2), arm, [sx * 0.85, 0, 0.05], [0, sx * 0.62, 0]);
      put(g, new THREE.CapsuleGeometry(0.17, 0.7, 6, 12).rotateX(Math.PI / 2), arm, [sx * 1.22, 0, 1.0], [0, -sx * 0.55, 0]);
      put(g, new THREE.SphereGeometry(0.15, 10, 8), GLOW('#d6ff6b', 1.6), [sx * 0.98, 0, 1.36]);
    }
    put(g, new THREE.CylinderGeometry(0.3, 0.36, 0.42, 16), GLOW('#d6ff6b', 1.8), [0, -0.42, -0.45]);
    beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1, 28, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: '#d6ff6b', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.set(0, -0.6, -0.45); beam.visible = false; g.add(beam);
    lights = blinkers(g, ring(0.7, 0.05, 8).map(([x, y, z]) => [x, y, z - 0.75]), '#ffe14d', '#7cf0ff', 0.07); spin.push([lights.g, 'y', 0.9]);
    rad = 1.7; height = 1.3;
  } else if (kind === 'mother') {   // 큰 우주선: 큰 원반 몸통 · 가운데 큰 돔(큰 외계인) · 팔 끝 부속 셋(왼 · 오른 · 앞) · 도는 불빛 고리 · 분홍 광선
    const B = body('#b9b6d9'), pod = STD('#6c63c9', { metalness: 0.4 });
    put(g, saucerGeo(6.2, 2.4), B); put(g, saucerGeo(4.0, 1.6), STD('#dcd9f2'), [0, 0.7, 0]);
    alien(g, 2.8, 1.15); put(g, domeGeo(2.0), glassM(), [0, 1.2, 0]);
    for (const [x, z] of [[-6.6, -0.5], [6.6, -0.5], [0, 6.4]]) {
      const d = Math.hypot(x, z), a = Math.atan2(x, z);
      put(g, new THREE.CylinderGeometry(0.35, 0.35, d - 4.6, 10).rotateX(Math.PI / 2), STD('#8f89c9'), [x * 0.72, 0, z * 0.72], [0, a, 0]);
      put(g, new THREE.SphereGeometry(1.15, 20, 14), pod, [x, 0, z]);
      put(g, new THREE.TorusGeometry(1.2, 0.12, 8, 24), GLOW('#7cf0ff', 1.2), [x, 0, z], [Math.PI / 2, 0, 0]);
    }
    const rg = new THREE.Group(); g.add(rg); put(rg, new THREE.TorusGeometry(6.4, 0.28, 10, 64), STD('#6c63c9'), [0, 0, 0], [Math.PI / 2, 0, 0]);
    lights = blinkers(rg, ring(6.4, 0.3, 18), '#ff6b9a', '#7cf0ff', 0.24); spin.push([rg, 'y', 0.5]);
    put(g, new THREE.CircleGeometry(2.1, 32), GLOW('#ff7aa8', 1.6), [0, -0.86, 0], [Math.PI / 2, 0, 0]);
    beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1, 32, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: '#ff6b9a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = -0.9; beam.visible = false; g.add(beam);
    rad = 4.8; height = 4;
  } else {   // whale — 구름 고래선(친구): 하늘색 고래 모양 비행선 · 하얀 배 · 노란 곤돌라 · 웃는 얼굴
    const B = body('#7cc8ff');
    put(g, new THREE.SphereGeometry(1, 28, 20), B, [0, 0, 0], [0, 0, 0], [2.6, 2.3, 6.2]);
    put(g, new THREE.SphereGeometry(1, 24, 16), STD('#eef8ff'), [0, -0.75, 0.3], [0, 0, 0], [2.15, 1.6, 5.4]);
    for (const sx of [-1, 1]) put(g, new THREE.CapsuleGeometry(0.7, 2.4, 6, 12), B, [sx * 1.4, 0.4, -6.4], [0, sx * 0.55, Math.PI / 2], [0.25, 1, 1]);
    for (const sx of [-1, 1]) put(g, new THREE.CapsuleGeometry(0.45, 1.3, 6, 12), B, [sx * 2.5, -0.7, 1.6], [0.3, 0, sx * 1.1], [0.3, 1, 1]);
    for (const sx of [-1, 1]) { put(g, new THREE.SphereGeometry(0.32, 12, 10), STD('#16202c', { roughness: 0.15 }), [sx * 2.1, 0.55, 3.9]); put(g, new THREE.SphereGeometry(0.1, 8, 6), GLOW('#ffffff', 1), [sx * 2.15, 0.68, 4.15]); }
    put(g, new THREE.TorusGeometry(0.8, 0.09, 6, 20, Math.PI), STD('#2b3040'), [0, -0.35, 5.6], [0.2, 0, Math.PI]);
    put(g, rbox(1.8, 1.0, 3.2, 0.35), STD('#ffd23f'), [0, -2.65, 0.4]);
    put(g, rbox(1.84, 0.3, 2.6, 0.12), GLOW('#fff1c4', 1.3), [0, -2.55, 0.4]);
    lights = blinkers(g, ring(0.9, 2.15, 6), '#ffe14d', '#ff6b9a', 0.16);
    rad = 6; height = 6;
  }
  // 어지러운 별(다 맞았을 때 머리 위에서 돈다)
  const stars = new THREE.Group(); stars.position.y = height * 0.75 + 0.5; stars.visible = false; g.add(stars);
  const sg = starGeo(0.26 * Math.max(1, height / 1.4), 0.12 * Math.max(1, height / 1.4), 0.08), sm = new THREE.MeshBasicMaterial({ color: '#ffe14d' });
  for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2, r = Math.max(0.9, rad * 0.75); put(stars, sg, sm, [Math.cos(t) * r, Math.sin(i * 2.1) * 0.12, Math.sin(t) * r]).castShadow = false; }
  let fl = 0, dz = false, t0 = 0;
  const m = {
    root, rad, height, kind, boost: 0, gooK: 0,
    flash(k) { fl = Math.max(fl, k); },
    dizzy(on) { dz = on; stars.visible = on; if (beam && on) beam.visible = false; },
    claw(k) { clawT = k; },
    update(dt) {
      t0 += dt;
      for (const [o, ax, sp] of spin) o.rotation[ax] += sp * dt * (dz ? 3 : 1);
      if (lights) { const on = Math.sin(t0 * 7) > 0; lights.a.emissiveIntensity = on ? 2.6 : 0.5; lights.b.emissiveIntensity = on ? 0.5 : 2.6; }
      if (jets) jets.emissiveIntensity = 1 + m.boost * 3.5;
      if (goo) goo.emissiveIntensity = 0.8 + m.gooK * 2.2;
      if (claws) { clawK += (clawT - clawK) * Math.min(1, dt * 8); for (const [c, sx] of claws) c.rotation.z = sx * (0.12 + clawK * 0.55); }
      fl = Math.max(0, fl - dt * 4); for (const b of bodies) b.emissive.setRGB(fl * 0.9, fl * 0.9, fl * 0.9);
      if (dz) stars.rotation.y += dt * 6;
    },
    // 광선: k = 0(끔) ~ 1(가득) · len = 길이(m) · tilt = 앞뒤로 기울인 각도(라디안, + = 앞)
    setBeam(k, len = 4, tilt = 0) {
      if (!beam) return;
      beam.visible = k > 0.01; if (!beam.visible) return;
      beam.material.opacity = k * 0.5; beam.scale.set(1, Math.max(0.5, len) / scale, 1); beam.rotation.x = -tilt;
    },
    breakShield() { if (plate) plate.visible = false; },
    dispose() {
      root.removeFromParent();
      root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(x => x.dispose()); } });
    },
  };
  return m;
}

// ── 움직임 ──
// C = 판(game.js)이 넘겨주는 문맥: G · T · V · T_DRIVE · FLY · scene · snd · hud · hurt · drain · hitstop · drop · tele · inTunnel · bossUI · stunKid · bloom
export function makeFoes(C) {
  const { G, T, snd } = C, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
  const setS = (f, s) => { f.state = s; f.st = 0; };
  const gone = f => f.state === 'dizzy' || f.state === 'home';
  const targetable = f => !f.dead && !gone(f) && f.state !== 'flee' && !f.hide;
  const fly = (f, ty, dt, k = 3) => { f.y += (ty - f.y) * Math.min(1, dt * k); };
  const faceRun = f => { if (Math.hypot(f.vx, G.v + f.vz) > 0.6) f.face = Math.atan2(f.vx, G.v + f.vz); };
  // 목표 자리로(우리 차 기준). 옆 · 앞 · 뒤 속도 한도가 따로다. 남은 거리를 돌려준다
  function go(f, tx, tz, dt, lat = 4.5, fwd = 3, back = 7, acc = 4) {
    const dx = tx - f.x, dz = tz - f.z, k = Math.min(1, dt * acc);
    f.vx += (clamp(dx * 3, -lat, lat) - f.vx) * k; f.vz += (clamp(dz * 3, -back, fwd) - f.vz) * k; f.x += f.vx * dt; f.z += f.vz * dt; return Math.hypot(dx, dz);
  }
  // 위험한 정도(작을수록 급함): 0 = 지금 공격 중 · 1 = 예고 중 · 2 = 앞에 있음 · 3 = 아직 들어오는 중. 자동 조작 · 위험 개수 세기가 쓴다
  const danger = f => (['dash', 'dive', 'cling', 'lunge'].includes(f.state) ? 0 : ['aim', 'windup'].includes(f.state) ? 1 : ['come', 'cross'].includes(f.state) ? 3 : 2);
  // 방패선 앞판이 보는 쪽(차 기준 각): 차를 향한 채 좌우로 크게 흔들린다 → 틈이 열렸다 닫힌다
  const plateAngle = f => Math.atan2(-f.x, -f.z) + Math.sin(G.t * 1.9 + f.i * 2) * 1.25;

  function spawn(e) {
    if (e.kind === 'whale') {
      const m = makeUfo('whale'); C.scene.add(m.root);
      G.giant = { m, x: (e.side ?? 1) * 7, z: 82, y: 10, v: 2.6, meter: 0, gave: false };
      C.hud.toast('친구 구름 고래선이 와요! 고래선 그림자 위를 함께 날아요', 3400); return;
    }
    if (e.kind === 'mother') {
      const m = makeUfo('mother'); C.scene.add(m.root);
      G.boss = { kind: 'mother', m, hp: KIND.mother.hp, max: KIND.mother.hp, x: 0, z: -34, y: 26, ty: 10, vx: 0, vz: 0, face: 0, state: 'enter', st: 0, stag: 0, c: 0, cyc: 0, dmgIn: 0, weak: false, side: 0, i: 0, flinch: 0, bad: false };
      G.foes.push(G.boss); C.hud.blink('warnB'); snd.growl(); return;
    }
    const K = KIND[e.kind], n = e.n ?? 1, wave = e.kind === 'scout' ? ++G.waveN : 0;
    if (wave) G.waves[wave] = { n, ko: 0 };
    for (let i = 0; i < n; i++) {
      const m = makeUfo(e.kind), hp = e.kind === 'scout' && e.easy ? 2 : K.hp;
      const f = { kind: e.kind, m, hp, max: hp, side: e.side, i, wave, easy: !!e.easy, x: 0, z: 0, y: 3.8, vx: 0, vz: 0, face: 0, state: 'come', st: 0, stag: 0, cd: 1.0 + i * 0.6, acc: 0, weak: false, shield: e.kind === 'shield', bad: false, ok: false, dodged: 0, blocked: 0, cancels: 0, dashes: 0, dives: 0, throws: 0, lift: 0 };
      if (e.kind === 'scout') { f.state = 'cross'; f.lane = (e.lane ?? 16) + (i % 2) * 1.6; f.x = e.side * (14.5 + i * 2.9); f.z = f.lane; f.y = 3.9 + (i % 2) * 0.5; }
      else if (e.kind === 'dasher') { f.x = e.side * 8; f.z = 46; f.y = C.FLY + 0.4; }
      else if (e.kind === 'bomber') { f.x = e.side * 6.5; f.z = 42; f.y = 6.6; }
      else if (e.kind === 'shield') { f.x = e.side * 6.5; f.z = 40; f.y = 3.8; }
      else if (e.kind === 'tractor') { f.x = e.side * 4; f.z = 32; f.y = 9; }
      C.scene.add(m.root); G.foes.push(f);
    }
    C.hud.blink(e.side < 0 ? 'warnL' : 'warnR'); snd.warn();
    C.hud.teach(e.kind, TEACH[e.kind], 3800);
  }

  // 등급(어지러워질 때 정한다)
  function gradeOf(f) {
    switch (f.kind) {
      case 'dasher': return f.dodged > 0 ? (f.bad ? 'B' : 'A') : 'C';
      case 'bomber': return f.blocked > 0 ? (f.bad ? 'B' : 'A') : 'C';
      case 'shield': return f.ok ? (f.cancels > 0 && !f.bad ? 'A' : 'B') : 'C';
      case 'tractor': return f.cancels > 0 ? (f.bad ? 'B' : 'A') : 'C';
      case 'mother': return f.flinch > 0 ? (f.flinch >= 2 && !f.bad ? 'A' : 'B') : 'C';
      default: return f.grade ?? 'C';
    }
  }

  // 별빛 방울이 닿았을 때. dir = 방울이 날아온 방향(차 기준 단위 벡터). 돌려주는 값: 'hit' · 'block'(튕김) · false(지나감)
  function hitFoe(f, dmg, big2, dir = { x: 0, z: 1 }) {
    if (!targetable(f)) return false;
    if (f.kind === 'shield' && f.shield) {
      const a = plateAngle(f), front = dir.x * Math.sin(a) + dir.z * Math.cos(a) < -0.35;
      if (front && !big2) { f.m.flash(0.25); C.hud.pop('팅!', 'bad', f.x, f.z, f.y + 1.8); C.hud.teach('shieldTip', '앞판에 튕겼어요! 판이 비켜날 때 쏘거나 큰 방울로 깨요', 3200); return 'block'; }
      if (front) { f.shield = false; f.m.breakShield(); snd.boom(); C.hud.pop('앞판이 깨졌다!', 'good', f.x, f.z, f.y + 2.2); }
      f.ok = true;
    }
    // 돌진선은 단단한 앞 가리개로 달려온다: 멈춰 쉴 때(약점)만 맞는다. 큰 방울은 겨누는 중에 맞히면 돌진을 멈춘다
    if (f.kind === 'dasher' && f.state !== 'rest' && !(big2 && f.state === 'aim')) { f.m.flash(0.2); C.hud.pop('팅!', 'bad', f.x, f.z, f.y + 1.6); C.hud.teach('dashArmor', '돌진선은 단단해요! 비켜서 멈추면 그때 맞혀요', 3000); return 'block'; }
    const d = dmg * (f.weak ? 2 : 1); f.hp -= d; f.m.flash(1); f.stag = 0.2; G.hits++; G.combo++; G.comboT = 3; G.score += Math.round(10 * d * (1 + Math.min(G.combo, 30) / 30));
    C.hud.pop(`−${d}`, 'dmg', f.x, f.z, f.y + f.m.height * 0.6 + 0.6); if (big2) C.hitstop(0.05);
    const K = f.kind;
    if (K === 'mother') { if (f.state === 'windup') { f.dmgIn += d; if (f.dmgIn >= f.need) { setS(f, 'flinch'); f.flinch++; f.m.setBeam(0); snd.block(); C.hud.pop('움찔! 광선을 막았다', 'good', f.x, f.z, f.y + 3); } } }
    else if (K === 'dasher') { if (f.state === 'aim' && big2) { f.line = null; f.weak = true; setS(f, 'rest'); snd.block(); C.hud.pop('멈칫! 돌진을 막았다', 'good', f.x, f.z, f.y + 2.4); } }
    else if (K === 'shield') { if (f.state === 'windup') { f.acc += big2 ? 2 : 1; if (f.acc >= 2) { setS(f, 'pace'); f.cd = 2.2; f.cancels++; f.line = null; snd.block(); C.hud.pop('취소! 찌릿 광선을 막았다', 'good', f.x, f.z, f.y + 2.4); } } }
    else if (K === 'tractor') {
      if (f.state === 'windup') { f.acc += big2 ? 2 : 1; if (f.acc >= 2) { setS(f, 'pace'); f.cd = 2.4; f.cancels++; f.m.setBeam(0); snd.block(); C.hud.pop('취소! 집게 광선을 끊었다', 'good', f.x, f.z, f.y + 1.6); } }
      else if (f.state === 'cling') { f.acc += big2 ? 2 : 1; if (f.acc >= 2) { setS(f, 'pace'); f.cd = 2.6; f.lift = 0; f.m.setBeam(0); snd.block(); C.hud.pop('짐을 지켰다!', 'good', 0, 0, 4.2); } }
    }
    if (f.hp <= 0) {
      if (K === 'scout') { const w = G.waves[f.wave]; if (f.state === 'cross') { w.ko++; f.grade = w.ko >= w.n ? 'A' : 'B'; } else f.grade = 'C'; }
      f.grade = gradeOf(f);
      setS(f, 'dizzy'); f.line = null; f.lift = 0; f.weak = false; f.m.dizzy(true); f.m.setBeam(0); snd.bubble(); C.ko(f);   // 돌려보낸 순간의 연출(고리 · 번쩍 · 흔들림 · 잠깐 멈춤)은 판(game.js)이 맡는다
      if (f === G.boss) { C.hud.big('큰 우주선이 어지러워요!', 1600); C.bossUI(false); G.bossDone = true; G.extraT = G.t + 5; }
    }
    return 'hit';
  }
  // 끈적이 방울을 막았을 때(방울 주인의 등급에 쓴다)
  function blobBlocked(mud) { if (mud.owner) mud.owner.blocked++; }
  function blobLanded(mud) { if (mud.owner) mud.owner.bad = true; }

  // 한 상대의 한 걸음(규칙 시계 dt)
  function foeStep(f, dt) {
    const k = G.kid, K = f.kind; f.m.update(dt);
    const slow = f.stag > 0 && ['pace', 'cross', 'aim', 'windup', 'chase'].includes(f.state); f.stag = Math.max(0, f.stag - dt); f.st += dt * (slow ? 0.4 : 1);
    // 어지러움 → 카드를 떨어뜨리고 → 하늘 위 집으로(지나간 동네에 색이 돌아온다)
    if (f.state === 'dizzy') {
      f.vx *= 0.9; f.vz *= 0.9; f.y += Math.sin(f.st * 9) * 0.02; f.face += dt * 6;
      if (f.st > (K === 'mother' ? 1.3 : 0.75)) { C.drop(K, f.x, f.z, f.y, f.grade ?? 'C'); C.bloom(f); setS(f, 'home'); }
      return;
    }
    if (f.state === 'home') { f.y += (5 + f.st * 16) * dt; f.x += Math.sign(f.x || 1) * 2.5 * dt; f.face += dt * 8; if (f.st > 1.5) { f.dead = true; if (f === G.boss) G.boss = null; } return; }
    if (f.state === 'flee') {   // 위로 빠지며 길 밖으로(집에 돌아간다 · 카드 없음)
      const kk = Math.min(1, dt * 3); f.vx += ((f.side || 1) * 5 - f.vx) * kk; f.vz += (-G.v * 0.3 - f.vz) * kk; f.x += f.vx * dt; f.z += f.vz * dt; f.y += 3.5 * dt; f.m.setBeam(0); f.lift = 0; f.line = null; faceRun(f);
      if (Math.abs(f.x) > 28 || f.z < -36 || f.y > 26) f.dead = true; return;
    }
    // 터널: UFO 는 못 따라 들어온다 → 산 위로 올라가 숨어 있다가(맞힐 수 없다 · 공격도 안 한다) 터널을 나오면 하던 일로 돌아온다(큰 우주선은 따로)
    if (K !== 'mother') {
      if (C.inTunnel(G.sm + 14) || C.inTunnel(G.sm - 4)) {
        if (!f.hide) {
          f.hide = true; f.line = null; f.lift = 0; f.weak = false; f.m.setBeam(0); f.m.claw(0); f.m.gooK = 0; f.m.boost = 0;
          const back = { aim: K === 'dasher' ? 'turn' : 'loop', dive: 'loop', dash: 'turn', rest: 'turn', windup: 'pace', cling: 'pace', tumble: 'flee' }[f.state];
          if (back) setS(f, back);
        }
        go(f, f.x * 0.6, 22, dt, 6, 6, 9, 2); fly(f, 16, dt, 2); faceRun(f); return;
      }
      f.hide = false;
    }

    if (K === 'scout') {   // 정찰선: 앞을 가로질러 간다(맞히기 쉬운 구간) → 남은 것은 앞 위로 돌아와 한 대씩 예고 뒤 차로 내려온다
      if (f.state === 'cross') {
        f.vx = -f.side * (f.easy ? 4.0 : 5.0); f.vz = 0; f.x += f.vx * dt; f.z += (f.lane + Math.sin(G.t * 1.8 + f.i) * 0.6 - f.z) * Math.min(1, dt * 2);
        fly(f, 3.9 + (f.i % 2) * 0.5 + Math.sin(G.t * 3 + f.i) * 0.22, dt); faceRun(f);
        if (-f.side * f.x > 14.5) setS(f, f.easy ? 'flee' : 'loop');
      } else if (f.state === 'loop') {   // 크게 돌아 앞 위 자리로
        const hx = -f.side * (2.5 + (f.i % 3) * 1.6), hz = 17 + f.i * 1.1, d = go(f, hx, hz, dt, 7, 6, 7, 3); fly(f, 5.2, dt); faceRun(f);
        const busy = G.foes.some(o => o !== f && o.kind === 'scout' && (o.state === 'aim' || o.state === 'dive'));
        if (d < 1.4 && !busy && f.st > 0.6 + f.i * 0.5) { setS(f, 'aim'); f.tx = Math.sign(hx || 1) * 1.45; f.tz = 0.4; snd.warn(); }
      } else if (f.state === 'aim') {   // 예고: 떨며 빨간 원이 찬다(내려올 자리 = 차 창문)
        const dur = 0.95; go(f, f.x, f.z, dt); fly(f, 5.4, dt); f.face = Math.atan2(f.tx - f.x, f.tz - f.z);
        C.tele.push([f.tx, f.tz, 1.5, f.st / dur, '#ff3b30']);
        if (f.st >= dur) { setS(f, 'dive'); f.x0 = f.x; f.z0 = f.z; f.y0 = f.y; snd.leap(); }
      } else if (f.state === 'dive') {   // 정해진 줄로 곧장 내려온다(따라오지 않는다)
        const u = Math.min(1, f.st / 0.62); f.x = lerp(f.x0, f.tx, u); f.z = lerp(f.z0, f.tz, u); f.y = lerp(f.y0, 1.5, u * u);
        C.tele.push([f.tx, f.tz, 1.5, 1, '#ff3b30']);
        if (u >= 1) { f.dives++; C.hurt(T.bump, '콩!', 'bump'); setS(f, 'tumble'); }
      } else if (f.state === 'tumble') { f.vx = Math.sign(f.x || 1) * 5; f.vz = -2; f.x += f.vx * dt; f.z += f.vz * dt; fly(f, 4, dt, 2); f.face += dt * 9; if (f.st > 0.6) setS(f, 'flee'); }
    } else if (K === 'dasher') {   // 돌진선: 앞에 자리 잡고 → 비행기 자리를 보다가 고정(빨간 줄) → 그 줄로 곧장 돌진 → 앞쪽으로 돌아와 잠깐 멈춤(약점, 두 배)
      const AIM = f.easy ? 1.7 : 1.3;
      if (f.state === 'come') { const d = go(f, f.side * 5, 18, dt, 7, 6, 12, 3); fly(f, C.FLY + 0.4, dt); faceRun(f); f.m.boost = 0.2; if (d < 1.4) setS(f, 'aim'); }
      else if (f.state === 'aim') {
        go(f, f.x, f.z, dt); fly(f, C.FLY + 0.4, dt);
        const lock = f.st >= AIM * 0.55; if (!lock) { f.lx = k.x; f.lz = k.z; }
        const dx = f.lx - f.x, dz = f.lz - f.z, L = Math.hypot(dx, dz) || 1; f.dx = dx / L; f.dz = dz / L; f.face = Math.atan2(f.dx, f.dz);
        f.len = L + 12; f.line = [f.x, f.z, f.x + f.dx * f.len, f.z + f.dz * f.len]; f.lineCol = lock ? '#ff3b30' : '#ff9a3c';
        C.tele.push([f.lx, f.lz, 1.8, f.st / AIM, lock ? '#ff3b30' : '#ff9a3c']); f.m.boost = f.st / AIM;
        if (f.st >= AIM) { setS(f, 'dash'); f.dist = 0; f.hitKid = false; f.hitCar = false; snd.charge(); f.m.boost = 1; }
      } else if (f.state === 'dash') {
        const sp = 26 * dt; f.x += f.dx * sp; f.z += f.dz * sp; f.dist += sp; f.vx = f.dx * 26; f.vz = f.dz * 26;
        const rest = Math.max(0, f.len - f.dist); f.line = [f.x, f.z, f.x + f.dx * rest, f.z + f.dz * rest];
        if (!f.hitKid && k.stun <= 0 && Math.hypot(k.x - f.x, k.z - f.z) < 1.8) { f.hitKid = true; f.bad = true; C.stunKid('쿵! 빙글'); }
        if (!f.hitCar && Math.hypot(f.x, f.z) < 2.6) { f.hitCar = true; f.bad = true; C.hurt(T.dash, '쿵!', 'dash'); }
        if (f.dist >= f.len) {
          f.line = null; f.dashes++;
          if (!f.hitKid && !f.hitCar) { f.dodged++; C.hud.pop('피했다!', 'good', k.x, k.z, C.FLY + 2); snd.block(); }
          f.side = -f.side; setS(f, f.dashes >= 3 ? 'flee' : 'turn');
        }
      } else if (f.state === 'turn') {
        const d = go(f, f.side * 4, 12.5, dt, 14, 14, 14, 4); fly(f, C.FLY + 0.4, dt); faceRun(f); f.m.boost = 0.4;
        if (d < 1.4 || f.st > 2.4) { setS(f, 'rest'); f.weak = true; C.hud.teach('dashRest', '돌진선이 멈췄어요! 지금 맞히면 두 배', 2200); }
      } else if (f.state === 'rest') {
        f.vx *= 0.9; f.vz *= 0.9; f.x += f.vx * dt; f.z += f.vz * dt; fly(f, C.FLY + 0.2 + Math.sin(G.t * 9) * 0.15, dt);
        f.face = Math.atan2(-f.x, -f.z) + Math.sin(G.t * 14) * 0.12; f.m.boost = Math.abs(Math.sin(G.t * 20)) * 0.3;
        if (f.st > (f.easy ? 2.9 : 2.2)) { f.weak = false; setS(f, 'aim'); }
      }
    } else if (K === 'bomber') {   // 끈적이선: 앞 위에 떠 있다가 → 집게를 벌리고 통이 빛남(예고 · 떨어질 자리 초록 원) → 느린 방울을 차로 던진다(방울은 쏴서 막는다)
      const hx = f.side * 4.5, hz = 16;
      if (f.state === 'come') { const d = go(f, hx, hz, dt, 4, 5, 9, 3); fly(f, 6.2, dt); f.face = 0; if (d < 1.3) { setS(f, 'pace'); f.cd = f.easy ? 0.9 : 0.5; } }
      else if (f.state === 'pace') {
        go(f, hx + Math.sin(G.t * 1.1 + f.i) * 1.4, hz + Math.cos(G.t * 0.8) * 1.0, dt, 3, 3, 3, 3); fly(f, 6.2 + Math.sin(G.t * 2 + f.i) * 0.3, dt); f.face = 0; f.m.claw(0); f.m.gooK = 0; f.cd -= dt;
        if (f.cd <= 0 && !G.muds.some(m => m.owner === f)) { setS(f, 'windup'); snd.warn(); }
      } else if (f.state === 'windup') {
        const dur = f.easy ? 1.2 : 0.9; go(f, f.x, f.z, dt, 3, 3, 3, 3); fly(f, 6.4, dt); f.face = 0; f.m.claw(1); f.m.gooK = f.st / dur;
        f.tx = f.side * 0.7; C.tele.push([f.tx, 0.4, 1.6, f.st / dur, '#5fe36a']); f.line = [f.x, f.z, f.tx, 0.4]; f.lineCol = '#5fe36a';
        if (f.st >= dur) {
          f.line = null; f.m.gooK = 0; snd.throw(); f.throws++; f.cd = 2.2;
          G.muds.push({ owner: f, x0: f.x, z0: f.z - 0.3, y0: f.y - 1.6, x: f.x, z: f.z - 0.3, y: f.y - 1.6, tx: f.tx, tz: 0.4, T: f.easy ? 2.8 : 2.3, age: 0 });
          setS(f, f.throws >= 3 ? 'leave' : 'pace');
        }
      } else if (f.state === 'leave') { go(f, hx, hz, dt, 3, 3, 3, 3); fly(f, 6.4, dt); if (!G.muds.some(m => m.owner === f) || f.st > 3.5) setS(f, 'flee'); }
    } else if (K === 'shield') {   // 방패선: 앞판이 차를 향한 채 좌우로 흔들린다 → 틈이 열린 쪽에서 쏘면 맞는다. 찌릿 광선 예고 중 두 번 맞히면 취소
      const hx = f.side * 4.5, hz = 12;
      if (f.state === 'come') { const d = go(f, hx, hz, dt, 4, 4, 8, 3); fly(f, 3.8, dt); f.face = plateAngle(f); if (d < 1.3) { setS(f, 'pace'); f.cd = f.easy ? 1.8 : 1.2; } }
      else if (f.state === 'pace') {
        go(f, hx, hz + Math.sin(G.t * 1.1 + f.i) * 0.8, dt, 3, 3, 3, 3); fly(f, 3.8 + Math.sin(G.t * 2.4) * 0.25, dt); f.face = plateAngle(f); f.cd -= dt;
        if (f.cd <= 0 && !G.foes.some(o => o !== f && o.kind === 'shield' && o.state === 'windup')) { setS(f, 'windup'); f.acc = 0; snd.warn(); }
      } else if (f.state === 'windup') {
        const dur = f.easy ? 2.0 : 1.6; go(f, hx, hz, dt, 3, 3, 3, 3); fly(f, 3.6, dt); f.face = plateAngle(f); f.m.flash(0.15 + 0.15 * Math.sin(f.st * 30));
        C.tele.push([f.side * 1.4, 0.6, 2.0, f.st / dur, '#5ad8ff']); f.line = [f.x, f.z, f.side * 1.4, 0.6]; f.lineCol = '#5ad8ff';
        if (f.st >= dur) { f.line = null; snd.charge(); C.hurt(T.zap, '찌릿!', 'zap'); f.bad = true; f.throws++; f.cd = 2.6; setS(f, f.throws >= 3 ? 'flee' : 'pace'); }
      }
    } else if (K === 'tractor') {   // 집게선: 우리 차 위에 떠서 → 광선 예고(원) → 지붕 짐함을 끌어올린다(체력이 닳는다). 예고 중 · 끄는 중 두 번 맞히면 끊긴다
      const busy = G.foes.some(o => o !== f && o.kind === 'tractor' && (o.state === 'windup' || o.state === 'cling'));
      if (f.state === 'come') { const d = go(f, 0, 0.2, dt, 4, 3, 9, 3); fly(f, 6.4, dt); f.face = 0; if (d < 1.0) { setS(f, 'pace'); f.cd = f.easy ? 1.6 : 1.0; } }
      else if (f.state === 'pace') { go(f, Math.sin(G.t * 1.4 + f.i) * 1.6, 0.2 + Math.cos(G.t * 0.9) * 0.6, dt, 3, 3, 3, 3); fly(f, 6.4 + Math.sin(G.t * 2) * 0.3, dt); f.face = 0; f.cd -= dt; if (f.cd <= 0 && !busy) { setS(f, 'windup'); f.acc = 0; snd.warn(); } }
      else if (f.state === 'windup') {
        const dur = f.easy ? 2.0 : 1.5; go(f, 0, 0.2, dt, 3, 3, 3, 3); fly(f, 6.4, dt); f.m.setBeam(0.15 + 0.12 * Math.abs(Math.sin(f.st * 22)), f.y - 2.6); C.tele.push([0, -0.2, 2.4, f.st / dur, '#d6ff6b']);
        if (f.st >= dur) { setS(f, 'cling'); f.acc = 0; f.bad = true; snd.latch(); C.hud.pop('짐이 들려요!', 'bad', 0, 0, 4.2); C.hurt(T.latch, '슝!', 'beam'); }
      } else if (f.state === 'cling') {   // 끌어올리는 중: 짐함이 조금씩 떠오르고 체력이 닳는다. 오래 못 버틴다(짐은 다시 떨어진다)
        go(f, 0, 0.2, dt, 3, 3, 3, 3); fly(f, 6.4, dt); f.lift = Math.min(0.9, f.st * 0.6); f.m.setBeam(0.9, f.y - 2.6 - f.lift);
        if (f.st > 3.0) { f.lift = 0; f.m.setBeam(0); f.throws++; setS(f, f.throws >= 2 ? 'flee' : 'pace'); f.cd = 2.2; C.hud.pop('짐이 다시 내려왔다', 'good', 0, 0, 4); }
        else if (f.st > 0.3) { C.drain(T.drain * 1.2 * dt, 'tractor'); G.clingT += dt; f.biteT = (f.biteT ?? 0) - dt; if (f.biteT <= 0) { f.biteT = 0.5; snd.bite(); C.hud.jolt(); } }
      }
      if (f.state !== 'windup' && f.state !== 'cling') f.m.setBeam(0);
    } else if (K === 'mother') {   // 큰 우주선: 앞쪽 하늘에 떠서 광선을 모은다(예고 원 · 약점) → 다가와 광선. 두 번에 한 번 작은 UFO 를 내보낸다. 체력 절반 아래 = 2단계
      const home = 19;
      if (G.t > C.T_DRIVE - 5) {
        if (f.state !== 'leave') { setS(f, 'leave'); f.weak = false; f.m.setBeam(0); }
        f.z += 6 * dt; f.y += 5 * dt; if (f.y > 40) { f.dead = true; G.boss = null; C.bossUI(false); C.hud.toast('큰 우주선이 하늘 위 집으로 돌아갔어요', 2000); }
        return;
      }
      f.hide = C.inTunnel(G.sm + 4) || C.inTunnel(G.sm + 30) || C.inTunnel(G.sm - 14);
      fly(f, f.hide ? 26 : f.state === 'lunge' ? 8.5 : f.ty, dt, 1.6);
      if (!f.phase2 && f.hp < f.max * 0.5 && f.state !== 'enter') { f.phase2 = true; C.hud.big('2단계!', 1100); C.hud.toast('큰 우주선이 더 빨리 광선을 모아요', 2400); spawn({ kind: 'scout', side: 1, n: 2, lane: 17 }); }
      if (f.state === 'enter') {
        f.z += 16 * dt; if (f.z >= home) { f.z = home; setS(f, 'chase'); f.c = 0; snd.roar(); G.shake = 0.5; C.hud.big('큰 우주선이 나타났어요!', 1500); C.bossUI(true, '큰 우주선 — 광선을 모을 때 앞으로 날아가 쏴요'); C.hud.toast('앞에서 광선을 모아요! 모으는 동안 집중해서 쏴요', 3200); }
      } else if (f.hide) { if (f.state === 'windup' || f.state === 'lunge') { setS(f, 'chase'); f.weak = false; } f.m.setBeam(0); f.c = 0; f.z += (home + 8 - f.z) * Math.min(1, dt * 2); }
      else if (f.state === 'chase') {
        f.x += (Math.sin(G.t * 0.7) * 3 - f.x) * Math.min(1, dt * 2); f.z += (home - f.z) * Math.min(1, dt * 3); f.weak = false; f.c += dt;
        if (f.c > 1.0 && !f.roared && f.cyc % 2 === 1) { f.roared = true; G.shock = { x: f.x, z: f.z - 2, r: 0, hit: false }; snd.roar(); G.shake = 0.4; C.hud.toast('전파 고리! 우리 차 뒤쪽으로 피해요', 1800); }
        if (f.c > 2.6 * (f.phase2 ? 0.75 : 1)) { setS(f, 'windup'); f.dmgIn = 0; f.weak = true; f.wd = 1.6; f.need = 6; snd.warn(); C.hud.blink('warnB'); }
      } else if (f.state === 'windup') { f.z += (home - 2 - f.z) * Math.min(1, dt * 3); f.m.setBeam(0.12 + 0.1 * Math.abs(Math.sin(f.st * 25)), 3, 0); C.tele.push([0, 3.2, 2.7, f.st / f.wd, '#ff3b30']); if (f.st >= f.wd) { setS(f, 'lunge'); f.weak = false; f.z0 = f.z; } }
      else if (f.state === 'lunge') {
        const u = Math.min(1, f.st / 0.45); f.z = lerp(f.z0, 13, u * u); const dy = f.y - 1.2, dz = f.z - 1;
        f.m.setBeam(0.4 + u * 0.6, Math.hypot(dy, dz), Math.atan2(-dz, dy));
        if (u >= 1) { C.hurt(T.beam, '번쩍!', 'beam'); f.bad = true; setS(f, 'back'); }
      } else if (f.state === 'back') {
        f.z += (home - f.z) * Math.min(1, dt * 2.5); if (f.st > 0.3) f.m.setBeam(0);
        if (f.st > 0.9) { setS(f, 'chase'); f.c = 0; f.cyc++; f.roared = false; if (f.cyc % 2 === 0 || f.phase2) { const kk = ['scout', 'bomber', 'dasher', 'scout', 'shield'][f.cyc % 5]; spawn({ kind: kk, side: f.cyc % 2 ? 1 : -1, n: kk === 'scout' ? 2 : 1, lane: 17 }); } }
      } else if (f.state === 'flinch') { f.z += (home + 4 - f.z) * Math.min(1, dt * 2.5); f.weak = false; f.m.setBeam(0); if (f.st > 1.3) { setS(f, 'chase'); f.c = 0.6; f.cyc++; f.roared = false; } }
      f.face = 0;
    }
  }
  return { spawn, hitFoe, foeStep, gone, targetable, danger, setS, plateAngle, blobBlocked, blobLanded };
}
