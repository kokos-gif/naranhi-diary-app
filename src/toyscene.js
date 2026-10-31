// 장난감 키트(toykit.js)로 길가를 채운다: 출발·도착 도시(번호 붙은 아파트 단지·빌딩 숲·상가), 가운데 목장,
// 길과 나란한 철길과 달리는 기차, 가로등, 휴게소 위 헬기.
// Kenney 숲·마을·휴게소는 그대로 두고, 키트가 차지한 자리만 나무를 비운다(blocked). 같은 기록이면 같은 자리다.
import * as THREE from 'three';
import { rngFrom } from './level.js';
import { makeKit } from './toykit.js';

const S = 1.8;        // 키트 단위(장난감 크기) → 게임 크기
const RAIL_U = 62;    // 철길이 지나는 옆 거리(오른쪽)
const TRAIN_V = 30;   // 기차 속도(m/s). 아이 차(40)가 천천히 앞지른다

export function buildToys(view, groundH, distToCourse) {
  const lv = view.lv, rng = rngFrom('toy-' + lv.log.id), K = makeKit(rng, { lowPoly: true }), root = new THREE.Group();
  const zones = [];
  const block = (s0, s1, u0, u1) => zones.push([s0, s1, Math.min(u0, u1), Math.max(u0, u1)]);
  const nearRest = (s, m) => lv.rests.some((r) => Math.abs(r.s - s) < m);
  const pos = (s, u) => { const c = lv.course.sample(s), px = c.x - c.tz * u, pz = c.z + c.tx * u; return { c, px, pz, gy: groundH(px, pz, Math.abs(u)) }; };
  const facing = (c, u) => { const d = u < 0 ? 1 : -1; return Math.atan2(-d * c.tz, d * c.tx); };   // 키트 건물 앞(+z)이 길을 보게
  const along = (c) => Math.atan2(-c.tz, c.tx);                                                      // 키트 +x가 진행 방향
  // 건물은 바닥 네 귀퉁이·가운데 중 가장 낮은 곳에 앉힌다(비탈에서 한쪽이 뜨지 않게, 오르막 쪽은 땅에 묻힌다)
  const put = (s, u, fn, sc = S, r = 9) => {
    const p = pos(s, u), au = Math.abs(u);
    const gy = Math.min(p.gy, ...[[r, r], [r, -r], [-r, r], [-r, -r]].map(([a, b]) => groundH(p.px + a, p.pz + b, au)));
    K.frame(p.px, gy - 0.15, p.pz, facing(p.c, u), fn, sc);
  };

  // 1) 도시: 출발·도착 쪽
  const ACC = ['#2a93d5', '#e94b3c', '#2dbb52', '#8a5cd0', '#ff9f2e'];
  const TOWER = ['#dfe6f0', '#cfd8e6', '#f0e6d8', '#e6eef8', '#d8e2ee'];
  const WALL = ['#fff4e0', '#e8f4ff', '#ffe8ee', '#eefbe8'], AWN = ['#ff5d73', '#2a93d5', '#2dbb52', '#ffad1f'];
  for (const [a, b] of [[180, 1100], [lv.L - 1150, lv.L - 260]]) {
    let n = 1;
    for (let s = a; s < b; s += 34) { const k = n++; put(s, -50, () => K.apartment(11, 6, 12 + Math.floor(rng() * 5), ACC[k % ACC.length], `${100 + k}동`)); }
    block(a - 15, b + 15, -64, -36);
    for (let s = a; s < b; s += 18 + rng() * 10) { const u = -(84 + rng() * 40); put(s, u, () => K.cityTower(5.5, 5, 9 + rng() * 16, K.pick(TOWER), '#8e98aa')); }
    block(a - 15, b + 15, -135, -74);
    const s0 = a + 60;
    for (let i = 0; i < 12; i++) if (!nearRest(s0 + i * 12, 60)) put(s0 + i * 12, 30, () => K.shop(5, 4, 3.2, K.pick(WALL), AWN[i % 4]));
    block(s0 - 10, s0 + 150, 22, 40);
  }

  // 2) 목장: 구간 가운데 시골
  const ROOF = ['#e94b3c', '#2a93d5', '#ff9f2e', '#8a5cd0'];
  for (const f of [0.45, 0.56]) {
    const s = lv.L * f;
    put(s, -40, () => {
      K.fenceRect(-8, -6, 8, 6, '#fff');
      for (const [t, x, z, r] of [['sheep', -4, -2, 0.3], ['sheep', -2, 2, 2.5], ['cow', 3, -1, 1], ['pig', 5, 3, 4], ['horse', 0, 0, 2], ['chick', -5, 3, 0], ['dog', 6, -4, 3]]) K.animalAt(t, x, z, r, 1.3);
    });
    put(s + 24, -44, () => K.cottage('#fff4dc', K.pick(ROOF)));
    put(s - 22, -34, () => K.flowerBed(0, 0, 8, 2, ['#ff5d73', '#ffd23f', '#ff8fb3', '#b18cff']));
    block(s - 34, s + 38, -62, -24);
  }

  // 3) 철길: 길 오른쪽에 나란히(침목·자갈·레일)
  const r0 = 300, r1 = lv.L - 300;
  for (let s = r0; s < r1; s += 1.8) { const p = pos(s, RAIL_U); K.P('box', p.px, p.gy + 0.25, p.pz, 0.9, 0.2, 4.6, '#7a5a3a', along(p.c), 'f'); }
  for (let s = r0; s < r1; s += 6) {
    const p = pos(s + 3, RAIL_U), ry = along(p.c);
    K.P('box', p.px, p.gy + 0.08, p.pz, 6.2, 0.3, 6, '#b9a58a', ry, 'f');
    for (const du of [-1.05, 1.05]) { const q = pos(s + 3, RAIL_U + du); K.P('box', q.px, q.gy + 0.42, q.pz, 6.2, 0.14, 0.16, '#9aa0aa', ry, 'm'); }
  }
  block(r0, r1, RAIL_U - 6, RAIL_U + 6);

  // 4) 고속도로 가로등: 갓길 밖 기둥 + 길 쪽으로 뻗은 팔 + 등(10/31: 공 모양 가로등 → 고속도로식)
  for (let s = 0; s < lv.L; s += 60) for (const u of [-9.6, 9.6]) {
    const p = pos(s, u), q = pos(s, u - Math.sign(u) * 1.4), h = pos(s, u - Math.sign(u) * 2.7), ry = along(p.c);
    K.P('cyl', p.px, p.gy + 4.6, p.pz, 0.24, 9.2, 0.24, '#8d96a6', 0, 'm');
    K.P('box', q.px, p.gy + 9.1, q.pz, 0.16, 0.16, 2.8, '#8d96a6', ry, 'm');
    K.P('rbox', h.px, p.gy + 8.95, h.pz, 0.5, 0.2, 1.1, '#f4f6fa', ry, 'l');
  }

  // 5) 휴게소 건물(주차장·주차 차량은 scene.js가 놓는다) · 작은 마을 집
  for (const r of lv.rests) for (let i = 0; i < 3; i++) put(r.s - 16 + i * 16, 35, () => K.shop(5, 4, 3.4, K.pick(WALL), AWN[i % 4]));
  const trng = rngFrom('town-' + lv.log.id);
  for (const s0 of [60, lv.L - 120, lv.L * 0.33, lv.L * 0.66]) {
    for (let i = 0; i < 8; i++) {
      const u = (trng() < 0.5 ? -1 : 1) * (26 + trng() * 24), s = s0 + (trng() - 0.5) * 220;
      put(s, u, () => K.cottage(K.pick(['#fff4dc', '#ffe8d0', '#e8f4ff', '#ffffff']), K.pick(ROOF)), S * (1 + trng() * 0.3));
      block(s - 8, s + 8, u - 8, u + 8);
    }
  }

  // 6) 고속도로 가드레일(4m마다 기둥 + 물결 철판 두 줄)(10/31: 나무 울타리 → 고속도로식)
  for (let s = 0; s < lv.L; s += 4) for (const u of [-8.4, 8.4]) {
    const a = pos(s, u), b = pos(s + 4, u), ry = along(lv.course.sample(s + 2));
    K.P('sbox', a.px, a.gy + 0.45, a.pz, 0.16, 0.9, 0.16, '#7d8694', 0, 'm');
    const mx = (a.px + b.px) / 2, mz = (a.pz + b.pz) / 2, my = (a.gy + b.gy) / 2;
    K.P('sbox', mx, my + 0.72, mz, 4.04, 0.3, 0.07, '#d5dbe3', ry, 'm');
    K.P('sbox', mx, my + 0.6, mz, 4.04, 0.06, 0.1, '#aab3bf', ry, 'm');
  }

  // 7) 숲·덤불·바위·꽃·풀: 길 양쪽에 무리 지어 깐다. 키트가 차지한 자리는 비운다
  const fall = lv.daypart !== 'day';
  const ROUND = fall ? [...K.GREENS, '#e8a33d', '#d9662b', '#c9a23a'] : K.GREENS;
  const kinds = [
    // [그리는 함수(x, z, 배율), 개수, 높이(m), 원래 높이, 길에서 거리 최소·최대, 무리 크기]
    [(x, z, k) => K.treeRound(x, z, k, K.pick(ROUND)), 1500, [6, 11], 3.6, [13, 200], 8],
    [(x, z, k) => K.treePine(x, z, k, K.pick(['#2f7d4f', '#3a8a55', '#2a6e48'])), 1600, [8, 14], 4.5, [24, 220], 10],
    // 덤불은 숲 가장자리에만(10/31: 빈 들판 한가운데 덩그러니 있던 것 정리)
    [(x, z, k) => K.bush(x, z, k), 500, [1.4, 2.6], 1.2, [22, 70], 6],
    // 들판의 곤포 사일리지(흰 비닐로 싼 '마시멜로')와 노란 건초 더미: 3~5개씩 모여 있다
    [(x, z, k) => { const white = rng() < 0.7, ry = rng() * 6; K.P('cyl', x, 0.75 * k, z, 1.5 * k, 1.3 * k, 1.5 * k, white ? '#f3f5f2' : '#e2be5e', ry, white ? 's' : 'f', Math.PI / 2); if (white) K.P('cyl', x, 0.75 * k, z, 1.53 * k, 0.12 * k, 1.53 * k, '#c9d2c6', ry, 's', Math.PI / 2); }, 260, [1.2, 1.5], 1, [26, 80], 4],
    [(x, z, k) => K.rock(x, z, k), 260, [2.5, 6], 0.7, [16, 160], 2],
    [(x, z, k) => K.rock(x, z, k, '#a8a29a'), 500, [0.5, 1.2], 0.7, [10.5, 30], 3],
    // 꽃·풀은 high 품질이면 gfx/grass.js(실제 풀잎·꽃잎 + 바람)가 깐다. low만 예전 도형
    ...(view.quality === 'low' ? [
      [(x, z, k) => { K.P('cyl8', x, 0.3 * k, z, 0.08 * k, 0.6 * k, 0.08 * k, '#3f9a45', 0, 'f'); K.P('sph8', x, 0.65 * k, z, 0.45 * k, 0.38 * k, 0.45 * k, K.pick(['#ff5d73', '#ffd23f', '#ff8fb3', '#b18cff', '#ffffff'])); }, 2000, [0.6, 1.0], 1, [10.2, 22], 6],
      [(x, z, k) => K.P('cone8', x, 0.3 * k, z, 0.35 * k, 0.6 * k, 0.35 * k, K.pick(['#5aa64a', '#6cbf55', '#4c9a44']), rng() * 6, 'f'), 1800, [0.6, 1.0], 1, [10.2, 26], 6],
    ] : []),
  ];
  for (const [draw, total, [h0, h1], base, [u0, u1], cluster] of kinds) {
    let n = 0;
    while (n < total) {
      const s = rng() * (lv.L + 300) - 100, side = rng() < 0.5 ? -1 : 1, uc = side * (u0 + Math.pow(rng(), 1.5) * (u1 - u0));
      for (let k = 0; k < cluster && n < total; k++, n++) {
        const ss = s + (rng() - 0.5) * 18, u = uc + (rng() - 0.5) * 10;
        const c = lv.course.sample(ss), px = c.x - c.tz * u, pz = c.z + c.tx * u;
        if (Math.abs(u) < u0 || distToCourse(px, pz) < 10 || zones.some(([s0, s1, a, b]) => ss >= s0 && ss <= s1 && u >= a && u <= b)) continue;
        const h = h0 + (h1 - h0) * rng(), sc = h / base;
        // 지형 격자는 함수보다 거칠어서 비탈에서 뜬다. 발밑 다섯 점 중 가장 낮은 곳에 놓는다.
        const r = 0.3 * h, au = Math.abs(u);
        const gy = Math.min(groundH(px, pz, au), groundH(px + r, pz, au), groundH(px - r, pz, au), groundH(px, pz + r, au), groundH(px, pz - r, au));
        K.frame(0, gy - 0.05, 0, 0, () => draw(px, pz, sc));
      }
    }
  }

  K.flush(root);
  view.root.add(root);

  // 움직이는 것: 기차(기관차 + 객차 3), 헬기
  const wrap = (g, sc) => { const o = new THREE.Group(); g.rotation.y = -Math.PI / 2; g.scale.setScalar(sc); o.add(g); view.root.add(o); return o; };
  const cars = [wrap(K.group(() => K.dieselLoco()), 2.2), ...['rabbit', 'cat', 'bear'].map((c) => wrap(K.group(() => K.dieselCar(c)), 2.2))];
  const rest = lv.rests[0], heliS = rest ? rest.s : lv.L * 0.3;
  const heli = wrap(K.group(() => K.heliBody('#ffd23f', '#2a93d5')), 1.4);
  let trainS = 600, time = 0;

  return {
    blocked: (s, u) => zones.some(([s0, s1, u0, u1]) => s >= s0 && s <= s1 && u >= u0 && u <= u1),
    update(s, dt) {
      time += dt;
      trainS += TRAIN_V * dt;
      if (trainS < s - 150 || trainS > s + 700) trainS = s + 350;
      cars.forEach((o, i) => {
        const si = trainS - i * 8.3;
        o.visible = si > r0 + 5 && si < r1 - 5;
        if (o.visible) view.ground(o, si, RAIL_U, 0.3);
      });
      heli.visible = Math.abs(heliS - s) < 600;
      if (heli.visible) { view.ground(heli, heliS, 34, 22 + Math.sin(time * 1.3) * 1.2); heli.rotation.y += Math.sin(time * 0.4) * 0.5; }
    },
  };
}
