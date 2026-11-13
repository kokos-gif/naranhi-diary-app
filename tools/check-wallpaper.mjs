// PNG 저장 경로와 실패 뒤 버튼 복구 검사. 실제 Android 파일 저장은 설치한 APK에서 별도 확인한다.
// 실행: node tools/check-wallpaper.mjs
import assert from 'node:assert/strict';
import { saveWallpaper } from '../src/wallpaper.js';

const PNG = 'iVBORw0KGgo=', blob = new Blob(['png'], { type: 'image/png' });
const keys = ['document', 'NaranhiDemo', 'PleosNative', 'FileReader', 'alert', 'setTimeout'];
const originals = new Map(keys.map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
const createURL = URL.createObjectURL, revokeURL = URL.revokeObjectURL, warn = console.warn;
let tests = 0;
const check = async (name, fn) => { await fn(); tests++; console.log(`통과 · ${name}`); };
function env({ native = false, reading = 'ok', bridgeResult, bridgeError, clickError, disabled = false } = {}) {
  let html = '이미지로 저장 <span>↓</span>';
  const button = { disabled, get innerHTML() { return html; }, set innerHTML(v) { html = v; },
    get textContent() { return html.replace(/<[^>]*>/g, ''); }, set textContent(v) { html = v; } };
  const state = { button, originalHTML: html, downloads: [], nativeCalls: [], alerts: [], removed: 0, revoked: [], timers: [], read: 0 };
  globalThis.document = {
    getElementById: id => id === 'wall' ? button : null,
    body: { append() {} },
    createElement: tag => {
      assert.equal(tag, 'a');
      return { click() { if (clickError) throw Error('download blocked'); state.downloads.push({ href: this.href, filename: this.download }); }, remove() { state.removed++; } };
    },
  };
  globalThis.alert = text => state.alerts.push(text);
  globalThis.setTimeout = fn => state.timers.push(fn);
  URL.createObjectURL = b => { assert.equal(b, blob); return 'blob:test-png'; };
  URL.revokeObjectURL = url => state.revoked.push(url);
  globalThis.FileReader = class {
    readAsDataURL(b) {
      state.read++; assert.equal(b, blob);
      assert.equal(button.disabled, true);
      if (reading === 'throw') throw Error('read failed');
      queueMicrotask(() => {
        if (reading === 'error') { this.error = Error('read failed'); this.onerror(); }
        else if (reading === 'abort') this.onabort();
        else { this.result = reading === 'invalid' ? 'data:text/plain;base64,QQ==' : `data:image/png;base64,${PNG}`; this.onload(); }
      });
    }
  };
  delete globalThis.NaranhiDemo;
  // 차량 신호용 브리지는 PNG 저장에 사용하지 않는다.
  globalThis.PleosNative = { savePng() { assert.fail('Wrong native bridge'); } };
  if (native) globalThis.NaranhiDemo = { savePng(...args) { if (bridgeError) throw Error('bridge failed'); state.nativeCalls.push(args); return bridgeResult; } };
  console.warn = () => {};
  state.canvas = { toBlob(fn, mime) { assert.equal(mime, 'image/png'); assert.equal(button.disabled, true); queueMicrotask(() => fn(blob)); } };
  state.restored = () => { assert.equal(button.disabled, disabled); assert.equal(button.innerHTML, state.originalHTML); };
  return state;
}
try {
  await check('일반 브라우저는 기존 Blob 다운로드를 사용하고 URL을 해제', async () => {
    const e = env(); assert.equal(await saveWallpaper(e.canvas, '서울-여행'), true);
    assert.deepEqual(e.downloads, [{ href: 'blob:test-png', filename: '서울-여행.png' }]);
    assert.equal(e.read, 0); assert.equal(e.removed, 1); e.timers.forEach(fn => fn()); assert.deepEqual(e.revoked, ['blob:test-png']); e.restored();
  });
  await check('Android 시연은 PNG 본문과 파일명을 전송하고 브라우저 다운로드를 만들지 않음', async () => {
    const e = env({ native: true }); assert.equal(await saveWallpaper(e.canvas, '날씨-시연'), true);
    assert.deepEqual(e.nativeCalls, [['날씨-시연.png', PNG]]); assert.deepEqual(e.downloads, []); assert.equal(e.read, 1); e.restored();
  });
  await check('PNG 변환 중에는 버튼이 잠기며 완료 뒤 마크업을 복원', async () => {
    const e = env(); let finish;
    const pending = saveWallpaper({ toBlob(fn) { finish = fn; } }, '그림', { button: e.button });
    assert.equal(e.button.disabled, true); assert.equal(e.button.textContent, '이미지 만드는 중…'); finish(blob);
    assert.equal(await pending, true); e.restored();
  });
  for (const mode of ['null', 'throw']) {
    await check(`canvas 변환 실패 ${mode}에서도 버튼 복구`, async () => {
      const e = env({ native: true });
      const canvas = { toBlob(fn) { if (mode === 'throw') throw Error('tainted canvas'); fn(null); } };
      assert.equal(await saveWallpaper(canvas, '그림'), false); assert.equal(e.alerts.length, 1); assert.deepEqual(e.nativeCalls, []); e.restored();
    });
  }
  for (const reading of ['error', 'abort', 'invalid', 'throw']) {
    await check(`PNG 읽기 실패 ${reading}에서 저장하지 않고 버튼 복구`, async () => {
      const e = env({ native: true, reading }); assert.equal(await saveWallpaper(e.canvas, '그림'), false);
      assert.equal(e.alerts.length, 1); assert.deepEqual(e.nativeCalls, []); e.restored();
    });
  }
  for (const config of [{ bridgeResult: false }, { bridgeError: true }]) {
    await check('Android 저장 요청 거절·예외에서도 버튼 복구', async () => {
      const e = env({ native: true, ...config }); assert.equal(await saveWallpaper(e.canvas, '그림'), false); assert.equal(e.alerts.length, 1); e.restored();
    });
  }
  await check('브라우저 다운로드 예외에도 링크·URL 정리 및 원래 비활성 상태 보존', async () => {
    const e = env({ clickError: true, disabled: true }); assert.equal(await saveWallpaper(e.canvas, '그림'), false);
    e.timers.forEach(fn => fn()); assert.equal(e.removed, 1); assert.deepEqual(e.revoked, ['blob:test-png']); e.restored();
  });
} finally {
  for (const [k, descriptor] of originals) { if (descriptor) Object.defineProperty(globalThis, k, descriptor); else delete globalThis[k]; }
  URL.createObjectURL = createURL; URL.revokeObjectURL = revokeURL; console.warn = warn;
}
console.log(`PNG 저장 ${tests}건 통과`);
