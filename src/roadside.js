// 길가 풍경 — 실제 고속도로 문법(11/02 대표 결정: "장난감 마을" → 진짜 길처럼).
// 갓길 → 가드레일(8.4m) → 완충 녹지(~30m, 풀만) → 방음벽(도시 구간) → 숲 띠 · 논밭 · 비닐하우스(시골 구간) → 먼 아파트 단지·스카이라인(출발·도착 구간, 170m 밖) → 야산(지형).
// 철길·기차·헬기·목장·길가 상가는 뺐다. 휴게소 건물은 주차장 뒤(u 50)에 선다. 같은 기록이면 같은 자리(시드 난수).
// 모양은 장난감 키트(toykit.js)를 그대로 쓴다 — 인스턴싱으로 묶여 그리기 호출이 적다. 개수는 품질(high/low)에 따라 줄인다.
import * as THREE from 'three';
import { rngFrom } from './level.js';
import { makeKit } from './toykit.js';

const S = 1.8;   // 키트 단위(장난감 크기) → 게임 크기(m)

export function buildRoadside(view, groundH, distToCourse) {
  const lv = view.lv, L = lv.L, rng = rngFrom('road-' + lv.log.id), K = makeKit(rng, { lowPoly: true }), root = new THREE.Group();
  const low = view.quality === 'low', Q = low ? 0.3 : 1;   // low 는 개수를 줄인다(차량 AP 대비 삼각형 예산)
  const zones = [];
  const block = (s0, s1, u0, u1) => zones.push([s0, s1, Math.min(u0, u1), Math.max(u0, u1)]);
  const blocked = (s, u) => zones.some(([s0, s1, u0, u1]) => s >= s0 && s <= s1 && u >= u0 && u <= u1);
  const pos = (s, u) => { const c = lv.course.sample(s), px = c.x - c.tz * u, pz = c.z + c.tx * u; return { c, px, pz, gy: groundH(px, pz, Math.abs(u)) }; };
  const along = c => Math.atan2(-c.tz, c.tx);                                                   // 키트 +x = 진행 방향
  const facing = (c, u) => { const d = u < 0 ? 1 : -1; return Math.atan2(-d * c.tz, d * c.tx); };   // 건물 앞(+z)이 길을 본다
  const nearRest = (s, m) => lv.rests.some(r => Math.abs(r.s - s) < m);
  const inTunnel = (s, m) => lv.tunnels.some(t => s > t.s1 - m && s < t.s2 + m);
  // 바닥 네 귀퉁이·가운데 중 가장 낮은 곳에 앉힌다(비탈에서 뜨지 않게)
  const low5 = (px, pz, au, r) => Math.min(groundH(px, pz, au), ...[[r, r], [r, -r], [-r, r], [-r, -r]].map(([a, b]) => groundH(px + a, pz + b, au)));
  const put = (s, u, fn, sc = S, r = 9, ry = null) => {
    const p = pos(s, u), au = Math.abs(u);
    if (distToCourse(p.px, p.pz) < 10) return false;
    K.frame(p.px, low5(p.px, p.pz, au, r) - 0.15, p.pz, ry ?? facing(p.c, u), fn, sc);
    return true;
  };

  // 구간 나누기: 도시(출발·도착 쪽 900m) · 시골(나머지)
  const CITY = [[0, 900], [L - 900, L]];
  const inCity = s => CITY.some(([a, b]) => s >= a && s <= b);

  // 1) 가드레일: 4m마다 기둥, 12m마다 물결 철판 두 줄(기둥은 짧고 얇아 삼각형이 적다)
  for (const u of [-8.4, 8.4]) {
    for (let s = 0; s < L; s += 4) { const a = pos(s, u); K.P('sbox', a.px, a.gy + 0.42, a.pz, 0.14, 0.84, 0.14, '#7d8694', 0, 'm'); }
    for (let s = 0; s < L; s += 12) {
      const a = pos(s, u), b = pos(s + 12, u), ry = along(lv.course.sample(s + 6));
      const mx = (a.px + b.px) / 2, mz = (a.pz + b.pz) / 2, my = (a.gy + b.gy) / 2, len = Math.hypot(b.px - a.px, b.pz - a.pz) + 0.05;
      K.P('sbox', mx, my + 0.72, mz, len, 0.3, 0.07, '#d5dbe3', ry, 'm');
      K.P('sbox', mx, my + 0.58, mz, len, 0.06, 0.1, '#aab3bf', ry, 'm');
    }
  }
  // 2) 가로등: 90m마다 양쪽, 길 쪽으로 뻗은 팔
  for (let s = 45; s < L; s += 90) for (const u of [-9.8, 9.8]) {
    const p = pos(s, u), q = pos(s, u - Math.sign(u) * 1.6), h = pos(s, u - Math.sign(u) * 3.0), ry = along(p.c);
    K.P('cyl8', p.px, p.gy + 5.0, p.pz, 0.26, 10, 0.26, '#8d96a6', 0, 'm');
    K.P('box', q.px, p.gy + 9.9, q.pz, 0.16, 0.16, 3.2, '#8d96a6', ry, 'm');
    K.P('rbox', h.px, p.gy + 9.75, h.pz, 0.5, 0.22, 1.2, '#f4f6fa', ry, 'l');
  }
  // 3) 방음벽: 도시 구간, 길에서 13m. 8m 판(반투명 푸른 유리 + 위 테두리) + 기둥
  for (const [a, b] of CITY) for (const u of [-13, 13]) {
    for (let s = a + 40; s < b - 40; s += 8) {
      if (nearRest(s, 70)) continue;
      const p = pos(s, u), q = pos(s + 8, u), ry = along(lv.course.sample(s + 4));
      const mx = (p.px + q.px) / 2, mz = (p.pz + q.pz) / 2, my = (p.gy + q.gy) / 2, len = Math.hypot(q.px - p.px, q.pz - p.pz) + 0.04;
      K.P('sbox', mx, my + 2.3, mz, len, 4.0, 0.12, '#9fc7e8', ry, 'v');
      K.P('sbox', mx, my + 4.35, mz, len, 0.14, 0.24, '#5c6b80', ry, 'm');
      K.P('sbox', mx, my + 0.3, mz, len, 0.6, 0.3, '#8e97a6', ry, 'p');
      K.P('sbox', p.px, p.gy + 2.3, p.pz, 0.26, 4.6, 0.3, '#5c6b80', ry, 'm');
    }
    block(a, b, u - 1, u + 1);
  }
  // 4) 도시 스카이라인: 아파트 단지(170~230m 밖, 한 줄) + 그 뒤 빌딩(260~330m). 가까운 쪽(왼쪽)은 빽빽, 오른쪽은 드문드문
  const ACC = ['#2a93d5', '#e94b3c', '#2dbb52', '#8a5cd0', '#ff9f2e'], TOWER = ['#dfe6f0', '#cfd8e6', '#f0e6d8', '#e6eef8', '#d8e2ee'];
  let apt = 101;
  for (const [a, b] of CITY) {
    for (let s = a + 30; s < b; s += 58 / Q) { const k = apt++; put(s, -(175 + rng() * 40), () => K.apartment(11, 6, 15 + Math.floor(rng() * 7), ACC[k % ACC.length], `${k}동`), S * 1.1, 12); }
    if (!low) for (let s = a + 60; s < b; s += 95) { const k = apt++; put(s, 185 + rng() * 50, () => K.apartment(11, 6, 12 + Math.floor(rng() * 6), ACC[k % ACC.length], `${k}동`), S, 12); }
    // 빌딩은 창이 많아(층마다 16칸) 삼각형을 많이 먹는다 → 띄엄띄엄, low 에서는 생략
    if (!low) for (let s = a; s < b; s += 64) put(s, -(265 + rng() * 60), () => K.cityTower(5.5, 5, 14 + rng() * 26, K.pick(TOWER), '#8e98aa'), S * 1.2, 10);
    if (!low) for (let s = a + 32; s < b; s += 128) put(s, 260 + rng() * 60, () => K.cityTower(5.5, 5, 10 + rng() * 18, K.pick(TOWER), '#8e98aa'), S, 10);
  }
  // 5) 시골: 논밭(길과 나란한 네모 조각, 35~160m) · 비닐하우스 무리 · 작은 마을 둘
  const PADDY = ['#b9dc6e', '#a4d35c', '#cfd96a', '#dcc85e', '#96c85a'];
  const RURAL = [900, L - 900];
  for (let s = RURAL[0] + 60; s < RURAL[1] - 60; s += 60) {
    if (nearRest(s, 110) || inTunnel(s, 120)) continue;
    for (const side of [-1, 1]) {
      if (rng() < 0.35) continue;                              // 밭이 없는 쪽은 숲이 내려온다
      let u = side * (36 + rng() * 10);
      const n = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) {
        const w = 22 + rng() * 14, len = 46 + rng() * 10, uu = u + side * w / 2;
        const p = pos(s, uu);
        if (distToCourse(p.px, p.pz) > 12 && Math.abs(groundH(p.px, p.pz, Math.abs(uu)) - p.gy) < 0.5)
          K.frame(p.px, p.gy + 0.02, p.pz, along(p.c), () => {
            K.P('sbox', 0, 0.04, 0, len, 0.08, w, K.pick(PADDY), 0, 'f');            // 납작한 판은 모서리 둥근 상자(삼각형 320)가 아니라 보통 상자(12)
            K.P('sbox', 0, 0.09, side * w / 2, len, 0.18, 0.5, '#9a8a5a', 0, 'f');   // 논둑
          });
        u += side * (w + 1.2);
      }
      block(s - 30, s + 30, side * 34, u);
      // 비닐하우스: 밭 끝에 3~5동이 나란히
      if (rng() < 0.45) {
        const base = u + side * 6, m = 3 + Math.floor(rng() * 3);
        for (let i = 0; i < m; i++) {
          const p = pos(s - 18 + i * 9, base);
          K.frame(p.px, p.gy, p.pz, along(p.c), () => K.P('cyl8', 0, 0.0, 0, 7, 3.2, 36, '#eef3f6', 0, 'v', Math.PI / 2));
        }
        block(s - 26, s + 26, base - 6, base + 6);
      }
    }
  }
  // 작은 마을: 시골 구간 1/3·2/3 지점, 길에서 60~95m. 집 6채 + 둘레 나무
  const trng = rngFrom('village-' + lv.log.id), ROOF = ['#e94b3c', '#2a93d5', '#ff9f2e', '#8a5cd0'], WALL = ['#fff4dc', '#ffe8d0', '#e8f4ff', '#ffffff'];
  for (const f of [0.36, 0.64]) {
    const s0 = RURAL[0] + (RURAL[1] - RURAL[0]) * f, side = f < 0.5 ? 1 : -1;
    if (nearRest(s0, 160) || inTunnel(s0, 160)) continue;
    for (let i = 0; i < 6; i++) {
      const u = side * (62 + trng() * 30), s = s0 + (trng() - 0.5) * 120;
      put(s, u, () => K.cottage(K.pick(WALL), K.pick(ROOF)), S * (1 + trng() * 0.3), 6);
    }
    block(s0 - 80, s0 + 80, side * 56, side * 100);
  }
  // 6) 휴게소: 주차장(scene.js, u 9~43) 뒤에 본관 + 상가 2
  const SHOP_WALL = ['#fff4e0', '#e8f4ff', '#ffe8ee'], AWN = ['#ff5d73', '#2a93d5', '#2dbb52'];
  for (const r of lv.rests) {
    put(r.s, 52, () => K.cityTower(9, 5, 4.2, '#f3efe6', '#6b7382'), S, 10);
    put(r.s - 22, 50, () => K.shop(5, 4, 3.4, SHOP_WALL[0], AWN[0]), S, 6);
    put(r.s + 22, 50, () => K.shop(5, 4, 3.4, SHOP_WALL[1], AWN[1]), S, 6);
    block(r.s - 40, r.s + 40, 9, 62);
  }
  // 7) 숲 띠: 가드레일 밖 30m부터. 시골은 밭 사이·뒤(34~150m), 도시는 방음벽 뒤(14~40m)와 아파트 앞(60~160m). 터널 산 주변은 빽빽
  const fall = lv.daypart !== 'day';
  const ROUND = fall ? [...K.GREENS, '#e8a33d', '#d9662b', '#c9a23a'] : K.GREENS;
  const PINE = ['#2f7d4f', '#3a8a55', '#2a6e48'];
  const scatter = (draw, total, [h0, h1], base, [u0, u1], cluster, ok = () => true) => {
    let n = 0, guard = 0;
    while (n < total && guard++ < total * 6) {
      const s = rng() * (L + 300) - 100, side = rng() < 0.5 ? -1 : 1, uc = side * (u0 + Math.pow(rng(), 1.3) * (u1 - u0));
      if (!ok(s, uc)) continue;
      for (let k = 0; k < cluster && n < total; k++, n++) {
        const ss = s + (rng() - 0.5) * 20, u = uc + (rng() - 0.5) * 12;
        const c = lv.course.sample(ss), px = c.x - c.tz * u, pz = c.z + c.tx * u;
        if (Math.abs(u) < u0 || distToCourse(px, pz) < 11 || blocked(ss, u)) continue;
        const h = h0 + (h1 - h0) * rng(), sc = h / base, au = Math.abs(u);
        K.frame(0, low5(px, pz, au, 0.3 * h) - 0.05, 0, 0, () => draw(px, pz, sc));
      }
    }
  };
  const rural = (s) => !inCity(s), city = (s) => inCity(s);
  scatter((x, z, k) => K.treeRound(x, z, k, K.pick(ROUND)), Math.round(600 * Q), [6, 10], 3.6, [34, 150], 9, rural);
  scatter((x, z, k) => K.treePine(x, z, k, K.pick(PINE)), Math.round(900 * Q), [8, 14], 4.5, [40, 220], 12, rural);
  scatter((x, z, k) => K.treeRound(x, z, k, K.pick(ROUND)), Math.round(140 * Q), [6, 9], 3.6, [15, 40], 6, city);
  scatter((x, z, k) => K.treePine(x, z, k, K.pick(PINE)), Math.round(160 * Q), [8, 12], 4.5, [60, 160], 8, city);
  // 터널 산 비탈의 소나무
  for (const t of lv.tunnels) scatter((x, z, k) => K.treePine(x, z, k, K.pick(PINE)), Math.round(90 * Q), [7, 11], 4.5, [14, 60], 8, (s) => s > t.s1 - 120 && s < t.s2 + 120);
  // 완충 녹지 덤불(드문드문)·길가 돌
  scatter((x, z, k) => K.bush(x, z, k), Math.round(260 * Q), [1.2, 2.2], 1.2, [12, 28], 4);
  scatter((x, z, k) => K.rock(x, z, k, '#a8a29a'), Math.round(160 * Q), [0.6, 1.4], 0.7, [11, 30], 3);
  scatter((x, z, k) => K.rock(x, z, k), Math.round(90 * Q), [2, 4.5], 0.7, [60, 180], 2, rural);

  K.flush(root);
  if (low) root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });   // low: 풍경은 그림자를 던지지 않는다(그림자 패스가 삼각형을 두 배로 센다)
  view.root.add(root);

  return { blocked, update() {} };
}
