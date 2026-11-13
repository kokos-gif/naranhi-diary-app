// 홈의 대기 기울기·프레임 중단 검사. 실제 화면·터치 선택은 APK/브라우저에서 별도 확인한다.
// 실행: node tools/check-home-motion.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const map = await readFile(new URL('../home/map.html', import.meta.url), 'utf8');
const home = await readFile(new URL('../home/home.js', import.meta.url), 'utf8');
const part = (source, from, to) => {
  const a = source.indexOf(from), b = source.indexOf(to, a);
  assert.ok(a >= 0 && b > a, `검사 대상 누락: ${from}`); return source.slice(a, b);
};
const yawSource = part(map, 'function idleYawAt(', 'function noteInput(');
const yaw = vm.runInNewContext(`(${yawSource.trim()})`);
let tests = 0;
const check = (name, fn) => { fn(); tests++; console.log(`통과 · ${name}`); };
check('대기 기울기는 좌우 3도 이내이고 12초 주기로 반복', () => {
  for (let t = 0; t < 50000; t += 17) assert.ok(Math.abs(yaw(t, 0, false, false, false)) <= 3);
  assert.equal(yaw(5100, 0, false, false, false), 3);
  assert.equal(yaw(11100, 0, false, false, false), -3);
  assert.equal(yaw(17100, 0, false, false, false), 3);
});
check('마지막 입력 뒤 1.6초는 대기하고 시작 시 각도가 뛰지 않음', () => {
  assert.equal(yaw(2599, 1000, false, false, false), 0);
  assert.equal(yaw(2600, 1000, false, false, false), 0);
  for (let t = 2600; t < 18000; t += 16) assert.ok(Math.abs(yaw(t + 16, 1000, false, false, false) - yaw(t, 1000, false, false, false)) < 0.03);
});
check('터치 유지·동작 줄이기·일시정지는 자동 기울기를 0으로 처리', () => {
  for (const flags of [[true, false, false], [false, true, false], [false, false, true]]) assert.equal(yaw(4600, 0, ...flags), 0);
});
const frameSource = part(map, 'function frame(now =', 'function kick()');
function mapEnv() {
  const counts = { static: 0, compose: 0, blit: 0, kick: 0 };
  const c = vm.createContext({
    raf: 1, document: { hidden: false }, motion: { suspended: false, held: false, lastInput: 0, idleYaw: 0 }, reducedMotion: { matches: false },
    goal: { k: 1, cx: 0, cy: 0 }, view: { k: 1, cx: 0, cy: 0 }, wasMoving: false,
    dirty: true, cv: { width: 1280, height: 720 }, st: { tx: 0, ty: 0, rx: 4, ry: 0 }, MAX_TILT: 20,
    tiltEl: { style: {} }, sheen: { style: {} }, renderStatic: () => counts.static++, compose: () => counts.compose++, blit: () => counts.blit++, kick: () => counts.kick++,
  });
  vm.runInContext(yawSource + frameSource + ';this.tick = frame;', c);
  return { c, counts };
}
check('대기 프레임은 CSS만 바꾸며 지도 경계를 다시 그리지 않음', () => {
  const { c, counts } = mapEnv(); c.tick(2000); const before = c.tiltEl.style.transform;
  for (let t = 2016; t < 5000; t += 16) c.tick(t);
  assert.notEqual(c.tiltEl.style.transform, before);
  assert.equal(counts.static, 1); assert.equal(counts.compose, 1); assert.equal(counts.blit, 0);
  assert.ok(counts.kick > 1);
});
check('조작 중에는 자동 움직임 없이 기존 포인터 목표를 따름', () => {
  const { c } = mapEnv(); c.motion.held = true; c.st.tx = 0.5; c.tick(4600);
  assert.equal(c.motion.idleYaw, 0); assert.ok(Math.abs(c.st.ry - 6.1 * 0.2) < 1e-10);
});
check('숨김·네이티브 일시정지에서는 CSS와 캔버스 모두 갱신하지 않음', () => {
  for (const key of ['hidden', 'suspended']) {
    const { c, counts } = mapEnv(); if (key === 'hidden') c.document.hidden = true; else c.motion.suspended = true;
    c.tick(4600); assert.deepEqual(counts, { static: 0, compose: 0, blit: 0, kick: 0 }); assert.equal(c.tiltEl.style.transform, undefined);
  }
});
check('동작 줄이기에서는 정적인 기울기가 안정되면 지도 RAF를 다시 요청하지 않음', () => {
  const { c, counts } = mapEnv(); c.reducedMotion.matches = true; c.tick(4600);
  assert.equal(c.motion.idleYaw, 0); assert.equal(counts.kick, 0);
});
const refreshSource = part(home, 'function refreshMotion()', "addEventListener('naranhi:pause'");
check('홈 일시정지는 iframe·기존 RAF를 함께 멈추고 복귀 시 입력을 초기화', () => {
  const calls = { suspend: [], cancel: [], reset: 0, kick: 0 };
  const c = vm.createContext({ homePaused: true, document: { hidden: false }, homeRaf: 41,
    M: () => ({ suspend: b => calls.suspend.push(b) }), cancelAnimationFrame: id => calls.cancel.push(id), resetHomeView: () => calls.reset++, kickHome: () => calls.kick++,
    heldPointers: new Set([7]), st: { px: 1, py: -1 }, last: 0, performance: { now: () => 12000 },
  });
  vm.runInContext(refreshSource + ';this.refresh = refreshMotion;', c); c.refresh();
  assert.deepEqual(calls.suspend, [true]); assert.deepEqual(calls.cancel, [41]); assert.equal(c.homeRaf, 0); assert.equal(calls.kick, 0); assert.equal(calls.reset, 1);
  c.homePaused = false; c.refresh();
  assert.deepEqual(calls.suspend, [true, false]); assert.equal(c.heldPointers.size, 0); assert.equal(c.st.px, 0); assert.equal(c.st.py, 0); assert.equal(c.last, 12000); assert.equal(calls.kick, 1);
});
console.log(`홈 움직임 ${tests}건 통과`);
