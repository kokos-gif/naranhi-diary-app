// UFO 놀이 탈것 (2026-11-11, r2 = 비행기 다시 만듦)
//   우리 차 = 둥근 소형 전기 SUV(앞 빛줄 · 지붕 짐함 · 두 가지 색) — 집게선이 지붕 짐함을 노린다.
//   주인공 비행기 한 대(r2 에서 도우미 비행기를 뺐다). 부품 수보다 큰 형태 · 연결 · 재질을 먼저 잡았다:
//     몸통은 옆 윤곽 하나로(엔진에서 굵고 → 조종석 → 꼬리로 가늘게) · 주 날개는 뿌리가 넓고 끝이 좁은 사다리꼴에 위로 살짝 꺾임 + 뿌리 덮개 ·
//     금속 엔진 고리 · 조종석 테두리 · 꼬리날개와 따로 움직이는 방향타 · 고무 바퀴. 색은 주 색(노랑) 하나 + 보조 둘(남색 · 산호) · 날개 위 작은 별 표식.
// 전부 코드로 만든다(내려받는 모델 없음). 앞 = +z, 바닥 = y 0. 실차 · 항공사 표식은 쓰지 않는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...o });
const glow = (color, k = 1.6) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
const rbox = (w, h, d, r, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.max(0.005, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)));
function put(parent, geo, m, p = [0, 0, 0], r = [0, 0, 0], s = null) {
  const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); if (s) o.scale.set(...s);
  o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}

// 우리 차 색 두 가지(시작 화면에서 고른다 · 'ufo-car' 에 기억)
export const CAR_PAINTS = {
  mint: { name: '민트', body: '#4fcfb4', roof: '#f6f3ea', trim: '#26323f', box: '#ffd23f' },
  sunset: { name: '노을', body: '#ff8a5c', roof: '#fff6ea', trim: '#2f2c46', box: '#5ec8ff' },
};

export function makeFamilyEV(paint = 'mint') {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const M = { body: mat('#fff', { roughness: 0.3, metalness: 0.2 }), roof: mat('#fff', { roughness: 0.35 }), trim: mat('#fff', { roughness: 0.75 }), box: mat('#fff', { roughness: 0.35 }) };
  const glass = mat('#1b2838', { roughness: 0.06, metalness: 0.4 }), tire = mat('#1f2228', { roughness: 0.92 }), hub = mat('#dfe5ec', { roughness: 0.25, metalness: 0.7 });
  const lamp = glow('#e6f7ff', 2.4), tail = glow('#ff3b4e', 1.8);
  // 몸통: 진한 바닥 띠 위에 낮고 둥근 몸통 · 살짝 기운 보닛
  put(g, rbox(2.06, 0.34, 4.32, 0.14), M.trim, [0, 0.5, 0]);
  put(g, rbox(2.0, 0.78, 4.2, 0.36, 4), M.body, [0, 0.96, 0]);
  put(g, rbox(1.9, 0.46, 1.2, 0.28, 4), M.body, [0, 1.12, 1.36], [0.2, 0, 0]);
  // 실내: 둥근 유리 집 + 다른 색 지붕(두 가지 색) · 창 사이 기둥
  put(g, rbox(1.8, 0.66, 2.55, 0.3, 4), glass, [0, 1.62, -0.35]);
  put(g, rbox(1.88, 0.14, 2.45, 0.07), M.roof, [0, 1.98, -0.38]);
  for (const z of [0.62, -0.4, -1.5]) put(g, new THREE.BoxGeometry(1.83, 0.62, 0.12), M.roof, [0, 1.63, z]);
  // 앞: 가로로 길게 이어진 빛줄 · 뒤: 빨간 등 줄 · 옆 거울
  put(g, rbox(1.76, 0.09, 0.08, 0.04), lamp, [0, 1.17, 2.1]);
  put(g, rbox(0.5, 0.12, 0.06, 0.04), lamp, [0, 0.62, 2.16]);
  put(g, rbox(1.76, 0.1, 0.08, 0.04), tail, [0, 1.12, -2.1]);
  for (const sx of [-1, 1]) put(g, rbox(0.24, 0.14, 0.3, 0.05), M.body, [sx * 1.09, 1.44, 0.66]);
  // 바퀴 4개(굴러간다)
  const wheels = [];
  for (const [x, z] of [[-0.92, 1.36], [0.92, 1.36], [-0.92, -1.36], [0.92, -1.36]]) {
    const w = new THREE.Group(); w.position.set(x, 0.44, z); g.add(w); wheels.push(w);
    put(w, new THREE.CylinderGeometry(0.44, 0.44, 0.34, 22), tire, [0, 0, 0], [0, 0, Math.PI / 2]);
    put(w, new THREE.CylinderGeometry(0.27, 0.27, 0.36, 5), hub, [0, 0, 0], [0, 0, Math.PI / 2]);
  }
  // 지붕 가로대 · 지붕 짐함(집게선이 노리는 것. 들리면 위로 떠오른다)
  for (const x of [-0.7, 0.7]) put(g, rbox(0.08, 0.08, 2.3, 0.03), M.trim, [x, 2.08, -0.38]);
  const BOX_Y = 2.12, box = new THREE.Group(); box.position.set(0, BOX_Y, -0.4); g.add(box);
  put(box, rbox(1.3, 0.46, 1.95, 0.2, 4), M.box, [0, 0.23, 0]);
  for (const z of [0.5, -0.5]) put(box, new THREE.BoxGeometry(1.33, 0.07, 0.2), M.trim, [0, 0.32, z]);
  function setPaint(name) { const p = CAR_PAINTS[name] ?? CAR_PAINTS.mint; M.body.color.set(p.body); M.roof.color.set(p.roof); M.trim.color.set(p.trim); M.box.color.set(p.box); }
  setPaint(paint);
  return { root, box, BOX_Y, size: new THREE.Vector3(2.0, 2.6, 4.3), setPaint, roll(d) { for (const w of wheels) w.rotation.x += d / 0.44; } };
}

// ── 주인공 비행기 ──
export const PLANE_PAINT = { body: '#ffc93c', trim: '#24345c', accent: '#ff7a6b', scarf: '#ffffff' };
// 위에서 본 평면 모양(x = 옆, 둘째 값 = 앞)을 두께만큼 세운 판. 가운데가 y 0
function plan(pts, depth, bevel = 0.03) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, depth / 2, 0);
}
// 옆에서 본 모양(첫째 값 = 앞, 둘째 값 = 위)을 두께만큼 세운 판(꼬리 수직 날개 · 방향타)
function side(pts, depth, bevel = 0.025) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 }).rotateY(-Math.PI / 2).translate(depth / 2, 0, 0);
}
function starPlate(r = 0.2) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  s.closePath(); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
}

// update(t, pose) — t = 벽시계 초(프로펠러 · 목도리), pose = { rudder: 방향타 각, speed: 움직이는 빠르기 m/s }
export function makePlane(p = PLANE_PAINT) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const paint = mat(p.body, { roughness: 0.3, metalness: 0.08 }), trim = mat(p.trim, { roughness: 0.38, metalness: 0.15 }), accent = mat(p.accent, { roughness: 0.4 });
  const metal = mat('#c9d2de', { roughness: 0.22, metalness: 0.85 }), rubber = mat('#20232a', { roughness: 0.95 }), dark = mat('#2b3040', { roughness: 0.6 });
  const skin = mat('#ffd9b8', { roughness: 0.7 }), cloth = mat(p.scarf, { roughness: 0.92 }), glass = mat('#bfe6ff', { roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.5 });
  // 몸통: 엔진 쪽이 굵고 꼬리로 갈수록 가늘어지는 옆 윤곽 하나
  const fus = new THREE.LatheGeometry([[0.001, 1.16], [0.36, 1.1], [0.5, 0.94], [0.56, 0.55], [0.55, 0.1], [0.47, -0.45], [0.33, -1.0], [0.19, -1.48], [0.1, -1.72], [0.001, -1.76]].map(([r, y]) => new THREE.Vector2(r, y)), 30).rotateX(Math.PI / 2);
  put(g, fus, paint, [0, 0, 0], [0, 0, 0], [1, 0.94, 1]);
  put(g, new THREE.CylinderGeometry(0.535, 0.56, 0.26, 30, 1, true).rotateX(Math.PI / 2), trim, [0, 0, 0.8]);   // 엔진 덮개 띠(남색)
  put(g, new THREE.TorusGeometry(0.47, 0.065, 10, 30), metal, [0, 0, 1.03]);                                     // 금속 고리
  for (const sx of [-1, 1]) put(g, new THREE.CylinderGeometry(0.05, 0.06, 0.26, 8).rotateX(Math.PI / 2), metal, [sx * 0.5, -0.16, 0.5], [0, sx * 0.25, 0]);   // 배기구
  put(g, rbox(0.08, 0.04, 1.9, 0.02), trim, [0, 0.47, -0.55], [0.12, 0, 0]);                                    // 등 줄
  // 코(스피너) · 두 날 프로펠러 + 돌 때 보이는 둥근 판
  put(g, new THREE.ConeGeometry(0.19, 0.34, 18).rotateX(Math.PI / 2), accent, [0, 0, 1.3]);
  const prop = new THREE.Group(); prop.position.set(0, 0, 1.2); g.add(prop);
  const blade = rbox(0.15, 0.8, 0.035, 0.02).translate(0, 0.41, 0);
  for (let i = 0; i < 2; i++) put(prop, blade, dark, [0, 0, 0], [0, 0, i * Math.PI]);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.84, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); disc.position.set(0, 0, 1.23); g.add(disc);
  // 주 날개: 뿌리 넓고 끝 좁은 사다리꼴 · 위로 살짝 꺾임 · 날개 끝 산호색 · 항법등(왼쪽 = 빨강 · 오른쪽 = 초록. 앞 = +z 이면 +x 가 왼쪽) · 별 표식
  const half = plan([[0.28, 0.44], [1.72, 0.22], [1.98, 0.1], [2.02, -0.04], [1.9, -0.13], [1.62, -0.16], [0.28, -0.42]], 0.07, 0.035);
  const tipCap = plan([[1.72, 0.22], [1.98, 0.1], [2.02, -0.04], [1.9, -0.13], [1.62, -0.16]], 0.075, 0.035);
  for (const sx of [1, -1]) {
    const w = new THREE.Group(); w.position.set(0, -0.2, 0.12); w.rotation.z = sx * 0.11; w.scale.x = sx; g.add(w);
    put(w, half, paint); put(w, tipCap, accent, [0, 0.004, 0]);
    put(w, new THREE.SphereGeometry(0.06, 10, 8), glow(sx > 0 ? '#ff4d5e' : '#4dff88', 1.6), [2.03, 0.02, 0.0]);
    const st = new THREE.Mesh(starPlate(0.19), trim); st.position.set(1.25, 0.075, 0.04); w.add(st);
  }
  put(g, new THREE.SphereGeometry(1, 24, 14), paint, [0, -0.2, 0.08], [0, 0, 0], [0.62, 0.2, 0.62]);   // 날개 뿌리 덮개(몸통과 날개를 잇는다)
  // 꼬리: 수평 꼬리날개(작은 사다리꼴) · 수직 꼬리 · 따로 움직이는 방향타
  const tailH = plan([[0.08, 0.24], [0.74, 0.06], [0.8, -0.1], [0.08, -0.2]], 0.05, 0.025);
  for (const sx of [1, -1]) { const t = put(g, tailH, paint, [0, 0.06, -1.42]); t.scale.x = sx; }
  put(g, side([[-1.18, 0.1], [-1.62, 0.1], [-1.7, 0.76], [-1.46, 0.74]], 0.06), paint);
  const rudder = new THREE.Group(); rudder.position.set(0, 0, -1.66); g.add(rudder);
  put(rudder, side([[0.0, 0.1], [-0.2, 0.1], [-0.2, 0.66], [-0.04, 0.72]], 0.055), accent);
  // 조종석: 테두리 · 앞 유리 · 조종사(얼굴 · 헬멧 · 고글 · 펄럭이는 목도리)
  put(g, new THREE.TorusGeometry(0.33, 0.055, 8, 28), trim, [0, 0.47, 0.1], [Math.PI / 2, 0, 0], [1, 1.3, 1]);
  put(g, new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), glass, [0, 0.36, 0.42], [0.95, 0, 0], [1, 1, 0.6]);
  put(g, new THREE.SphereGeometry(0.25, 16, 12), skin, [0, 0.66, 0.04]);
  put(g, new THREE.SphereGeometry(0.272, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), accent, [0, 0.7, 0.02]);
  for (const sx of [-1, 1]) put(g, new THREE.TorusGeometry(0.085, 0.028, 6, 14), dark, [sx * 0.095, 0.73, 0.25]);
  put(g, new THREE.TorusGeometry(0.065, 0.016, 5, 12, Math.PI), dark, [0, 0.58, 0.27], [0, 0, Math.PI]);
  const scarf = put(g, rbox(0.13, 0.04, 0.6, 0.02), cloth, [0.12, 0.5, -0.38]);
  // 바퀴: 금속 다리 + 고무 바퀴 둘 · 꼬리 바퀴
  for (const sx of [-1, 1]) {
    put(g, new THREE.CylinderGeometry(0.035, 0.035, 0.46, 8), metal, [sx * 0.42, -0.5, 0.42], [0, 0, sx * 0.18]);
    put(g, new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16).rotateZ(Math.PI / 2), rubber, [sx * 0.47, -0.76, 0.42]);
    put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.11, 10).rotateZ(Math.PI / 2), metal, [sx * 0.47, -0.76, 0.42]);
  }
  put(g, new THREE.SphereGeometry(0.06, 8, 6), rubber, [0, -0.12, -1.55]);
  return {
    root,
    update(t, pose = {}) {
      prop.rotation.z = t * 40;
      const sp = Math.min(1, (pose.speed ?? 0) / 12);
      scarf.rotation.y = Math.sin(t * 9) * (0.15 + sp * 0.25); scarf.rotation.x = Math.sin(t * 7) * 0.08;
      rudder.rotation.y = pose.rudder ?? 0;
    },
  };
}
