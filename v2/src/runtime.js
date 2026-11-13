// 게임 규칙은 화면 갱신 주기와 별도로 60Hz로 진행한다.
export const SIMULATION_STEP = 1 / 60;

export function createFrameClock({ step = SIMULATION_STEP, maxFrame = 0.25 } = {}) {
  let last = null, accumulator = 0;
  return {
    reset(now) { last = now; accumulator = 0; },
    advance(now, active, tick) {
      const elapsed = last === null ? 0 : Math.max(0, (now - last) / 1000);
      const raw = Math.min(maxFrame, elapsed);
      last = now;
      if (!active) { accumulator = 0; return { raw, elapsed, dt: 0, steps: 0 }; }
      accumulator += raw;
      let dt = 0, steps = 0;
      // 긴 중단 후 과도한 따라잡기를 막는다. 250ms를 넘긴 시간은 누적하지 않는다.
      while (accumulator + 1e-9 >= step) {
        const advanced = tick(step);
        if (advanced == null) { accumulator = 0; break; }
        accumulator = Math.max(0, accumulator - step);
        dt += advanced;
        steps++;
      }
      return { raw, elapsed, dt, steps };
    },
  };
}

// 접근 여부는 카드 등급에 영향을 주므로 화면을 그리지 않아도 기록해야 한다.
export function markNearby(foe) {
  if (!foe.dead && Math.hypot(foe.x, foe.z) < 3.4) foe.near = true;
}

// 자동 진행·밸런스 조정은 명시적으로 연 로컬 웹 QA에서만 사용한다.
export function isDinoDevMode({ search = '', protocol, hostname, native, demoBridge, nativeBridge }) {
  const query = new URLSearchParams(search);
  return query.has('qa') && ['http:', 'https:'].includes(protocol)
    && ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname)
    && !native && !demoBridge && !nativeBridge && query.get('host') !== 'android';
}
