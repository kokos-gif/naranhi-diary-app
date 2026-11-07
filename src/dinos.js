// 장난감 공룡·탈것 공방: three.js 기본 도형으로 만든 동글동글한 모델(기차게임 동물과 같은 그림체).
// 모든 모델은 앞 = +z, 위 = +y, 발바닥 = y 0. lookAt으로 돌리면 앞을 본다(뒤로 걷지 않는다).
// make(kind) → { root, pose(mode, t) }. mode: 'idle' 대기 · 'run' 달리기 · 'caught' 잡힘(거품 안 버둥) · 'fly' 날기
// 공방(lab/workshop.html)과 게임이 같은 코드를 쓴다 — 공방에서 보이는 그대로 게임에 들어간다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const G = {
  sph: new THREE.SphereGeometry(0.5, 22, 16),
  sphL: new THREE.SphereGeometry(0.5, 12, 9),
  cap: new THREE.CapsuleGeometry(0.5, 1, 6, 14),
  cone: new THREE.ConeGeometry(0.5, 1, 16),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
  disc: new THREE.CylinderGeometry(0.5, 0.5, 1, 32),
  rbox: new RoundedBoxGeometry(1, 1, 1, 3, 0.2),
  box: new RoundedBoxGeometry(1, 1, 1, 2, 0.06),
};
const mats = new Map();
// 재질: p 보통(살짝 반질) · s 매끈 · g 유리 · b 거품
function mat(color, kind = 'p') {
  const key = kind + color;
  if (!mats.has(key)) {
    mats.set(key, kind === 'b'
      ? new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false })
      : kind === 'g' ? new THREE.MeshStandardMaterial({ color, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.55 })
      : new THREE.MeshStandardMaterial({ color, roughness: kind === 's' ? 0.3 : 0.55, metalness: 0 }));
  }
  return mats.get(key);
}
// 도형 하나: 위치·크기·회전(라디안, XYZ)
function P(parent, g, color, pos, size, rot = [0, 0, 0], kind = 'p') {
  const m = new THREE.Mesh(G[g], mat(color, kind));
  m.position.set(...pos); m.scale.set(...size); m.rotation.set(...rot);
  m.castShadow = kind !== 'b'; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function pivot(parent, pos, rot = [0, 0, 0]) { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g); return g; }
const INK = '#2a2230', CHEEK = '#ff8fa3';
// 눈(검은 눈동자 + 흰 반짝임) + 볼터치. 머리 기준 좌표
function face(head, { x = 0.2, y = 0.1, z = 0.32, r = 0.15, cheek = true, cy = -0.1 } = {}) {
  for (const s of [1, -1]) {
    P(head, 'sph', INK, [s * x, y, z], [r, r * 1.15, r * 0.8]);
    P(head, 'sph', '#ffffff', [s * x + s * 0.03, y + r * 0.35, z + r * 0.35], [r * 0.38, r * 0.38, r * 0.3]);
    if (cheek) P(head, 'sph', CHEEK, [s * (x + 0.1), cy, z - 0.04], [r * 0.9, r * 0.55, r * 0.4]);
  }
}
// 다리: 엉덩이 축(돌리면 걷는다) + 허벅지 + 발
function leg(parent, pos, color, len, thick, foot = '#00000000') {
  const hip = pivot(parent, pos);
  P(hip, 'cap', color, [0, -len / 2, 0], [thick, len / 2, thick]);
  P(hip, 'sph', foot === '#00000000' ? color : foot, [0, -len, thick * 0.25], [thick * 1.25, thick * 0.6, thick * 1.6]);
  return hip;
}
// 꼬리: 마디 사슬(뒤로 갈수록 가늘다). 마디마다 흔들 수 있다
function tail(parent, pos, color, n, len, r0, droop = 0.12) {
  const segs = [];
  let at = parent, p = pos;
  for (let i = 0; i < n; i++) {
    const k = 1 - i / n, seg = pivot(at, p, [droop, 0, 0]);
    P(seg, 'cap', color, [0, 0, -len / 2], [r0 * k, len / 2, r0 * k], [Math.PI / 2, 0, 0]);
    segs.push(seg); at = seg; p = [0, 0, -len * 0.92];
  }
  return segs;
}

// ---------------- 공룡 ----------------
const RAPTOR = {
  mid: { body: '#ef7a5a', belly: '#ffe0c8', stripe: '#c9503a', crest: '#ffd23f', size: 1 },
  small: { body: '#ffb04a', belly: '#fff0c8', stripe: '#e38a1f', crest: '#ff6b8b', size: 0.78 },
  big: { body: '#8f6ad8', belly: '#efe2ff', stripe: '#6a46b4', crest: '#ffd23f', size: 1.35 },
};
function raptor(variant = 'mid') {
  const c = RAPTOR[variant], root = new THREE.Group(), body = pivot(root, [0, 0.95, 0]);
  P(body, 'sph', c.body, [0, 0, 0], [0.82, 0.78, 1.15]);
  P(body, 'sph', c.belly, [0, -0.14, 0.14], [0.62, 0.55, 0.88]);
  // 등 줄무늬: 몸통 곡면 위에 눕힌다(높이·기울기를 타원면에서 계산)
  for (let i = 0; i < 3; i++) {
    const z = 0.2 - i * 0.24, k = Math.sqrt(1 - (z / 0.575) ** 2), y = 0.39 * k - 0.025, slope = (-0.39 * z) / (0.575 ** 2 * k);
    P(body, 'rbox', c.stripe, [0, y, z], [0.46 - i * 0.07, 0.06, 0.11], [-Math.atan(slope), 0, 0]);
  }
  const head = pivot(body, [0, 0.5, 0.52]);
  P(head, 'sph', c.body, [0, 0, 0], [0.82, 0.76, 0.8]);
  P(head, 'sph', c.belly, [0, -0.13, 0.36], [0.6, 0.38, 0.55]);
  for (const s of [1, -1]) P(head, 'sph', INK, [s * 0.09, -0.02, 0.62], [0.05, 0.04, 0.04]);
  face(head, { x: 0.21, y: 0.12, z: 0.3, r: 0.15, cy: -0.08 });
  for (let i = 0; i < 3; i++) P(head, 'cone', c.crest, [0, 0.38 - i * 0.04, 0.08 - i * 0.2], [0.14, 0.24, 0.14], [-0.5, 0, 0]);
  const arms = [1, -1].map(s => { const a = pivot(body, [s * 0.34, 0.05, 0.42], [0.6, 0, s * 0.2]); P(a, 'cap', c.body, [0, -0.16, 0], [0.11, 0.14, 0.11]); return a; });
  const legs = [1, -1].map(s => leg(body, [s * 0.3, -0.25, -0.05], c.body, 0.62, 0.22));
  const tl = tail(body, [0, 0.08, -0.52], c.body, 3, 0.42, 0.34, 0.05);
  root.scale.setScalar(c.size);
  return { root, pose(mode, t) {
    const run = mode === 'run', caught = mode === 'caught', w = caught ? 18 : run ? 13 : 2;
    legs.forEach((l, i) => { l.rotation.x = (run || caught) ? Math.sin(t * w + i * Math.PI) * (caught ? 0.9 : 0.75) : 0; });
    arms.forEach((a, i) => { a.rotation.x = 0.6 + (caught ? Math.sin(t * 20 + i) * 0.8 : run ? Math.sin(t * w + i * Math.PI) * 0.3 : 0); });
    body.position.y = 0.95 + (run ? Math.abs(Math.sin(t * w)) * 0.1 : Math.sin(t * 2) * 0.02);
    body.rotation.x = run ? 0.18 : caught ? Math.sin(t * 6) * 0.25 : 0;
    body.rotation.z = caught ? Math.sin(t * 9) * 0.2 : 0;
    head.rotation.y = mode === 'idle' ? Math.sin(t * 0.9) * 0.4 : 0;
    head.rotation.x = run ? -0.2 + Math.sin(t * w * 2) * 0.05 : 0;
    tl.forEach((s, i) => { s.rotation.y = Math.sin(t * (run ? 8 : 2.5) - i * 0.7) * (run ? 0.22 : 0.15); });
  } };
}

function bronto() {
  const C = '#5cc28f', B = '#d6f5e2', D = '#3f9f6e', root = new THREE.Group(), body = pivot(root, [0, 2.05, 0]);
  P(body, 'sph', C, [0, 0, 0], [2.2, 1.7, 3.0]);
  P(body, 'sph', B, [0, -0.35, 0.2], [1.7, 1.1, 2.4]);
  for (const [x, z, r] of [[0.4, 0.6, 0.35], [-0.5, 0.1, 0.3], [0.2, -0.6, 0.28], [-0.2, 0.95, 0.22]]) P(body, 'sph', D, [x, 0.72, z], [r * 1.6, 0.2, r * 1.6]);
  const legs = [[0.7, 0.9], [-0.7, 0.9], [0.7, -0.9], [-0.7, -0.9]].map(([x, z]) => leg(body, [x, -0.55, z], C, 1.4, 0.55, D));
  const neck = [];
  let at = body, p = [0, 0.45, 1.3];
  for (let i = 0; i < 4; i++) { const seg = pivot(at, p, [-0.38, 0, 0]); P(seg, 'cap', C, [0, 0, 0.45], [0.55 - i * 0.05, 0.42, 0.55 - i * 0.05], [Math.PI / 2, 0, 0]); neck.push(seg); at = seg; p = [0, 0, 0.82]; }
  const head = pivot(at, [0, 0.1, 0.9], [0.9, 0, 0]);
  P(head, 'sph', C, [0, 0, 0], [0.85, 0.72, 1.0]);
  P(head, 'sph', B, [0, -0.16, 0.3], [0.62, 0.36, 0.55]);
  face(head, { x: 0.24, y: 0.12, z: 0.36, r: 0.14 });
  const tl = tail(body, [0, 0.1, -1.4], C, 4, 0.75, 0.6, 0.1);
  return { root, pose(mode, t) {
    // 'tail' = 꼬리로 차선 휩쓸기(게임 보스 패턴)
    const sweep = mode === 'tail', walk = mode === 'run' || sweep, w = walk ? 5 : 1.2;
    legs.forEach((l, i) => { l.rotation.x = walk ? Math.sin(t * w + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.4 : 0; });
    body.position.y = 2.05 + (walk ? Math.abs(Math.sin(t * w)) * 0.08 : Math.sin(t) * 0.03);
    neck.forEach((s, i) => { s.rotation.x = -0.38 + Math.sin(t * w * 0.5 - i * 0.4) * (mode === 'caught' ? 0.25 : 0.06); s.rotation.y = mode === 'idle' ? Math.sin(t * 0.6) * 0.12 : 0; });
    tl.forEach((s, i) => { s.rotation.y = sweep ? Math.sin(t * 9 - i * 0.5) * 0.5 : Math.sin(t * 1.6 - i * 0.6) * 0.15; });
    body.rotation.z = mode === 'caught' ? Math.sin(t * 7) * 0.12 : 0;
  } };
}

function trike() {
  const C = '#f0a040', F = '#ffd98a', D = '#c97a22', H = '#fff6dc', root = new THREE.Group(), body = pivot(root, [0, 1.35, 0]);
  P(body, 'sph', C, [0, 0, 0], [1.9, 1.5, 2.5]);
  P(body, 'sph', '#ffe8c4', [0, -0.3, 0.1], [1.5, 0.9, 2.0]);
  for (const [x, z] of [[0.4, 0.3], [-0.45, -0.2], [0.1, -0.7]]) P(body, 'sph', D, [x, 0.6, z], [0.4, 0.15, 0.4]);
  const legs = [[0.6, 0.75], [-0.6, 0.75], [0.6, -0.75], [-0.6, -0.75]].map(([x, z]) => leg(body, [x, -0.45, z], C, 0.9, 0.42, D));
  const head = pivot(body, [0, 0.15, 1.35]);
  P(head, 'disc', F, [0, 0.35, -0.25], [2.0, 0.16, 2.0], [Math.PI / 2 - 0.35, 0, 0]);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; P(head, 'sph', D, [Math.cos(a) * 0.82, 0.35 + Math.sin(a) * 0.78, -0.33 + Math.sin(a) * 0.27], [0.16, 0.16, 0.1]); }
  P(head, 'sph', C, [0, 0, 0.25], [1.05, 0.9, 1.0]);
  P(head, 'cone', '#e8b36a', [0, -0.18, 0.78], [0.38, 0.4, 0.38], [Math.PI / 2, 0, 0]);
  for (const s of [1, -1]) P(head, 'cone', H, [s * 0.28, 0.5, 0.45], [0.16, 0.75, 0.16], [0.9, 0, -s * 0.15]);
  P(head, 'cone', H, [0, 0.12, 0.72], [0.13, 0.34, 0.13], [0.5, 0, 0]);
  face(head, { x: 0.27, y: 0.12, z: 0.62, r: 0.14, cy: -0.12 });
  const tl = tail(body, [0, 0, -1.15], C, 3, 0.5, 0.42, 0.18);
  return { root, pose(mode, t) {
    const run = mode === 'run', w = run ? 9 : 1.4;
    legs.forEach((l, i) => { l.rotation.x = run || mode === 'caught' ? Math.sin(t * w + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.6 : 0; });
    body.position.y = 1.35 + (run ? Math.abs(Math.sin(t * w)) * 0.1 : Math.sin(t * 1.3) * 0.02);
    head.rotation.x = run ? 0.25 : mode === 'idle' ? Math.sin(t * 0.8) * 0.08 : 0;
    body.rotation.z = mode === 'caught' ? Math.sin(t * 8) * 0.15 : 0;
    tl.forEach((s, i) => { s.rotation.y = Math.sin(t * 3 - i * 0.6) * 0.2; });
  } };
}

function stego() {
  const C = '#9b7fe0', B = '#efe6ff', PL = ['#ffb36b', '#ff8f6b'], root = new THREE.Group(), body = pivot(root, [0, 1.45, 0]);
  P(body, 'sph', C, [0, 0, 0], [1.8, 1.55, 2.7]);
  P(body, 'sph', B, [0, -0.32, 0.1], [1.4, 0.9, 2.1]);
  const plates = [];
  [[1.0, 0.5], [0.45, 0.68], [-0.1, 0.78], [-0.65, 0.68], [-1.1, 0.5]].forEach(([z, h], i) => {
    const pl = pivot(body, [0, 0.62 + h * 0.15, z * 0.95], [-z * 0.25, 0, 0]);
    P(pl, 'sph', PL[i % 2], [0, h * 0.42, 0], [0.16, h * 0.95, h * 0.72]);
    plates.push(pl);
  });
  const legs = [[0.55, 0.75], [-0.55, 0.75], [0.55, -0.75], [-0.55, -0.75]].map(([x, z]) => leg(body, [x, -0.5, z], C, 0.95, 0.42, '#7a5fc0'));
  const head = pivot(body, [0, -0.15, 1.45]);
  P(head, 'sph', C, [0, 0, 0], [0.7, 0.6, 0.85]);
  P(head, 'sph', B, [0, -0.12, 0.3], [0.5, 0.3, 0.42]);
  face(head, { x: 0.19, y: 0.1, z: 0.3, r: 0.12 });
  const tl = tail(body, [0, 0.05, -1.25], C, 3, 0.55, 0.45, -0.05);
  const tip = tl.at(-1);
  for (const [x, y] of [[0.25, 0.2], [-0.25, 0.2], [0.2, -0.05], [-0.2, -0.05]]) P(tip, 'cone', '#fff6dc', [x, y, -0.4], [0.12, 0.45, 0.12], [0, 0, Math.sign(x) * -1.1]);
  return { root, pose(mode, t) {
    const run = mode === 'run', w = run ? 8 : 1.3;
    legs.forEach((l, i) => { l.rotation.x = run || mode === 'caught' ? Math.sin(t * w + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 : 0; });
    body.position.y = 1.45 + (run ? Math.abs(Math.sin(t * w)) * 0.1 : Math.sin(t * 1.2) * 0.02);
    // 꼬리 들기(게임에서 꼬리 든 순간만 맞는다): mode 'tail'
    tl.forEach((s, i) => { s.rotation.x = mode === 'tail' ? -0.35 : 0.0; s.rotation.y = Math.sin(t * (mode === 'tail' ? 6 : 2) - i * 0.6) * 0.25; });
    plates.forEach((p, i) => { p.scale.y = 1 + (mode === 'tail' ? Math.sin(t * 10 + i) * 0.06 : 0); });
    body.rotation.z = mode === 'caught' ? Math.sin(t * 8) * 0.15 : 0;
  } };
}

// 익룡(비행기 판의 상대): 날개를 퍼덕이며 난다
function ptero(variant = 'mid') {
  const tone = { mid: ['#5fb6e8', '#e4f6ff', '#ffb04a'], small: ['#7fd0a0', '#eafff2', '#ff6b8b'], big: ['#e8708a', '#ffe8ee', '#ffd23f'] }[variant];
  const [C, B, K] = tone, root = new THREE.Group(), body = pivot(root, [0, 0, 0]);
  P(body, 'sph', C, [0, 0, 0], [0.7, 0.62, 1.2]);
  P(body, 'sph', B, [0, -0.14, 0.1], [0.5, 0.4, 0.9]);
  const head = pivot(body, [0, 0.28, 0.62]);
  P(head, 'sph', C, [0, 0, 0], [0.62, 0.56, 0.62]);
  P(head, 'cone', K, [0, -0.04, 0.55], [0.22, 0.65, 0.18], [Math.PI / 2, 0, 0]);
  P(head, 'cone', C, [0, 0.25, -0.38], [0.16, 0.7, 0.16], [-2.1, 0, 0]);
  face(head, { x: 0.18, y: 0.1, z: 0.22, r: 0.12, cy: -0.06 });
  const wings = [1, -1].map(s => {
    const w = pivot(body, [s * 0.3, 0.12, 0.05]);
    P(w, 'rbox', C, [s * 0.75, 0, 0], [1.5, 0.08, 0.7]);
    const tip = pivot(w, [s * 1.45, 0, 0]);
    P(tip, 'rbox', B, [s * 0.55, 0, -0.08], [1.1, 0.07, 0.5]);
    return { w, tip };
  });
  for (const s of [1, -1]) P(body, 'sph', K, [s * 0.15, -0.38, -0.25], [0.16, 0.12, 0.24]);
  root.scale.setScalar(variant === 'big' ? 1.35 : variant === 'small' ? 0.8 : 1);
  return { root, pose(mode, t) {
    const caught = mode === 'caught', w = caught ? 16 : 7;
    wings.forEach(({ w: wing, tip }, i) => { const s = i ? -1 : 1, a = Math.sin(t * w) * (caught ? 0.5 : 0.65); wing.rotation.z = s * a; tip.rotation.z = s * a * 0.6; });
    body.position.y = Math.sin(t * w) * -0.12;
    head.rotation.x = Math.sin(t * 2) * 0.1;
    body.rotation.z = caught ? Math.sin(t * 9) * 0.3 : 0;
  } };
}

// ---------------- 거품·트레일러·아이 비행기 ----------------
// 잡힌 공룡을 감싸는 물방울 거품(반지름 1)
function bubble() {
  const root = new THREE.Group();
  P(root, 'sph', '#bfeaff', [0, 0, 0], [2, 2, 2], [0, 0, 0], 'b');
  P(root, 'sph', '#ffffff', [-0.45, 0.55, 0.55], [0.32, 0.2, 0.12], [0, 0, 0.6], 's');
  P(root, 'sph', '#ffffff', [-0.2, 0.75, 0.45], [0.12, 0.08, 0.06], [0, 0, 0.6], 's');
  return { root, pose(mode, t) { const k = 1 + Math.sin(t * 6) * 0.04; root.scale.set(k, 2 - k, k); } };
}

// 우리 차가 끄는 낮은 짐칸 트레일러: 잡은 공룡이 여기 탄다. 지붕·높은 창살을 뺐다(10/31: 우리 차를 가렸다)
function trailer() {
  const root = new THREE.Group(), R = '#e94b3c', Y = '#ffd23f';
  P(root, 'rbox', R, [0, 0.62, 0], [2.3, 0.36, 3.2], [0, 0, 0], 's');
  for (const x of [-1.05, 1.05]) for (const z of [-0.9, 0.9]) P(root, 'cyl', '#2b2b2b', [x, 0.38, z], [0.62, 0.3, 0.62], [0, 0, Math.PI / 2]);
  for (const x of [-1.08, 1.08]) for (let z = -1.4; z <= 1.41; z += 0.7) P(root, 'cyl', Y, [x, 1.05, z], [0.08, 0.55, 0.08]);
  for (const x of [-1.08, 1.08]) P(root, 'rbox', Y, [x, 1.32, 0], [0.12, 0.1, 3.0], [0, 0, 0], 's');
  for (const z of [-1.55, 1.55]) P(root, 'rbox', Y, [0, 1.32, z], [2.2, 0.1, 0.12], [0, 0, 0], 's');
  P(root, 'cyl', '#5b6275', [0, 0.6, 2.1], [0.12, 1.2, 0.12], [Math.PI / 2, 0, 0]);
  return { root, pose() {} };
}

// 아이 비행기(비행기 판): 노란 장난감 프로펠러기 + 물풍선 대포
function kidPlane() {
  const root = new THREE.Group(), Y = '#ffd23f', B = '#2a93d5', body = pivot(root, [0, 0, 0]);
  P(body, 'cap', Y, [0, 0, 0], [0.75, 1.0, 0.75], [Math.PI / 2, 0, 0], 's');
  P(body, 'sph', '#ffffff', [0, 0, 1.0], [0.62, 0.62, 0.5], [0, 0, 0], 's');
  P(body, 'rbox', B, [0, -0.05, 0.15], [4.2, 0.14, 0.95], [0, 0, 0], 's');
  P(body, 'rbox', B, [0, 0.1, -0.95], [1.6, 0.1, 0.5], [0, 0, 0], 's');
  P(body, 'rbox', B, [0, 0.42, -0.95], [0.1, 0.7, 0.5], [0, 0, 0], 's');
  P(body, 'sph', '#bfe6ff', [0, 0.38, 0.25], [0.5, 0.42, 0.6], [0, 0, 0], 'g');
  P(body, 'cyl', '#4aa3df', [0, 0.55, -0.2], [0.24, 0.9, 0.24], [Math.PI / 2, 0, 0]);
  const prop = pivot(body, [0, 0, 1.28]);
  P(prop, 'rbox', '#5b6275', [0, 0, 0], [1.6, 0.16, 0.06]);
  P(prop, 'sph', '#e94b3c', [0, 0, 0.05], [0.24, 0.24, 0.24]);
  return { root, pose(mode, t) { prop.rotation.z = t * 40; body.rotation.z = Math.sin(t * 1.5) * 0.06; body.position.y = Math.sin(t * 2) * 0.08; } };
}

export const KINDS = {
  'raptor-small': { name: '꼬마 랩터', make: () => raptor('small'), h: 1.7 },
  'raptor': { name: '랩터', make: () => raptor('mid'), h: 2.2 },
  'raptor-big': { name: '큰 랩터', make: () => raptor('big'), h: 3.0 },
  'bronto': { name: '브론토', make: bronto, h: 7 },
  'trike': { name: '트리케라', make: trike, h: 3.6 },
  'stego': { name: '스테고', make: stego, h: 3.8 },
  'ptero-small': { name: '꼬마 익룡', make: () => ptero('small'), h: 1 },
  'ptero': { name: '익룡', make: () => ptero('mid'), h: 1.3 },
  'ptero-big': { name: '큰 익룡', make: () => ptero('big'), h: 1.7 },
  'bubble': { name: '물방울 거품', make: bubble, h: 2 },
  'trailer': { name: '공룡 트레일러', make: trailer, h: 1.4 },
  'kid-plane': { name: '아이 비행기', make: kidPlane, h: 1.5 },
};
export function make(kind) { return KINDS[kind].make(); }
