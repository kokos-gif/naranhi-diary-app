// 날씨 그림은 차량 신호에서 고른 추정 테마다. 기상 관측 결과가 아니다.
// 시연 기록은 합성으로 표시하며, 실제 기록에서 신호가 없거나 불확실하면 맑음을 지어내지 않는다.
// 와이퍼 단계는 그림의 빗줄기 연출만 고른다. 실제 강수량·강수 강도를 판정하지 않는다.
import { journalOf, skyAt, clock } from './journal.js';
import { flatCard, weatherById, WEATHERS, SKIES } from '../lab/weather-card/flat.js';

export { WEATHERS, SKIES };
const BAND_SKY = { night: 'night', dawn: 'dawn', day: 'day', gold: 'day', dusk: 'sunset', glow: 'sunset' };
const MIN_SEG = 120;                                                         // 2분보다 짧은 날씨는 카드로 만들지 않는다
const clockOf = clock;                                                       // 일기 글과 같은 시각 표기(새벽 · 오전 · 오후 · 저녁 · 밤)
export const skyKo = (wId, skyId) => SKIES.find(s => s.id === skyId)?.ko ?? '';

// 아직 SDK 수신 계약이 고정되지 않은 시안에서도 명시적으로 불확실한 값은 사용하지 않는다.
const UNKNOWN = new Set(['unknown', 'stale', 'unsupported', 'none', 'missing', 'unavailable', 'invalid']);
const unknownValue = v => v === null || (typeof v === 'string' && UNKNOWN.has(v.toLowerCase()));
const unknownQuality = o => !!o && (o.supported === false || o.available === false || o.valid === false || o.stale === true
  || ['q', 'quality', 'status'].some(k => Object.hasOwn(o, k) && (unknownValue(o[k]) || unknownValue(o[k]?.state) || unknownValue(o[k]?.status))));
const signalKnown = e => !unknownQuality(e) && !['value', 'level'].some(k => Object.hasOwn(e, k) && (unknownValue(e[k]) || e[k] === false || (typeof e[k] === 'number' && !Number.isFinite(e[k]))));
const capabilityKnown = (log, keys) => keys.every(k => !Object.hasOwn(log.capabilities ?? {}, k) || (log.capabilities[k] !== false && !unknownValue(log.capabilities[k]) && !unknownQuality(log.capabilities[k])));

export function weatherCards(log) {
  if (!log?.records?.length || unknownQuality(log)) return [];
  const synthetic = log.synthetic === true;
  const ev = (log.events ?? []).filter(e => Number.isFinite(e.t)).slice().sort((a, b) => a.t - b.t);
  const j = journalOf(log), tEnd = j.tEnd;
  const [sh, sm] = String(log.start ?? '12:00').split(':').map(Number), h0 = (sh || 0) + (sm || 0) / 60;
  const lv = e => Math.max(1, Number(e.value ?? e.level) || 1);
  const spans = (a, b, enabled) => {
    if (!enabled) return [];
    const out = []; let open = null;
    for (const e of ev) {
      if (e.event !== a && e.event !== b) continue;
      const t = Math.max(0, Math.min(tEnd, e.t));
      // 미수신·오래된 값이 오면 이전 켜짐 구간도 여기서 끝낸다. 불확실한 값을 이어 붙이지 않는다.
      if (!signalKnown(e) || e.event === b) {
        if (open) out.push({ t1: open.t, t2: t, v: lv(open) });
        open = null;
      } else if (!open) open = { ...e, t };
      else if (lv(e) !== lv(open)) { out.push({ t1: open.t, t2: t, v: lv(open) }); open = { ...e, t }; }
    }
    if (open) out.push({ t1: open.t, t2: tEnd, v: lv(open) });
    return out.filter(s => s.t1 < s.t2);
  };
  const rainOk = capabilityKnown(log, ['wiper', 'rain']);
  const fogOk = capabilityKnown(log, ['fog', 'fogLight', 'frontFogLight']);
  const rain = spans('rain_on', 'rain_off', rainOk), fog = spans('fog_on', 'fog_off', fogOk);
  const weatherEvents = ev.filter(e => ['rain_on', 'rain_off', 'fog_on', 'fog_off'].includes(e.event));
  // 시연 데이터의 기본 하늘만 맑음 그림을 허용한다. 실제 기록의 무신호는 날씨 미확인이다.
  const demoClear = synthetic && rainOk && fogOk && weatherEvents.every(signalKnown);
  const cuts = [...new Set([0, tEnd, ...[...rain, ...fog].flatMap(s => [s.t1, s.t2])])].filter(t => t >= 0 && t <= tEnd).sort((a, b) => a - b);
  const segs = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2; if (b - a < 1) continue;
    const r = rain.find(s => s.t1 <= m && m < s.t2), f = fog.find(s => s.t1 <= m && m < s.t2);
    const w = r ? (r.v >= 3 ? 'downpour' : 'drizzle') : f ? 'fog' : demoClear ? 'clear' : null;
    if (!w) continue;
    const last = segs.at(-1);
    if (last && last.w === w && last.t2 === a) last.t2 = b; else segs.push({ w, t1: a, t2: b });
  }
  const cards = [];
  for (const sg of segs) {
    const len = sg.t2 - sg.t1, have = cards.find(c => c.w === sg.w);
    if (have) { have.sec += len; if (len > have.long) { have.long = len; have.mid = (sg.t1 + sg.t2) / 2; } continue; }
    cards.push({ w: sg.w, t1: sg.t1, sec: len, long: len, mid: (sg.t1 + sg.t2) / 2 });
  }
  return cards.filter(c => c.sec >= MIN_SEG).map(c => {
    const W = weatherById(c.w), sky = BAND_SKY[skyAt(h0 + c.mid / 3600).band] ?? 'day';
    const why = c.w === 'clear' ? '시연 기본 그림 · 실제 맑음 관측 아님' : c.w === 'fog' ? '안개등 켜짐 · 실제 안개 여부 미확인' : c.w === 'downpour' ? '와이퍼 빠름 · 강수량 미확인' : '와이퍼 작동 · 비 여부 추정';
    const q = synthetic ? 'syn' : 'est';
    return { w: c.w, sky, no: W.no, ko: synthetic ? W.ko : c.w === 'fog' ? '안개 테마' : '비 테마', en: W.en, theme: W.ko,
      skyKo: skyKo(c.w, sky), at: clockOf(h0 + c.t1 / 3600), min: Math.max(1, Math.round(c.sec / 60)), why,
      src: q, q, qualityLabel: synthetic ? '시연' : '추정', evidenceSrc: c.w === 'clear' ? 'demo' : 'car', observedWeather: false };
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
