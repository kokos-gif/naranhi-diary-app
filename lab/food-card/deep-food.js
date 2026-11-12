// 맛집 카드 3D — 도시 카드와 같은 문법(11/12 대표: "퀄리티는 최소 도시 · 관광지 수준 · 그 지역과 음식을 같이").
// 뒤 = 그 도시의 3D 풍경(도시 카드 장면 판을 그대로 쓴다. 장면이 없는 인천 · 대전 · 의정부는 같은 도구로 새로 그림)
// 앞 = 창가 식탁 위 음식(dish3d.js: 비스듬히 본 그릇 · 쌓인 면 · 고명 · 국물 · 수저 · 반찬)
// 유리 = 도시 카드와 같은 인쇄 틀(틀 · 꺾쇠 · 좌표 · 둥근 글자 도장 · 큰 이름 · 바코드 · 네모 코드)에 FOOD CARD 시리즈.
// 하늘 · 해 · 구름 · 새 판은 도시 카드(lab/city-card2/deep-world.js)에서 내보내지 않아 그대로 옮겨 적었다(원본은 고치지 않는다).
import { rngFrom, rr, T, block, ringText, spark4, sparkPath, barcode, KR, GEO } from '../city-card2/draw.js';
import { TAU, HOR, WIDE, G, vg, trace, fillBelow, poly, disc, pines, hanokRoof, pineTree, hazeLayer, ridgeLayer, hillsLayer, sidesLayer, seaBand } from '../city-card2/deep-world.js';
import { DEEP } from '../city-card2/deep-cities.js';
import { FOODS } from '../../src/food.js';
import { tableLayer, dishLayer, steamLayer } from './dish3d.js';
import { foodBack } from './scene.js';

export { FOODS, foodBack };
export const foodById = id => FOODS.find(f => f.id === id) ?? null;

// ───────────────────────── 도시 카드에서 옮긴 판(하늘 · 해/달 · 구름 · 새/별빛) ─────────────────────────
const skyLayer = (P, rnd) => ({ d: 3.0, ext: [-2.6, 2.6, -2.0, 2.4], ppu: 190, draw: (ctx, X, Y, S) => {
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
  ctx.globalAlpha = 1;
} });
const orbLayer = P => { const o = P.orb; return { d: 2.7, ext: [o.x - 0.62, o.x + 0.62, o.y - 0.62, o.y + 0.62], ppu: 420, draw: (ctx, X, Y, S) => {
  const g = ctx.createRadialGradient(X(o.x), Y(o.y), S(o.r * 0.8), X(o.x), Y(o.y), S(0.62));
  g.addColorStop(0, o.g0); g.addColorStop(1, o.g1); ctx.fillStyle = g; ctx.fillRect(0, 0, S(1.24), S(1.24));
  ctx.fillStyle = '#ffffff';
  for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) {
    const x = (i + (j & 1) * 0.5) * 0.028, y = j * 0.0245, d = Math.hypot(x, y);
    if (d < o.r + 0.02 || d > 0.56) continue;
    ctx.globalAlpha = P.night ? 0.22 : 0.42; disc(ctx, X, Y, S, o.x + x, o.y + y, 0.0095 * (1 - (d - o.r) / (0.56 - o.r))); ctx.fill();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S(0.004);
  ctx.globalAlpha = 0.6; disc(ctx, X, Y, S, o.x, o.y, o.r + 0.03); ctx.stroke();
  ctx.globalAlpha = 0.4; ctx.setLineDash([S(0.012), S(0.014)]); disc(ctx, X, Y, S, o.x, o.y, o.r + 0.07); ctx.stroke(); ctx.setLineDash([]);
  ctx.globalAlpha = 1; ctx.fillStyle = o.color; disc(ctx, X, Y, S, o.x, o.y, o.r); ctx.fill();
  if (P.night) { ctx.fillStyle = 'rgba(170,175,160,0.45)'; for (const [dx, dy, r] of [[-0.04, 0.03, 0.03], [0.045, -0.02, 0.022], [0.01, 0.06, 0.014], [-0.05, -0.05, 0.018], [0.06, 0.05, 0.012]]) { const k = o.r / 0.13; disc(ctx, X, Y, S, o.x + dx * k, o.y + dy * k, r * k); ctx.fill(); } }
} }; };
const cloudLayer = (P, rnd) => ({ d: 2.4, ext: [-1.9, 1.9, -0.1, 1.1], ppu: 360, draw: (ctx, X, Y, S) => {
  ctx.fillStyle = P.cloud;
  for (let i = 0; i < 13; i++) {
    const x = -1.85 + rnd() * 3.4, y = HOR + 0.36 + rnd() * 0.6, w = 0.22 + rnd() * 0.4, h = 0.026 + rnd() * 0.02;
    ctx.globalAlpha = 0.45 + rnd() * 0.4;
    rr(ctx, X(x), Y(y), S(w), S(h), S(h / 2)); ctx.fill();
    rr(ctx, X(x + w * 0.18), Y(y + h * 0.8), S(w * 0.55), S(h), S(h / 2)); ctx.fill();
    rr(ctx, X(x - w * 0.12), Y(y - h * 0.8), S(w * 0.7), S(h * 0.8), S(h * 0.4)); ctx.fill();
  }
  ctx.globalAlpha = 1;
} });
const nearLayer = P => ({ d: 0.22, ext: [-0.7, 0.7, 0.0, 0.62], ppu: 700, tick: (m, t, i) => { m.position.x = m.userData.x + Math.sin(t * 0.3 + i) * 0.04; }, draw: (ctx, X, Y, S) => {
  if (P.night) { ctx.fillStyle = P.title; for (const [x, y, s] of [[-0.3, 0.5, 0.03], [0.22, 0.42, 0.02], [0.4, 0.56, 0.026], [-0.05, 0.3, 0.014], [-0.5, 0.25, 0.018], [0.56, 0.2, 0.016]]) { ctx.globalAlpha = 0.9; spark4(ctx, X(x), Y(y), S(s)); } ctx.globalAlpha = 1; return; }
  ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
  for (const [x, y, s] of [[0.2, 0.42, 0.034], [0.31, 0.5, 0.022], [0.06, 0.52, 0.018], [-0.36, 0.36, 0.026], [-0.25, 0.44, 0.015], [0.5, 0.3, 0.02]]) {
    ctx.lineWidth = S(s * 0.13);
    ctx.beginPath(); ctx.moveTo(X(x - s), Y(y + s * 0.1)); ctx.quadraticCurveTo(X(x - s * 0.45), Y(y + s * 0.75), X(x), Y(y)); ctx.quadraticCurveTo(X(x + s * 0.45), Y(y + s * 0.75), X(x + s), Y(y + s * 0.1)); ctx.stroke();
  }
} });

// 일반 건물 줄(특정 건물 아님): 지붕 몇 모양 + 창 불빛
function skyline(ctx, X, Y, S, P, rnd, x0, x1, base, hMax) {
  for (let x = x0; x < x1;) {
    const w = 0.022 + rnd() * 0.03, h = 0.015 + rnd() * hMax;
    ctx.fillStyle = P.land; ctx.fillRect(X(x), Y(base + h), S(w), S(h + 0.01));
    if (rnd() < 0.3) { poly(ctx, X, Y, [[x, base + h], [x + w, base + h], [x + w / 2, base + h + w * 0.35]]); ctx.fill(); }
    ctx.fillStyle = P.win;
    for (let yy = base + 0.005; yy < base + h - 0.005; yy += 0.007) for (let xx = x + 0.004; xx < x + w - 0.004; xx += 0.006) if (rnd() < (P.night ? 0.5 : 0.3)) { ctx.globalAlpha = P.night ? 0.6 + rnd() * 0.4 : 0.35; ctx.fillRect(X(xx), Y(yy + 0.003), S(0.003), S(0.0035)); }
    ctx.globalAlpha = 1; x += w + 0.003 + rnd() * 0.01;
  }
}

// ───────────────────────── 도시 장면이 없는 곳(같은 도구로 새로) ─────────────────────────
// 인천: 섬 · 바다 위 긴 사장교 · 바닷가 차이나타운 문(패루)
const IC = { haze: x => HOR + 0.035 + 0.06 * G(x, -1.0, 0.45) + 0.05 * G(x, 1.1, 0.5) + 0.01 * Math.sin(x * 9), far: x => HOR - 0.004 + 0.05 * G(x, -0.45, 0.22) + 0.04 * G(x, 1.2, 0.3) + 0.03 * G(x, -1.4, 0.3) };
const INCHEON = {
  pal: { ...DEEP.busan.pals[0], name: '노을 항구', seed: 211, mid: ['#6a3a8a', '#3b1a6c'], tree: '#2e1258', side: ['#4a2276', '#2a1052'], gateR: '#d8344a', gateG: '#2f9a7a', gateGold: '#ffd36a' },
  layers: (P, rnd) => [
    hazeLayer(P, IC.haze), ridgeLayer(P, IC.far), seaBand(P, rnd),
    { d: 1.7, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {                    // 바다 위 사장교(긴 상판 · 주탑 둘 · 부채꼴 줄)
      const dk = HOR + 0.012; ctx.strokeStyle = P.bridge; ctx.fillStyle = P.bridge;
      ctx.fillRect(X(-1.7), Y(dk + 0.006), S(3.4), S(0.006));
      for (let x = -1.6; x < 1.7; x += 0.09) ctx.fillRect(X(x), Y(dk), S(0.004), S(0.012));
      for (const tx of [0.12, 0.62]) {
        ctx.lineWidth = S(0.006); ctx.beginPath(); ctx.moveTo(X(tx - 0.02), Y(dk)); ctx.lineTo(X(tx), Y(dk + 0.2)); ctx.lineTo(X(tx + 0.02), Y(dk)); ctx.stroke();
        ctx.strokeStyle = P.cable; ctx.globalAlpha = 0.75; ctx.lineWidth = S(0.0015);
        for (let k = 1; k <= 9; k++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(X(tx), Y(dk + 0.19 - k * 0.006)); ctx.lineTo(X(tx + s * k * 0.026), Y(dk + 0.012)); ctx.stroke(); }
        ctx.globalAlpha = 1; ctx.strokeStyle = P.bridge;
      }
    } },
    { d: 1.15, ext: [-1.9, 0.0, HOR - 0.12, HOR + 0.3], ppu: 900, draw: (ctx, X, Y, S) => {   // 왼쪽 바닷가 땅 · 낮은 집 · 패루
      const land = x => HOR + 0.03 + 0.02 * Math.sin(x * 5) - 0.06 * Math.max(0, (x + 0.12) / 0.12);
      fillBelow(ctx, X, Y, [-1.9, 0.0, HOR - 0.12, 0], land, vg(ctx, Y, HOR + 0.05, HOR - 0.1, P.side[0], P.side[1]));
      skyline(ctx, X, Y, S, P, rnd, -1.0, -0.5, HOR + 0.03, 0.035); skyline(ctx, X, Y, S, P, rnd, -0.32, -0.12, HOR + 0.03, 0.03);
      const gx = -0.41, gb = HOR + 0.035, gw = 0.15;                       // 패루: 붉은 기둥 넷 · 초록 기와 세 겹 · 금빛 현판
      ctx.fillStyle = P.gateR; for (const dx of [-0.065, -0.028, 0.028, 0.065]) ctx.fillRect(X(gx + dx - 0.005), Y(gb + 0.11), S(0.01), S(0.11));
      ctx.fillRect(X(gx - 0.075), Y(gb + 0.088), S(0.15), S(0.012)); ctx.fillStyle = P.gateGold; ctx.fillRect(X(gx - 0.022), Y(gb + 0.104), S(0.044), S(0.014));
      for (const [y, w, h] of [[gb + 0.11, gw * 1.15, 0.035], [gb + 0.145, gw * 0.62, 0.028], [gb + 0.135, gw * 0.4, 0.022]]) {
        hanokRoof(ctx, X, Y, S, gx, y, w, h, P.gateG, '#1d5a48');
        ctx.fillStyle = P.gateGold; ctx.fillRect(X(gx - w * 0.24), Y(y + 0.002), S(w * 0.48), S(0.004));
      }
    } },
    { d: 0.95, ext: WIDE, ppu: 420, draw: (ctx, X, Y, S) => { ctx.fillStyle = vg(ctx, Y, HOR - 0.03, HOR - 0.3, P.wave[0][0], P.wave[1][1]); ctx.fillRect(0, Y(HOR - 0.03), X(WIDE[1]), S(0.4)); } },
  ],
};
// 대전: 맑은 아침 · 먼 산 · 강 · 엑스포 탑(가는 탑 + 둥근 고리) · 아치 다리 · 건물
const DJ = { haze: x => HOR + 0.06 + 0.05 * Math.sin(x * 2.3 + 1) + 0.02 * Math.sin(x * 6), far: x => HOR + 0.02 + 0.09 * G(x, -0.9, 0.4) + 0.12 * G(x, 0.9, 0.45) + 0.04 * Math.sin(x * 5) * 0.4, hill: x => HOR - 0.01 + 0.03 * Math.sin(x * 4 + 1) + 0.02 * Math.sin(x * 9) };
const DAEJEON = {
  pal: { name: '맑은 아침', seed: 213, frame: 0xeef0f6, title: '#ffffff', sub: '#fff4dc', glint: '#fff8e0',
    sky: [[0, '#2f5fd0'], [0.45, '#79a8f0'], [0.78, '#ffd2b8'], [1, '#fff0d8']],
    orb: { x: -0.28, y: 0.27, r: 0.07, color: '#fffbe8', g0: 'rgba(255,244,214,0.85)', g1: 'rgba(255,200,150,0)' },
    band: '#fff6e0', cloud: '#ffffff', haze: ['#c4cdee', '#a2b0de'], far: ['#8a9cd6', '#6276b8'], rim: '#ffffff',
    mid: ['#6a9a8a', '#3e6c68'], tree: '#2e5450', side: ['#4e7a6c', '#2c4e48'], land: '#5a6a9a', win: '#fff2c8', river: ['#d8e8fa', '#88b0dc'],
    tower: '#f6f4fa', towerShade: '#a2acd0', ring: '#ffd9a8', bridge: '#f0eef6', dust: 0xfff4dc, back: { paper: '#f2eee4', ink: '#2a3150' } },
  layers: (P, rnd) => [
    hazeLayer(P, DJ.haze), ridgeLayer(P, DJ.far), hillsLayer(P, rnd, DJ.hill, 1.6),
    { d: 1.35, ext: [-1.9, 1.9, HOR - 0.12, HOR + 0.5], ppu: 760, draw: (ctx, X, Y, S) => {   // 강 · 건물 · 탑 · 아치 다리
      ctx.fillStyle = vg(ctx, Y, HOR - 0.01, HOR - 0.1, P.river[0], P.river[1]); ctx.fillRect(0, Y(HOR - 0.01), X(1.9), S(0.11));
      skyline(ctx, X, Y, S, P, rnd, -1.9, -0.36, HOR - 0.008, 0.06); skyline(ctx, X, Y, S, P, rnd, 0.82, 1.9, HOR - 0.008, 0.06);
      const tx = -0.27, tb = HOR - 0.008, th = 0.4;                        // 탑: 세 다리 · 가늘어지는 몸 · 둥근 고리 · 첨탑
      ctx.fillStyle = P.towerShade; poly(ctx, X, Y, [[tx - 0.04, tb], [tx - 0.006, tb + th * 0.55], [tx + 0.006, tb + th * 0.55], [tx + 0.04, tb]]); ctx.fill();
      ctx.fillStyle = P.tower; poly(ctx, X, Y, [[tx - 0.026, tb], [tx - 0.004, tb + th], [tx + 0.002, tb + th], [tx + 0.01, tb]]); ctx.fill();
      ctx.fillStyle = P.tower; disc(ctx, X, Y, S, tx, tb + th * 0.68, 0.022); ctx.fill();
      ctx.strokeStyle = P.towerShade; ctx.lineWidth = S(0.002); for (const k of [-0.6, 0, 0.6]) { ctx.beginPath(); ctx.ellipse(X(tx), Y(tb + th * 0.68 + k * 0.012), S(0.022 * Math.cos(k * 0.9)), S(0.004), 0, 0, TAU); ctx.stroke(); }
      ctx.strokeStyle = P.ring; ctx.lineWidth = S(0.004); ctx.beginPath(); ctx.ellipse(X(tx), Y(tb + th * 0.68), S(0.04), S(0.009), 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = P.tower; ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.moveTo(X(tx - 0.001), Y(tb + th)); ctx.lineTo(X(tx - 0.001), Y(tb + th + 0.06)); ctx.stroke();
      const a0 = 0.38, a1 = 0.8, dk = HOR + 0.004;                         // 아치 다리
      ctx.fillStyle = P.bridge; ctx.fillRect(X(a0 - 0.05), Y(dk + 0.006), S(a1 - a0 + 0.1), S(0.006));
      ctx.strokeStyle = P.bridge; ctx.lineWidth = S(0.005); ctx.beginPath(); ctx.moveTo(X(a0), Y(dk)); ctx.quadraticCurveTo(X((a0 + a1) / 2), Y(dk + 0.16), X(a1), Y(dk)); ctx.stroke();
      ctx.lineWidth = S(0.0015); for (let i = 1; i < 12; i++) { const t = i / 12, x = a0 + (a1 - a0) * t, y = dk + 0.16 * 2 * t * (1 - t) * 0.98; ctx.beginPath(); ctx.moveTo(X(x), Y(dk + 0.006)); ctx.lineTo(X(x), Y(y)); ctx.stroke(); }
    } },
    sidesLayer(P, rnd, x => HOR - 0.05 + 0.14 * G(x, -0.95, 0.3) + 0.12 * G(x, 1.0, 0.3), 1.1),
  ],
};
// 의정부: 화강암 바위산(겹친 봉우리) · 소나무 · 높은 철길 위 경전철 · 낮은 건물
const UJ = { haze: x => HOR + 0.08 + 0.05 * Math.sin(x * 2.1) + 0.02 * Math.sin(x * 7), hill: x => HOR - 0.015 + 0.035 * Math.sin(x * 3.3 + 2) + 0.015 * Math.sin(x * 10) };
const PEAKS = [[-0.95, 0.15, 0.2], [-0.62, 0.24, 0.17], [-0.38, 0.19, 0.13], [-0.16, 0.27, 0.15], [0.08, 0.21, 0.13], [0.34, 0.3, 0.17], [0.62, 0.2, 0.16], [0.95, 0.16, 0.2]];
const rockTop = x => HOR + 0.04 + Math.max(0, ...PEAKS.map(([c, h, w]) => h * Math.pow(Math.max(0, 1 - ((x - c) / w) ** 2), 0.75))) + 0.006 * Math.sin(x * 23);
const UIJEONGBU = {
  pal: { name: '맑은 가을', seed: 215, frame: 0xeef0f6, title: '#ffffff', sub: '#fff4e0', glint: '#ffffff',
    sky: [[0, '#2a58c4'], [0.48, '#7ea6ec'], [0.8, '#f4d6cc'], [1, '#fff0e2']],
    orb: { x: 0.36, y: 0.3, r: 0.065, color: '#fffbe8', g0: 'rgba(255,244,214,0.85)', g1: 'rgba(255,200,150,0)' },
    band: '#fff6e8', cloud: '#ffffff', haze: ['#c6cfee', '#a8b4de'], far: ['#9aa6d8', '#7280bc'], rim: '#ffffff',
    rock: ['#e2dde0', '#a49ca8', '#6a6478'], pine: ['#4e7a5a', '#2c4e3a'], mid: ['#6e8e5a', '#46663e'], tree: '#2e4a2c', side: ['#5a7a4a', '#34502e'],
    land: '#6a6a90', win: '#fff2d0', rail: '#eef0f6', railShade: '#8a92ae', train: ['#ffffff', '#2f6fd8', '#ffc83a'], dust: 0xfff6e0, back: { paper: '#f2eee4', ink: '#2a3150' } },
  layers: (P, rnd) => [
    hazeLayer(P, UJ.haze, 2.4),
    { d: 2.0, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {                  // 바위산: 밝은 바위 면 · 그늘진 골 · 능선 소나무
      fillBelow(ctx, X, Y, WIDE, rockTop, vg(ctx, Y, HOR + 0.42, HOR, P.rock[0], P.rock[1]));
      ctx.save(); ctx.beginPath(); ctx.moveTo(X(WIDE[0]), Y(HOR - 0.2)); trace(ctx, X, Y, WIDE[0], WIDE[1], rockTop); ctx.lineTo(X(WIDE[1]), Y(HOR - 0.2)); ctx.closePath(); ctx.clip();
      for (const [c, h] of PEAKS) { ctx.fillStyle = P.rock[2]; ctx.globalAlpha = 0.45; poly(ctx, X, Y, [[c, HOR + 0.04 + h], [c + 0.07, HOR + 0.02], [c + 0.015, HOR + 0.02]]); ctx.fill();
        ctx.strokeStyle = P.rock[2]; ctx.globalAlpha = 0.35; ctx.lineWidth = S(0.0025); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(X(c - 0.02 + k * 0.012), Y(HOR + 0.04 + h * (0.85 - k * 0.12))); ctx.lineTo(X(c - 0.04 + k * 0.016), Y(HOR + 0.04 + h * (0.35 - k * 0.05))); ctx.stroke(); } }
      ctx.globalAlpha = 1; ctx.restore();
      ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.7; ctx.lineWidth = S(0.003); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], rockTop); ctx.stroke(); ctx.globalAlpha = 1;
      pines(ctx, X, Y, S, rnd, WIDE, x => HOR + 0.06 + 0.02 * Math.sin(x * 8), P.pine[1]);
    } },
    hillsLayer(P, rnd, UJ.hill, 1.6),
    { d: 1.3, ext: [-1.9, 1.9, HOR - 0.1, HOR + 0.2], ppu: 760, draw: (ctx, X, Y, S) => {   // 낮은 건물 · 높은 철길 · 두 칸 경전철
      skyline(ctx, X, Y, S, P, rnd, -1.9, 1.9, HOR - 0.02, 0.04);
      const ry = HOR + 0.055; ctx.fillStyle = P.railShade; for (let x = -1.8; x < 1.9; x += 0.14) ctx.fillRect(X(x - 0.006), Y(ry), S(0.012), S(ry - HOR + 0.02));
      ctx.fillStyle = P.rail; ctx.fillRect(X(-1.9), Y(ry + 0.012), S(3.8), S(0.012)); ctx.fillStyle = P.railShade; ctx.fillRect(X(-1.9), Y(ry + 0.001), S(3.8), S(0.003));
      for (const [x0, i] of [[-0.62, 0], [-0.47, 1]]) { const [w, b, y2] = P.train;                 // 차량(흰 몸 · 파란 띠 · 노란 앞)
        ctx.fillStyle = w; rr(ctx, X(x0), Y(ry + 0.05), S(0.14), S(0.038), S(0.01)); ctx.fill();
        ctx.fillStyle = b; ctx.fillRect(X(x0), Y(ry + 0.026), S(0.14), S(0.006));
        ctx.fillStyle = '#2a3150'; for (let k = 0; k < 5; k++) ctx.fillRect(X(x0 + 0.012 + k * 0.025), Y(ry + 0.044), S(0.016), S(0.01));
        if (i) { ctx.fillStyle = y2; rr(ctx, X(x0 + 0.12), Y(ry + 0.05), S(0.02), S(0.038), S(0.008)); ctx.fill(); } }
    } },
    sidesLayer(P, rnd, x => HOR - 0.05 + 0.13 * G(x, -1.0, 0.3) + 0.13 * G(x, 1.05, 0.3), 1.1),
  ],
};

// ───────────────────────── 음식별 장면 · 유리 글자 ─────────────────────────
const fromCity = (id, pi) => ({ pal: DEEP[id].pals[pi], layers: DEEP[id].layers });
const SCENE = {
  jjajang: INCHEON, makguksu: fromCity('gangneung', 0), bread: DAEJEON, bibimbap: fromCity('jeonju', 0),
  gukbap: fromCity('busan', 1), budae: UIJEONGBU, mulhoe: fromCity('sokcho', 0), galbi: fromCity('hwaseong', 1),
};
const META = {
  jjajang: { ll: [126.6216, 37.4756], sub: '인천 · 춘장 · 양파 · 오이채', ring: 'INCHEON·JJAJANGMYEON·PORT·', mark: '바다 위 사장교 · 차이나타운 문', seed: 6101 },
  makguksu: { ll: [128.8761, 37.7519], sub: '강릉 · 메밀면 · 양념 · 동치미', ring: 'GANGNEUNG·MAKGUKSU·BUCKWHEAT·', mark: '경포 바다 · 누각 · 소나무', seed: 6102 },
  bread: { ll: [127.3845, 36.3504], sub: '대전 · 소보로 · 단팥 · 갓 구운 빵', ring: 'DAEJEON·BAKERY·FRESH BREAD·', mark: '엑스포 탑 · 아치 다리 · 강', seed: 6103 },
  bibimbap: { ll: [127.1480, 35.8242], sub: '전주 · 놋그릇 · 나물 일곱 가지 · 노른자', ring: 'JEONJU·BIBIMBAP·HANOK·', mark: '한옥 지붕 · 성당 · 초롱', seed: 6104 },
  gukbap: { ll: [129.0750, 35.1798], sub: '부산 · 뽀얀 국물 · 수육 · 송송 파', ring: 'BUSAN·DWAEJI GUKBAP·SOUP·', mark: '밤바다 · 현수교 · 높은 건물', seed: 6105 },
  budae: { ll: [127.0338, 37.7381], sub: '의정부 · 햄 · 소시지 · 라면 사리', ring: 'UIJEONGBU·BUDAE JJIGAE·STEW·', mark: '바위산 · 높은 철길 · 경전철', seed: 6106 },
  mulhoe: { ll: [128.5918, 38.2070], sub: '속초 · 살얼음 육수 · 회 · 오이 · 배', ring: 'SOKCHO·MULHOE·COLD SOUP·', mark: '울산바위 · 항구 · 등대', seed: 6107 },
  galbi: { ll: [127.0286, 37.2636], sub: '수원 · 숯불 · 큰 갈비 · 상추쌈', ring: 'SUWON·GALBI·CHARCOAL·', mark: '성곽 야경 · 문루', seed: 6108 },
};

// ───────────────────────── 11/13 블랙 · 골드 맛집 카드 ─────────────────────────
// 대표 지시: "배경이 다 똑같다 → 검은 바탕에 고급스러운 금빛 선(블랙 신용카드처럼) · 음식이 부각되게 · 글씨도 골드톤".
// 음식 = Codex CLI 그림 생성 투명 PNG(art/<id>.png, 프롬프트 · 생성 횟수 = art/생성기록.json). 도시 풍경 · 식탁 · 코드 그릇 판은 이 카드에서 쓰지 않는다.
// 판(먼 것부터): 검은 바탕 + 금빛 기요셰 선 · 금빛 조명 · 그림자 + 음식 · 금 가루. 유리 = foodGoldGlass(축제 카드는 옛 foodGlass 그대로).
const ART = {};
// 그림을 다 읽은 뒤에 그려야 한다(판 그리기는 동기). 그림을 못 읽은 종은 음식 없이 바탕 · 글씨만 나온다
export const foodArtReady = typeof Image === 'undefined' ? Promise.resolve() : Promise.all(FOODS.map(f => new Promise(res => {
  const im = new Image(); im.onload = () => { ART[f.id] = im; res(); }; im.onerror = () => res(); im.src = new URL(`./art/${f.id}.png`, import.meta.url).href;
})));
const GOLD_LINE = a => `rgba(214, 178, 96, ${a})`, GOLD_MASK = '#2c2c2c';
const blackLayer = P => ({ d: 0.9, ext: [-1.5, 1.5, -1.8, 1.8], ppu: 380, draw: (ctx, X, Y, S) => {
  const g = ctx.createRadialGradient(X(0), Y(0.04), S(0.04), X(0), Y(0.04), S(1.25));
  g.addColorStop(0, '#221b12'); g.addColorStop(0.42, '#0d0c0b'); g.addColorStop(1, '#030303');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S(3), S(3.6));
  const ph0 = (P.meta.seed % 97) * 0.07;   // 종마다 무늬 결이 조금씩 다르게(같은 카드는 늘 같게)
  ctx.lineWidth = S(0.0016);
  // 위 · 아래 띠: 서로 엇갈린 물결 선(기요셰)
  for (const [cy, amp] of [[0.5, 0.06], [-0.47, 0.05]]) for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = GOLD_LINE(i % 4 === 0 ? 0.2 : 0.09); ctx.beginPath();
    for (let s = 0; s <= 300; s++) {
      const x = -1.5 + s / 300 * 3, y = cy + Math.sin(x * 5.4 + i * 0.26 + ph0) * amp * Math.cos(x * 1.1 - i * 0.05) + (i - 12) * 0.0042;
      if (s) ctx.lineTo(X(x), Y(y)); else ctx.moveTo(X(x), Y(y));
    }
    ctx.stroke();
  }
  // 음식 뒤 장미 무늬(동심 물결 고리)
  for (let r = 0; r < 30; r++) {
    const R = 0.2 + r * 0.0125; ctx.strokeStyle = GOLD_LINE(r % 5 === 0 ? 0.13 : 0.05); ctx.beginPath();
    for (let a = 0; a <= 360; a += 2) { const t = a * Math.PI / 180, q = R + 0.011 * Math.sin(t * 14 + r * 0.45 + ph0); const x = Math.cos(t) * q, y = 0.03 + Math.sin(t) * q; if (a) ctx.lineTo(X(x), Y(y)); else ctx.moveTo(X(x), Y(y)); }
    ctx.closePath(); ctx.stroke();
  }
} });
const spotLayer = () => ({ d: 0.35, ext: [-0.75, 0.75, -0.75, 0.8], ppu: 300, add: true, opacity: 0.55, draw: (ctx, X, Y, S) => {
  const g = ctx.createRadialGradient(X(0), Y(0.06), 0, X(0), Y(0.06), S(0.6));
  g.addColorStop(0, 'rgba(255, 214, 140, 0.55)'); g.addColorStop(0.45, 'rgba(200, 140, 60, 0.18)'); g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S(1.5), S(1.55));
} });
const plateLayer = P => ({ d: 0.1, ext: [-0.47, 0.47, -0.42, 0.5], ppu: 1100, draw: (ctx, X, Y, S) => {
  const im = ART[P.f.id]; if (!im) return;
  ctx.save(); ctx.filter = `blur(${S(0.03).toFixed(1)}px)`; ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';   // 바닥 그림자
  ctx.beginPath(); ctx.ellipse(X(0), Y(-0.27), S(0.33), S(0.055), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.drawImage(im, X(-0.42), Y(0.46), S(0.84), S(0.84));
} });
// 카드 한 장의 값: 검은 바탕 · 금빛 틀 + 음식
export function foodDeepPalette(f) {
  const sc = SCENE[f.id], m = META[f.id];
  return { ...sc.pal, f, c: { ll: m.ll, mark: m.mark }, meta: m, frame: 0xc8a457, night: true, dust: 0xe9c77c };
}
export function foodDeepSpecs(P) {
  return [blackLayer(P), spotLayer(P), plateLayer(P),
    { points: true, d0: 0.25, d1: 1.8, n: 70, size: 0.016, sprite: 'soft', v: [0.002, 0.005], sway: 0.02, color: 0xe9c77c, opacity: 0.5, add: true }];
}
// 금박 글씨: 글자마다 원점 기준 세로 금 그라데이션(T 는 글자 자리로 옮겨 그리므로 그라데이션도 그 자리 기준)
function goldText(ctx, s, x, y, { size, weight = 800, family = GEO, ls = 0, align = 'left', mask = false, soft = false }) {
  ctx.save(); ctx.translate(x, y);
  ctx.font = `${weight} ${size}px ${family}`; ctx.letterSpacing = ls + 'px'; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  if (mask) ctx.fillStyle = soft ? '#141414' : GOLD_MASK;   // 무지개 막은 아주 옅게(금빛이 초록 · 분홍으로 물들지 않게) — 기울일 때 빛줄만 살짝
  else if (soft) ctx.fillStyle = 'rgba(222, 192, 124, 0.78)';
  else { const g = ctx.createLinearGradient(0, -size, 0, size * 0.15); g.addColorStop(0, '#fff3c8'); g.addColorStop(0.45, '#e2bd66'); g.addColorStop(0.7, '#b58635'); g.addColorStop(1, '#f1d48e'); ctx.fillStyle = g; }
  ctx.fillText(s, 0, 0); ctx.restore();
}
export function foodGoldGlass(ctx, X, Y, S, P, mask) {
  const f = P.f, L = -0.4, R = 0.4;
  const line = a => (mask ? GOLD_MASK : GOLD_LINE(a));
  // 틀: 금 두 줄 + 모서리 꺾쇠
  ctx.strokeStyle = line(0.95); ctx.lineWidth = S(0.0032); rr(ctx, X(-0.443), Y(0.643), S(0.886), S(1.286), S(0.032)); ctx.stroke();
  ctx.strokeStyle = line(0.45); ctx.lineWidth = S(0.0014); rr(ctx, X(-0.428), Y(0.628), S(0.856), S(1.256), S(0.025)); ctx.stroke();
  ctx.strokeStyle = line(1); ctx.lineWidth = S(0.005);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x = sx * 0.41, y = sy * 0.61; ctx.beginPath(); ctx.moveTo(X(x), Y(y - sy * 0.045)); ctx.lineTo(X(x), Y(y)); ctx.lineTo(X(x - sx * 0.045), Y(y)); ctx.stroke(); }
  // 위: 번호 · 시리즈 / 오른쪽 금빛 칩
  goldText(ctx, `NO.F${f.no}`, X(L), Y(0.548), { size: S(0.027), ls: S(0.006), mask });
  goldText(ctx, 'LOCAL TASTE COLLECTION', X(L), Y(0.512), { size: S(0.0135), weight: 700, ls: S(0.005), mask, soft: true });
  const cx = 0.27, cy = 0.555, cw = 0.12, ch = 0.088;
  if (!mask) { const g = ctx.createLinearGradient(X(cx), Y(cy), X(cx + cw), Y(cy - ch)); g.addColorStop(0, '#f6e2a6'); g.addColorStop(0.5, '#c79a45'); g.addColorStop(1, '#efd38c'); ctx.fillStyle = g; } else ctx.fillStyle = GOLD_MASK;
  rr(ctx, X(cx), Y(cy), S(cw), S(ch), S(0.014)); ctx.fill();
  ctx.strokeStyle = mask ? '#777' : 'rgba(90, 62, 20, 0.55)'; ctx.lineWidth = S(0.0022);
  ctx.beginPath(); ctx.moveTo(X(cx + cw * 0.33), Y(cy)); ctx.lineTo(X(cx + cw * 0.33), Y(cy - ch)); ctx.moveTo(X(cx + cw * 0.67), Y(cy)); ctx.lineTo(X(cx + cw * 0.67), Y(cy - ch));
  ctx.moveTo(X(cx), Y(cy - ch / 2)); ctx.lineTo(X(cx + cw * 0.33), Y(cy - ch / 2)); ctx.moveTo(X(cx + cw * 0.67), Y(cy - ch / 2)); ctx.lineTo(X(cx + cw), Y(cy - ch / 2)); ctx.stroke();
  // 아래: 금 구분선 · 큰 이름 · 도시
  ctx.strokeStyle = line(0.7); ctx.lineWidth = S(0.002);
  ctx.beginPath(); ctx.moveTo(X(L), Y(-0.335)); ctx.lineTo(X(-0.02), Y(-0.335)); ctx.moveTo(X(0.02), Y(-0.335)); ctx.lineTo(X(R), Y(-0.335)); ctx.stroke();
  ctx.fillStyle = mask ? GOLD_MASK : '#e2bd66'; ctx.beginPath(); ctx.moveTo(X(0), Y(-0.322)); ctx.lineTo(X(0.012), Y(-0.335)); ctx.lineTo(X(0), Y(-0.348)); ctx.lineTo(X(-0.012), Y(-0.335)); ctx.closePath(); ctx.fill();
  const big = f.dish.length > 3 ? 0.092 : 0.112;
  goldText(ctx, f.dish, X(L), Y(-0.47), { size: S(big), weight: 900, family: KR, ls: S(-0.002), mask });
  goldText(ctx, f.city, X(R), Y(-0.415), { size: S(0.034), weight: 800, family: KR, align: 'right', mask });
  goldText(ctx, f.cityEn, X(R), Y(-0.452), { size: S(0.0135), weight: 700, ls: S(0.005), align: 'right', mask, soft: true });
  goldText(ctx, f.en, X(L), Y(-0.53), { size: S(0.02), weight: 800, ls: S(0.008), mask, soft: true });
  goldText(ctx, `F${f.no}  ·  ${f.cityEn.slice(0, 3)}  ·  2026`, X(L), Y(-0.588), { size: S(0.0145), weight: 700, ls: S(0.006), mask, soft: true });
  ctx.fillStyle = mask ? GOLD_MASK : '#e2bd66'; spark4(ctx, X(R - 0.02), Y(-0.575), S(0.022));
}

// ───────────────────────── 유리 면 인쇄(도시 카드와 같은 틀) ─────────────────────────
export function foodGlass(ctx, X, Y, S, P, mask) {
  const f = P.f, m = P.meta, C = mask ? '#ffffff' : P.title, D = mask ? '#8a8a8a' : P.sub, L = -0.415, R = 0.415, EN3 = f.cityEn.slice(0, 3);
  if (!mask) {
    const gr = ctx.createLinearGradient(0, Y(-0.33), 0, Y(-0.665)); gr.addColorStop(0, 'rgba(8,6,20,0)'); gr.addColorStop(0.3, 'rgba(8,6,20,0.45)'); gr.addColorStop(1, 'rgba(8,6,20,0.72)');
    ctx.fillStyle = gr; ctx.fillRect(0, Y(-0.3), X(0.465), S(0.37));
    ctx.fillStyle = 'rgba(8,6,40,0.28)'; disc(ctx, X, Y, S, 0.32, 0.44, 0.088); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,20,0.5)'; ctx.shadowBlur = S(0.02); ctx.shadowOffsetY = S(0.004);
  }
  ctx.strokeStyle = C; ctx.globalAlpha = 0.6; ctx.lineWidth = S(0.0022); rr(ctx, X(-0.443), Y(0.643), S(0.886), S(1.286), S(0.032)); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = S(0.005);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x = sx * 0.425, y = sy * 0.625; ctx.beginPath(); ctx.moveTo(X(x), Y(y - sy * 0.05)); ctx.lineTo(X(x), Y(y)); ctx.lineTo(X(x - sx * 0.05), Y(y)); ctx.stroke(); }
  ctx.lineWidth = S(0.002); ctx.globalAlpha = 0.7;
  for (let i = -8; i <= 8; i++) { const y = i * 0.05 + 0.1; ctx.beginPath(); ctx.moveTo(X(-0.443), Y(y)); ctx.lineTo(X(-0.443 + (i % 4 ? 0.008 : 0.016)), Y(y)); ctx.stroke(); }
  ctx.globalAlpha = 1;
  const [lon, lat] = m.ll;
  ctx.lineWidth = S(0.003); rr(ctx, X(L + 0.03), Y(0.602), S(0.3), S(0.048), S(0.024)); ctx.stroke();
  T(ctx, `NO.${P.code ?? 'F'}${f.no} · ${P.kindEn ?? 'FOOD CARD'}`, X(L + 0.18), Y(0.57), { family: GEO, weight: 800, size: S(0.019), ls: S(0.004), fill: C });
  T(ctx, `${lat.toFixed(4)}°N   ${lon.toFixed(4)}°E`, X(L + 0.035), Y(0.525), { family: GEO, weight: 700, size: S(0.016), ls: S(0.003), align: 'left', fill: D });
  T(ctx, m.sub, X(L + 0.035), Y(0.49), { family: KR, weight: 700, size: S(0.019), ls: S(0.002), align: 'left', fill: D });
  T(ctx, '3D CARD', X(R - 0.03), Y(0.572), { family: GEO, weight: 800, size: S(0.024), ls: S(0.006), align: 'right', fill: C });
  ctx.globalAlpha = 0.9; ringText(ctx, m.ring, X(0.32), Y(0.4), S(0.058), S(Math.min(0.0165, 0.36 / m.ring.length)), C);
  ctx.globalAlpha = 0.55; ctx.lineWidth = S(0.002); ctx.strokeStyle = C; disc(ctx, X, Y, S, 0.32, 0.4, 0.078); ctx.stroke(); disc(ctx, X, Y, S, 0.32, 0.4, 0.04); ctx.stroke();
  ctx.globalAlpha = 1; ctx.fillStyle = D; spark4(ctx, X(0.32), Y(0.4), S(0.028));
  T(ctx, `${P.tag ?? 'LOCAL TASTE'}  ·  ${P.kindEn ?? 'FOOD CARD'} SERIES  ·  ${EN3}`, X(0.432), Y(0.12), { family: GEO, weight: 700, size: S(0.013), ls: S(0.006), rot: Math.PI / 2, fill: D });
  // 제목: 영문 · 큰 한글 이름 · 오른쪽에 도시
  T(ctx, f.en, X(L + 0.035), Y(-0.372), { family: GEO, weight: 800, size: S(0.03), ls: S(f.en.length > 9 ? 0.004 : 0.01), align: 'left', fill: D });
  block(ctx, f.dish, { x: X(L + 0.03), top: Y(-0.385), h: S(0.092), w: f.dish.length > 4 ? S(0.5) : 0, align: 'left', fill: C });
  T(ctx, P.rightKo ?? `${f.city} 맛집`, X(R - 0.03), Y(-0.44), { family: KR, weight: 800, size: S(0.03), align: 'right', fill: C });
  T(ctx, f.cityEn, X(R - 0.03), Y(-0.465), { family: GEO, weight: 700, size: S(0.014), ls: S(0.005), align: 'right', fill: D });
  // 아래 띠: 바코드 · 별 넷 · 네모 코드
  ctx.strokeStyle = C; ctx.lineWidth = S(0.0025); ctx.globalAlpha = 0.75; ctx.setLineDash([S(0.012), S(0.01)]);
  ctx.beginPath(); ctx.moveTo(X(L + 0.03), Y(-0.49)); ctx.lineTo(X(R - 0.03), Y(-0.49)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  ctx.fillStyle = C; barcode(ctx, X(L + 0.035), Y(-0.515), S(0.25), S(0.062), m.seed);
  T(ctx, `${EN3}-${P.code ?? 'F'}${f.no}  ·  2026`, X(L + 0.035), Y(-0.607), { family: GEO, weight: 700, size: S(0.014), ls: S(0.004), align: 'left', fill: D });
  ctx.fillStyle = C; for (let i = 0; i < 4; i++) { sparkPath(ctx, X(-0.1 + i * 0.045), Y(-0.545), S(0.018)); ctx.fill(); }
  T(ctx, P.kindEn ?? 'FOOD CARD', X(-0.0325), Y(-0.6), { family: GEO, weight: 800, size: S(0.016), ls: S(0.005), fill: C });
  T(ctx, P.tag ?? 'LOCAL TASTE', X(0.185), Y(-0.545), { family: GEO, weight: 800, size: S(0.016), ls: S(0.004), fill: D });
  T(ctx, 'COLLECTION', X(0.185), Y(-0.575), { family: GEO, weight: 700, size: S(0.013), ls: S(0.004), fill: D });
  const n = 17, sz = 0.092, qx = R - 0.03 - sz, qy = -0.515, u = sz / n, qr = rngFrom(m.seed + 7);
  const corner = (cx, cy) => (cx < 5 && cy < 5) || (cx >= n - 5 && cy < 5) || (cx < 5 && cy >= n - 5);
  ctx.fillStyle = C;
  for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) if (!corner(cx, cy) && qr() < 0.48) ctx.fillRect(X(qx + cx * u), Y(qy - cy * u), S(u) + 0.5, S(u) + 0.5);
  ctx.lineWidth = S(u);
  for (const [fx, fy] of [[0, 0], [n - 5, 0], [0, n - 5]]) { ctx.strokeRect(X(qx + (fx + 0.5) * u), Y(qy - (fy + 0.5) * u), S(u * 4), S(u * 4)); ctx.fillRect(X(qx + (fx + 1.75) * u), Y(qy - (fy + 1.75) * u), S(u * 1.5), S(u * 1.5)); }
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

// 축제 카드(deep-festival.js)가 같이 쓰는 판 · 도구
export { skyLayer, orbLayer, cloudLayer, nearLayer, skyline, INCHEON };
