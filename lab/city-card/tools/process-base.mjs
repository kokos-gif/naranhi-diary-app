// 받은 지도 자료를 카드 창에 맞게 자르고 줄여서 모듈 하나로 만든다.
import { readFileSync, writeFileSync } from 'node:fs';
import { toKm, inWin, winBbox } from './geo.mjs';

const RAW = './raw';   // tools 폴더에서 실행한다
const OUT = '../basemap-seoul-sokcho.js';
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
function dedupe(lines, grid, cell = 0.25) {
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

// ── 도로
const roadsRaw = load('roads');
const grid = new Set(), roads = {};
for (const cls of ['motorway', 'trunk']) {
  const ways = roadsRaw.filter(w => w.tags?.highway === cls).map(geomOf).filter(l => l.length > 1);
  const ch = chain(ways).flatMap(l => clip(l)).map(l => simplify(l, 0.1)).filter(l => lenKm(l) > (cls === 'trunk' ? 1.2 : 0.6));
  roads[cls] = dedupe(ch, grid);
  console.log(cls, 'ways', ways.length, 'chains', ch.length, 'kept', roads[cls].length, 'pts', count(roads[cls]));
}

// ── 강
const byName = new Map();
for (const w of load('rivers')) { const n = w.tags?.name; if (!n || !/[가-힣]/.test(n)) continue; const g = geomOf(w); if (g.length > 1) { if (!byName.has(n)) byName.set(n, []); byName.get(n).push(g); } }
const BIG = new Set(['한강', '북한강', '남한강', '소양강', '임진강']);
const rivers = [];
for (const [n, ways] of byName) {
  const ls = chain(ways).flatMap(l => clip(l)).map(l => simplify(l, 0.12));
  const total = ls.reduce((s, l) => s + lenKm(l), 0);
  if (total < 22 && !BIG.has(n)) continue;
  rivers.push({ n, km: Math.round(total), w: BIG.has(n) ? 2 : 1, p: ls.filter(l => lenKm(l) > 1).map(enc) });
}
rivers.sort((a, b) => b.km - a.km);
console.log('rivers', rivers.map(r => `${r.n}${r.km}`).join(' '), 'pts', rivers.reduce((s, r) => s + r.p.reduce((t, a) => t + a.length / 2, 0), 0));

// ── 해안선
const coastAll = chain(load('coast').map(geomOf).filter(l => l.length > 1));
const mean = l => l.reduce((s, p) => s + p[0], 0) / l.length;
const east = coastAll.filter(l => mean(l) > 128).sort((a, b) => lenKm(b) - lenKm(a))[0];
console.log('east coast', east.length, 'pts', lenKm(east).toFixed(0), 'km', east[0], east.at(-1), 'bbox', winBbox());
const eastS = simplify(east, 0.08);
const sea = eastS.concat([[131.5, eastS.at(-1)[1]], [131.5, eastS[0][1]]]);
const coast = coastAll.flatMap(l => clip(l, 30)).map(l => simplify(l, 0.08)).filter(l => lenKm(l) > 2.5);
console.log('coast lines', coast.length, 'pts', count(coast), 'sea pts', sea.length, 'west lines', coast.filter(l => mean(l) < 128).length);

// ── 산 · 지명
const pts = load('points');
// 널리 알려진 산만 고른다: [지도 자료의 봉우리 이름, 카드에 적을 산 이름, 높이 범위(같은 이름 구분)]
const MOUNTS = [['대청봉', '설악산', 1650, 1750], ['점봉산', '점봉산', 1380, 1460], ['방태산', '방태산'], ['가리봉', '가리봉', 1450, 1560], ['계방산', '계방산'], ['비로봉', '오대산', 1500, 1600],
  ['화악산', '화악산'], ['대암산', '대암산'], ['태기산', '태기산'], ['백덕산', '백덕산'], ['비로봉', '치악산', 1200, 1320], ['용문산', '용문산'], ['명지산', '명지산'], ['가리산', '가리산', 1000, 1100],
  ['공작산', '공작산'], ['백운대', '북한산'], ['천마산', '천마산', 780, 840], ['운악산', '운악산'], ['황병산', '황병산'], ['오음산', '오음산'], ['유명산', '유명산'], ['축령산', '축령산'], ['사명산', '사명산'], ['향로봉', '향로봉', 1250, 1350], ['광덕산', '광덕산', 1000, 1100]];
const peakNodes = pts.filter(e => e.tags?.natural === 'peak' && inWin([e.lon, e.lat], -24));
const peaks = [];
for (const [src, name, lo = 500, hi = 2000] of MOUNTS) {
  const e = peakNodes.filter(q => q.tags.name.split(/[ (]/)[0] === src && parseFloat(q.tags.ele) >= lo && parseFloat(q.tags.ele) <= hi).sort((a, b) => parseFloat(b.tags.ele) - parseFloat(a.tags.ele))[0];
  if (!e) { console.log('  산 없음:', name); continue; }
  peaks.push({ n: name, ele: Math.round(parseFloat(e.tags.ele)), lon: +e.lon.toFixed(4), lat: +e.lat.toFixed(4) });
}
console.log('peaks', peaks.map(p => `${p.n}${p.ele}`).join(' '));

const WANT = ['남양주', '가평', '춘천', '홍천', '인제', '양양', '하남', '의정부', '구리', '양평', '포천', '화천', '양구', '간성', '강릉', '원주', '횡성', '평창', '철원', '동두천', '성남', '광주', '여주', '이천', '양주', '주문진', '거진', '진부', '원통', '정선', '영월', '용인', '수원', '고양', '파주', '김포', '부천', '안양', '대관령', '기린', '신남', '설악', '연천', '속초', '서울'];
const placeNodes = pts.filter(e => e.tags?.place);
const places = [];
for (const w of WANT) {
  const cands = placeNodes.filter(e => [w, w + '시', w + '읍', w + '군', w + '특별시'].includes(e.tags.name));
  if (!cands.length) { console.log('  없음:', w); continue; }
  const e = cands.sort((a, b) => (a.tags.place === 'city' ? 0 : 1) - (b.tags.place === 'city' ? 0 : 1))[0];
  if (!inWin([e.lon, e.lat], -16)) continue;
  places.push({ n: w, k: e.tags.place === 'city' ? 'c' : 't', lon: +e.lon.toFixed(4), lat: +e.lat.toFixed(4) });
}
console.log('places', places.map(p => p.n + p.k).join(' '), '| 창 안의 지명 점', placeNodes.filter(e => inWin([e.lon, e.lat])).length);

const BASE = { motor: roads.motorway.map(enc), trunk: roads.trunk.map(enc), rivers: rivers.map(({ n, w, p }) => ({ n, w, p })), coast: coast.map(enc), sea: enc(sea), peaks, places };
const js = `// 서울 → 속초 카드 뒷면의 바탕 지도(시안용). OpenStreetMap 자료를 카드 창에 맞게 자르고 줄인 것이다.
// 좌표는 정수 쌍 [(경도-126)×10000, (위도-36)×10000, …]. 고속도로·주요 국도 · 이름 있는 강 · 해안선 · 산봉우리 · 지명.
// 자료 © OpenStreetMap contributors (ODbL)
export const BASE = ${JSON.stringify(BASE)};
`;
writeFileSync(OUT, js);
console.log('written', (js.length / 1024).toFixed(0), 'KB');
