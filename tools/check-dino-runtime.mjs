// 공룡 시계·잠금·개발 모드 회귀 검사. WebGL 성능이나 실제 기기 FPS를 측정하지 않는다.
// 실행: node tools/check-dino-runtime.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { SIMULATION_STEP, createFrameClock, markNearby, isDinoDevMode } from '../v2/src/runtime.js';

let tests = 0;
const check = (name, fn) => { fn(); tests++; console.log(`통과 · ${name}`); };
const close = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

for (const fps of [144, 60, 30, 15, 10]) {
  check(`${fps}Hz 화면에서도 10초 동안 동일한 600회 규칙 갱신`, () => {
    const clock = createFrameClock(); clock.reset(0);
    let ticks = 0, simulated = 0, rendered = 0;
    for (let i = 1; i <= fps * 10; i++) {
      const frame = clock.advance(i * 1000 / fps, true, step => {
        close(step, SIMULATION_STEP); ticks++; simulated += step; return step;
      });
      rendered += frame.dt;
    }
    assert.equal(ticks, 600); close(simulated, 10); close(rendered, 10);
  });
}

check('한 화면 사이의 타격 감속 시간은 렌더링에도 합계로 전달', () => {
  const clock = createFrameClock(); clock.reset(0);
  let calls = 0;
  const frame = clock.advance(100, true, step => { calls++; return step * 0.3; });
  assert.equal(calls, 6); assert.equal(frame.steps, 6); close(frame.raw, 0.1); close(frame.dt, 0.03);
});

check('일시정지·잠금 중에는 남은 시간과 배경 경과 시간을 누적하지 않음', () => {
  const clock = createFrameClock(); clock.reset(0);
  let calls = 0;
  const tick = step => { calls++; return step; };
  clock.advance(10, true, tick); // 아직 한 tick에 못 미친 시간도 중단 시 버린다.
  const paused = clock.advance(10000, false, tick);
  assert.equal(calls, 0); assert.equal(paused.dt, 0); assert.equal(paused.steps, 0);
  clock.advance(10010, true, tick); assert.equal(calls, 0);
  clock.advance(10020, true, tick); assert.equal(calls, 1);
  clock.reset(20000);
  clock.advance(20010, true, tick); assert.equal(calls, 1);
});

check('완주·잠금으로 tick이 중단되면 같은 프레임의 나머지 진행을 버림', () => {
  const clock = createFrameClock(); clock.reset(0);
  let calls = 0;
  const stopped = clock.advance(100, true, step => ++calls === 1 ? step : null);
  assert.equal(calls, 2); assert.equal(stopped.steps, 1); close(stopped.dt, SIMULATION_STEP);
  let resumed = 0;
  clock.advance(110, true, step => { resumed++; return step; });
  assert.equal(resumed, 0);
  clock.advance(120, true, step => { resumed++; return step; });
  assert.equal(resumed, 1);
});

check('장시간 멈춤은 최대 250ms만 따라잡고 다음 프레임에 부채를 남기지 않음', () => {
  const clock = createFrameClock(); clock.reset(0);
  let calls = 0;
  const frame = clock.advance(10000, true, step => { calls++; return step; });
  assert.equal(calls, 15); assert.equal(frame.steps, 15); close(frame.raw, 0.25); close(frame.dt, 0.25);
  clock.advance(10000 + 1000 / 60, true, step => { calls++; return step; });
  assert.equal(calls, 16);
});

check('역방향 시각 입력에서 음수 시간으로 규칙을 진행하지 않음', () => {
  const clock = createFrameClock(); clock.reset(100);
  const frame = clock.advance(90, true, () => assert.fail('음수 경과 시간의 tick'));
  assert.equal(frame.raw, 0); assert.equal(frame.dt, 0); assert.equal(frame.steps, 0);
});

check('접근 보상 조건은 한번 충족하면 멀어져도 유지하고 사라진 상대는 제외', () => {
  const foe = { x: 0, z: 3.39, near: false };
  markNearby(foe); assert.equal(foe.near, true);
  foe.z = 30; markNearby(foe); assert.equal(foe.near, true);
  const edge = { x: 0, z: 3.4, near: false }; markNearby(edge); assert.equal(edge.near, false);
  const dead = { x: 0, z: 0, dead: true, near: false }; markNearby(dead); assert.equal(dead.near, false);
});

const local = { search: '?qa', protocol: 'http:', hostname: 'localhost', native: false, demoBridge: false, nativeBridge: false };
check('개발 도구는 명시적인 로컬 웹 QA에서만 허용', () => {
  for (const hostname of ['localhost', '127.0.0.1', '[::1]', '::1']) {
    for (const protocol of ['http:', 'https:']) assert.equal(isDinoDevMode({ ...local, hostname, protocol }), true);
  }
  for (const search of ['', '?bot=pro', '?auto', '?quality=low', '?host=android&qa', '?qa&host=android']) {
    assert.equal(isDinoDevMode({ ...local, search }), false, search);
  }
  for (const hostname of ['appassets.androidplatform.net', 'example.com', 'localhost.example.com', '127.0.0.1.example.com']) {
    assert.equal(isDinoDevMode({ ...local, hostname }), false, hostname);
  }
  for (const protocol of ['file:', 'data:']) assert.equal(isDinoDevMode({ ...local, protocol }), false);
  for (const key of ['native', 'demoBridge', 'nativeBridge']) assert.equal(isDinoDevMode({ ...local, [key]: true }), false, key);
});

const play = await readFile(new URL('../v2/src/play.js', import.meta.url), 'utf8');
function functionSource(name) {
  const start = play.indexOf(`function ${name}(`), end = play.indexOf('\n}', start);
  assert.ok(start >= 0 && end > start, `검사 대상 함수 누락: ${name}`);
  return play.slice(start, end + 2);
}
const stepSource = functionSource('stepSimulation');
check('실제 게임 tick은 타격 감속 중에도 조작에 고정 간격 원본 시간을 전달', () => {
  const calls = [];
  const c = vm.createContext({ G: { on: true, finished: false, stop: 0.1 }, gate: { open: true }, paused: false, sig: { gear: 'P' }, document: { hidden: false },
    update: (dt, raw) => calls.push({ dt, raw }) });
  vm.runInContext(stepSource + ';this.tick = stepSimulation;', c);
  close(c.tick(SIMULATION_STEP), SIMULATION_STEP * 0.3);
  close(calls[0].dt, SIMULATION_STEP * 0.3); close(calls[0].raw, SIMULATION_STEP); close(c.G.stop, 0.1 - SIMULATION_STEP);
  c.G.stop = 0; close(c.tick(SIMULATION_STEP), SIMULATION_STEP);
});

check('실제 게임 tick은 정지·잠금·상태 미확인·완료에서 아무 규칙도 실행하지 않음', () => {
  for (const state of ['off', 'gate', 'paused', 'driving', 'unknown', 'finished', 'hidden']) {
    const c = vm.createContext({ G: { on: true, finished: false, stop: 0.1 }, gate: { open: true }, paused: false, sig: { gear: 'P' }, document: { hidden: false },
      update: () => assert.fail(`중단된 상태에서 update: ${state}`) });
    if (state === 'off') c.G.on = false;
    if (state === 'gate') c.gate.open = false;
    if (state === 'paused') c.paused = true;
    if (state === 'driving') c.sig.gear = 'D';
    if (state === 'unknown') c.sig.gear = '?';
    if (state === 'finished') c.G.finished = true;
    if (state === 'hidden') c.document.hidden = true;
    vm.runInContext(stepSource + ';this.tick = stepSimulation;', c);
    assert.equal(c.tick(SIMULATION_STEP), null); close(c.G.stop, 0.1);
  }
});

check('실제 update는 그리기 없이도 상대 이동 전후의 접근 보상 조건을 기록', () => {
  const before = { x: 0, z: 0, near: false }, after = { x: 8, z: 0, near: false };
  const G = { on: true, finished: false, count: 0, t: 0, sm: 0, heat: 0, hurtT: 0, hp: 100,
    inv: 0, star: 0, shieldT: 0, comboT: 1, combo: 0, planI: 0, kid: { cd: 1 },
    autoT: 1, foes: [before, after], balloons: [], muds: [], cards: [], minHp: 100, heatMax: 0 };
  const c = vm.createContext({ G, paused: false, sig: { gear: 'P' }, T_END: 200, T_DRIVE: 100, V: 1,
    T: { rise: 0 }, plan: [], rests: [], AUTO: false, tele: [], markNearby,
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)), kidStep() {},
    foeStep(f) { if (f === before) { assert.equal(f.near, true); f.x = 8; } else f.x = 0; },
  });
  vm.runInContext(functionSource('update') + ';this.tick = update;', c);
  c.tick(SIMULATION_STEP, SIMULATION_STEP);
  assert.equal(before.near, true); assert.equal(after.near, true);
});

const diary = await readFile(new URL('../v2/src/diary.js', import.meta.url), 'utf8');
const finishStart = diary.indexOf('export function diaryFinish(');
const finishEnd = diary.indexOf('\n}', finishStart);
assert.ok(finishStart >= 0 && finishEnd > finishStart, 'diaryFinish 검사 대상 누락');
const finishSource = diary.slice(finishStart, finishEnd + 2).replace(/^export /, '');
for (const { name, search, options, expected } of [
  { name: '일반 판의 bot URL은 완주 저장을 차단하지 않음', search: '?from=diary&log=G1&bot=pro', options: {}, expected: 1 },
  { name: '호출자가 확인한 QA 봇 판은 완주 기록을 저장하지 않음', search: '?from=diary&log=G1&qa&bot=pro', options: { testRun: true }, expected: 0 },
  { name: 'QA 봇 판의 명시적 savebot=1은 완주 기록을 한 번 저장', search: '?from=diary&log=G1&qa&bot=pro&savebot=1', options: { testRun: true }, expected: 1 },
]) {
  check(name, () => {
    let saves = 0;
    const resultBox = { innerHTML: '' };
    const c = vm.createContext({
      fromDiary: true, finished: false, VALID_JOURNEY: true, KEY: 'G1', PLAYS: 'plays',
      qs: new URLSearchParams(search), css() {}, cityOf: () => null,
      newRun: () => ({ parts: {} }),
      saveParts(run) { saves++; run.parts.plays = { ok: true, n: 1 }; },
      readStore: () => ({ ok: true, v: {} }), playOf: () => ({ n: 0 }),
      memoryCard: () => ({}), memCardHtml: () => '', failedParts: () => [],
      document: { getElementById: id => id === 'diaryEnd' ? resultBox : null },
      console: { warn: (...args) => assert.fail(`결과 저장 검사 오류: ${args.join(' ')}`) },
    });
    vm.runInContext(finishSource + ';this.finish = diaryFinish;', c);
    c.finish({ id: 'G1' }, { grades: {}, trail: [] }, options);
    assert.equal(saves, expected);
    assert.equal(resultBox.innerHTML.includes('시험 판이라'), expected === 0);
    c.finish({ id: 'G1' }, { grades: {}, trail: [] }, options);
    assert.equal(saves, expected, '같은 완주 결과를 두 번 저장하지 않음');
  });
}

console.log(`공룡 런타임 ${tests}건 통과`);
