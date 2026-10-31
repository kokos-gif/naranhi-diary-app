// 가상 차량 신호: 기어 P/D와 정차 상태. 실차에서는 이 자리에 차량 SDK 값이 들어온다(Kotlin 통로).
// 안전 규칙: 놀이는 P에서만 열린다. D가 되면 2초 안에 저장하고 닫는다.
export function makeSignals() {
  const subs = new Set();
  const state = { gear: 'P', since: performance.now() };
  return {
    get gear() { return state.gear; },
    get parkedSec() { return state.gear === 'P' ? (performance.now() - state.since) / 1000 : 0; },
    set(gear) {
      if (gear === state.gear) return;
      state.gear = gear; state.since = performance.now();
      subs.forEach(fn => fn(gear));
    },
    toggle() { this.set(state.gear === 'P' ? 'D' : 'P'); },
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}

// 신호 패널 문구: 전기차면 충전 진행률, 아니면 정차 시간
export function panelText(sig, log) {
  if (sig.gear === 'D') return '주행 중 · 놀이 잠김';
  const st = log.stop;
  if (st.kind === 'charge' && st.from != null) {
    const k = Math.min(1, sig.parkedSec / 180), pct = Math.round(st.from + (st.to - st.from) * k);
    return `주차 중 · 충전 ${pct}%`;
  }
  const s = Math.floor(sig.parkedSec);
  return `주차 중 · 정차 ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
