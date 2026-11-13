// 공룡·UFO·카드 짝 찾기의 공통 잠금. 상태는 signals.js 한 곳에서 관리한다.
import { makeSignals } from './signals.js';
export { hostMode } from './signals.js';
export function makeGate() {
  const sig = makeSignals(), subs = new Set();
  let state = 'unknown', reason = 'unknown';
  let el = document.getElementById('gateLock');
  if (!el) {
    el = document.createElement('div'); el.id = 'gateLock';
    el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#10131bf5;color:#f5f1e8;place-content:center;text-align:center;padding:2rem;font:20px/1.6 sans-serif';
    el.innerHTML = '<div><h1 id="gateTitle">잠깐 기다려요</h1><p id="gateMsg">차 상태를 확인하고 있어요.</p><button id="gateDemo" type="button">PC 시연: 주차(P)로 바꾸기</button></div>';
    document.body.append(el);
  }
  el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'gateTitle'); el.tabIndex = -1;
  const msg = document.getElementById('gateMsg'), title = document.getElementById('gateTitle'), demo = document.getElementById('gateDemo');
  const inertBefore = new Map();
  function paint() {
    const open = state === 'allowed';
    el.hidden = open; el.style.display = open ? 'none' : 'grid'; el.dataset.state = state;
    if (title) title.textContent = state === 'restricted' ? '주행 중에는 잠깐 쉬어요' : '잠깐 기다려요';
    if (msg) msg.textContent = state === 'restricted' ? '차를 세우면 이어서 할 수 있어요.' : '차량 상태를 확인하지 못했어요. 이용 허용을 확인하면 열려요.';
    if (demo) demo.hidden = sig.native;
    for (const child of document.body.children) {
      if (child === el) continue;
      if (!open) { if (!inertBefore.has(child)) inertBefore.set(child, child.inert); child.inert = true; }
    }
    if (open) { for (const [child, was] of inertBefore) child.inert = was; inertBefore.clear(); }
    else el.focus({ preventScroll: true });
  }
  sig.on(gear => {
    const next = gear === 'P' ? 'allowed' : gear === 'D' ? 'restricted' : 'unknown';
    const changed = state !== next;
    state = next; reason = gear === 'D' ? 'driving' : gear === 'P' ? '' : 'unknown';
    paint(); if (changed) subs.forEach(fn => fn(state, reason));
  });
  demo?.addEventListener('click', () => sig.set('P'));
  return {
    native: sig.native,
    get state() { return state; }, get open() { return state === 'allowed'; },
    get demoGear() { return sig.native ? null : sig.gear; },
    demoToggle() { sig.toggle(); },
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}
