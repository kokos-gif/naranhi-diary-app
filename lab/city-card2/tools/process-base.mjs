// 받은 지도 자료를 카드 창에 맞게 자르고 줄여서 모듈 하나(../basemap-seoul-<id>.js)로 만든다.
// 사용: tools 폴더에서 node process-base.mjs <도시 id>   (먼저 fetch-route · fetch-base)
import { readFileSync, writeFileSync } from 'node:fs';
import { ID, PLACE, ROUTE, WIN, toKm, unscr, inWin, SC } from './geo.mjs';

const RAW = `./raw/${ID}`;
const OUT = `../basemap-seoul-${ID}.js`;
const K = 4.3 / SC;   // 속초 카드(약 4.3 px/km)에 맞춘 허용치를 다른 축척에서도 같은 화면 크기로 쓴다
const load = n => JSON.parse(readFileSync(`${RAW}/${n}.json`, 'utf8')).elements;
const geomOf = w => (w.geometry || []).filter(Boolean).map(g => [g.lon, g.lat]);
const key = p => p[0].toFixed(7) + ',' + p[1].toFixed(7);
const lenKm = l => { let s = 0, a = toKm(l[0]); for (let i = 1; i < l.length; i++) { const b = toKm(l[i]); s += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; } return s; };

function chain(lines) {
  const starts = new Map(), ends = new Map();
  const push = (m, k, i) => { if (!m.has(k)) m.set(k, []); m.get(k).push(i); };
  lines.forEach((l, i) => { push(starts, key(l[0]), i); push(ends, key(l.at(-1)), i); });
  const used = new Uint8Array(lines.length), out = [];
  for (let i = 0; i < lines.length; i++) {
    if (used[i]) continue; used[i] = 1;
    const fwd = [lines[i]];
    for (let tail = lines[i]; ;) { const j = (starts.get(key(tail.at(-1))) || []).find(k => !used[k]); if (j === undefined) break; used[j] = 1; tail = lines[j]; fwd.push(tail.slice(1)); }
    const back = [];
    for (let head = lines[i]; ;) { const j = (ends.get(key(head[0])) || []).find(k => !used[k]); if (j === undefined) break; used[j] = 1; head = lines[j]; back.unshift(head.slice(0, -1)); }
    out.push([].concat(...back, ...fwd));
  }
  return out;
}
function clip(line, m = 40) {
  const ins = line.map(p => inWin(p, m)), out = []; let cur = null;
  for (let i = 0; i < line.length; i++) {
    if (ins[i] || ins[i - 1] || ins[i + 1]) (cur ??= []).push(line[i]);
    else if (cur) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur);
  return out.filter(l => l.length > 1);
}
function simplify(line, tol) {
  const P = line.map(toKm), keep = new Uint8Array(line.length); keep[0] = keep[line.length - 1] = 1;
  const st = [[0, line.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); if (b - a < 2) continue;
    const [ax, ay] = P[a], dx = P[b][0] - ax, dy = P[b][1] - ay, L = Math.hypot(dx, dy);
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = L < 1e-6 ? Math.hypot(P[i][0] - ax, P[i][1] - ay) : Math.abs((P[i][0] - ax) * dy - (P[i][1] - ay) * dx) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return line.filter((_, i) => keep[i]);
}
// 마주 보는 두 차로처럼 거의 겹치는 선은 하나만 남긴다
function dedupe(lines, grid, cell = 0.25 * K) {
  const out = [];
  const cellsOf = l => {
    const P = l.map(toKm), cs = [];
    for (let i = 1; i < P.length; i++) {
      const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (cell * 0.5)));
      for (let k = 0; k <= n; k++) cs.push([Math.floor((P[i - 1][0] + dx * k / n) / cell), Math.floor((P[i - 1][1] + dy * k / n) / cell)]);
    }
    return cs;
  };
  for (const l of [...lines].sort((a, b) => lenKm(b) - lenKm(a))) {
    const cs = cellsOf(l); let hit = 0;
    for (const [cx, cy] of cs) {
      let h = false;
      for (let dx = -1; dx <= 1 && !h; dx++) for (let dy = -1; dy <= 1; dy++) if (grid.has((cx + dx) + ':' + (cy + dy))) { h = true; break; }
      if (h) hit++;
    }
    if (hit / cs.length > 0.8) continue;
    for (const [cx, cy] of cs) grid.add(cx + ':' + cy);
    out.push(l);
  }
  return out;
}
const enc = l => l.flatMap(([lon, lat]) => [Math.round((lon - 126) * 1e4), Math.round((lat - 36) * 1e4)]);
const count = ls => ls.reduce((s, l) => s + l.length, 0);

// 길 위의 가장 가까운 점까지 거리(km)와 출발부터의 거리(km)
const RK = ROUTE.line.map(toKm), CUM = [0];
for (let i = 1; i < RK.length; i++) CUM.push(CUM[i - 1] + Math.hypot(RK[i][0] - RK[i - 1][0], RK[i][1] - RK[i - 1][1]));
const onRoute = ll => {
  const [x, y] = toKm(ll); let best = { d: 1e9, i: 0 };
  RK.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < best.d) best = { d, i }; });
  return { off: best.d, along: CUM[best.i] * ROUTE.km / CUM.at(-1) };
};

// ── 도로
const roadsRaw = load('roads');
const grid = new Set(), roads = {};
for (const cls of ['motorway', 'trunk']) {
  const ways = roadsRaw.filter(w => w.tags?.highway === cls).map(geomOf).filter(l => l.length > 1);
  const ch = chain(ways).flatMap(l => clip(l)).map(l => simplify(l, 0.1 * K)).filter(l => lenKm(l) > (cls === 'trunk' ? 1.2 : 0.6) * K);
  roads[cls] = dedupe(ch, grid);
  console.log(cls, 'ways', ways.length, 'chains', ch.length, 'kept', roads[cls].length, 'pts', count(roads[cls]));
}

// ── 강
const byName = new Map();
for (const w of load('rivers')) { const n = w.tags?.name; if (!n || !/[가-힣]/.test(n)) continue; const g = geomOf(w); if (g.length > 1) { if (!byName.has(n)) byName.set(n, []); byName.get(n).push(g); } }
const BIG = new Set(['한강', '북한강', '남한강', '소양강', '임진강', '낙동강', '금강', '섬진강', '영산강', '남강', '만경강']);
const rivers = [];
for (const [n, ways] of byName) {
  const ls = chain(ways).flatMap(l => clip(l)).map(l => simplify(l, 0.12 * K));
  const total = ls.reduce((s, l) => s + lenKm(l), 0);
  if (total < 22 * K && !BIG.has(n)) continue;
  rivers.push({ n, km: Math.round(total), w: BIG.has(n) ? 2 : 1, p: ls.filter(l => lenKm(l) > 1 * K).map(enc) });
}
rivers.sort((a, b) => b.km - a.km);
console.log('rivers', rivers.length, rivers.slice(0, 14).map(r => `${r.n}${r.km}`).join(' '));

// ── 해안선(그리는 선)
const coastAll = chain(load('coast').map(geomOf).filter(l => l.length > 1));
const coast = coastAll.flatMap(l => clip(l, 30)).map(l => simplify(l, 0.08 * K)).filter(l => lenKm(l) > 2.5 * K);
console.log('coast chains', coastAll.length, 'lines', coast.length, 'pts', count(coast));

// ── 바다 칸: 카드 창을 3px 칸으로 나눠 바다인지 정한다.
// OpenStreetMap 해안선은 육지가 왼쪽이다. 해안선 가까운 칸은 가장 가까운 선의 어느 쪽인지로 정하고,
// 먼 칸은 이웃 칸에서 번져 나가며 채운다(해안선을 넘지 않는다). 해안선이 없으면 전부 육지.
const CELL = 3, GW = Math.ceil((WIN.x1 - WIN.x0) / CELL), GH = Math.ceil((WIN.y1 - WIN.y0) / CELL);
let seaRows = null;
if (coastAll.length) {
  const segs = [];
  for (const l of coastAll) {
    if (lenKm(l) < 0.6 * K) continue;
    const closed = key(l[0]) === key(l.at(-1));
    const s = simplify(l, 0.03 * K).map(toKm), base = segs.length, n = s.length - 1;
    for (let i = 0; i < n; i++) segs.push({ a: s[i], b: s[i + 1], prev: i > 0 ? base + i - 1 : (closed ? base + n - 1 : -1), next: i < n - 1 ? base + i + 1 : (closed ? base : -1) });
  }
  const BAND = 12 / SC, HS = BAND;        // 해안선에서 12px 안쪽은 직접 판정
  const hash = new Map(), hk = (i, j) => i + ':' + j;
  segs.forEach((s, si) => {
    const i0 = Math.floor(Math.min(s.a[0], s.b[0]) / HS), i1 = Math.floor(Math.max(s.a[0], s.b[0]) / HS);
    const j0 = Math.floor(Math.min(s.a[1], s.b[1]) / HS), j1 = Math.floor(Math.max(s.a[1], s.b[1]) / HS);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = hk(i, j); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(si); }
  });
  const cr = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  const sideOf = (p, si, t) => {
    const s = segs[si];
    if (t > 1e-6 && t < 1 - 1e-6) return cr(s.a, s.b, p) < 0 ? 1 : 0;
    const atStart = t <= 1e-6, o = atStart ? s.prev : s.next;
    if (o < 0) return cr(s.a, s.b, p) < 0 ? 1 : 0;
    const s1 = atStart ? segs[o] : s, s2 = atStart ? s : segs[o];      // s1 이 꼭짓점에서 끝나고 s2 가 시작
    const c1 = cr(s1.a, s1.b, p), c2 = cr(s2.a, s2.b, p);
    if ((c1 < 0) === (c2 < 0)) return c1 < 0 ? 1 : 0;
    const turn = (s1.b[0] - s1.a[0]) * (s2.b[1] - s2.a[1]) - (s1.b[1] - s1.a[1]) * (s2.b[0] - s2.a[0]);
    return turn > 0 ? 1 : 0;                                            // 왼쪽으로 꺾인 모서리의 바깥 = 바다
  };
  const lab = new Int8Array(GW * GH).fill(-1);
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const p = unscr([WIN.x0 + (gx + 0.5) * CELL, WIN.y0 + (gy + 0.5) * CELL]);
    const ci = Math.floor(p[0] / HS), cj = Math.floor(p[1] / HS);
    let best = null;
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const si of hash.get(hk(i, j)) || []) {
      const { a, b } = segs[si], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
      const d = Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]);
      if (!best || d < best.d - 1e-9) best = { d, si, t };
    }
    if (best && best.d <= BAND) lab[gy * GW + gx] = sideOf(p, best.si, best.t);
  }
  // 번져 나가기
  let q = [];
  for (let i = 0; i < lab.length; i++) if (lab[i] >= 0) q.push(i);
  while (q.length) {
    const nq = [];
    for (const i of q) {
      const x = i % GW, y = (i / GW) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const k = ny * GW + nx; if (lab[k] < 0) { lab[k] = lab[i]; nq.push(k); }
      }
    }
    q = nq;
  }
  const rows = [];
  let seaN = 0;
  for (let gy = 0; gy < GH; gy++) {
    const row = [gy];
    for (let gx = 0; gx < GW;) {
      if (lab[gy * GW + gx] !== 1) { gx++; continue; }
      const x0 = gx; while (gx < GW && lab[gy * GW + gx] === 1) gx++;
      row.push(x0, gx); seaN += gx - x0;
    }
    if (row.length > 1) rows.push(row);
  }
  seaRows = { cell: CELL, rows };
  console.log('sea cells', seaN, '/', GW * GH, `(${(seaN / GW / GH * 100).toFixed(0)}%)`, 'rows', rows.length);
}

// ── 산: 창 안에서 높은 봉우리부터, 서로 90px 넘게 떨어진 것만(널리 알려진 산은 산 이름으로 바꿔 적는다)
const pts = load('points');
const ALIAS = [['대청봉', '설악산', 1680, 1730], ['비로봉', '오대산', 1540, 1590], ['비로봉', '치악산', 1260, 1310], ['비로봉', '소백산', 1420, 1460], ['비로봉', '팔공산', 1170, 1210],
  ['천왕봉', '지리산', 1890, 1930], ['천왕봉', '속리산', 1040, 1070], ['천왕봉', '비슬산', 1070, 1100], ['향적봉', '덕유산', 1600, 1630], ['상왕봉', '가야산', 1410, 1450], ['칠불봉', '가야산', 1410, 1450],
  ['천황봉', '계룡산', 830, 860], ['천왕봉', '계룡산', 830, 860], ['마천대', '대둔산', 860, 890], ['고당봉', '금정산', 790, 810], ['백운대', '북한산', 820, 850], ['영봉', '월악산', 1080, 1110]];
const peakNodes = pts.filter(e => e.tags?.natural === 'peak' && parseFloat(e.tags.ele) >= 400 && inWin([e.lon, e.lat], -24))
  .map(e => ({ src: e.tags.name.split(/[ (]/)[0], ele: Math.round(parseFloat(e.tags.ele)), lon: +e.lon.toFixed(4), lat: +e.lat.toFixed(4) }))
  .filter(e => /[가-힣]/.test(e.src) && !['서울', '부산', '대구', '광주', '대전', '울산', '인천'].includes(e.src)).sort((a, b) => b.ele - a.ele);
const peaks = [];
for (const e of peakNodes) {
  if (peaks.length >= 12) break;
  const [x, y] = toKm([e.lon, e.lat]);
  if (peaks.some(p => { const [px, py] = toKm([p.lon, p.lat]); return Math.hypot(px - x, py - y) < 90 / SC; })) continue;
  const al = ALIAS.find(([s, , lo, hi]) => s === e.src && e.ele >= lo && e.ele <= hi);
  peaks.push({ n: al ? al[1] : e.src, ele: e.ele, lon: e.lon, lat: e.lat });
}
console.log('peaks', peaks.map(p => `${p.n}${p.ele}`).join(' '));

// ── 지명: 창 안의 시(city) + 길 가까운 읍(town). 이름 끝의 시·군·읍은 뗀다
const strip = n => n.replace(/(특별자치시|특별자치도|특별시|광역시|시|군|읍|면)$/, '');
const seen = new Set(), cands = [];
for (const e of pts.filter(e => e.tags?.place && e.tags?.name)) {
  const n = strip(e.tags.name.split(/[ (]/)[0]);
  if (!/^[가-힣]{2,4}$/.test(n) || seen.has(n) || !inWin([e.lon, e.lat], -16)) continue;
  const r = onRoute([e.lon, e.lat]), city = e.tags.place === 'city';
  if (!city && r.off > 4) continue;
  seen.add(n);
  cands.push({ n, k: city ? 'c' : 't', lon: +e.lon.toFixed(4), lat: +e.lat.toFixed(4), off: r.off, along: r.along });
}
const places = cands.filter(p => p.k === 'c').sort((a, b) => a.off - b.off).slice(0, 18)
  .concat(cands.filter(p => p.k === 't').sort((a, b) => a.off - b.off).slice(0, 6))
  .map(({ n, k, lon, lat }) => ({ n, k, lon, lat }));
// 지나온 곳: 길에서 5km 안의 지명을 시부터, 서로 충분히 떨어지게 5곳까지
const towns = [];
for (const p of cands.filter(p => p.off <= 5 && p.n !== ROUTE.from && p.n !== ROUTE.to && p.along > ROUTE.km * 0.12 && p.along < ROUTE.km * 0.94)
  .sort((a, b) => (a.k === 'c' ? 0 : 1) - (b.k === 'c' ? 0 : 1) || a.off - b.off)) {
  if (towns.length >= 5) break;
  if (towns.some(t => Math.abs(t.along - p.along) < ROUTE.km / 7)) continue;
  towns.push(p);
}
towns.sort((a, b) => a.along - b.along);
console.log('places', places.map(p => p.n + p.k).join(' '));
console.log('towns', towns.map(t => `${t.n}@${t.along.toFixed(0)}(${t.off.toFixed(1)})`).join(' '));

const BASE = {
  motor: roads.motorway.map(enc), trunk: roads.trunk.map(enc), rivers: rivers.map(({ n, w, p }) => ({ n, w, p })), coast: coast.map(enc), seaRows,
  peaks, places, towns: towns.map(({ n, lon, lat }) => ({ name: n, lon, lat })),
};
const js = `// ${ROUTE.from} → ${ROUTE.to} 카드 뒷면의 바탕 지도(시안용). OpenStreetMap 자료를 카드 창에 맞게 자르고 줄인 것이다.
// 좌표는 정수 쌍 [(경도-126)×10000, (위도-36)×10000, …]. 고속도로·주요 국도 · 이름 있는 강 · 해안선 · 바다 칸(3px) · 산봉우리 · 지명.
// 자료 © OpenStreetMap contributors (ODbL)
export const BASE = ${JSON.stringify(BASE)};
`;
writeFileSync(OUT, js);
console.log(PLACE.ko, 'written', (js.length / 1024).toFixed(0), 'KB');
