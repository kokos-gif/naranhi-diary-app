// 고속도로 무대 (UFO 놀이, 2026-11-11 · r2): 기록의 길을 따라 3차로 고속도로 · 가드레일 · 방음벽 · 가을 논밭 · 언덕 ·
// 구역마다 다른 장면(r2): 출발 동네(가게 · 정류장 · 화분) → 열린 길(들판 · 작은 마을) → 강 다리 → 휴게소(벤치 · 파라솔) → 도착 동네(높은 건물 · 시계탑 · 분수 · 큰 산).
// 색이 돌아오는 연출(r2): 동네 · 마을 건물과 소품은 아래쪽만 색이 든 절제된 색으로 시작하고, 가까이서 UFO 를 돌려보내면 그 자리부터 퍼지며 색이 차오른다(bloom).
//   이것은 놀이 연출(sceneEffects)이다. 여행 기록(관측 사실)에 넣지 않는다. 다리 · 마을 · 산도 무대 연출이지 실제 경유 기록이 아니다.
// 전부 코드로 만든다(내려받는 3D 자산 없음). 건물 · 나무 · 소품은 도시 키트(v2/src/kit.js)를 가져다 쓴다(고치지 않는다). 키트의 instanced() 는
// 받은 모양에 속성을 붙이므로 묶음마다 새 모양을 만든다(같은 모양을 두 묶음에 쓰지 않는다).
// 자리는 기록 id 시드 난수 → 같은 기록 = 같은 무대. 전체 길이가 1.2km 남짓이라 덩어리로 나누지 않는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rngFrom } from '../../src/level.js';
import { building, lamp, tree, bench, planter, busStop, fountain, clockTower, umbrella, cityMaterial, instanced, setPaint } from '../../v2/src/kit.js';
import { signTexture, makeGantry } from '../../src/gfx/props.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ROAD = 8.6, SHOULDER = 9.6, RAIL = 9.3;   // 아스팔트 끝 · 갓길 끝 · 가드레일(우리 차 기준 옆 거리 m)
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 2, Math.max(0.005, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)));
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });

// 글자 판(휴게소 안내 · 터널 이름 · 도착 문)
function textTex(text, sub, { w = 1024, h = 256, bg = '#11704a', fg = '#ffffff' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 28); x.fill();
  x.strokeStyle = fg; x.lineWidth = 8; x.beginPath(); x.roundRect(18, 18, w - 36, h - 36, 20); x.stroke();
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `900 ${Math.round(sub ? h * 0.4 : h * 0.52)}px "Pretendard", "Malgun Gothic", sans-serif`; x.fillText(text, w / 2, sub ? h * 0.4 : h / 2);
  if (sub) { x.font = `700 ${Math.round(h * 0.2)}px "Pretendard", "Malgun Gothic", sans-serif`; x.fillText(sub, w / 2, h * 0.76); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// P(s, u, y, out) = 길 위 좌표 → 세계 좌표 · head(s) = 진행 방향 · Lm = 길 길이 · tunnels [[s1, s2]] · rests [s] · bridge [s1, s2] | null · endS = 도착 자리
export function buildHighway({ P, head, Lm, tunnels, rests, bridge, endS, seed, dest, km, road }) {
  const group = new THREE.Group(), rng = rngFrom('ufo-stage-' + seed), v = new THREE.Vector3();
  const inTun = (s, pad = 0) => tunnels.some(([a, b]) => s > a - pad && s < b + pad);
  const nearRest = (s, pad = 60) => rests.some(r => Math.abs(s - r) < pad);
  const onBridge = (s, pad = 0) => !!bridge && s > bridge[0] - pad && s < bridge[1] + pad;
  const bridgeK = s => (bridge ? ss(bridge[0] - 36, bridge[0] - 4, s) * (1 - ss(bridge[1] + 4, bridge[1] + 36, s)) : 0);
  const town = s => s < 190 || Math.abs(s - endS) < 150;
  const S_MIN = -140, S_MAX = Lm + 280, add = (o, cast = true) => { o.castShadow = cast; o.receiveShadow = true; group.add(o); return o; };
  const face = (s, u) => head(s) + Math.sign(u) * Math.PI / 2;   // 길가 물건의 앞(+z)이 길을 보게

  // ── 땅: 길(±9.6m)은 평평 → 논밭 → 둔덕 → 먼 산. 다리 구간은 강 골짜기로 내려간다 ──
  const UU = [-240, -120, -60, -32, -16, -12, -SHOULDER, -ROAD, 0, ROAD, SHOULDER, 12, 16, 32, 60, 120, 240];
  const H0 = [34, 14, 3.2, 0.5, 0.15, 0.05, 0, 0, 0, 0, 0, 0.05, 0.15, 0.5, 3.2, 14, 34];
  const heightAt = (s, u) => {
    const a = Math.abs(u); let h = 34;
    for (let i = 8; i < UU.length - 1; i++) if (a <= UU[i + 1]) { h = H0[i] + (H0[i + 1] - H0[i]) * ((a - UU[i]) / (UU[i + 1] - UU[i])); break; }
    if (a > 32) h += Math.sin(s * 0.031 + u * 0.05) * 1.2 * Math.min(1, (a - 32) / 30) + Math.sin(s * 0.009 + u * 0.017) * 4 * Math.min(1, (a - 32) / 80);
    const k = bridgeK(s);
    if (k > 0 && a > SHOULDER) h = h * (1 - k) + (a < 110 ? -7 : h) * k;
    return h;
  };
  const FIELDS = ['#d9b85e', '#7fb058', '#a8855a', '#9fc56a', '#c9a24e'], CC = new THREE.Color();
  const colorAt = (s, u) => {
    const a = Math.abs(u);
    if (a <= ROAD) return CC.set('#555a64').multiplyScalar(0.96 + 0.06 * Math.sin(s * 0.9 + u * 2));
    if (a <= SHOULDER) return CC.set('#868b94');
    if (bridgeK(s) > 0.5) return CC.set(a < 12 ? '#a7a59f' : '#cdbd8e');
    if (u > 0 && nearRest(s, 52) && a < 50) return CC.set('#676c75');
    if (a <= 16) return CC.set('#7aa85a');
    if (a <= 60) return CC.set(FIELDS[(Math.floor((s + 400) / 52) * 7 + (u > 0 ? 3 : 0) + Math.floor(a / 22)) % 5]);
    return CC.set(a <= 120 ? '#5e8c4e' : '#4f7a45');
  };
  {
    const STEP = 4, n = Math.ceil((S_MAX - S_MIN) / STEP) + 1, pos = [], col = [], idx = [];
    for (let i = 0; i < n; i++) {
      const s = S_MIN + i * STEP;
      for (const u of UU) { P(s, u, heightAt(s, u), v); pos.push(v.x, v.y, v.z); const c = colorAt(s, u); col.push(c.r, c.g, c.b); }
      if (i) for (let j = 0; j < UU.length - 1; j++) { const a = (i - 1) * UU.length + j, b = i * UU.length + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(new THREE.Mesh(g, std('#ffffff', { vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })), false);
  }
  // 띠 만들기: 길을 따라 (u, y) 두 점 사이를 잇는 면. 끊을 곳(skip)은 건너뛴다
  const ribbon = (list, s0, s1, step, pts, skip = () => false) => {
    for (let s = s0; s < s1; s += step) {
      if (skip(s)) continue;
      const q = [];
      for (const [u, y] of pts) { P(s, u, y, v); q.push(v.x, v.y, v.z); }
      for (const [u, y] of pts) { P(s + step + 0.02, u, y, v); q.push(v.x, v.y, v.z); }
      const n = pts.length;
      for (let j = 0; j < n - 1; j++) for (const k of [j, j + 1, n + j, n + j, j + 1, n + j + 1]) list.push(q[k * 3], q[k * 3 + 1], q[k * 3 + 2]);
    }
  };
  const meshOf = (list, m, cast = false) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); return add(new THREE.Mesh(g, m), cast); };
  // ── 차선: 흰 점선(±1.8) · 오른쪽 흰 실선 · 왼쪽 노란 실선(±5.6) ──
  {
    const W = [], Y = [];
    for (let s = S_MIN; s < S_MAX; s += 14) for (const u of [-1.8, 1.8]) ribbon(W, s, s + 6, 6, [[u - 0.08, 0.03], [u + 0.08, 0.03]]);
    ribbon(W, S_MIN, S_MAX, 4, [[5.52, 0.03], [5.68, 0.03]]); ribbon(Y, S_MIN, S_MAX, 4, [[-5.68, 0.03], [-5.52, 0.03]]);
    meshOf(W, std('#f2f2ec', { roughness: 0.5, side: THREE.DoubleSide, emissive: '#f2f2ec', emissiveIntensity: 0.06 }));
    meshOf(Y, std('#ffc83d', { roughness: 0.5, side: THREE.DoubleSide, emissive: '#ffc83d', emissiveIntensity: 0.08 }));
  }
  // ── 가드레일(띠 + 기둥). 터널 안은 벽이라 뺀다 ──
  {
    const R = [], posts = [];
    for (const sd of [-1, 1]) ribbon(R, S_MIN, S_MAX, 4, [[sd * RAIL, 0.48], [sd * RAIL, 0.86]], s => inTun(s, 2));
    meshOf(R, std('#d5dbe2', { roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide }), true);
    for (let s = S_MIN; s < S_MAX; s += 4) if (!inTun(s, 2)) for (const sd of [-1, 1]) posts.push([s, sd * (RAIL + 0.12)]);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), std('#8d96a3', { metalness: 0.4, roughness: 0.5 }), posts.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
    posts.forEach(([s, u], i) => { P(s, u, 0.45, v); im.setMatrixAt(i, M.compose(v, Q.setFromEuler(E.set(0, head(s), 0)), S1)); });
    add(im);
  }
  // ── 방음벽(반투명 푸른 판): 길 가운데쯤 두 토막 · 기록 시드로 자리를 정한다 ──
  {
    const spans = [];
    for (let k = 0; k < 6 && spans.length < 2; k++) {
      const s0 = 260 + rng() * Math.max(100, Lm - 620), sd = rng() < 0.5 ? -1 : 1;
      if (inTun(s0, 160) || onBridge(s0, 160) || nearRest(s0, 170) || town(s0) || town(s0 + 140)) continue;
      spans.push([s0, s0 + 110 + rng() * 60, sd]);
    }
    const pan = [], pst = [];
    for (const [a, b, sd] of spans) for (let s = a; s < b; s += 4) { pan.push([s + 2, sd * 11.6]); pst.push([s, sd * 11.6]); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = new THREE.Vector3(1, 1, 1);
    const ip = new THREE.InstancedMesh(new THREE.BoxGeometry(4.0, 4.2, 0.14), std('#9fd3ee', { transparent: true, opacity: 0.5, roughness: 0.15, metalness: 0.1, depthWrite: false }), Math.max(1, pan.length));
    pan.forEach(([s, u], i) => { P(s, u, 2.6, v); ip.setMatrixAt(i, M.compose(v, Q.setFromEuler(E.set(0, head(s), 0)), S1)); }); ip.count = pan.length;
    const io = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 5.0, 0.24), std('#3d6b5a', { roughness: 0.6 }), Math.max(1, pst.length));
    pst.forEach(([s, u], i) => { P(s, u, 2.5, v); io.setMatrixAt(i, M.compose(v, Q.setFromEuler(E.set(0, head(s), 0)), S1)); }); io.count = pst.length;
    add(ip, false); add(io);
  }
  // ── 멀리 있는 둥근 언덕(낮은 산) ──
  {
    const hill = std('#6f9a58', { flatShading: true, roughness: 1 });
    for (let s = S_MIN; s < S_MAX; s += 70 + rng() * 60) for (const sd of [-1, 1]) {
      if (rng() < 0.35) continue;
      const u = sd * (90 + rng() * 110), h = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), hill);
      P(s, u, heightAt(s, u) - 6, v); h.position.copy(v); h.scale.set(30 + rng() * 40, 14 + rng() * 22, 30 + rng() * 40); h.rotation.y = rng() * 3; add(h, false);
    }
  }
  // ── 나무 · 동네 · 마을 · 소품: 도시 키트 ──
  // 색이 돌아오는 묶음: it.p = 지금 칠한 정도 · it.goal = 목표 · it.wait = 퍼지기까지 남은 초. ps · pu = 길 좌표(앞 거리 · 옆 거리)
  const cityMat = cityMaterial(), blooms = [], DIM = 0.38;
  const at = (s, u, o = {}) => ({ x: P(s, u, 0, v).x, y: heightAt(s, u) - 0.1, z: v.z, ps: s, pu: u, ...o });
  const grow = (k, items, bloomable = true) => {
    if (!items.length) return null;
    const im = add(instanced(k.geo, items, cityMat, k.h));
    if (bloomable) { items.forEach(it => { it.p = it.paint; it.goal = it.paint; it.wait = 0; }); blooms.push(im); }
    return im;
  };
  const LEAF = ['#6fae5a', '#f2a03d', '#e2603f', '#f2cf4a', '#8cbf5a'], WALL = ['#fff3dc', '#f7e1c8', '#e6eef7', '#fde8e1', '#eef3e2'], ROOF = ['#e8684a', '#5a6fa8', '#3f8f6a', '#c9873f'];
  const pick = a => a[Math.floor(rng() * a.length)];
  // 열린 길의 작은 마을 자리(길 한쪽에 집 서너 채 + 나무). 터널 · 다리 · 휴게소 · 동네와 겹치지 않게
  const villages = [];
  for (let s = 300, k = 0; s < endS - 220; s += 150 + rng() * 90, k++) { if (inTun(s, 90) || onBridge(s, 110) || nearRest(s, 130) || town(s)) continue; villages.push([s, k % 2 ? 1 : -1]); }
  const nearVillage = (s, u) => villages.some(([vs, sd]) => Math.abs(s - vs) < 34 && Math.sign(u) === sd && Math.abs(u) < 64);
  {
    const kinds = [tree(0), tree(1), tree(2)], items = [[], [], []];
    for (let s = S_MIN; s < S_MAX; s += 8) for (const sd of [-1, 1]) {
      if (rng() > (town(s) ? 0.25 : 0.55)) continue;
      const u = sd * (17 + rng() * 32);
      if (inTun(s, 34) || onBridge(s, 50) || (sd > 0 && nearRest(s, 70)) || nearVillage(s, u)) continue;
      items[Math.floor(rng() * 3)].push(at(s, u, { ry: rng() * 6, s: 0.9 + rng() * 0.7, accent: pick(LEAF), paint: 1 }));
    }
    kinds.forEach((k, i) => grow(k, items[i], false));
    // 출발 동네(중간 높이 가게 거리) · 도착 동네(더 높고 촘촘한 건물)
    const startK = [0, 1, 2, 3].map(i => building({ w: 8 + i * 1.6, floors: 2 + (i % 3), d: 9, shop: i % 2 === 0, style: i % 3 }));
    const endK = [0, 1, 2, 3].map(i => building({ w: 9 + i * 1.4, floors: 3 + (i % 3) + (i === 3 ? 2 : 0), d: 10, shop: true, style: (i + 1) % 3, roof: i === 1 ? 'mansard' : 'flat' }));
    const sItems = [[], [], [], []], eItems = [[], [], [], []];
    for (const [s0, s1, list, gap] of [[-130, 170, sItems, 18], [endS - 140, endS + 230, eItems, 14]]) for (let s = s0; s < s1; s += gap + rng() * 10) for (const sd of [-1, 1]) {
      if (rng() < 0.3 || inTun(s, 30)) continue;
      const u = sd * (24 + rng() * 18), i = Math.floor(rng() * 4);
      list[i].push(at(s, u, { y: heightAt(s, u) - 0.2, ry: face(s, u), wall: pick(WALL), roof: pick(ROOF), accent: '#ef476f', paint: DIM }));
    }
    startK.forEach((k, i) => grow(k, sItems[i])); endK.forEach((k, i) => grow(k, eItems[i]));
    // 작은 마을: 박공지붕 집 + 마당 나무
    const vK = [0, 1, 2].map(i => building({ w: 6 + i, floors: 1 + (i % 2), d: 7, shop: false, style: i, roof: 'gable' })), vItems = [[], [], []], vTrees = [];
    for (const [vs, sd] of villages) for (let j = 0; j < 4; j++) {
      const s = vs + (j - 1.5) * 12, u = sd * (26 + (j % 2) * 11 + rng() * 4);
      vItems[j % 3].push(at(s, u, { y: heightAt(s, u) - 0.2, ry: face(s, u) + (rng() - 0.5) * 0.3, wall: pick(WALL), roof: pick(ROOF), accent: '#2f8f6a', paint: DIM }));
      vTrees.push(at(s + 6, u + sd * 8, { ry: rng() * 6, s: 1 + rng() * 0.4, accent: pick(LEAF), paint: DIM }));
    }
    vK.forEach((k, i) => grow(k, vItems[i])); grow(tree(1), vTrees);
    // 동네 소품: 출발 = 정류장 · 벤치 · 화분 줄 / 도착 = 시계탑 · 분수 · 벤치 · 화분
    const pl = [], be = [], bs = [];
    for (let s = -90; s < 160; s += 24) for (const sd of [-1, 1]) if (!inTun(s, 20)) pl.push(at(s + (sd > 0 ? 12 : 0), sd * 11.4, { ry: head(s), wall: '#f7e1c8', accent: pick(['#ef476f', '#f2cf4a', '#8cbf5a']), paint: DIM }));
    for (let s = endS - 110; s < endS + 200; s += 22) for (const sd of [-1, 1]) if (!inTun(s, 20)) pl.push(at(s, sd * 11.4, { ry: head(s), wall: '#e6eef7', accent: pick(['#ef476f', '#f2cf4a', '#8cbf5a']), paint: DIM }));
    bs.push(at(56, 12.8, { ry: face(56, 12.8) + Math.PI, wall: '#5a6fa8', paint: DIM }));
    for (const [s, u] of [[44, 12.6], [70, -12.6], [endS + 52, 22], [endS + 70, 22], [endS + 61, 38]]) be.push(at(s, u, { ry: face(s, u) + Math.PI, paint: DIM }));
    grow(planter(), pl); grow(bench(), be); grow(busStop(), bs);
    grow(clockTower(), [at(endS + 30, -34, { ry: face(endS + 30, -34), wall: '#fff3dc', roof: '#5a6fa8', accent: '#f2cf4a', paint: DIM })]);
    grow(fountain(), [at(endS + 61, 30, { ry: head(endS + 61), wall: '#e6eef7', paint: DIM })]);
    const L = lamp(), litems = [];
    for (let s = S_MIN + 20; s < S_MAX; s += 46) { const sd = Math.round(s / 46) % 2 ? 1 : -1, u = sd * 10.3; if (inTun(s, 6)) continue; litems.push({ x: P(s, u, 0, v).x, y: 0, z: v.z, ry: face(s, u), s: 1.5 }); }
    add(instanced(L.geo, litems, cityMat, L.h));
  }
  // ── 도착 동네 뒤 큰 산 · 앞 작은 산(도착 도시를 떠올리게 하는 무대 연출) ──
  {
    const m = std('#5c8160', { flatShading: true, roughness: 1 });
    for (const [ds, u, sx, sy, sz] of [[150, -175, 95, 88, 70], [60, -150, 55, 46, 50], [260, 160, 80, 52, 60]]) {
      const h = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), m); P(endS + ds, u, -8, v); h.position.copy(v); h.scale.set(sx, sy, sz); h.rotation.y = ds * 0.01; add(h, false);
    }
  }
  // ── 고속도로 표지판(초록 문): 출발 앞 · 길 가운데. 노선 이름은 기록의 도로 이름에서 ──
  {
    const total = Math.max(1, Math.round(km)), roadName = /경부/.test(road ?? '') ? '경부선' : road ? String(road).replace(/고속도로$/, '선') : '고속도로';
    const spots = [[70, total]], mid = Lm * 0.47;
    if (!inTun(mid, 40) && !onBridge(mid, 40) && !nearRest(mid, 60)) spots.push([mid, Math.max(1, Math.round(total * 0.5))]);
    for (const [s, k] of spots) { const g = makeGantry(signTexture(roadName, dest, k)); P(s, 0, 0, v); g.position.copy(v); g.rotation.y = head(s); group.add(g); }
  }
  // ── 터널: 콘크리트 입구(아치 구멍이 뚫린 벽) · 안쪽 둥근 벽 · 천장 등 · 위를 덮는 산 ──
  const concrete = std('#cbc6ba', { roughness: 0.85 }), lightM = new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffd9a0', emissiveIntensity: 2.4 });
  tunnels.forEach(([a, b], ti) => {
    const ARCH = [[-9.9, 0], [-9.9, 4.6], [-8.6, 6.9], [-6, 8.5], [-3, 9.2], [0, 9.4], [3, 9.2], [6, 8.5], [8.6, 6.9], [9.9, 4.6], [9.9, 0]];
    { // 안쪽 벽: 아래는 어두운 띠, 벽은 밝은 타일, 천장은 회색
      const pos = [], col = [], c = new THREE.Color();
      ribbon(pos, a, b, 4, ARCH);
      for (let i = 0; i < pos.length; i += 3) { const y = pos[i + 1]; c.set(y < 1.2 ? '#6f6d68' : y < 5 ? '#ddd8cb' : '#8f8b84'); col.push(c.r, c.g, c.b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      add(new THREE.Mesh(g, std('#ffffff', { vertexColors: true, side: THREE.DoubleSide })), false);
    }
    { // 천장 등(양쪽 줄)
      const list = []; for (let s = a + 4; s < b - 2; s += 7) for (const sd of [-1, 1]) list.push([s, sd * 7.3]);
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.14, 1.7), lightM, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = new THREE.Vector3(1, 1, 1);
      list.forEach(([s, u], i) => { P(s, u, 7.5, v); im.setMatrixAt(i, M.compose(v, Q.setFromEuler(E.set(0, head(s), 0)), S1)); }); add(im, false);
    }
    { // 산: 양옆(입구 앞뒤로 비탈이 줄어든다) + 터널 위 지붕
      const side = [[9.9, 12.2], [12, 13], [16, 14], [22, 15], [40, 11], [70, 5], [100, 0]], M = [];
      const taper = s => (s < a ? ss(a - 34, a, s) : s > b ? 1 - ss(b, b + 34, s) : 1);
      for (const sd of [-1, 1]) for (let s = a - 36; s < b + 36; s += 6) {
        const q = [];
        for (const [u, y] of side) { P(s, sd * u, y * taper(s), v); q.push(v.x, v.y, v.z); }
        for (const [u, y] of side) { P(s + 6.02, sd * u, y * taper(s + 6), v); q.push(v.x, v.y, v.z); }
        const n = side.length; for (let j = 0; j < n - 1; j++) for (const k of [j, j + 1, n + j, n + j, j + 1, n + j + 1]) M.push(q[k * 3], q[k * 3 + 1], q[k * 3 + 2]);
      }
      ribbon(M, a, b, 6, [[-12, 13], [-6, 12.8], [0, 12.6], [6, 12.8], [12, 13]]);
      meshOf(M, std('#5e8f4a', { roughness: 1, side: THREE.DoubleSide }));
    }
    // 입구 벽 둘(들어가는 곳 · 나오는 곳): 아치 구멍이 뚫린 두꺼운 콘크리트 + 위 띠 + 이름 판
    const sh = new THREE.Shape(); sh.moveTo(-16.5, 0); sh.lineTo(16.5, 0); sh.lineTo(16.5, 13.5); sh.lineTo(-16.5, 13.5); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(-9.9, 0); hole.lineTo(-9.9, 4.6); hole.absellipse(0, 4.6, 9.9, 4.8, Math.PI, 0, true); hole.lineTo(9.9, 0); hole.closePath(); sh.holes.push(hole);
    const wallGeo = new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false, curveSegments: 20 }), plate = new THREE.MeshStandardMaterial({ map: textTex(`${ti + 1}번 터널`, null, { w: 512, h: 128, bg: '#2a5aa8' }), roughness: 0.6 });
    for (const [s, back] of [[a, true], [b, false]]) {
      const g = new THREE.Group(); P(s, 0, 0, v); g.position.copy(v); g.rotation.y = head(s); group.add(g);
      const w = new THREE.Mesh(wallGeo, concrete); w.position.z = back ? -1.4 : 0; w.castShadow = w.receiveShadow = true; g.add(w);
      const band = new THREE.Mesh(rbox(34, 0.8, 2.0, 0.2), std('#a9a497')); band.position.set(0, 13.6, back ? -0.7 : 0.7); g.add(band);
      if (back) { const p = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4), plate); p.position.set(0, 11.6, -1.45); p.rotation.y = Math.PI; g.add(p); }
    }
  });
  // ── 휴게소(오른쪽): 주차장 선 · 건물 · 충전 지붕 · 세워 둔 차 · 안내판 ──
  rests.forEach((r) => {
    const lines = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = new THREE.Vector3(1, 1, 1);
    for (const ds of [-18, 14]) for (let u = 18; u <= 44; u += 3.2) lines.push([r + ds, u]);
    const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.03, 5), std('#f2f2ec'), lines.length);
    lines.forEach(([s, u], i) => { P(s, u, 0.05, v); lm.setMatrixAt(i, M4.compose(v, Q.setFromEuler(E.set(0, head(s), 0)), S1)); }); add(lm, false);
    grow(building({ w: 26, floors: 2, d: 12, shop: true, style: 1 }), [at(r + 4, 50, { y: 0, ry: face(r + 4, 50), wall: '#fff1dc', roof: '#e8684a', accent: '#2f8f6a', paint: DIM })]);
    grow(bench(), [[r - 6, 40], [r + 14, 40], [r + 4, 37]].map(([s, u]) => at(s, u, { y: 0, ry: face(s, u) + Math.PI, paint: DIM })));
    grow(umbrella(), [[r - 2, 42], [r + 10, 42]].map(([s, u]) => at(s, u, { y: 0, ry: head(s), accent: '#ef476f', wall: '#ffffff', paint: DIM })));
    { // 충전 지붕(기둥 4 · 지붕 · 초록 충전기 3)
      const g = new THREE.Group(); P(r - 30, 26, 0, v); g.position.copy(v); g.rotation.y = head(r - 30); group.add(g);
      const roof = new THREE.Mesh(rbox(14, 0.5, 7, 0.2), std('#f4f4f0')); roof.position.y = 5.2; roof.castShadow = true; g.add(roof);
      const edge = new THREE.Mesh(rbox(14.2, 0.24, 7.2, 0.1), new THREE.MeshStandardMaterial({ color: '#3fd07f', emissive: '#3fd07f', emissiveIntensity: 0.8 })); edge.position.y = 4.9; g.add(edge);
      for (const [x, z] of [[-6.4, -3], [6.4, -3], [-6.4, 3], [6.4, 3]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5, 10), std('#9aa3b0')); p.position.set(x, 2.5, z); g.add(p); }
      for (const x of [-4, 0, 4]) { const c = new THREE.Mesh(rbox(0.7, 1.7, 0.5, 0.12), std('#2fb36a')); c.position.set(x, 0.85, 0); c.castShadow = true; g.add(c); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.35), new THREE.MeshStandardMaterial({ color: '#bff7ff', emissive: '#7fe8ff', emissiveIntensity: 1.2 })); sc.position.set(x, 1.3, 0.26); g.add(sc); }
    }
    { // 세워 둔 차
      const COLS = ['#e5484d', '#ffffff', '#3f7fe0', '#2b3040', '#ffd23f', '#9aa3b0', '#5fd48a'];
      for (let i = 0; i < 9; i++) {
        if (rng() < 0.3) continue;
        const ds = i < 5 ? -18 : 14, u = 19.6 + (i % 5) * 6.4, g = new THREE.Group(); P(r + ds, u, 0, v); g.position.copy(v); g.rotation.y = head(r + ds) + (rng() < 0.5 ? 0 : Math.PI); group.add(g);
        const b = new THREE.Mesh(rbox(1.9, 0.8, 4.2, 0.3), std(COLS[Math.floor(rng() * COLS.length)], { roughness: 0.35, metalness: 0.2 })); b.position.y = 0.7; b.castShadow = true; g.add(b);
        const c = new THREE.Mesh(rbox(1.7, 0.6, 2.2, 0.25), std('#1b2838', { roughness: 0.1, metalness: 0.3 })); c.position.set(0, 1.35, -0.3); g.add(c);
      }
    }
    { // 안내판(휴게소에 닿기 전에 보인다)
      const g = new THREE.Group(); P(r - 70, 12.2, 0, v); g.position.copy(v); g.rotation.y = head(r - 70); group.add(g);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 7, 10), std('#9aa3b0', { metalness: 0.5 })); pole.position.y = 3.5; g.add(pole);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshStandardMaterial({ map: textTex('휴게소', '쉬어 가요 · 체력 +35', { w: 1024, h: 256 }), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.1 }));
      board.position.set(0, 6.6, -0.12); board.rotation.y = Math.PI; g.add(board);
    }
  });
  // ── 강 다리(긴 직선): 물 · 다리 기둥 · 빨간 아치 · 다리 옆 두께 ──
  if (bridge) {
    const [b0, b1] = bridge, W = [];
    ribbon(W, b0 - 70, b1 + 70, 6, [[-220, -4.4], [-110, -4.4], [-12, -4.4], [12, -4.4], [110, -4.4], [220, -4.4]]);
    meshOf(W, std('#3d86c9', { roughness: 0.12, metalness: 0.25, side: THREE.DoubleSide }));
    const S = [];
    for (const sd of [-1, 1]) ribbon(S, b0 - 30, b1 + 30, 4, [[sd * 9.9, -1.6], [sd * 9.9, 0.25]]);
    meshOf(S, std('#b9b4a8', { side: THREE.DoubleSide }));
    const pier = std('#c6c0b3'), red = std('#e5484d', { roughness: 0.45, metalness: 0.3 });
    for (let s = b0; s <= b1; s += 22) for (const u of [-5, 5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 7, 14), pier); P(s, u, -3.6, v); p.position.copy(v); add(p); }
    const span = b1 - b0, n = Math.max(1, Math.round(span / 60)), L = span / n, hang = [];
    for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
      const pts = []; for (let k = 0; k <= 16; k++) { const s = b0 + i * L + (L * k) / 16; pts.push(P(s, sd * 10.1, 0.8 + Math.sin((Math.PI * k) / 16) * 9, new THREE.Vector3())); }
      add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.38, 8), red));
      for (let k = 2; k < 16; k += 2) hang.push([b0 + i * L + (L * k) / 16, sd * 10.1, 0.8 + Math.sin((Math.PI * k) / 16) * 9]);
    }
    hang.forEach(([s, u, h]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, h, 6), red); P(s, u, h / 2, v); c.position.copy(v); add(c, false); });
  }
  // ── 도착 문: 기둥 둘 + 글자 판 ──
  {
    const g = new THREE.Group(); P(endS, 0, 0, v); g.position.copy(v); g.rotation.y = head(endS); group.add(g);
    for (const x of [-11, 11]) { const p = new THREE.Mesh(rbox(1.6, 10, 1.6, 0.3), std('#ffd23f', { roughness: 0.5 })); p.position.set(x, 5, 0); p.castShadow = true; g.add(p); }
    const beam = new THREE.Mesh(rbox(24, 2.8, 1.0, 0.3), std('#ff6b4a')); beam.position.y = 10.4; beam.castShadow = true; g.add(beam);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.2), new THREE.MeshStandardMaterial({ map: textTex(`어서 오세요 · ${dest}`, null, { w: 1024, h: 160, bg: '#ff6b4a' }), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.12 }));
    board.position.set(0, 10.4, -0.52); board.rotation.y = Math.PI; g.add(board);
  }
  // 색이 돌아온다: s0 = 길 위 자리 · side = 옆(+1 오른쪽 · −1 왼쪽 · 0 양쪽) · reach = 퍼지는 거리(m). 바뀐 개수를 돌려준다
  function bloom(s0, side = 0, reach = 70) {
    let n = 0;
    for (const im of blooms) for (const it of im.userData.items) {
      if (it.goal >= 1) continue;
      const d = Math.abs(it.ps - s0); if (d > reach || (side && Math.sign(it.pu) !== side)) continue;
      it.goal = 1; it.wait = d / 45; n++; im.userData.live = true;
    }
    return n;
  }
  // 길이 짧아 늘 다 그린다. dt = 규칙 시계(멈춤 중에는 0) — 색이 차오르는 것만 움직인다
  function update(sm, dt = 0) {
    if (!dt) return;
    for (const im of blooms) {
      if (!im.userData.live) continue;
      let live = false;
      for (const it of im.userData.items) { if (it.p >= it.goal) continue; live = true; if (it.wait > 0) it.wait -= dt; else it.p = Math.min(it.goal, it.p + dt * 1.25); }
      setPaint(im, it => it.p); im.userData.live = live;
    }
  }
  const bloomStat = () => { let a = 0, b = 0; for (const im of blooms) for (const it of im.userData.items) { a++; if (it.goal >= 1) b++; } return { lit: b, all: a }; };
  return { group, heightAt, update, bloom, bloomStat };
}
