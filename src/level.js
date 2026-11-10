// 기록 → 도로·우리 차 경로·사건·상대·보스 배치. 규칙만 쓴다: 같은 기록이면 언제나 같은 판이 나온다.
// 좌표계: s = 도로를 따라간 거리, x = 오른쪽(+) 옆 거리, y = 땅에서의 높이.
// 1구간(서울→평택) = 공룡 잡기, 2구간(평택→대전) = 길 따라가기.
export const V = 40, T_DRIVE = 165, T_END = 180, LANE = 3.5, DAD_AHEAD = 30;
export const MODES = {
  dino: { name: '공룡 잡기', goal: '우리 차를 쫓는 공룡을 물풍선으로 쏘아 잡고 도감 카드를 모아요' },
  follow: { name: '길 따라가기', goal: '우리 차가 남긴 빛나는 바퀴 자국을 그대로 따라가요' },
};
// 페이즈(재미 지침 P1-4): 랩터 파도 간격(초)·마릿수·양쪽 동시 돌진·음악
export const PHASES = [
  { until: 12, name: '조작 익히기', waveGap: 0, waveN: 0, music: 'calm' },   // 20→12초(10/31: 초반이 지루함)
  { until: 80, name: '출발!', waveGap: 5.2, waveN: 3, music: 'calm' },   // 11/10 슈팅 개편: 파도 간격 6.5·4.3·2.5 → 5.2·3.6·2.6, 마릿수 3 → 3·4·5
  { until: 140, name: '집중 구간', waveGap: 3.6, waveN: 4, both: true, music: 'calm' },
  { until: 165, name: '마지막 도전', waveGap: 2.6, waveN: 5, both: true, music: 'rush' },
  { until: Infinity, name: '도착 주차', waveGap: 0, waveN: 0, music: 'calm' },
];
// 공룡 종류(신규 ①): 체력(물풍선 몇 개면 잡히나)·옆으로 다가오는 속도·우리 차 쪽으로 달려오는 속도(m/s). 파도 번호로 정해진다(난수 없음)
// 실측 뒤 조정(10/30): 보통 hp 2→1, 큰 3→2 — 파도 3마리를 1.7초에 막으려면 풍선 6개가 필요해 숙련도 생명이 5번 바닥났다
// 11/10 슈팅 개편: hp = 체력(작은 물풍선 한 발 = 1) · run = 우리 차를 따라붙는 속도(m/s) · rad = 몸 크기(맞는 범위 m) · knock = 맞을 때 밀리는 정도
// · weave·wf = 좌우로 흔드는 폭(m)·빠르기 · pts = 잡은 점수
export const RAPTOR = {
  mid: { hp: 4, run: 4.4, rad: 1.25, knock: 1, weave: 1.5, wf: 2.2, pts: 130 },
  small: { hp: 2, run: 6.4, rad: 1.0, knock: 1.2, weave: 2.6, wf: 3.4, pts: 90 },
  big: { hp: 12, run: 3.0, rad: 1.8, knock: 0.35, weave: 0.6, wf: 1.2, pts: 320 },
};
// 보스: 체력·패턴 길이(초)
export const BOSS = { bronto: { hp: 60, span: 22 }, trike: { hp: 66, span: 22 }, stego: { hp: 36, span: 24 } };
export const phaseAt = t => PHASES.findIndex(p => t < p.until);

export function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 기록 시각: 출발 시각 + 기록 t(초)
export const clockOf = (log, t) => {
  const [h, m] = log.start.split(':').map(Number), sec = h * 3600 + m * 60 + t, mm = Math.floor(sec / 60) % 1440;
  return `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
};
export const daypart = log => {
  const h = Number(log.start.split(':')[0]);
  return h >= 18 || h < 6 ? 'night' : h >= 16 ? 'dusk' : 'day';
};

export function buildLevel(log) {
  const mode = log.leg === 2 ? 'follow' : 'dino';
  const L = V * T_END;
  const rng = rngFrom(`pleos-${log.id}-${mode}`);
  const course = makeCourse(log.records.filter(r => r.dist <= log.endDist), L);
  const at = e => (e.dist / log.endDist) * L;
  const dad = makeDadLane(course, L);
  const ev = log.events.filter(e => e.dist <= log.endDist);
  const spans = (on, off) => {
    const out = [];
    let open = null;
    for (const e of ev) {
      if (e.event === on) open = e;
      else if (e.event === off && open) { out.push({ s1: at(open), s2: Math.max(at(e), at(open) + 30), t: open.t }); open = null; }
    }
    if (open) out.push({ s1: at(open), s2: L, t: open.t });
    return out;
  };
  const tunnels = spans('tunnel_in', 'tunnel_out');
  const rains = spans('rain_on', 'rain_off');
  const rests = ev.filter(e => e.event === 'stop' && e.place === 'rest_area').map(e => {
    const next = log.records.find(r => r.t > e.t);
    return { s: at(e), t: e.t, min: Math.round(((next?.t ?? e.t) - e.t) / 60) };
  });
  const marks = ev.filter(e => e.event === 'window_open' || e.event === 'hard_brake').map(e => ({ s: at(e), kind: e.event, t: e.t }));
  const straight = longestStraight(course, L);
  if (straight) straight.km = ((straight.s2 - straight.s1) / L) * (log.endDist / 1000);

  // 고리: 우리 차 바퀴 자국 위. 길 따라가기는 더 촘촘하다.
  // 11/10 슈팅 개편: 공룡 잡기에서는 줄지어 선 고리를 뺐다(조준과 다투던 곁가지). 기록 사건 자리의 금색 보급 고리만 남는다.
  const rings = [];
  if (mode === 'follow') for (let s = 80; s <= V * T_DRIVE - 20; s += 40) rings.push({ s, x: dad(s), y: 1.3, gold: null, state: 0 });
  const gold = (s, kind) => {
    if (mode !== 'follow') { if (s > 120 && s < V * T_DRIVE - 20 && !rings.some(r => Math.abs(r.s - s) < 60)) { rings.push({ s, x: dad(s), y: 1.3, gold: kind, state: 0 }); rings.sort((a, b) => a.s - b.s); } return; }
    let best = null;
    for (const r of rings) if (!r.gold && (!best || Math.abs(r.s - s) < Math.abs(best.s - s))) best = r;
    if (best && Math.abs(best.s - s) < 90) best.gold = kind;
  };
  tunnels.forEach(t => gold(t.s1 + 10, 'tunnel'));
  rests.forEach(r => gold(r.s, 'rest'));
  if (daypart(log) === 'night') for (let s = 600; s < V * T_DRIVE; s += 1500) gold(s, 'night');

  // 보스 3종(브론토·트리케라·스테고): 등장 위치는 기록 사건에서 정해진다(공룡 멈추기만). 패턴은 game.js updateBoss.
  const bosses = [];
  if (mode === 'dino') {
    if (tunnels.length) bosses.push({ kind: 'bronto', s: Math.min(tunnels[0].s2 + 60, L - 1400), why: '터널 출구 매복', ...BOSS.bronto });
    if (straight) bosses.push({ kind: 'trike', s: straight.s1 + 40, why: '긴 직선 길 돌진', ...BOSS.trike });
    if (rains.length) bosses.push({ kind: 'stego', s: Math.min(rains[0].s1 + 200, L - 1400), why: '비 구간 꼬리 가시 튕김', ...BOSS.stego });
    // 보스끼리 겹치면 뒤의 것을 패턴 길이만큼 미룬다
    bosses.sort((a, b) => a.s - b.s);
    for (let i = 1; i < bosses.length; i++) bosses[i].s = Math.max(bosses[i].s, bosses[i - 1].s + bosses[i - 1].span * V + 200);
    for (let i = bosses.length - 1; i >= 0; i--) if (bosses[i].s > V * (T_DRIVE - 30)) bosses.splice(i, 1);
  }
  const bossZone = s => bosses.some(b => s >= b.s - 40 && s <= b.s + b.span * V + 160);

  // 주행거리가 길수록 랩터가 많다(75km 기준 1배)
  const crowd = Math.min(1.6, Math.max(0.6, log.totalKm / 75));
  const obstacles = [], enemies = [];
  const OBS_GAP = mode === 'dino' ? [0, 4.6, 3.4, 2.4] : [0, 3.4, 2.4, 1.5];   // 슈팅에서는 고깔을 줄였다(조준하며 피할 만큼만)
  if (mode === 'dino') {
    for (let t = 22; t < 162;) { const s = V * t; obstacles.push({ kind: 'cone', s, x: dad(s) + (rng() < 0.5 ? -1 : 1) * LANE }); t += OBS_GAP[phaseAt(t)] * (0.8 + rng() * 0.4); }
    // 연습 공룡(조작 익히기): 3초 랩터 · 6초 꼬마 랩터 둘(양쪽) · 9초 큰 랩터. 천천히 길로 나오고, 우리 차에 닿아도 생명은 그대로
    // (10/31: 꼬마 랩터만 셋이라 지루했다 → 세 종류를 처음부터 다 보여 준다)
    for (const [t, kind, sides] of [[3, 'mid', [-1]], [6, 'small', [1, -1]], [9, 'big', [1]]]) {
      for (const sd of sides) enemies.push({ s: V * t + DAD_AHEAD + 150, side: sd, x: sd * 9, y: 0, kind, ...RAPTOR[kind], run: 2, weave: 0.6, practice: true, state: 'wait', off: rng() * 6, ft: 0, wave: -1 });
    }
    // 공룡 파도(P0-1): 길가 풀숲(x=±9)에서 기다리다 우리 차가 다가오면 우리 차로 달려든다.
    // 파도 시각 t에 예고가 뜨도록 자리 s = 그때 우리 차 위치 + 예고 거리(150m)
    let w = 0;
    for (let t = 12; t < 154; w++) {
      const ph = PHASES[phaseAt(t)], s0 = V * t + DAD_AHEAD + 150;
      if (!bossZone(s0)) {
        const kind = w % 5 === 4 ? 'big' : w % 4 === 3 ? 'small' : 'mid';
        const n = kind === 'small' ? 2 + (phaseAt(t) >= 2 ? 2 : 0) : kind === 'big' ? 1 + (phaseAt(t) >= 2 ? 1 : 0) : Math.max(2, Math.min(6, Math.round(ph.waveN * crowd)));
        const side = w % 2 ? 1 : -1;
        for (let i = 0; i < n; i++) {
          // 꼬마 랩터 2마리는 동시에 양쪽, 집중 구간부터는 파도 안에서 좌우 번갈아
          const sd = kind === 'small' ? (i % 2 ? 1 : -1) : ph.both && i % 2 ? -side : side;
          enemies.push({ s: s0 + (kind === 'small' ? 0 : i * 16), side: sd, x: sd * 9, y: 0, kind, ...RAPTOR[kind], state: 'wait', off: rng() * 6, ft: 0, wave: w });
        }
      }
      t += ph.waveGap;
    }
  } else {
    // 비 구간은 물웅덩이, 그 밖은 자국 옆 고깔. 자국 위에는 놓지 않는다.
    for (let t = 22; t < 162;) {
      const s = V * t, wet = rains.some(r => s >= r.s1 && s <= r.s2), side = rng() < 0.5 ? -1 : 1;
      obstacles.push({ kind: wet ? 'puddle' : 'cone', s, x: dad(s) + side * LANE });
      t += OBS_GAP[phaseAt(t)] * (wet ? 0.7 : 1.1) * (0.8 + rng() * 0.4);
    }
  }
  enemies.sort((a, b) => a.s - b.s);
  // s0 = 풀숲에서 기다리는 자리(바뀌지 않는다) · cx = 지금 옆 자리 · r·rv = 우리 차 뒤 거리와 따라붙는 속도(game.js 가 쓴다)
  for (const e of enemies) { e.s0 = e.s; e.cx = e.x; e.r = 0; e.rv = 0; }
  obstacles.sort((a, b) => a.s - b.s);

  // 사건 칩: 기록 사건을 기록 시각과 함께 보여 준다. 급제동은 운전 행동이라 칩으로 띄우지 않는다.
  const chips = [{ s: 20, key: 'start', text: `우리 차는 ${log.start}에 ${log.from}을 출발했어` }];
  tunnels.forEach(t => chips.push({ s: t.s1 - 30, key: 'tunnel', text: `우리 차: 터널 진입 (기록 ${clockOf(log, t.t)})` }));
  rests.forEach(r => chips.push({ s: r.s - 120, key: 'rest', text: `우리 차: 휴게소 ${r.min}분 (기록 ${clockOf(log, r.t)})` }));
  rains.forEach(r => chips.push({ s: r.s1, key: 'rain', text: `우리 차: 비 시작 (기록 ${clockOf(log, r.t)})` }));
  marks.filter(m => m.kind === 'window_open').forEach(m => chips.push({ s: m.s - 40, key: 'window', text: `우리 차 창문이 열렸어 (기록 ${clockOf(log, m.t)})` }));
  if (straight && mode === 'dino') chips.push({ s: straight.s1, key: 'straight', text: `긴 직선 길 ${Math.round(straight.km * 10) / 10}km · 뭔가 달려와요!` });
  const end = log.stop;
  chips.push({ s: V * T_DRIVE - 10, key: 'end', text: end.kind === 'charge' ? `${log.to} 충전소 · 충전 ${end.from}% → ${end.to}%` : end.kind === 'fuel' ? `${log.to} 주유소 · 주유 ${end.min}분` : `${log.to} 도착 · 주차선 가운데에 세워요` });
  chips.sort((a, b) => a.s - b.s);

  return {
    log, mode, L, V, T_DRIVE, T_END, LANE, DAD_AHEAD, course, dad, daypart: daypart(log), crowd,
    rings, tunnels, rains, rests, marks, straight, obstacles, enemies, bosses, chips, end,
  };
}

// 우리 차 차선: 기록 궤적의 굽은 정도에서 나온다. 많이 굽은 곳에서 옆 차선으로 옮긴다(속도·깜빡이는 쓰지 않는다).
function makeDadLane(course, L) {
  const DS = 5, n = Math.ceil((L + 400) / DS), k = new Float64Array(n);
  const head = s => { const c = course.sample(s); return Math.atan2(c.tx, c.tz); };
  for (let i = 0; i < n; i++) {
    const s = i * DS;
    let d = head(s + 15) - head(s - 15);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    k[i] = d / 30;
  }
  const sorted = [...k].map(Math.abs).sort((a, b) => a - b), K0 = sorted[Math.floor(n * 0.7)];
  let lane = new Float64Array(n);
  for (let i = 0; i < n; i++) lane[i] = Math.abs(k[i]) > K0 ? Math.sign(k[i]) * LANE : 0;
  for (let pass = 0; pass < 3; pass++) lane = smooth(lane, 8);
  return s => {
    const u = Math.max(0, Math.min(n - 2, s / DS)), i = Math.floor(u), f = u - i;
    return lane[i] + (lane[i + 1] - lane[i]) * f;
  };
}

// 가장 긴 직선 구간(굽은 정도가 작은 곳이 이어진 길이)
function longestStraight(course, L) {
  const DS = 10, head = s => { const c = course.sample(s); return Math.atan2(c.tx, c.tz); };
  let best = null, start = null;
  for (let s = 400; s <= V * T_DRIVE - 300; s += DS) {
    let d = head(s + DS) - head(s);
    d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
    if (d < 0.004) { start ??= s; }
    else if (start !== null) { if (!best || s - start > best.s2 - best.s1) best = { s1: start, s2: s }; start = null; }
  }
  if (!best || best.s2 - best.s1 < 200) return null;
  return best;
}

// 기록의 위·경도를 평면에 펴고, 길이 L로 줄인 뒤 크게 다듬어 부드러운 도로로 만든다.
function makeCourse(recs, L) {
  const lat0 = recs[0].lat, lon0 = recs[0].lon, kx = Math.cos(lat0 * Math.PI / 180) * 111320;
  const pts = [];
  for (const r of recs) {
    const p = [(r.lon - lon0) * kx, -(r.lat - lat0) * 110540];
    const q = pts.at(-1);
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1) pts.push(p);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum.at(-1), k = L / len, DS = 5, n = Math.round(L / DS) + 1;
  let xs = new Float64Array(n), zs = new Float64Array(n);
  for (let i = 0, j = 0; i < n; i++) {
    const d = (i * DS) / k;
    while (j < cum.length - 2 && cum[j + 1] < d) j++;
    const f = Math.min(1, Math.max(0, (d - cum[j]) / ((cum[j + 1] - cum[j]) || 1)));
    xs[i] = (pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f) * k;
    zs[i] = (pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f) * k;
  }
  // 양 끝을 직선으로 늘린 뒤 다듬는다. 그냥 다듬으면 끝부분이 뭉쳐 방향이 틀어진다.
  const E = 160, N = n + 2 * E, ext = arr => {
    const out = new Float64Array(N), d0 = (arr[20] - arr[0]) / 20, d1 = (arr[n - 1] - arr[n - 21]) / 20;
    for (let i = 0; i < N; i++) {
      const j = i - E;
      out[i] = j < 0 ? arr[0] + d0 * j : j >= n ? arr[n - 1] + d1 * (j - n + 1) : arr[j];
    }
    return out;
  };
  xs = ext(xs); zs = ext(zs);
  // 다듬는 폭 40→24(10/31): 실제 길(경부고속도로 굽이·나들목)이 보이게 덜 뭉갠다
  for (let pass = 0; pass < 3; pass++) { xs = smooth(xs, 24); zs = smooth(zs, 24); }
  const sample = s => {
    const u = s / DS + E, i = Math.max(0, Math.min(N - 2, Math.floor(u))), f = u - i;
    const x = xs[i] + (xs[i + 1] - xs[i]) * f, z = zs[i] + (zs[i + 1] - zs[i]) * f;
    const a = Math.max(0, Math.min(N - 7, Math.floor(u) - 3)), b = a + 6;
    const tx = xs[b] - xs[a], tz = zs[b] - zs[a], m = Math.hypot(tx, tz) || 1;
    return { x, z, tx: tx / m, tz: tz / m };
  };
  return { sample, n, DS };
}

function smooth(arr, r) {
  const n = arr.length, out = new Float64Array(n), pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + arr[i];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - r), b = Math.min(n - 1, i + r);
    out[i] = (pre[b + 1] - pre[a]) / (b - a + 1);
  }
  return out;
}
