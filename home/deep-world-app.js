// 3D 카드(안쪽 깊이 카드, 최상위 등급)의 풍경 짜기와 유리 면 인쇄. 전부 Canvas 2D 로 그린다.
// 바탕은 lab/city-card-3d/world.js(앞 세션 시험작, 고치지 않음). 도시마다 장면(deep-cities.js)을 바꿔 끼우게 나눴다.
// 좌표는 "크게 볼 때 카드 위에서 보이는 자리"(카드 가운데 0, 위가 +, 창은 가로 ±0.465 · 세로 ±0.665). X · Y · S 가 픽셀로 바꿔 준다.
// 판 하나 = { d: 깊이, ext: [x0, x1, y0, y1], ppu: 해상도, draw(ctx, X, Y, S), add: 더하기 섞기, tick(판, 시간, 카드 번호) }.
// 최상위 등급이라 유리 면 인쇄에 홀로그램(기울기에 따라 무지개가 흐름)을 얹는다.
// ★ 앱용 사본(11/12 코덱스 D1): lab/city-card2/deep-world.js 원본은 그대로 두고 여기서만 고친다.
//   고친 곳: 유리 면 인쇄의 S 등급 · 일련번호는 그 여행의 상위 카드를 실제로 받았을 때(P.owned)만 그린다. 받기 전에는 "여행 기록" 표지.
import { block, T, KR, GEO, rngFrom, rr, ringText, sparkPath, spark4, barcode } from '../lab/city-card2/draw.js';

export const TAU = Math.PI * 2, HOR = -0.1, WIDE = [-1.9, 1.9, -1.15, 0.6];   // HOR = 수평선 높이, WIDE = 넓은 판의 범위(기울이거나 안에서 둘러봐도 끝이 안 보이게)
export const G = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ───────────────────────── 그림 도우미(카드 좌표) ─────────────────────────
export const vg = (ctx, Y, yTop, yBot, c0, c1) => { const g = ctx.createLinearGradient(0, Y(yTop), 0, Y(yBot)); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };
export const trace = (ctx, X, Y, x0, x1, f) => { for (let x = x0; x <= x1 + 1e-6; x += 0.006) ctx.lineTo(X(x), Y(f(x))); };
export const fillBelow = (ctx, X, Y, ext, f, fill) => { ctx.beginPath(); ctx.moveTo(X(ext[0]), Y(ext[2])); trace(ctx, X, Y, ext[0], ext[1], f); ctx.lineTo(X(ext[1]), Y(ext[2])); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
export const poly = (ctx, X, Y, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath(); };
export const disc = (ctx, X, Y, S, x, y, r) => { ctx.beginPath(); ctx.arc(X(x), Y(y), S(r), 0, TAU); };
export const pines = (ctx, X, Y, S, rnd, ext, f, fill) => {                 // 능선을 따라 선 작은 나무들
  ctx.fillStyle = fill;
  for (let x = ext[0]; x < ext[1]; x += 0.014 + rnd() * 0.014) { const h = 0.012 + rnd() * 0.018, y = f(x) - 0.003; poly(ctx, X, Y, [[x - h * 0.34, y], [x, y + h], [x + h * 0.34, y]]); ctx.fill(); }
};

// 팔작지붕 실루엣: 처마 끝이 들리고 용마루 양끝이 솟는다. eave = 처마 높이, h = 지붕 높이
function roofShape(ctx, X, Y, cx, eave, w, h) {
  const up = h * 0.32, rw = w * 0.27;
  ctx.beginPath();
  ctx.moveTo(X(cx - w / 2), Y(eave + up));
  ctx.quadraticCurveTo(X(cx - w * 0.36), Y(eave - h * 0.02), X(cx - w * 0.24), Y(eave));
  ctx.lineTo(X(cx + w * 0.24), Y(eave));
  ctx.quadraticCurveTo(X(cx + w * 0.36), Y(eave - h * 0.02), X(cx + w / 2), Y(eave + up));
  ctx.quadraticCurveTo(X(cx + w * 0.37), Y(eave + h * 0.55), X(cx + rw), Y(eave + h));
  ctx.lineTo(X(cx - rw), Y(eave + h));
  ctx.quadraticCurveTo(X(cx - w * 0.37), Y(eave + h * 0.55), X(cx - w / 2), Y(eave + up));
  ctx.closePath();
}
export function hanokRoof(ctx, X, Y, S, cx, eave, w, h, fill, tile) {
  ctx.fillStyle = fill; roofShape(ctx, X, Y, cx, eave, w, h); ctx.fill();
  if (tile) {                                                               // 기와골
    ctx.save(); ctx.clip(); ctx.strokeStyle = tile; ctx.globalAlpha = 0.55; ctx.lineWidth = S(Math.max(0.0012, w * 0.006));
    for (let x = cx - w * 0.47; x <= cx + w * 0.47; x += w / 28) { ctx.beginPath(); ctx.moveTo(X(x), Y(eave + h)); ctx.lineTo(X(x), Y(eave - h * 0.1)); ctx.stroke(); }
    ctx.restore();
  }
  const rw = w * 0.27, y = eave + h;                                        // 용마루
  ctx.strokeStyle = fill; ctx.lineWidth = S(h * 0.14); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(X(cx - rw - w * 0.035), Y(y + h * 0.13)); ctx.quadraticCurveTo(X(cx - rw), Y(y), X(cx - rw + w * 0.05), Y(y));
  ctx.lineTo(X(cx + rw - w * 0.05), Y(y)); ctx.quadraticCurveTo(X(cx + rw), Y(y), X(cx + rw + w * 0.035), Y(y + h * 0.13)); ctx.stroke();
}
// 소나무: 휜 줄기 + 납작한 솔잎 덩어리 여러 층
export function pineTree(ctx, X, Y, S, x, base, h, lean, rnd, trunk, leaf) {
  const top = [x + lean * h * 0.35, base + h];
  ctx.strokeStyle = trunk; ctx.lineCap = 'round'; ctx.lineWidth = S(h * 0.05);
  ctx.beginPath(); ctx.moveTo(X(x), Y(base)); ctx.quadraticCurveTo(X(x + lean * h * 0.04), Y(base + h * 0.6), X(top[0]), Y(top[1])); ctx.stroke();
  const clumps = [];
  for (let k = 0; k < 5; k++) {
    const t = 0.42 + k * 0.14, tx = x + lean * h * 0.35 * t * t;
    clumps.push([tx + (k % 2 ? 1 : -1) * h * (0.08 + rnd() * 0.12), base + h * t, h * (0.3 - k * 0.035) * (0.8 + rnd() * 0.4), tx]);
  }
  ctx.lineWidth = S(h * 0.018);
  for (const [px, py, , tx] of clumps) { ctx.beginPath(); ctx.moveTo(X(tx), Y(py - h * 0.04)); ctx.lineTo(X(px), Y(py)); ctx.stroke(); }
  for (const [px, py, w] of clumps) {
    ctx.fillStyle = leaf[1]; ctx.beginPath(); ctx.ellipse(X(px), Y(py), S(w), S(h * 0.075), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = leaf[0]; ctx.beginPath(); ctx.ellipse(X(px - w * 0.05), Y(py + h * 0.028), S(w * 0.82), S(h * 0.04), 0, 0, TAU); ctx.fill();
  }
}

// ───────────────────────── 자주 쓰는 판 ─────────────────────────
export const hazeLayer = (P, f, d = 2.3) => ({ d, ext: WIDE, ppu: 300, draw: (ctx, X, Y) => fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.2, HOR - 0.1, P.haze[0], P.haze[1])) });
export const ridgeLayer = (P, f, d = 2.0) => ({ d, ext: WIDE, ppu: 400, draw: (ctx, X, Y, S) => {
  fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.3, HOR - 0.1, P.far[0], P.far[1]));
  ctx.globalAlpha = 0.8; ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.004); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], f); ctx.stroke(); ctx.globalAlpha = 1;
} });
export const hillsLayer = (P, rnd, f, d = 1.5) => ({ d, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => {     // 등고선 줄 + 나무
  pines(ctx, X, Y, S, rnd, WIDE, f, P.tree);
  fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.14, HOR - 0.2, P.mid[0], P.mid[1]));
  ctx.strokeStyle = P.mid[0]; ctx.lineWidth = S(0.003);
  for (let j = 1; j <= 5; j++) { ctx.globalAlpha = 0.5 - j * 0.07; ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], x => f(x + j * 0.02) - j * 0.026); ctx.stroke(); }
  ctx.globalAlpha = 1;
} });
export const sidesLayer = (P, rnd, f, d = 1.3) => ({ d, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => { pines(ctx, X, Y, S, rnd, WIDE, f, P.tree); fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.12, HOR - 0.15, P.side[0], P.side[1])); } });

// 먼 바다: 수평선부터 아래를 채우고, 해 · 달 아래에 짧은 가로 반짝임(빛살이 아니라 물결 위 조각)
export const seaBand = (P, rnd) => ({ d: 1.9, ext: WIDE, ppu: 320, draw: (ctx, X, Y, S) => {
  ctx.fillStyle = vg(ctx, Y, HOR, HOR - 0.12, P.seaFar[0], P.seaFar[1]); ctx.fillRect(0, Y(HOR), X(WIDE[1]), Y(WIDE[2]) - Y(HOR) + 2);
  ctx.fillStyle = P.band; ctx.globalAlpha = 0.55; ctx.fillRect(0, Y(HOR) - 1, X(WIDE[1]), S(0.003));
  ctx.fillStyle = P.glint;
  for (let n = 0; n < 140; n++) {
    const dy = Math.pow(rnd(), 1.4) * 0.09, x = P.orb.x + (rnd() - 0.5) * (0.05 + dy * 2.2), w = 0.006 + rnd() * 0.02 * (1 + dy * 12);
    ctx.globalAlpha = 0.25 + rnd() * 0.6; ctx.fillRect(X(x - w / 2), Y(HOR - 0.004 - dy), S(w), S(0.0035));
  }
  ctx.globalAlpha = 1;
} });

// 고깃배(먼 것 · 가까운 것)와 요트(먼 것 · 가까운 것)
function fishingFar(ctx, X, Y, S, P, x, y, w, i) {
  ctx.shadowBlur = 0; ctx.fillStyle = P.boat; poly(ctx, X, Y, [[x - w, y + 0.009], [x + w * 1.1, y + 0.009], [x + w * 0.8, y - 0.004], [x - w * 0.85, y - 0.004]]); ctx.fill();
  ctx.fillRect(X(x - w * 0.3), Y(y + 0.02), S(w * 0.6), S(0.012));
  ctx.fillRect(X(x + w * 0.35), Y(y + 0.04), S(0.002), S(0.032));
  ctx.fillStyle = P.lights[i % 3]; poly(ctx, X, Y, [[x + w * 0.35 + 0.002, y + 0.04], [x + w * 0.35 + 0.016, y + 0.035], [x + w * 0.35 + 0.002, y + 0.03]]); ctx.fill();
  if (P.night) { ctx.fillStyle = '#eafff2'; ctx.shadowColor = '#9dffd0'; ctx.shadowBlur = S(0.03); for (let j = 0; j < 3; j++) { disc(ctx, X, Y, S, x - w * 0.6 + j * w * 0.6, y + 0.026, 0.004); ctx.fill(); } }
  ctx.shadowBlur = 0;
}
function yachtFar(ctx, X, Y, S, P, x, y, w, i) {
  ctx.shadowBlur = 0; ctx.fillStyle = P.boat; poly(ctx, X, Y, [[x - w, y + 0.006], [x + w * 1.1, y + 0.006], [x + w * 0.8, y - 0.003], [x - w * 0.8, y - 0.003]]); ctx.fill();
  ctx.fillStyle = P.sail; poly(ctx, X, Y, [[x, y + 0.006], [x, y + 0.006 + w * 2.6], [x + w * 0.95, y + 0.008]]); ctx.fill();
  ctx.globalAlpha = 0.8; poly(ctx, X, Y, [[x - 0.002, y + 0.006], [x - 0.002, y + w * 2.2], [x - w * 0.75, y + 0.007]]); ctx.fill(); ctx.globalAlpha = 1;
  if (P.night) { ctx.fillStyle = P.lights[i % P.lights.length]; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = S(0.02); disc(ctx, X, Y, S, x, y + 0.006 + w * 2.6, 0.003); ctx.fill(); ctx.shadowBlur = 0; }
}
function fishingNear(ctx, X, Y, S, P, bx, by) {
  ctx.fillStyle = P.hull[0]; poly(ctx, X, Y, [[bx - 0.085, by + 0.036], [bx + 0.1, by + 0.036], [bx + 0.075, by], [bx - 0.07, by]]); ctx.fill();
  ctx.fillStyle = P.hull[1]; ctx.fillRect(X(bx - 0.083), Y(by + 0.026), S(0.18), S(0.007));
  ctx.fillStyle = P.hull[2]; ctx.fillRect(X(bx - 0.03), Y(by + 0.066), S(0.055), S(0.03));
  ctx.fillStyle = P.lights[0]; for (let i = 0; i < 3; i++) ctx.fillRect(X(bx - 0.024 + i * 0.016), Y(by + 0.058), S(0.009), S(0.01));
  ctx.strokeStyle = P.hull[2]; ctx.lineWidth = S(0.004);
  ctx.beginPath(); ctx.moveTo(X(bx - 0.055), Y(by + 0.036)); ctx.lineTo(X(bx - 0.055), Y(by + 0.125)); ctx.moveTo(X(bx + 0.06), Y(by + 0.036)); ctx.lineTo(X(bx + 0.06), Y(by + 0.11)); ctx.stroke();
  ctx.lineWidth = S(0.0018); ctx.beginPath(); ctx.moveTo(X(bx - 0.055), Y(by + 0.122)); ctx.quadraticCurveTo(X(bx), Y(by + 0.095), X(bx + 0.06), Y(by + 0.108)); ctx.stroke();
  for (let i = 0; i <= 6; i++) {                                            // 집어등 줄
    const t = i / 6, x = bx - 0.055 + 0.115 * t, y = by + 0.122 - 0.014 * t - 0.022 * 4 * t * (1 - t) * 0.5;
    ctx.fillStyle = P.night ? '#fffbe0' : P.lights[i % 3]; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = P.night ? S(0.022) : 0; disc(ctx, X, Y, S, x, y - 0.006, 0.0055); ctx.fill();
  }
  ctx.shadowBlur = 0; ctx.fillStyle = P.lhB; poly(ctx, X, Y, [[bx - 0.053, by + 0.125], [bx - 0.025, by + 0.117], [bx - 0.053, by + 0.108]]); ctx.fill();
}
function yachtNear(ctx, X, Y, S, P, bx, by) {
  ctx.fillStyle = P.hull[0]; poly(ctx, X, Y, [[bx - 0.095, by + 0.03], [bx + 0.105, by + 0.03], [bx + 0.075, by], [bx - 0.065, by]]); ctx.fill();
  ctx.fillStyle = P.hull[1]; ctx.fillRect(X(bx - 0.09), Y(by + 0.021), S(0.19), S(0.006));
  ctx.fillStyle = P.hull[2]; rr(ctx, X(bx - 0.035), Y(by + 0.05), S(0.07), S(0.02), S(0.008)); ctx.fill();
  ctx.fillStyle = P.lights[0]; for (let i = 0; i < 3; i++) ctx.fillRect(X(bx - 0.026 + i * 0.019), Y(by + 0.044), S(0.011), S(0.007));
  ctx.strokeStyle = P.hull[2]; ctx.lineWidth = S(0.004); ctx.beginPath(); ctx.moveTo(X(bx - 0.004), Y(by + 0.03)); ctx.lineTo(X(bx - 0.004), Y(by + 0.235)); ctx.stroke();
  ctx.fillStyle = P.sail; poly(ctx, X, Y, [[bx + 0.001, by + 0.228], [bx + 0.001, by + 0.055], [bx + 0.082, by + 0.058]]); ctx.fill();
  ctx.globalAlpha = 0.85; poly(ctx, X, Y, [[bx - 0.009, by + 0.215], [bx - 0.009, by + 0.05], [bx - 0.075, by + 0.046]]); ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = P.hull[1]; ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.moveTo(X(bx + 0.001), Y(by + 0.12)); ctx.lineTo(X(bx + 0.045), Y(by + 0.093)); ctx.stroke();
  ctx.fillStyle = P.night ? '#fffbe0' : P.lhB; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = P.night ? S(0.03) : 0; disc(ctx, X, Y, S, bx - 0.004, by + 0.238, 0.005); ctx.fill(); ctx.shadowBlur = 0;
}

// 바다 묶음: 먼 배들 · 파도 네 겹(가까울수록 아래 · 진하게) · 가까운 배 한 척
export function seaLayers(P, rnd, { boats = 9, fleet = 'fishing', near = 'fishing', bx = 0.26 } = {}) {
  const top = i => HOR - 0.07 - i * 0.12;
  const wave = i => { const amp = 0.011 + i * 0.004, fq = 10 - i * 1.4, ph = i * 1.9; return x => top(i) + amp * Math.sin(x * fq + ph) + amp * 0.35 * Math.sin(x * fq * 2.3 + ph * 2); };
  const reflect = P.reflect ?? P.night;
  const out = [];
  if (boats) out.push({ d: 1.0, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {
    for (let i = 0; i < boats; i++) {
      const x = -1.5 + i * (3.2 / boats) + rnd() * 0.2, w = 0.02 + rnd() * 0.014;
      (fleet === 'yacht' ? yachtFar : fishingFar)(ctx, X, Y, S, P, x, HOR - 0.064, w, i);
    }
  } });
  [0.9, 0.7, 0.5, 0.32].forEach((d, i) => out.push({ d, ext: WIDE, ppu: 500, tick: (m, t) => { m.position.x = m.userData.x + Math.sin(t * 0.5 + i * 1.3) * 0.035 * m.userData.k; }, draw: (ctx, X, Y, S) => {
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
    if (reflect) { ctx.strokeStyle = P.glint || '#fdf6c8'; for (let n = 0; n < 30; n++) { ctx.globalAlpha = 0.25 + rnd() * 0.5; ctx.lineWidth = S(0.004); const x = P.orb.x + (rnd() - 0.5) * (0.3 + i * 0.12), y = top(i) - 0.02 - rnd() * 0.1, w = 0.012 + rnd() * 0.03; ctx.beginPath(); ctx.moveTo(X(x - w), Y(y)); ctx.lineTo(X(x + w), Y(y)); ctx.stroke(); } }
    ctx.globalAlpha = 1;
  } }));
  if (near) {
    const by = top(2) + 0.012;
    out.push({ d: 0.6, ext: [bx - 0.14, bx + 0.14, by - 0.04, by + 0.26], ppu: 1100, draw: (ctx, X, Y, S) => (near === 'yacht' ? yachtNear : fishingNear)(ctx, X, Y, S, P, bx, by),
      tick: (m, t, i) => { m.position.y = m.userData.y + Math.sin(t * 1.1 + i) * 0.006; m.rotation.z = Math.sin(t * 0.9 + i) * 0.035; } });
  }
  return out;
}

// ───────────────────────── 모든 도시가 같이 쓰는 판 ─────────────────────────
const skyLayer = (P, rnd) => ({ d: 3.0, ext: [-2.6, 2.6, -2.0, 2.4], ppu: 190, draw: (ctx, X, Y, S) => {     // 색 번짐 + 수평선 가까이 가는 띠 + 별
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
  if (P.night) {                                                            // 별똥별 하나
    const sg = ctx.createLinearGradient(X(0.52), Y(0.92), X(0.2), Y(0.78)); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(255,255,255,0.9)');
    ctx.globalAlpha = 1; ctx.strokeStyle = sg; ctx.lineWidth = S(0.006); ctx.beginPath(); ctx.moveTo(X(0.52), Y(0.92)); ctx.lineTo(X(0.2), Y(0.78)); ctx.stroke();
  }
  ctx.globalAlpha = 1;
} });
const orbLayer = P => { const o = P.orb; return { d: 2.7, ext: [o.x - 0.62, o.x + 0.62, o.y - 0.62, o.y + 0.62], ppu: 420, draw: (ctx, X, Y, S) => {   // 해 · 달: 빛살 없이 둥근 빛무리 · 망점 · 고리
  const g = ctx.createRadialGradient(X(o.x), Y(o.y), S(o.r * 0.8), X(o.x), Y(o.y), S(0.62));
  g.addColorStop(0, o.g0); g.addColorStop(1, o.g1); ctx.fillStyle = g; ctx.fillRect(0, 0, S(1.24), S(1.24));
  ctx.fillStyle = '#ffffff';
  for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) {       // 망점: 해에서 멀수록 작아진다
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
const cloudLayer = (P, rnd) => ({ d: 2.4, ext: [-1.9, 1.9, -0.1, 1.1], ppu: 360, draw: (ctx, X, Y, S) => {   // 구름: 납작한 알약 모양을 겹친다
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
const nearLayer = P => ({ d: 0.22, ext: [-0.7, 0.7, 0.0, 0.62], ppu: 700, tick: (m, t, i) => { m.position.x = m.userData.x + Math.sin(t * 0.3 + i) * 0.04; }, draw: (ctx, X, Y, S) => {   // 가장 앞: 새(낮) · 큰 별빛(밤)
  if (P.night) { ctx.fillStyle = P.title; for (const [x, y, s] of [[-0.3, 0.5, 0.03], [0.22, 0.42, 0.02], [0.4, 0.56, 0.026], [-0.05, 0.3, 0.014], [-0.5, 0.25, 0.018], [0.56, 0.2, 0.016]]) { ctx.globalAlpha = 0.9; spark4(ctx, X(x), Y(y), S(s)); } ctx.globalAlpha = 1; return; }
  ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
  for (const [x, y, s] of [[0.2, 0.42, 0.034], [0.31, 0.5, 0.022], [0.06, 0.52, 0.018], [-0.36, 0.36, 0.026], [-0.25, 0.44, 0.015], [0.5, 0.3, 0.02]]) {
    ctx.lineWidth = S(s * 0.13);
    ctx.beginPath(); ctx.moveTo(X(x - s), Y(y + s * 0.1)); ctx.quadraticCurveTo(X(x - s * 0.45), Y(y + s * 0.75), X(x), Y(y)); ctx.quadraticCurveTo(X(x + s * 0.45), Y(y + s * 0.75), X(x + s), Y(y + s * 0.1)); ctx.stroke();
  }
} });

// ───────────────────────── 유리 면 인쇄 ─────────────────────────
// 같은 그림을 두 번 그린다: 색(mask=false) · 홀로그램 자리(mask=true, 흰색일수록 무지개가 세다)
function glassPrint(ctx, X, Y, S, city, P, g, mask) {
  const C = mask ? '#ffffff' : P.title, D = mask ? '#8a8a8a' : P.sub, L = -0.415, R = 0.415, EN3 = city.en.slice(0, 3);
  if (!mask) {
    const gr = ctx.createLinearGradient(0, Y(-0.42), 0, Y(-0.665)); gr.addColorStop(0, 'rgba(8,6,40,0)'); gr.addColorStop(0.4, 'rgba(8,6,40,0.45)'); gr.addColorStop(1, 'rgba(8,6,40,0.66)');
    ctx.fillStyle = gr; ctx.fillRect(0, Y(-0.42), X(0.465), S(0.25));
    ctx.fillStyle = 'rgba(8,6,40,0.28)'; disc(ctx, X, Y, S, 0.32, 0.44, 0.088); ctx.fill();          // 둥근 글자 도장 밑: 해와 겹쳐도 읽히게
    ctx.shadowColor = 'rgba(0,0,20,0.45)'; ctx.shadowBlur = S(0.02); ctx.shadowOffsetY = S(0.004);
  }
  // 가는 안쪽 틀 · 모서리 꺾쇠 · 가운데 눈금
  ctx.strokeStyle = C; ctx.globalAlpha = 0.6; ctx.lineWidth = S(0.0022); rr(ctx, X(-0.443), Y(0.643), S(0.886), S(1.286), S(0.032)); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = S(0.005);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x = sx * 0.425, y = sy * 0.625; ctx.beginPath(); ctx.moveTo(X(x), Y(y - sy * 0.05)); ctx.lineTo(X(x), Y(y)); ctx.lineTo(X(x - sx * 0.05), Y(y)); ctx.stroke(); }
  ctx.lineWidth = S(0.002); ctx.globalAlpha = 0.7;
  for (let i = -8; i <= 8; i++) { const y = i * 0.05 + 0.1; ctx.beginPath(); ctx.moveTo(X(-0.443), Y(y)); ctx.lineTo(X(-0.443 + (i % 4 ? 0.008 : 0.016)), Y(y)); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // 위: 알약 딱지 · 좌표 · 둥근 글자 도장
  const [lon, lat] = city.ll;
  ctx.lineWidth = S(0.003); rr(ctx, X(L + 0.03), Y(0.602), S(0.3), S(0.048), S(0.024)); ctx.stroke();
  // 11/12 코드리뷰 7: 받기 전에는 카드 인쇄(CITY CARD · 3D CARD · CITY CARD SERIES)를 찍지 않고 "여행 기록" 표지 글자만 남긴다
  T(ctx, P.owned ? `NO.${city.no} · CITY CARD` : `NO.${city.no} · RECORD`, X(L + 0.18), Y(0.57), { family: GEO, weight: 800, size: S(0.019), ls: S(0.004), fill: C });
  T(ctx, `${lat.toFixed(4)}°N   ${lon.toFixed(4)}°E`, X(L + 0.035), Y(0.525), { family: GEO, weight: 700, size: S(0.016), ls: S(0.003), align: 'left', fill: D });
  if (P.owned) T(ctx, '3D CARD', X(R - 0.03), Y(0.572), { family: GEO, weight: 800, size: S(0.024), ls: S(0.006), align: 'right', fill: C });
  ctx.globalAlpha = 0.9; ringText(ctx, g.ring, X(0.32), Y(0.44), S(0.058), S(0.0165), C);
  ctx.globalAlpha = 0.55; ctx.lineWidth = S(0.002); ctx.strokeStyle = C; disc(ctx, X, Y, S, 0.32, 0.44, 0.078); ctx.stroke(); disc(ctx, X, Y, S, 0.32, 0.44, 0.04); ctx.stroke();
  ctx.globalAlpha = 1; ctx.fillStyle = D; spark4(ctx, X(0.32), Y(0.44), S(0.028));
  T(ctx, P.owned ? `${city.series}  ·  CITY CARD SERIES  ·  ${EN3}` : `${city.series}  ·  ${EN3}`, X(0.432), Y(-0.02), { family: GEO, weight: 700, size: S(0.013), ls: S(0.006), rot: Math.PI / 2, fill: D });
  // 제목
  T(ctx, city.en, X(L + 0.035), Y(-0.185), { family: GEO, weight: 800, size: S(0.04), ls: S(city.en.length > 7 ? 0.01 : 0.016), align: 'left', fill: D });
  block(ctx, city.ko, { x: X(L + 0.03), top: Y(-0.21), h: S(0.2), align: 'left', fill: C });
  T(ctx, g.sub, X(L + 0.035), Y(-0.455), { family: KR, weight: 700, size: S(0.022), ls: S(0.003), align: 'left', fill: D });
  // 아래 띠: 바코드 · 등급 별(최상위 = 넷 다 채움) · 네모 코드
  ctx.strokeStyle = C; ctx.lineWidth = S(0.0025); ctx.globalAlpha = 0.75; ctx.setLineDash([S(0.012), S(0.01)]);
  ctx.beginPath(); ctx.moveTo(X(L + 0.03), Y(-0.49)); ctx.lineTo(X(R - 0.03), Y(-0.49)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  ctx.fillStyle = C; barcode(ctx, X(L + 0.035), Y(-0.515), S(0.25), S(0.062), g.seed);
  T(ctx, P.owned ? `${EN3}-${city.no}-S  ·  2026` : `${EN3}-${city.no}  ·  2026`, X(L + 0.035), Y(-0.607), { family: GEO, weight: 700, size: S(0.014), ls: S(0.004), align: 'left', fill: D });
  ctx.fillStyle = C;
  if (P.owned) {                                                       // 받은 상위 카드만 등급 별 넷 + GRADE S
    for (let i = 0; i < 4; i++) { sparkPath(ctx, X(-0.1 + i * 0.045), Y(-0.545), S(0.018)); ctx.fill(); }
    T(ctx, 'GRADE S', X(-0.0325), Y(-0.6), { family: GEO, weight: 800, size: S(0.016), ls: S(0.005), fill: C });
  } else T(ctx, 'TRAVEL RECORD', X(-0.0325), Y(-0.6), { family: GEO, weight: 800, size: S(0.014), ls: S(0.005), fill: D });
  T(ctx, g.coll[0], X(0.185), Y(-0.545), { family: GEO, weight: 800, size: S(0.016), ls: S(0.004), fill: D });
  T(ctx, g.coll[1], X(0.185), Y(-0.575), { family: GEO, weight: 700, size: S(0.013), ls: S(0.004), fill: D });
  // 네모 코드(장식: 읽히지 않는다)
  const n = 17, sz = 0.092, qx = R - 0.03 - sz, qy = -0.515, u = sz / n, qr = rngFrom(905 + Number(city.no));
  const corner = (cx, cy) => (cx < 5 && cy < 5) || (cx >= n - 5 && cy < 5) || (cx < 5 && cy >= n - 5);
  ctx.fillStyle = C;
  for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) if (!corner(cx, cy) && qr() < 0.48) ctx.fillRect(X(qx + cx * u), Y(qy - cy * u), S(u) + 0.5, S(u) + 0.5);
  ctx.lineWidth = S(u);
  for (const [fx, fy] of [[0, 0], [n - 5, 0], [0, n - 5]]) { ctx.strokeRect(X(qx + (fx + 0.5) * u), Y(qy - (fy + 0.5) * u), S(u * 4), S(u * 4)); ctx.fillRect(X(qx + (fx + 1.75) * u), Y(qy - (fy + 1.75) * u), S(u * 1.5), S(u * 1.5)); }
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// 홀로그램: 흰 자리일수록 무지개가 얹히고, 카드를 기울이면 색이 흐른다(줄 모양 빛도 같이 미끄러진다)
const HOLO = `
uniform sampler2D map; uniform sampler2D mask; uniform vec2 tilt; uniform float time;
varying vec2 vUv;
vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main() {
  vec4 c = texture2D(map, vUv);
  float m = texture2D(mask, vUv).r;
  float h = vUv.x * 0.8 + vUv.y * 0.55 + tilt.x * 0.9 - tilt.y * 0.6 + time * 0.015;
  vec3 holo = mix(vec3(1.0), hue(h), 0.62);
  float band = 0.5 + 0.5 * sin((vUv.x * 1.4 - vUv.y) * 10.0 + tilt.x * 7.0);
  vec3 lit = c.rgb * holo * (0.8 + 0.55 * band);
  gl_FragColor = vec4(mix(c.rgb, lit, m), c.a);
}`;

export function makeWorld({ THREE, addLayer, inner, DCAM, WIN_W, WIN_H }) {
  return function buildWorld(card, P, city, scene) {
    const rnd = rngFrom(P.seed);
    const specs = [skyLayer(P, rnd), orbLayer(P), cloudLayer(P, rnd), ...scene.layers(P, rnd), nearLayer(P)];
    specs.sort((a, b) => b.d - a.d);                                        // 먼 것부터 쌓는다(같은 깊이는 적은 순서)
    const ticks = [];
    for (const s of specs) { const m = addLayer(card, s.d, s.ext, s.ppu, s.draw, s); if (s.tick) ticks.push([s.tick, m]); }

    // ── 떠다니는 빛 알갱이
    const N = 170, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const d = 0.2 + rnd() * 2.6, k = (DCAM + d) / DCAM; pos[i * 3] = (rnd() - 0.5) * 3 * k; pos[i * 3 + 1] = (HOR - 0.3 + rnd() * 1.5) * k; pos[i * 3 + 2] = -d; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dc = document.createElement('canvas'); dc.width = dc.height = 32;
    const dx = dc.getContext('2d'), dg = dx.createRadialGradient(16, 16, 0, 16, 16, 16); dg.addColorStop(0, 'rgba(255,255,255,1)'); dg.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = dg; dx.fillRect(0, 0, 32, 32);
    const pm = inner(new THREE.PointsMaterial({ size: 0.022, map: new THREE.CanvasTexture(dc), color: P.dust, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, sizeAttenuation: true }), card.ref);
    const dust = new THREE.Points(pg, pm); dust.renderOrder = 45; card.group.add(dust); card.inner.push(pm);

    // ── 유리 면 인쇄(홀로그램)
    const g = scene.glass, ppu = 900, d = 0.03, k = (DCAM + d) / DCAM, x0 = -WIN_W / 2, y1 = WIN_H / 2;
    const paint = mask => {
      const cv = document.createElement('canvas'); cv.width = Math.round(WIN_W * ppu); cv.height = Math.round(WIN_H * ppu);
      const ctx = cv.getContext('2d'); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      glassPrint(ctx, x => (x - x0) * ppu, y => (y1 - y) * ppu, v => v * ppu, city, P, g, mask);
      const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t;                // 색 공간 변환 없이 그대로 쓴다(셰이더가 그대로 내보냄)
    };
    const gm = inner(new THREE.ShaderMaterial({ uniforms: { map: { value: paint(false) }, mask: { value: paint(true) }, tilt: { value: new THREE.Vector2() }, time: { value: 0 } },
      vertexShader: VERT, fragmentShader: HOLO, transparent: true }), card.ref);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(WIN_W * k, WIN_H * k), gm); glass.position.z = -d; glass.renderOrder = 50;
    card.group.add(glass); card.inner.push(gm);

    // ── 유리의 빛 띠(기울기에 따라 미끄러진다): 분홍 · 흰빛 · 하늘색
    const sheen = addLayer(card, 0.004, [-1.5, 1.5, -0.7, 0.7], 160, (ctx, X, Y, S) => {
      ctx.translate(X(0), Y(0)); ctx.rotate(-0.42);
      for (const [dx2, w, cols] of [[0, 0.34, ['rgba(255,120,200,0.10)', 'rgba(255,255,255,0.17)', 'rgba(120,220,255,0.10)']], [0.55, 0.12, ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']]]) {
        const lg = ctx.createLinearGradient(S(dx2 - w), 0, S(dx2 + w), 0);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.3, cols[0]); lg.addColorStop(0.5, cols[1]); lg.addColorStop(0.7, cols[2]); lg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lg; ctx.fillRect(S(dx2 - w), -S(2), S(w * 2), S(4));
      }
    }, { add: true });
    sheen.renderOrder = 51;

    card.tick = (t, i) => {
      for (const [f, m] of ticks) f(m, t, i);
      sheen.position.x = -Math.sin(card.ry) * 1.3;
      dust.position.y = Math.sin(t * 0.25 + i) * 0.03;
      gm.uniforms.tilt.value.set(Math.sin(card.ry), card.rx); gm.uniforms.time.value = t;
    };
  };
}
