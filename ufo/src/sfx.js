// UFO 놀이 효과음 (2026-11-11, v2/src/sound.js 를 복사해 "멈춤"을 더했다 — v2 파일은 그대로): 전부 그 자리에서 만들어 내는 소리(파일 없음, 오프라인). 긴장·타격을 소리로 먼저 알린다.
let ctx = null, master = null, held = false;   // held = 화면 잠금 중(소리를 내지 않고 오디오를 멈춘다)
const ac = () => {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination); }
  if (ctx.state === 'suspended' && !held) ctx.resume();
  return ctx;
};
function tone(f0, f1, dur, type = 'sine', vol = 0.1, delay = 0) {
  if (held) return;
  const c = ac(), t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.03);
}
let nbuf = null;
function noise(dur, freq, q = 1, vol = 0.1, delay = 0, f1 = null) {
  if (held) return;
  const c = ac(), t = c.currentTime + delay;
  if (!nbuf) { nbuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = nbuf.getChannelData(0); let s = 12345; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; } }
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = nbuf; src.loop = true; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + dur + 0.03);
}
export const snd = {
  halt: () => { held = true; if (ctx && ctx.state === 'running') ctx.suspend(); },   // 화면 잠금: 예약된 소리까지 멈춘다
  allow: () => { held = false; },                                                        // 잠금 해제(다음 손길에 다시 켠다)
  unlock: () => ac(),
  pip: () => tone(900, 700, 0.045, 'triangle', 0.022),                                                     // 작은 방울(저절로 나갈 때 · 작게)
  throw: () => { tone(560, 330, 0.08, 'triangle', 0.08); noise(0.05, 2600, 1, 0.035); },                       // 퓻
  big: () => { tone(260, 120, 0.2, 'triangle', 0.16); noise(0.14, 1500, 0.8, 0.07); },                          // 큰 물풍선
  charged: () => { tone(700, 1100, 0.09, 'sine', 0.07); tone(1100, 1500, 0.1, 'sine', 0.06, 0.08); },           // 다 모였다
  splat: (c = 0) => { noise(0.18, 1200, 0.7, 0.2, 0, 500); tone(190, 80, 0.12, 'sine', 0.12); if (c > 1) tone(520 + Math.min(c, 18) * 46, 520 + Math.min(c, 18) * 46, 0.07, 'triangle', 0.06, 0.02); },   // 연속으로 맞히면 음이 올라간다                     // 철퍽(맞음)
  boom: () => { noise(0.4, 700, 0.6, 0.3, 0, 180); tone(120, 45, 0.3, 'sine', 0.25); },                         // 물벼락
  miss: () => noise(0.1, 900, 0.8, 0.07, 0, 400),                                                               // 땅에 떨어짐
  growl: () => { tone(170, 95, 0.32, 'sawtooth', 0.09); noise(0.3, 320, 1.5, 0.07); },                          // 으르렁(나타남)
  warn: () => { tone(880, 880, 0.07, 'square', 0.06); tone(880, 880, 0.07, 'square', 0.06, 0.12); },            // 삐삐(예고)
  leap: () => noise(0.3, 500, 0.7, 0.14, 0, 2600),                                                              // 휙(덮치기)
  latch: () => { noise(0.14, 380, 1.2, 0.26); tone(150, 80, 0.16, 'square', 0.12); },                           // 쿵(매달림)
  bite: () => { noise(0.06, 2400, 2, 0.12); tone(240, 160, 0.06, 'square', 0.07); },                            // 긁는 소리(매달려서 깎는 중)
  hurt: () => { tone(320, 110, 0.22, 'square', 0.16); noise(0.2, 240, 0.8, 0.26); },                            // 우리 차 맞음
  alarm: () => { tone(980, 980, 0.1, 'square', 0.07); tone(740, 740, 0.12, 'square', 0.07, 0.14); },            // 체력 낮음
  mud: () => { noise(0.3, 260, 0.9, 0.3, 0, 120); tone(140, 60, 0.2, 'sine', 0.14); },                          // 진흙 맞음
  block: () => { tone(1250, 1900, 0.09, 'sine', 0.13); noise(0.08, 3200, 2, 0.06); },                           // 팅(막았다)
  stun: () => { tone(900, 300, 0.4, 'sine', 0.1); tone(700, 250, 0.4, 'sine', 0.08, 0.06); },                   // 빙글
  roar: () => { tone(130, 48, 1.1, 'sawtooth', 0.3); noise(1.1, 240, 0.7, 0.3, 0, 110); tone(95, 40, 1.0, 'square', 0.12, 0.05); },   // 포효
  stomp: () => { tone(72, 30, 0.34, 'sine', 0.34); noise(0.22, 120, 0.8, 0.2); },                               // 쿵(발소리)
  charge: () => { noise(0.5, 200, 0.8, 0.2, 0, 900); tone(90, 150, 0.5, 'sawtooth', 0.1); },                    // 돌진
  bubble: () => { tone(320, 950, 0.24, 'sine', 0.12); tone(950, 1500, 0.16, 'sine', 0.07, 0.12); },             // 뽀로롱(거품에 갇힘)
  card: () => { tone(1040, 1040, 0.08, 'triangle', 0.1); tone(1560, 1560, 0.14, 'triangle', 0.09, 0.07); },     // 카드 들어옴
  cardB: () => { tone(1040, 1040, 0.07, 'triangle', 0.1); tone(1386, 1386, 0.09, 'triangle', 0.09, 0.06); tone(1760, 1760, 0.18, 'sine', 0.08, 0.12); },   // B 카드: 한 음 더 올라간다
  cardA: () => { [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.1, i * 0.06)); noise(0.45, 6000, 2, 0.05, 0.1, 9000); },   // A 카드: 올라가는 네 음 + 반짝 소리
  shield: () => { tone(300, 900, 0.3, 'sine', 0.1); noise(0.35, 2400, 1.5, 0.05, 0.05, 5200); tone(900, 1200, 0.25, 'triangle', 0.06, 0.12); },   // 방어막
  ko: () => { noise(0.2, 1600, 0.8, 0.16, 0, 260); tone(900, 180, 0.28, 'square', 0.06); tone(1320, 1980, 0.14, 'triangle', 0.08, 0.06); },   // UFO 를 돌려보낸 순간: 펑
  combo: n => [784, 988, 1175, 1568].slice(0, 2 + Math.min(2, Math.floor(n / 10))).forEach((f, i) => tone(f, f, 0.13, 'square', 0.06, i * 0.07)),   // 연속 10마다
  set: () => [660, 880, 1100, 1320].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.11, i * 0.08)),            // 세트 완성
  heal: () => [520, 660, 780].forEach((f, i) => tone(f, f * 1.02, 0.18, 'sine', 0.1, i * 0.09)),                // 보급
  count: n => tone(n ? 520 : 880, n ? 520 : 1320, n ? 0.12 : 0.3, 'triangle', 0.12),
  horn: () => { tone(392, 392, 0.22, 'square', 0.07); tone(494, 494, 0.22, 'square', 0.07); },
  wipe: () => { tone(400, 130, 0.5, 'sawtooth', 0.12); noise(0.4, 400, 0.6, 0.12, 0, 120); },                   // 체력 0
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.26, 'triangle', 0.12, i * 0.13)),
};
