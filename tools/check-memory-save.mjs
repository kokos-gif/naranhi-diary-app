// 카드 짝 찾기 실제 화면 모듈을 간단한 DOM과 실패 가능한 저장소에서 실행한다.
// 그리기만 대체하고, 판 규칙·완주·저장 함수·다시 보관하기 이벤트는 실제 코드를 쓴다.
// 실행: node tools/check-memory-save.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { makeGame, flip, cover, winner, MODES } from '../mem/src/rules.js';
import { appFirst, appSecond } from '../mem/src/app-player.js';
import { normalize } from '../src/source.js';
import { arrivedAtEnd } from '../ufo/src/journey.js';
import { cityOf, grantCity, gotCity, stampPlay, readStore, WHY } from '../ufo/src/reward.js';

const source = (await readFile(new URL('../mem/src/play.js', import.meta.url), 'utf8')).replace(/^import .*;.*$/gm, '');
const PLAYS = 'escort-plays', CITY = 'escort-ufo-cards';
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
let tests = 0;
const check = async (name, fn) => { await fn(); tests++; console.log(`통과 · ${name}`); };
async function env({ fault, key = PLAYS, query = '?log=G1&from=home', destination = '강릉', arrived = true } = {}) {
  const values = new Map(), faults = new Map(), calls = { stamp: 0, city: 0 };
  if (fault === 'corrupt') values.set(key, '{broken'); else if (fault) faults.set(key, fault);
  globalThis.localStorage = {
    getItem(k) { if (faults.get(k) === 'blocked') throw Error('access blocked'); return values.get(k) ?? null; },
    setItem(k, v) { if (faults.get(k) === 'write') throw Error('quota exceeded'); values.set(k, String(v)); },
  };
  const elements = new Map(), windowEvents = new Map();
  const classes = { add() {}, remove() {}, toggle() {} };
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      hidden: true, innerHTML: '', textContent: '', firstChild: { textContent: '' }, children: [],
      classList: classes, style: { setProperty() {} }, events: new Map(),
      addEventListener(name, fn) { this.events.set(name, fn); },
      getBoundingClientRect: () => ({ width: 1280, height: 720 }), setAttribute() {},
    });
    return elements.get(id);
  };
  const document = { hidden: false, getElementById: element, body: { classList: classes, dataset: {} }, addEventListener() {} };
  const gate = { open: true, on() {} };
  const log = normalize('G1', { synthetic: true, date: '2026-11-13', start: '09:00', from: '서울', to: destination,
    records: [{ t: 0, lat: 37.5, lon: 127, event: 'depart' }, { t: 600, lat: 37.8, lon: 128.9, event: arrived ? 'arrive' : 'charge_start', value: 50 }] });
  const ctx = vm.createContext({
    console, URLSearchParams, Map, Set, location: { search: query }, document, window: {},
    getComputedStyle: () => ({ columnGap: '10' }),
    addEventListener: (name, fn) => windowEvents.set(name, fn),
    setTimeout: (fn, ms) => { if (ms === 30) queueMicrotask(fn); return 1; }, clearTimeout() {},
    makeGame, flip, cover, winner, MODES, appFirst, appSecond,
    drawFace: () => ({ canvas: { toDataURL: () => 'data:image/jpeg;base64,AA==' } }), FACE_RATIO: 93 / 133,
    makeGate: () => gate, loadJourney: async () => log, arrivedAtEnd, cityOf, gotCity, readStore, WHY,
    stampPlay: (...a) => { calls.stamp++; return stampPlay(...a); },
    grantCity: (...a) => { calls.city++; return grantCity(...a); },
    backHref: () => '../home.html', PLACES: [{ id: 'gangneung', ko: '강릉' }],
  });
  vm.runInContext(source, ctx, { filename: 'mem/src/play.js' });
  await new Promise(setImmediate); // 여정 로드와 봇 판 준비를 끝낸다.
  return {
    values, faults, calls, gate, element, document,
    async finish() { await ctx.window.__mem.begin(); ctx.window.__mem.rush(); },
    retry() { element('retrySave').events.get('click')(); },
    stampCount: () => JSON.parse(values.get(PLAYS) ?? '{}').G1?.n ?? 0,
    visits: () => JSON.parse(values.get(CITY) ?? '{}').gangneung?.n ?? 0,
    reward: () => element('resReward').innerHTML,
  };
}
try {
  for (const fault of ['blocked', 'corrupt', 'write']) {
    await check(`도장 ${fault} 실패 안내와 재시도 · 성공한 카드 중복 저장 없음`, async () => {
      const e = await env({ fault }); await e.finish();
      assert.match(e.reward(), /놀이 도장을 저장하지 못했어요/);
      assert.ok(e.reward().includes(WHY[fault]));
      assert.equal(e.element('retrySave').hidden, false);
      assert.deepEqual(e.calls, { stamp: 1, city: 1 }); assert.equal(e.visits(), 1);
      if (fault === 'corrupt') assert.equal(e.values.get(PLAYS), '{broken');
      e.faults.clear(); if (fault === 'corrupt') e.values.delete(PLAYS);
      e.retry();
      assert.equal(e.stampCount(), 1); assert.equal(e.visits(), 1);
      assert.deepEqual(e.calls, { stamp: 2, city: 1 });
      assert.doesNotMatch(e.reward(), /놀이 도장을 저장하지 못했어요/);
      assert.equal(e.element('retrySave').hidden, true);
      e.retry(); assert.deepEqual(e.calls, { stamp: 2, city: 1 });
    });
  }
  await check('카드만 실패하면 성공한 놀이 도장을 두 번 찍지 않음', async () => {
    const e = await env({ fault: 'write', key: CITY }); await e.finish();
    assert.equal(e.stampCount(), 1); assert.equal(e.element('retrySave').hidden, false);
    e.retry(); assert.equal(e.stampCount(), 1); assert.deepEqual(e.calls, { stamp: 1, city: 2 });
    e.faults.clear(); e.retry();
    assert.equal(e.stampCount(), 1); assert.equal(e.visits(), 1); assert.deepEqual(e.calls, { stamp: 1, city: 3 });
    assert.equal(e.element('retrySave').hidden, true);
  });
  await check('두 구성 모두 실패했다가 복구해도 각각 한 번만 저장', async () => {
    const e = await env({ fault: 'write' }); e.faults.set(CITY, 'write'); await e.finish();
    assert.match(e.reward(), /놀이 도장을 저장하지 못했어요/); assert.match(e.reward(), /보관하지 못했어요/);
    e.faults.clear(); e.retry(); e.retry();
    assert.equal(e.stampCount(), 1); assert.equal(e.visits(), 1); assert.deepEqual(e.calls, { stamp: 2, city: 2 });
  });
  await check('주행 잠금과 숨김 중에는 저장 재시도를 실행하지 않음', async () => {
    const e = await env({ fault: 'write' }); await e.finish(); e.faults.clear();
    e.gate.open = false; e.retry(); assert.equal(e.calls.stamp, 1);
    e.gate.open = true; e.document.hidden = true; e.retry(); assert.equal(e.calls.stamp, 1);
    e.document.hidden = false; e.retry(); assert.equal(e.stampCount(), 1);
  });
  for (const extra of [{ destination: '서울' }, { arrived: false }]) {
    await check(`상위 카드 비대상도 도장 실패를 표시하고 복구 ${JSON.stringify(extra)}`, async () => {
      const e = await env({ fault: 'write', ...extra }); await e.finish();
      assert.match(e.reward(), /놀이 도장을 저장하지 못했어요/);
      assert.equal(e.calls.city, 0); assert.equal(e.element('retrySave').hidden, false);
      e.faults.clear(); e.retry(); assert.equal(e.stampCount(), 1); assert.equal(e.element('retrySave').hidden, true);
    });
  }
  for (const query of ['?log=G1&from=home&bot', '?from=home']) {
    await check(`봇 또는 여행 없는 판은 도장·상위 카드를 저장하지 않음 ${query}`, async () => {
      const e = await env({ query }); await e.finish();
      assert.deepEqual(e.calls, { stamp: 0, city: 0 }); assert.equal(e.values.size, 0);
      assert.equal(e.element('retrySave').hidden, true);
    });
  }
  await check('직접 진입의 기존 규칙은 유지: 도장 없이 도시 카드만 저장', async () => {
    const e = await env({ query: '?log=G1' }); await e.finish();
    assert.deepEqual(e.calls, { stamp: 0, city: 1 }); assert.equal(e.visits(), 1);
  });
  await check('새 판은 도장을 새로 찍고 같은 여행 도시 카드는 중복 발급하지 않음', async () => {
    const e = await env(); await e.finish(); await e.finish();
    assert.equal(e.stampCount(), 2); assert.equal(e.visits(), 1);
    assert.deepEqual(e.calls, { stamp: 2, city: 2 });
  });
} finally {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage); else delete globalThis.localStorage;
}
console.log(`카드 짝 찾기 저장 ${tests}건 통과`);
