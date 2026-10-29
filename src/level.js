// 기록 → 코스·고리·상대·장애물 배치. 규칙만 쓴다: 같은 기록이면 언제나 같은 판이 나온다.
// 좌표계: s = 코스를 따라간 거리, x = 오른쪽(+) 옆 거리, y = 기준 고도(BASE)에서의 높이.
export const V = 40, T_FLY = 165, T_END = 180, BASE = 22;
export const PHASES = [
  { until: 20, name: '조작 익히기' },
  { until: 80, name: '출발! 장애물과 익룡' },
  { until: 140, name: '집중 전투' },
  { until: 165, name: '마지막 도전' },
  { until: Infinity, name: '충전소에 착륙' },
];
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

export function buildLevel(log) {
  const L = V * T_END;
  const rng = rngFrom('pleos-' + log.id);
  const course = makeCourse(log.records.filter(r => r.dist <= log.chargeDist), L);
  const at = e => (e.dist / log.chargeDist) * L;
  // 아빠 고스트가 지나는 줄. 속도는 일정하고, 운전 행동은 여기에 들어가지 않는다.
  const g = s => 6.5 * Math.sin(s / 95) + 3 * Math.sin(s / 41 + 1.3);
  const h = s => 2.2 * Math.sin(s / 73 + 0.4);

  const rings = [];
  for (let s = 80; s <= V * T_FLY - 20; s += 60) rings.push({ s, x: g(s), y: h(s), gold: null, state: 0 });

  const ev = log.events.filter(e => e.dist <= log.chargeDist);
  const spans = (on, off) => {
    const out = [];
    let open = null;
    for (const e of ev) {
      if (e.event === on) open = e;
      else if (e.event === off && open) { out.push({ s1: at(open), s2: Math.max(at(e), at(open) + 30) }); open = null; }
    }
    return out;
  };
  const tunnels = spans('tunnel_in', 'tunnel_out');
  const rains = spans('rain_on', 'rain_off');
  const rests = ev.filter(e => e.event === 'stop' && e.place === 'rest_area').map(e => ({ s: at(e) }));
  const marks = ev.filter(e => e.event === 'window_open' || e.event === 'hard_brake').map(e => ({ s: at(e), kind: e.event }));

  const gold = (s, kind) => {
    let best = null;
    for (const r of rings) if (!r.gold && (!best || Math.abs(r.s - s) < Math.abs(best.s - s))) best = r;
    if (best && Math.abs(best.s - s) < 90) best.gold = kind;
  };
  tunnels.forEach(t => gold(t.s1 + 10, 'tunnel'));
  rests.forEach(r => gold(r.s, 'rest'));

  const obstacles = [], enemies = [];
  const OBS_GAP = [0, 3.4, 2.4, 1.5], WAVE_GAP = [0, 9, 7, 4.5], WAVE_N = [0, 3, 4, 5];
  const addObstacle = t => {
    const s = V * t, p = phaseAt(t), side = rng() < 0.5 ? -1 : 1;
    const off = (p >= 2 ? 2.9 : 5) + rng() * 4;
    if (rng() < 0.5) obstacles.push({ kind: 'cloud', s, x: g(s) + side * off, y: h(s) + (rng() * 4 - 2) });
    else obstacles.push({ kind: 'tower', s, x: g(s) + side * off, top: h(s) + 0.5 + rng() * 2 });
  };
  const addWave = (t, n) => {
    for (let i = 0; i < n; i++) {
      const s = V * t + i * 16;
      enemies.push({ s, x: g(s) + (rng() * 2 - 1) * 8, y: h(s) + (rng() * 2 - 1) * 3, hp: 2, state: 'angry', off: rng() * 6, ft: 0, side: rng() < 0.5 ? -1 : 1 });
    }
  };
  for (let t = 22; t < 162;) { addObstacle(t); t += OBS_GAP[phaseAt(t)] * (0.8 + rng() * 0.4); }
  for (let t = 26; t < 158;) { addWave(t, WAVE_N[phaseAt(t)]); t += WAVE_GAP[phaseAt(t)]; }
  // 터널에서 아빠 별을 얻은 직후에 쓸 상대가 나온다
  tunnels.forEach(tn => { const t = tn.s2 / V + 3; if (t < 158) addWave(t, 5); });
  enemies.sort((a, b) => a.s - b.s);
  obstacles.sort((a, b) => a.s - b.s);

  const brontos = [];
  for (let s = 300; s < L - 200; s += 520 + rng() * 260) brontos.push({ s, u: (rng() < 0.5 ? -1 : 1) * (26 + rng() * 14), off: rng() * 6 });

  const charge = log.events.find(e => e.event === 'charge_start');
  const chargeEnd = log.events.find(e => e.event === 'charge_end');
  return {
    log, L, V, T_FLY, T_END, BASE, course, g, h, rings, tunnels, rains, rests, marks, obstacles, enemies, brontos,
    charge: { s: L, from: charge?.value ?? null, to: chargeEnd?.value ?? null },
  };
}

// 기록의 위·경도를 평면에 펴고, 길이 L로 줄인 뒤 크게 다듬어 부드러운 비행 코스로 만든다.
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
  for (let pass = 0; pass < 3; pass++) { xs = smooth(xs, 40); zs = smooth(zs, 40); }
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
