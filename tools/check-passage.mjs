// 지나온 길 검사(src/passage.js · 11/12 외부 검토 B · 7절 8 · 9 반영)
// 세 종류를 따로 보고한다. 섞어서 "통과"라고 하지 않는다.
//   [기대값] 계산 규칙이 의도대로인가: G1 해 방향 구간, 표본 주기 1 · 5 · 60초, 서울→경기→서울 왕복 경계, 지도 밖, 중복 · 역순 시각,
//            앱 G1 과 재생 DATA 같은 결과, 필수 기록 읽기, 경계 자료 실패 때 화면 자료, 일기 품질(q)
//   [결정성] 같은 입력 → 같은 출력. 사실 정확성 검사가 아니다
//   [참고]   외부 기준(관측 일출 · 실제 경계)과 대조하지 않은 계산 출력. 검사 아님
// 사용: node tools/check-passage.mjs   (기대값 · 결정성 실패나 필수 기록 읽기 실패가 하나라도 있으면 종료 코드 1)
import { readFile } from 'node:fs/promises';
import { normalize, loadLog } from '../src/source.js';
import { decodeRegions, passage, passageLines, sunAt, inSpans, recapLog, clockOf } from '../src/passage.js';
import { journalOf } from '../src/journal.js';

let fail = 0, warn = 0;
const ok = (cond, msg) => { console.log(`  ${cond ? '통과' : '실패'} · ${msg}`); if (!cond) fail++; return !!cond; };
const RAD = Math.PI / 180;
const meters = (a, b) => Math.hypot((b.lon - a.lon) * Math.cos(((a.lat + b.lat) / 2) * RAD), b.lat - a.lat) * 111195;
const key = p => JSON.stringify({ regions: p.regions, stays: p.stays, crossings: p.crossings, sun: p.sun, end: p.end });

// 경계 자료는 필수다(못 읽으면 여기서 예외로 끝난다 = 종료 코드 1)
const topo = JSON.parse(await readFile(new URL('../lab/korea-map/data/kr-municipalities-2018-topo.json', import.meta.url), 'utf8'));
const regions = decodeRegions(topo);

// Node 의 fetch 는 file: 주소를 못 읽는다 → 앱의 loadLog 경로를 그대로 쓰도록 디스크에서 읽어 주는 대역
const realFetch = globalThis.fetch;
const fileFetch = async u => {
  const url = new URL(String(u));
  if (url.protocol !== 'file:') return realFetch(u);
  try { return new Response(await readFile(url)); } catch { return new Response('', { status: 404 }); }
};

// ───────── [기대값] 7절 9: 경계 자료를 못 읽어도 기록 · 일기가 열리는가, 캐시가 실패를 고정하지 않는가 ─────────
console.log('\n[기대값] 경계 자료를 못 읽을 때(7절 9)');
globalThis.fetch = async u => (String(u).includes('kr-municipalities') ? new Response('', { status: 503 }) : fileFetch(u));
let g1Fail = null, a1Fail = null, jFail = null;
try { g1Fail = await loadLog('G1'); } catch (e) { console.log('   ', e.message); }
try { a1Fail = await loadLog('A1'); } catch (e) { console.log('   ', e.message); }
ok(g1Fail?.records?.length > 0 && !g1Fail.passage, 'G1 기록은 passage 없이 열린다');
ok(a1Fail?.records?.length > 0 && !a1Fail.passage, 'A1 기록은 passage 없이 열린다');
try { jFail = journalOf(g1Fail); } catch (e) { console.log('   ', e.message); }
ok(jFail?.lines?.length >= 2 && !jFail.clues.some(c => c.text.includes('쪽으로 달린')), 'G1 일기는 해 방향 단서만 빼고 만들어진다');
globalThis.fetch = fileFetch;
const a1Again = await loadLog('A1'), g1Again = await loadLog('G1');
ok(!!a1Again.passage, '경계 자료가 돌아오면 A1 다시 읽기에 passage 가 붙는다');
if (g1Again.passage) console.log('  통과 · G1 다시 읽기에 passage 가 붙는다(기록 캐시가 실패를 고정하지 않음)');
else { warn++; console.log('  경고 · src/source.js 의 G1 기록 캐시(demoCache)가 경계 자료 실패를 고정한다 — 다시 읽어도 passage 없음(구조 담당 파일이라 여기서 고치지 않음)'); }

// ───────── [기대값] 필수 기록 + [결정성] ─────────
console.log('\n[기대값 · 결정성] 시연 기록 6개(앱 경로: loadLog · normalize). 하나라도 못 읽으면 실패');
const logs = {};
for (const id of ['A1', 'A2', 'B1', 'B2', 'C1', 'G1']) {
  try {
    logs[id] = id === 'C1' ? normalize('C1', JSON.parse(await readFile(new URL('../data/drive-log-C1.json', import.meta.url), 'utf8'))) : await loadLog(id);
  } catch (e) { ok(false, `${id} 기록 읽기 실패(${String(e.message).slice(0, 60)})`); continue; }
  const log = logs[id], a = passage(log, regions), b = passage(log, regions);
  const same = key(a) === key(b);
  if (!same) fail++;
  console.log(`\n${id} ${log.date} ${log.start} ${log.from} → ${log.to} · ${log.totalKm.toFixed(0)}km · synthetic ${log.synthetic} · [결정성] ${same ? '같음' : '다름!'} · 표본 ${a.track.n}(중복 ${a.track.dup} · 역순 ${a.track.back} · 공백 ${a.track.holes})`);
  console.log(`  지나온 시 · 군 · 구 ${a.regions.length}곳:`, a.regions.map(r => `${r.sido} ${r.name}(${r.km}km${r.n > 1 ? ` · ${r.n}번` : ''})`).join(' → '));
  for (const l of passageLines(log, a)) console.log(`  문장: ${l.s}  [${l.src}]`);
  if (a.sun) console.log(`  해 방향 구간: ${a.sun.spans.map(([x, y]) => `${clockOf(log, x)}~${clockOf(log, y)}`).join(', ')} · 합계 ${a.sun.sec}초`);
}

// ───────── [기대값] B1 G1 해 방향 = 초 합계 + 구간, 재생 자막은 구간 안에서만 ─────────
console.log('\n[기대값] B1 G1 해 방향 구간과 재생 자막');
const g1 = logs.G1, p1 = passage(g1, regions), s = p1.sun;
const tOf = hhmm => { const [h, m] = hhmm.split(':').map(Number), [sh, sm] = g1.start.split(':').map(Number); return (h * 60 + m - sh * 60 - sm) * 60; };
ok(s?.kind === 'rise', `G1 해 뜨는 쪽 결과가 있다(합계 ${s?.sec}초 ≈ ${s?.min}분, 구간 ${s?.spans.length}개)`);
ok(s && s.spans.reduce((n, [x, y]) => n + y - x, 0) === s.sec, '구간 길이의 합 = 초 합계');
ok(s && s.spans.every(([x, y], i, arr) => y > x && (!i || x > arr[i - 1][1])), '구간은 시간순이고 붙은 구간은 합쳐져 있다');
const t703 = tOf('07:03'), t754 = tOf('07:54'), t802 = tOf('08:02');
ok(s && ![...Array(60).keys()].some(k => inSpans(s.spans, t703 + k)), '07:03 한 분 내내 해 방향 구간 밖');
const late = s?.spans.filter(([x, y]) => x < t802 && y > t754) ?? [];
ok(late.length > 0, `07:54~08:02 부근 해 방향 구간: ${late.map(([x, y]) => `${clockOf(g1, x)}~${clockOf(g1, y)}`).join(', ') || '없음'}`);
const R = await import('../lab/route-recap/render.js');
const { DATA } = await import('../lab/route-recap/demo-data.js');
const pr = passage(recapLog(DATA), regions);
R.setPassage(pr);
ok(!(R.passCaption(t703 + 30)?.desc ?? '').includes('쪽으로 달리는 중'), `재생 자막 07:03 = "${R.passCaption(t703 + 30)?.desc ?? '(지나온 길 자막 없음 → 기본 문구)'}"`);
const inLate = late.length ? (late[0][0] + late[0][1]) / 2 : NaN;
ok((R.passCaption(inLate)?.desc ?? '').includes('해 뜨는 쪽으로 달리는 중'), `재생 자막 ${late.length ? clockOf(g1, inLate) : '-'} = "${R.passCaption(inLate)?.desc ?? '없음'}"`);
const cross = pr.crossings.find(c => c.to === '강원');
if (cross) ok((R.passCaption(cross.t + 60)?.event ?? '').startsWith(`경계 통과 약 ${cross.clock}`), `경계 자막은 재생 시계와 다른 말로: "${R.passCaption(cross.t + 60)?.event}"`);

// ───────── [기대값] 앱 G1 과 재생 DATA 가 같은 결과 ─────────
console.log('\n[기대값] 앱 G1(lab/city-card2 → normalize)과 재생 DATA(lab/route-recap/demo-data.js)');
ok(key(p1) === key(pr), `같은 결과(지역 ${p1.regions.length} · ${pr.regions.length}, 경계 ${p1.crossings.map(c => c.clock).join('/')} · ${pr.crossings.map(c => c.clock).join('/')}, 해 ${p1.sun?.sec} · ${pr.sun?.sec}초)`);

// ───────── [기대값] B2 같은 이동선을 1 · 5 · 60초 간격으로 ─────────
// 문서화한 허용 오차(같은 이동선을 다른 주기로 받았을 때):
//   지나온 지역 = 2km 이상 지난 지역은 모두 같다. 2km 미만 경계 근처 지역만 더해지거나 빠질 수 있다(60초 표본의 직선 보간이 굽은 길의 모서리를 가로지른다)
//   경계 = 수가 같고 시각 차 ±60초 · 해 방향 합계 차 ±120초
const MAJOR = 2;
console.log('\n[기대값] B2 표본 주기(같은 G1 이동선을 1 · 5 · 60초로 다시 뽑음, 기준 = 원래 약 25초 표본)');
const base = g1.records.filter((r, i, a) => !i || r.t > a[i - 1].t), T = base.at(-1).t;
const at = t => {
  let lo = 0, hi = base.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (base[m].t <= t) lo = m; else hi = m; }
  const a = base[lo], b = base[hi], f = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1)));
  return { t, lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, dist: a.dist + (b.dist - a.dist) * f };
};
for (const dt of [1, 5, 60]) {
  const rec = []; for (let t = 0; t <= T; t += dt) rec.push(at(t)); if (rec.at(-1).t !== T) rec.push(at(T));
  const p = passage({ date: g1.date, start: g1.start, records: rec }, regions);
  const codes = list => list.map(r => r.code), refC = codes(p1.regions), gotC = codes(p.regions);
  const diff = [...p.regions.filter(r => !refC.includes(r.code)).map(r => `+${r.name} ${r.km}km`), ...p1.regions.filter(r => !gotC.includes(r.code)).map(r => `-${r.name} ${r.km}km`)];
  const majorOk = [...p.regions.filter(r => !refC.includes(r.code)), ...p1.regions.filter(r => !gotC.includes(r.code))].every(r => r.km < MAJOR)
    && JSON.stringify(codes(p.regions.filter(r => r.km >= MAJOR)).filter(c => refC.includes(c))) === JSON.stringify(codes(p1.regions.filter(r => r.km >= MAJOR)).filter(c => gotC.includes(c)));
  const dC = p.crossings.length === p1.crossings.length ? Math.max(0, ...p.crossings.map((c, i) => Math.abs(c.t - p1.crossings[i].t))) : Infinity;
  const dS = p.sun && s ? Math.abs(p.sun.sec - s.sec) : Infinity;
  ok(majorOk && dC <= 60 && dS <= 120, `${dt}초: 지역 ${p.regions.length}곳(${diff.length ? `차이 ${diff.join(', ')}` : '같음'}) · 경계 ${p.crossings.length}건 시각 차 최대 ${dC}초 · 해 방향 ${p.sun?.sec ?? '없음'}초(차 ${dS}초)`);
}

// ───────── [기대값] B3 서울 → 경기 → 서울 왕복 ─────────
const synth = (keys, dt) => {
  const rec = [], T2 = keys.at(-1)[0];
  for (let t = 0; t <= T2; t += dt) {
    const i = Math.max(1, keys.findIndex(k => k[0] >= t)), a = keys[i - 1], b = keys[i], f = (t - a[0]) / (b[0] - a[0] || 1);
    rec.push({ t, lon: a[1] + (b[1] - a[1]) * f, lat: a[2] + (b[2] - a[2]) * f, dist: 0 });
  }
  for (let i = 1; i < rec.length; i++) rec[i].dist = rec[i - 1].dist + meters(rec[i - 1], rec[i]);
  return { id: 'T', date: '2026-11-15', start: '12:00', records: rec };
};
console.log('\n[기대값] B3 서울 시청 → 하남(경기) 10분 머묾 → 서울 시청 (5초 표본)');
const rt = synth([[0, 126.978, 37.5665], [1400, 127.215, 37.540], [2000, 127.215, 37.540], [3400, 126.978, 37.5665]], 5), prt = passage(rt, regions);
console.log('  경계:', prt.crossings.map(c => `${c.clock} ${c.from}→${c.to}`).join(', '), '· 체류:', prt.stays.map(x => x.name ?? '모름').join(' → '));
ok(prt.crossings.length === 2 && prt.crossings[0].to === '경기' && prt.crossings[1].to === '서울', '경계 2건(서울→경기, 경기→서울)');
ok(prt.end?.sido === '서울' && prt.end.code === prt.stays[0].code, `마지막 지역 = 출발한 서울 ${prt.end?.name}`);
ok(new Set(prt.regions.map(r => r.code)).size === prt.regions.length && prt.regions.some(r => r.n === 2), '고유 지역 목록은 중복 없음 · 다시 들어선 곳은 n = 2');

// ───────── [기대값] 지도 밖 · 불명 구간을 앞 지역으로 잇지 않는다 ─────────
console.log('\n[기대값] 강릉 시내 → 동해 바다 위 60km(지도 밖)');
const sea = passage(synth([[0, 128.876, 37.752], [2600, 129.6, 37.75]], 5), regions);
console.log('  체류:', sea.stays.map(x => `${x.name ?? '모름'} ${clockOf({ date: '2026-11-15', start: '12:00' }, x.t1)}~${clockOf({ date: '2026-11-15', start: '12:00' }, x.t2)}`).join(' → '));
ok(sea.end === null && sea.stays.at(-1).code === null, '끝난 자리 = 모름(강릉으로 잇지 않음)');
ok(sea.stays[0].code && sea.stays[0].t2 < 600, `강릉 체류는 해안에서 끝난다(출발 ${sea.stays[0].t2}초 뒤)`);
const noMap = passage(g1, []);
ok(noMap.regions.length === 0 && noMap.end === null && noMap.sun?.sec === s?.sec, '경계 자료 없이 돌리면 지역은 비고 해 방향은 그대로');

// ───────── [기대값] 중복 · 역순 시각 ─────────
console.log('\n[기대값] B2 중복 · 역순 시각을 섞은 G1');
const messy = [];
g1.records.forEach((r, i) => { messy.push(r); if (i % 50 === 0) messy.push({ ...r }); if (i === 100) messy.push({ ...g1.records[99], t: r.t - 10 }); });
const pm = passage({ ...g1, records: messy }, regions);
ok(key(pm) === key(p1) && pm.track.dup > p1.track.dup && pm.track.back === 1, `결과가 같다(떼어 낸 중복 ${pm.track.dup} · 역순 ${pm.track.back})`);

// ───────── [기대값] C3 일기의 출처(src)와 품질(q) ─────────
console.log('\n[기대값] C3 일기 줄의 출처 · 품질');
const j = journalOf({ ...g1, passage: p1 });
for (const l of j.lines) console.log(`  ${l.s}  [${[].concat(l.src).join('+')} · ${l.q}]`);
for (const c of j.clues) console.log(`  단서: ${c.text}  [${c.src} · ${c.q}]`);
ok(j.lines.every(l => l.q === 'syn') && j.clues.every(c => c.q === 'syn'), '시연 기록(G1) = 모든 줄 · 단서 품질 합성');
const jr = journalOf({ ...g1, synthetic: false, passage: p1 });
ok(jr.lines.every(l => ['obs', 'est'].includes(l.q)) && jr.lines.some(l => l.q === 'est') && jr.lines.some(l => l.q === 'obs'), `실제 기록으로 가정하면 관측 · 추정으로 나뉜다(${jr.lines.map(l => l.q).join(' · ')})`);

// ───────── [참고] 검사 아님 ─────────
const lat = 37.75, lon = 128.9;
for (let m = 5 * 60; m < 9 * 60; m++) {
  const ms = Date.UTC(2026, 10, 15, 0, 0) - 9 * 3600e3 + m * 60e3;
  if (sunAt(ms, lat, lon).el >= -0.833) { console.log(`\n[참고 · 검사 아님] 근사식으로 계산한 강릉 2026-11-15 해 뜨는 시각: ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} (관측 · 공식 일출표와 대조하지 않음)`); break; }
}
console.log(`\n기대값 · 결정성 실패 ${fail}건 · 경고 ${warn}건. 결정성 통과는 사실 정확성 통과가 아니다(외부 관측 · 실제 경계와 대조하지 않았다).`);
process.exit(fail ? 1 : 0);
