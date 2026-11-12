// 날씨 카드(11/12 대표: "날씨도 수집 요소로 · 앱에 넣는다").
// 여행 기록의 차 신호와 시각으로 날씨 구간을 나누고, 그 여행에서 처음 겪은 날씨마다 카드 한 장이 그 일기에 저절로 붙는다.
//   예: 서울 → 강릉이 맑다가 비가 오면 「맑음」 「보슬비」 두 장(찍으러 갈 필요 없다 — 차가 찍어 준다).
// 근거: 비 = 와이퍼(차 실측, 단계 3 이상이면 폭우) · 안개 = 안개등(차 실측) · 그 밖 = 맑음.
//   맑음 · 흐림의 구분은 기상청 하늘 상태로 해야 한다. 아직 받지 않아서, 비 · 안개 신호가 없는 구간을 맑음으로 둔다(추정).
// 하늘(새벽 · 낮 · 노을 · 밤)은 그 날씨가 가장 길게 이어진 구간의 가운데 시각으로, 일기 하늘 띠(skyAt)와 같은 식으로 고른다.
// 카드 그림 = 3D 날씨 카드(lab/weather-card)를 정면에서 본 평면 그림. 누르면 3D 카드로 연다.
import { journalOf, skyAt, clock } from './journal.js';
import { flatCard, weatherById, WEATHERS, SKIES } from '../lab/weather-card/flat.js';

export { WEATHERS, SKIES };
const BAND_SKY = { night: 'night', dawn: 'dawn', day: 'day', gold: 'day', dusk: 'sunset', glow: 'sunset' };
const MIN_SEG = 120;                                                         // 2분보다 짧은 날씨는 카드로 만들지 않는다
const clockOf = clock;                                                       // 일기 글과 같은 시각 표기(새벽 · 오전 · 오후 · 저녁 · 밤)
export const skyKo = (wId, skyId) => (skyId === 'day' && wId === 'clear' ? '청명한 낮' : SKIES.find(s => s.id === skyId)?.ko ?? '');

export function weatherCards(log) {
  const ev = log?.events ?? []; if (!log?.records?.length) return [];
  const j = journalOf(log), tEnd = j.tEnd;
  const [sh, sm] = String(log.start ?? '12:00').split(':').map(Number), h0 = (sh || 0) + (sm || 0) / 60;
  const lv = e => Number(e.value ?? e.level) || 1;
  const spans = (a, b) => {
    const out = []; let open = null;
    for (const e of ev) {
      if (e.event === a && !open) open = e;
      else if (e.event === a && lv(e) !== lv(open)) { out.push({ t1: open.t, t2: e.t, v: lv(open) }); open = e; }   // 켜진 채 단계가 바뀌면 끊고 새 단계로(와이퍼 빠름 = 폭우)
      else if (e.event === b && open) { out.push({ t1: open.t, t2: e.t, v: lv(open) }); open = null; }
    }
    if (open) out.push({ t1: open.t, t2: tEnd, v: lv(open) });
    return out.filter(s => s.t1 < tEnd);
  };
  const rain = spans('rain_on', 'rain_off'), fog = spans('fog_on', 'fog_off');
  const cuts = [...new Set([0, tEnd, ...[...rain, ...fog].flatMap(s => [s.t1, Math.min(s.t2, tEnd)])])].filter(t => t >= 0 && t <= tEnd).sort((a, b) => a - b);
  const segs = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2; if (b - a < 1) continue;
    const r = rain.find(s => s.t1 <= m && m < s.t2), f = fog.find(s => s.t1 <= m && m < s.t2);
    const w = r ? (r.v >= 3 ? 'downpour' : 'drizzle') : f ? 'fog' : 'clear';
    const last = segs.at(-1);
    if (last && last.w === w) last.t2 = b; else segs.push({ w, t1: a, t2: b });
  }
  // 짧은 구간도 같은 날씨끼리 더한다 → 합계가 2분을 넘는 날씨만 카드(간헐 와이퍼가 짧게 여러 번 켜져도 비 카드가 나온다 — 11/12 코드리뷰 2)
  const cards = [];
  for (const sg of segs) {
    const len = sg.t2 - sg.t1, have = cards.find(c => c.w === sg.w);
    if (have) { have.sec += len; if (len > have.long) { have.long = len; have.mid = (sg.t1 + sg.t2) / 2; } continue; }
    cards.push({ w: sg.w, t1: sg.t1, sec: len, long: len, mid: (sg.t1 + sg.t2) / 2 });
  }
  return cards.filter(c => c.sec >= MIN_SEG).map(c => {
    const W = weatherById(c.w), sky = BAND_SKY[skyAt(h0 + c.mid / 3600).band] ?? 'day';
    const why = c.w === 'clear' ? '비 · 안개 신호 없음' : c.w === 'fog' ? '안개등 켜짐' : c.w === 'downpour' ? '와이퍼 빠름' : '와이퍼 작동';
    return { w: c.w, sky, no: W.no, ko: W.ko, en: W.en, skyKo: skyKo(c.w, sky), at: clockOf(h0 + c.t1 / 3600), min: Math.max(1, Math.round(c.sec / 60)), why, src: c.w === 'clear' ? 'est' : 'car' };
  });
}

// 3D 카드로 여는 주소(from = 돌아올 곳)
export const weatherHref = (base, wId, skyId, back = '') => `${base}lab/weather-card/index.html?w=${encodeURIComponent(wId)}&sky=${encodeURIComponent(skyId)}${back}`;

// 카드 그림 채우기: [data-wx][data-sky] 자리에 평면 그림을 넣는다. 한 장씩 쉬어 가며 그리고, 같은 그림은 다시 그리지 않는다
// 같은 그림을 동시에 두 번 그리지 않게 그리는 중인 것도 함께 나눈다(key → Promise). 화면에서 떨어진 자리는 건너뛴다(11/12 코드리뷰 6)
const cache = new Map();
let fontsP = null;
export const fontsReady = () => (fontsP ??= Promise.all(['400 20px Pretendard', '700 20px Pretendard', '900 20px Pretendard'].map(f => document.fonts?.load(f))).catch(() => {}));
const yieldTask = () => new Promise(r => { const mc = new MessageChannel(); mc.port1.onmessage = () => r(); mc.port2.postMessage(0); });
const render = (wId, skyId, width) => {
  const key = `${wId}|${skyId}|${width}`;
  if (!cache.has(key)) cache.set(key, yieldTask().then(() => { const cv = flatCard(wId, skyId, { width }); return cv ? cv.toDataURL('image/jpeg', 0.9) : ''; }).catch(() => ''));
  return cache.get(key);
};
export async function paintWeather(root, width = 260) {
  await fontsReady();
  for (const el of root.querySelectorAll('[data-wx][data-sky]')) {
    if (!el.isConnected) continue;
    const key = `${el.dataset.wx}|${el.dataset.sky}|${width}`;
    if (el.dataset.painted === key) continue;
    const url = await render(el.dataset.wx, el.dataset.sky, width);
    if (url && el.isConnected) { el.innerHTML = `<img src="${url}" alt="" draggable="false">`; el.dataset.painted = key; }
  }
}
