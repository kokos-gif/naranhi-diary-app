// 안쪽 깊이 카드의 풍경과 유리 면 인쇄. 전부 Canvas 2D 로 그린다.
// 좌표는 "크게 볼 때 카드 위에서 보이는 자리"(카드 가운데가 0, 위가 +). X · Y · S 가 픽셀로 바꿔 준다.
import { block, T, KR, GEO, rngFrom, rr, ringText, sparkPath, spark4, barcode } from '../city-card/draw.js';

const TAU = Math.PI * 2;

export function makeWorld({ THREE, addLayer, tex, inner, DCAM, HOR, WIN_W, WIN_H }) {
  const vg = (ctx, Y, yTop, yBot, c0, c1) => { const g = ctx.createLinearGradient(0, Y(yTop), 0, Y(yBot)); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };
  const trace = (ctx, X, Y, x0, x1, f) => { for (let x = x0; x <= x1 + 1e-6; x += 0.006) ctx.lineTo(X(x), Y(f(x))); };
  const fillBelow = (ctx, X, Y, ext, f, fill) => { ctx.beginPath(); ctx.moveTo(X(ext[0]), Y(ext[2])); trace(ctx, X, Y, ext[0], ext[1], f); ctx.lineTo(X(ext[1]), Y(ext[2])); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const poly = (ctx, X, Y, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath(); };
  const disc = (ctx, X, Y, S, x, y, r) => { ctx.beginPath(); ctx.arc(X(x), Y(y), S(r), 0, TAU); };
  const pines = (ctx, X, Y, S, rnd, ext, f, fill) => {                 // 능선을 따라 선 작은 나무들
    ctx.fillStyle = fill;
    for (let x = ext[0]; x < ext[1]; x += 0.014 + rnd() * 0.014) { const h = 0.012 + rnd() * 0.018, y = f(x) - 0.003; poly(ctx, X, Y, [[x - h * 0.34, y], [x, y + h], [x + h * 0.34, y]]); ctx.fill(); }
  };

  // 울산바위: 뾰족한 화강암 봉우리 묶음
  const BUMPS = [[-0.42, .15, .15], [-0.3, .24, .1], [-0.2, .19, .08], [-0.1, .29, .1], [0.02, .24, .08], [0.12, .31, .1], [0.24, .21, .09], [0.36, .26, .11], [0.5, .13, .16]];
  const rock = x => HOR + 0.03 + 0.05 * (0.5 + 0.5 * Math.sin(x * 2.1 + 2)) + 0.012 * Math.sin(x * 9.1) + Math.max(0, ...BUMPS.map(([c, h, w]) => h * Math.pow(Math.max(0, 1 - Math.abs(x - c) / w), 0.85)));
  const haze = x => HOR + 0.1 + 0.07 * Math.sin(x * 2.7 + 1) + 0.04 * Math.sin(x * 5.3) + 0.018 * Math.sin(x * 13);
  const hills = x => HOR - 0.02 + 0.085 * Math.sin(x * 3.1 + 0.4) + 0.045 * Math.sin(x * 6.3 + 2) + 0.02 * Math.sin(x * 11 + 1);
  const sides = x => HOR - 0.06 + 0.17 * Math.exp(-(((x + 0.78) / 0.3) ** 2)) + 0.14 * Math.exp(-(((x - 0.9) / 0.28) ** 2)) + 0.012 * Math.sin(x * 8);

  return function buildWorld(card, P) {
    const WIDE = [-1.9, 1.9, -1.15, 0.6], rnd = rngFrom(P.night ? 77 : 31);

    // ── 하늘: 색 번짐 + 수평선 가까이 가는 띠 + 별
    addLayer(card, 3.0, [-2.6, 2.6, -2.0, 2.4], 190, (ctx, X, Y, S) => {
      const g = ctx.createLinearGradient(0, Y(1.3), 0, Y(HOR)); P.sky.forEach(([o, col]) => g.addColorStop(o, col));
      ctx.fillStyle = g; ctx.fillRect(0, 0, X(2.6), Y(-2.0));
      ctx.fillStyle = P.band;
      for (let i = 0; i < 10; i++) { ctx.globalAlpha = 0.17 - i * 0.015; ctx.fillRect(0, Y(HOR + 0.03 + i * i * 0.011), X(2.6), S(0.005 + i * 0.0012)); }
      for (let i = 0; i < (P.night ? 460 : 70); i++) {
        const x = -2.6 + rnd() * 5.2, y = (P.night ? HOR + 0.05 : 0.45) + rnd() * 2.0, r = 0.003 + rnd() * rnd() * 0.009;
        ctx.globalAlpha = (P.night ? 0.35 : 0.2) + rnd() * 0.6; ctx.fillStyle = rnd() < 0.15 ? '#ffe9a8' : '#ffffff';
        disc(ctx, X, Y, S, x, y, r); ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 26; i++) { ctx.globalAlpha = 0.5 + rnd() * 0.5; spark4(ctx, X(-2.4 + rnd() * 4.8), Y((P.night ? 0.15 : 0.6) + rnd() * 1.6), S(0.012 + rnd() * 0.022)); }
      if (P.night) {                                                    // 별똥별 하나
        const sg = ctx.createLinearGradient(X(0.52), Y(0.92), X(0.2), Y(0.78)); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(255,255,255,0.9)');
        ctx.globalAlpha = 1; ctx.strokeStyle = sg; ctx.lineWidth = S(0.006); ctx.beginPath(); ctx.moveTo(X(0.52), Y(0.92)); ctx.lineTo(X(0.2), Y(0.78)); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });

    // ── 해 · 달: 빛살 없이 둥근 빛무리 · 망점 · 고리
    const o = P.orb;
    addLayer(card, 2.7, [o.x - 0.62, o.x + 0.62, o.y - 0.62, o.y + 0.62], 420, (ctx, X, Y, S) => {
      const g = ctx.createRadialGradient(X(o.x), Y(o.y), S(o.r * 0.8), X(o.x), Y(o.y), S(0.62));
      g.addColorStop(0, o.g0); g.addColorStop(1, o.g1); ctx.fillStyle = g; ctx.fillRect(0, 0, S(1.24), S(1.24));
      ctx.fillStyle = '#ffffff';
      for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) {  // 망점: 해에서 멀수록 작아진다
        const x = (i + (j & 1) * 0.5) * 0.028, y = j * 0.0245, d = Math.hypot(x, y);
        if (d < o.r + 0.02 || d > 0.56) continue;
        ctx.globalAlpha = P.night ? 0.22 : 0.42; disc(ctx, X, Y, S, o.x + x, o.y + y, 0.0095 * (1 - (d - o.r) / (0.56 - o.r))); ctx.fill();
      }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S(0.004);
      ctx.globalAlpha = 0.6; disc(ctx, X, Y, S, o.x, o.y, o.r + 0.03); ctx.stroke();
      ctx.globalAlpha = 0.4; ctx.setLineDash([S(0.012), S(0.014)]); disc(ctx, X, Y, S, o.x, o.y, o.r + 0.07); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1; ctx.fillStyle = o.color; disc(ctx, X, Y, S, o.x, o.y, o.r); ctx.fill();
      if (P.night) { ctx.fillStyle = 'rgba(170,175,160,0.45)'; for (const [dx, dy, r] of [[-0.04, 0.03, 0.03], [0.045, -0.02, 0.022], [0.01, 0.06, 0.014], [-0.05, -0.05, 0.018], [0.06, 0.05, 0.012]]) { disc(ctx, X, Y, S, o.x + dx, o.y + dy, r); ctx.fill(); } }
    });

    // ── 구름: 납작한 알약 모양을 겹친다
    addLayer(card, 2.4, [-1.9, 1.9, -0.1, 1.1], 280, (ctx, X, Y, S) => {
      ctx.fillStyle = P.cloud;
      for (let i = 0; i < 13; i++) {
        const x = -1.85 + rnd() * 3.4, y = HOR + 0.36 + rnd() * 0.6, w = 0.22 + rnd() * 0.4, h = 0.026 + rnd() * 0.02;
        ctx.globalAlpha = 0.45 + rnd() * 0.4;
        rr(ctx, X(x), Y(y), S(w), S(h), S(h / 2)); ctx.fill();
        rr(ctx, X(x + w * 0.18), Y(y + h * 0.8), S(w * 0.55), S(h), S(h / 2)); ctx.fill();
        rr(ctx, X(x - w * 0.12), Y(y - h * 0.8), S(w * 0.7), S(h * 0.8), S(h * 0.4)); ctx.fill();
      }
      ctx.globalAlpha = 1;
    });

    // ── 아주 먼 산
    addLayer(card, 2.3, WIDE, 300, (ctx, X, Y) => fillBelow(ctx, X, Y, WIDE, haze, vg(ctx, Y, HOR + 0.2, HOR - 0.1, P.haze[0], P.haze[1])));

    // ── 울산바위: 그늘진 면 · 바위 결 · 능선의 밝은 선
    addLayer(card, 2.0, WIDE, 460, (ctx, X, Y, S) => {
      fillBelow(ctx, X, Y, WIDE, rock, vg(ctx, Y, HOR + 0.36, HOR - 0.12, P.far[0], P.far[1]));
      ctx.save(); ctx.beginPath(); ctx.moveTo(X(WIDE[0]), Y(WIDE[2])); trace(ctx, X, Y, WIDE[0], WIDE[1], rock); ctx.lineTo(X(WIDE[1]), Y(WIDE[2])); ctx.closePath(); ctx.clip();
      ctx.fillStyle = P.far[1];
      for (const [c, h, w] of BUMPS) { ctx.globalAlpha = 0.5; poly(ctx, X, Y, [[c, rock(c) + 0.01], [c + w * 0.85, HOR + 0.04], [c + w * 0.12, HOR + 0.02]]); ctx.fill(); }
      ctx.strokeStyle = P.far[1]; ctx.lineWidth = S(0.0035);
      for (const [c, h, w] of BUMPS) for (const s of [-0.75, -0.45, -0.2, 0.25, 0.55]) {
        ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(X(c + w * s * 0.25), Y(rock(c + w * s * 0.25) - 0.01)); ctx.lineTo(X(c + w * s), Y(HOR + 0.03 + h * 0.12)); ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 0.85; ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.004); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], rock); ctx.stroke(); ctx.globalAlpha = 1;
    });

    // ── 가운데 산: 등고선 줄 + 나무
    addLayer(card, 1.5, WIDE, 460, (ctx, X, Y, S) => {
      pines(ctx, X, Y, S, rnd, WIDE, hills, P.tree);
      fillBelow(ctx, X, Y, WIDE, hills, vg(ctx, Y, HOR + 0.14, HOR - 0.2, P.mid[0], P.mid[1]));
      ctx.strokeStyle = P.mid[0]; ctx.lineWidth = S(0.003);
      for (let j = 1; j <= 5; j++) { ctx.globalAlpha = 0.5 - j * 0.07; ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], x => hills(x + j * 0.02) - j * 0.026); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
    // ── 양옆의 가까운 언덕(화면을 감싼다)
    addLayer(card, 1.3, WIDE, 460, (ctx, X, Y, S) => { pines(ctx, X, Y, S, rnd, WIDE, sides, P.tree); fillBelow(ctx, X, Y, WIDE, sides, vg(ctx, Y, HOR + 0.12, HOR - 0.15, P.side[0], P.side[1])); });

    // ── 항구: 건물과 창 · 전망탑 · 아치 다리 · 방파제 · 등대
    const base = HOR - 0.035, wc = [-0.2, HOR + 0.135, 0.125], lx = 0.27, lh = 0.2;
    addLayer(card, 1.15, WIDE, 540, (ctx, X, Y, S) => {
      for (let i = 0; i < 34; i++) {
        const x = -1.6 + rnd() * 3.2, w = 0.03 + rnd() * 0.055, h = 0.02 + rnd() * 0.06;
        ctx.globalAlpha = 1; ctx.fillStyle = P.land; ctx.fillRect(X(x), Y(base + h), S(w), S(h + 0.01));
        if (rnd() < 0.4) ctx.fillRect(X(x + w * 0.3), Y(base + h + 0.012), S(w * 0.25), S(0.012));          // 옥상 구조물
        ctx.fillStyle = P.win;
        for (let yy = base + 0.008; yy < base + h - 0.008; yy += 0.011) for (let xx = x + 0.006; xx < x + w - 0.008; xx += 0.01) { if (rnd() < (P.night ? 0.55 : 0.75)) { ctx.globalAlpha = P.night ? 0.5 + rnd() * 0.5 : 0.35; ctx.fillRect(X(xx), Y(yy + 0.005), S(0.005), S(0.005)); } }
      }
      ctx.globalAlpha = 1; ctx.fillStyle = P.land;
      // 전망탑
      ctx.fillRect(X(0.02), Y(base + 0.115), S(0.011), S(0.12));
      ctx.beginPath(); ctx.ellipse(X(0.0255), Y(base + 0.118), S(0.021), S(0.008), 0, 0, TAU); ctx.fill();
      ctx.fillRect(X(0.0245), Y(base + 0.15), S(0.002), S(0.035));
      // 아치 다리
      const dk = base + 0.022;
      ctx.strokeStyle = P.bridge; ctx.lineWidth = S(0.006);
      ctx.beginPath(); ctx.moveTo(X(0.4), Y(dk)); ctx.lineTo(X(0.84), Y(dk)); ctx.stroke();
      const arch = x => dk + 0.062 * (1 - ((x - 0.62) / 0.15) ** 2);
      ctx.beginPath(); for (let x = 0.47; x <= 0.7701; x += 0.005) ctx.lineTo(X(x), Y(arch(x))); ctx.stroke();
      ctx.lineWidth = S(0.002); for (let x = 0.49; x < 0.76; x += 0.02) { ctx.beginPath(); ctx.moveTo(X(x), Y(dk)); ctx.lineTo(X(x), Y(arch(x))); ctx.stroke(); }
      ctx.fillStyle = P.land; for (const x of [0.47, 0.77]) ctx.fillRect(X(x - 0.006), Y(dk), S(0.012), S(0.03));
      // 땅 · 방파제(작은 삼각 블록)
      fillBelow(ctx, X, Y, WIDE, x => base + 0.008 * Math.sin(x * 9), P.land);
      for (let x = 0.2; x < 1.25; x += 0.014) { poly(ctx, X, Y, [[x, base], [x + 0.007, base + 0.009 + rnd() * 0.005], [x + 0.014, base]]); ctx.fill(); }
      // 대관람차 다리
      ctx.strokeStyle = P.land; ctx.lineWidth = S(0.008);
      ctx.beginPath(); ctx.moveTo(X(wc[0] - 0.075), Y(base)); ctx.lineTo(X(wc[0]), Y(wc[1])); ctx.lineTo(X(wc[0] + 0.075), Y(base)); ctx.stroke();
      ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.moveTo(X(wc[0] - 0.05), Y(base + 0.055)); ctx.lineTo(X(wc[0] + 0.05), Y(base + 0.055)); ctx.moveTo(X(wc[0] - 0.025), Y(base + 0.11)); ctx.lineTo(X(wc[0] + 0.025), Y(base + 0.11)); ctx.stroke();
      // 등대(줄무늬 몸통 · 난간 · 등실 · 지붕)
      const tower = (x, h, wB, wT) => {
        ctx.save(); poly(ctx, X, Y, [[x - wB, base], [x - wT, base + h * 0.74], [x + wT, base + h * 0.74], [x + wB, base]]); ctx.fillStyle = P.lhA; ctx.fill(); ctx.clip();
        ctx.fillStyle = P.lhB; for (const k of [0.12, 0.42]) ctx.fillRect(X(x - wB), Y(base + h * (k + 0.16)), S(wB * 2), S(h * 0.16));
        ctx.fillStyle = 'rgba(0,0,30,0.22)'; ctx.fillRect(X(x + wT * 0.2), Y(base + h), S(wB), S(h));      // 그늘진 쪽
        ctx.restore();
        ctx.fillStyle = P.land; ctx.fillRect(X(x - wB * 1.05), Y(base + h * 0.79), S(wB * 2.1), S(0.007));
        ctx.fillRect(X(x - wT * 0.9), Y(base + h * 0.93), S(wT * 1.8), S(h * 0.15));
        poly(ctx, X, Y, [[x - wT * 1.2, base + h * 0.93], [x, base + h * 1.02], [x + wT * 1.2, base + h * 0.93]]); ctx.fill();
        ctx.fillStyle = P.lights[0]; ctx.shadowColor = P.lights[0]; ctx.shadowBlur = S(P.night ? 0.04 : 0.012);
        ctx.fillRect(X(x - wT * 0.55), Y(base + h * 0.905), S(wT * 1.1), S(h * 0.085)); ctx.shadowBlur = 0;
      };
      tower(lx, lh, 0.026, 0.016); tower(0.98, 0.1, 0.014, 0.009);
      if (P.night) { for (let i = 0; i < 16; i++) { ctx.fillStyle = P.lights[i % 3]; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = S(0.012); disc(ctx, X, Y, S, 0.41 + i * 0.028, dk + 0.006, 0.0035); ctx.fill(); } ctx.shadowBlur = 0; }
    });
    // 대관람차 바퀴(따로 돌아간다)
    card.wheel = addLayer(card, 1.15, [wc[0] - 0.16, wc[0] + 0.16, wc[1] - 0.16, wc[1] + 0.16], 1400, (ctx, X, Y, S) => {
      const [cx, cy, r] = wc; ctx.strokeStyle = P.land;
      ctx.lineWidth = S(0.007); disc(ctx, X, Y, S, cx, cy, r); ctx.stroke();
      ctx.lineWidth = S(0.003); disc(ctx, X, Y, S, cx, cy, r * 0.84); ctx.stroke(); disc(ctx, X, Y, S, cx, cy, r * 0.3); ctx.stroke();
      ctx.lineWidth = S(0.002); ctx.beginPath();
      for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, rr2 = i % 2 ? r * 0.84 : r; ctx.lineTo(X(cx + Math.cos(a) * rr2), Y(cy + Math.sin(a) * rr2)); }
      ctx.stroke();
      ctx.lineWidth = S(0.0026);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; ctx.beginPath(); ctx.moveTo(X(cx), Y(cy)); ctx.lineTo(X(cx + Math.cos(a) * r), Y(cy + Math.sin(a) * r)); ctx.stroke(); }
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        ctx.fillStyle = P.land; disc(ctx, X, Y, S, x, y, 0.0145); ctx.fill();
        ctx.fillStyle = P.lights[i % P.lights.length]; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = P.night ? S(0.02) : 0;
        disc(ctx, X, Y, S, x, y, 0.0105); ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; disc(ctx, X, Y, S, x - 0.003, y + 0.003, 0.0035); ctx.fill();
      }
      ctx.fillStyle = P.land; disc(ctx, X, Y, S, cx, cy, 0.016); ctx.fill();
      ctx.fillStyle = P.lights[0]; disc(ctx, X, Y, S, cx, cy, 0.007); ctx.fill();
    });
    // 등대 불빛(숨 쉬듯 밝아졌다 어두워진다)
    const lamp = [lx, base + lh * 0.95];
    card.lamp = addLayer(card, 1.14, [lamp[0] - 0.13, lamp[0] + 0.13, lamp[1] - 0.13, lamp[1] + 0.13], 300, (ctx, X, Y, S) => {
      const g = ctx.createRadialGradient(X(lamp[0]), Y(lamp[1]), 0, X(lamp[0]), Y(lamp[1]), S(0.13));
      g.addColorStop(0, 'rgba(255,240,170,0.95)'); g.addColorStop(0.25, 'rgba(255,225,140,0.4)'); g.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S(0.26), S(0.26));
    }, { add: true });

    // ── 수평선의 고깃배들
    addLayer(card, 1.0, WIDE, 520, (ctx, X, Y, S) => {
      for (let i = 0; i < 9; i++) {
        const x = -1.5 + i * 0.36 + rnd() * 0.2, y = HOR - 0.064, w = 0.02 + rnd() * 0.014;
        ctx.shadowBlur = 0; ctx.fillStyle = P.boat; poly(ctx, X, Y, [[x - w, y + 0.009], [x + w * 1.1, y + 0.009], [x + w * 0.8, y - 0.004], [x - w * 0.85, y - 0.004]]); ctx.fill();
        ctx.fillRect(X(x - w * 0.3), Y(y + 0.02), S(w * 0.6), S(0.012));
        ctx.fillRect(X(x + w * 0.35), Y(y + 0.04), S(0.002), S(0.032));
        ctx.fillStyle = P.lights[i % 3]; poly(ctx, X, Y, [[x + w * 0.35 + 0.002, y + 0.04], [x + w * 0.35 + 0.016, y + 0.035], [x + w * 0.35 + 0.002, y + 0.03]]); ctx.fill();
        if (P.night) { ctx.fillStyle = '#eafff2'; ctx.shadowColor = '#9dffd0'; ctx.shadowBlur = S(0.03); for (let j = 0; j < 3; j++) { disc(ctx, X, Y, S, x - w * 0.6 + j * w * 0.6, y + 0.026, 0.004); ctx.fill(); } }
      }
      ctx.shadowBlur = 0;
    });

    // ── 파도 네 겹(가까울수록 아래 · 진하게): 물마루 선 · 물거품 · 반짝임
    const top = i => HOR - 0.07 - i * 0.12;
    const wave = i => { const amp = 0.011 + i * 0.004, fq = 10 - i * 1.4, ph = i * 1.9; return x => top(i) + amp * Math.sin(x * fq + ph) + amp * 0.35 * Math.sin(x * fq * 2.3 + ph * 2); };
    const waveLayer = (i, d) => addLayer(card, d, WIDE, 500, (ctx, X, Y, S) => {
      const f = wave(i);
      fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, top(i) + 0.03, top(i) - 0.3, P.wave[i][0], P.wave[i][1]));
      ctx.strokeStyle = P.crest;
      for (let j = 0; j < 7; j++) {
        ctx.globalAlpha = [0.95, 0.4, 0.28, 0.2, 0.15, 0.11, 0.08][j]; ctx.lineWidth = S(j ? 0.003 : 0.006);
        if (j > 3) ctx.setLineDash([S(0.05 + j * 0.01), S(0.03)]);
        ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], x => f(x + j * 0.05) - j * 0.024 - (j ? 0.004 : 0.002)); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.fillStyle = P.crest;
      for (let x = WIDE[0]; x < WIDE[1]; x += 0.012 + rnd() * 0.03) { ctx.globalAlpha = 0.5 + rnd() * 0.5; disc(ctx, X, Y, S, x, f(x) + 0.002 + rnd() * 0.006, 0.002 + rnd() * 0.004); ctx.fill(); }
      ctx.fillStyle = '#ffffff';
      for (let n = 0; n < 16; n++) { const x = WIDE[0] + rnd() * 3.8; ctx.globalAlpha = 0.6 + rnd() * 0.4; spark4(ctx, X(x), Y(f(x) - 0.02 - rnd() * 0.07), S(0.006 + rnd() * 0.01)); }
      if (P.night) { ctx.strokeStyle = '#fdf6c8'; for (let n = 0; n < 30; n++) { ctx.globalAlpha = 0.25 + rnd() * 0.5; ctx.lineWidth = S(0.004); const x = P.orb.x + (rnd() - 0.5) * 0.36, y = top(i) - 0.02 - rnd() * 0.1, w = 0.012 + rnd() * 0.03; ctx.beginPath(); ctx.moveTo(X(x - w), Y(y)); ctx.lineTo(X(x + w), Y(y)); ctx.stroke(); } }
      ctx.globalAlpha = 1;
    });
    card.waves = [waveLayer(0, 0.9), waveLayer(1, 0.7)];
    // 가까운 배 한 척(파도 사이에서 출렁인다)
    const bx = 0.26, by = top(2) + 0.012;
    card.boat = addLayer(card, 0.6, [bx - 0.14, bx + 0.14, by - 0.04, by + 0.16], 1100, (ctx, X, Y, S) => {
      ctx.fillStyle = P.hull[0]; poly(ctx, X, Y, [[bx - 0.085, by + 0.036], [bx + 0.1, by + 0.036], [bx + 0.075, by], [bx - 0.07, by]]); ctx.fill();
      ctx.fillStyle = P.hull[1]; ctx.fillRect(X(bx - 0.083), Y(by + 0.026), S(0.18), S(0.007));
      ctx.fillStyle = P.hull[2]; ctx.fillRect(X(bx - 0.03), Y(by + 0.066), S(0.055), S(0.03));
      ctx.fillStyle = P.lights[0]; for (let i = 0; i < 3; i++) ctx.fillRect(X(bx - 0.024 + i * 0.016), Y(by + 0.058), S(0.009), S(0.01));
      ctx.strokeStyle = P.hull[2]; ctx.lineWidth = S(0.004);
      ctx.beginPath(); ctx.moveTo(X(bx - 0.055), Y(by + 0.036)); ctx.lineTo(X(bx - 0.055), Y(by + 0.125)); ctx.moveTo(X(bx + 0.06), Y(by + 0.036)); ctx.lineTo(X(bx + 0.06), Y(by + 0.11)); ctx.stroke();
      ctx.lineWidth = S(0.0018); ctx.beginPath(); ctx.moveTo(X(bx - 0.055), Y(by + 0.122)); ctx.quadraticCurveTo(X(bx), Y(by + 0.095), X(bx + 0.06), Y(by + 0.108)); ctx.stroke();
      for (let i = 0; i <= 6; i++) {                                    // 집어등 줄
        const t = i / 6, x = bx - 0.055 + 0.115 * t, y = by + 0.122 - 0.014 * t - 0.022 * 4 * t * (1 - t) * 0.5;
        ctx.fillStyle = P.night ? '#fffbe0' : P.lights[i % 3]; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = P.night ? S(0.022) : 0; disc(ctx, X, Y, S, x, y - 0.006, 0.0055); ctx.fill();
      }
      ctx.shadowBlur = 0; ctx.fillStyle = P.lhB; poly(ctx, X, Y, [[bx - 0.053, by + 0.125], [bx - 0.025, by + 0.117], [bx - 0.053, by + 0.108]]); ctx.fill();
    });
    card.waves.push(waveLayer(2, 0.5), waveLayer(3, 0.32));

    // ── 가장 앞: 갈매기(낮) · 큰 별빛(밤)
    card.near = addLayer(card, 0.22, [-0.7, 0.7, 0.0, 0.62], 700, (ctx, X, Y, S) => {
      if (P.night) { ctx.fillStyle = P.title; for (const [x, y, s] of [[-0.3, 0.5, 0.03], [0.22, 0.42, 0.02], [0.4, 0.56, 0.026], [-0.05, 0.3, 0.014], [-0.5, 0.25, 0.018], [0.56, 0.2, 0.016]]) { ctx.globalAlpha = 0.9; spark4(ctx, X(x), Y(y), S(s)); } ctx.globalAlpha = 1; return; }
      ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
      for (const [x, y, s] of [[0.2, 0.42, 0.034], [0.31, 0.5, 0.022], [0.06, 0.52, 0.018], [-0.36, 0.36, 0.026], [-0.25, 0.44, 0.015], [0.5, 0.3, 0.02]]) {
        ctx.lineWidth = S(s * 0.13);
        ctx.beginPath(); ctx.moveTo(X(x - s), Y(y + s * 0.1)); ctx.quadraticCurveTo(X(x - s * 0.45), Y(y + s * 0.75), X(x), Y(y)); ctx.quadraticCurveTo(X(x + s * 0.45), Y(y + s * 0.75), X(x + s), Y(y + s * 0.1)); ctx.stroke();
      }
    });

    // ── 떠다니는 빛 알갱이
    const N = 170, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const d = 0.2 + rnd() * 2.6, k = (DCAM + d) / DCAM; pos[i * 3] = (rnd() - 0.5) * 3 * k; pos[i * 3 + 1] = (HOR - 0.3 + rnd() * 1.5) * k; pos[i * 3 + 2] = -d; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dot = tex(32, 32, ctx => { const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32); });
    const pm = inner(new THREE.PointsMaterial({ size: 0.022, map: dot, color: P.dust, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, sizeAttenuation: true }), card.ref);
    card.dust = new THREE.Points(pg, pm); card.dust.renderOrder = 40; card.group.add(card.dust); card.inner.push(pm);

    // ── 유리 면의 인쇄: 틀 · 딱지 · 제목 · 아래 띠(바코드 · 등급 별 · 네모 코드)
    const GL = [-WIN_W / 2, WIN_W / 2, -WIN_H / 2, WIN_H / 2], C = P.title, D = P.sub, L = -0.415, R = 0.415;
    const glass = addLayer(card, 0.03, GL, 900, (ctx, X, Y, S) => {
      const g = ctx.createLinearGradient(0, Y(-0.42), 0, Y(-0.665)); g.addColorStop(0, 'rgba(8,6,40,0)'); g.addColorStop(0.4, 'rgba(8,6,40,0.45)'); g.addColorStop(1, 'rgba(8,6,40,0.66)');
      ctx.fillStyle = g; ctx.fillRect(0, Y(-0.42), X(0.465), S(0.25));
      ctx.shadowColor = 'rgba(0,0,20,0.45)'; ctx.shadowBlur = S(0.02); ctx.shadowOffsetY = S(0.004);
      // 가는 안쪽 틀 · 모서리 꺾쇠 · 가운데 눈금
      ctx.strokeStyle = C; ctx.globalAlpha = 0.6; ctx.lineWidth = S(0.0022); rr(ctx, X(-0.443), Y(0.643), S(0.886), S(1.286), S(0.032)); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = S(0.005);
      for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x = sx * 0.425, y = sy * 0.625; ctx.beginPath(); ctx.moveTo(X(x), Y(y - sy * 0.05)); ctx.lineTo(X(x), Y(y)); ctx.lineTo(X(x - sx * 0.05), Y(y)); ctx.stroke(); }
      ctx.lineWidth = S(0.002); ctx.globalAlpha = 0.7;
      for (let i = -8; i <= 8; i++) { const y = i * 0.05 + 0.1; ctx.beginPath(); ctx.moveTo(X(-0.443), Y(y)); ctx.lineTo(X(-0.443 + (i % 4 ? 0.008 : 0.016)), Y(y)); ctx.stroke(); }
      ctx.globalAlpha = 1;
      // 위: 알약 딱지 · 좌표 · 둥근 글자 도장
      ctx.lineWidth = S(0.003); rr(ctx, X(L + 0.03), Y(0.602), S(0.3), S(0.048), S(0.024)); ctx.stroke();
      T(ctx, 'NO.001 · CITY CARD', X(L + 0.18), Y(0.57), { family: GEO, weight: 800, size: S(0.019), ls: S(0.004), fill: C });
      T(ctx, '38.2070°N   128.5918°E', X(L + 0.035), Y(0.525), { family: GEO, weight: 700, size: S(0.016), ls: S(0.003), align: 'left', fill: D });
      T(ctx, '3D CARD', X(R - 0.03), Y(0.572), { family: GEO, weight: 800, size: S(0.024), ls: S(0.006), align: 'right', fill: C });
      ctx.globalAlpha = 0.9; ringText(ctx, 'SOKCHO·EAST SEA·GANGWON·', X(0.32), Y(0.44), S(0.058), S(0.0165), C);
      ctx.globalAlpha = 0.55; ctx.lineWidth = S(0.002); ctx.strokeStyle = C; disc(ctx, X, Y, S, 0.32, 0.44, 0.078); ctx.stroke(); disc(ctx, X, Y, S, 0.32, 0.44, 0.04); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = D; spark4(ctx, X(0.32), Y(0.44), S(0.028));
      T(ctx, 'EAST SEA COLLECTION  ·  CITY CARD SERIES  ·  SOK', X(0.432), Y(-0.02), { family: GEO, weight: 700, size: S(0.013), ls: S(0.006), rot: Math.PI / 2, fill: D });
      // 제목
      T(ctx, 'SOKCHO', X(L + 0.035), Y(-0.185), { family: GEO, weight: 800, size: S(0.04), ls: S(0.016), align: 'left', fill: D });
      block(ctx, '속초', { x: X(L + 0.03), top: Y(-0.21), h: S(0.2), align: 'left', fill: C });
      T(ctx, '동해 · 울산바위 · 대관람차', X(L + 0.035), Y(-0.455), { family: KR, weight: 700, size: S(0.022), ls: S(0.003), align: 'left', fill: D });
      // 아래 띠
      ctx.strokeStyle = C; ctx.lineWidth = S(0.0025); ctx.globalAlpha = 0.75; ctx.setLineDash([S(0.012), S(0.01)]);
      ctx.beginPath(); ctx.moveTo(X(L + 0.03), Y(-0.49)); ctx.lineTo(X(R - 0.03), Y(-0.49)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.fillStyle = C; barcode(ctx, X(L + 0.035), Y(-0.515), S(0.25), S(0.062), 4031);
      T(ctx, 'SOK-001-C  ·  2026', X(L + 0.035), Y(-0.607), { family: GEO, weight: 700, size: S(0.014), ls: S(0.004), align: 'left', fill: D });
      ctx.lineWidth = S(0.003); ctx.strokeStyle = C;
      for (let i = 0; i < 3; i++) { sparkPath(ctx, X(-0.075 + i * 0.052), Y(-0.545), S(0.02)); if (i === 0) { ctx.fillStyle = C; ctx.fill(); } else ctx.stroke(); }
      T(ctx, 'GRADE C', X(-0.023), Y(-0.6), { family: GEO, weight: 800, size: S(0.016), ls: S(0.005), fill: C });
      T(ctx, 'EAST SEA', X(0.185), Y(-0.545), { family: GEO, weight: 800, size: S(0.016), ls: S(0.004), fill: D });
      T(ctx, 'COLLECTION', X(0.185), Y(-0.575), { family: GEO, weight: 700, size: S(0.013), ls: S(0.004), fill: D });
      // 네모 코드(장식: 읽히지 않는다)
      const n = 17, sz = 0.092, qx = R - 0.03 - sz, qy = -0.515, u = sz / n, qr = rngFrom(905);
      const corner = (cx, cy) => (cx < 5 && cy < 5) || (cx >= n - 5 && cy < 5) || (cx < 5 && cy >= n - 5);
      ctx.fillStyle = C;
      for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) if (!corner(cx, cy) && qr() < 0.48) ctx.fillRect(X(qx + cx * u), Y(qy - cy * u), S(u) + 0.5, S(u) + 0.5);
      ctx.lineWidth = S(u);
      for (const [fx, fy] of [[0, 0], [n - 5, 0], [0, n - 5]]) { ctx.strokeRect(X(qx + (fx + 0.5) * u), Y(qy - (fy + 0.5) * u), S(u * 4), S(u * 4)); ctx.fillRect(X(qx + (fx + 1.75) * u), Y(qy - (fy + 1.75) * u), S(u * 1.5), S(u * 1.5)); }
    });
    glass.renderOrder = 50;

    // ── 유리의 빛 띠(기울기에 따라 미끄러진다): 분홍 · 흰빛 · 하늘색
    card.sheen = addLayer(card, 0.004, [-1.5, 1.5, -0.7, 0.7], 160, (ctx, X, Y, S) => {
      ctx.translate(X(0), Y(0)); ctx.rotate(-0.42);
      for (const [dx, w, cols] of [[0, 0.34, ['rgba(255,120,200,0.10)', 'rgba(255,255,255,0.17)', 'rgba(120,220,255,0.10)']], [0.55, 0.12, ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']]]) {
        const g = ctx.createLinearGradient(S(dx - w), 0, S(dx + w), 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, cols[0]); g.addColorStop(0.5, cols[1]); g.addColorStop(0.7, cols[2]); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(S(dx - w), -S(2), S(w * 2), S(4));
      }
    }, { add: true });
    card.sheen.renderOrder = 51;
  };
}
