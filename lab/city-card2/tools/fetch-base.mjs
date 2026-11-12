// 공개 OpenStreetMap 조회 서버(Overpass)에서 바탕 지도 자료를 받는다. 보내는 것은 지도 범위(네 귀퉁이 좌표)뿐이다.
import { writeFileSync, mkdirSync } from 'node:fs';
import { winBbox, SC } from './geo.mjs';

import { ID } from './geo.mjs';
const OUT = `./raw/${ID}`;   // tools 폴더에서 실행한다: node fetch-base.mjs <도시 id>
mkdirSync(OUT, { recursive: true });
const b = winBbox();
const bbox = [b.s, b.w, b.n, b.e].map(v => v.toFixed(3)).join(',');
console.log('px/km', SC.toFixed(2), 'bbox', bbox);
const head = `[out:json][timeout:170][bbox:${bbox}];`;
const KR = 'area["ISO3166-1"="KR"]["admin_level"="2"]->.kr;';
const Q = {
  roads: `${head}${KR}way["highway"~"^(motorway|trunk)$"](area.kr);out tags geom qt;`,
  rivers: `${head}way["waterway"="river"]["name"];out tags geom qt;`,
  coast: `${head}way["natural"="coastline"];out geom qt;`,
  points: `${head}${KR}(node["natural"="peak"]["name"]["ele"](area.kr);node["place"~"^(city|town)$"]["name"](area.kr););out body qt;`,
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
for (const [name, q] of Object.entries(Q)) {
  let ok = false;
  for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'card-map-study/0.1' },
      body: 'data=' + encodeURIComponent(q),
    });
    const text = await res.text();
    if (res.ok && text.trimStart().startsWith('{')) {
      writeFileSync(`${OUT}/${name}.json`, text);
      const n = JSON.parse(text).elements.length;
      console.log(name, 'ok', n, 'elements', (text.length / 1e6).toFixed(1), 'MB');
      ok = true;
    } else {
      console.log(name, 'fail', res.status, text.slice(0, 160).replace(/\s+/g, ' '));
      await sleep(15000 * attempt);
    }
  }
  if (!ok) process.exitCode = 1;
  await sleep(4000);
}
