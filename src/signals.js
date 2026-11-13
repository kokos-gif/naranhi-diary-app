// 화면들이 공유하는 차량 이용 상태. P = 이용 허용, D = 주행 제한, ? = 확인 불가.
// P는 실제 기어를 추정한 값이 아니라 기존 PC 화면과 연결하기 위한 내부 표현이다.
// 네이티브에서는 주차와 주행 제한 해제를 확인한 호스트만 pleosGate('open')을 보낸다.
const GEAR_KEY = 'pleos-demo-gear', HOST_KEY = 'ufo-host';
let owner = null, shared = null;
export function hostMode() {
  let native = !!globalThis.window?.PleosNative || new URLSearchParams(globalThis.location?.search ?? '').get('host') === 'android';
  try {
    native ||= sessionStorage.getItem(HOST_KEY) === 'android';
    sessionStorage.setItem(HOST_KEY, native ? 'android' : 'demo');
  } catch { native = true; } // 호스트 기억을 읽거나 보존할 수 없으면 시연 모드로 내려가지 않는다.
  return native ? 'native' : 'demo';
}
const readGear = () => { try { return sessionStorage.getItem(GEAR_KEY) === 'D' ? 'D' : 'P'; } catch { return '?'; } };
export function makeSignals() {
  const win = globalThis.window ?? globalThis;
  if (owner === win && shared) return shared;
  const native = hostMode() === 'native', subs = new Set();
  const state = { gear: native ? '?' : readGear(), since: performance.now() };
  function update(gear) {
    if (gear === state.gear) return;
    state.gear = gear; state.since = performance.now();
    subs.forEach(fn => fn(gear));
  }
  const signals = {
    native,
    get gear() { return state.gear; },
    get parkedSec() { return state.gear === 'P' ? (performance.now() - state.since) / 1000 : 0; },
    set(gear) {
      if (native || (gear !== 'P' && gear !== 'D')) return;
      try { sessionStorage.setItem(GEAR_KEY, gear); } catch { /* 명시적으로 누른 PC 시연 상태만 메모리에 유지 */ }
      update(gear);
    },
    toggle() { if (!native) this.set(state.gear === 'P' ? 'D' : 'P'); },
    on(fn) { subs.add(fn); fn(state.gear); return () => subs.delete(fn); },
  };
  owner = win; shared = signals;
  if (native) {
    win.pleosGate = (st, why) => {
      const confirmed = st === 'open' && (why == null || why === '' || why === 'parked') && !globalThis.document?.hidden;
      update(confirmed ? 'P' : st === 'lock' && why === 'driving' ? 'D' : '?');
    };
    const refresh = () => {
      update('?');
      if (globalThis.document?.hidden) return;
      try { win.PleosNative?.ready?.(); } catch { update('?'); }
    };
    win.addEventListener?.('pagehide', () => update('?'));
    win.addEventListener?.('pageshow', refresh);
    globalThis.document?.addEventListener?.('visibilitychange', refresh);
    refresh();
  } else {
    win.addEventListener?.('pageshow', () => update(readGear()));
  }
  return signals;
}

// PC 시연용 정차 시간·충전 표시. 네이티브의 실제 충전 수치를 대신하지 않는다.
export function panelText(sig, log) {
  if (sig.gear === '?') return '차량 상태 확인 중 · 놀이 잠김';
  if (sig.gear === 'D') return '주행 중 · 놀이 잠김';
  if (sig.native) return '주차 확인 · 이용 가능';
  const st = log.stop;
  if (st.kind === 'charge' && st.from != null && st.to != null) {
    const k = Math.min(1, sig.parkedSec / 180), pct = Math.round(st.from + (st.to - st.from) * k);
    return `주차 중 · 충전 ${pct}% · 시연`;
  }
  const s = Math.floor(sig.parkedSec);
  return `주차 중 · 정차 ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
