// 개발 도구를 직접 불러와 검사한다. 게임 화면·WebGL·에뮬레이터는 실행하지 않는다.
// 실행: node tools/check-dino-dev-tools.mjs
import assert from 'node:assert/strict';
import { installDinoDevTools } from '../v2/src/dev-tools.js';

let tests = 0;
const check = (name, fn) => { fn(); tests++; console.log(`통과 · ${name}`); };
function env({ scale = 1, onUpdate = () => {}, cancel = false } = {}) {
  const state = {
    t: 0, hp: 100, minHp: 100, heat: 0, heatMax: 0, damageBy: {}, clingT: 0,
    respawns: 0, caught: 0, grades: {}, skills: 0, blocks: 0, shots: 0, hits: 0, score: 0,
    on: true, finished: false,
  };
  const signals = { gear: 'P' }, flags = { paused: false, open: true };
  const calls = { updates: 0, frames: [], resets: 0 };
  const target = {}, mood = { name: 'day' };
  const pause = () => { flags.paused = true; };
  const resume = () => { flags.paused = false; };
  const api = installDinoDevTools({
    state, signals, inspect: { T_END: 120 }, pause, resume,
    useSkill() {}, pickCar() {}, getMood: () => mood,
    canAdvance: () => flags.open && signals.gear === 'P' && state.on && !flags.paused && !state.finished,
    canInspect: () => flags.open && signals.gear === 'P',
    update(raw) {
      calls.updates++;
      if (cancel) return null;
      const dt = raw * scale;
      state.t += dt;
      onUpdate({ state, signals, flags, calls });
      return dt;
    },
    render: (dt, raw) => calls.frames.push([dt, raw]),
    resetCamera: () => calls.resets++,
  }, target);
  return { api, state, signals, flags, calls, target, mood, pause, resume };
}

check('기존 진단 API와 상태·환경 참조를 유지', () => {
  const e = env();
  assert.equal(e.target.__v2, e.api); assert.equal(e.api.G, e.state); assert.equal(e.api.sig, e.signals);
  assert.equal(e.api.T_END, 120); assert.equal(e.api.mood, e.mood);
  assert.equal(e.api.pause, e.pause); assert.equal(e.api.resume, e.resume);
  assert.equal(e.api.stat().hp, 100);
});

for (const mode of ['paused', 'locked', 'driving', 'finished', 'stopped']) {
  check(`${mode} 상태에서는 자동 진행을 실행하지 않음`, () => {
    const e = env();
    if (mode === 'paused') e.flags.paused = true;
    if (mode === 'locked') e.flags.open = false;
    if (mode === 'driving') e.signals.gear = 'D';
    if (mode === 'finished') e.state.finished = true;
    if (mode === 'stopped') e.state.on = false;
    e.api.step(); e.api.run(); e.api.until(() => false); e.api.sim();
    assert.equal(e.calls.updates, 0); assert.equal(e.state.t, 0); assert.deepEqual(e.calls.frames, []);
  });
}

check('진행 중 완료되면 남은 프레임을 실행하지 않음', () => {
  for (const method of ['step', 'run', 'until', 'sim']) {
    const e = env({ onUpdate: ({ state, calls }) => { if (calls.updates === 2) state.finished = true; } });
    if (method === 'until') e.api.until(() => false);
    else e.api[method]();
    assert.equal(e.calls.updates, 2, method);
  }
});

check('run은 실제 규칙 시간과 원래 프레임 시간을 구분해 렌더링', () => {
  const e = env({ scale: 0.3 });
  e.api.run(2, 0.1);
  assert.deepEqual(e.calls.frames, [[0.03, 0.1], [0.03, 0.1]]);
  assert.equal(e.state.t, 0.06);
});

check('규칙 진행이 null을 반환하면 run은 렌더링과 후속 진행을 중단', () => {
  const e = env({ cancel: true });
  e.api.run(60);
  assert.equal(e.calls.updates, 1); assert.equal(e.state.t, 0); assert.deepEqual(e.calls.frames, []);
});

check('진행 중 잠기면 그 프레임을 그리지 않고 다음 진행도 중단', () => {
  const e = env({ onUpdate: ({ flags }) => { flags.open = false; } });
  e.api.run(60);
  assert.equal(e.calls.updates, 1); assert.deepEqual(e.calls.frames, []);
});

check('주차 상태의 정지 화면 캡처는 규칙 시간을 진행하지 않음', () => {
  const e = env(); e.flags.paused = true;
  assert.equal(e.api.snap(), 0);
  assert.equal(e.calls.updates, 0); assert.equal(e.calls.resets, 1);
  assert.deepEqual(e.calls.frames, [[0, 1 / 60], [0, 1 / 60]]);
});

check('잠금·주행 중에는 정지 화면 캡처도 실행하지 않음', () => {
  for (const mode of ['locked', 'driving']) {
    const e = env();
    if (mode === 'locked') e.flags.open = false; else e.signals.gear = 'D';
    e.api.snap();
    assert.equal(e.calls.resets, 0); assert.deepEqual(e.calls.frames, []);
  }
});

check('until은 요청 조건을 만족한 순간 진행을 멈춤', () => {
  const e = env();
  e.api.until(() => e.calls.updates >= 3);
  assert.equal(e.calls.updates, 3);
});

console.log(`공룡 개발 도구 ${tests}건 통과`);
