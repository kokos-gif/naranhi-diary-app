// 시험 · 녹화용 자동 조작 (UFO 놀이, 2026-11-11 · r2): ?auto&bot=low|mid|pro (값 없으면 mid) · ?bot=idle = 손을 안 대는 아이.
// r2: 방울이 비행기 앞으로 저절로 나가므로 자동 조작은 "어디에 있을지"만 정한다(사람과 같은 입력: 목표 자리 · 꾹 누르기).
//   react = 상대를 바꾸는 데 걸리는 시간 · slack = 줄을 덜 맞추는 정도(m) · dodge = 돌진을 비키나 · block = 끈적이 방울을 막으러 가나 · big = 방패선에 큰 방울
// 빗나감도 셈으로 정한다(난수 없음). ?bot 이 붙은 판은 조작 전략과 상관없이 시험 판이다(저장하지 않는다).
export const BOTS = {
  low: { react: 0.9, slack: 2.4, dodge: 0, block: 0, big: 0 },
  mid: { react: 0.45, slack: 0.9, dodge: 1, block: 1, big: 1 },
  pro: { react: 0.2, slack: 0.3, dodge: 1, block: 1, big: 1 },
};

// C: G · RANGE · danger · targetable · press() · release()
export function makeBot(C) {
  const { G } = C, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  return function botStep(dt) {
    const B = G.bot, k = G.kid; G.botSw -= dt;
    // 1) 돌진선이 나를 겨누거나 달려오면 줄에서 옆으로 비킨다(차 쪽이 아니라 바깥으로)
    if (B.dodge) {
      const d = G.foes.find(f => f.kind === 'dasher' && ((f.state === 'aim' && f.st > 0.35) || f.state === 'dash') && f.dx !== undefined);
      if (d) { const px = -d.dz, pz = d.dx, s = (k.x - d.x) * px + (k.z - d.z) * pz >= 0 ? 1 : -1; k.tx = clamp(k.x + px * s * 4.5, -9, 9); k.tz = clamp(k.z + pz * s * 4.5, -10, 13); return; }
    }
    // 2) 끈적이 방울: 방울 아래쪽 줄에 선다
    if (B.block) { const m = G.muds.find(mm => !mm.dead && mm.age / mm.T < 0.75); if (m) { k.tx = m.x; k.tz = clamp(m.z - 7, -10, 12); release(); return; } }
    // 3) 목표: 가장 급한 상대. 반응 시간만큼 늦게 바꾼다
    const cand = G.foes.filter(C.targetable).sort((a, b) => C.danger(a) - C.danger(b) || Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[0] ?? null;
    if (cand !== G.botTgt && G.botSw <= 0) { G.botTgt = cand; G.botSw = B.react; }
    const f = G.botTgt && C.targetable(G.botTgt) ? G.botTgt : null;
    if (!f) {
      if (G.giant && !G.giant.gave) { k.tx = clamp(G.giant.x, -9, 9); k.tz = clamp(G.giant.z, -10, 13); } else { k.tx = 0; k.tz = 4; }
      release(); return;
    }
    const off = (((G.shotN * 37) % 7) - 3) / 3 * B.slack;          // 덜 맞춘 만큼 옆으로 삐뚤
    k.tx = clamp(f.x + off, -9.2, 9.2); k.tz = clamp(f.z - (f.kind === 'tractor' ? 7 : f.kind === 'mother' ? 12 : 9), -10.5, 13);
    // 방패선: 앞판이 서 있으면 큰 방울을 모았다가 쏜다
    if (B.big && f.kind === 'shield' && f.shield && Math.abs(f.x - k.x) < 1.5) { if (!G.holding) C.press(); else if (G.charge >= 1) C.release(); }
    else release();
  };
  function release() { if (G.holding && G.holdSrc === 'bot') C.release(); }
}
