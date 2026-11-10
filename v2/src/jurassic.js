// 쥬라기 무대 (v2, 2026-11-10): 기록의 길을 따라 흙길 · 야자 숲 · 호수 위 통나무 다리 · 거대한 쓰러진 나무 속 터널 · 캠프 · 화산.
// 나무·덤불·바위·버섯·절벽·천막은 전부 저장소의 자연 키트(Kenney, CC0) 모델이다. 코드로 만드는 것은 땅 · 물 · 통나무 · 나무 속 터널 · 화산뿐.
// 자리는 기록 id 로 만든 시드 난수 → 같은 기록 = 같은 숲. 240m 덩어리로 나눠 가까운 것만 그린다.
import * as THREE from 'three';
import { rngFrom } from '../../src/level.js';
import { natureInstanced } from './assets2.js';

const TREES = ['tree_palmTall', 'tree_palm', 'tree_palmBend', 'tree_palmDetailedTall', 'tree_palmDetailedShort', 'tree_palmShort', 'tree_plateau', 'tree_blocks', 'tree_tall', 'tree_thin', 'tree_plateau_dark', 'tree_blocks_dark'];
const BUSH = ['plant_bushLarge', 'plant_bushDetailed', 'plant_bush', 'plant_bushLargeTriangle', 'plant_flatTall', 'plant_flatShort', 'grass_leafsLarge', 'grass_large', 'plant_bushSmall'];
const ROCK = ['rock_largeA', 'rock_largeB', 'rock_largeC', 'rock_largeD', 'rock_tallA', 'rock_tallB', 'rock_tallC', 'rock_tallD', 'rock_tallE', 'stone_largeA', 'stone_largeB', 'stone_tallA', 'stone_tallB', 'stone_tallC'];
const SMALL = ['mushroom_redGroup', 'mushroom_tanGroup', 'mushroom_redTall', 'flower_redA', 'flower_yellowA', 'flower_purpleA', 'log_large', 'stump_old', 'stump_oldTall', 'log_stack'];
const CLIFF = ['cliff_large_rock', 'cliff_block_rock', 'cliff_waterfall_rock'];
const CHUNK = 240, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// P(s, u, y, out) = 길 위 좌표 → 세계 좌표 · head(s) = 그 자리의 진행 방향(라디안) · Lm = 길 길이(m)
// tunnels: [[s1, s2]] · rests: [s] · lake: [s1, s2] 또는 null
export async function buildJurassic({ P, head, Lm, tunnels, rests, lake, seed }) {
  const group = new THREE.Group(), rng = rngFrom('jurassic-' + seed), pick = a => a[Math.floor(rng() * a.length)], v = new THREE.Vector3();
  const lakeK = s => (lake ? sm(lake[0] - 30, lake[0] + 12, s) * (1 - sm(lake[1] - 12, lake[1] + 30, s)) : 0);
  const inTunnel = (s, pad = 0) => tunnels.some(([a, b]) => s > a - pad && s < b + pad);
  // 땅 높이: 길(±6.5m)은 평평하고 밖으로 갈수록 둔덕 → 골짜기 사이를 달리는 느낌. 호수 구간은 가라앉는다
  const U = [-170, -70, -26, -12, -6.5, 0, 6.5, 12, 26, 70, 170], H0 = [26, 9, 1.6, 0.25, 0, 0, 0, 0.25, 1.6, 9, 26];
  const heightAt = (s, u) => {
    const a = Math.abs(u); let h = 0;
    for (let i = 5; i < U.length - 1; i++) if (a <= U[i + 1]) { h = H0[i] + (H0[i + 1] - H0[i]) * ((a - U[i]) / (U[i + 1] - U[i])); break; } if (a > 170) h = 26;
    if (a > 12) h += Math.sin(s * 0.043 + u * 0.09) * 0.9 * Math.min(1, (a - 12) / 20) + Math.sin(s * 0.011 + u * 0.021) * 2.2 * Math.min(1, (a - 12) / 60);
    const k = lakeK(s); return k > 0 ? h * (1 - k) + (a < 75 ? -2.6 : h * 0.35) * k : h;
  };
  {
    const STEP = 6, n = Math.ceil((Lm + 260) / STEP) + 1, pos = [], col = [], idx = [], c = new THREE.Color();
    const DIRT = new THREE.Color('#b98d5c'), EDGE = new THREE.Color('#8aa65a'), GRASS = new THREE.Color('#5f9e4c'), FAR = new THREE.Color('#417c41'), SAND = new THREE.Color('#cdbb8a');
    for (let i = 0; i < n; i++) {
      const s = -90 + i * STEP, k = lakeK(s);
      U.forEach(u => {
        P(s, u, heightAt(s, u), v); pos.push(v.x, v.y, v.z);
        const a = Math.abs(u); if (a <= 6.5) c.copy(DIRT).multiplyScalar(0.93 + 0.1 * Math.sin(s * 0.7 + u)); else if (a <= 12) c.copy(EDGE); else if (a <= 26) c.copy(GRASS); else c.copy(FAR).lerp(GRASS, a > 100 ? 0 : 0.35);
        if (k > 0.5 && a < 75) c.copy(SAND);
        col.push(c.r, c.g, c.b);
      });
      if (i) for (let j = 0; j < U.length - 1; j++) { const a = (i - 1) * U.length + j, b = i * U.length + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }   // 윗면이 보이는 방향(반대로 감으면 땅이 통째로 안 그려진다)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })); m.receiveShadow = true; group.add(m);
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
  const inst = (geo, mat, items, shadow = true) => {   // items: [{ s, u, y, rx, ry, rz, sc:[x,y,z], color }] — 길 방향에 맞춰 돌린다
    const im = new THREE.InstancedMesh(geo, mat, items.length), c = new THREE.Color();
    items.forEach((it, i) => { P(it.s, it.u ?? 0, it.y ?? 0, v); im.setMatrixAt(i, M.compose(v, Q.setFromEuler(E.set(it.rx ?? 0, head(it.s) + (it.ry ?? 0), it.rz ?? 0, 'YXZ')), S.set(...(it.sc ?? [1, 1, 1])))); if (it.color) im.setColorAt(i, c.set(it.color)); });
    im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; group.add(im); return im;
  };
  // 호수와 통나무 다리: 물 위를 달리는 느낌(다리는 물에 살짝 잠겨 있다)
  if (lake) {
    const pos = [], idx = []; let i = 0;
    for (let s = lake[0] - 40; s <= lake[1] + 40; s += 8, i++) { for (const u of [-175, 175]) { P(s, u, -0.42, v); pos.push(v.x, v.y, v.z); } if (i) idx.push((i - 1) * 2, (i - 1) * 2 + 1, i * 2, i * 2, (i - 1) * 2 + 1, i * 2 + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const water = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#2fb4c2', roughness: 0.42, metalness: 0, transparent: true, opacity: 0.86, envMapIntensity: 0.6 })); water.receiveShadow = true; group.add(water);
    const logs = [], posts = [], ropes = [], WOOD = ['#8a5a3c', '#7a4e32', '#96643f', '#845636'];
    // 다리는 길이 물에 잠기기 시작하는 데부터 깐다(lakeK 가 물가 30m 앞부터 땅을 낮춘다 → 전에는 ±6m 만 깔려 다리 앞뒤가 물에 끊겨 보였다. 11/10 대표)
    const BP = 28;   // 기둥은 y −0.2 에 세워 꼭대기(1.15)가 밧줄 높이에 닿게(전에는 밧줄이 기둥 위에 떠 있었다)
    for (let s = lake[0] - BP; s <= lake[1] + BP; s += 0.64) logs.push({ s, y: -0.02 + Math.sin(s * 1.7) * 0.03, rz: Math.PI / 2, sc: [1, 1 + Math.sin(s * 3.1) * 0.04, 1], color: WOOD[Math.floor(rng() * 4)] });
    for (let s = lake[0] - BP; s <= lake[1] + BP; s += 5) for (const u of [-5.1, 5.1]) { posts.push({ s, u, y: -0.2, color: WOOD[1] }); ropes.push({ s: s + 2.5, u, y: 1.15 - 0.12, rx: Math.PI / 2, color: '#d9c08a' }); }
    inst(new THREE.CylinderGeometry(0.31, 0.31, 9.8, 8), new THREE.MeshStandardMaterial({ roughness: 0.9 }), logs);
    inst(new THREE.CylinderGeometry(0.2, 0.26, 2.7, 8), new THREE.MeshStandardMaterial({ roughness: 0.9 }), posts);
    inst(new THREE.CylinderGeometry(0.05, 0.05, 5.0, 6), new THREE.MeshStandardMaterial({ roughness: 0.9 }), ropes, false);
  }
  // 거대한 쓰러진 나무 속 터널: 반지름 15m 속 빈 줄기(반쯤 묻혀 있다). 안은 어둡고 벽 아래 빛나는 버섯 무리가 길을 밝힌다
  for (const [a, b] of tunnels) {
    const segs = [], glow = [], R = 15;
    for (let s = a; s < b; s += 4) segs.push({ s: s + 2, y: 3, rx: Math.PI / 2 });
    const tube = new THREE.CylinderGeometry(R, R, 4.2, 20, 1, true);
    inst(tube, new THREE.MeshStandardMaterial({ color: '#6e4a2f', roughness: 0.95 }), segs);
    inst(tube, new THREE.MeshStandardMaterial({ color: '#2e1f15', roughness: 1, side: THREE.BackSide }), segs, false);
    for (const s of [a, b]) for (let k = 0; k < 2; k++) inst(new THREE.TorusGeometry(R + 0.3 - k * 0.9, 0.9, 8, 28), new THREE.MeshStandardMaterial({ color: k ? '#c9a06a' : '#8a623c', roughness: 0.9 }), [{ s: s + (s === a ? -0.3 : 0.3) * (k + 1), y: 3 }]);
    // 버섯은 땅에 붙인다(11/10 대표: 허공에 뜬 빛 공은 뜻 없는 원으로 보였다) — 줄기 + 빛나는 갓
    for (let s = a + 4; s < b - 3; s += 5.5) for (const sd of [-1, 1]) for (let j = 0; j < 3; j++) {
      const ss = s + rng() * 3, u = sd * (8.4 + rng() * 3.2), sc = 0.7 + rng() * 0.8;
      glow.push({ s: ss, u, y: heightAt(ss, u) - 0.04, ry: rng() * 6.28, sc: [sc, sc * (0.8 + rng() * 0.6), sc] });
    }
    inst(new THREE.CylinderGeometry(0.1, 0.16, 0.7, 8).translate(0, 0.35, 0), new THREE.MeshStandardMaterial({ color: '#e8f4ea', roughness: 0.8, emissive: '#48e0c0', emissiveIntensity: 0.3 }), glow, false);
    inst(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.68, 0), new THREE.MeshStandardMaterial({ color: '#7cf0d0', emissive: '#48e0c0', emissiveIntensity: 2.2 }), glow, false);
  }
  // 자연 키트 배치
  const chunks = new Map(), put = (name, s, u, sc, yAdd = 0, ry = null) => {
    const ci = Math.floor(s / CHUNK); if (!chunks.has(ci)) chunks.set(ci, new Map());
    const m = chunks.get(ci); if (!m.has(name)) m.set(name, []);
    P(s, u, heightAt(s, u) + yAdd, v); m.get(name).push({ x: v.x, y: v.y, z: v.z, ry: ry ?? rng() * 6.283, s: sc, sy: sc * (0.9 + rng() * 0.25) });
  };
  for (let s = -70; s < Lm + 150; s += 2.4) for (const sd of [-1, 1]) {
    const lk = lakeK(s) > 0.4, tn = inTunnel(s, 6);
    if (rng() < 0.82) { const u = sd * (10.2 + rng() * 4); if (!lk && !(tn && Math.abs(u) < 17)) put(pick(BUSH), s + rng() * 2, u, 5 + rng() * 4.5); }
    if (rng() < 0.5) { const u = sd * (13 + rng() * 9); if (!lk && !(tn && Math.abs(u) < 17)) put(pick(BUSH), s + rng() * 2, u, 6 + rng() * 5); }
  }
  for (let s = -70; s < Lm + 150; s += 5) for (const sd of [-1, 1]) {
    const lk = lakeK(s) > 0.3, tn = inTunnel(s, 8);
    for (const [u0, du, p] of [[14, 4, 0.85], [18, 10, 0.9], [32, 22, 0.9], [58, 45, 0.7]]) { const u = sd * (u0 + rng() * du); if (rng() < p && !(lk && Math.abs(u) < 78) && !(tn && Math.abs(u) < 19)) put(pick(TREES), s + rng() * 4, u, 6.5 + rng() * 3.8); }
  }
  for (let s = -60; s < Lm + 140; s += 11) for (const sd of [-1, 1]) {
    const lk = lakeK(s) > 0.4;
    if (rng() < 0.62) { const u = sd * (11 + rng() * 24); if (!(inTunnel(s, 6) && Math.abs(u) < 17)) put(pick(ROCK), s + rng() * 8, u, 3 + rng() * 4.5, lk ? -0.6 : -0.1); }
    if (rng() < 0.55 && !lk && !inTunnel(s, 4)) put(pick(SMALL), s + rng() * 8, sd * (7.1 + rng() * 2.6), 4 + rng() * 2);
    if (lk && rng() < 0.8) put(rng() < 0.6 ? 'lily_large' : 'lily_small', s + rng() * 8, sd * (7 + rng() * 34), 4 + rng() * 3, 2.18);
  }
  for (let s = -40; s < Lm + 140; s += 58) for (const sd of [-1, 1]) if (rng() < 0.75 && lakeK(s) < 0.3) put(pick(CLIFF), s + rng() * 30, sd * (62 + rng() * 34), 16 + rng() * 8, -1.5, head(s) + (sd > 0 ? Math.PI / 2 : -Math.PI / 2));
  // 쉼터(휴게소 기록): 천막 · 모닥불 · 장작 · 카누
  for (const s of rests) {
    put('tent_detailedOpen', s, 11.5, 6.5, 0, head(s) - 1.2); put('tent_smallOpen', s + 9, 13, 6, 0, head(s) - 1.9); put('campfire_logs', s + 4, 9.2, 5); put('log_stack', s - 5, 10, 5); put('canoe', s + 13, 9.4, 5.5, 0.1, head(s));
    put('tent_detailedClosed', s - 2, -12, 6.5, 0, head(s) + 1.3); put('campfire_stones', s + 3, -9.4, 5);
  }
  const built = [];
  for (const [ci, m] of chunks) {
    const g = new THREE.Group(); g.userData.s0 = ci * CHUNK; group.add(g); built.push(g);
    await Promise.all([...m].map(async ([name, items]) => g.add(await natureInstanced(name, items, { shadow: !/^(grass|flower|lily)/.test(name) }))));
  }
  // 화산과 먼 산
  {
    // 길이 굽어 돌아오는 자리에 산이 얹히지 않게: 길 전체에서 충분히 떨어진 자리에만 둔다
    const road = []; for (let s = 0; s <= Lm; s += 30) road.push(P(s, 0, 0, new THREE.Vector3()));
    const clear = (p, r) => road.every(q => Math.hypot(q.x - p.x, q.z - p.z) > r);
    let vu = 620; for (let i = 0; i < 8 && !clear(P(Lm * 0.55, vu, 0, v), 460); i++) vu += 120;
    const far = new THREE.Group(); P(Lm * 0.55, vu, 0, v); far.position.copy(v);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(300, 340, 9, 3), new THREE.MeshStandardMaterial({ color: '#6b5a66', roughness: 1, flatShading: true })); cone.position.y = 150;
    const lava = new THREE.Mesh(new THREE.ConeGeometry(52, 60, 9, 1), new THREE.MeshStandardMaterial({ color: '#ff7a3a', emissive: '#ff5a1a', emissiveIntensity: 2.2, flatShading: true })); lava.position.y = 318;
    far.add(cone, lava);
    const smoke = new THREE.MeshStandardMaterial({ color: '#8d8794', roughness: 1, flatShading: true });
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(34 + i * 7, 1), smoke); b.position.set(i * 22, 370 + i * 34, i * 9); far.add(b); }
    group.add(far);
    const hill = new THREE.MeshStandardMaterial({ color: '#3f7a40', roughness: 1, flatShading: true });
    for (let s = -200; s < Lm + 500; s += 260) for (const sd of [-1, 1]) {   // 길에서 120m 밖에서 시작(땅 띠 안쪽을 덮지 않게)
      let u = 330 + rng() * 150, ok = false; const sx = 150 + rng() * 60, sy = 80 + rng() * 70, sz = 150 + rng() * 60;
      for (let i = 0; i < 4 && !(ok = clear(P(s, sd * u, 0, v), Math.max(sx, sz) + 90)); i++) u += 140;
      if (!ok) continue;
      const h = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), hill); P(s, sd * u, -20, v); h.position.copy(v); h.scale.set(sx, sy, sz); group.add(h);
    }
  }
  return {
    group, heightAt,
    // 가까운 덩어리만 그린다
    update(s) { for (const g of built) g.visible = g.userData.s0 + CHUNK > s - 160 && g.userData.s0 < s + 560; },
  };
}
