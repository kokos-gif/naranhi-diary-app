// 소리: 파일 없이 WebAudio로 합성한다(재미 지침 P2-3). 효과음 + 음악 2곡(평시·대습격) 8비트 아르페지오.
// 소리가 막혀도(자동 재생 제한 등) 게임은 계속한다.
let ac = null, master = null, noiseBuf = null, muted = false;

function ctx() {
  try {
    ac ??= new AudioContext();
    if (ac.state === 'suspended') ac.resume();
    if (!master) { master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination); }
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      let x = 12345;   // 소리용 잡음도 고정 수열(난수 함수 없이)
      for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; d[i] = x / 0x3fffffff - 1; }
    }
    return muted ? null : ac;
  } catch { return null; }
}

function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, freq, q, vol, delay = 0) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + delay, src = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
  src.buffer = noiseBuf; fl.type = 'bandpass'; fl.frequency.value = freq; fl.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(fl).connect(g).connect(master); src.start(t); src.stop(t + dur + 0.02);
}
const seq = (notes, step, dur, type, vol) => notes.forEach((f, i) => tone(f, f, dur, type, vol, i * step));

export const sfx = {
  shot: () => tone(520, 760, 0.07, 'sine', 0.035),                                        // 퐁
  // 11/10 슈팅 개편: 톡 한 발(퓻) · 작은 명중(퐁) · 다 모임(띠링)
  tap: () => { tone(680, 380, 0.07, 'triangle', 0.07); noise(0.03, 2600, 1, 0.03); },
  pop: () => { noise(0.07, 1500, 0.9, 0.11); tone(430, 250, 0.06, 'sine', 0.08); },
  charged: () => { tone(700, 1100, 0.1, 'sine', 0.07); tone(1100, 1500, 0.1, 'sine', 0.06, 0.08); },
  big: () => { tone(300, 900, 0.18, 'triangle', 0.12); noise(0.12, 1800, 1, 0.05); },      // 큰 풍선
  splash: () => { noise(0.22, 900, 0.7, 0.22); tone(160, 70, 0.16, 'sine', 0.14); },        // 철퍽
  save: () => seq([660, 880, 1100, 1320, 1760], 0.05, 0.12, 'triangle', 0.1),             // 아슬아슬(올라가는 글리산도)
  thanks: () => { tone(440, 440, 0.14, 'square', 0.06); tone(554, 554, 0.2, 'square', 0.06, 0.15); }, // 우리 차 경적(고마워)
  dadHit: () => { tone(392, 392, 0.12, 'square', 0.08); tone(392, 392, 0.12, 'square', 0.08, 0.18); noise(0.4, 3000, 3, 0.06, 0.05); }, // 경적 두 번 + 끼익
  growl: () => tone(140, 420, 0.5, 'sawtooth', 0.045),                                      // 랩터 울음(예고)
  bossIn: () => [0, 1, 2, 3].forEach(i => tone(90, 60, 0.26, 'sawtooth', 0.14, i * 0.3)),   // 보스 등장 저음 4박
  bossDown: () => seq([523, 659, 784, 1047, 784, 1047], 0.12, 0.2, 'triangle', 0.13),      // 보스 격퇴 팡파르
  bounce: () => tone(1500, 2200, 0.08, 'square', 0.05),                                     // 팅(스테고 꼬리)
  catch: () => { tone(300, 900, 0.25, 'sine', 0.12); tone(900, 1400, 0.18, 'sine', 0.08, 0.12); noise(0.1, 3000, 2, 0.05, 0.05); }, // 뽀로롱(거품에 갇힘)
  combo: n => tone(500 + n * 45, 800 + n * 60, 0.14, 'square', 0.05),                       // 콤보 5·10
  ring: gold => { if (gold) seq([880, 1320], 0.08, 0.14, 'triangle', 0.11); else tone(990, 1180, 0.08, 'sine', 0.06); },
  flip: () => noise(0.08, 2500, 1.5, 0.08),                                                 // 카드 뒤집기
  newCard: () => seq([784, 1047, 1319], 0.08, 0.2, 'triangle', 0.1),                        // 새 카드
  park: () => seq([523, 659, 784, 1046, 1318], 0.11, 0.26, 'triangle', 0.11),              // 완벽 주차·도착
  hit: () => tone(190, 70, 0.28, 'sawtooth', 0.12),
  friend: () => tone(520, 1040, 0.18, 'square', 0.05),
  star: () => tone(400, 1600, 0.5, 'triangle', 0.12),
  chip: () => tone(660, 880, 0.1, 'triangle', 0.06),
  count: n => tone(n ? 660 : 990, n ? 660 : 1320, n ? 0.15 : 0.3, 'square', 0.07),         // 3·2·1·출발
  horn: () => { tone(330, 330, 0.18, 'square', 0.07); tone(415, 415, 0.18, 'square', 0.05); }, // 우리 차 경적 한 번
};

// 음악: 평시(느린 장조)·대습격(빠른 단조). 앞을 0.2초 내다보며 음을 예약한다.
const SONGS = {
  calm: { bpm: 112, bass: [131, 131, 175, 196], arp: [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 494, 587, 784, 587] },
  rush: { bpm: 152, bass: [110, 110, 131, 147], arp: [440, 523, 659, 523, 440, 587, 698, 587, 392, 494, 587, 494, 415, 523, 659, 784] },
};
let song = null, timer = 0, step = 0, nextT = 0;
export function setMusic(kind) {
  if (song === SONGS[kind]) return;
  song = SONGS[kind] ?? null;
  clearInterval(timer);
  if (!song || !ctx()) return;
  step = 0; nextT = ac.currentTime + 0.05;
  timer = setInterval(() => {
    if (!song || muted || !ac) return;
    const dur = 60 / song.bpm / 2;
    while (nextT < ac.currentTime + 0.2) {
      const d = nextT - ac.currentTime;
      tone(song.arp[step % 16], song.arp[step % 16], dur * 0.9, 'square', 0.022, d);
      if (step % 4 === 0) tone(song.bass[(step / 4) % 4], song.bass[(step / 4) % 4], dur * 3.5, 'triangle', 0.05, d);
      step++; nextT += dur;
    }
  }, 60);
}
export function stopMusic() { song = null; clearInterval(timer); }
export function setMuted(m) { muted = m; if (m) stopMusic(); }
