// 화면 전체 잠금 (UFO 놀이, 2026-11-11 r2): 지금 차에서 화면을 써도 되는지 하나로 정한다.
// 상태: 'unknown'(확인 중 → 잠김) · 'restricted'(주행 등 → 잠김) · 'allowed'(열림). 앱 안에서 쓰는 이름이며 SDK 값이 아니다.
//   Native 모드: window.PleosNative 가 있거나, 이 탭이 한 번이라도 ?host=android 로 열렸으면(sessionStorage 에 남긴다) Native 다.
//     처음엔 unknown(잠김)이고 window.pleosGate('open' | 'lock', 'driving' | 'unknown') 로만 바뀐다. 시연 기어로는 풀 수 없다.
//     문서가 준비되면 window.PleosNative.ready() 를 불러 지금 상태를 다시 받는다(기존 전달 계약).
//   PC 시연: src/signals.js 의 시연 기어(P = 열림 · D = 잠김). 실제 차량 신호가 아니다.
// 잠금은 시작 · 놀이 · 결과 · 카드 링크를 모두 덮는 막(#gateLock)이다. 잠그는 순간 입력 · 소리 · 그리기 · 규칙을 멈추고(play 쪽 구독),
// 다시 열려도 놀이를 저절로 이어 하지 않는다(멈춤 화면에서 아이가 직접 누른다).
import { makeSignals } from '../../src/signals.js';

const HOST_KEY = 'ufo-host';
export function hostMode() {
  let native = typeof window !== 'undefined' && !!window.PleosNative;
  try {
    if (new URLSearchParams(location.search).get('host') === 'android') sessionStorage.setItem(HOST_KEY, 'android');
    if (sessionStorage.getItem(HOST_KEY) === 'android') native = true;
  } catch { /* 저장소가 막혀도 PleosNative 가 있으면 Native 로 본다 */ }
  return native ? 'native' : 'demo';
}

export function makeGate() {
  const native = hostMode() === 'native', subs = new Set();
  let state = native ? 'unknown' : 'allowed', reason = native ? 'unknown' : '';
  const el = document.getElementById('gateLock'), msg = document.getElementById('gateMsg'), title = document.getElementById('gateTitle'), demo = document.getElementById('gateDemo');
  function paint() {
    if (!el) return;
    el.hidden = state === 'allowed';
    // 11/12 감사: 확인 전(unknown)을 "주행 중"이라 단정하지 않는다. 잠금은 그대로(확인 전도 잠김) — 글자만 상태대로. 딱지는 card-hud.css 가 data-state 로 고른다
    el.dataset.state = state;
    if (title) title.textContent = state === 'restricted' ? '주행 중에는 잠깐 쉬어요' : '잠깐 기다려요';
    msg.textContent = state === 'restricted' ? '차를 세우면 이어서 할 수 있어요.' : '차 상태를 확인하고 있어요. 확인되면 열려요.';
    if (demo) demo.hidden = native;   // 시연 기어 단추는 PC 시연에서만
  }
  function set(s, r = '') {
    if (s === state && r === reason) return;
    state = s; reason = r; paint();
    subs.forEach(fn => fn(state, reason));
  }
  let sig = null;
  if (native) {
    window.pleosGate = (st, why) => set(st === 'open' ? 'allowed' : why === 'driving' ? 'restricted' : 'unknown', String(why ?? ''));
    try { window.PleosNative?.ready?.(); } catch { /* 준비 알림이 실패해도 잠금은 유지된다 */ }
  } else {
    sig = makeSignals();
    sig.on(g => set(g === 'P' ? 'allowed' : 'restricted', g === 'P' ? '' : 'driving'));
  }
  demo?.addEventListener('click', () => sig?.toggle());
  paint();
  return {
    native,
    get state() { return state; },
    get open() { return state === 'allowed'; },
    get demoGear() { return sig ? sig.gear : null; },
    demoToggle() { sig?.toggle(); },
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}
