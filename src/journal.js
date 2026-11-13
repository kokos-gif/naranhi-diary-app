// 그림일기 한 장 — 나란히 다이어리의 표현 양식 (11/10 A안 「일기 속 공룡 소동」)
// 여정 기록 하나 → 날짜 · 날씨 단서 · 그림 칸(시간대별 하늘 + 길 + 사건) · 차의 일기 문장 · 아이가 고를 장면 · 공룡 스티커 자리.
// 규칙만 쓴다(생성형 AI 없음). 같은 기록이면 같은 일기. DOM·three 를 쓰지 않아 node 에서도 돈다. v2 놀이(v2/src/diary.js)도 이 파일의 저장 함수를 쓴다.
// 하늘 = "기록 시각과 차량 신호를 바탕으로 그린 하늘". 시각 → 그림용 배색(src/gfx/mood.js 의 하늘 열쇠 장면과 같은 색), 와이퍼 구간 → 비 온 것 같은 하늘.
//   실제로 관측한 하늘색도, 천문 계산한 해 위치도 아니다(해·달은 그림 장식).
// 근거 원칙: 와이퍼만으로 비를 단정하지 않는다("비 온 것 같아"). 와이퍼 기록이 없다고 맑았다고 쓰지 않는다. 운전 행동(급제동·속도)은 쓰지 않는다.
// 놀이를 하지 않아도 한 장이 완성된다: 놀이 흔적(스티커·도장)은 있을 때만 그리고, 빈 자리·미완료 표시는 만들지 않는다.
import { DINOS } from './dinobook.js';
import { unknownQuality, signalKnown, capabilityKnown } from './signal-quality.js';

// ───────── 그림용 하늘 배색 (mood.js RAW 의 zen·hor 와 같은 색, LINE 과 같은 시각) ─────────
const SKY = { night: ['#0e1838', '#3a4a82'], dawn: ['#5d8fd8', '#ffd9c2'], day: ['#3f8fe0', '#cfeaff'], gold: ['#4c86d6', '#ffe3b0'], dusk: ['#5a6fc4', '#ffc79a'], glow: ['#3b2f7a', '#ff7f8e'] };
const GROUND = { night: '#2c4656', dawn: '#a9cf95', day: '#9fd27f', gold: '#bccf78', dusk: '#a9b07e', glow: '#5f6a8a' };
const LINE = [[0, 'night'], [6.3, 'night'], [7.2, 'dawn'], [8.6, 'day'], [15.4, 'day'], [16.7, 'gold'], [17.5, 'dusk'], [18.15, 'glow'], [19.3, 'night'], [24, 'night']];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const smooth = k => k * k * (3 - 2 * k);
export function skyAt(h) {
  h = ((h % 24) + 24) % 24;
  let i = 0;
  while (i < LINE.length - 2 && h >= LINE[i + 1][0]) i++;
  const [h0, a] = LINE[i], [h1, b] = LINE[i + 1], k = smooth(Math.min(1, Math.max(0, (h - h0) / (h1 - h0))));
  return { zen: mix(SKY[a][0], SKY[b][0], k), hor: mix(SKY[a][1], SKY[b][1], k), ground: mix(GROUND[a], GROUND[b], k), band: k < 0.5 ? a : b };
}
const BAND_WORD = { night: '밤', glow: '해 질 무렵', dusk: '해 질 무렵', gold: '늦은 오후', day: '낮', dawn: '해 뜰 무렵' };
const BAND_AT = { night: '어두운 밤에', glow: '해 질 무렵에', dusk: '해 질 무렵에', gold: '해가 기울 무렵에', day: '환한 낮에', dawn: '해 뜰 무렵에' };
const KC = ['', '한 번', '두 번', '세 번', '네 번'];
const KG = ['', '한', '두', '세', '네', '다섯'];
const DOW = '일월화수목금토';

export function clock(h) {   // 시각 표기(일기 글 · 날씨 카드가 같이 쓴다)
  const min = Math.round((((h % 24) + 24) % 24) * 60) % 1440, H = Math.floor(min / 60), M = min % 60;
  const part = H < 5 ? '새벽' : H < 12 ? '오전' : H < 18 ? '오후' : H < 21 ? '저녁' : '밤';
  return `${part} ${H % 12 || 12}시${M ? ` ${M}분` : ''}`;
}

// ───────── 품질(q) — 근거 칩(src = 출처: car · navi · map · calc · family)과 다른 축 (11/12 외부 검토 C3) ─────────
// 화면의 칩 모양은 그대로 두고 자료에만 붙인다(lines[].q · clues[].q). 출처가 무엇이든 시연 기록이면 합성이다.
export const QUALITY = { obs: '관측', est: '추정', syn: '합성', none: '미수신' };
// 걸린 시간(11/12 코드리뷰 2): 화면마다 같은 기준 = 출발 → 도착(일기 첫 줄 · 끝 줄 시각과 맞는다). 끝 충전 · 주유 시간은 넣지 않고 따로 적는다.
// 분을 먼저 반올림하고 시 · 분으로 나눈다(59.6분이 "60분"으로 나오지 않게)
export const tripMin = log => Math.max(0, Math.round(Number(log.arriveMin ?? log.durationMin) || 0));
export const spanKo = min => { const t = Math.max(0, Math.round(min)), h = Math.floor(t / 60); return `${h ? h + '시간 ' : ''}${t % 60}분`; };

// ───────── 기록 → 일기 한 장 ─────────
export function journalOf(log) {
  const ev = log.events ?? [];
  const endEv = ev.find(e => e.event === 'charge_start' || e.event === 'fuel_start') ?? ev.find(e => e.event === 'arrive');
  const tEnd = Math.max(1, endEv ? endEv.t : log.records.at(-1).t);
  const dEnd = Math.max(1, endEv ? endEv.dist : (log.endDist ?? log.records.at(-1).dist));
  const X = t => Math.min(1, Math.max(0, t / tEnd));
  const [sh, sm] = String(log.start ?? '12:00').split(':').map(Number), h0 = (sh || 0) + (sm || 0) / 60;
  const hourAt = t => h0 + t / 3600;
  // 날씨 카드와 같은 신호 품질 규칙. 미수신 갱신은 이전 와이퍼 구간도 그 시점에서 끝낸다.
  const vehicleKnown = !unknownQuality(log);
  const spans = (a, b, capabilities = null) => {
    if (capabilities && (!vehicleKnown || !capabilityKnown(log, capabilities))) return [];
    const out = []; let open = null;
    const events = capabilities ? ev.filter(e => Number.isFinite(e.t)).slice().sort((a, b) => a.t - b.t) : ev;
    for (const e of events) {
      if (e.event !== a && e.event !== b) continue;
      if (e.event === b || (capabilities && !signalKnown(e))) {
        if (open) out.push({ t1: open.t, t2: e.t, d1: open.dist, d2: e.dist });
        open = null;
      } else if (!open) open = e;
    }
    if (open) out.push({ t1: open.t, t2: tEnd, d1: open.dist, d2: dEnd });   // 끝까지 켜져 있던 구간
    return out.filter(s => s.t1 < tEnd && s.t2 > s.t1).map(s => ({ ...s, x1: X(s.t1), x2: X(s.t2) }));
  };
  const tunnels = spans('tunnel_in', 'tunnel_out'), rains = spans('rain_on', 'rain_off', ['wiper', 'rain']);
  const rests = ev.filter(e => e.event === 'stop' && e.place === 'rest_area' && e.t < tEnd);
  const windows = vehicleKnown && capabilityKnown(log, ['window'])
    ? ev.filter(e => e.event === 'window_open' && Number.isFinite(e.t) && e.t < tEnd && signalKnown(e)) : [];
  const stop = log.stop ?? { kind: 'park' };
  const syn = log.synthetic === true;   // 시연용 가상 기록 → 모든 줄의 품질 = 합성(source.js normalize 의 표시를 그대로 따른다)
  const sky = Array.from({ length: 25 }, (_, i) => ({ x: i / 24, ...skyAt(hourAt((tEnd * i) / 24)) }));
  const startSky = skyAt(h0), endSky = skyAt(hourAt(tEnd));
  const [y, mo, d] = String(log.date).split('-').map(Number), dow = DOW[new Date(y, mo - 1, d).getDay()];

  // 그림 칸의 사건 표지(길 위). 터널은 언덕 굴로, 비는 하늘 구름으로 따로 그린다
  const endIcon = stop.kind === 'charge' ? 'bolt' : stop.kind === 'fuel' ? 'pump' : 'park';
  const endSub = stop.kind === 'charge' ? `충전 ${stop.min}분` : stop.kind === 'fuel' ? `주유 ${stop.min}분` : clock(hourAt(tEnd));
  const marks = [
    { id: 'start', icon: 'flag', x: 0, label: log.from, sub: clock(h0) },
    ...windows.slice(0, 1).map(e => ({ id: 'window', icon: 'wind', x: X(e.t), label: '창문' })),
    ...rests.map(e => ({ id: 'rest', icon: 'cup', x: X(e.t), label: '휴게소' })),
    { id: 'end', icon: endIcon, x: 1, label: log.to, sub: endSub },
  ];

  // 아이가 고를 수 있는 장면(그날 기록에 있는 것만)
  const scenes = [{ id: 'start', label: '출발', x: 0 }];
  if (windows.length) scenes.push({ id: 'window', label: '창문', x: X(windows[0].t) });
  if (tunnels.length) scenes.push({ id: 'tunnel', label: '어두운 터널', x: (tunnels[0].x1 + tunnels[0].x2) / 2 });
  if (rains.length) scenes.push({ id: 'rain', label: '와이퍼', x: (rains[0].x1 + rains[0].x2) / 2, sky: true });
  if (rests.length) scenes.push({ id: 'rest', label: '휴게소', x: X(rests[0].t) });
  scenes.push({ id: 'end', label: stop.kind === 'charge' ? '충전하며 쉬기' : stop.kind === 'fuel' ? '주유하며 쉬기' : '도착', x: 1 });
  scenes.sort((a, b) => a.x - b.x);

  // 스티커 구간: 터널 입구·휴게소·비 시작으로 길을 나눈다. 놀이의 압축된 길은 거리 비율로 같은 구간에 대응시킨다(정확한 좌표 재현이 아님)
  const cuts = [...tunnels.map(s => ({ t: s.t1, d: s.d1 })), ...rests.map(e => ({ t: e.t, d: e.dist })), ...rains.map(s => ({ t: s.t1, d: s.d1 }))]
    .filter(c => c.t > 0 && c.t < tEnd).sort((a, b) => a.d - b.d);
  const bounds = [{ x: 0, d: 0 }, ...cuts.map(c => ({ x: X(c.t), d: c.d })), { x: 1, d: dEnd }];
  const segs = [];
  for (let i = 0; i < bounds.length - 1; i++) if (bounds[i + 1].d > bounds[i].d) segs.push({ x1: bounds[i].x, x2: bounds[i + 1].x, d1: bounds[i].d, d2: bounds[i + 1].d, xm: (bounds[i].x + bounds[i + 1].x) / 2 });

  // 날씨 단서(근거 표시와 함께). 근거가 없는 날씨는 쓰지 않는다
  const sw = BAND_WORD[startSky.band], ew = BAND_WORD[endSky.band];
  // src = 근거 칩 종류(출처, src/proof.js): 하늘 띠는 기록 시각으로 앱이 계산, 와이퍼는 차 신호
  // q = 품질(출처와 다른 축, 11/12 외부 검토 C3): 시연 기록이면 모두 합성. 실제 기록이면 차 신호 · 기록 시각 = 관측, 지도 대조 · 앱 계산 = 추정
  const Q = q => (syn ? 'syn' : q);
  const clues = [{ text: sw === ew ? `${sw}의 길` : `${sw}부터 ${ew}까지`, src: 'calc', q: Q('est') }];
  if (rains.length) clues.push({ text: '와이퍼 사용', src: 'car', q: Q('obs') });
  // 지나온 길(src/passage.js): 해 뜨는 · 지는 쪽으로 달린 시간의 합계 = 진행 방향과 계산한 해 위치(관측한 일출 · 날씨가 아니다. 해를 "봤다"고 쓰지 않는다)
  const ps = log.passage;
  if (ps?.sun) clues.push({ text: `${ps.sun.kind === 'rise' ? '해 뜨는' : '해 지는'} 쪽으로 달린 약 ${ps.sun.min}분`, src: 'calc', q: Q('est') });

  // 이동 기록(3~5줄, 시간순 · 11/12 브랜드: 차의 반말 독백 대신 기록의 사실을 명사형으로). 가운데 사건은 많아도 세 개까지(비 > 터널 > 휴게소 > 창문)
  const m = t => `출발 ${Math.max(1, Math.round(t / 60))}분 뒤`;
  const mid = [];
  // 줄마다 근거(src): 창문 · 와이퍼 · 충전 · 주유 = 차 신호, 터널 · 휴게소 = 지도 대조(SDK 에 통과 · 방문 신호가 없다), 출발 · 도착 = 내비(+ 주차는 차의 P)
  // 줄마다 품질(q): 출처와 따로 둔다. 내비라서 늘 지도 대조보다 확실하다고 정하지 않는다(도착 사건이 없으면 기록 끝으로 정한 도착 = 추정)
  if (windows.length) mid.push({ t: windows[0].t, p: 1, s: `${m(windows[0].t)} · 창문 열림`, src: 'car', q: Q('obs') });
  if (tunnels.length) mid.push({ t: tunnels[0].t1, p: 3, s: tunnels.length === 1 ? `${m(tunnels[0].t1)} · 터널 통과` : `${m(tunnels[0].t1)}부터 · 터널 ${tunnels.length}곳 통과`, src: 'map', q: Q('est') });
  if (rains.length) mid.push({ t: rains[0].t1, p: 4, s: `${m(rains[0].t1)} · 와이퍼 작동`, src: 'car', q: Q('obs') });
  if (rests.length) mid.push({ t: rests[0].t, p: 2, s: `휴게소 정차 ${rests.length}번`, src: 'map', q: Q('est') });
  // 도착지가 있는 시 · 도에 들어선 때(위치선 × 단순화한 행정 경계 = 지도 대조, "약"). 같은 시 · 도 안 여행이면 없다.
  // 시간순 체류 구간에서 만든 마지막 경계라 왕복도 맞는다. 위치 공백을 사이에 둔 경계(gap)는 시각을 몰라 줄로 쓰지 않는다
  const cross = ps?.crossings?.at(-1);
  if (cross && !cross.gap && cross.t > 60 && cross.t < tEnd) mid.push({ t: cross.t, p: 2.5, s: `출발 약 ${Math.max(1, Math.round(cross.t / 60))}분 뒤 · ${cross.to}에 들어섬`, src: 'map', q: Q('est') });
  const pick = [...mid].sort((a, b) => b.p - a.p).slice(0, 3).sort((a, b) => a.t - b.t);   // 줄마다 "출발 n분 뒤"를 그대로 둔다(사실 표시)
  const at = BAND_AT[endSky.band];
  const tEndClock = clock(hourAt(tEnd));
  const soc = Number.isFinite(stop.from) && Number.isFinite(stop.to) ? ` · 배터리 ${stop.from} → ${stop.to}%` : '';   // 충전 정차의 배터리 변화(EvBattery 충전율)
  const arrived = ev.some(e => e.event === 'arrive');
  const last = stop.kind === 'charge' ? { s: `${tEndClock} ${log.to} 근처 도착 · 충전 ${stop.min}분${soc}`, src: 'car', q: Q('obs') }
    : stop.kind === 'fuel' ? { s: `${tEndClock} ${log.to} 근처 도착 · 주유 ${stop.min}분`, src: 'car', q: Q('obs') }
    : arrived ? { s: `${tEndClock} ${log.to} 도착 · 주차`, src: ['navi', 'car'], q: Q('obs') }
    : { s: `${tEndClock} 기록 종료`, src: 'car', q: Q('obs') };   // 코덱스 C4: 도착 사건이 없는 부분 기록은 도착 · 주차로 쓰지 않는다(마지막 표본 시각)
  const lines = [{ s: `${clock(h0)} ${log.from} 출발`, src: 'navi', q: Q('obs') }, ...pick.map(o => ({ s: o.s, src: o.src, q: o.q })), last];
  const sentences = lines.map(l => l.s);

  return {
    id: log.id, from: log.from, to: log.to, date: log.date, dow,
    dateText: `${y}년 ${mo}월 ${d}일 ${dow}요일`, dateShort: `${mo}월 ${d}일 ${dow}요일`,
    startClock: clock(h0), km: Math.round((log.totalKm ?? dEnd / 1000)), dEnd, tEnd,
    startBand: startSky.band, endBand: endSky.band, sky, tunnels, rains, rests: rests.map(e => ({ x: X(e.t) })),
    marks, scenes, segs, clues, sentences, lines, seats: Array.isArray(log.seats) ? log.seats : null, rain: rains.length > 0, seed: [...String(log.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7),
  };
}

// 같은 길 다른 날: 지난번 일기의 사실을 한 줄로(근거 있는 것만). 일기 본문과 같은 명사형 — 옛 반말 화자를 쓰지 않는다(코덱스 감사 6절)
export function compareLine(j, o) {
  return [`${BAND_WORD[o.startBand]}에 출발`, o.rain ? '와이퍼 사용' : ''].filter(Boolean).join(' · ');
}

// ───────── 저장: 여정별 아이의 선택 · 놀이 흔적 ─────────
// localStorage['escort-diary-v1'] = { A1: { scene: 'tunnel', sceneAt, stickers: [{ kind, grade, seg }] } }. 놀이 횟수(도장)는 기존 'escort-plays' 를 그대로 쓴다.
// 반복 놀이는 아이가 고른 장면과 이미 붙은 스티커를 덮어쓰지 않는다(빈 구간에만 더하고, 한 장에 최대 3장).
const STORE = 'escort-diary-v1', MAX = 3, RANK = { A: 3, B: 2, C: 1 };
const KINDS = new Map(DINOS.map(d => [d.kind, d]));
// 읽기 4상태(ufo/src/reward.js 의 readStore 와 같은 규칙): none 없음 · ok 정상 · corrupt 손상 · blocked 접근 불가.
// 손상이면 원문(raw)을 그대로 두고 쓰지 않는다 — 빈 값으로 읽어 덮어쓰면 아이가 고른 장면 · 스티커를 잃는다.
export function readDiary() {
  let s;
  try { s = localStorage.getItem(STORE); } catch { return { ok: false, state: 'blocked', v: {} }; }
  if (s == null) return { ok: true, state: 'none', v: {} };
  try { const v = JSON.parse(s); if (v && typeof v === 'object' && !Array.isArray(v)) return { ok: true, state: 'ok', v }; } catch { /* 아래에서 손상으로 돌려준다 */ }
  return { ok: false, state: 'corrupt', v: {}, raw: s };
}
// 화면 읽기용(옛 모양 = 여정별 객체 그대로). 손상 · 접근 불가면 빈 객체 — 상태는 diaryOf(...).state 나 readDiary() 로 본다
export function loadDiary() { return readDiary().v; }
export function diaryOf(id, all) {
  const r = all ? { state: 'ok', v: all } : readDiary(), v = r.v[id];
  const stickers = Array.isArray(v?.stickers) ? v.stickers.filter(s => KINDS.has(s?.kind) && RANK[s?.grade] && Number.isInteger(s?.seg)).slice(0, MAX) : [];
  return { scene: typeof v?.scene === 'string' ? v.scene : null, stickers, state: r.state };   // state = 읽기 상태(새 칸)
}
// 저장 실패는 예외로 올린다(부르는 쪽이 실패로 알린다: src/main.js · v2/src/diary.js). 손상 · 접근 불가면 쓰지 않는다(원문 보존)
const writable = () => {
  const r = readDiary();
  if (!r.ok) { const e = new Error(r.state === 'corrupt' ? '일기 저장값이 손상되어 원문을 그대로 두었습니다' : '저장소에 접근할 수 없습니다'); e.why = r.state; throw e; }
  return r.v;
};
export function saveScene(id, scene) {
  const all = writable();
  all[id] = { ...(all[id] && typeof all[id] === 'object' ? all[id] : {}), scene, sceneAt: Date.now() };
  localStorage.setItem(STORE, JSON.stringify(all));
}
export function addStickers(id, fresh) {
  const all = writable(), cur = diaryOf(id, all), used = new Set(cur.stickers.map(s => s.seg)), add = [];
  for (const s of fresh) {
    if (cur.stickers.length + add.length >= MAX) break;
    if (used.has(s.seg)) continue;
    used.add(s.seg); add.push({ kind: s.kind, grade: s.grade, seg: s.seg });
  }
  if (add.length) {
    all[id] = { ...(all[id] && typeof all[id] === 'object' ? all[id] : {}), stickers: [...cur.stickers, ...add] };
    localStorage.setItem(STORE, JSON.stringify(all));
  }
  return add.length;
}
// 놀이에서 잡은 공룡(trail: [{ kind, grade, f }], f = 놀이 길의 거리 비율) → 구간마다 가장 좋은 한 마리 → 대표 몇 장
export function segOf(j, f) {
  const d = Math.min(1, Math.max(0, Number(f) || 0)) * j.dEnd, i = j.segs.findIndex(s => d < s.d2);
  return i < 0 ? j.segs.length - 1 : i;
}
export function pickStickers(trail, j) {
  const best = new Map();
  for (const c of trail ?? []) {
    if (!KINDS.has(c?.kind) || !RANK[c?.grade]) continue;
    const seg = segOf(j, c.f), b = best.get(seg);
    if (!b || RANK[c.grade] > RANK[b.grade]) best.set(seg, { kind: c.kind, grade: c.grade, seg });
  }
  return [...best.values()].sort((a, b) => RANK[b.grade] - RANK[a.grade] || a.seg - b.seg).slice(0, MAX);
}

// ───────── 그림 칸(SVG) ─────────
const W = 1000, H = 560, HZ = 330, XL = 70, XR = 930;
const PX = x => XL + x * (XR - XL);
const f1 = v => v.toFixed(1);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GLYPH = {
  flag: '<path d="M-6 -11 H9 L5 -5 L9 1 H-6 Z" fill="#ff6b4a"/><path d="M-6 -12 V12" stroke="#1b2a4a" stroke-width="3" stroke-linecap="round"/>',
  wind: '<path d="M-11 -6 H5 a4 4 0 1 0 -4 -4 M-11 1 H9 a4 4 0 1 1 -4 4 M-11 8 H1" fill="none" stroke="#3d8ff0" stroke-width="3" stroke-linecap="round"/>',
  cup: '<path d="M-9 -5 H7 V3 a6 6 0 0 1 -6 6 H-3 a6 6 0 0 1 -6 -6 Z" fill="#22b08f"/><path d="M7 -2 h3 a3 3 0 0 1 0 6 h-3" fill="none" stroke="#22b08f" stroke-width="2.5"/><path d="M-4 -9 q2 -3 0 -5 M2 -9 q2 -3 0 -5" stroke="#8a94aa" stroke-width="2" fill="none" stroke-linecap="round"/>',
  bolt: '<path d="M2 -12 L-7 2 H0 L-3 12 L8 -3 H1 Z" fill="#ffc233" stroke="#d99a00" stroke-width="1.5" stroke-linejoin="round"/>',
  pump: '<rect x="-8" y="-11" width="12" height="21" rx="2" fill="#ff6b4a"/><rect x="-5" y="-8" width="6" height="5" fill="#fff"/><path d="M4 -6 h3 l3 4 v9 a2 2 0 0 1 -4 0 v-4" fill="none" stroke="#ff6b4a" stroke-width="2.5"/>',
  park: '<text y="8" text-anchor="middle" style="font-size:22px;font-weight:900;fill:#3d8ff0;stroke:none">P</text>',
};
const RING = { flag: '#ff6b4a', wind: '#3d8ff0', cup: '#22b08f', bolt: '#d99a00', pump: '#ff6b4a', park: '#3d8ff0' };
const GRADE_RING = { A: '#ffc233', B: '#b9c3d1', C: '#d0925e' };

// 미리 그린 생성형 그림이 있는 여정(없으면 규칙 그림). 기획서: 보호자가 켜는 선택 확장, 장소 이름·좌표는 보내지 않는다
export const DIARY_ART = {};
export function journalSvg(j, { scene = null, stickers = [], plays = 0, art = null } = {}) {
  const u = `jr${j.id}`, ph = (j.seed % 628) / 100;
  const roadY = x => 448 + 16 * Math.sin(x * 6.6 + ph) - 8 * x;
  const bandAtX = x => j.sky[Math.round(Math.min(1, Math.max(0, x)) * (j.sky.length - 1))];
  const stops = k => j.sky.map(s => `<stop offset="${(s.x * 100).toFixed(1)}%" stop-color="${s[k]}"/>`).join('');
  const grad = (id, k) => `<linearGradient id="${u}${id}" gradientUnits="userSpaceOnUse" x1="${XL}" x2="${XR}" y1="0" y2="0">${stops(k)}</linearGradient>`;
  let rnd = j.seed || 1; const r = () => ((rnd = (rnd * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out = [];
  out.push(`<svg class="dy-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${j.dateText} ${j.from}에서 ${j.to}까지의 그림일기`)}"><defs>${grad('z', 'zen')}${grad('h', 'hor')}${grad('g', 'ground')}`
    + `<linearGradient id="${u}v" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".9" stop-color="#000"/></linearGradient>`
    + `<mask id="${u}m"><rect width="${W}" height="${HZ + 10}" fill="url(#${u}v)"/></mask>`
    + `<pattern id="${u}r" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(16)"><line x1="0" y1="2" x2="0" y2="11" stroke="#e9f3ff" stroke-width="2.2" stroke-linecap="round" opacity=".8"/></pattern></defs>`);
  if (art) {
    // 생성형 그림(개발 중에 tools/diary-art.mjs 지시서로 미리 그린 것). 구도는 규칙 그림과 같다: 길이 왼쪽 7% 출발 → 오른쪽 93% 도착
    out.push(`<image href="${esc(art)}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>`);
    for (const mk of j.marks.filter(m => m.id === 'start' || m.id === 'end')) {
      const x = Math.min(W - 84, Math.max(84, PX(mk.x)));
      out.push(`<text class="lab" x="${f1(x)}" y="${H - 36}" text-anchor="middle">${esc(mk.label)}</text>` + (mk.sub ? `<text class="sub" x="${f1(x)}" y="${H - 15}" text-anchor="middle">${esc(mk.sub)}</text>` : ''));
    }
  } else {
  // 하늘: 지평선 색 위에 머리 위 색을 위에서 아래로 옅게 겹친다(시각 순서대로 왼쪽 → 오른쪽)
  out.push(`<rect width="${W}" height="${HZ + 10}" fill="url(#${u}h)"/><rect width="${W}" height="${HZ + 10}" fill="url(#${u}z)" mask="url(#${u}m)"/>`);
  // 별: 밤인 쪽에만
  for (let i = 0; i < 46; i++) {
    const sx = 10 + r() * 980, sy = 14 + r() * 230, b = bandAtX((sx - XL) / (XR - XL)).band, sz = 1.2 + r() * 1.6;
    if (b === 'night' || b === 'glow') out.push(`<circle cx="${f1(sx)}" cy="${f1(sy)}" r="${f1(sz)}" fill="#fff8dc" opacity="${b === 'night' ? 0.9 : 0.45}"/>`);
  }
  // 해·달(그림 장식): 낮이 있으면 낮 가운데에 해, 밤이 있으면 밤 가운데에 달
  const mid = list => (list.length ? (list[0].x + list.at(-1).x) / 2 : null);
  const sunX = mid(j.sky.filter(s => s.band === 'day' || s.band === 'gold' || s.band === 'dawn'));
  const moonX = mid(j.sky.filter(s => s.band === 'night'));
  if (sunX !== null) out.push(`<circle cx="${f1(PX(sunX))}" cy="96" r="50" fill="#fff6c9" opacity=".35"/><circle cx="${f1(PX(sunX))}" cy="96" r="30" fill="#fff1b0"/>`);
  if (moonX !== null) out.push(`<circle cx="${f1(PX(moonX))}" cy="84" r="25" fill="#f7f0c6"/><circle cx="${f1(PX(moonX) + 11)}" cy="77" r="22" fill="${bandAtX(moonX).zen}"/>`);
  // 비 온 것 같은 구간(와이퍼): 구름 + 빗줄기 + 이름표
  for (const s of j.rains) {
    const a = PX(s.x1), b = PX(s.x2), night = bandAtX((s.x1 + s.x2) / 2).band === 'night';
    out.push(`<rect x="${f1(a)}" y="40" width="${f1(b - a)}" height="${HZ - 30}" fill="${night ? '#1a2238' : '#8796ab'}" opacity=".28"/><rect x="${f1(a)}" y="70" width="${f1(b - a)}" height="${HZ - 60}" fill="url(#${u}r)"/>`);
    for (let x = a, k = 0; x <= b; x += 58, k++) out.push(`<ellipse cx="${f1(x)}" cy="${62 + (k % 2) * 14}" rx="52" ry="26" fill="${night ? '#4a5576' : '#e3e8f0'}" opacity=".95"/>`);
    // 이름표는 아이가 이 장면을 골랐을 때는 빼고(동그라미 이름표와 겹친다) 근거는 위 날씨 단서에 남긴다
    if (scene !== 'rain') out.push(`<g transform="translate(${f1((a + b) / 2)} 128)"><rect x="-108" y="-17" width="216" height="32" rx="16" fill="#1b2a4a" opacity=".78"/><text class="tag" y="5" text-anchor="middle">와이퍼를 켠 구간</text></g>`);
  }
  // 땅: 먼 언덕 + 가까운 들판(시각에 따라 색이 바뀐다)
  const hill = (base, amp, k) => { let p = `M0 ${H} L0 ${base}`; for (let x = 0; x <= W; x += 25) p += ` L${x} ${f1(base - amp * (0.5 + 0.5 * Math.sin(x / 85 + ph * k)))}`; return `${p} L${W} ${H} Z`; };
  out.push(`<path d="${hill(HZ + 4, 34, 1)}" fill="url(#${u}g)" opacity=".55"/><path d="${hill(HZ + 34, 16, 2.3)}" fill="url(#${u}g)"/>`);
  // 터널 언덕(굴)
  for (const s of j.tunnels) {
    const cx = PX((s.x1 + s.x2) / 2), w = Math.max(PX(s.x2) - PX(s.x1), 48), y = roadY((s.x1 + s.x2) / 2);
    out.push(`<ellipse cx="${f1(cx)}" cy="${f1(y - 4)}" rx="${f1(w / 2 + 40)}" ry="70" fill="${mix(bandAtX((s.x1 + s.x2) / 2).ground, '#1d3b2a', 0.35)}"/>`);
  }
  // 길
  let road = '';
  for (let i = 0; i <= 50; i++) { const x = i / 50; road += `${i ? ' L' : 'M'}${f1(PX(x))} ${f1(roadY(x))}`; }
  out.push(`<path d="${road}" fill="none" stroke="#f7f2e6" stroke-width="44" stroke-linecap="round"/><path d="${road}" fill="none" stroke="#626b7c" stroke-width="34" stroke-linecap="round"/><path d="${road}" fill="none" stroke="#fdf6dd" stroke-width="3" stroke-dasharray="16 14"/>`);
  // 터널 입구(길이 굴 속으로 들어간다) + 이름
  for (const s of j.tunnels) {
    const cx = PX((s.x1 + s.x2) / 2), w = Math.max(PX(s.x2) - PX(s.x1), 48), y = roadY((s.x1 + s.x2) / 2);
    out.push(`<path d="M${f1(cx - w / 2)} ${f1(y + 20)} L${f1(cx - w / 2)} ${f1(y - 14)} Q${f1(cx)} ${f1(y - 50)} ${f1(cx + w / 2)} ${f1(y - 14)} L${f1(cx + w / 2)} ${f1(y + 20)} Z" fill="#1d2233"/>`);
    out.push(`<text class="lab" x="${f1(cx)}" y="${f1(y + 50)}" text-anchor="middle">터널</text>`);
  }
  // 우리 차(도착한 자리)
  const cx = PX(1) - 74, cy = roadY(0.92) - 12;
  out.push(`<g transform="translate(${f1(cx)} ${f1(cy)})"><rect x="-30" y="-10" width="60" height="20" rx="8" fill="#ff6b4a"/><path d="M-18 -10 L-11 -24 H11 L18 -10 Z" fill="#ff8f73"/><rect x="-9" y="-21" width="8" height="9" rx="2" fill="#e3effd"/><rect x="2" y="-21" width="8" height="9" rx="2" fill="#e3effd"/><circle cx="-17" cy="11" r="7" fill="#1b2a4a"/><circle cx="17" cy="11" r="7" fill="#1b2a4a"/></g>`);
  // 사건 표지
  for (const mk of j.marks) {
    const x = PX(mk.x), y = roadY(mk.x), py = y - 54;
    out.push(`<line x1="${f1(x)}" y1="${f1(py + 22)}" x2="${f1(x)}" y2="${f1(y - 8)}" stroke="#1b2a4a" stroke-width="2.5" opacity=".5"/>`
      + `<g transform="translate(${f1(x)} ${f1(py)})"><circle r="23" fill="#fffdf7" stroke="${RING[mk.icon]}" stroke-width="4"/>${GLYPH[mk.icon]}</g>`
      + `<text class="lab" x="${f1(x)}" y="${f1(y + 50)}" text-anchor="middle">${esc(mk.label)}</text>`
      + (mk.sub ? `<text class="sub" x="${f1(x)}" y="${f1(y + 72)}" text-anchor="middle">${esc(mk.sub)}</text>` : ''));
  }
  }
  // 아이가 고른 장면: 크레파스 동그라미
  const sc = scene && j.scenes.find(s => s.id === scene);
  if (sc) {
    const x = PX(sc.x), y = sc.sky ? 96 : roadY(sc.x) - 40, ty = y - 74 < 22 ? y + 92 : y - 74;
    out.push(`<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="66" ry="58" fill="none" stroke="#ff6b4a" stroke-width="5" stroke-dasharray="11 7" stroke-linecap="round" transform="rotate(-8 ${f1(x)} ${f1(y)})"/>`
      + `<g transform="translate(${f1(Math.min(W - 92, Math.max(92, x)))} ${f1(ty)})"><rect x="-86" y="-17" width="172" height="32" rx="16" fill="#ff6b4a"/><text class="tag" y="5" text-anchor="middle">남기고 싶은 장면</text></g>`);
  }
  // 놀이의 흔적: 공룡 스티커(대표 몇 장, 놀이에서 잡은 위치에 대응하는 일기 속 구간) · 도장
  let prev = -1e9, alt = false;
  stickers.forEach((s, i) => {
    const seg = j.segs[s.seg], d = KINDS.get(s.kind);
    if (!seg || !d) return;
    const x = PX(seg.xm); alt = Math.abs(x - prev) < 100 ? !alt : false; prev = x;
    const y = alt ? 196 : 262, rot = ((i * 37) % 17) - 8;
    out.push(`<g transform="translate(${f1(x)} ${y}) rotate(${rot})"><circle r="47" cy="3" fill="#000" opacity=".16"/><circle r="47" fill="#fff"/><clipPath id="${u}c${i}"><circle r="40"/></clipPath>`
      + `<image href="./assets/cards/v2/${d.art}.webp" x="-40" y="-40" width="80" height="80" preserveAspectRatio="xMidYMid slice" clip-path="url(#${u}c${i})"/>`
      + `<circle r="41" fill="none" stroke="${GRADE_RING[s.grade]}" stroke-width="5"/><text class="sub" y="66" text-anchor="middle">${esc(d.short)}</text></g>`);
  });
  if (plays > 0) {
    out.push(`<g transform="translate(902 78) rotate(-12)"><circle r="58" fill="#fffdf7" opacity=".92" stroke="#e04f2f" stroke-width="4"/><circle r="49" fill="none" stroke="#e04f2f" stroke-width="1.5" stroke-dasharray="3 4"/>`
      + `<text class="stamp" y="-10" text-anchor="middle" style="font-size:16px">놀이 도장</text><text class="stamp" y="14" text-anchor="middle" style="font-size:19px;font-weight:900">지켰어요</text>`
      + (plays > 1 ? `<text class="stamp" y="34" text-anchor="middle" style="font-size:13px">${plays}번</text>` : '') + '</g>');
  }
  out.push('</svg>');
  return out.join('');
}

// ───────── 일기 지도 · 서술형 일기 (11/12 대표 지시: "그림이 AI 같다 · 정보 나열은 일기가 아니다") ─────────
// 그림 칸: 꾸민 하늘 · 휴게소 아이콘 대신 실제로 지나온 길(위치 기록)을 시군구 경계(통계청 경계를 줄인 공개 자료) 위에 그린다.
//   사건 표지는 기록된 그 자리 · 그 시각에 놓는다. 표지 그림(아이콘)은 쓰지 않고 점과 글자만 쓴다.
// 글: 우리 가족의 시선으로 출발 · 쉬어 감 · 도착을 적는다. 가족은 제품의 화자이며 좌석 신호로 신원을 추정하지 않는다.
// 시각 · 지명 · 정차는 기록을 따르고, 대화 · 음식 · 표정 · 실제 날씨는 만들지 않는다. 세부 수치는 이동 상세에 남긴다.
const jong = w => { const c = String(w).trim().slice(-1).charCodeAt(0) - 0xac00; return c >= 0 && c <= 11171 ? c % 28 : 0; };
const eul = w => `${w}${jong(w) ? '을' : '를'}`;
const ro = w => `${w}${jong(w) && jong(w) !== 8 ? '으로' : '로'}`;
const startOf = log => { const [sh, sm] = String(log.start ?? '12:00').split(':').map(Number); return (sh || 0) + (sm || 0) / 60; };
// 일기에서는 도시 이름을 쓴다. 지도와 이동 상세의 정확한 목적지 이름은 바꾸지 않는다.
const diaryPlace = name => String(name ?? '').replace(/(.+)(?:시청|군청|구청)$/, '$1');
const diaryClock = h => { const local = ((h % 24) + 24) % 24; return local >= 5 && local < 6 ? clock(h).replace(/^오전/, '새벽') : clock(h); };

// 초등학생이 가족 여행을 적듯 짧고 쉬운 존댓말을 쓴다. 모든 여정이 시각 · 정차 종류 · 기록의 끝에 맞춰 문장을 고른다.
export function diaryStory(log, j, { scene = null, stickers = [], plays = 0 } = {}) {
  const ev = log.events ?? [], tEnd = j.tEnd, h0 = startOf(log), hEnd = h0 + tEnd / 3600;
  const endHour = ((hEnd % 24) + 24) % 24, overnight = hEnd >= 24;
  const from = diaryPlace(log.from), to = diaryPlace(log.to), at = t => diaryClock(h0 + t / 3600);
  const p1 = [`우리 가족은 오늘 ${ro(to)} 갑니다.`, `${at(0)}에 ${from}에서 출발했습니다.`];
  const out = [p1.join(' ')];

  // 경계의 분 단위 간격이나 터널 개수를 문장에 나열하지 않는다. 기록된 길과 쉼만 짧게 남긴다.
  const names = (log.passage?.crossings ?? []).filter(c => !c.gap && c.t > 60 && c.t < tEnd)
    .map(c => ({ 경기: '경기도', 강원: '강원도' }[c.to] ?? c.to));
  const p2 = [];
  if (names.length && names.length <= 4) {
    const last = names.at(-1), before = names.slice(0, -1);
    const via = before.length > 1 ? `${before.slice(0, -1).join(', ')}${jong(before.at(-2)) ? '과' : '와'} ${before.at(-1)}` : before[0];
    p2.push(via ? `${eul(via)} 지나 ${last}에 들어왔습니다.` : `우리는 ${last}에 들어왔습니다.`);
  }
  const rests = ev.filter(e => e.event === 'stop' && e.place === 'rest_area' && e.t < tEnd);
  if (rests.length) p2.push('휴게소에서 잠깐 쉬고 다시 출발했습니다.');
  else if (!p2.length && j.tunnels.length) p2.push('가는 길에 터널도 지났습니다.');
  // 시간의 흐름만 표현한다. 시각으로 햇빛 · 일출 · 맑은 하늘을 관측했다고 쓰지 않는다.
  if (overnight) p2.push('우리 가족이 함께 길을 오는 동안 날짜가 바뀌었습니다.');
  else if (h0 < 6 && endHour >= 6 && endHour < 12) p2.push('출발할 때는 새벽이었는데, 어느새 아침이 되었습니다.');
  else if (h0 >= 12 && h0 < 18 && endHour >= 18) p2.push('우리 가족이 함께 가는 사이 어느새 저녁이 되었습니다.');
  if (p2.length) out.push(p2.join(' '));

  const stop = log.stop ?? { kind: 'park' }, tc = at(tEnd);
  const arrived = ev.some(e => e.event === 'arrive' && e.t <= tEnd);
  const charging = stop.kind === 'charge' && ev.some(e => e.event === 'charge_start' && e.t <= tEnd);
  const fueling = stop.kind === 'fuel' && ev.some(e => e.event === 'fuel_start' && e.t <= tEnd);
  if (charging || fueling) {
    out.push(`${tc}, 우리 가족은 ${to} 근처에서 잠깐 멈췄습니다. ${charging ? '차를 충전하는 동안' : '차에 기름을 넣는 동안'} 우리도 쉬어 갑니다.`);
  } else if (arrived) {
    const p3 = [`${tc}, 우리 가족은 ${to}에 도착했습니다.`];
    if (!overnight && h0 < 6 && endHour >= 6 && endHour < 12) p3.push('먼 길을 왔는데도 아직 아침입니다. 우리 가족이 함께 보낼 시간이 많이 남았습니다.');
    else if (endHour >= 18 || endHour < 6) p3.push(`도착하고 보니 벌써 ${endHour >= 21 || endHour < 6 ? '밤' : '저녁'}입니다. 우리 가족이 함께 온 길을 일기에 적어 봅니다.`);
    if (endHour >= 6 && endHour < 18) p3.push('이제 우리 가족은 어디부터 가 볼까요?');
    out.push(p3.join(' '));
  } else {
    // 부분 기록은 목적지 도착이나 주차로 꾸미지 않는다.
    out.push(`우리 가족이 함께 온 길은 ${tc}까지 남아 있습니다. 그 뒤의 기록은 아직 없습니다.`);
  }

  // 가족이 직접 고른 장면과 실제 저장된 놀이 흔적만 더한다.
  const sc = scene && j.scenes.find(s => s.id === scene), p4 = [];
  if (sc) p4.push(`우리 가족은 ‘${sc.label}’${jong(sc.label) ? '을' : '를'} 일기에 남겼습니다.`);
  if (stickers.length) p4.push('놀이에서 받은 공룡 스티커도 일기에 붙였습니다.');
  else if (plays > 0) p4.push('우리가 지나온 길로 놀이도 했습니다.');
  if (p4.length) out.push(p4.join(' '));
  return out;
}

// 일기 지도: 실제 위치 기록 + 시군구 경계. regions = src/source.js koreaRegions() (못 읽었으면 null → 길만)
// cover = 앨범 표지(11/12 대표: 표지 그림도 AI 같다 → 같은 실제 길). 표지는 이름 · 길 · 고른 장면 · 스티커만, 시각 · 축척 · 도장은 뺀다
export function routeMapSvg(log, j, { scene = null, stickers = [], plays = 0, regions = null, w: ww = 1000, h: hh = 600, cover = false } = {}) {
  const MW = ww, MH = hh, u = `${cover ? 'cv' : 'rm'}${j.id}`, tEnd = j.tEnd, h0 = startOf(log), at = t => clock(h0 + t / 3600);
  const FS = cover ? 2 : 1;   // 표지는 작게 보이므로 글자 · 선 · 점을 키운다
  const INK = '#f2eee3', RED = '#ff5fa2', PAPER = '#151824', SEA = '#0b0d14';   // 앱 기본 룩(첫 화면 지도와 같은 어두운 바탕 · 홀로 길색)
  const all = log.records, cut = all.filter(r => r.t <= tEnd + 1), rs = cut.length > 1 ? cut : all;
  let o0 = Infinity, o1 = -Infinity, a0 = Infinity, a1 = -Infinity;
  for (const r of rs) { o0 = Math.min(o0, r.lon); o1 = Math.max(o1, r.lon); a0 = Math.min(a0, r.lat); a1 = Math.max(a1, r.lat); }
  const kx = Math.cos((a0 + a1) / 2 * Math.PI / 180), w = (o1 - o0) * kx, h = a1 - a0, pad = Math.max(0.06, Math.max(w, h) * 0.2);
  let cw = w + pad * 2.6, ch = h + pad * 2; if (cw / ch > MW / MH) ch = cw * MH / MW; else cw = ch * MW / MH;
  const cx = (o0 + o1) / 2 * kx, cy = (a0 + a1) / 2, sc = MW / cw;
  const P = (lon, lat) => [MW / 2 + (lon * kx - cx) * sc, MH / 2 - (lat - cy) * sc];
  const posAt = t => { let lo = 0, hi = all.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (all[m].t <= t) lo = m; else hi = m; } const A = all[lo], B = all[hi], k = B.t > A.t ? Math.min(1, Math.max(0, (t - A.t) / (B.t - A.t))) : 0; return P(A.lon + (B.lon - A.lon) * k, A.lat + (B.lat - A.lat) * k); };
  const txt = (x, y, s, { size = 18, weight = 700, fill = INK, anchor = 'start', halo = PAPER, ls = 0 } = {}) => `<text x="${f1(x)}" y="${f1(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${ls ? ` letter-spacing="${ls}"` : ''}${halo === 'none' ? '' : ` stroke="${halo}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"`}>${esc(s)}</text>`;
  const out = [cover ? `<svg class="cv-svg" viewBox="0 0 ${MW} ${MH}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" font-family="Pretendard, system-ui, sans-serif">` : `<svg class="dy-map" viewBox="0 0 ${MW} ${MH}" role="img" aria-label="${esc(`${j.dateText} ${log.from}에서 ${log.to}까지 실제로 지나온 길`)}" font-family="Pretendard, system-ui, sans-serif">`];
  // 바탕: 바다 · 땅(시군구). 지나온 시군구는 조금 짙게, 시 · 도 이름은 옅게
  out.push(`<rect width="${MW}" height="${MH}" fill="${regions ? SEA : PAPER}"/>`);
  if (regions) {
    const L0 = (cx - cw / 2) / kx, L1 = (cx + cw / 2) / kx, B0 = cy - ch / 2, B1 = cy + ch / 2;
    const passed = new Set((log.passage?.regions ?? []).map(x => String(x.code)));
    const sidoAt = new Map();
    for (const g of regions) {
      if (g.box[2] < L0 || g.box[0] > L1 || g.box[3] < B0 || g.box[1] > B1) continue;
      let d = '';
      for (const ring of g.rings) { let lx = -1e9, ly = -1e9, first = true; for (const [lon, lat] of ring) { const [x, y] = P(lon, lat); if (!first && Math.abs(x - lx) + Math.abs(y - ly) < 1.6) continue; d += `${first ? 'M' : 'L'}${f1(x)} ${f1(y)}`; first = false; lx = x; ly = y; } d += 'Z'; }
      const on = passed.has(g.code);
      out.push(`<path d="${d}" fill="${on ? '#22263a' : PAPER}" stroke="#2f3448" stroke-width="${on ? 1.1 : 0.8}"/>`);
      const c = P((g.box[0] + g.box[2]) / 2, (g.box[1] + g.box[3]) / 2), s = sidoAt.get(g.sido) ?? { x: 0, y: 0, n: 0 };
      if (c[0] > 60 && c[0] < MW - 60 && c[1] > 50 && c[1] < MH - 50) { s.x += c[0]; s.y += c[1]; s.n++; sidoAt.set(g.sido, s); }
    }
    for (const [name, s] of sidoAt) if (name && s.n >= 3) out.push(txt(s.x / s.n, s.y / s.n, name, { size: 26, weight: 800, fill: '#454c68', anchor: 'middle', ls: 6 }));
  }
  // 지나온 길(위치 기록 그대로). 도착 뒤 충전 · 주차 구간은 그리지 않는다
  let d = '', lx = -1e9, ly = -1e9;
  rs.forEach((r, i) => { const [x, y] = P(r.lon, r.lat); if (i && i < rs.length - 1 && Math.abs(x - lx) + Math.abs(y - ly) < 2) return; d += `${d ? 'L' : 'M'}${f1(x)} ${f1(y)}`; lx = x; ly = y; });
  { const [gx1, gy1] = P(rs[0].lon, rs[0].lat), [gx2, gy2] = P(rs.at(-1).lon, rs.at(-1).lat); out.push(`<defs><linearGradient id="${u}g" gradientUnits="userSpaceOnUse" x1="${f1(gx1)}" y1="${f1(gy1)}" x2="${f1(gx2)}" y2="${f1(gy2)}"><stop offset="0" stop-color="#ff5fa2"/><stop offset=".3" stop-color="#ff8a5c"/><stop offset=".55" stop-color="#ffd166"/><stop offset=".8" stop-color="#35d6c8"/><stop offset="1" stop-color="#8fe9ff"/></linearGradient></defs>`); }   // 길색 = 첫 화면 지도 무지개
  out.push(`<path d="${d}" fill="none" stroke="#0b0d14" stroke-width="${11 * FS}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="url(#${u}g)" stroke-width="${5 * FS}" stroke-linecap="round" stroke-linejoin="round"/>`);
  // 표지: 기록된 자리. 글자는 겹치지 않게 아래로 비킨다
  const ev = log.events ?? [], marks = [];
  for (const e of ev.filter(e => e.event === 'stop' && e.place === 'rest_area' && e.t < tEnd)) marks.push({ t: e.t, name: '휴게소' });
  j.tunnels.slice(0, 3).forEach(s => marks.push({ t: s.t1, name: '터널' }));
  if (j.rains.length) marks.push({ t: j.rains[0].t1, name: '와이퍼' });
  const win = ev.find(e => e.event === 'window_open' && e.t < tEnd); if (win) marks.push({ t: win.t, name: '창문 열림' });
  // 글자 비키기: 놓인 글자 · 점의 상자 [왼, 위, 오른, 아래]. 실제 글자 크기로 상자를 재서 겹치면 반대쪽 → 위아래 순으로 옮긴다
  const placed = [];
  const glyphW = s => [...String(s)].reduce((a, ch) => a + (ch.charCodeAt(0) > 0x1100 ? 1 : ch === ' ' ? 0.3 : 0.6), 0);
  const label = (x, y, lines, big = false) => {
    const sz = lines.map((_, i) => (i ? (big ? 20 : 18) : big ? 32 : 21) * FS), gap = (big ? 30 : 25) * FS;
    const wid = Math.max(...lines.map((s, i) => glyphW(s) * sz[i])) + 8, y0 = y - (big ? 10 : 4);
    const box = (right, ty) => { const ax = right ? x + 16 : x - 16; return [right ? ax : ax - wid, ty - sz[0] * 0.85 - 4, right ? ax + wid : ax, ty + (lines.length - 1) * gap + sz.at(-1) * 0.25 + 4]; };
    const hit = b => b[0] < 4 || b[2] > MW - 4 || b[1] < 4 || b[3] > MH - 4 || placed.some(p => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1]);
    const pref = x < MW - 230; let right = pref, ty = y0;
    find: for (const dy of [0, -14, 14, -28, 28, -42, 42, -56, 56, -70, 70, 84, 98, 112]) for (const r of [pref, !pref]) if (!hit(box(r, y0 + dy))) { right = r; ty = y0 + dy; break find; }
    placed.push(box(right, ty));
    const ax = right ? x + 16 : x - 16;
    return lines.map((s, i) => txt(ax, ty + i * gap, s, { size: sz[i], weight: i ? 600 : 800, fill: i ? '#a7a9b8' : INK, anchor: right ? 'start' : 'end' })).join('');
  };
  const dot = (x, y, r) => placed.push([x - r, y - r, x + r, y + r]);   // 점 위에도 글자가 앉지 않게
  const [sx, sy] = posAt(0), [ex, ey] = posAt(tEnd);
  dot(sx, sy, 12 * FS); dot(ex, ey, 12 * FS);
  if (!cover) for (const m of marks) { const [x, y] = posAt(m.t); dot(x, y, 8); }
  out.push(`<circle cx="${f1(sx)}" cy="${f1(sy)}" r="${8 * FS}" fill="${PAPER}" stroke="${INK}" stroke-width="${3.5 * FS}"/><circle cx="${f1(ex)}" cy="${f1(ey)}" r="${10 * FS}" fill="${INK}"/><circle cx="${f1(ex)}" cy="${f1(ey)}" r="${4 * FS}" fill="${PAPER}"/>`);
  const endWord = log.stop?.kind === 'charge' ? '도착 · 충전' : log.stop?.kind === 'fuel' ? '도착 · 주유' : ev.some(e => e.event === 'arrive') ? '도착' : '기록 끝';
  const short = s => String(s).replace(/시청$/, ''), texts = cover ? [label(sx, sy, [short(log.from)], true), label(ex, ey, [short(log.to)], true)] : [label(sx, sy, [log.from, `${at(0)} 출발`], true), label(ex, ey, [log.to, `${at(tEnd)} ${endWord}`], true)];
  if (!cover) for (const m of marks.sort((a, b) => a.t - b.t)) { const [x, y] = posAt(m.t); out.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="5.5" fill="${INK}" stroke="#0b0d14" stroke-width="2"/>`); texts.push(label(x, y, [m.name, at(m.t)])); }
  // 가족이 고른 장면: 그 자리에 빨간 고리
  const pick = scene && j.scenes.find(s => s.id === scene);
  if (pick) { const [x, y] = posAt(pick.x * tEnd); out.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="22" fill="none" stroke="${RED}" stroke-width="3" stroke-dasharray="7 5"/>`); texts.push(txt(x, y - 32, '고른 장면', { size: 15, weight: 800, fill: RED, anchor: 'middle' })); }
  // 공룡 스티커: 놀이에서 잡은 구간의 길 옆에 작게
  stickers.forEach((s, i) => {
    const seg = j.segs[s.seg], dn = KINDS.get(s.kind); if (!seg || !dn) return;
    const [x, y] = posAt(seg.xm * tEnd), ox = x + (i % 2 ? 22 : -22), oy = y + 62;   // 길 아래로 비켜 붙인다(위 · 오른쪽은 이름 글자 자리)
    out.push(`<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(ox)}" y2="${f1(oy)}" stroke="${INK}" stroke-width="1.2" opacity=".5"/><circle cx="${f1(ox)}" cy="${f1(oy)}" r="25" fill="#fff" stroke="${GRADE_RING[s.grade] ?? '#bbb'}" stroke-width="3.5"/><clipPath id="${u}c${i}"><circle cx="${f1(ox)}" cy="${f1(oy)}" r="21"/></clipPath><image href="./assets/cards/v2/${dn.art}.webp" x="${f1(ox - 21)}" y="${f1(oy - 21)}" width="42" height="42" preserveAspectRatio="xMidYMid slice" clip-path="url(#${u}c${i})"/>`);
  });
  out.push(...texts);
  // 방위 · 축척(지도 표시)
  if (!cover) {
  const kmPx = 111.32 / sc, nice = [5, 10, 20, 25, 50, 100, 200].find(v => v / kmPx >= 90) ?? 200, bar = nice / kmPx;
  out.push(`<g transform="translate(34 ${MH - 34})"><path d="M0 0H${f1(bar)}M0 -7V0M${f1(bar)} -7V0" stroke="${INK}" stroke-width="2" fill="none"/>${txt(bar + 10, 5, `${nice} km`, { size: 14, weight: 700 })}</g>`);
  out.push(`<g transform="translate(${MW - 40} 46)"><path d="M0 -20L7 0H-7Z" fill="${INK}"/>${txt(0, 20, 'N', { size: 15, weight: 800, anchor: 'middle' })}</g>`);
  if (plays > 0) out.push(`<g transform="translate(${MW - 128} ${MH - 62}) rotate(-6)"><rect x="-74" y="-26" width="148" height="52" rx="6" fill="none" stroke="${RED}" stroke-width="2.5"/>${txt(0, -2, '놀이 도장', { size: 17, weight: 800, fill: RED, anchor: 'middle', halo: 'none' })}${txt(0, 18, plays > 1 ? `${plays}번 놀았어요` : '한 번 놀았어요', { size: 13, weight: 700, fill: RED, anchor: 'middle', halo: 'none' })}</g>`);
  }
  out.push('</svg>');
  return out.join('');
}
