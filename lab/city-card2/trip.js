// 카드 뒷면에 붙는 여정 기록 (11/11 연구 시안 · lab 전용)
// 차 → 앱 통로는 기록 계약 v1 의 구간 json(onTripRecorded) 하나뿐이다. 여기서는 같은 journey 의 구간을 이어 붙여
// "여정 하나 = 카드 뒷면 한 장"으로 만든다. 정리는 앱과 같은 normalize(src/source.js), 날짜 · 하늘색 · 첫 문장 · 끝 문장은
// 앱의 그림일기 한 장과 같은 journalOf · skyAt(src/journal.js)을 쓴다 → 같은 기록이면 일기 한 장과 카드 뒷면이 같은 말을 한다.
// 규칙만 쓴다(난수 · 생성형 AI 없음). 운전 행동(속도 · 제동 · 조향)은 받지도 쓰지도 않는다.
// demoLegs(): 도로 자료의 길을 따라 시각 · 사건을 정해 둔 시연용 가상 기록. 실제 주행 기록이 아니다.
import { normalize } from '../../src/source.js';
import { journalOf, skyAt } from '../../src/journal.js';

const RAD = Math.PI / 180;
const hav = ([lo1, la1], [lo2, la2]) => {
  const a = Math.sin((la2 - la1) * RAD / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin((lo2 - lo1) * RAD / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));                                  // km
};
const r5 = v => Math.round(v * 1e5) / 1e5;
const toMin = s => { const [h, m] = String(s).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const hm = min => { min = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`; };
function clockKo(h) {                                                       // src/journal.js 의 clock 과 같은 말
  const min = Math.round((((h % 24) + 24) % 24) * 60) % 1440, H = Math.floor(min / 60), M = min % 60;
  const part = H < 5 ? '새벽' : H < 12 ? '오전' : H < 18 ? '오후' : H < 21 ? '저녁' : '밤';
  return `${part} ${H % 12 || 12}시${M ? ` ${M}분` : ''}`;
}

// ───────── 시연 대본 ─────────
// 사건 = [이름, 길 위 비율, 값…]. tunnel = [ 'tunnel', 입구 비율, 출구 비율 ] · stop = [ 'stop', 비율, 쉰 분 ] · charge = [ 'charge', 비율, 시작 %, 끝 %, 분 ]
// 날짜 · 시각은 11월 주말. 충전은 계약대로 구간을 끊는다(충전 시작 = 1구간 끝, 충전 뒤 = 2구간).
const DEMO = {
  sokcho: { id: '20261108-0940', date: '2026-11-08', start: '09:40', energy: 'gasoline',
    ev: [['rain_on', 0.22, 2], ['stop', 0.4, 16], ['rain_off', 0.52], ['tunnel', 0.66, 0.69], ['tunnel', 0.78, 0.84], ['window_open', 0.96]] },
  gangneung: { id: '20261115-0510', date: '2026-11-15', start: '05:10', energy: 'gasoline',
    ev: [['night_on', 0.002], ['stop', 0.46, 14], ['night_off', 0.62], ['fog_on', 0.7], ['icy_road', 0.76], ['tunnel', 0.8, 0.82], ['fog_off', 0.88]] },
  busan: { id: '20261122-1230', date: '2026-11-22', start: '12:30', energy: 'ev',
    ev: [['rain_on', 0.1, 3], ['rain_off', 0.22], ['tunnel', 0.3, 0.31], ['charge', 0.5, 31, 80, 24], ['window_open', 0.92]] },
  jeonju: { id: '20261129-1550', date: '2026-11-29', start: '15:50', energy: 'gasoline',
    ev: [['stop', 0.42, 12], ['tunnel', 0.5, 0.52], ['night_on', 0.62], ['window_open', 0.94]] },
};

function resample(line, step) {                                            // 길을 step km 마다 점으로(계약: 100 m 또는 10 초마다 — 시연은 500 m)
  const out = [{ ll: line[0], d: 0 }];
  let d = 0, next = step;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], seg = hav(a, b);
    while (seg > 0 && d + seg >= next) { const f = (next - d) / seg; out.push({ ll: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], d: next }); next += step; }
    d += seg;
  }
  if (d > out.at(-1).d) out.push({ ll: line.at(-1), d });
  return out;
}
// 충전한 곳의 표시 이름: 길 가까운 지명(도로 자료 · 바탕 지도) 중 가장 가까운 것. 15 km 안에 없으면 '휴게소'
const nearestTown = (ROUTE, BASE, ll) => [...(ROUTE.towns || []).map(t => ({ n: t.name, ll: [t.lon, t.lat] })), ...(BASE?.places || []).map(k => ({ n: k.n, ll: [k.lon, k.lat] }))]
  .reduce((b, t) => { const d = hav(t.ll, ll); return d < b.d ? { d, n: t.n } : b; }, { d: 15, n: '휴게소' }).n;

// 도시 하나의 시연 기록 → 계약 v1 구간 json 목록(차가 보낼 모양 그대로)
export function demoLegs(id, ROUTE, BASE = null) {
  const S = DEMO[id];
  if (!S) return null;
  const pts = resample(ROUTE.line, 0.5), total = pts.at(-1).d;
  const kmh = total / (ROUTE.minutes / 60);                                 // 도로 자료의 평균 속도로 시각을 매긴다
  const marks = [];
  for (const [name, f, a, b, c] of S.ev) {
    if (name === 'tunnel') marks.push({ d: f * total, e: { event: 'tunnel_in', src: 'map' } }, { d: a * total, e: { event: 'tunnel_out', src: 'map' } });
    else if (name === 'stop') marks.push({ d: f * total, stop: a });
    else if (name === 'charge') marks.push({ d: f * total, charge: { from: a, to: b, min: c } });
    else marks.push({ d: f * total, e: { event: name, ...(a != null ? { value: a } : {}) } });
  }
  marks.sort((x, y) => x.d - y.d);
  const legs = [];
  let cur = null, pause = 0, mi = 0;
  const tAt = d => Math.round(d / kmh * 3600 + pause);
  const open = (startSec, from) => { cur = { startSec, from, records: [] }; };
  const rec = (ll, d, extra = {}) => cur.records.push({ t: tAt(d) - cur.startSec, lat: r5(ll[1]), lon: r5(ll[0]), gear: 'D', ...extra });
  open(0, ROUTE.from);
  for (const { ll, d } of pts) {
    while (mi < marks.length && marks[mi].d <= d) {
      const m = marks[mi++];
      if (m.e) rec(ll, d, m.e);
      else if (m.stop) { rec(ll, d, { event: 'stop', place: 'rest_area', gear: 'P' }); pause += m.stop * 60; rec(ll, d); }
      else if (m.charge) {
        const town = nearestTown(ROUTE, BASE, ll);
        rec(ll, d, { event: 'charge_start', place: 'charger', gear: 'P', value: m.charge.from });
        pause += m.charge.min * 60;
        rec(ll, d, { event: 'charge_end', place: 'charger', gear: 'P', value: m.charge.to });
        legs.push({ ...cur, to: town });
        open(tAt(d), town);
      }
    }
    rec(ll, d);
  }
  rec(pts.at(-1).ll, total, { event: 'arrive', place: 'parking', gear: 'P' });
  legs.push({ ...cur, to: ROUTE.to });
  const s0 = toMin(S.start);
  return legs.map((L, k) => ({
    schema: '1', trip_id: `${S.id}-${k + 1}`, journey: S.id, leg: k + 1, date: S.date, start: hm(s0 + L.startSec / 60),
    from: L.from, to: L.to, road: null, vehicle: { energy: S.energy }, source: 'synthetic', label: '시연용 가상 기록', records: L.records,
  }));
}

// ───────── 구간 json 들 → 카드 뒷면 한 장의 값 ─────────
const RAINW = ['', '이슬비', '비', '센 비'];                                 // 와이퍼 단계(계약 value 1~3) → 아이 말
export function journeyOf(legs) {
  if (!legs?.length) return null;
  const s0 = toMin(legs[0].start), h0 = s0 / 60, hourAt = T => h0 + T / 3600;
  const parts = legs.map(raw => { const log = normalize(raw.trip_id, raw); return { raw, log, j: journalOf(log), off: ((toMin(raw.start) - s0 + 1440) % 1440) * 60 }; });
  const recs = [];
  let dOff = 0;
  parts.forEach((p, k) => { for (const r of p.log.records) recs.push({ ...r, T: p.off + r.t, D: dOff + r.dist, leg: k }); dOff = recs.at(-1).D; });
  const tEnd = Math.max(1, recs.at(-1).T), km = dOff / 1000;
  const line = [], lineD = [];
  for (const r of recs) {
    const last = line.at(-1);
    if (last && last[0] === r.lon && last[1] === r.lat) continue;
    line.push([r.lon, r.lat]); lineD.push(r.D);
  }
  const ev = recs.filter(r => r.event);
  const spans = (a, b) => {
    const out = []; let o = null;
    for (const e of ev) {
      if (e.event === a && !o) o = e;
      else if (e.event === b && o) { out.push({ T1: o.T, T2: e.T, D1: o.D, D2: e.D, v: o.value ?? 1 }); o = null; }
    }
    if (o) out.push({ T1: o.T, T2: tEnd, D1: o.D, D2: dOff, v: o.value ?? 1 });
    return out;
  };
  const rain = spans('rain_on', 'rain_off'), fog = spans('fog_on', 'fog_off'), tunnel = spans('tunnel_in', 'tunnel_out'), night = spans('night_on', 'night_off');
  const at = e => ({ T: e.T, D: e.D, ll: [e.lon, e.lat] });
  const stops = [];
  recs.forEach((e, i) => {
    const after = recs.slice(i + 1);
    if (e.event === 'stop') stops.push({ kind: 'rest', ...at(e), min: Math.round(((after.find(r => r.T > e.T)?.T ?? e.T) - e.T) / 60) });
    if (e.event === 'charge_start') { const end = after.find(r => r.event === 'charge_end'); stops.push({ kind: 'charge', ...at(e), from: e.value, to: end?.value ?? e.value, min: Math.round(((end?.T ?? e.T) - e.T) / 60), town: parts[e.leg].raw.to }); }
    if (e.event === 'fuel_start') { const end = after.find(r => r.event === 'fuel_end'); stops.push({ kind: 'fuel', ...at(e), min: Math.round(((end?.T ?? e.T) - e.T) / 60) }); }
  });
  const windows = ev.filter(e => e.event === 'window_open').map(at), icy = ev.filter(e => e.event === 'icy_road').map(at);
  const minOf = list => Math.round(list.reduce((a, s) => a + s.T2 - s.T1, 0) / 60);

  // 하늘 띠: 앱 일기와 같은 시각 배색(관측한 하늘색이 아니다)
  const sky = Array.from({ length: 49 }, (_, k) => ({ x: k / 48, ...skyAt(hourAt(tEnd * k / 48)) }));
  const bands = new Set(sky.map(s => s.band));
  // 날씨 칸: 차가 기록한 것에만 동그라미. 맑음 · 흐림은 차가 알 길이 없어 칸을 두지 않는다
  const chips = [
    { t: '해 뜰 무렵', on: bands.has('dawn'), src: '기록 시각' },
    { t: '낮', on: bands.has('day') || bands.has('gold'), src: '기록 시각' },
    { t: '해 질 무렵', on: bands.has('dusk') || bands.has('glow'), src: '기록 시각' },
    { t: '밤', on: bands.has('night'), src: '기록 시각' },
    { t: '비', on: rain.length > 0, src: '와이퍼' },
    { t: '안개', on: fog.length > 0, src: '안개등' },
    { t: '얼음길', on: icy.length > 0, src: '경고등' },
  ];

  // 차의 일기: 첫 문장 · 끝 문장은 앱 일기(journalOf) 그대로, 가운데는 같은 말투로 많아도 셋(비 > 안개 · 얼음 · 충전 > 터널 > 휴게소 · 밤길 > 창문)
  const ck = T => clockKo(hourAt(T));
  const mid = [];
  if (rain.length) mid.push({ T: rain[0].T1, p: 5, s: `${ck(rain[0].T1)}부터는 비가 온 것 같아. 와이퍼가 움직였거든.` });
  if (fog.length) mid.push({ T: fog[0].T1, p: 4, s: `${ck(fog[0].T1)}쯤 안개등이 켜졌어. 안개가 낀 것 같아.` });
  if (icy.length) mid.push({ T: icy[0].T, p: 4, s: '길이 얼 수 있다는 알림이 한 번 켜졌어.' });
  for (const s of stops.filter(x => x.kind === 'charge')) mid.push({ T: s.T, p: 4, s: `${s.town ?? '충전소'} 근처에서 ${s.min}분 동안 충전했어. 배터리가 ${s.from}%에서 ${s.to}%가 됐어.` });
  if (tunnel.length) mid.push({ T: tunnel[0].T1, p: 3, s: tunnel.length === 1 ? '어두운 터널을 하나 지났어.' : `터널 ${tunnel.length}개를 지났어.` });
  const rests = stops.filter(x => x.kind === 'rest');
  if (rests.length) mid.push({ T: rests[0].T, p: 2, s: `휴게소에 들러 ${rests[0].min}분 쉬었어.` });
  if (night.length) mid.push({ T: night[0].T1, p: 2, s: `${ck(night[0].T1)}부터 전조등을 켜고 달렸어.` });
  if (windows.length) mid.push({ T: windows[0].T, p: 1, s: `${ck(windows[0].T)}쯤 창문이 열렸어.` });
  const pick = [...mid].sort((a, b) => b.p - a.p).slice(0, 3).sort((a, b) => a.T - b.T).map(o => o.s);
  const sentences = [parts[0].j.sentences[0], ...pick, parts.at(-1).j.sentences.at(-1)];

  // 오른쪽 칸 "차가 알려 준 것": 차량 신호 하나 = 한 줄(근거를 같이 적는다)
  const signals = [];
  if (rain.length) signals.push({ label: '와이퍼', value: '비 온 것 같아', note: `${RAINW[Math.max(...rain.map(s => s.v))] || '비'} · ${minOf(rain)}분`, src: '와이퍼 단계' });
  if (fog.length) signals.push({ label: '안개등', value: '켜짐', note: `${minOf(fog)}분`, src: '안개등 신호' });
  if (icy.length) signals.push({ label: '경고등', value: '얼음길 알림', note: `${icy.length}번`, src: '경고등 신호' });
  if (night.length) signals.push({ label: '전조등', value: '밤길', note: `${minOf(night)}분`, src: '전조등 신호' });
  if (tunnel.length) signals.push({ label: '터널', value: `${tunnel.length}곳`, note: '', src: '지도 추정' });
  if (rests.length) signals.push({ label: '휴게소', value: `${rests.reduce((a, s) => a + s.min, 0)}분 쉼`, note: `${rests.length}번`, src: '기어 P' });
  for (const s of stops.filter(x => x.kind === 'charge')) signals.push({ label: '충전', value: `${s.from}% → ${s.to}%`, note: `${s.min}분`, src: '배터리 신호' });
  if (windows.length) signals.push({ label: '창문', value: '열림', note: `${windows.length}번`, src: '창문 신호' });
  const durMin = Math.round(tEnd / 60);
  signals.push({ label: '달린 길', value: `${km.toFixed(0)} km`, note: `${Math.floor(durMin / 60)}시간 ${durMin % 60}분`, src: '위치 기록' });

  return {
    id: legs[0].journey ?? legs[0].trip_id, legs: parts.length, date: legs[0].date, dateText: parts[0].j.dateText,
    from: legs[0].from, to: legs.at(-1).to, startClock: hm(s0), endClock: hm(s0 + tEnd / 60), durMin, km, tEnd,
    line, lineD, rain, fog, tunnel, night, stops, windows, icy, sky, chips, sentences, signals,
    synthetic: legs.every(l => l.source === 'synthetic'),
  };
}
