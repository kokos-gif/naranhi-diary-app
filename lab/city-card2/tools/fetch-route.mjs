// 공개 경로 서버(OSRM)에서 서울 → 도시 도로 경로를 받아 카드용 자료(../route-seoul-<id>.js)로 줄인다.
// 보내는 것은 출발·도착 좌표뿐이다. 사용: tools 폴더에서 node fetch-route.mjs <도시 id>
import { writeFileSync, mkdirSync } from 'node:fs';
import { SEOUL, byId, PLACES } from '../places.js';

const ID = process.argv[2], P = byId(ID);
if (!P) { console.error('도시 id 를 주세요:', PLACES.map(p => p.id).join(' | ')); process.exit(1); }
const RAW = `./raw/${ID}`;
mkdirSync(RAW, { recursive: true });

const url = `https://router.project-osrm.org/route/v1/driving/${SEOUL.ll.join(',')};${P.ll.join(',')}?overview=full&geometries=geojson&steps=true`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let j = null;
for (let attempt = 1; attempt <= 3 && !j; attempt++) {
  const res = await fetch(url, { headers: { 'User-Agent': 'card-map-study/0.1' } });
  const text = await res.text();
  if (res.ok && text.trimStart().startsWith('{')) j = JSON.parse(text);
  else { console.log('fail', res.status, text.slice(0, 160).replace(/\s+/g, ' ')); await sleep(10000 * attempt); }
}
if (!j || j.code !== 'Ok') { console.error('경로를 받지 못했다'); process.exit(1); }
writeFileSync(`${RAW}/route.json`, JSON.stringify(j));

const r = j.routes[0];
const lat0 = (SEOUL.ll[1] + P.ll[1]) / 2, kx = Math.cos(lat0 * Math.PI / 180) * 111.32, ky = 110.57;
const km = ([lon, lat]) => [lon * kx, lat * ky];

// 선 줄이기(더글러스-포이커, km 기준)
function simplify(line, tol) {
  const Q = line.map(km), keep = new Uint8Array(line.length); keep[0] = keep[line.length - 1] = 1;
  const st = [[0, line.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); if (b - a < 2) continue;
    const [ax, ay] = Q[a], dx = Q[b][0] - ax, dy = Q[b][1] - ay, L = Math.hypot(dx, dy);
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = L < 1e-9 ? Math.hypot(Q[i][0] - ax, Q[i][1] - ay) : Math.abs((Q[i][0] - ax) * dy - (Q[i][1] - ay) * dx) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return line.filter((_, i) => keep[i]);
}
const full = r.geometry.coordinates;
let tol = 0.01, line = simplify(full, tol);
while (line.length > 950) { tol *= 1.2; line = simplify(full, tol); }

// 도로 이름: 이어진 같은 이름 구간을 묶고, 이름마다 전체 길이와 가장 긴 구간의 가운데 점
const cleanRef = s => (String(s || '').split(/[;,]/).map(t => t.trim()).find(t => /^\d+$/.test(t)) || '');
const mid = pts => {
  let total = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const a = km(pts[i - 1]), b = km(pts[i]); seg.push(Math.hypot(b[0] - a[0], b[1] - a[1])); total += seg.at(-1); }
  let acc = 0;
  for (let i = 0; i < seg.length; i++) { if (acc + seg[i] >= total / 2) return pts[i + 1].map(v => +v.toFixed(5)); acc += seg[i]; }
  return pts[0].map(v => +v.toFixed(5));
};
const runs = [];
for (const s of r.legs.flatMap(l => l.steps)) {
  const name = (s.name || '').trim(), ref = cleanRef(s.ref), key = name || ref;
  if (!key) continue;
  const last = runs.at(-1);
  if (last && last.key === key) { last.km += s.distance / 1000; last.pts.push(...s.geometry.coordinates); }
  else runs.push({ key, name, ref, km: s.distance / 1000, pts: [...s.geometry.coordinates] });
}
const byName = new Map();
runs.forEach((u, i) => {
  const o = byName.get(u.key) ?? { name: u.name || `${u.ref}번 도로`, ref: u.name ? u.ref : '', km: 0, best: null, first: i };
  o.km += u.km; if (!o.best || u.km > o.best.km) o.best = u; if (!o.ref && u.name) o.ref = u.ref;
  byName.set(u.key, o);
});
const roads = [...byName.values()].filter(o => o.km >= 3).sort((a, b) => a.first - b.first)
  .map(o => ({ name: o.name, ref: o.ref, km: +o.km.toFixed(1), at: mid(o.best.pts) }));

const ROUTE = {
  from: SEOUL.ko, to: P.ko, km: +(r.distance / 1000).toFixed(1), minutes: Math.round(r.duration / 60), roads, towns: [],
  line: line.map(([lon, lat]) => [+lon.toFixed(5), +lat.toFixed(5)]),
};
const js = `// ${SEOUL.ko} → ${P.ko} 도로 경로(시안용). 공개 경로 서버(OSRM)가 OpenStreetMap 도로 자료로 계산한 길이며 실제 주행 기록이 아니다.
// 자료 © OpenStreetMap contributors (ODbL)
export const ROUTE = ${JSON.stringify(ROUTE)};
`;
writeFileSync(`../route-seoul-${ID}.js`, js);

// 지도를 돌릴 각도 제안: 출발→도착이 카드 대각선(±50°)에 오도록
const a = km(SEOUL.ll), b = km(P.ll), phi = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
console.log(ID, ROUTE.km, 'km', ROUTE.minutes, '분 · 점', full.length, '→', line.length, '(tol', tol.toFixed(3), 'km)');
console.log('도로', roads.map(o => `${o.name}${o.ref ? '(' + o.ref + ')' : ''} ${o.km}`).join(' · '));
console.log('방향', phi.toFixed(1), '° → 권하는 th', Math.round((phi >= 0 ? 50 : -50) - phi), '(지금', P.th, ')');
