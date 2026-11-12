// 축제 카드 3D(11/12 대표: 진해 벚꽃 · 부산 바다 불꽃 · 보령 머드 · 함평 나비꽃 · 안동 탈춤 · 평창 눈꽃 · 무주 반딧불 · 강릉 커피 — 8종, 수집에).
// 맛집 카드와 같은 엔진 · 같은 인쇄 틀(FESTIVAL CARD 시리즈). 뒤 = 그 지역 풍경(도시 카드 장면이 있으면 그대로), 앞 = 축제의 주인공.
// 그림 규칙: 방사형 빛살 금지(불꽃은 점 고리 + 늘어지는 버들 꼬리) · 밝은 바탕 빨간 원 금지 · 상표 · 행사 로고 없음.
import { rngFrom, rr, spark4 } from '../city-card2/draw.js';
import { TAU, HOR, WIDE, G, vg, trace, fillBelow, poly, disc, pines, hanokRoof, pineTree, hazeLayer, ridgeLayer, hillsLayer, sidesLayer, seaBand, seaLayers } from '../city-card2/deep-world.js';
import { DEEP } from '../city-card2/deep-cities.js';
import { skyLayer, orbLayer, cloudLayer, nearLayer, skyline, foodGlass } from './deep-food.js';
import { tableLayer, bowl, at, blurFill, lin, rad, ell, SQ, DISH_AT } from './dish3d.js';
import { FESTIVALS } from './festival.js';

export { FESTIVALS };
const NIGHT_BACK = { paper: '#0d0e13', ink: '#c9cddd', dark: true };
const fromCity = (id, pi, extra = {}) => ({ pal: { ...DEEP[id].pals[pi], ...extra }, layers: DEEP[id].layers });

// ── 공통 도구
function blossomTree(ctx, X, Y, S, rnd, x, base, h, P) {                  // 벚나무: 굽은 줄기 + 분홍 꽃구름(겹친 덩어리 · 밝은 윗면)
  ctx.strokeStyle = P.trunk; ctx.lineCap = 'round'; ctx.lineWidth = S(h * 0.07);
  ctx.beginPath(); ctx.moveTo(X(x), Y(base)); ctx.quadraticCurveTo(X(x - h * 0.08), Y(base + h * 0.5), X(x + h * 0.05), Y(base + h * 0.8)); ctx.stroke();
  ctx.lineWidth = S(h * 0.03); for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(X(x - h * 0.02), Y(base + h * 0.55)); ctx.quadraticCurveTo(X(x + s * h * 0.25), Y(base + h * 0.7), X(x + s * h * 0.42), Y(base + h * 0.78)); ctx.stroke(); }
  const [c0, c1, c2, c3] = P.blossom;
  for (let k = 0; k < 16; k++) { const a = rnd() * TAU, d = Math.sqrt(rnd()), cx = x + Math.cos(a) * h * 0.48 * d, cy = base + h * 0.82 + Math.sin(a) * h * 0.22 * d, r = h * (0.12 + rnd() * 0.1);
    ctx.fillStyle = k % 3 ? c1 : c2; disc(ctx, X, Y, S, cx, cy, r); ctx.fill(); ctx.fillStyle = c0; disc(ctx, X, Y, S, cx - r * 0.2, cy + r * 0.25, r * 0.7); ctx.fill(); }
  ctx.fillStyle = c3; for (let k = 0; k < 40; k++) { const a = rnd() * TAU, d = Math.sqrt(rnd()); disc(ctx, X, Y, S, x + Math.cos(a) * h * 0.5 * d, base + h * 0.86 + Math.sin(a) * h * 0.24 * d, h * 0.012); ctx.fill(); }
}
function flower5(ctx, x, y, r, rot, petal, center) {                       // 꽃 한 송이(다섯 잎)
  ctx.fillStyle = petal; for (let i = 0; i < 5; i++) { const a = rot + i / 5 * TAU; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.36, a, 0, TAU); ctx.fill(); }
  ctx.fillStyle = center; ctx.beginPath(); ctx.arc(x, y, r * 0.2, 0, TAU); ctx.fill();
}
const flutter = (m, t, i, sp = 9) => { m.scale.x = 0.55 + 0.45 * Math.abs(Math.sin(t * sp + i)); m.position.y = m.userData.y + Math.sin(t * 1.3 + i) * 0.012; };

// ───────────────────────── 진해 벚꽃: 개울 따라 벚나무 터널 · 작은 다리 · 앞을 가린 꽃가지 ─────────────────────────
const JINHAE = {
  pal: { name: '벚꽃 낮', seed: 231, frame: 0xf6eaf2, title: '#ffffff', sub: '#ffeef6', glint: '#ffffff',
    sky: [[0, '#5a7ee0'], [0.45, '#a8c4f4'], [0.8, '#ffd6e6'], [1, '#fff0f4']], orb: { x: 0.3, y: 0.34, r: 0.06, color: '#fffbf0', g0: 'rgba(255,240,230,0.85)', g1: 'rgba(255,200,220,0)' },
    band: '#fff4f8', cloud: '#ffffff', haze: ['#d8c8ec', '#b8a8dc'], far: ['#a89cd8', '#8478c0'], rim: '#ffffff', mid: ['#8aa898', '#5e8070'], tree: '#4e6e60', side: ['#7a9a88', '#56786a'],
    land: '#9a8ab8', win: '#fff4e0', blossom: ['#ffe2ee', '#ffc2da', '#ff9cc4', '#ffffff'], trunk: '#5a3a48', water: ['#d4e8fa', '#94b8e4'], bridge: '#fffaf6', dust: 0xffd8ea, back: { paper: '#f6eef2', ink: '#3a2a40' } },
  layers: (P, rnd) => [
    hazeLayer(P, x => HOR + 0.06 + 0.04 * Math.sin(x * 2.4 + 1)), ridgeLayer(P, x => HOR + 0.02 + 0.08 * G(x, -0.8, 0.5) + 0.1 * G(x, 0.9, 0.4) + 0.01 * Math.sin(x * 8)),
    { d: 1.6, ext: [-1.9, 1.9, HOR - 0.05, HOR + 0.2], ppu: 700, draw: (ctx, X, Y, S) => skyline(ctx, X, Y, S, P, rnd, -1.9, 1.9, HOR - 0.01, 0.03) },
    { d: 1.25, ext: [-1.9, 1.9, HOR - 0.2, HOR + 0.35], ppu: 760, draw: (ctx, X, Y, S) => {   // 개울 · 둑 · 벚나무 줄 · 아치 다리
      ctx.fillStyle = vg(ctx, Y, HOR, HOR - 0.12, P.side[0], P.side[1]); ctx.fillRect(0, Y(HOR), X(1.9), S(0.2));
      ctx.fillStyle = vg(ctx, Y, HOR - 0.01, HOR - 0.2, P.water[0], P.water[1]);
      ctx.beginPath(); ctx.moveTo(X(-0.02), Y(HOR)); ctx.bezierCurveTo(X(-0.06), Y(HOR - 0.06), X(0.08), Y(HOR - 0.12), X(-0.1), Y(HOR - 0.2)); ctx.lineTo(X(0.12), Y(HOR - 0.2)); ctx.bezierCurveTo(X(0.18), Y(HOR - 0.12), X(0.02), Y(HOR - 0.06), X(0.02), Y(HOR)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.5; ctx.lineWidth = S(0.002); for (let i = 0; i < 18; i++) { const y = HOR - 0.02 - rnd() * 0.16, x = -0.04 + (HOR - y) * 0.3 + (rnd() - 0.5) * 0.04; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x + 0.012), Y(y)); ctx.stroke(); } ctx.globalAlpha = 1;
      ctx.strokeStyle = P.bridge; ctx.lineWidth = S(0.006); ctx.beginPath(); ctx.moveTo(X(-0.12), Y(HOR - 0.045)); ctx.quadraticCurveTo(X(0), Y(HOR + 0.01), X(0.12), Y(HOR - 0.045)); ctx.stroke();
      ctx.lineWidth = S(0.002); for (let i = -4; i <= 4; i++) { const x = i * 0.025, y = HOR - 0.045 + 0.055 * (1 - (x / 0.12) ** 2) * 0.55; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x), Y(y + 0.02)); ctx.stroke(); }
      for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { const t = k / 7, x = s * (0.07 + t * 0.55), base = HOR - 0.004 - t * 0.1, h = 0.08 + t * 0.2; blossomTree(ctx, X, Y, S, rnd, x, base, h, P); }
    } },
    { d: 0.6, ext: [-0.9, 0.9, -0.5, 0.5], ppu: 760, draw: (ctx, X, Y, S) => { for (const [x, h] of [[-0.56, 0.56], [0.58, 0.5]]) blossomTree(ctx, X, Y, S, rnd, x, -0.32, h, P); } },
  ],
  hero: (P, rnd) => [{ d: 0.26, ext: [-0.75, 0.75, 0.0, 0.8], ppu: 900, tick: (m, t, i) => { m.rotation.z = Math.sin(t * 0.7 + i) * 0.008; }, draw: (ctx, X, Y, S) => {   // 위를 가린 꽃가지(다섯 잎 꽃 송이)
    ctx.strokeStyle = P.trunk; ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1, w] of [[-0.75, 0.62, -0.05, 0.5, 0.016], [-0.35, 0.58, -0.3, 0.38, 0.008], [0.75, 0.7, 0.12, 0.6, 0.014], [0.4, 0.66, 0.36, 0.48, 0.007]]) { ctx.lineWidth = S(w); ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.quadraticCurveTo(X((x0 + x1) / 2), Y(Math.max(y0, y1) + 0.04), X(x1), Y(y1)); ctx.stroke(); }
    for (let k = 0; k < 120; k++) { const side = k % 2 ? -1 : 1, t = rnd(), x = side < 0 ? -0.75 + t * 0.72 : 0.75 - t * 0.66, y = (side < 0 ? 0.62 - t * 0.12 : 0.7 - t * 0.1) + (rnd() - 0.5) * 0.1, r = S(0.012 + rnd() * 0.012);
      flower5(ctx, X(x), Y(y), r, rnd() * TAU, P.blossom[k % 3], '#ff6fa0'); }
  } }],
  float: { n: 140, size: 0.035, color: 0xffcfe2, v: [0.015, 0.04], sway: 0.06, opacity: 0.9 },
};

// ───────────────────────── 부산 바다 불꽃: 밤바다 현수교 위 불꽃 · 바닷가 사람들 ─────────────────────────
function firework(ctx, X, Y, S, cx, cy, r, col, rnd) {                    // 점 고리 + 아래로 늘어지는 버들 꼬리(빛살 X)
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(X(cx), Y(cy), 0, X(cx), Y(cy), S(r * 1.4)); g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00'); ctx.fillStyle = g; ctx.fillRect(X(cx - r * 1.4), Y(cy + r * 1.4), S(r * 2.8), S(r * 2.8));
  for (let ring = 0; ring < 4; ring++) { const rr2 = r * (0.3 + ring * 0.24), n = 12 + ring * 8; for (let k = 0; k < n; k++) { const a = k / n * TAU + ring * 0.13; ctx.fillStyle = ring === 3 ? '#ffffff' : col; ctx.globalAlpha = 0.9 - ring * 0.12; ctx.beginPath(); ctx.arc(X(cx + Math.cos(a) * rr2), Y(cy + Math.sin(a) * rr2 - ring * ring * 0.002), S(0.0045 - ring * 0.0006), 0, TAU); ctx.fill(); } }
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, x0 = cx + Math.cos(a) * r, y0 = cy + Math.sin(a) * r; ctx.globalAlpha = 0.5; ctx.lineWidth = S(0.0022); ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.quadraticCurveTo(X(x0 + Math.cos(a) * r * 0.15), Y(y0 - r * 0.3), X(x0 + Math.cos(a) * r * 0.2), Y(y0 - r * (0.6 + rnd() * 0.3))); ctx.stroke(); }
  ctx.restore();
}
const FIREWORKS = {
  ...fromCity('busan', 1),
  extra: (P, rnd) => [
    { d: 2.55, ext: [-1.2, 1.2, HOR + 0.1, 1.0], ppu: 520, add: true, tick: (m, t, i) => { m.material.opacity = 0.7 + 0.3 * Math.abs(Math.sin(t * 1.6 + i)); }, draw: (ctx, X, Y, S) => {
      for (const [x, y, r, c] of [[-0.25, 0.42, 0.2, '#ffd166'], [0.22, 0.52, 0.17, '#8fe9ff'], [0.02, 0.28, 0.13, '#ff9ecb'], [0.5, 0.3, 0.12, '#c8ff8a'], [-0.55, 0.26, 0.11, '#cdb8ff']]) firework(ctx, X, Y, S, x, y, r, c, rnd);
    } },
    { d: 0.32, ext: [-0.8, 0.8, -0.9, -0.05], ppu: 700, draw: (ctx, X, Y, S) => {   // 바닷가에 선 사람들(뒷모습 실루엣) · 휴대폰 불빛
      ctx.fillStyle = '#05061a';
      ctx.fillRect(0, Y(-0.33), X(0.8), S(0.6));
      for (let i = 0; i < 34; i++) { const x = -0.78 + i * 0.047 + (rnd() - 0.5) * 0.015, h = 0.06 + rnd() * 0.025, w = 0.016 + rnd() * 0.005, y = -0.33 - (i % 2) * 0.012;
        ctx.beginPath(); ctx.ellipse(X(x), Y(y + h), S(w * 0.5), S(w * 0.58), 0, 0, TAU); ctx.fill(); rr(ctx, X(x - w * 0.9), Y(y + h - w * 0.4), S(w * 1.8), S(0.5), S(w * 0.6)); ctx.fill();
        if (rnd() < 0.25) { ctx.fillStyle = '#e8f4ff'; rr(ctx, X(x + w * 0.4), Y(y + h + 0.02), S(0.008), S(0.014), S(0.002)); ctx.fill(); ctx.fillStyle = '#05061a'; } }
    } },
  ],
  float: { n: 90, size: 0.026, color: 0xffe2a0, v: [0.03, 0.07], sway: 0.01, opacity: 0.8, add: true },
};

// ───────────────────────── 보령 머드: 서해 노을 해변 · 깃발 줄 · 바람 미끄럼틀 · 앞의 진흙 웅덩이 ─────────────────────────
const MUD = {
  pal: { ...DEEP.kkotji.pals[0], name: '해변 노을', seed: 233, mid: ['#c08a5a', '#8a5a36'], tree: '#5a3a2a', side: ['#d8b07a', '#a87a4a'],
    sand: ['#f2d4a4', '#c89a64'], mud: ['#6a4428', '#3a2414', '#8a5e3a'], flags: ['#ff5a6a', '#ffd23f', '#3fb4ff', '#5ad67a', '#ffffff'], slide: ['#ffd23f', '#ff6a8a', '#3fb4ff'] },
  layers: (P, rnd) => [
    hazeLayer(P, x => HOR + 0.03 + 0.04 * G(x, 1.0, 0.5)), seaBand(P, rnd),
    { d: 1.2, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => { ctx.fillStyle = vg(ctx, Y, HOR - 0.03, HOR - 0.3, P.sand[0], P.sand[1]); ctx.fillRect(0, Y(HOR - 0.03), X(WIDE[1]), S(0.5));
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = S(0.003); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], x => HOR - 0.03 + 0.004 * Math.sin(x * 14)); ctx.stroke(); } },
    { d: 0.95, ext: [-1.2, 1.2, HOR - 0.12, HOR + 0.4], ppu: 700, draw: (ctx, X, Y, S) => {   // 바람 미끄럼틀(줄무늬 아치) · 깃발 줄
      const sx = 0.42, sb = HOR - 0.06; for (let k = 0; k < 3; k++) { ctx.strokeStyle = P.slide[k]; ctx.lineWidth = S(0.022); ctx.beginPath(); ctx.ellipse(X(sx), Y(sb), S(0.2 - k * 0.022), S(0.2 - k * 0.022), 0, Math.PI, 0); ctx.stroke(); }
      ctx.fillStyle = P.slide[0]; ctx.fillRect(X(sx - 0.24), Y(sb + 0.005), S(0.48), S(0.02));
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S(0.0015); ctx.beginPath(); ctx.moveTo(X(-1.1), Y(HOR + 0.28)); ctx.quadraticCurveTo(X(-0.3), Y(HOR + 0.18), X(0.2), Y(HOR + 0.3)); ctx.quadraticCurveTo(X(0.7), Y(HOR + 0.2), X(1.2), Y(HOR + 0.3)); ctx.stroke();
      for (let i = 0; i < 40; i++) { const x = -1.08 + i * 0.058, y = x < 0.2 ? HOR + 0.28 - 0.1 * (1 - ((x + 0.45) / 0.65) ** 2) : HOR + 0.3 - 0.1 * (1 - ((x - 0.7) / 0.5) ** 2); ctx.fillStyle = P.flags[i % P.flags.length]; poly(ctx, X, Y, [[x - 0.015, y], [x + 0.015, y], [x, y - 0.035]]); ctx.fill(); }
    } },
  ],
  hero: (P, rnd) => [{ d: 0.3, ext: [-0.8, 0.8, -0.9, 0.1], ppu: 800, draw: (ctx, X, Y, S) => {   // 진흙 웅덩이: 윤기 · 물결 · 튀어 오른 방울(둥근 덩이가 포물선으로)
    ctx.fillStyle = vg(ctx, Y, -0.1, -0.9, P.sand[1], '#6a4a2a'); ctx.fillRect(0, Y(-0.1), X(0.8), S(0.8));
    ctx.beginPath(); ctx.ellipse(X(0.05), Y(-0.24), S(0.46), S(0.12), 0, 0, TAU); ctx.fillStyle = lin(ctx, 0, Y(-0.12), 0, Y(-0.36), [[0, P.mud[2]], [0.5, P.mud[0]], [1, P.mud[1]]]); ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,200,0.45)'; ctx.lineWidth = S(0.003); for (const k of [0.3, 0.55, 0.8]) { ctx.beginPath(); ctx.ellipse(X(0.08), Y(-0.23), S(0.4 * k), S(0.1 * k), 0, 3.4, 6.0); ctx.stroke(); }
    blurFill({ ctx, S }, S(0.01), 0.5, () => { ctx.beginPath(); ctx.ellipse(X(-0.1), Y(-0.17), S(0.18), S(0.018), 0, 0, TAU); }, '#ffe8d0');
    ctx.fillStyle = lin(ctx, 0, Y(-0.12), 0, Y(-0.22), [[0, P.mud[2]], [1, P.mud[0]]]); ctx.beginPath(); ctx.moveTo(X(-0.02), Y(-0.21)); ctx.quadraticCurveTo(X(0.0), Y(-0.08), X(0.04), Y(-0.06)); ctx.quadraticCurveTo(X(0.08), Y(-0.08), X(0.1), Y(-0.21)); ctx.fill();   // 가운데 솟은 진흙 기둥
    for (let i = 0; i < 30; i++) { const a = rnd() * Math.PI, rr0 = 0.1 + rnd() * 0.1, x = 0.04 + Math.cos(a) * rr0 * 1.3, y = -0.2 + Math.sin(a) * rr0 * 0.6 + rnd() * 0.04, r = 0.005 + rnd() * 0.01;
      ctx.fillStyle = rad(ctx, X(x - r * 0.3), Y(y + r * 0.3), 0, S(r * 1.2), [[0, P.mud[2]], [0.7, P.mud[0]], [1, P.mud[1]]]); ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(r), S(r * 1.15), 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,220,0.7)'; ctx.beginPath(); ctx.arc(X(x - r * 0.35), Y(y + r * 0.4), S(r * 0.25), 0, TAU); ctx.fill(); }
  } }],
  float: { n: 50, size: 0.02, color: 0xfff0d8, v: [0.004, 0.012], sway: 0.03, opacity: 0.5, add: true },
};

// ───────────────────────── 함평 나비꽃: 꽃밭 줄(원근) · 큰 나비 셋(날갯짓) ─────────────────────────
function butterfly(ctx, X, Y, S, x, y, s, rot, cols) {
  ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(rot); const w = S(s);
  const wing = (sx, up) => { ctx.beginPath(); if (up) { ctx.moveTo(0, 0); ctx.bezierCurveTo(sx * w * 0.6, -w * 1.25, sx * w * 1.45, -w * 0.95, sx * w * 1.2, -w * 0.15); ctx.bezierCurveTo(sx * w * 1.0, w * 0.08, sx * w * 0.4, w * 0.05, 0, 0); } else { ctx.moveTo(0, w * 0.05); ctx.bezierCurveTo(sx * w * 0.9, w * 0.1, sx * w * 1.0, w * 0.75, sx * w * 0.45, w * 0.85); ctx.bezierCurveTo(sx * w * 0.2, w * 0.9, sx * w * 0.05, w * 0.5, 0, w * 0.1); } };
  for (const sx of [-1, 1]) for (const up of [true, false]) {
    wing(sx, up); ctx.fillStyle = lin(ctx, 0, -w, sx * w * 1.3, w * 0.6, [[0, cols[0]], [0.6, cols[1]], [1, cols[2]]]); ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = cols[3]; ctx.lineWidth = Math.max(1, w * 0.07); ctx.stroke();
    ctx.fillStyle = '#ffffff'; for (const [a, b, r] of up ? [[0.95, -0.75, 0.1], [1.15, -0.45, 0.08], [0.6, -0.95, 0.07]] : [[0.6, 0.62, 0.08]]) { ctx.beginPath(); ctx.arc(sx * w * a, w * b, w * r, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(1, w * 0.02); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sx * w * (0.5 + k * 0.22), up ? -w * (0.9 - k * 0.22) : w * (0.3 + k * 0.15)); ctx.stroke(); }
    ctx.restore();
  }
  ctx.fillStyle = cols[3]; ctx.beginPath(); ctx.ellipse(0, w * 0.15, w * 0.07, w * 0.42, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = cols[3]; ctx.lineWidth = Math.max(1, w * 0.03); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -w * 0.2); ctx.quadraticCurveTo(sx * w * 0.15, -w * 0.55, sx * w * 0.25, -w * 0.62); ctx.stroke(); }
  ctx.restore();
}
const BUTTERFLY = {
  pal: { ...DEEP.boseong.pals[0], name: '꽃밭 아침', seed: 235, side: ['#7aba6a', '#4e8a4a'], mid: ['#8ac07a', '#5a9a5a'], tree: '#3e6a3e', rows: ['#ffd84a', '#ff8ac0', '#c8a0ff', '#ffffff', '#ff6a6a', '#8ae0ff'] },
  layers: (P, rnd) => [
    hazeLayer(P, x => HOR + 0.06 + 0.04 * Math.sin(x * 2 + 1)), ridgeLayer(P, x => HOR + 0.03 + 0.07 * G(x, -0.7, 0.5) + 0.06 * G(x, 0.8, 0.5) + 0.01 * Math.sin(x * 9)),
    hillsLayer(P, rnd, x => HOR - 0.005 + 0.025 * Math.sin(x * 3 + 2), 1.6),
    { d: 1.05, ext: [-1.9, 1.9, -0.9, HOR], ppu: 600, draw: (ctx, X, Y, S) => {   // 꽃밭 줄: 수평선 쪽으로 좁아지는 색 띠 + 꽃점
      for (let k = 0; k < 14; k++) { const y0 = HOR - 0.004 - 0.006 * Math.pow(k, 1.55), y1 = HOR - 0.004 - 0.006 * Math.pow(k + 1, 1.55); ctx.fillStyle = k % 2 ? '#5a9a4a' : P.rows[(k / 2 | 0) % P.rows.length]; ctx.fillRect(0, Y(y0), X(1.9), Y(y1) - Y(y0) + 1);
        if (k % 2 === 0) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.5; for (let i = 0; i < 80; i++) { disc(ctx, X, Y, S, -1.9 + rnd() * 3.8, y1 + (y0 - y1) * rnd(), 0.002 + k * 0.0004); ctx.fill(); } ctx.globalAlpha = 1; } }
    } },
  ],
  hero: (P, rnd) => [
    { d: 0.9, ext: [-0.4, 0.0, 0.0, 0.3], ppu: 700, tick: (m, t, i) => flutter(m, t, i + 1, 8), draw: (ctx, X, Y, S) => butterfly(ctx, X, Y, S, -0.2, 0.15, 0.06, -0.3, ['#ffe27a', '#ffb02a', '#e86a1a', '#2a1a10']) },
    { d: 0.5, ext: [0.05, 0.55, 0.0, 0.45], ppu: 800, tick: (m, t, i) => flutter(m, t, i + 2, 10), draw: (ctx, X, Y, S) => butterfly(ctx, X, Y, S, 0.3, 0.22, 0.07, 0.35, ['#c8f0ff', '#6ab4ff', '#3a5ad8', '#101830']) },
    { d: 0.26, ext: [-0.4, 0.4, -0.38, 0.2], ppu: 1000, tick: (m, t, i) => flutter(m, t, i, 7), draw: (ctx, X, Y, S) => {
      for (let i = 0; i < 18; i++) { const x = -0.36 + rnd() * 0.72, y = -0.36 + rnd() * 0.1; flower5(ctx, X(x), Y(y), S(0.02 + rnd() * 0.015), rnd() * TAU, P.rows[i % P.rows.length], '#ffcf3a'); }
      butterfly(ctx, X, Y, S, 0.04, -0.07, 0.14, -0.12, ['#ffd0ec', '#ff7ab8', '#b03a8a', '#2a0e20']);
    } },
  ],
  float: { n: 60, size: 0.026, color: 0xfff6c8, v: [0.003, 0.01], sway: 0.06, opacity: 0.6, add: true },
};

// ───────────────────────── 안동 탈춤: 가을 마을 · 초롱 줄 · 앞에 큰 하회탈 ─────────────────────────
function hahoe(ctx, X, Y, S, cx, cy, s) {                                  // 양반탈: 길쭉한 얼굴 · 감긴 초승달 눈 · 이마 주름 · 긴 코 · 팔자 주름 · 떨어진 턱
  const p = (x, y) => [X(cx + x * s), Y(cy + y * s)];
  const face = () => { ctx.beginPath(); ctx.moveTo(...p(-0.5, -0.32)); ctx.bezierCurveTo(...p(-0.66, 0.1), ...p(-0.7, 0.7), ...p(-0.42, 1.02)); ctx.bezierCurveTo(...p(-0.2, 1.2), ...p(0.2, 1.2), ...p(0.42, 1.02)); ctx.bezierCurveTo(...p(0.7, 0.7), ...p(0.66, 0.1), ...p(0.5, -0.32)); ctx.quadraticCurveTo(...p(0, -0.42), ...p(-0.5, -0.32)); ctx.closePath(); };
  const jaw = () => { ctx.beginPath(); ctx.moveTo(...p(-0.44, -0.42)); ctx.quadraticCurveTo(...p(0, -0.5), ...p(0.44, -0.42)); ctx.bezierCurveTo(...p(0.42, -0.78), ...p(-0.42, -0.78), ...p(-0.44, -0.42)); ctx.closePath(); };
  blurFill({ ctx, S }, S(s * 0.08), 0.5, () => { ctx.save(); ctx.translate(S(s * 0.06), S(s * 0.06)); face(); jaw(); ctx.restore(); }, '#000');
  face(); ctx.fillStyle = rad(ctx, ...p(-0.18, 0.55), 0, S(s * 1.3), [[0, '#f0dcb0'], [0.45, '#d9b67c'], [0.8, '#a8804a'], [1, '#6e4e2a']]); ctx.fill();
  ctx.strokeStyle = '#4a2e16'; ctx.lineWidth = S(s * 0.018); ctx.stroke();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const curve = (pts, w, col = '#3a2210') => { ctx.strokeStyle = col; ctx.lineWidth = S(s * w); ctx.beginPath(); ctx.moveTo(...p(...pts[0])); ctx.quadraticCurveTo(...p(...pts[1]), ...p(...pts[2])); ctx.stroke(); };
  for (const y of [0.82, 0.9, 0.97]) curve([[-0.22, y - 0.01], [0, y + 0.03], [0.22, y - 0.01]], 0.014, '#7a5430');   // 이마 주름
  for (const sx of [-1, 1]) {
    curve([[sx * 0.1, 0.62], [sx * 0.3, 0.78], [sx * 0.52, 0.64]], 0.05);                                   // 높이 올라간 눈썹
    ctx.fillStyle = '#2a1608'; ctx.beginPath(); ctx.moveTo(...p(sx * 0.14, 0.45)); ctx.quadraticCurveTo(...p(sx * 0.32, 0.6), ...p(sx * 0.5, 0.45)); ctx.quadraticCurveTo(...p(sx * 0.32, 0.53), ...p(sx * 0.14, 0.45)); ctx.fill();   // 감긴 초승달 눈
    curve([[sx * 0.14, 0.38], [sx * 0.32, 0.46], [sx * 0.5, 0.38]], 0.016, '#6a4422');                          // 눈 밑 주름 둘
    curve([[sx * 0.18, 0.31], [sx * 0.34, 0.37], [sx * 0.5, 0.3]], 0.012, '#7a5430');
    curve([[sx * 0.14, 0.12], [sx * 0.34, -0.02], [sx * 0.36, -0.26]], 0.03);                                // 팔자 주름(코 옆 → 입꼬리)
    ctx.fillStyle = 'rgba(196,96,64,0.22)'; ctx.beginPath(); ctx.ellipse(...p(sx * 0.46, 0.12), S(s * 0.11), S(s * 0.08), 0, 0, TAU); ctx.fill();   // 볼 붉은 기운
  }
  ctx.fillStyle = lin(ctx, ...p(-0.1, 0.4), ...p(0.1, 0.4), [[0, '#b88c56'], [0.5, '#f2deb4'], [1, '#a07444']]);                 // 긴 코
  ctx.beginPath(); ctx.moveTo(...p(-0.05, 0.5)); ctx.quadraticCurveTo(...p(-0.08, 0.2), ...p(-0.13, 0.07)); ctx.quadraticCurveTo(...p(0, -0.01), ...p(0.13, 0.07)); ctx.quadraticCurveTo(...p(0.08, 0.2), ...p(0.05, 0.5)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a2e16'; ctx.lineWidth = S(s * 0.016); ctx.stroke();
  ctx.fillStyle = '#2a1608'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(...p(sx * 0.06, 0.06), S(s * 0.03), S(s * 0.015), sx * 0.4, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#2a1608'; ctx.lineWidth = S(s * 0.04); ctx.beginPath(); ctx.moveTo(...p(-0.36, -0.22)); ctx.quadraticCurveTo(...p(0, -0.36), ...p(0.36, -0.22)); ctx.stroke();   // 웃는 입(위턱 끝)
  jaw(); ctx.fillStyle = rad(ctx, ...p(-0.1, -0.52), 0, S(s * 0.6), [[0, '#e4c690'], [1, '#8a643a']]); ctx.fill(); ctx.strokeStyle = '#4a2e16'; ctx.lineWidth = S(s * 0.018); ctx.stroke();   // 떨어진 턱
  curve([[-0.2, -0.56], [0, -0.62], [0.2, -0.56]], 0.014, '#6a4422');
  ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = S(s * 0.014); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(...p(sx * 0.4, -0.44)); ctx.lineTo(...p(sx * 0.46, -0.33)); ctx.stroke(); }   // 턱 끈
}
const MASK = {
  ...fromCity('andong', 0),
  extra: (P, rnd) => [{ d: 0.62, ext: [-0.9, 0.9, -0.2, 0.55], ppu: 700, tick: (m, t, i) => { m.rotation.z = Math.sin(t * 0.6 + i) * 0.006; }, draw: (ctx, X, Y, S) => {   // 초롱 줄(빨강 · 파랑 · 노랑)
    ctx.strokeStyle = '#3a2a2a'; ctx.lineWidth = S(0.002); ctx.beginPath(); ctx.moveTo(X(-0.9), Y(0.42)); ctx.quadraticCurveTo(X(0), Y(0.25), X(0.9), Y(0.44)); ctx.stroke();
    for (let i = 0; i < 13; i++) { const x = -0.84 + i * 0.14, t = (x + 0.9) / 1.8, y = 0.42 * (1 - t) + 0.44 * t - 0.17 * 4 * t * (1 - t) - 0.012;
      ctx.fillStyle = ['#e8484a', '#3a6ae0', '#ffcf3a'][i % 3]; rr(ctx, X(x - 0.018), Y(y), S(0.036), S(0.05), S(0.014)); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(X(x - 0.012), Y(y - 0.006), S(0.006), S(0.036)); }
  } }],
  hero: (P, rnd) => [{ d: 0.27, ext: [-0.45, 0.55, -0.4, 0.35], ppu: 1100, tick: (m, t, i) => { m.rotation.z = Math.sin(t * 0.8 + i) * 0.02; }, draw: (ctx, X, Y, S) => {
    ctx.strokeStyle = '#4a2a1a'; ctx.lineWidth = S(0.004); ctx.beginPath(); ctx.moveTo(X(0.08), Y(0.35)); ctx.lineTo(X(0.08), Y(0.17)); ctx.stroke();   // 매단 끈
    hahoe(ctx, X, Y, S, 0.08, -0.06, 0.2);
  } }],
  float: { n: 60, size: 0.025, color: 0xffe0a0, v: [0.006, 0.016], sway: 0.03, opacity: 0.55, add: true },
};

// ───────────────────────── 평창 눈꽃: 눈 덮인 산 · 눈 덮인 숲 · 눈 조각 성 · 앞의 눈 쌓인 솔가지 ─────────────────────────
const SNOW = {
  pal: { name: '눈 내린 낮', seed: 237, frame: 0xeef4fa, title: '#ffffff', sub: '#e8f6ff', glint: '#ffffff',
    sky: [[0, '#3a6ac8'], [0.5, '#8ab4ea'], [0.85, '#dceaf8'], [1, '#f4f8fc']], orb: { x: -0.32, y: 0.3, r: 0.06, color: '#fffdf4', g0: 'rgba(255,250,240,0.8)', g1: 'rgba(220,235,255,0)' },
    band: '#ffffff', cloud: '#ffffff', haze: ['#d8e4f6', '#b8cae8'], far: ['#f2f6fc', '#b8c8e4'], rim: '#ffffff', mid: ['#e8f0fa', '#a8bcdc'], tree: '#3a5a6a', side: ['#f0f6fc', '#b0c4e0'],
    snow: ['#ffffff', '#dfe9f6', '#a8bedc'], pine: ['#2e5a5a', '#1c3e44'], ice: ['#e8f6ff', '#a8d4f0', '#6aa8d8'], dust: 0xffffff, back: { paper: '#eef2f8', ink: '#28304a' } },
  layers: (P, rnd) => [
    hazeLayer(P, x => HOR + 0.08 + 0.05 * Math.sin(x * 2.2)),
    ridgeLayer(P, x => HOR + 0.04 + 0.16 * G(x, -0.6, 0.35) + 0.2 * G(x, 0.5, 0.4) + 0.06 * G(x, 1.3, 0.3) + 0.012 * Math.sin(x * 11)),
    { d: 1.5, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {                 // 눈 덮인 숲(뾰족 나무 + 흰 지붕)
      const f = x => HOR + 0.02 + 0.03 * Math.sin(x * 3 + 1);
      fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.05, HOR - 0.1, P.mid[0], P.mid[1]));
      for (let x = WIDE[0]; x < WIDE[1]; x += 0.02 + rnd() * 0.02) { const h = 0.04 + rnd() * 0.05, y = f(x) - 0.004;
        ctx.fillStyle = P.pine[1]; poly(ctx, X, Y, [[x - h * 0.3, y], [x, y + h], [x + h * 0.3, y]]); ctx.fill(); ctx.fillStyle = P.snow[0]; poly(ctx, X, Y, [[x - h * 0.16, y + h * 0.5], [x, y + h], [x + h * 0.16, y + h * 0.5], [x, y + h * 0.62]]); ctx.fill(); }
    } },
    { d: 0.75, ext: [-0.9, 0.9, -0.5, 0.4], ppu: 900, draw: (ctx, X, Y, S) => {   // 눈 조각 성(탑 셋 · 아치 문 · 얼음 창) + 눈 더미
      ctx.fillStyle = vg(ctx, Y, HOR - 0.02, -0.5, P.snow[0], P.snow[1]); ctx.beginPath(); ctx.moveTo(X(-0.9), Y(-0.5)); trace(ctx, X, Y, -0.9, 0.9, x => HOR - 0.04 + 0.03 * Math.sin(x * 4)); ctx.lineTo(X(0.9), Y(-0.5)); ctx.fill();
      const cx = 0.3, b = HOR - 0.03, shade = (x0, w) => lin(ctx, X(x0), 0, X(x0 + w), 0, [[0, P.snow[0]], [0.6, P.snow[1]], [1, P.snow[2]]]);
      for (const [x, w, h] of [[cx - 0.16, 0.07, 0.22], [cx + 0.09, 0.07, 0.22], [cx - 0.05, 0.1, 0.3]]) { ctx.fillStyle = shade(x, w); ctx.fillRect(X(x), Y(b + h), S(w), S(h)); for (let k = 0; k < 3; k++) ctx.fillRect(X(x + k * w / 3), Y(b + h + 0.018), S(w / 5), S(0.02));
        ctx.fillStyle = P.ice[1]; rr(ctx, X(x + w * 0.35), Y(b + h - 0.04), S(w * 0.3), S(0.04), S(0.01)); ctx.fill(); }
      ctx.fillStyle = shade(cx - 0.12, 0.27); ctx.fillRect(X(cx - 0.12), Y(b + 0.13), S(0.27), S(0.13));
      ctx.fillStyle = P.ice[2]; ctx.beginPath(); ctx.moveTo(X(cx - 0.03), Y(b)); ctx.lineTo(X(cx - 0.03), Y(b + 0.05)); ctx.arc(X(cx + 0.005), Y(b + 0.05), S(0.035), Math.PI, 0); ctx.lineTo(X(cx + 0.04), Y(b)); ctx.fill();
    } },
  ],
  hero: (P, rnd) => [{ d: 0.27, ext: [-0.8, 0.8, -0.9, 0.0], ppu: 800, draw: (ctx, X, Y, S) => {   // 앞의 눈 둔덕 + 눈 쌓인 솔가지
    ctx.fillStyle = vg(ctx, Y, -0.2, -0.9, P.snow[0], P.snow[2]); ctx.beginPath(); ctx.moveTo(X(-0.8), Y(-0.9)); trace(ctx, X, Y, -0.8, 0.8, x => -0.26 + 0.06 * Math.sin(x * 3 + 1) + 0.04 * G(x, 0.5, 0.2)); ctx.lineTo(X(0.8), Y(-0.9)); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 80; i++) { disc(ctx, X, Y, S, -0.8 + rnd() * 1.6, -0.3 - rnd() * 0.4, 0.002); ctx.fill(); }
    pineTree(ctx, X, Y, S, -0.5, -0.3, 0.5, 0.25, rnd, '#3a2a24', P.pine);
    ctx.fillStyle = P.snow[0]; for (let k = 0; k < 5; k++) { const t = 0.42 + k * 0.14; ctx.beginPath(); ctx.ellipse(X(-0.5 + 0.25 * 0.5 * 0.35 * t * t + (k % 2 ? 0.07 : -0.07)), Y(-0.3 + 0.5 * t + 0.03), S(0.09 - k * 0.012), S(0.016), 0, Math.PI, 0); ctx.fill(); }
  } }],
  float: { n: 160, size: 0.04, color: 0xffffff, v: [0.03, 0.07], sway: 0.05, opacity: 0.95 },
};

// ───────────────────────── 무주 반딧불: 깊은 밤 숲 · 개울 · 풀숲 · 반딧불 ─────────────────────────
const FIREFLY = {
  pal: { name: '반딧불 밤', night: true, seed: 239, frame: 0x22303a, title: '#f0ffb8', sub: '#c8f4d8', glint: '#e0ffb0',
    sky: [[0, '#020618'], [0.5, '#081a3a'], [0.85, '#123a5a'], [1, '#1e5a6a']], orb: { x: 0.3, y: 0.38, r: 0.06, color: '#f4f2d6', g0: 'rgba(200,240,220,0.45)', g1: 'rgba(120,200,180,0)' },
    band: '#a8ffd8', cloud: '#10244a', haze: ['#123050', '#0a1e36'], far: ['#0c2238', '#061424'], rim: '#6ad8b0', mid: ['#08202a', '#04121a'], tree: '#020a10', side: ['#061a1e', '#020c10'],
    water: ['#1a4a5a', '#0a2030'], glow: '#d8ff7a', title2: '#f0ffb8', dust: 0xd8ff7a, back: NIGHT_BACK },
  layers: (P, rnd) => [
    hazeLayer(P, x => HOR + 0.1 + 0.06 * Math.sin(x * 2.1 + 1)), ridgeLayer(P, x => HOR + 0.06 + 0.12 * G(x, -0.7, 0.4) + 0.1 * G(x, 0.7, 0.45) + 0.01 * Math.sin(x * 10)),
    { d: 1.4, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {                 // 숲 실루엣 + 개울(달빛 반사)
      const f = x => HOR + 0.08 + 0.05 * Math.sin(x * 4 + 1) + 0.03 * Math.sin(x * 11);
      pines(ctx, X, Y, S, rnd, WIDE, f, P.tree); fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.1, HOR - 0.1, P.mid[0], P.mid[1]));
      ctx.fillStyle = vg(ctx, Y, HOR, HOR - 0.2, P.water[0], P.water[1]); ctx.beginPath(); ctx.moveTo(X(-0.06), Y(HOR)); ctx.bezierCurveTo(X(0.1), Y(HOR - 0.06), X(-0.3), Y(HOR - 0.12), X(-0.1), Y(HOR - 0.3)); ctx.lineTo(X(0.35), Y(HOR - 0.3)); ctx.bezierCurveTo(X(0.1), Y(HOR - 0.12), X(0.3), Y(HOR - 0.06), X(0.06), Y(HOR)); ctx.fill();
      ctx.fillStyle = 'rgba(220,255,230,0.5)'; for (let i = 0; i < 30; i++) ctx.fillRect(X(-0.05 + rnd() * 0.15), Y(HOR - 0.02 - rnd() * 0.15), S(0.01 + rnd() * 0.02), S(0.002));
    } },
    { d: 0.9, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => { for (const [x, h] of [[-0.75, 0.9], [-0.55, 0.7], [0.62, 0.85], [0.85, 0.95]]) { ctx.fillStyle = '#010507'; ctx.fillRect(X(x - 0.02), Y(-0.3 + h), S(0.04), S(h + 0.3)); for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(X(x + (k % 2 ? 0.06 : -0.06)), Y(-0.3 + h * (0.5 + k * 0.09)), S(0.12 - k * 0.012), S(0.03), 0, 0, TAU); ctx.fill(); } } } },
  ],
  hero: (P, rnd) => [
    { d: 0.6, ext: [-0.9, 0.9, -0.3, 0.5], ppu: 500, add: true, tick: (m, t, i) => { m.material.opacity = 0.55 + 0.45 * Math.abs(Math.sin(t * 1.3 + i)); }, draw: (ctx, X, Y, S) => {   // 반딧불 무리(번짐)
      for (let i = 0; i < 70; i++) { const x = -0.85 + rnd() * 1.7, y = -0.25 + rnd() * 0.7, r = 0.012 + rnd() * 0.02; const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), S(r)); g.addColorStop(0, 'rgba(240,255,170,1)'); g.addColorStop(0.25, 'rgba(210,255,120,0.6)'); g.addColorStop(1, 'rgba(160,255,90,0)'); ctx.fillStyle = g; ctx.fillRect(X(x - r), Y(y + r), S(2 * r), S(2 * r)); }
    } },
    { d: 0.27, ext: [-0.8, 0.8, -0.9, 0.2], ppu: 800, draw: (ctx, X, Y, S) => {   // 앞 풀숲 실루엣 + 큰 반딧불 셋
      ctx.fillStyle = '#01060a'; ctx.fillRect(0, Y(-0.3), X(0.8), S(0.6));
      ctx.strokeStyle = '#01060a'; ctx.lineCap = 'round'; for (let i = 0; i < 70; i++) { const x = -0.8 + rnd() * 1.6, h = 0.06 + rnd() * 0.16, lean = (rnd() - 0.5) * 0.12; ctx.lineWidth = S(0.004 + rnd() * 0.004); ctx.beginPath(); ctx.moveTo(X(x), Y(-0.3)); ctx.quadraticCurveTo(X(x + lean * 0.3), Y(-0.3 + h * 0.6), X(x + lean), Y(-0.3 + h)); ctx.stroke(); }
      for (const [x, y, r] of [[-0.12, -0.06, 0.05], [0.2, 0.06, 0.04], [0.06, -0.16, 0.03]]) { const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), S(r)); g.addColorStop(0, 'rgba(250,255,200,1)'); g.addColorStop(0.2, 'rgba(220,255,120,0.8)'); g.addColorStop(1, 'rgba(160,255,90,0)'); ctx.fillStyle = g; ctx.fillRect(X(x - r), Y(y + r), S(2 * r), S(2 * r)); }
    } },
  ],
  float: { n: 90, size: 0.05, color: 0xd8ff7a, v: [-0.012, 0.012], sway: 0.08, opacity: 0.85, add: true },
};

// ───────────────────────── 강릉 커피: 강릉 바다 장면 · 창가 식탁 · 라테 한 잔 · 원두 ─────────────────────────
const COFFEE = {
  ...fromCity('gangneung', 0),
  hero: (P, rnd) => [tableLayer(P), { d: 0.27, ext: [-0.55, 0.55, -0.6, 0.12], ppu: 1100, draw: (ctx, X, Y, S) => {
    const { cx } = DISH_AT, cy = -0.13, o = { ctx, X, Y, S, cx, cy, R: 0.17 };
    blurFill(o, S(0.02), 0.5, () => { ctx.beginPath(); ell(o, cx + 0.02, cy - 0.2, 0.34, 0.34 * SQ * 0.8); }, '#000');   // 받침
    ctx.beginPath(); ell(o, cx, cy - 0.19, 0.32, 0.32 * SQ); ctx.fillStyle = '#d8d2c8'; ctx.fill(); ctx.beginPath(); ell(o, cx, cy - 0.18, 0.31, 0.31 * SQ); ctx.fillStyle = lin(ctx, X(cx - 0.3), 0, X(cx + 0.3), 0, [[0, '#e8e2d8'], [0.4, '#fffdf8'], [1, '#cfc8bc']]); ctx.fill();
    ctx.lineWidth = S(0.03); ctx.strokeStyle = lin(ctx, X(cx + 0.15), 0, X(cx + 0.27), 0, [[0, '#f4f0e8'], [1, '#bcb4a6']]); ctx.beginPath(); ctx.ellipse(X(cx + 0.19), Y(cy - 0.07), S(0.06), S(0.065), 0, -1.3, 1.3); ctx.stroke();   // 손잡이
    const b = bowl(o, { depth: 0.16, foot: 0.62, body: ['#bdb6aa', '#f2eee6', '#ffffff'], inner: ['#f6f2ea', '#d8d2c6'], lip: '#f8f4ee', lipHi: '#ffffff' });
    ctx.save(); b.clip();
    ctx.beginPath(); ell(o, cx, cy - 0.012, b.Ri * 0.97, b.Ri * 0.97 * SQ); ctx.fillStyle = rad(ctx, X(cx), Y(cy - 0.012), 0, S(b.Ri), [[0, '#d8a874'], [0.6, '#a86a3a'], [1, '#5a3418']]); ctx.fill();
    ctx.fillStyle = '#fbf2e2'; for (let k = 0; k < 4; k++) { const w = 0.07 - k * 0.012, y = cy - 0.012 - 0.01 + k * 0.014; ctx.beginPath(); ctx.ellipse(X(cx), Y(y), S(w), S(w * SQ * 0.75), 0, 0, TAU); ctx.fill(); ctx.fillStyle = k % 2 ? '#fbf2e2' : '#c8905a'; ctx.beginPath(); ctx.ellipse(X(cx), Y(y + 0.003), S(w * 0.8), S(w * SQ * 0.55), 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fbf2e2'; }   // 라테 무늬(겹친 잎)
    ctx.strokeStyle = '#fbf2e2'; ctx.lineWidth = S(0.004); ctx.beginPath(); ctx.moveTo(X(cx), Y(cy - 0.045)); ctx.lineTo(X(cx), Y(cy + 0.035)); ctx.stroke();
    ctx.restore(); b.lip();
    for (let i = 0; i < 9; i++) { const x = -0.34 + rnd() * 0.16, y = -0.3 + rnd() * 0.12, a = rnd() * 3; ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(a); ctx.fillStyle = rad(ctx, -S(0.004), -S(0.004), 0, S(0.02), [[0, '#8a5a32'], [1, '#3a200e']]); ctx.beginPath(); ctx.ellipse(0, 0, S(0.018), S(0.012), 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#2a1608'; ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.moveTo(-S(0.014), 0); ctx.quadraticCurveTo(0, S(0.004), S(0.014), 0); ctx.stroke(); ctx.restore(); }   // 원두
  } }, { d: 0.24, ext: [-0.2, 0.3, -0.1, 0.4], ppu: 360, opacity: 0.35, draw: (ctx, X, Y, S) => { ctx.strokeStyle = 'rgba(250,250,255,0.7)'; ctx.lineCap = 'round'; ctx.filter = `blur(${Math.max(2, Math.round(S(0.022)))}px)`; for (const [x0, ph] of [[0.0, 0], [0.09, 2]]) { ctx.lineWidth = S(0.04); ctx.beginPath(); for (let i = 0; i <= 14; i++) { const y = -0.04 + i * 0.016, x = x0 + Math.sin(i * 0.5 + ph) * 0.025; i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); } ctx.stroke(); } },
    tick: (m, t) => { m.material.opacity = 0.25 + 0.15 * Math.sin(t * 0.9); } }],
  float: { n: 60, size: 0.022, color: 0xfff0d8, v: [0.003, 0.008], sway: 0.02, opacity: 0.6, add: true },
};

const SC = { jinhae: JINHAE, fireworks: FIREWORKS, mud: MUD, butterfly: BUTTERFLY, mask: MASK, snow: SNOW, firefly: FIREFLY, coffee: COFFEE };
const META = {
  jinhae: { sub: '창원 진해 · 개울 따라 벚나무 터널 · 봄', ring: 'JINHAE·CHERRY BLOSSOM·SPRING·', seed: 7101 },
  fireworks: { sub: '부산 · 바다 위 다리 · 밤 불꽃 · 가을', ring: 'BUSAN·FIREWORKS·NIGHT SEA·', seed: 7102 },
  mud: { sub: '보령 · 서해 갯벌 진흙 · 바닷가 · 여름', ring: 'BORYEONG·MUD FESTIVAL·WEST SEA·', seed: 7103 },
  butterfly: { sub: '함평 · 꽃밭 · 나비 떼 · 봄', ring: 'HAMPYEONG·BUTTERFLY·FLOWER FIELD·', seed: 7104 },
  mask: { sub: '안동 · 하회탈 · 한옥 마당 · 가을', ring: 'ANDONG·MASK DANCE·HAHOE·', seed: 7105 },
  snow: { sub: '평창 · 눈 조각 · 하얀 숲 · 겨울', ring: 'PYEONGCHANG·SNOW FESTIVAL·WINTER·', seed: 7106 },
  firefly: { sub: '무주 · 깊은 숲 개울 · 반딧불 · 여름', ring: 'MUJU·FIREFLY·SUMMER NIGHT·', seed: 7107 },
  coffee: { sub: '강릉 · 바닷가 · 라테 한 잔 · 가을', ring: 'GANGNEUNG·COFFEE·EAST SEA·', seed: 7108 },
};

export function festDeepPalette(fe) {
  const sc = SC[fe.id], m = META[fe.id];
  return { ...sc.pal, fe, f: { no: fe.no, dish: fe.name, en: fe.en, city: fe.city, cityEn: fe.cityEn }, c: { ll: fe.ll, mark: fe.line }, meta: { ...m, ll: fe.ll },
    code: 'E', kindEn: 'FESTIVAL CARD', tag: 'LOCAL FESTIVAL', rightKo: `${fe.place} 축제`, frame: sc.pal.frame ?? 0xeef0f6 };
}
export function festDeepSpecs(P, rnd) {
  const sc = SC[P.fe.id];
  const out = [skyLayer(P, rnd), orbLayer(P), cloudLayer(P, rnd), ...sc.layers(P, rnd).filter(s => s.d > 0.3), ...(sc.extra?.(P, rnd) ?? []), nearLayer(P), ...(sc.hero?.(P, rnd) ?? [])];
  out.push({ points: true, d0: 0.3, d1: 2.6, sprite: 'soft', ...sc.float });
  return out;
}
export const festGlass = foodGlass;
// 뒷면: 지역 · 때 · 좌표 · 풍경(festival.js 의 것)
export { festBack } from './festival.js';
