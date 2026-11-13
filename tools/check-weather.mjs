// 날씨는 관측이 아니라 신호에서 고른 그림임을 확인하는 회귀 검사.
// 실행: node tools/check-weather.mjs
import assert from 'node:assert/strict';
import { buildLevel } from '../src/level.js';
import { issue } from '../src/cards.js';
import { normalize } from '../src/source.js';
import { weatherCards } from '../src/weather.js';
import { journalOf } from '../src/journal.js';
import { frontStats, makeBack } from '../lab/weather-card/print.js';
import { palette, WEATHERS, SKIES } from '../lab/weather-card/palette.js';

let tests = 0;
const check = (name, fn) => { fn(); tests++; console.log(`통과 · ${name}`); };
const fixture = (synthetic, signals = [], extra = {}) => ({ ...normalize('W1', {
  synthetic, date: '2026-11-13', start: '09:00', from: '서울', to: '강릉', vehicle: { energy: 'gas' },
  records: [{ t: 0, lat: 37.5, lon: 127, gear: 'D', event: 'depart' },
    ...signals.map(e => ({ lat: 37.55, lon: 127.05, gear: 'D', ...e })),
    { t: 600, lat: 37.6, lon: 127.1, gear: 'P', event: 'arrive' }],
}), ...extra });
const rain = [{ t: 0, event: 'rain_on', value: 3 }, { t: 600, event: 'rain_off' }];
check('실제 기록의 무신호를 맑음으로 발급하지 않음', () => assert.deepEqual(weatherCards(fixture(false)), []));
check('시연 기본 맑음은 합성 표시', () => {
  const [c] = weatherCards(fixture(true)); assert.equal(c.w, 'clear'); assert.equal(c.src, 'syn'); assert.equal(c.q, 'syn'); assert.equal(c.qualityLabel, '시연'); assert.equal(c.observedWeather, false);
});
check('빠른 와이퍼의 빗줄기 그림은 강수량 실측이 아님', () => {
  const [c] = weatherCards(fixture(false, rain)); assert.equal(c.w, 'downpour'); assert.equal(c.ko, '비 테마'); assert.equal(c.src, 'est'); assert.equal(c.q, 'est'); assert.match(c.why, /와이퍼 빠름/); assert.match(c.why, /강수량 미확인/); assert.equal(c.observedWeather, false);
});
check('와이퍼 시연은 실제 차량 관측으로 승격하지 않음', () => {
  const cards = weatherCards(fixture(true, rain)); assert.ok(cards.length); assert.ok(cards.every(c => c.src === 'syn' && c.q === 'syn' && !c.observedWeather));
});
check('안개등은 안개 확정이 아닌 테마·근거로 표시', () => {
  const [c] = weatherCards(fixture(false, [{ t: 0, event: 'fog_on' }, { t: 600, event: 'fog_off' }])); assert.equal(c.w, 'fog'); assert.equal(c.ko, '안개 테마'); assert.equal(c.q, 'est'); assert.match(c.why, /실제 안개 여부 미확인/);
});
for (const quality of ['unknown', 'stale', 'unsupported', null]) {
  check(`신호 품질 ${quality}는 발급 근거에서 제외`, () => assert.deepEqual(weatherCards(fixture(false, [{ t: 0, event: 'rain_on', value: 3, quality }])), []));
  check(`신호 값 ${quality}는 켜짐으로 해석하지 않음`, () => assert.deepEqual(weatherCards(fixture(false, [{ t: 0, event: 'rain_on', value: quality }])), []));
}
check('지원하지 않는 와이퍼 capability는 사용하지 않음', () => assert.deepEqual(weatherCards(fixture(false, rain, { capabilities: { wiper: 'unsupported' } })), []));
check('기록 전체가 stale이면 카드를 만들지 않음', () => assert.deepEqual(weatherCards(fixture(false, rain, { quality: 'stale' })), []));
check('중간 미수신이 이전 켜짐 구간을 끝냄', () => {
  const cards = weatherCards(fixture(false, [{ t: 0, event: 'rain_on' }, { t: 30, event: 'rain_on', q: 'unknown' }])); assert.deepEqual(cards, []);
});
check('시연의 불확실한 신호를 기본 맑음으로 대체하지 않음', () => assert.deepEqual(weatherCards(fixture(true, [{ t: 0, event: 'fog_on', status: 'unsupported' }])), []));
check('건강한 비 구간의 분 단위 합산 유지', () => {
  const [c] = weatherCards(fixture(false, [{ t: 0, event: 'rain_on' }, { t: 90, event: 'rain_off' }, { t: 200, event: 'rain_on' }, { t: 290, event: 'rain_off' }])); assert.equal(c.min, 3); assert.equal(c.w, 'drizzle');
});
check('같은 기록이면 같은 날씨 그림 결과', () => assert.deepEqual(weatherCards(fixture(false, rain)), weatherCards(fixture(false, rain))));
// 같은 기록의 카드와 일기가 명시적으로 불확실한 차량 신호를 서로 다르게 취급하지 않는다.
const noWiperFact = j => {
  assert.equal(j.rain, false); assert.deepEqual(j.rains, []);
  assert.ok(!j.clues.some(c => /와이퍼/.test(c.text)));
  assert.ok(!j.lines.some(l => /와이퍼/.test(l.s)));
  assert.ok(!j.scenes.some(c => c.id === 'rain'));
};
for (const quality of ['unknown', 'stale', 'unsupported', null]) {
  check('일기도 ' + quality + ' 와이퍼 신호를 관측으로 쓰지 않음', () => {
    for (const synthetic of [false, true]) {
      const log = fixture(synthetic, [{ t: 0, event: 'rain_on', value: 3, quality }]);
      assert.deepEqual(weatherCards(log), []); noWiperFact(journalOf(log));
    }
  });
}
check('일기의 와이퍼 신호 값 미수신·false도 그림과 관측 문장에서 제외', () => {
  for (const value of ['unknown', null, false]) noWiperFact(journalOf(fixture(false, [{ t: 0, event: 'rain_on', value }])));
});
check('와이퍼 지원 불가와 기록 전체의 불확실 상태를 일기에도 적용', () => {
  for (const extra of [{ capabilities: { wiper: false } }, { capabilities: { wiper: 'unsupported' } },
    { quality: 'stale' }, { q: 'unknown' }, { stale: true }]) {
    const log = fixture(false, rain, extra);
    assert.deepEqual(weatherCards(log), []); noWiperFact(journalOf(log));
  }
});
check('일기도 정상 와이퍼 구간을 미수신 시점에서 끊고 재수신 뒤 새로 시작', () => {
  const log = fixture(false, [{ t: 0, event: 'rain_on' }, { t: 30, event: 'rain_on', q: 'unknown' },
    { t: 200, event: 'rain_on' }, { t: 350, event: 'rain_off' }]);
  const j = journalOf(log);
  assert.deepEqual(j.rains.map(s => [s.t1, s.t2]), [[0, 30], [200, 350]]);
  assert.equal(weatherCards(log)[0].min, 3);
});
check('정상 기존 와이퍼 기록은 일기에 유지하고 시연·관측 품질을 구분', () => {
  for (const synthetic of [false, true]) {
    const j = journalOf(fixture(synthetic, rain));
    assert.deepEqual(j.rains.map(s => [s.t1, s.t2]), [[0, 600]]);
    assert.equal(j.clues.find(c => c.text === '와이퍼 사용').q, synthetic ? 'syn' : 'obs');
    assert.equal(j.lines.find(l => /와이퍼 작동/.test(l.s)).q, synthetic ? 'syn' : 'obs');
  }
});
check('창문도 불확실한 신호·지원 불가이면 일기 사실과 장면에 넣지 않음', () => {
  for (const [signal, extra] of [[{ quality: 'stale' }, {}], [{ value: null }, {}],
    [{}, { capabilities: { window: false } }], [{}, { quality: 'unknown' }]]) {
    const j = journalOf(fixture(false, [{ t: 100, event: 'window_open', ...signal }], extra));
    assert.ok(!j.lines.some(l => /창문/.test(l.s)));
    assert.ok(!j.marks.some(m => m.id === 'window'));
    assert.ok(!j.scenes.some(c => c.id === 'window'));
  }
  const j = journalOf(fixture(false, [{ t: 100, event: 'window_open' }]));
  assert.ok(j.lines.some(l => /창문 열림/.test(l.s) && l.q === 'obs'));
});
const P = palette(WEATHERS.find(w => w.id === 'downpour'), SKIES[0]);
check('앞면 수치에 모두 예시 표기가 남음', () => assert.ok(frontStats(P).every(s => s.startsWith('예시 '))));
check('뒷면 가상 수치가 관측 기관·실측을 사칭하지 않음', () => {
  const text = [];
  const ctx = new Proxy({ measureText: s => ({ width: String(s).length * 10 }), createLinearGradient: () => ({ addColorStop() {} }), fillText: s => text.push(String(s)) }, { get: (o, k) => k in o ? o[k] : () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try { makeBack(P); } finally { delete globalThis.document; }
  assert.ok(text.includes('가상 예시')); assert.ok(text.some(s => s.includes('실제 여행 관측 아님'))); assert.ok(!text.some(s => s.includes('기상청') || s.includes('차 실측')));
});
check('원시 입력의 capability와 품질이 정규화 후에도 보존됨', () => {
  const base = fixture(false, rain);
  for (const extra of [{ capabilities: { wiper: false } }, { quality: 'stale' }, { q: 'unknown' }]) {
    const normalized = normalize('W2', { ...base, ...extra });
    assert.deepEqual(weatherCards(normalized), []);
  }
});
for (const signals of [[], rain]) {
  check(`기존 놀이 카드도 날씨를 단정하지 않음 (신호 ${signals.length}개)`, () => {
    const lv = buildLevel(fixture(false, signals));
    const cards = issue(lv, { finished: true, hits: 0, ringsHit: 0, supplies: 1, goldHit: { tunnel: 1 }, bossesBeaten: [], ringsByPart: [1, 1, 1], saves: 0 });
    assert.ok(cards.length); assert.ok(cards.every(c => c.rec.includes('날씨 미확인')));
    assert.ok(!cards.some(c => /맑음|맑은 밤|비를 만나/.test(c.rec + c.why)));
    if (signals.length) assert.match(cards.find(c => c.id === 'ev-rain').why, /와이퍼/);
  });
}
console.log(`날씨 품질·표시 ${tests}건 통과`);
