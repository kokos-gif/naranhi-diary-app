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
// 11/13 다시 그린 네 장(머드 · 나비 · 탈춤 · 눈꽃)이 같이 쓰는 도구: 빛 번짐 · 사람 실루엣
const glowAt = (ctx, X, Y, S, x, y, r, c0, c1) => { const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), S(r)); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(X(x - r), Y(y + r), S(2 * r), S(2 * r)); };
// 사람 실루엣(발 = (x, y), 키 = h). pose = [몸 기울기, 왼팔, 오른팔, 왼다리, 오른다리] — 라디안, 0 = 아래로 · π = 위로
function figure(ctx, X, Y, S, x, y, h, [lean, a1, a2, l1, l2], col) {
  ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const hip = [x, y + h * 0.47], neck = [x + Math.sin(lean) * h * 0.3, y + h * 0.47 + Math.cos(lean) * h * 0.3];
  const limb = (p, a, len, w) => { ctx.lineWidth = S(w); ctx.beginPath(); ctx.moveTo(X(p[0]), Y(p[1])); ctx.lineTo(X(p[0] + Math.sin(a) * len), Y(p[1] - Math.cos(a) * len)); ctx.stroke(); };
  limb(hip, l1, h * 0.47, h * 0.075); limb(hip, l2, h * 0.47, h * 0.075);
  ctx.lineWidth = S(h * 0.15); ctx.beginPath(); ctx.moveTo(X(hip[0]), Y(hip[1])); ctx.lineTo(X(neck[0]), Y(neck[1])); ctx.stroke();
  const sh = [neck[0], neck[1] - h * 0.03]; limb(sh, a1, h * 0.34, h * 0.055); limb(sh, a2, h * 0.34, h * 0.055);
  ctx.beginPath(); ctx.arc(X(neck[0] + Math.sin(lean) * h * 0.08), Y(neck[1] + h * 0.1), S(h * 0.075), 0, TAU); ctx.fill();
  ctx.restore();
}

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

// ───────────────────────── 보령 머드(11/13 다시 그림): 서해 갯벌 노을 역광 · 물 고인 갯벌에 비친 해 · 진흙 놀이하는 사람들 실루엣 · 빛나는 진흙 방울 ─────────────────────────
// 대표: "머드 · 나비 축제 퀄리티가 떨어진다 · AI 티". 낮 그림 + 가운데 큰 물건 대신, 불꽃 · 반딧불 카드처럼 빛과 실루엣과 깊이로 그린다
const MUD = {
  pal: { name: '갯벌 노을', seed: 241, frame: 0x3a2622, title: '#ffe7b8', sub: '#ffd2a6', glint: '#fff0c8',
    sky: [[0, '#1c1430'], [0.42, '#5a2a4a'], [0.7, '#c4583e'], [0.88, '#f39a4a'], [1, '#ffd27a']],
    orb: { x: 0.14, y: HOR + 0.075, r: 0.1, color: '#fff3d0', g0: 'rgba(255,214,140,0.9)', g1: 'rgba(255,120,60,0)' },
    band: '#ffcf8a', cloud: '#ff9c6e', haze: ['#b9584a', '#7a3440'], far: ['#5a2836', '#34162a'], rim: '#ffb26a', mid: ['#3a1e26', '#1e1018'], tree: '#140a10', side: ['#2a1418', '#140a0e'],
    flat: ['#ffcf86', '#d27a4e', '#5a2a30', '#24121a'], dark: '#170b10', dust: 0xffcf96, back: NIGHT_BACK },
  layers: (P, rnd) => [
    hazeLayer(P, x => HOR + 0.012 + 0.035 * G(x, -0.95, 0.28) + 0.028 * G(x, 0.98, 0.22) + 0.012 * G(x, -0.5, 0.12)),   // 먼 섬
    { d: 1.6, ext: WIDE, ppu: 420, draw: (ctx, X, Y, S) => {   // 물 고인 갯벌: 하늘이 비친 거울 · 해 기둥 · 갯골
      ctx.fillStyle = lin(ctx, 0, Y(HOR), 0, Y(WIDE[2]), [[0, P.flat[0]], [0.12, P.flat[1]], [0.45, P.flat[2]], [1, P.flat[3]]]); ctx.fillRect(0, Y(HOR), X(WIDE[1]), S(1.2));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 160; i++) {
        const t = rnd(), y = HOR - 0.004 - t * t * 0.7, w = (0.02 + rnd() * 0.06) * (1 - t * 0.6), x = P.orb.x + (rnd() - 0.5) * (0.05 + t * 0.35);
        ctx.globalAlpha = (1 - t) * (0.35 + rnd() * 0.5); ctx.fillStyle = rnd() < 0.3 ? '#fff4d8' : '#ffc070'; ctx.fillRect(X(x - w / 2), Y(y), S(w), S(0.0025 + (1 - t) * 0.002));
      }
      ctx.restore(); ctx.globalAlpha = 1;
      for (let k = 0; k < 5; k++) {   // 갯골: 어두운 물길 + 빛 받은 가장자리
        const y0 = HOR - 0.08 - k * 0.11, a = (rnd() - 0.5) * 0.3;
        ctx.strokeStyle = 'rgba(30,14,20,0.55)'; ctx.lineWidth = S(0.012 + k * 0.006); ctx.beginPath(); ctx.moveTo(X(-1.9), Y(y0)); ctx.bezierCurveTo(X(-0.6), Y(y0 + 0.04 + a * 0.1), X(0.3), Y(y0 - 0.05), X(1.9), Y(y0 + a * 0.2)); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,190,120,0.35)'; ctx.lineWidth = S(0.002); ctx.stroke();
      }
    } },
    { d: 1.0, ext: [-1.3, 1.3, HOR - 0.1, HOR + 0.42], ppu: 700, draw: (ctx, X, Y, S) => {   // 축제 자리(역광 실루엣): 바람 미끄럼틀 · 천막 · 깃발 줄 · 줄 조명
      const sx = 0.62, sb = HOR - 0.005;
      ctx.fillStyle = P.dark; ctx.beginPath(); ctx.moveTo(X(sx - 0.26), Y(sb)); ctx.quadraticCurveTo(X(sx - 0.2), Y(sb + 0.3), X(sx), Y(sb + 0.31)); ctx.quadraticCurveTo(X(sx + 0.2), Y(sb + 0.3), X(sx + 0.26), Y(sb)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.003); ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(X(sx - 0.255), Y(sb + 0.02)); ctx.quadraticCurveTo(X(sx - 0.2), Y(sb + 0.295), X(sx - 0.02), Y(sb + 0.305)); ctx.stroke(); ctx.globalAlpha = 1;
      for (const [x, w, h] of [[-0.78, 0.2, 0.09], [-0.52, 0.16, 0.08]]) { ctx.fillStyle = P.dark; poly(ctx, X, Y, [[x - w / 2, HOR], [x - w / 2, HOR + h * 0.6], [x, HOR + h], [x + w / 2, HOR + h * 0.6], [x + w / 2, HOR]]); ctx.fill(); }
      const rope = x => HOR + 0.34 - 0.09 * (1 - (x / 1.2) ** 2);
      ctx.strokeStyle = P.dark; ctx.lineWidth = S(0.0018); ctx.beginPath(); trace(ctx, X, Y, -1.25, 1.25, rope); ctx.stroke();
      for (let i = 0; i < 46; i++) { const x = -1.2 + i * 0.053, y = rope(x); ctx.fillStyle = P.dark; poly(ctx, X, Y, [[x - 0.014, y], [x + 0.014, y], [x, y - 0.034]]); ctx.fill(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 30; i++) glowAt(ctx, X, Y, S, -0.95 + i * 0.022, HOR + 0.075 - 0.012 * Math.sin(i * 0.5), 0.012, 'rgba(255,210,140,0.9)', 'rgba(255,160,80,0)');
      ctx.restore();
    } },
    { d: 0.7, ext: [-1.0, 1.0, HOR - 0.35, HOR + 0.25], ppu: 800, draw: (ctx, X, Y, S) => {   // 진흙 놀이하는 사람들(테두리 빛 + 물그림자)
      const poses = [[0.1, 2.7, -2.6, 0.25, -0.2], [-0.2, 1.2, -0.9, 0.5, -0.4], [0, 2.9, 2.4, 0.1, -0.1], [0.3, -1.4, 1.9, -0.45, 0.35], [0, 0.4, -0.4, 0.15, -0.15], [-0.1, 2.5, -2.8, 0.35, -0.3]];
      [[-0.62, 0.11], [-0.4, 0.13], [-0.22, 0.1], [0.3, 0.12], [0.45, 0.095], [0.78, 0.11], [-0.82, 0.09], [0.02, 0.085]].forEach(([x, h], i) => {
        const y = HOR - 0.12 - (i % 3) * 0.035, ps = poses[i % poses.length];
        ctx.save(); ctx.globalAlpha = 0.28; ctx.translate(0, Y(y) * 2); ctx.scale(1, -1); figure(ctx, X, Y, S, x, y, h * 0.9, ps, '#2a1218'); ctx.restore();
        figure(ctx, X, Y, S, x + 0.0025, y + 0.002, h, ps, P.rim); figure(ctx, X, Y, S, x, y, h, ps, P.dark);
      });
    } },
  ],
  hero: (P, rnd) => [{ d: 0.3, ext: [-0.8, 0.8, -0.9, 0.25], ppu: 900, draw: (ctx, X, Y, S) => {   // 앞: 젖은 진흙 바닥(해 반사) · 역광에 가장자리만 빛나는 진흙 방울
    ctx.fillStyle = lin(ctx, 0, Y(-0.28), 0, Y(-0.9), [[0, '#3a1c1c'], [1, '#120808']]); ctx.beginPath(); ctx.moveTo(X(-0.8), Y(-0.9)); trace(ctx, X, Y, -0.8, 0.8, x => -0.3 + 0.03 * Math.sin(x * 4 + 1)); ctx.lineTo(X(0.8), Y(-0.9)); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 60; i++) { const x = -0.8 + rnd() * 1.6, y = -0.32 - rnd() * 0.3, w = 0.01 + rnd() * 0.05; ctx.globalAlpha = 0.15 + rnd() * 0.3; ctx.fillStyle = '#ffb46a'; ctx.fillRect(X(x), Y(y), S(w), S(0.0025)); }
    ctx.restore();
    for (const [cx, cy, sp, n] of [[-0.3, -0.3, 0.2, 16], [0.34, -0.29, 0.16, 12]]) for (let i = 0; i < n; i++) {   // 바닥에서 낮게 튀는 작은 방울(공중에 뜬 공처럼 보이지 않게)
      const t = rnd(), dir = rnd() < 0.5 ? -1 : 1, x = cx + dir * t * sp * (0.6 + rnd() * 0.5), y = cy + 4 * t * (1 - t) * (0.04 + rnd() * 0.07), r = 0.0025 + rnd() * 0.005;
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#2a1410'; ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(r), S(r * 1.25), dir * 0.5, 0, TAU); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffd08a'; ctx.globalAlpha = 0.9; ctx.lineWidth = S(r * 0.45); ctx.beginPath(); ctx.arc(X(x), Y(y), S(r * 0.9), -2.5, -0.5); ctx.stroke(); ctx.restore();
    }
    ctx.globalAlpha = 1;
  } }],
  float: { n: 70, size: 0.022, color: 0xffc890, v: [0.004, 0.01], sway: 0.03, opacity: 0.55, add: true },
};

// ───────────────────────── 함평 나비꽃(11/13 다시 그림): 안개 낀 봄 아침 · 빛줄기 · 끝없는 꽃밭 줄 · 반투명 나비 떼 · 앞의 초점 밖 꽃 ─────────────────────────
// 나비: 날개를 반투명 색 그라데이션으로(만화 스티커 X). open = 날개 펼침(0~1), glow = 뒤에서 받은 빛 번짐
function butterfly(ctx, X, Y, S, x, y, s, rot, cols, open = 1, glow = false) {
  ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(rot); const w = S(s), o = Math.max(0.15, open);
  if (glow) { ctx.shadowColor = 'rgba(255,240,248,0.9)'; ctx.shadowBlur = w * 0.7; }
  const wing = (sx, up) => {
    ctx.beginPath();
    if (up) { ctx.moveTo(0, 0); ctx.bezierCurveTo(sx * o * w * 0.6, -w * 1.25, sx * o * w * 1.45, -w * 0.95, sx * o * w * 1.2, -w * 0.15); ctx.bezierCurveTo(sx * o * w * 1.0, w * 0.08, sx * o * w * 0.4, w * 0.05, 0, 0); }
    else { ctx.moveTo(0, w * 0.05); ctx.bezierCurveTo(sx * o * w * 0.9, w * 0.1, sx * o * w * 1.0, w * 0.75, sx * o * w * 0.45, w * 0.85); ctx.bezierCurveTo(sx * o * w * 0.2, w * 0.9, sx * o * w * 0.05, w * 0.5, 0, w * 0.1); }
  };
  for (const sx of [-1, 1]) for (const up of [true, false]) {
    wing(sx, up); const g = ctx.createLinearGradient(0, 0, sx * o * w * 1.3, up ? -w : w * 0.8); g.addColorStop(0, cols[0]); g.addColorStop(0.55, cols[1]); g.addColorStop(1, cols[2]); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha *= 0.55; ctx.strokeStyle = cols[3]; ctx.lineWidth = Math.max(0.6, w * 0.025); ctx.stroke(); ctx.restore();
    if (w > 14) { ctx.save(); ctx.shadowBlur = 0; ctx.clip(); ctx.strokeStyle = 'rgba(40,20,30,0.18)'; ctx.lineWidth = Math.max(0.5, w * 0.012); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sx * o * w * (0.5 + k * 0.22), up ? -w * (0.9 - k * 0.22) : w * (0.3 + k * 0.15)); ctx.stroke(); } ctx.restore(); }
  }
  ctx.shadowBlur = 0; ctx.fillStyle = cols[3]; ctx.beginPath(); ctx.ellipse(0, w * 0.15, w * 0.06, w * 0.4, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = cols[3]; ctx.lineWidth = Math.max(0.5, w * 0.025); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -w * 0.2); ctx.quadraticCurveTo(sx * w * 0.15, -w * 0.55, sx * w * 0.25, -w * 0.62); ctx.stroke(); }
  ctx.restore();
}
const BFLY = [
  ['rgba(255,240,190,0.92)', 'rgba(255,196,90,0.85)', 'rgba(232,130,50,0.8)', '#3a2412'],
  ['rgba(255,232,246,0.92)', 'rgba(255,160,206,0.82)', 'rgba(200,90,160,0.8)', '#3a1028'],
  ['rgba(232,246,255,0.92)', 'rgba(150,204,255,0.82)', 'rgba(80,120,224,0.8)', '#14203a'],
  ['rgba(255,255,255,0.95)', 'rgba(244,240,255,0.85)', 'rgba(206,200,236,0.8)', '#2a2a3a'],
];
const BUTTERFLY = {
  pal: { name: '꽃밭 아침 안개', seed: 243, frame: 0xf6eef2, title: '#ffffff', sub: '#fff0f6', glint: '#ffffff',
    sky: [[0, '#5a78c4'], [0.45, '#9fb4e2'], [0.78, '#eccfd2'], [1, '#ffe2c0']],
    orb: { x: -0.3, y: HOR + 0.24, r: 0.06, color: '#fffaf0', g0: 'rgba(255,244,220,0.95)', g1: 'rgba(255,226,210,0)' },
    band: '#fff1e2', cloud: '#ffffff', haze: ['#eadbe6', '#d8c8de'], far: ['#cfc4de', '#b4b0d0'], rim: '#fff6ea', mid: ['#b4cf98', '#86aa78'], tree: '#6a8a6a', side: ['#9cc08a', '#76a070'],
    rows: ['#ffe066', '#ff9cc8', '#c9a8ff', '#fff6f0', '#ff8a7a', '#ffd84a'], dust: 0xfff6d8, back: { paper: '#f6f2f6', ink: '#3a3048' } },
  layers: (P, rnd) => [
    hazeLayer(P, x => HOR + 0.05 + 0.035 * Math.sin(x * 1.8 + 1)),
    ridgeLayer(P, x => HOR + 0.02 + 0.05 * G(x, -0.8, 0.5) + 0.04 * G(x, 0.9, 0.5) + 0.006 * Math.sin(x * 8)),
    { d: 1.05, ext: [-1.9, 1.9, -1.1, HOR], ppu: 620, draw: (ctx, X, Y, S) => {   // 꽃밭 줄(원근) — 줄마다 꽃 점 · 먼 줄은 안개로 옅게
      for (let k = 0; k < 22; k++) {
        const y0 = HOR - 0.002 - 0.0042 * Math.pow(k, 1.6), y1 = HOR - 0.002 - 0.0042 * Math.pow(k + 1, 1.6), green = k % 2 === 1, fog = Math.max(0, 1 - k / 9);
        ctx.fillStyle = green ? '#7aa268' : P.rows[(k / 2 | 0) % P.rows.length]; ctx.fillRect(0, Y(y0), X(1.9), Y(y1) - Y(y0) + 1);
        if (!green) { const r = 0.0014 + k * 0.00045; for (let i = 0; i < 260; i++) { ctx.globalAlpha = 0.5 + rnd() * 0.5; ctx.fillStyle = rnd() < 0.3 ? '#ffffff' : P.rows[((k / 2 | 0) + 1) % P.rows.length]; disc(ctx, X, Y, S, -1.9 + rnd() * 3.8, y1 + (y0 - y1) * rnd(), r); ctx.fill(); } ctx.globalAlpha = 1; }
        if (fog > 0) { ctx.fillStyle = `rgba(246,232,236,${(0.32 * fog).toFixed(3)})`; ctx.fillRect(0, Y(y0), X(1.9), Y(y1) - Y(y0) + 1); }
      }
    } },
    { d: 0.85, ext: [-1.4, 1.4, -0.7, 0.7], ppu: 260, add: true, opacity: 0.32, draw: (ctx, X, Y) => {   // 해에서 내려오는 빛줄기(옅게 — 꽃밭 색을 덮지 않게)
      const sx = P.orb.x, sy = P.orb.y, L = 1.6;
      for (let i = 0; i < 9; i++) {
        const a = -1.15 + i * 0.12 + (rnd() - 0.5) * 0.05, w = 0.03 + rnd() * 0.05;
        const g = ctx.createLinearGradient(X(sx), Y(sy), X(sx + Math.cos(a) * L), Y(sy + Math.sin(a) * L)); g.addColorStop(0, 'rgba(255,246,226,0.32)'); g.addColorStop(1, 'rgba(255,246,226,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X(sx), Y(sy)); ctx.lineTo(X(sx + Math.cos(a - w) * L), Y(sy + Math.sin(a - w) * L)); ctx.lineTo(X(sx + Math.cos(a + w) * L), Y(sy + Math.sin(a + w) * L)); ctx.closePath(); ctx.fill();
      }
    } },
    { d: 0.65, ext: [-1.0, 1.0, -0.25, 0.55], ppu: 700, tick: (m, t, i) => { m.position.y = m.userData.y + Math.sin(t * 0.7 + i) * 0.01; }, draw: (ctx, X, Y, S) => {   // 나비 떼
      for (let i = 0; i < 34; i++) { const x = -0.95 + rnd() * 1.9, y = -0.2 + rnd() * 0.72, s = 0.008 + rnd() * rnd() * 0.02; ctx.globalAlpha = 0.55 + rnd() * 0.4; butterfly(ctx, X, Y, S, x, y, s, (rnd() - 0.5) * 1.2, BFLY[i % BFLY.length], 0.2 + rnd() * 0.8); }
      ctx.globalAlpha = 1;
    } },
  ],
  hero: (P, rnd) => [
    { d: 0.45, ext: [0.0, 0.5, 0.0, 0.4], ppu: 900, tick: (m, t, i) => flutter(m, t, i + 2, 9), draw: (ctx, X, Y, S) => { butterfly(ctx, X, Y, S, 0.24, 0.19, 0.07, 0.3, BFLY[1], 1, true); butterfly(ctx, X, Y, S, 0.08, 0.31, 0.04, -0.4, BFLY[0], 0.7, true); } },
    { d: 0.27, ext: [-0.8, 0.8, -0.9, 0.3], ppu: 800, draw: (ctx, X, Y, S) => {   // 앞: 초점 밖 꽃(큰 흐린 동그라미) · 꽃대 셋
      for (let i = 0; i < 26; i++) { const x = -0.8 + rnd() * 1.6, y = -0.62 + rnd() * 0.32, r = 0.03 + rnd() * 0.07; blurFill({ ctx, S }, S(r * 0.35), 0.55 + rnd() * 0.3, () => { ctx.beginPath(); ctx.arc(X(x), Y(y), S(r), 0, TAU); }, P.rows[i % P.rows.length]); }
      for (const [x, h, c] of [[-0.62, 0.42, 3], [-0.5, 0.33, 1], [0.6, 0.36, 2]]) {
        ctx.strokeStyle = '#4e7a48'; ctx.lineWidth = S(0.004); ctx.beginPath(); ctx.moveTo(X(x), Y(-0.9)); ctx.quadraticCurveTo(X(x + 0.02), Y(-0.9 + h * 0.6), X(x + 0.01), Y(-0.9 + h)); ctx.stroke();
        flower5(ctx, X(x + 0.01), Y(-0.9 + h), S(0.032), 0.3 * x, P.rows[c], '#ffcf3a');
      }
    } },
  ],
  float: { n: 70, size: 0.024, color: 0xfff6d8, v: [0.002, 0.008], sway: 0.06, opacity: 0.6, add: true },
};

// ───────────────────────── 안동 탈춤(11/13 다시 그림): 달밤 하회마을 마당 · 장작불 · 한삼 소매를 휘날리며 춤추는 탈꾼 셋 · 불티 ─────────────────────────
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
// 탈꾼 한 사람: 도포 실루엣 · 불빛 받은 하회탈 · 한삼(긴 흰 소매)이 춤 동작대로 휘날린다. sleeves = [[끝 x, 끝 y, 휘는 정도], …] (발 기준 상대 좌표 · 키 배수)
function dancer(ctx, X, Y, S, x, y, h, sway, sleeves, gat) {
  const body = '#0b0606', sh = [x + sway * h * 0.05, y + h * 0.72];
  ctx.fillStyle = body;
  poly(ctx, X, Y, [[x - h * 0.24 + sway * h * 0.08, y], [x + h * 0.26 + sway * h * 0.08, y], [x + h * 0.08, y + h * 0.52], [x - h * 0.08, y + h * 0.52]]); ctx.fill();   // 도포 자락
  rr(ctx, X(sh[0] - h * 0.1), Y(sh[1] + h * 0.04), S(h * 0.2), S(h * 0.26), S(h * 0.05)); ctx.fill();                                                                     // 몸통
  for (const [ex, ey, bend] of sleeves) {                                                                                                                                   // 한삼: 흰 천이 길게 흐른다(번진 바깥 + 또렷한 안쪽)
    const x1 = sh[0] + ex * h, y1 = sh[1] + ey * h, mx = (sh[0] + x1) / 2 + bend * h, my = (sh[1] + y1) / 2 + Math.abs(bend) * h * 0.6;
    ctx.strokeStyle = body; ctx.lineCap = 'round'; ctx.lineWidth = S(h * 0.06); ctx.beginPath(); ctx.moveTo(X(sh[0]), Y(sh[1])); ctx.quadraticCurveTo(X(mx), Y(my), X(x1), Y(y1)); ctx.stroke();
    // 한삼 천: 손끝에서 바깥으로 갈수록 넓어지는 띠(빛나는 막대가 아니라 천처럼 — 한쪽 가장자리만 불빛을 받는다)
    const q = t => { const u = 1 - t; return [u * u * (sh[0] + (x1 - sh[0]) * 0.4) + 2 * u * t * (mx + bend * h * 0.3) + t * t * (x1 + (x1 - mx) * 0.5), u * u * (sh[1] + (y1 - sh[1]) * 0.4 + Math.abs(bend) * h * 0.25) + 2 * u * t * my + t * t * (y1 + (y1 - my) * 0.5)]; };
    const L2 = [], R2 = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16, [px, py] = q(t), [nx, ny] = q(Math.min(1, t + 0.02)), [ox, oy] = q(Math.max(0, t - 0.02)), dx = nx - ox, dy = ny - oy, len = Math.hypot(dx, dy) || 1, w = h * (0.012 + 0.05 * t * (1.2 - t * 0.4)) * (1 + 0.15 * Math.sin(t * 9 + bend * 20));
      L2.push([px - dy / len * w, py + dx / len * w]); R2.push([px + dy / len * w, py - dx / len * w]); }
    const pts = [...L2, ...R2.reverse()];
    ctx.save(); ctx.shadowColor = 'rgba(255,220,180,0.55)'; ctx.shadowBlur = S(h * 0.06);
    ctx.fillStyle = lin(ctx, X(sh[0]), Y(sh[1]), X(x1), Y(y1 - h * 0.1), [[0, 'rgba(236,228,220,0.85)'], [0.6, 'rgba(250,244,236,0.9)'], [1, 'rgba(255,214,170,0.75)']]);
    poly(ctx, X, Y, pts); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(255,190,120,0.7)'; ctx.lineWidth = S(h * 0.006); ctx.beginPath(); R2.forEach(([px, py], i) => (i ? ctx.lineTo(X(px), Y(py)) : ctx.moveTo(X(px), Y(py)))); ctx.stroke();
  }
  const hy = sh[1] + h * 0.17;
  hahoe(ctx, X, Y, S, sh[0], hy - h * 0.03, h * 0.075);                                                                                                                     // 탈(불빛을 받아 밝다)
  if (gat) { ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(X(sh[0]), Y(hy + h * 0.075), S(h * 0.13), S(h * 0.018), 0, 0, TAU); ctx.fill(); rr(ctx, X(sh[0] - h * 0.045), Y(hy + h * 0.15), S(h * 0.09), S(h * 0.08), S(h * 0.02)); ctx.fill(); }   // 갓
}
// 장작불: 겹친 불꽃 혀(노랑 → 주황 → 빨강) · 속 밝은 심지
function bonfire(ctx, X, Y, S, x, y, s, rnd) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, X, Y, S, x, y + s * 0.4, s * 2.2, 'rgba(255,150,60,0.45)', 'rgba(255,90,30,0)');
  for (const [k, c0, c1] of [[1, 'rgba(255,90,40,0.75)', 'rgba(200,40,20,0)'], [0.72, 'rgba(255,160,60,0.9)', 'rgba(255,90,30,0)'], [0.45, 'rgba(255,236,170,1)', 'rgba(255,190,90,0)']]) {
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * s * 0.22 * k, h = s * k * (0.9 + rnd() * 0.6), w = s * k * 0.28;
      const g = ctx.createLinearGradient(0, Y(y), 0, Y(y + h)); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(X(x + ox - w), Y(y)); ctx.quadraticCurveTo(X(x + ox - w * 0.8), Y(y + h * 0.55), X(x + ox + (rnd() - 0.5) * w), Y(y + h)); ctx.quadraticCurveTo(X(x + ox + w * 0.8), Y(y + h * 0.55), X(x + ox + w), Y(y)); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#1a0a06'; for (const a of [-0.5, 0.5, 0]) { ctx.save(); ctx.translate(X(x), Y(y - s * 0.03)); ctx.rotate(a); ctx.fillRect(-S(s * 0.6), -S(s * 0.04), S(s * 1.2), S(s * 0.08)); ctx.restore(); }   // 장작
}
const MASK = {
  ...fromCity('andong', 1, { name: '탈춤 달밤', title: '#ffe2b0', sub: '#ffcf9a', glint: '#ffe8c0', dust: 0xffb060, back: NIGHT_BACK }),
  extra: (P, rnd) => [
    { d: 0.62, ext: [-0.9, 0.9, -0.2, 0.55], ppu: 700, tick: (m, t, i) => { m.rotation.z = Math.sin(t * 0.6 + i) * 0.006; }, draw: (ctx, X, Y, S) => {   // 초롱 줄(불 켠 초롱 · 번짐)
      const at2 = t => 0.42 * (1 - t) + 0.44 * t - 0.17 * 4 * t * (1 - t);
      ctx.strokeStyle = '#1a0e0e'; ctx.lineWidth = S(0.002); ctx.beginPath(); ctx.moveTo(X(-0.9), Y(0.42)); ctx.quadraticCurveTo(X(0), Y(0.25), X(0.9), Y(0.44)); ctx.stroke();
      for (let i = 0; i < 13; i++) {
        const x = -0.84 + i * 0.14, y = at2((x + 0.9) / 1.8) - 0.012, col = ['#ff6a4a', '#ffb24a', '#ffd86a'][i % 3];
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowAt(ctx, X, Y, S, x, y - 0.025, 0.07, 'rgba(255,170,90,0.5)', 'rgba(255,120,60,0)'); ctx.restore();
        ctx.fillStyle = col; rr(ctx, X(x - 0.018), Y(y), S(0.036), S(0.05), S(0.014)); ctx.fill(); ctx.fillStyle = 'rgba(255,250,220,0.7)'; ctx.fillRect(X(x - 0.006), Y(y - 0.008), S(0.012), S(0.034));
      }
    } },
    { d: 0.5, ext: [-1.0, 1.0, -0.8, 0.3], ppu: 300, add: true, opacity: 0.85, draw: (ctx, X, Y, S) => glowAt(ctx, X, Y, S, 0.05, -0.36, 0.85, 'rgba(255,140,60,0.42)', 'rgba(255,90,30,0)') },   // 마당을 비추는 불빛
  ],
  hero: (P, rnd) => [
    { d: 0.36, ext: [-0.9, 0.9, -0.9, 0.5], ppu: 800, draw: (ctx, X, Y, S) => {   // 마당 바닥 · 춤추는 탈꾼 셋
      ctx.fillStyle = lin(ctx, 0, Y(-0.26), 0, Y(-0.9), [[0, '#2a140c'], [0.4, '#1a0c08'], [1, '#080404']]); ctx.beginPath(); ctx.moveTo(X(-0.9), Y(-0.9)); trace(ctx, X, Y, -0.9, 0.9, x => -0.27 + 0.01 * Math.sin(x * 5)); ctx.lineTo(X(0.9), Y(-0.9)); ctx.fill();
      dancer(ctx, X, Y, S, -0.04, -0.3, 0.3, 0.3, [[-0.55, 0.35, 0.12], [0.5, 0.05, -0.1]], false);
      dancer(ctx, X, Y, S, -0.44, -0.36, 0.38, -0.6, [[-0.35, 0.55, -0.15], [0.55, 0.42, 0.1]], true);
      dancer(ctx, X, Y, S, 0.42, -0.34, 0.36, 0.5, [[-0.6, 0.15, 0.1], [0.4, 0.62, -0.12]], false);
    } },
    { d: 0.28, ext: [-0.5, 0.5, -0.9, 0.35], ppu: 900, tick: (m, t, i) => { m.material.opacity = 0.85 + 0.15 * Math.sin(t * 9 + i); }, draw: (ctx, X, Y, S) => {   // 장작불 · 불티
      bonfire(ctx, X, Y, S, 0.1, -0.4, 0.11, rnd);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 46; i++) { const x = 0.06 + (rnd() - 0.5) * 0.5 * rnd(), y = -0.36 + rnd() * 0.62, r = 0.002 + rnd() * 0.004; ctx.globalAlpha = 0.4 + rnd() * 0.6; ctx.fillStyle = rnd() < 0.5 ? '#ffd08a' : '#ff8a4a'; disc(ctx, X, Y, S, x, y, r); ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1;
    } },
  ],
  float: { n: 80, size: 0.022, color: 0xffb060, v: [0.02, 0.05], sway: 0.04, opacity: 0.75, add: true },
};

// ───────────────────────── 평창 눈꽃(11/13 다시 그림): 파란 저녁(블루아워) · 눈 덮인 산 · 안에서 빛나는 얼음 성 · 줄 조명 · 앞의 눈 둔덕과 솔가지 ─────────────────────────
function iceCastle(ctx, X, Y, S, cx, b, P) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, X, Y, S, cx, b + 0.16, 0.5, 'rgba(110,220,255,0.38)', 'rgba(110,220,255,0)');
  glowAt(ctx, X, Y, S, cx + 0.08, b + 0.2, 0.36, 'rgba(170,140,255,0.28)', 'rgba(170,140,255,0)');
  ctx.restore();
  const shade = (x0, w, y0, h) => { const g = ctx.createLinearGradient(X(x0), Y(y0 + h), X(x0 + w), Y(y0)); g.addColorStop(0, P.ice[0]); g.addColorStop(0.45, P.ice[1]); g.addColorStop(1, P.ice[2]); return g; };
  const block = (x0, w, y0, h) => { ctx.fillStyle = shade(x0, w, y0, h); ctx.fillRect(X(x0), Y(y0 + h), S(w), S(h)); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = S(0.002); ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.lineTo(X(x0), Y(y0 + h)); ctx.lineTo(X(x0 + w), Y(y0 + h)); ctx.stroke(); };
  block(cx - 0.21, 0.42, b, 0.12);                                                                                       // 성벽
  for (let k = 0; k < 9; k++) { ctx.fillStyle = P.ice[0]; ctx.fillRect(X(cx - 0.21 + k * 0.048), Y(b + 0.135), S(0.026), S(0.016)); }
  for (const [dx, w, h] of [[-0.2, 0.06, 0.2], [-0.12, 0.07, 0.28], [-0.035, 0.09, 0.37], [0.075, 0.07, 0.27], [0.155, 0.055, 0.19]]) {
    const x0 = cx + dx; block(x0, w, b, h);
    ctx.fillStyle = shade(x0 - 0.01, w + 0.02, b + h, 0.09); poly(ctx, X, Y, [[x0 - 0.008, b + h], [x0 + w / 2, b + h + w * 1.25], [x0 + w + 0.008, b + h]]); ctx.fill();   // 뾰족 지붕
    ctx.save(); ctx.globalCompositeOperation = 'lighter';                                                                  // 안에서 빛나는 창
    for (let r = 0; r < Math.floor(h / 0.09); r++) { const wy = b + h - 0.05 - r * 0.085; glowAt(ctx, X, Y, S, x0 + w / 2, wy - 0.015, 0.035, 'rgba(255,240,200,0.7)', 'rgba(255,200,140,0)'); ctx.fillStyle = 'rgba(255,248,224,0.95)'; rr(ctx, X(x0 + w * 0.36), Y(wy), S(w * 0.28), S(0.03), S(w * 0.14)); ctx.fill(); }
    ctx.restore();
  }
  ctx.fillStyle = '#1a2f66'; ctx.beginPath(); ctx.moveTo(X(cx - 0.035), Y(b)); ctx.lineTo(X(cx - 0.035), Y(b + 0.05)); ctx.arc(X(cx), Y(b + 0.05), S(0.035), Math.PI, 0); ctx.lineTo(X(cx + 0.035), Y(b)); ctx.fill();   // 문
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowAt(ctx, X, Y, S, cx, b + 0.03, 0.05, 'rgba(255,220,160,0.7)', 'rgba(255,180,120,0)'); ctx.restore();
}
const SNOW = {
  pal: { name: '눈꽃 저녁', night: true, seed: 247, frame: 0xdfe8f4, title: '#ffffff', sub: '#dcefff', glint: '#ffffff',
    sky: [[0, '#070d24'], [0.45, '#152c5c'], [0.8, '#3c5e96'], [1, '#86a4d4']],
    orb: { x: 0.34, y: 0.44, r: 0.042, color: '#f6f8ff', g0: 'rgba(214,230,255,0.55)', g1: 'rgba(170,200,255,0)' },
    band: '#bcd4ff', cloud: '#22386a', haze: ['#3e5e92', '#2c4878'], far: ['#7a96c4', '#3a5684'], rim: '#e4f2ff', mid: ['#5a78a8', '#2e4878'], tree: '#0c1a2e', side: ['#3a5684', '#1e3458'],
    snow: ['#eef5ff', '#b6cbec', '#6f8cc0'], pine: ['#163352', '#0b1d32'], ice: ['#e6fdff', '#86e2ff', '#4a7ee6'], dust: 0xffffff, back: NIGHT_BACK },
  layers: (P, rnd) => [
    hazeLayer(P, x => HOR + 0.09 + 0.05 * Math.sin(x * 2.2)),
    ridgeLayer(P, x => HOR + 0.05 + 0.17 * G(x, -0.6, 0.35) + 0.21 * G(x, 0.55, 0.4) + 0.06 * G(x, 1.3, 0.3) + 0.012 * Math.sin(x * 11)),
    { d: 1.5, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {   // 눈 덮인 숲 · 산장 불빛 몇
      const f = x => HOR + 0.02 + 0.03 * Math.sin(x * 3 + 1);
      fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.05, HOR - 0.1, P.mid[0], P.mid[1]));
      for (let x = WIDE[0]; x < WIDE[1]; x += 0.02 + rnd() * 0.02) {
        const h = 0.04 + rnd() * 0.05, y = f(x) - 0.004;
        ctx.fillStyle = P.pine[1]; poly(ctx, X, Y, [[x - h * 0.3, y], [x, y + h], [x + h * 0.3, y]]); ctx.fill();
        ctx.fillStyle = P.snow[1]; poly(ctx, X, Y, [[x - h * 0.16, y + h * 0.5], [x, y + h], [x + h * 0.16, y + h * 0.5], [x, y + h * 0.62]]); ctx.fill();
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const x of [-1.1, -0.72, 0.9, 1.25]) glowAt(ctx, X, Y, S, x, f(x) + 0.012, 0.03, 'rgba(255,214,150,0.8)', 'rgba(255,170,100,0)'); ctx.restore();
    } },
    { d: 0.78, ext: [-0.95, 0.95, -0.55, 0.55], ppu: 900, draw: (ctx, X, Y, S) => {   // 눈밭 · 빛나는 얼음 성 · 줄 조명 · 눈에 비친 빛
      ctx.fillStyle = vg(ctx, Y, HOR - 0.02, -0.55, '#8aa6d6', '#3a5486'); ctx.beginPath(); ctx.moveTo(X(-0.95), Y(-0.55)); trace(ctx, X, Y, -0.95, 0.95, x => HOR - 0.03 + 0.025 * Math.sin(x * 4)); ctx.lineTo(X(0.95), Y(-0.55)); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.ellipse(X(0.14), Y(HOR - 0.07), S(0.36), S(0.05), 0, 0, TAU); ctx.fillStyle = 'rgba(120,220,255,0.22)'; ctx.fill(); ctx.restore();
      iceCastle(ctx, X, Y, S, 0.14, HOR - 0.03, P);
      const rope = x => HOR + 0.2 - 0.06 * (1 - ((x + 0.45) / 0.5) ** 2);
      ctx.strokeStyle = '#0c1630'; ctx.lineWidth = S(0.0016); ctx.beginPath(); trace(ctx, X, Y, -0.95, 0.05, rope); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 26; i++) { const x = -0.93 + i * 0.038; glowAt(ctx, X, Y, S, x, rope(x) - 0.004, 0.014, ['rgba(255,214,150,0.95)', 'rgba(160,230,255,0.95)', 'rgba(255,170,220,0.95)'][i % 3], 'rgba(255,255,255,0)'); }
      ctx.restore();
    } },
  ],
  hero: (P, rnd) => [{ d: 0.27, ext: [-0.8, 0.8, -0.9, 0.7], ppu: 800, draw: (ctx, X, Y, S) => {   // 앞: 눈 둔덕(반짝임) · 눈 쌓인 솔가지 · 초점 밖 눈송이
    ctx.fillStyle = vg(ctx, Y, -0.22, -0.9, '#9cb6e2', '#2a3e6c'); ctx.beginPath(); ctx.moveTo(X(-0.8), Y(-0.9)); trace(ctx, X, Y, -0.8, 0.8, x => -0.28 + 0.05 * Math.sin(x * 3 + 1) + 0.04 * G(x, 0.5, 0.2)); ctx.lineTo(X(0.8), Y(-0.9)); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 70; i++) { ctx.globalAlpha = 0.4 + rnd() * 0.6; ctx.fillStyle = rnd() < 0.3 ? '#bff4ff' : '#ffffff'; spark4(ctx, X(-0.8 + rnd() * 1.6), Y(-0.3 - rnd() * 0.4), S(0.004 + rnd() * 0.008)); } ctx.restore(); ctx.globalAlpha = 1;
    for (const [sx, y0] of [[-1, 0.62], [1, 0.58]]) {                                                                   // 위 모서리 솔가지(어두운 실루엣 + 눈)
      for (let k = 0; k < 7; k++) {
        const x = sx * (0.8 - k * 0.055), y = y0 - k * 0.022, len = 0.12 - k * 0.01;
        ctx.fillStyle = '#0a1426'; ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(len), S(0.018), sx * 0.25, 0, TAU); ctx.fill();
        ctx.fillStyle = P.snow[0]; ctx.beginPath(); ctx.ellipse(X(x), Y(y + 0.008), S(len * 0.8), S(0.008), sx * 0.25, Math.PI, 0); ctx.fill();
      }
    }
    for (let i = 0; i < 14; i++) { const x = -0.8 + rnd() * 1.6, y = -0.6 + rnd() * 1.2, r = 0.012 + rnd() * 0.03; blurFill({ ctx, S }, S(r * 0.6), 0.22 + rnd() * 0.25, () => { ctx.beginPath(); ctx.arc(X(x), Y(y), S(r), 0, TAU); }, '#ffffff'); }
  } }],
  float: { n: 170, size: 0.034, color: 0xffffff, v: [0.025, 0.06], sway: 0.05, opacity: 0.9 },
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
