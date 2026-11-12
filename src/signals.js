// 가상 차량 신호: 기어 P/D와 정차 상태. 실차에서는 이 자리에 차량 SDK 값이 들어온다(Kotlin 통로).
// 시연 상태는 같은 탭의 화면 이동 동안 유지한다. 실제 차량 신호를 수신하는 기능은 아니다.
const GEAR_KEY = 'pleos-demo-gear';
const readGear = () => { try { return sessionStorage.getItem(GEAR_KEY) === 'D' ? 'D' : 'P'; } catch { return 'P'; } };
export function makeSignals() {
  const subs = new Set();
  const state = { gear: readGear(), since: performance.now() };
  const signals = {
    get gear() { return state.gear; },
    get parkedSec() { return state.gear === 'P' ? (performance.now() - state.since) / 1000 : 0; },
    set(gear) {
      if (gear !== 'P' && gear !== 'D') return;
      if (gear === state.gear) return;
      state.gear = gear; state.since = performance.now();
      try { sessionStorage.setItem(GEAR_KEY, gear); } catch { /* 저장이 막혀도 현재 화면의 잠금은 유지 */ }
      subs.forEach(fn => fn(gear));
    },
    toggle() { this.set(state.gear === 'P' ? 'D' : 'P'); },
    on(fn) { subs.add(fn); fn(state.gear); return () => subs.delete(fn); },
  };
  // 브라우저 뒤로 가기로 복원된 화면도 그 사이 바뀐 시연 상태를 반영한다.
  if (typeof addEventListener === 'function') addEventListener('pageshow', () => signals.set(readGear()));
  return signals;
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
