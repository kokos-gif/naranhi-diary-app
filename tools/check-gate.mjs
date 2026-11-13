// 저장소 오류·불확실 상태·화면 복귀에서 놀이가 저절로 열리지 않는지 검사한다.
import assert from 'node:assert/strict';
import { makeSignals, hostMode } from '../src/signals.js';
let tests = 0;
const check = (name, fn) => { fn(); tests++; console.log(`통과 · ${name}`); };
function env({ query = '', readFail = false, writeFail = false, bridge = null, store = new Map() } = {}) {
  globalThis.window = new EventTarget();
  globalThis.location = { search: query };
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  globalThis.sessionStorage = {
    getItem(key) { if (readFail) throw Error('blocked'); return store.get(key) ?? null; },
    setItem(key, value) { if (writeFail) throw Error('blocked'); store.set(key, String(value)); },
  };
  if (bridge) window.PleosNative = bridge;
  return { sig: makeSignals(), store };
}
for (const mode of [{ readFail: true }, { writeFail: true }, { readFail: true, writeFail: true }]) {
  check(`네이티브 지정 + 저장소 오류 ${JSON.stringify(mode)}는 잠김`, () => {
    const { sig } = env({ query: '?host=android', ...mode });
    assert.equal(hostMode(), 'native'); assert.equal(sig.native, true); assert.equal(sig.gear, '?');
    sig.set('P'); sig.toggle(); assert.equal(sig.gear, '?');
  });
}
check('호스트 기록을 읽지 못하면 일반 URL에서도 열지 않음', () => assert.equal(env({ readFail: true }).sig.gear, '?'));
check('네이티브 브리지만 있어도 최초 상태는 잠김', () => assert.equal(env({ bridge: { ready() {} } }).sig.gear, '?'));
check('네이티브 문맥은 화면 이동 뒤에도 유지', () => {
  const { store } = env({ query: '?host=android' });
  const { sig } = env({ store }); assert.equal(sig.native, true); assert.equal(sig.gear, '?');
});
check('같은 문서의 화면과 관문이 상태를 공유', () => { const { sig } = env(); assert.equal(makeSignals(), sig); });
check('허용·주행·미확인 전환을 구분하고 시연 조작은 차단', () => {
  const { sig } = env({ query: '?host=android' }); const seen = []; sig.on(g => seen.push(g));
  window.pleosGate('open'); assert.equal(sig.gear, 'P');
  window.pleosGate('lock', 'driving'); assert.equal(sig.gear, 'D');
  sig.set('P'); sig.toggle(); assert.equal(sig.gear, 'D');
  window.pleosGate('lock', 'unknown'); assert.equal(sig.gear, '?');
  window.pleosGate('invalid'); assert.equal(sig.gear, '?');
  window.pleosGate('open', 'driving'); assert.equal(sig.gear, '?');
  assert.deepEqual(seen, ['?', 'P', 'D', '?']);
});
check('숨김 상태의 허용 응답은 무시하고 복귀 때 새 확인 요청', () => {
  let requests = 0; const { sig } = env({ bridge: { ready() { requests++; } } });
  window.pleosGate('open'); assert.equal(sig.gear, 'P');
  document.hidden = true; document.dispatchEvent(new Event('visibilitychange'));
  window.pleosGate('open'); assert.equal(sig.gear, '?');
  document.hidden = false; document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(requests, 2); assert.equal(sig.gear, '?');
  window.pleosGate('open'); assert.equal(sig.gear, 'P');
});
check('페이지 복원은 이전 허용을 재사용하지 않음', () => {
  const { sig } = env({ query: '?host=android' }); window.pleosGate('open');
  window.dispatchEvent(new Event('pagehide')); assert.equal(sig.gear, '?');
  window.dispatchEvent(new Event('pageshow')); assert.equal(sig.gear, '?');
});
check('호스트 준비 실패는 잠김 유지', () => {
  const { sig } = env({ bridge: { ready() { window.pleosGate('open'); throw Error('failed'); } } }); assert.equal(sig.gear, '?');
});
check('PC 시연의 명시적 P/D 전환과 화면 복귀는 유지', () => {
  const { sig } = env(); assert.equal(sig.native, false); assert.equal(sig.gear, 'P');
  sig.toggle(); assert.equal(sig.gear, 'D'); window.dispatchEvent(new Event('pageshow')); assert.equal(sig.gear, 'D');
  sig.set('P'); assert.equal(sig.gear, 'P');
});
console.log(`주행 잠금 ${tests}건 통과`);
