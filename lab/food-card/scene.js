// 맛집 카드 3D(11/12 대표: "맛집도 우리 3D 카드 문법으로 — 세련된 블랙 + 홀로그램, 위에서 본 그림은 어색하니 그 지역과 음식을 같이").
// 무대는 날씨 카드(lab/weather-card/world.js)를 같이 쓴다: 판 목록(foodSpecs) · 유리 인쇄(foodPrint)만 다르다.
// 깊이(먼 것 → 가까운 것): 검은 밤하늘 · 홀로 오로라 → 그 도시의 상징(홀로그램 선화) → 검은 유광 바닥 · 수평선 빛 → 음식(비스듬히 본 그릇) → 김 · 빛 알갱이 → 유리 인쇄
// 도시 상징은 그 지역 풍경의 대표 모양만(가게 이름 · 상표는 넣지 않는다). 방사형 빛살 · 밝은 바탕의 빨간 원은 쓰지 않는다(카드 그림 규칙).
import { FOODS, drawDish, foodRng } from '../../src/food.js';

const TAU = Math.PI * 2, HZ = 0.06;                                         // HZ = 수평선(바닥과 하늘이 만나는 높이)
const HOLO = ['#ff9ecb', '#ffd166', '#a8ffd9', '#8fe9ff', '#cdb8ff'];
const KR = '"Pretendard","Noto Sans KR","Malgun Gothic",sans-serif', GEO = '"Montserrat","Pretendard","Segoe UI",sans-serif';
// 도시 좌표(시청 부근) · 영문 지역 이름 · 상징 이름(뒷면에 적는다)
const CITY = {
  jjajang: { ll: [126.7052, 37.4563], mark: '차이나타운 문 · 바다 위 사장교' },
  makguksu: { ll: [128.8761, 37.7519], mark: '호숫가 정자 · 소나무' },
  bread: { ll: [127.3845, 36.3504], mark: '엑스포 탑 · 아치 다리' },
  bibimbap: { ll: [127.1480, 35.8242], mark: '한옥 지붕 · 성문' },
  gukbap: { ll: [129.0750, 35.1798], mark: '바다 위 현수교 · 높은 건물' },
  budae: { ll: [127.0338, 37.7381], mark: '바위산 · 높은 철길' },
  mulhoe: { ll: [128.5918, 38.2070], mark: '바위 능선 · 등대 · 파도' },
  galbi: { ll: [127.0286, 37.2636], mark: '성곽 문루 · 성벽' },
};
export const foodById = id => FOODS.find(f => f.id === id) ?? null;
export { FOODS };

// 카드 한 장의 색 · 값(날씨 카드의 palette 자리)
export function foodPalette(f) {
  return { f, c: CITY[f.id], seed: 5100 + Number(f.no) * 131, night: true, frame: 0x1b1c26, acc: f.acc };
}

// ── 그리기 도구
function holoStroke(ctx, X, Y, S, x0, x1) { const g = ctx.createLinearGradient(X(x0), 0, X(x1), 0); HOLO.forEach((c, i) => g.addColorStop(i / (HOLO.length - 1), c)); return g; }
// 선화 한 겹: 흐린 굵은 빛 + 가는 선(검은 바탕에서 홀로그램 네온처럼)
function glowLine(ctx, S, stroke, w, path) {
  ctx.save(); ctx.strokeStyle = stroke;
  ctx.globalAlpha = 0.22; ctx.lineWidth = S(w * 4); ctx.filter = `blur(${Math.max(1, Math.round(S(w * 2.2)))}px)`; path(); ctx.stroke();
  ctx.filter = 'none'; ctx.globalAlpha = 0.95; ctx.lineWidth = S(w); path(); ctx.stroke();
  ctx.restore();
}
const P2 = (ctx, X, Y, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); };
// 처마가 들린 기와지붕(한옥 · 문루 · 정자)
function roof(ctx, X, Y, S, cx, y, w, h) {
  ctx.moveTo(X(cx - w * 0.62), Y(y + h * 0.18));
  ctx.quadraticCurveTo(X(cx - w * 0.45), Y(y), X(cx - w * 0.3), Y(y + h * 0.55));
  ctx.lineTo(X(cx - w * 0.22), Y(y + h)); ctx.lineTo(X(cx + w * 0.22), Y(y + h)); ctx.lineTo(X(cx + w * 0.3), Y(y + h * 0.55));
  ctx.quadraticCurveTo(X(cx + w * 0.45), Y(y), X(cx + w * 0.62), Y(y + h * 0.18));
}
function ridge(ctx, X, Y, S, rnd, x0, x1, base, amp, n) {               // 산 능선(먼 산)
  ctx.beginPath(); ctx.moveTo(X(x0), Y(base));
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; ctx.lineTo(X(x), Y(base + amp * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + rnd() * 0.8))) )); }
  ctx.lineTo(X(x1), Y(base));
}

// ── 도시 상징(홀로그램 선화). 판 좌표: x -0.7 ~ 0.7, 바닥 = HZ
const MARK = {
  jjajang(ctx, X, Y, S, st) {                                           // 인천: 패루(문) + 바다 위 사장교
    glowLine(ctx, S, st, 0.004, () => { ctx.beginPath();
      for (const x of [-0.42, -0.18]) { ctx.moveTo(X(x), Y(HZ)); ctx.lineTo(X(x), Y(HZ + 0.26)); }
      ctx.moveTo(X(-0.47), Y(HZ + 0.2)); ctx.lineTo(X(-0.13), Y(HZ + 0.2));
      roof(ctx, X, Y, S, -0.3, HZ + 0.26, 0.42, 0.07); roof(ctx, X, Y, S, -0.3, HZ + 0.34, 0.3, 0.06); });
    glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();
      ctx.moveTo(X(0.0), Y(HZ + 0.05)); ctx.lineTo(X(0.7), Y(HZ + 0.05));                 // 상판
      ctx.moveTo(X(0.36), Y(HZ)); ctx.lineTo(X(0.34), Y(HZ + 0.32)); ctx.lineTo(X(0.38), Y(HZ + 0.32)); ctx.lineTo(X(0.36), Y(HZ));   // 주탑
      for (let i = 1; i <= 6; i++) { ctx.moveTo(X(0.36), Y(HZ + 0.31 - i * 0.02)); ctx.lineTo(X(0.36 - i * 0.055), Y(HZ + 0.05)); ctx.moveTo(X(0.36), Y(HZ + 0.31 - i * 0.02)); ctx.lineTo(X(0.36 + i * 0.055), Y(HZ + 0.05)); }   // 부채꼴 줄(바닥 쪽으로 · 빛살 아님)
    });
  },
  makguksu(ctx, X, Y, S, st) {                                          // 강릉: 호숫가 정자 + 소나무
    glowLine(ctx, S, st, 0.004, () => { ctx.beginPath();
      roof(ctx, X, Y, S, 0.18, HZ + 0.17, 0.4, 0.08);
      for (const x of [0.04, 0.14, 0.22, 0.32]) { ctx.moveTo(X(x), Y(HZ + 0.02)); ctx.lineTo(X(x), Y(HZ + 0.17)); }
      ctx.moveTo(X(-0.02), Y(HZ + 0.02)); ctx.lineTo(X(0.38), Y(HZ + 0.02)); });
    glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();
      for (const [x, h, lean] of [[-0.45, 0.34, 0.05], [-0.3, 0.27, -0.04], [0.52, 0.3, -0.06]]) {
        ctx.moveTo(X(x), Y(HZ)); ctx.quadraticCurveTo(X(x + lean), Y(HZ + h * 0.5), X(x + lean * 1.6), Y(HZ + h));
        for (const [ox, oy, w] of [[-0.05, 0.62, 0.07], [0.05, 0.78, 0.06], [-0.01, 0.95, 0.05]]) { const xx = x + lean * 1.4 + ox, yy = HZ + h * oy; ctx.moveTo(X(xx + w), Y(yy)); ctx.ellipse(X(xx), Y(yy), S(w), S(w * 0.32), 0, 0, TAU); }   // 소나무: 납작한 솔잎 뭉치(전신주처럼 보이지 않게)
      }
      ctx.moveTo(X(-0.7), Y(HZ - 0.01)); ctx.bezierCurveTo(X(-0.3), Y(HZ - 0.03), X(0.2), Y(HZ - 0.035), X(0.7), Y(HZ - 0.01));   // 호숫가
    });
  },
  bread(ctx, X, Y, S, st) {                                             // 대전: 엑스포 탑 + 아치 다리
    glowLine(ctx, S, st, 0.004, () => { ctx.beginPath();
      ctx.moveTo(X(-0.1), Y(HZ)); ctx.lineTo(X(-0.02), Y(HZ + 0.5)); ctx.lineTo(X(0.06), Y(HZ));
      ctx.moveTo(X(-0.02), Y(HZ + 0.5)); ctx.lineTo(X(-0.02), Y(HZ + 0.58));
      for (const [y, w] of [[0.36, 0.06], [0.3, 0.075]]) { ctx.moveTo(X(-0.02 - w), Y(HZ + y)); ctx.lineTo(X(-0.02 + w), Y(HZ + y)); }
      ctx.moveTo(X(0.02), Y(HZ + 0.33)); ctx.ellipse(X(-0.02), Y(HZ + 0.33), S(0.04), S(0.03), 0, 0, TAU); });
    glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();
      ctx.moveTo(X(-0.7), Y(HZ + 0.04)); ctx.lineTo(X(-0.15), Y(HZ + 0.04));
      ctx.moveTo(X(-0.62), Y(HZ + 0.04)); ctx.quadraticCurveTo(X(-0.4), Y(HZ + 0.22), X(-0.2), Y(HZ + 0.04));
      for (let i = 1; i < 6; i++) { const x = -0.62 + i * 0.07, t = i / 6; ctx.moveTo(X(x), Y(HZ + 0.04)); ctx.lineTo(X(x), Y(HZ + 0.04 + 0.18 * 4 * t * (1 - t) * 0.9)); }
      for (const [x, w, h] of [[0.25, 0.08, 0.2], [0.38, 0.06, 0.28], [0.5, 0.09, 0.16]]) { ctx.rect(X(x - w / 2), Y(HZ + h), S(w), S(h)); }
    });
  },
  bibimbap(ctx, X, Y, S, st) {                                          // 전주: 한옥 지붕들 + 성문
    glowLine(ctx, S, st, 0.004, () => { ctx.beginPath();
      ctx.rect(X(-0.12), Y(HZ + 0.15), S(0.24), S(0.15)); ctx.moveTo(X(-0.04), Y(HZ)); ctx.arc(X(0), Y(HZ), S(0.04), Math.PI, 0);
      roof(ctx, X, Y, S, 0, HZ + 0.15, 0.4, 0.07); roof(ctx, X, Y, S, 0, HZ + 0.24, 0.3, 0.06); });
    glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();
      for (const [cx, w, y] of [[-0.48, 0.3, 0.05], [-0.28, 0.26, 0.03], [0.3, 0.28, 0.04], [0.52, 0.3, 0.06]]) { roof(ctx, X, Y, S, cx, HZ + y, w, 0.05); ctx.moveTo(X(cx - w * 0.3), Y(HZ)); ctx.lineTo(X(cx - w * 0.3), Y(HZ + y)); ctx.moveTo(X(cx + w * 0.3), Y(HZ)); ctx.lineTo(X(cx + w * 0.3), Y(HZ + y)); }
    });
  },
  gukbap(ctx, X, Y, S, st) {                                            // 부산: 바다 위 현수교 + 높은 건물
    glowLine(ctx, S, st, 0.0035, () => { ctx.beginPath();
      ctx.moveTo(X(-0.7), Y(HZ + 0.06)); ctx.lineTo(X(0.7), Y(HZ + 0.06));
      for (const x of [-0.28, 0.28]) { ctx.moveTo(X(x - 0.015), Y(HZ)); ctx.lineTo(X(x - 0.015), Y(HZ + 0.28)); ctx.moveTo(X(x + 0.015), Y(HZ)); ctx.lineTo(X(x + 0.015), Y(HZ + 0.28)); }
      ctx.moveTo(X(-0.7), Y(HZ + 0.12)); ctx.quadraticCurveTo(X(-0.5), Y(HZ + 0.06), X(-0.28), Y(HZ + 0.28));
      ctx.quadraticCurveTo(X(0), Y(HZ + 0.02), X(0.28), Y(HZ + 0.28)); ctx.quadraticCurveTo(X(0.5), Y(HZ + 0.06), X(0.7), Y(HZ + 0.12));
      for (let i = -9; i <= 9; i++) { const x = i * 0.03, t = (x + 0.28) / 0.56, y = HZ + 0.28 - 0.26 * 4 * t * (1 - t) * 0.92; ctx.moveTo(X(x), Y(HZ + 0.06)); ctx.lineTo(X(x), Y(Math.max(HZ + 0.06, y))); } });
    glowLine(ctx, S, st, 0.0025, () => { ctx.beginPath();
      for (const [x, w, h] of [[-0.58, 0.05, 0.36], [-0.5, 0.04, 0.44], [-0.43, 0.05, 0.3], [0.45, 0.05, 0.4], [0.53, 0.04, 0.5], [0.6, 0.05, 0.34]]) ctx.rect(X(x), Y(HZ + 0.06 + h), S(w), S(h)); });
  },
  budae(ctx, X, Y, S, st) {                                             // 의정부: 바위산 + 높은 철길(경전철)
    glowLine(ctx, S, st, 0.0035, () => { ctx.beginPath();
      P2(ctx, X, Y, [[-0.7, HZ + 0.08], [-0.52, HZ + 0.22], [-0.44, HZ + 0.18], [-0.32, HZ + 0.42], [-0.22, HZ + 0.3], [-0.12, HZ + 0.36], [0.02, HZ + 0.16], [0.2, HZ + 0.26], [0.38, HZ + 0.12], [0.7, HZ + 0.1]]);
      ctx.moveTo(X(-0.32), Y(HZ + 0.42)); ctx.lineTo(X(-0.27), Y(HZ + 0.3)); ctx.moveTo(X(-0.12), Y(HZ + 0.36)); ctx.lineTo(X(-0.1), Y(HZ + 0.26)); });
    glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();
      ctx.moveTo(X(-0.7), Y(HZ + 0.07)); ctx.lineTo(X(0.7), Y(HZ + 0.07)); ctx.moveTo(X(-0.7), Y(HZ + 0.055)); ctx.lineTo(X(0.7), Y(HZ + 0.055));
      for (let x = -0.6; x <= 0.6; x += 0.2) { ctx.moveTo(X(x), Y(HZ)); ctx.lineTo(X(x), Y(HZ + 0.055)); }
      ctx.roundRect(X(0.1), Y(HZ + 0.12), S(0.26), S(0.05), S(0.015)); for (let i = 0; i < 4; i++) ctx.rect(X(0.13 + i * 0.055), Y(HZ + 0.11), S(0.03), S(0.018)); });
  },
  mulhoe(ctx, X, Y, S, st) {                                            // 속초: 바위 능선 + 등대 + 파도
    glowLine(ctx, S, st, 0.0035, () => { ctx.beginPath();
      P2(ctx, X, Y, [[-0.7, HZ + 0.1], [-0.56, HZ + 0.3], [-0.5, HZ + 0.26], [-0.42, HZ + 0.36], [-0.34, HZ + 0.33], [-0.27, HZ + 0.38], [-0.16, HZ + 0.2], [0.05, HZ + 0.12], [0.7, HZ + 0.08]]);
      for (const x of [-0.5, -0.4, -0.3]) { ctx.moveTo(X(x), Y(HZ + 0.3)); ctx.lineTo(X(x + 0.02), Y(HZ + 0.18)); } });
    glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();
      ctx.moveTo(X(0.36), Y(HZ)); ctx.lineTo(X(0.39), Y(HZ + 0.26)); ctx.lineTo(X(0.45), Y(HZ + 0.26)); ctx.lineTo(X(0.48), Y(HZ));
      ctx.rect(X(0.385), Y(HZ + 0.31), S(0.07), S(0.05)); ctx.moveTo(X(0.38), Y(HZ + 0.31)); ctx.lineTo(X(0.42), Y(HZ + 0.35)); ctx.lineTo(X(0.46), Y(HZ + 0.31));
      for (const y of [0.08, 0.16]) { ctx.moveTo(X(0.37), Y(HZ + y)); ctx.lineTo(X(0.47), Y(HZ + y)); }
      for (let k = 0; k < 3; k++) { const y = HZ - 0.015 - k * 0.018; ctx.moveTo(X(-0.7), Y(y)); for (let x = -0.7; x <= 0.7; x += 0.07) ctx.quadraticCurveTo(X(x + 0.035), Y(y + 0.012), X(x + 0.07), Y(y)); } });
  },
  galbi(ctx, X, Y, S, st) {                                             // 수원: 성곽 문루(두 층 지붕) + 성벽
    glowLine(ctx, S, st, 0.004, () => { ctx.beginPath();
      ctx.rect(X(-0.16), Y(HZ + 0.14), S(0.32), S(0.14)); ctx.moveTo(X(-0.05), Y(HZ)); ctx.arc(X(0), Y(HZ), S(0.05), Math.PI, 0);
      roof(ctx, X, Y, S, 0, HZ + 0.14, 0.44, 0.07); ctx.rect(X(-0.1), Y(HZ + 0.27), S(0.2), S(0.06)); roof(ctx, X, Y, S, 0, HZ + 0.27, 0.34, 0.06); });
    glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();
      for (const s of [-1, 1]) { ctx.moveTo(X(s * 0.16), Y(HZ + 0.1)); ctx.lineTo(X(s * 0.7), Y(HZ + 0.06)); for (let i = 0; i < 9; i++) { const x = s * (0.2 + i * 0.055), y = HZ + 0.1 - (x * s - 0.16) * 0.074; ctx.rect(X(x - 0.012), Y(y + 0.022), S(0.024), S(0.022)); } } });
  },
};

// 무대(먼 것): 밤하늘 · 먼 산 · 상징 선화 · 검은 유광 바닥 — 맛집 · 축제 카드가 같이 쓴다
export function stageSpecs(rnd, id, mark) {
  const specs = [];
  // 1) 밤하늘: 검은 바탕 + 옅은 홀로 오로라 + 잔별
  const stars = Array.from({ length: 140 }, () => [rnd() * 2 - 1, HZ + rnd() * 0.9, rnd()]);
  specs.push({ d: 3.0, ext: [-1.0, 1.0, -0.9, 0.9], ppu: 260, draw: (ctx, X, Y, S) => {
    const g = ctx.createLinearGradient(0, Y(0.9), 0, Y(-0.9)); g.addColorStop(0, '#05060b'); g.addColorStop(0.55, '#0b0d18'); g.addColorStop(1, '#020205');
    ctx.fillStyle = g; ctx.fillRect(0, 0, X(1.0), Y(-0.9));
    ctx.save(); ctx.filter = `blur(${Math.round(S(0.09))}px)`; ctx.globalAlpha = 0.28;
    HOLO.forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(X(-0.7 + i * 0.35), Y(HZ + 0.32 + Math.sin(i * 1.3) * 0.08), S(0.26), S(0.08), -0.2, 0, TAU); ctx.fill(); });
    ctx.restore();
    for (const [x, y, b] of stars) { ctx.fillStyle = `rgba(230,236,255,${0.25 + b * 0.6})`; ctx.beginPath(); ctx.arc(X(x), Y(y), S(0.002 + b * 0.003), 0, TAU); ctx.fill(); }
  } });
  // 2) 먼 산(흐린 선)
  specs.push({ d: 2.2, ext: [-0.9, 0.9, HZ - 0.05, HZ + 0.5], ppu: 300, opacity: 0.5, draw: (ctx, X, Y, S) => {
    ridge(ctx, X, Y, S, rnd, -0.9, 0.9, HZ, 0.16, 18); ctx.fillStyle = '#070811'; ctx.fill();
    ctx.strokeStyle = holoStroke(ctx, X, Y, S, -0.9, 0.9); ctx.globalAlpha = 0.5; ctx.lineWidth = S(0.002); ctx.stroke();
  } });
  // 3) 도시 상징(홀로 선화) — 선 뒤를 까맣게 막지 않아 별이 비친다
  specs.push({ d: 1.4, ext: [-0.75, 0.75, HZ - 0.08, HZ + 0.62], ppu: 640, draw: (ctx, X, Y, S) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; mark?.(ctx, X, Y, S, holoStroke(ctx, X, Y, S, -0.7, 0.7)); },
    tick: (m, t) => { m.material.opacity = 0.86 + 0.14 * Math.sin(t * 1.1); } });
  // 4) 바닥: 검은 유광 + 수평선 빛 + 가로 결(원근으로 좁아지는 가로줄만 — 빛살처럼 모이는 선은 쓰지 않는다)
  specs.push({ d: 0.8, ext: [-0.8, 0.8, -0.95, HZ + 0.02], ppu: 320, draw: (ctx, X, Y, S) => {
    const g = ctx.createLinearGradient(0, Y(HZ), 0, Y(-0.95)); g.addColorStop(0, '#11131f'); g.addColorStop(0.3, '#07080e'); g.addColorStop(1, '#020203');
    ctx.fillStyle = g; ctx.fillRect(0, Y(HZ + 0.02), X(0.8), Y(-0.95) - Y(HZ + 0.02));
    const hl = ctx.createLinearGradient(X(-0.8), 0, X(0.8), 0); HOLO.forEach((c, i) => hl.addColorStop(i / (HOLO.length - 1), c));
    ctx.fillStyle = hl; ctx.globalAlpha = 0.85; ctx.fillRect(0, Y(HZ) - S(0.0025), X(0.8), S(0.005));
    ctx.globalAlpha = 0.25; ctx.filter = `blur(${Math.round(S(0.02))}px)`; ctx.fillRect(0, Y(HZ) - S(0.015), X(0.8), S(0.03)); ctx.filter = 'none';
    ctx.strokeStyle = 'rgba(207,214,255,0.09)'; ctx.lineWidth = S(0.0018);
    for (let i = 1; i < 12; i++) { const y = HZ - 0.012 * i * i * 0.5; ctx.globalAlpha = 1 - i / 13; ctx.beginPath(); ctx.moveTo(0, Y(y)); ctx.lineTo(X(0.8), Y(y)); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } });
  return specs;
}

// ── 판 목록(먼 것부터). draw(ctx, X, Y, S): 판 좌표(카드 가운데 0, 위 +)
export function foodSpecs(P, rnd) {
  const f = P.f, specs = [];
  specs.push(...stageSpecs(rnd, f.id, MARK[f.id]));
  // 5) 음식: 비스듬히 본 그릇(몸통 + 위에서 본 음식을 납작하게 눌러 얹는다) · 바닥 그림자 · 테두리 홀로 반사
  const deep = { jjajang: 0.5, makguksu: 0.55, bread: 0.14, bibimbap: 0.48, gukbap: 0.58, budae: 0.36, mulhoe: 0.55, galbi: 0.12 }[f.id] ?? 0.4;
  specs.push({ d: 0.42, ext: [-0.6, 0.6, -0.62, 0.28], ppu: 760, draw: (ctx, X, Y, S) => {
    const cx = X(0), cy = Y(-0.12), r = S(0.33), sq = 0.46, body = r * deep;
    ctx.save(); ctx.filter = `blur(${Math.round(S(0.03))}px)`; ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.beginPath(); ctx.ellipse(cx, cy + body + r * sq * 0.55, r * 1.05, r * sq * 0.5, 0, 0, TAU); ctx.fill(); ctx.restore();
    // 몸통(검은 유광 도자기 · 아래로 좁아진다)
    ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.bezierCurveTo(cx - r, cy + body * 1.1, cx - r * 0.62, cy + body + r * sq * 0.4, cx, cy + body + r * sq * 0.42);
    ctx.bezierCurveTo(cx + r * 0.62, cy + body + r * sq * 0.4, cx + r, cy + body * 1.1, cx + r, cy); ctx.closePath();
    const bg = ctx.createLinearGradient(cx - r, 0, cx + r, 0); bg.addColorStop(0, '#05060a'); bg.addColorStop(0.35, '#232534'); bg.addColorStop(0.5, '#0d0e15'); bg.addColorStop(1, '#030305');
    ctx.fillStyle = bg; ctx.fill();
    ctx.save(); ctx.clip(); const sh = ctx.createLinearGradient(cx - r, 0, cx + r, 0); HOLO.forEach((c, i) => sh.addColorStop(i / (HOLO.length - 1), c));
    ctx.globalAlpha = 0.22; ctx.fillStyle = sh; ctx.fillRect(cx - r, cy + body * 0.25, r * 2, Math.max(2, body * 0.18)); ctx.restore();
    // 음식(위에서 본 그림을 세로로 눌러 그릇 입구에)
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, sq); drawDish(ctx, f.id, 0, 0, r, foodRng(4100 + Number(f.no) * 97)); ctx.restore();
    // 입구 테두리 홀로 반사
    ctx.save(); ctx.strokeStyle = sh; ctx.globalAlpha = 0.75; ctx.lineWidth = S(0.004); ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.995, r * sq * 0.995, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke(); ctx.restore();
  } });
  // 6) 김: 흐린 물결 몇 가닥(천천히 오르며 숨 쉰다)
  if (!['bread', 'mulhoe'].includes(f.id)) specs.push({ d: 0.36, ext: [-0.3, 0.3, -0.05, 0.42], ppu: 300, opacity: 0.5, draw: (ctx, X, Y, S) => {
    ctx.strokeStyle = 'rgba(235,240,255,0.55)'; ctx.lineCap = 'round'; ctx.filter = `blur(${Math.round(S(0.012))}px)`;
    for (const [x0, ph] of [[-0.1, 0], [0.02, 1.7], [0.12, 3.1]]) { ctx.lineWidth = S(0.018); ctx.beginPath(); for (let k = 0; k <= 20; k++) { const y = -0.02 + k * 0.02, x = x0 + Math.sin(k * 0.55 + ph) * 0.03; k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); } ctx.stroke(); }
  }, tick: (m, t) => { m.material.opacity = 0.32 + 0.18 * Math.sin(t * 0.9); m.position.y = m.userData.y + Math.sin(t * 0.5) * 0.015; } });
  // 7) 빛 알갱이(홀로 먼지) — 천천히 떨어진다
  specs.push({ points: true, d0: 0.3, d1: 2.2, n: 70, size: 0.03, sprite: 'soft', v: [0.006, 0.02], sway: 0.02, color: 0xcfe8ff, opacity: 0.55, add: true });
  return specs;
}

// ── 유리 인쇄(날씨 카드와 같은 틀: 가는 안쪽 틀 · 꺾쇠 · 위 딱지 · 아래 큰 이름). mask = 홀로가 비칠 자리(흰색)
const T = (ctx, s, x, y, { family = KR, weight = 800, size, ls = 0, align = 'center', fill }) => { ctx.font = `${weight} ${size}px ${family}`; ctx.letterSpacing = `${ls}px`; ctx.textAlign = align; ctx.fillStyle = fill; ctx.fillText(s, x, y); ctx.letterSpacing = '0px'; };
export function foodPrint(ctx, X, Y, S, P, mask) {
  const f = P.f, c = P.c, C = mask ? '#ffffff' : '#f6f2ea', D = mask ? '#8a8a8a' : '#b9bfd6', L = -0.415, R = 0.415;
  ctx.textBaseline = 'alphabetic';
  if (!mask) {
    const gr = ctx.createLinearGradient(0, Y(-0.38), 0, Y(-0.665)); gr.addColorStop(0, 'rgba(2,2,6,0)'); gr.addColorStop(0.45, 'rgba(2,2,6,0.6)'); gr.addColorStop(1, 'rgba(2,2,6,0.8)');
    ctx.fillStyle = gr; ctx.fillRect(0, Y(-0.38), X(0.465), S(0.29));
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = S(0.015);
  }
  ctx.strokeStyle = C; ctx.globalAlpha = 0.55; ctx.lineWidth = S(0.0022); ctx.beginPath(); ctx.roundRect(X(-0.443), Y(0.643), S(0.886), S(1.286), S(0.032)); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = S(0.005);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x = sx * 0.425, y = sy * 0.625; ctx.beginPath(); ctx.moveTo(X(x), Y(y - sy * 0.05)); ctx.lineTo(X(x), Y(y)); ctx.lineTo(X(x - sx * 0.05), Y(y)); ctx.stroke(); }
  ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.roundRect(X(L + 0.03), Y(0.602), S(0.32), S(0.048), S(0.024)); ctx.stroke();
  T(ctx, `NO.F${f.no} · FOOD CARD`, X(L + 0.19), Y(0.57), { family: GEO, weight: 800, size: S(0.018), ls: S(0.0032), fill: C });
  T(ctx, '3D CARD', X(R - 0.03), Y(0.572), { family: GEO, weight: 800, size: S(0.024), ls: S(0.006), align: 'right', fill: C });
  T(ctx, `${c.ll[1].toFixed(4)}°N   ${c.ll[0].toFixed(4)}°E`, X(L + 0.035), Y(0.522), { family: GEO, weight: 600, size: S(0.013), ls: S(0.003), align: 'left', fill: D });
  T(ctx, f.cityEn, X(R - 0.03), Y(0.522), { family: GEO, weight: 800, size: S(0.016), ls: S(0.006), align: 'right', fill: D });
  // 아래: 지역 · 음식 이름 · 영문 · 한 줄
  T(ctx, `${f.city} 맛집`, X(L + 0.035), Y(-0.43), { weight: 800, size: S(0.034), align: 'left', fill: mask ? '#ffffff' : P.acc });
  T(ctx, f.dish, X(L + 0.03), Y(-0.525), { weight: 900, size: S(f.dish.length > 3 ? 0.092 : 0.105), ls: -S(0.003), align: 'left', fill: C });
  T(ctx, f.en, X(L + 0.035), Y(-0.572), { family: GEO, weight: 800, size: S(0.016), ls: S(0.005), align: 'left', fill: D });
  T(ctx, f.line, X(L + 0.035), Y(-0.612), { weight: 600, size: S(0.02), align: 'left', fill: D });
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
}

// ── 뒷면: 지역 · 음식 · 상징 · 받는 법(지어낸 가게 · 평점은 넣지 않는다)
export function foodBack(P) {
  const f = P.f, c = P.c, cv = document.createElement('canvas'); cv.width = 620; cv.height = 886; const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 620, 886); bg.addColorStop(0, '#11131d'); bg.addColorStop(1, '#050609'); g.fillStyle = bg; g.fillRect(0, 0, 620, 886);
  const holo = g.createLinearGradient(0, 0, 620, 0); HOLO.forEach((col, i) => holo.addColorStop(i / (HOLO.length - 1), col));
  g.strokeStyle = holo; g.lineWidth = 3; g.strokeRect(26, 26, 568, 834);
  g.fillStyle = '#9aa3c7'; g.font = `800 22px ${GEO}`; g.fillText(`FOOD CARD · F${f.no}`, 60, 96);
  g.fillStyle = '#f4f1ea'; g.font = `900 ${f.dish.length > 3 ? 96 : 110}px ${KR}`; g.fillText(f.dish, 56, 230);
  g.fillStyle = holo; g.font = `800 28px ${GEO}`; g.fillText(f.en, 60, 285);
  [[`${f.city} · ${f.cityEn}`, '지역'], [`N ${c.ll[1].toFixed(4)}°  E ${c.ll[0].toFixed(4)}°`, '좌표'], [c.mark, '풍경'], [f.line, '한 그릇']].forEach(([v, k], i) => {
    const y = 420 + i * 82; g.fillStyle = '#7f88aa'; g.font = `700 22px ${KR}`; g.fillText(k, 60, y); g.fillStyle = '#f4f1ea'; g.font = `800 ${v.length > 16 ? 24 : 28}px ${KR}`; g.fillText(v, 150, y);
    g.fillStyle = 'rgba(207,214,255,.18)'; g.fillRect(60, y + 28, 500, 2);
  });
  g.fillStyle = '#7f88aa'; g.font = `700 20px ${KR}`; g.fillText('그 도시에 도착한 여행이 있으면 받는 카드 · 가게 이름은 넣지 않아요', 60, 820);
  return cv;
}

export { HOLO, HZ, KR, GEO, TAU, glowLine, holoStroke, roof, P2, ridge, T };
