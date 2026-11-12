// 날씨 카드 3D 장면. 판(깊이 d)마다 Canvas 2D 로 그린다.
// 판 하나 = { d, ext: [x0, x1, y0, y1], ppu, draw(ctx, X, Y, S), add(더하기 섞기), opacity, repeat(무늬 반복), tick(판, 시간, 카드 번호) }.
// 눈 · 빛 먼지는 판이 아니라 점 구름 { points } 으로 3D 공간에 뿌린다(world.js 가 만든다).
// 풍경(먼 산 셋 · 야산 둘 · 먼 들과 시골 마을 · 비닐하우스 · 전봇대 길과 작은 차 · 가까운 들 · 정자나무 · 앞 둔덕)은 8종이 같이 쓰고,
// 계절(땅색) · 하늘(빛) · 날씨(구름 · 안개 · 비 · 눈 · 번개 · 차 유리의 빗방울과 성에)만 바뀐다.
// 좌표: 카드 가운데 0, 위가 +, 창은 가로 ±0.465 · 세로 ±0.665. 지평선 HOR = -0.1.
import { HOR, css, mix } from './palette.js';
import { vg, trace, fillBelow, poly, disc, G, WIDE, TAU } from '../city-card2/deep-world.js';
import { spark4 } from '../city-card2/draw.js';

// ───────────────────────── 땅 모양 ─────────────────────────
const nz = (x, a, s = 0) => a * (0.5 * Math.sin(x * 13.1 + s) + 0.3 * Math.sin(x * 29.7 + s * 2.3) + 0.2 * Math.sin(x * 61.3 + s * 4.1));
const RIDGE = [                                                              // 먼 산 셋(가운데가 트여 해 · 달이 걸린다)
  x => HOR + 0.06 + 0.12 * G(x, -0.3, 0.25) + 0.07 * G(x, 0.38, 0.22) + 0.05 * G(x, -0.95, 0.3) + 0.07 * G(x, 1.1, 0.4) + nz(x, 0.008, 1),
  x => HOR + 0.03 + 0.08 * G(x, 0.18, 0.18) + 0.06 * G(x, -0.55, 0.22) + 0.05 * G(x, 1.0, 0.3) + 0.06 * G(x, -1.35, 0.35) + nz(x, 0.006, 2),
  x => HOR + 0.012 + 0.045 * G(x, -0.12, 0.16) + 0.05 * G(x, 0.62, 0.2) + 0.04 * G(x, -0.9, 0.25) + 0.03 * G(x, 1.5, 0.3) + nz(x, 0.004, 3),
];
const HILL = [                                                               // 야산 둘(왼쪽 · 오른쪽에서 들을 감싼다)
  x => HOR + 0.008 + 0.1 * G(x, -0.42, 0.22) + 0.04 * G(x, -0.15, 0.12) + 0.06 * G(x, 0.44, 0.14) + 0.08 * G(x, -1.1, 0.35) + 0.07 * G(x, 1.0, 0.3) + nz(x, 0.003, 4),
  x => HOR - 0.02 + 0.14 * G(x, 0.62, 0.2) + 0.05 * G(x, 0.32, 0.12) + 0.06 * G(x, -0.64, 0.18) + 0.1 * G(x, -1.3, 0.3) + 0.08 * G(x, 1.45, 0.3) + nz(x, 0.003, 5),
];
const FF = x => HOR - 0.004 + 0.002 * Math.sin(x * 7);                       // 먼 들 윗선
const RY = HOR - 0.112;                                                      // 길(가로로 지나간다)
const FM = x => HOR - 0.124 + 0.004 * Math.sin(x * 5 + 1);                   // 가까운 들 윗선
const FG = x => -0.56 + 0.13 * G(x, -0.55, 0.26) + 0.11 * G(x, 0.62, 0.24) + 0.05 * G(x, -1.2, 0.4) + 0.04 * G(x, 1.3, 0.4);   // 앞 둔덕(양 귀퉁이)
const clipBelow = (ctx, X, Y, f) => { ctx.beginPath(); ctx.moveTo(X(WIDE[0]), Y(WIDE[2])); trace(ctx, X, Y, WIDE[0], WIDE[1], f); ctx.lineTo(X(WIDE[1]), Y(WIDE[2])); ctx.closePath(); ctx.clip(); };

// ───────────────────────── 하늘 · 해/달 ─────────────────────────
const skySpec = (P, rnd) => ({ d: 3.0, ext: [-2.6, 2.6, -2.0, 2.4], ppu: 190, draw: (ctx, X, Y, S) => {
  const g = ctx.createLinearGradient(0, Y(1.3), 0, Y(HOR)); P.sky.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, X(2.6), Y(-2.0));
  ctx.fillStyle = css(mix(P.horizonRGB, '#ffffff', 0.35));                  // 지평선 가까이 옅은 빛 띠
  for (let i = 0; i < 9; i++) { ctx.globalAlpha = (0.14 - i * 0.014) * (1 - P.w.cover * 0.5); ctx.fillRect(0, Y(HOR + 0.03 + i * i * 0.011), X(2.6), S(0.005 + i * 0.0012)); }
  for (let i = 0; i < P.stars; i++) {
    const x = -2.6 + rnd() * 5.2, y = HOR + 0.05 + rnd() * 2.0, r = 0.003 + rnd() * rnd() * 0.009;
    ctx.globalAlpha = (0.3 + rnd() * 0.6) * (P.s.id === 'dawn' ? Math.min(1, Math.max(0, (y - 0.15) / 0.6)) : 1);
    ctx.fillStyle = rnd() < 0.15 ? '#ffe9a8' : '#ffffff'; disc(ctx, X, Y, S, x, y, r); ctx.fill();
  }
  ctx.globalAlpha = 1;
} });
const orbSpec = P => { const o = P.orb, vis = P.orbVis; return { d: 2.7, ext: [o.x - 0.62, o.x + 0.62, o.y - 0.62, o.y + 0.62], ppu: 420, draw: (ctx, X, Y, S) => {
  // 해 · 달: 빛살 없이 둥근 빛무리 · 망점 · 고리(도시 카드와 같은 그림 말). 두꺼운 구름 뒤에서는 빛무리만
  const g = ctx.createRadialGradient(X(o.x), Y(o.y), S(o.r * 0.8), X(o.x), Y(o.y), S(0.42));
  g.addColorStop(0, o.g0); g.addColorStop(1, o.g1); ctx.globalAlpha = (0.25 + 0.4 * vis) * (P.s.id === 'day' ? 0.7 : 1); ctx.fillStyle = g; ctx.fillRect(0, 0, S(1.24), S(1.24));
  if (vis < 0.15) { ctx.globalAlpha = 1; return; }
  ctx.fillStyle = '#ffffff';
  for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) {
    const x = (i + (j & 1) * 0.5) * 0.028, y = j * 0.0245, dd = Math.hypot(x, y);
    if (dd < o.r + 0.02 || dd > 0.26) continue;
    ctx.globalAlpha = (P.night ? 0.16 : 0.26) * vis; disc(ctx, X, Y, S, o.x + x, o.y + y, 0.008 * (1 - (dd - o.r) / (0.26 - o.r))); ctx.fill();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S(0.004);
  ctx.globalAlpha = 0.55 * vis; disc(ctx, X, Y, S, o.x, o.y, o.r + 0.03); ctx.stroke();
  ctx.globalAlpha = 0.35 * vis; ctx.setLineDash([S(0.012), S(0.014)]); disc(ctx, X, Y, S, o.x, o.y, o.r + 0.07); ctx.stroke(); ctx.setLineDash([]);
  ctx.globalAlpha = vis; ctx.fillStyle = o.color; disc(ctx, X, Y, S, o.x, o.y, o.r); ctx.fill();
  if (P.night) { ctx.fillStyle = 'rgba(170,175,160,0.45)'; for (const [dx, dy, r] of [[-0.016, 0.012, 0.012], [0.018, -0.008, 0.009], [0.004, 0.024, 0.006], [-0.02, -0.02, 0.007]]) { disc(ctx, X, Y, S, o.x + dx, o.y + dy, r); ctx.fill(); } }
  ctx.globalAlpha = 1;
} }; };

// ───────────────────────── 구름 ─────────────────────────
// 구름 한 덩이: 둥근 알갱이를 쌓아 실루엣(그늘색)을 만들고 → 위아래 명암 → 알갱이마다 빛 쪽 하이라이트(콜리플라워 결) → 밑 그늘.
// 노을 · 새벽(ly < 0)은 빛이 아래에서 와서 구름 밑이 물든다. 빛 쪽 테두리는 실루엣을 빛 쪽으로 조금 밀어 깐다.
function cloudMass(ctx, X, Y, S, blobs, C, { base, lx = -0.6, ly = 1, blur = 1.2, alpha = 1, rim = 0.004, hl = 0.62 }) {
  let x0 = Infinity, x1 = -Infinity, y1 = -Infinity, y0 = Infinity;
  for (const [x, y, r] of blobs) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); y0 = Math.min(y0, y - r); }
  x0 -= 0.01; x1 += 0.01; y1 += 0.01; y0 = Math.max(y0, base) - 0.002;
  const ox = Math.floor(X(x0)), oy = Math.floor(Y(y1)), W = Math.ceil(X(x1)) - ox, H = Math.ceil(Y(y0)) - oy;
  if (W < 2 || H < 2) return;
  const o = document.createElement('canvas'); o.width = W; o.height = H;
  const c = o.getContext('2d'), LX = x => X(x) - ox, LY = y => Y(y) - oy;
  c.save(); c.beginPath(); c.rect(0, 0, W, LY(base)); c.clip();
  c.fillStyle = css(C.shade); for (const [x, y, r] of blobs) { c.beginPath(); c.arc(LX(x), LY(y), S(r), 0, TAU); c.fill(); }
  c.restore();
  c.globalCompositeOperation = 'source-atop';
  const g = c.createLinearGradient(0, 0, 0, H);
  if (ly >= 0) { g.addColorStop(0, css(mix(C.lit, C.shade, 0.25))); g.addColorStop(0.6, css(C.shade)); g.addColorStop(1, css(C.dark)); }
  else { g.addColorStop(0, css(C.dark)); g.addColorStop(0.45, css(C.shade)); g.addColorStop(1, css(C.lit)); }
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [x, y, r] of blobs) {
    const hx = LX(x + lx * r * 0.32), hy = LY(y + ly * r * 0.32), R = S(r * 0.95);
    const hg = c.createRadialGradient(hx, hy, 0, hx, hy, R); hg.addColorStop(0, css(C.lit, hl)); hg.addColorStop(1, css(C.lit, 0));
    c.fillStyle = hg; c.beginPath(); c.arc(hx, hy, R, 0, TAU); c.fill();
  }
  if (ly >= 0) { const bg = c.createLinearGradient(0, LY(base), 0, LY(base + (y1 - base) * 0.45)); bg.addColorStop(0, css(C.dark, 0.6)); bg.addColorStop(1, css(C.dark, 0)); c.fillStyle = bg; c.fillRect(0, 0, W, H); }
  ctx.save(); ctx.globalAlpha = alpha;
  if (rim > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(X(x0), Y(y1 + 0.01), S(x1 - x0), Y(base) - Y(y1 + 0.01)); ctx.clip();
    ctx.fillStyle = css(C.rim, 0.5); for (const [x, y, r] of blobs) { ctx.beginPath(); ctx.arc(X(x + lx * rim), Y(y + Math.max(0.3, ly) * rim), S(r), 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  if (blur) ctx.filter = `blur(${blur}px)`;
  ctx.drawImage(o, ox, oy);
  ctx.restore();
}
// 뭉게구름 알갱이: 가운데가 높고 밑은 평평하게
function cumulusBlobs(rnd, x, base, w, h, n = 0) {
  const out = []; n = n || Math.round(10 + w * 50);
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, prof = Math.pow(Math.max(0, 1 - u * u), 0.8), r = h * (0.22 + 0.3 * rnd()) * (0.5 + 0.6 * prof);
    out.push([x + u * w * 0.5, base + r * 0.55 + rnd() * h * prof * 0.75, r]);
  }
  return out.sort((a, b) => a[1] - b[1]);
}
function cloudSpecs(P, rnd) {
  const kind = P.w.clouds, under = P.ly < 0, lx = P.lx * 0.7, back = [], front = [], nk = P.night ? 0.7 : 1;
  const cu = (arr, x, base, w, h, o = {}) => arr.push([cumulusBlobs(rnd, x, base, w, h), { base, lx, ly: under ? 0.35 : 1, blur: 1.2, hl: 0.62 * nk, ...o }]);
  const rows = (arr, list, gap, o = {}) => {
    for (const [base, h] of list) for (let x = -1.95; x < 1.95;) {
      const w = 0.2 + rnd() * 0.34;
      if (rnd() > gap) { const b = base + (rnd() - 0.5) * 0.025; arr.push([cumulusBlobs(rnd, x + w / 2, b, w, h * (0.7 + rnd() * 0.6), Math.round(14 + w * 40)), { base: b, lx, ly: under ? -0.9 : 1, blur: 1.5, hl: 0.36 * nk, ...o }]); }   // 층구름은 알갱이 빛을 약하게(비눗방울처럼 안 보이게)
      x += w * (0.7 + rnd() * 0.35);
    }
  };
  if (kind === 'fair') {                                                     // 맑음: 흩어진 작은 뭉게구름
    cu(back, -0.95, 0.3, 0.5, 0.08); cu(back, 0.98, 0.12, 0.55, 0.1); cu(back, 0.55, 0.5, 0.22, 0.04);
    cu(front, -0.55, 0.1, 0.4, 0.085); cu(front, 0.3, 0.2, 0.34, 0.07); cu(front, 0.03, 0.42, 0.18, 0.04);
  } else if (kind === 'strato') { rows(back, [[0.54, 0.05], [0.38, 0.055]], 0.25); rows(front, [[0.22, 0.06], [0.07, 0.05]], 0.3); }        // 흐림: 두루마리 구름 줄
  else if (kind === 'thin') { cu(back, -0.7, 0.42, 0.5, 0.035, { alpha: 0.55, blur: 3 }); cu(back, 0.6, 0.5, 0.45, 0.03, { alpha: 0.5, blur: 3 }); }
  else if (kind === 'low') { rows(back, [[0.5, 0.05], [0.36, 0.055]], 0.15, { blur: 3 }); rows(front, [[0.2, 0.06], [0.08, 0.045]], 0.2, { blur: 3.5 }); }
  else if (kind === 'nimbo') { rows(back, [[0.56, 0.08], [0.4, 0.09]], 0.02, { blur: 3 }); rows(front, [[0.24, 0.09], [0.1, 0.08]], 0.04, { blur: 3 }); }
  else if (kind === 'snow') { rows(back, [[0.52, 0.05], [0.36, 0.05]], 0.3, { blur: 3 }); rows(front, [[0.2, 0.055], [0.08, 0.04]], 0.35, { blur: 3.5 }); }
  else if (kind === 'snowdeck') { rows(back, [[0.55, 0.07], [0.4, 0.075]], 0.03, { blur: 6, hl: 0.24 * nk }); rows(front, [[0.24, 0.075], [0.1, 0.06]], 0.06, { blur: 6, hl: 0.24 * nk }); }
  else if (kind === 'cb') { cu(back, 0.62, 0.14, 0.3, 0.06); cu(back, 1.05, 0.22, 0.45, 0.08); cu(back, -1.15, 0.18, 0.5, 0.09); cu(back, 0.4, 0.42, 0.2, 0.035); }
  const C = P.cloud, layer = (d, list) => ({ d, ext: [-1.95, 1.95, -0.15, 1.15], ppu: 340, draw: (ctx, X, Y, S) => { for (const [b, o] of list) cloudMass(ctx, X, Y, S, b, C, o); } });
  const out = [];
  if (back.length) out.push(layer(2.56, back));
  if (front.length) out.push(layer(2.42, front));
  if (kind === 'cb') out.push(cbSpec(P, rnd, lx, under));
  return out;
}
// 번개 구름: 위로 솟은 쌘비구름 + 위가 평평하게 퍼진 모루 + 밑의 비 기둥
function cbSpec(P, rnd, lx, under) {
  const cx = -0.18, base = 0.07, b = [];
  for (let i = 0; i < 80; i++) { const v = rnd(); b.push([cx + (rnd() - 0.5) * (0.24 + 0.1 * Math.sin(v * 3)) + v * 0.07, base + 0.03 + v * 0.38, 0.035 + rnd() * 0.05]); }
  for (let i = 0; i < 46; i++) { const u = rnd(); b.push([-0.8 + u * 1.3, 0.47 + rnd() * 0.05 + 0.025 * Math.sin(u * 3.2), 0.025 + rnd() * 0.03]); }
  for (let i = 0; i < 30; i++) b.push([cx - 0.32 + rnd() * 0.6, base + 0.02 + rnd() * 0.05, 0.03 + rnd() * 0.035]);
  b.sort((p, q) => p[1] - q[1]);
  const C = P.cloud;
  return { d: 2.46, ext: [-1.0, 0.7, HOR - 0.06, 0.7], ppu: 520, draw: (ctx, X, Y, S) => {
    const g = ctx.createLinearGradient(0, Y(base), 0, Y(HOR - 0.03)); g.addColorStop(0, css(C.shade, 0.55)); g.addColorStop(1, css(C.shade, 0));
    ctx.strokeStyle = g; ctx.lineCap = 'round';
    for (let k = 0; k < 160; k++) { const x = cx - 0.3 + rnd() * 0.5; ctx.globalAlpha = 0.25 + rnd() * 0.5; ctx.lineWidth = S(0.002 + rnd() * 0.004); ctx.beginPath(); ctx.moveTo(X(x), Y(base + 0.01)); ctx.lineTo(X(x - 0.05), Y(HOR - 0.03)); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const C2 = { ...C, lit: mix(P.s.cloud.lit, C.shade, 0.12) };            // 높이 솟은 꼭대기는 구름이 두꺼워도 햇빛(노을빛)을 그대로 받는다
    cloudMass(ctx, X, Y, S, b, C2, { base, lx, ly: under ? 0.6 : 1, blur: 0.8, rim: 0.006 });
  } };
}

// ───────────────────────── 번개 ─────────────────────────
// 깜박임: 번쩍 → 잠깐 꺼짐 → 다시 번쩍 → 사그라듦. 카드마다 때를 엇갈린다
const flash = (t, per, ph) => { const u = (((t + ph) % per) + per) % per; return u < 0.05 ? 1 : u < 0.09 ? 0.12 : u < 0.15 ? 0.95 : u < 0.45 ? 0.95 * (1 - (u - 0.15) / 0.3) ** 2 : 0; };
function boltPts(rnd, x0, y0, x1, y1, n, jit) { const p = [[x0, y0]]; for (let i = 1; i < n; i++) { const t = i / n; p.push([x0 + (x1 - x0) * t + (rnd() - 0.5) * jit, y0 + (y1 - y0) * t + (rnd() - 0.5) * jit * 0.25]); } p.push([x1, y1]); return p; }
function drawBolt(ctx, X, Y, S, rnd, x0, y0, x1, y1) {
  const main = boltPts(rnd, x0, y0, x1, y1, 16, 0.05), forks = [];
  for (let k = 3; k < 13; k += 3) { const [bx, by] = main[k]; forks.push(boltPts(rnd, bx, by, bx + (rnd() - 0.5) * 0.14, by - 0.03 - rnd() * 0.05, 7, 0.025)); }
  const path = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke(); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [lw, col, blur] of [[0.014, 'rgba(160,140,255,0.35)', 0.035], [0.006, 'rgba(215,205,255,0.85)', 0.014], [0.0022, '#ffffff', 0.004]]) {
    ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = S(blur);
    ctx.lineWidth = S(lw); path(main); ctx.lineWidth = S(lw * 0.5); forks.forEach(path);
  }
  ctx.shadowBlur = 0;
}
function boltSpecs(P, rnd) {
  const ph = rnd() * 3, fA = (t, i) => flash(t, 5.3, ph + i * 1.7), fB = (t, i) => flash(t, 7.7, ph + 2.9 + i * 1.1);
  // still = 평면 그림 한 장(flat.js)에서 쓰는 진하기: 번쩍인 순간으로 멈춘다
  const glow = (d, cx, cy, r, col, amt, still = 0) => ({ d, ext: [cx - r, cx + r, cy - r, cy + r], ppu: 160, add: true, opacity: 0, still,
    tick: (m, t, i) => { m.material.opacity = amt * Math.max(fA(t, i), fB(t, i)); },
    draw: (ctx, X, Y, S) => { const g = ctx.createRadialGradient(X(cx), Y(cy), 0, X(cx), Y(cy), S(r)); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S(2 * r), S(2 * r)); } });
  return [
    { d: 2.43, ext: [-0.45, 0.1, HOR - 0.02, 0.14], ppu: 900, add: true, opacity: 0, still: 1, tick: (m, t, i) => { m.material.opacity = fA(t, i); }, draw: (ctx, X, Y, S) => drawBolt(ctx, X, Y, S, rnd, -0.16, 0.09, -0.08, HOR + 0.035) },
    { d: 2.44, ext: [-0.7, -0.15, HOR + 0.02, 0.14], ppu: 900, add: true, opacity: 0, tick: (m, t, i) => { m.material.opacity = fB(t, i); }, draw: (ctx, X, Y, S) => drawBolt(ctx, X, Y, S, rnd, -0.3, 0.1, -0.48, HOR + 0.075) },
    glow(2.9, -0.2, 0.2, 0.9, 'rgba(180,170,255,0.9)', 0.85, 0.55),         // 구름 뒤 하늘이 번쩍
    glow(2.45, -0.18, 0.2, 0.3, 'rgba(235,225,255,0.85)', 0.7, 0.45),       // 구름 속이 번쩍
    glow(0.06, 0, 0, 0.8, 'rgba(220,225,255,0.5)', 0.16),                   // 창 전체가 살짝
  ];
}

// ───────────────────────── 먼 산 · 야산 ─────────────────────────
function ridgeSpec(P, rnd, f, d) {
  const s = P.seas;
  return { d, ext: WIDE, ppu: 400, draw: (ctx, X, Y, S) => {
    fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.18, HOR - 0.02, P.L(s.ridge[0], d), P.L(s.ridge[1], d)));
    ctx.save(); clipBelow(ctx, X, Y, f);
    // 빛 반대쪽 비탈에 그늘(빛이 왼쪽이면 오른쪽으로 내려가는 비탈이 어둡다) → 산이 입체로 선다
    const shadeC = P.L(s.snow ? '#7f8cb8' : mix(s.ridge[1], '#141a30', 0.35), d);
    for (let x = WIDE[0]; x < WIDE[1]; x += 0.004) {
      const sl = (f(x + 0.004) - f(x - 0.004)) / 0.008, a = Math.min(0.55, Math.max(0, sl * P.lx) * 1.6);
      if (a < 0.02) continue;
      const y = f(x), gg = ctx.createLinearGradient(0, Y(y), 0, Y(y - 0.09)); gg.addColorStop(0, shadeC); gg.addColorStop(1, css([0, 0, 0], 0));
      ctx.globalAlpha = a; ctx.fillStyle = gg; ctx.fillRect(X(x), Y(y), S(0.0042), S(0.09));
    }
    ctx.globalAlpha = 1;                                                     // 골짜기 결(눈 덮인 산은 그늘 골이 진하게)
    ctx.strokeStyle = P.L(s.snow ? '#9aa8cc' : s.ridge[1], d); ctx.lineCap = 'round';
    for (let x = WIDE[0]; x < WIDE[1]; x += 0.008 + rnd() * 0.016) {
      const y = f(x), len = 0.02 + rnd() * 0.06, down = f(x + 0.01) > f(x - 0.01) ? -1 : 1;
      ctx.globalAlpha = s.snow ? 0.32 + rnd() * 0.3 : 0.1 + rnd() * 0.12; ctx.lineWidth = S(0.0025 + rnd() * 0.003);
      ctx.beginPath(); ctx.moveTo(X(x), Y(y - 0.004)); ctx.quadraticCurveTo(X(x + down * len * 0.25), Y(y - len * 0.5), X(x + down * len * 0.35), Y(y - len)); ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 0.55;
    ctx.strokeStyle = P.L(s.snow ? '#ffffff' : '#e8ecff', d); ctx.lineWidth = S(0.0025); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], f); ctx.stroke(); ctx.globalAlpha = 1;
  } };
}
// 야산의 숲: 비탈 위쪽에 촘촘히. 상록수 = 층진 세모(눈이 오면 흰 갓), 활엽수 = 둥근 덩이(겨울엔 잎 진 잔가지)
function forest(ctx, X, Y, S, rnd, P, f, d, scale) {
  const s = P.seas, lt = P.lx, trees = [];
  for (let x = WIDE[0]; x < WIDE[1]; x += 0.004 + rnd() * 0.006) {
    const top = f(x), room = top - (HOR - 0.03); if (room < 0.004) continue;
    const n = 1 + Math.floor(rnd() * 2.5);
    for (let j = 0; j < n; j++) trees.push([x + (rnd() - 0.5) * 0.004, top - 0.002 - Math.pow(rnd(), 1.6) * Math.min(0.13, room), rnd() < s.pineRatio, rnd(), rnd()]);
  }
  trees.sort((a, b) => b[1] - a[1]);
  const pineD = P.L(s.pine[1], d), pineL = P.L(s.pine[0], d), snowC = P.L('#ffffff', d), twig = P.L(s.decid[0], d, 0.75);
  for (const [x, y, pine, r1, r2] of trees) {
    const h = (0.011 + r1 * 0.011) * scale;
    if (pine) {
      for (let k = 0; k < 3; k++) {
        const ty = y + h * k * 0.28, tw = h * (0.34 - k * 0.08);
        ctx.fillStyle = pineD; poly(ctx, X, Y, [[x - tw, ty], [x, ty + h * 0.48], [x + tw, ty]]); ctx.fill();
        ctx.fillStyle = pineL; poly(ctx, X, Y, lt < 0 ? [[x - tw, ty], [x, ty + h * 0.48], [x, ty]] : [[x, ty], [x, ty + h * 0.48], [x + tw, ty]]); ctx.fill();
        if (s.snow) { ctx.fillStyle = snowC; poly(ctx, X, Y, [[x - tw * 0.55, ty + h * 0.22], [x, ty + h * 0.48], [x + tw * 0.55, ty + h * 0.22]]); ctx.fill(); }
      }
    } else if (s.snow) {
      ctx.strokeStyle = twig; ctx.lineWidth = Math.max(0.7, S(0.0011));
      for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x + k * h * 0.13), Y(y + h * (0.75 + (2 - Math.abs(k)) * 0.1))); ctx.stroke(); }
    } else {
      const col = s.decid[Math.floor(r2 * s.decid.length)];
      ctx.fillStyle = P.L(mix(col, '#101820', 0.35), d); disc(ctx, X, Y, S, x, y + h * 0.42, h * 0.4); ctx.fill();
      ctx.fillStyle = P.L(col, d); disc(ctx, X, Y, S, x + lt * h * 0.08, y + h * 0.5, h * 0.3); ctx.fill();
    }
  }
}
const hillSpec = (P, rnd, f, d, scale) => ({ d, ext: WIDE, ppu: 480, draw: (ctx, X, Y, S) => {
  fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.15, HOR - 0.05, P.L(P.seas.hill[0], d), P.L(P.seas.hill[1], d)));
  forest(ctx, X, Y, S, rnd, P, f, d, scale);
} });

// ───────────────────────── 들 · 마을 · 비닐하우스 ─────────────────────────
// 들: 가로 띠(가까울수록 두껍게)를 논밭 조각으로 나눈다. 봄에는 물 댄 논이 하늘을 비춘다
function patch(ctx, X, Y, S, rnd, P, d, yTop, yBot, rows, wBase) {
  const s = P.seas, ws = Array.from({ length: rows }, (_, r) => 1 + r * 1.1), sum = ws.reduce((a, b) => a + b, 0);
  let y = yTop;
  for (let r = 0; r < rows; r++) {
    const hg = (yTop - yBot) * ws[r] / sum;
    for (let x = WIDE[0]; x < WIDE[1];) {
      const w = wBase * (0.55 + rnd() * 1.5) * (1 + r * 0.45), paddy = s.paddy && rnd() < 0.38;
      ctx.fillStyle = paddy ? css(mix(mix(P.horizonRGB, P.LA(s.field[1], d), 0.45), P.fogRGB, P.fogAt(d) * 0.5)) : P.L(s.field[Math.floor(rnd() * s.field.length)], d);
      ctx.fillRect(X(x), Y(y), S(w) + 1, S(hg) + 1);
      ctx.strokeStyle = paddy ? css(mix(P.horizonRGB, '#ffffff', 0.5), 0.35) : P.L(s.crop, d, s.snow ? 0.3 : 0.2);
      ctx.lineWidth = Math.max(1, S(0.0012 + r * 0.0004));
      const step = 0.0035 + r * 0.0022;
      if (paddy) { for (let yy = y - hg * 0.3; yy > y - hg; yy -= step * 2.2) { const xx = x + rnd() * w * 0.6; ctx.beginPath(); ctx.moveTo(X(xx), Y(yy)); ctx.lineTo(X(xx + w * 0.2), Y(yy)); ctx.stroke(); } }
      else for (let yy = y - step * 0.6; yy > y - hg; yy -= step) { ctx.beginPath(); ctx.moveTo(X(x + 0.003), Y(yy)); ctx.lineTo(X(x + w - 0.003), Y(yy)); ctx.stroke(); }
      ctx.fillStyle = P.L(s.hedge, d, 0.55); ctx.fillRect(X(x + w) - 1, Y(y), Math.max(1.5, S(0.0022)), S(hg));
      x += w;
    }
    ctx.fillStyle = P.L(s.hedge, d, 0.75); ctx.fillRect(0, Y(y - hg) - 1, X(WIDE[1]), Math.max(2, S(0.003 + r * 0.001)));
    y -= hg;
  }
}
// 시골집: 흰 벽 + 파랑 · 빨강 · 초록 지붕(눈이 오면 흰 지붕 밑으로 처마 색만). 어두우면 창에 불
function village(ctx, X, Y, S, rnd, P, d) {
  const roofs = ['#3e6db3', '#b0503d', '#3d8c70', '#cf7838', '#59607a', '#3e6db3'], snow = P.seas.snow;
  const H = [[-0.43, 0.034, 0.012], [-0.37, 0.028, 0.02], [-0.31, 0.04, 0.014], [-0.25, 0.03, 0.026], [-0.2, 0.036, 0.016], [-0.14, 0.026, 0.024], [-0.66, 0.03, 0.016], [-0.59, 0.036, 0.022], [0.62, 0.03, 0.02], [0.7, 0.034, 0.014], [-1.1, 0.032, 0.018], [1.05, 0.03, 0.016]];
  H.sort((a, b) => a[2] - b[2]);
  for (const [hx, w, off] of H) {
    const by = FF(hx) - off, hh = w * 0.4, rh = w * 0.3, rc = roofs[Math.floor(rnd() * roofs.length)];
    ctx.fillStyle = P.L('#ebe5d8', d); ctx.fillRect(X(hx - w / 2), Y(by + hh), S(w), S(hh));
    ctx.fillStyle = P.L('#b4ac9f', d); ctx.fillRect(X(hx + w * 0.28), Y(by + hh), S(w * 0.22), S(hh));
    ctx.fillStyle = P.L(snow ? '#f3f6fc' : rc, d); poly(ctx, X, Y, [[hx - w * 0.62, by + hh], [hx - w * 0.44, by + hh + rh], [hx + w * 0.44, by + hh + rh], [hx + w * 0.62, by + hh]]); ctx.fill();
    ctx.fillStyle = P.L(rc, d); ctx.fillRect(X(hx - w * 0.62), Y(by + hh + (snow ? 0.0025 : 0.0012)), S(w * 1.24), S(snow ? 0.0025 : 0.0012));
    const on = P.windowsOn && rnd() < 0.85;
    if (on) { ctx.shadowColor = P.lamp; ctx.shadowBlur = S(0.012); }
    ctx.fillStyle = on ? P.lamp : P.L('#4c5470', d);
    ctx.fillRect(X(hx - w * 0.28), Y(by + hh * 0.72), S(w * 0.18), S(hh * 0.36)); ctx.fillRect(X(hx + w * 0.02), Y(by + hh * 0.72), S(w * 0.18), S(hh * 0.36));
    ctx.shadowBlur = 0;
  }
}
// 비닐하우스: 앞에서 본 둥근 통이 나란히(뒤로 뻗은 지붕이 살짝 보인다)
function greenhouses(ctx, X, Y, S, rnd, P, d) {
  const arch = (gx, by, w, h) => { ctx.beginPath(); ctx.moveTo(X(gx - w / 2), Y(by)); ctx.lineTo(X(gx - w / 2), Y(by + h * 0.35)); ctx.quadraticCurveTo(X(gx - w / 2), Y(by + h), X(gx), Y(by + h)); ctx.quadraticCurveTo(X(gx + w / 2), Y(by + h), X(gx + w / 2), Y(by + h * 0.35)); ctx.lineTo(X(gx + w / 2), Y(by)); ctx.closePath(); };
  for (let k = 0; k < 6; k++) {
    const w = 0.03, h = 0.018, gx = 0.13 + k * (w + 0.004), by = FF(gx) - 0.056;
    ctx.fillStyle = P.L(P.seas.snow ? '#dfe6f2' : '#b9c4d4', d); arch(gx + 0.006, by + 0.004, w, h); ctx.fill();
    const g = ctx.createLinearGradient(0, Y(by + h), 0, Y(by)); g.addColorStop(0, P.L('#f6f8fc', d)); g.addColorStop(1, P.L('#a9b4c6', d));
    ctx.fillStyle = g; arch(gx, by, w, h); ctx.fill();
    ctx.strokeStyle = P.L('#8a96aa', d, 0.6); ctx.lineWidth = Math.max(0.8, S(0.0008)); arch(gx, by, w * 0.72, h * 0.78); ctx.stroke();
    ctx.fillStyle = P.windowsOn && k % 3 === 1 ? 'rgba(255,214,140,0.85)' : P.L('#6a7286', d, 0.8); ctx.fillRect(X(gx - 0.004), Y(by + h * 0.45), S(0.008), S(h * 0.45));
  }
}
const farFieldSpec = (P, rnd, d = 1.22) => ({ d, ext: WIDE, ppu: 500, draw: (ctx, X, Y, S) => {
  fillBelow(ctx, X, Y, WIDE, FF, P.L(P.seas.field[0], d));
  ctx.save(); clipBelow(ctx, X, Y, FF); patch(ctx, X, Y, S, rnd, P, d, HOR, HOR - 0.14, 5, 0.05); ctx.restore();
  greenhouses(ctx, X, Y, S, rnd, P, d); village(ctx, X, Y, S, rnd, P, d);
} });

// ───────────────────────── 길 · 전봇대 · 작은 차 ─────────────────────────
const roadSpec = (P, rnd, d = 1.02) => ({ d, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {
  const s = P.seas, full = X(WIDE[1]);
  ctx.fillStyle = P.L(s.snow ? '#eef2fa' : s.ground[0], d); ctx.fillRect(0, Y(RY + 0.012), full, S(0.026));   // 길섶
  ctx.fillStyle = P.L(s.snow ? '#6c6a74' : '#4e4c56', d); ctx.fillRect(0, Y(RY + 0.007), full, S(0.014));     // 아스팔트
  if (s.snow) { ctx.fillStyle = P.L('#f4f7fc', d, 0.9); ctx.fillRect(0, Y(RY + 0.008), full, S(0.0025)); ctx.fillRect(0, Y(RY - 0.0055), full, S(0.0025)); }
  if (P.w.rain) { ctx.fillStyle = css(mix(P.horizonRGB, '#ffffff', 0.2), 0.35); ctx.fillRect(0, Y(RY + 0.003), full, S(0.004)); }   // 젖은 길에 비친 하늘
  ctx.fillStyle = P.L('#e9c140', d, 0.9); ctx.fillRect(0, Y(RY + 0.0012), full, Math.max(1, S(0.0008))); ctx.fillRect(0, Y(RY - 0.0002), full, Math.max(1, S(0.0008)));
  const top = RY + 0.095, poles = [];
  for (let x = -1.85; x < 1.9; x += 0.23 + rnd() * 0.03) poles.push(x);
  ctx.strokeStyle = P.L('#34363f', d, 0.7); ctx.lineWidth = Math.max(0.8, S(0.0008));
  for (let k = 0; k < poles.length - 1; k++) for (const dy of [0, -0.009]) { const a = poles[k], b = poles[k + 1]; ctx.beginPath(); ctx.moveTo(X(a), Y(top + dy)); ctx.quadraticCurveTo(X((a + b) / 2), Y(top + dy - 0.024), X(b), Y(top + dy)); ctx.stroke(); }
  for (const x of poles) {
    ctx.fillStyle = P.L('#8e8e96', d); ctx.fillRect(X(x - 0.0017), Y(top + 0.006), S(0.0034), S(top + 0.006 - (RY + 0.01)));
    ctx.fillStyle = P.L('#55565e', d); ctx.fillRect(X(x - 0.013), Y(top + 0.0015), S(0.026), S(0.0025));
    if (s.snow) { ctx.fillStyle = P.L('#ffffff', d); ctx.fillRect(X(x - 0.013), Y(top + 0.0028), S(0.026), S(0.0013)); }
  }
  if ((P.w.id === 'clear' || P.w.id === 'cloudy') && !P.night) {             // 전깃줄에 앉은 새
    ctx.fillStyle = P.L('#2a2a36', d);
    for (let k = 0; k < 6; k++) { const i0 = 2 + Math.floor(rnd() * (poles.length - 4)), a = poles[i0], b = poles[i0 + 1], t = 0.2 + rnd() * 0.6, bx = a + (b - a) * t, by = top - 0.048 * t * (1 - t) + 0.003; ctx.beginPath(); ctx.ellipse(X(bx), Y(by), S(0.0032), S(0.0024), 0, 0, TAU); ctx.fill(); disc(ctx, X, Y, S, bx + 0.0026, by + 0.002, 0.0015); ctx.fill(); }
  }
} });
function drawCar(ctx, X, Y, S, P, d) {
  const L = 0.046, x0 = -L / 2, by = RY - 0.002, wr = 0.0046, yb = by + wr * 0.9;
  const body = P.L('#e2553d', d), bodyD = P.L('#a93a2a', d), glass = P.s.id === 'day' && !P.w.rain ? P.L('#a8cbe6', d) : P.L('#2e3550', d);
  if (P.lightsOn) {                                                         // 전조등 빛(앞으로 퍼지는 띠)
    const g = ctx.createLinearGradient(X(x0 + L), 0, X(x0 + L + 0.085), 0); g.addColorStop(0, 'rgba(255,238,190,0.6)'); g.addColorStop(1, 'rgba(255,238,190,0)');
    ctx.fillStyle = g; poly(ctx, X, Y, [[x0 + L - 0.001, yb + 0.006], [x0 + L + 0.085, yb + 0.013], [x0 + L + 0.085, yb - 0.006], [x0 + L - 0.001, yb + 0.002]]); ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,10,20,0.3)'; ctx.beginPath(); ctx.ellipse(X(0), Y(by + 0.0005), S(L * 0.55), S(0.0022), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = body; ctx.beginPath(); ctx.roundRect(X(x0), Y(yb + 0.0085), S(L), S(0.0085), S(0.003)); ctx.fill();
  ctx.beginPath(); ctx.moveTo(X(x0 + L * 0.12), Y(yb + 0.0083)); ctx.lineTo(X(x0 + L * 0.26), Y(yb + 0.0165)); ctx.lineTo(X(x0 + L * 0.7), Y(yb + 0.0165)); ctx.quadraticCurveTo(X(x0 + L * 0.8), Y(yb + 0.016), X(x0 + L * 0.86), Y(yb + 0.0083)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = glass;
  poly(ctx, X, Y, [[x0 + L * 0.2, yb + 0.009], [x0 + L * 0.29, yb + 0.0148], [x0 + L * 0.47, yb + 0.0148], [x0 + L * 0.47, yb + 0.009]]); ctx.fill();
  poly(ctx, X, Y, [[x0 + L * 0.5, yb + 0.009], [x0 + L * 0.5, yb + 0.0148], [x0 + L * 0.69, yb + 0.0148], [x0 + L * 0.79, yb + 0.009]]); ctx.fill();
  ctx.fillStyle = bodyD; ctx.fillRect(X(x0), Y(yb + 0.002), S(L), S(0.002));
  if (P.seas.snow) { ctx.fillStyle = P.L('#ffffff', d); ctx.beginPath(); ctx.roundRect(X(x0 + L * 0.27), Y(yb + 0.0185), S(L * 0.42), S(0.0022), S(0.001)); ctx.fill(); }
  for (const wx of [x0 + L * 0.22, x0 + L * 0.8]) { ctx.fillStyle = '#16161c'; disc(ctx, X, Y, S, wx, by + wr, wr); ctx.fill(); ctx.fillStyle = P.L('#9aa0aa', d); disc(ctx, X, Y, S, wx, by + wr, wr * 0.45); ctx.fill(); }
  ctx.fillStyle = P.lightsOn ? '#fff4d0' : P.L('#f4ecd0', d); ctx.fillRect(X(x0 + L - 0.003), Y(yb + 0.0072), S(0.003), S(0.0022));
  ctx.fillStyle = P.lightsOn ? '#ff4a3a' : P.L('#b83a30', d); ctx.fillRect(X(x0), Y(yb + 0.0072), S(0.0022), S(0.0022));
}
// 작은 차가 천천히 길을 지나간다(창 밖에서 들어와 창 밖으로 나간다)
const carSpec = (P, d = 1.0) => ({ d, ext: [-0.05, 0.13, RY - 0.012, RY + 0.035], ppu: 2400,
  tick: (m, t, i) => { const u = (t * 0.028 + i * 0.29) % 1; m.position.x = m.userData.x + (u * 1.7 - 0.85) * m.userData.k; },
  draw: (ctx, X, Y, S) => drawCar(ctx, X, Y, S, P, d) });

// ───────────────────────── 가까운 들 · 정자나무 · 앞 둔덕 ─────────────────────────
const midFieldSpec = (P, rnd, d = 0.78) => ({ d, ext: WIDE, ppu: 440, draw: (ctx, X, Y, S) => {
  fillBelow(ctx, X, Y, WIDE, FM, P.L(P.seas.field[1], d));
  ctx.save(); clipBelow(ctx, X, Y, FM); patch(ctx, X, Y, S, rnd, P, d, HOR - 0.12, -0.75, 5, 0.12);
  const dg = ctx.createLinearGradient(0, Y(HOR - 0.13), 0, Y(-0.7)); dg.addColorStop(0, 'rgba(10,12,30,0)'); dg.addColorStop(1, `rgba(10,12,30,${P.seas.snow ? 0.22 : 0.32})`);   // 앞으로 올수록 어둡게(깊이)
  ctx.fillStyle = dg; ctx.fillRect(0, Y(HOR - 0.13), X(WIDE[1]), Y(-0.75) - Y(HOR - 0.13));
  if (P.w.rain) for (let k = 0; k < 14; k++) {                              // 물웅덩이: 하늘이 비치고 잔물결
    const x = -1.2 + rnd() * 2.4, y = HOR - 0.16 - rnd() * 0.35, rx = 0.015 + rnd() * 0.035, ry = rx * (0.07 + rnd() * 0.04);
    ctx.fillStyle = css(mix(P.horizonRGB, P.LA(P.seas.field[1], d), 0.35), 0.6); ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(rx), S(ry), 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = S(0.0012);
    for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.ellipse(X(x + (rnd() - 0.5) * rx), Y(y), S(rx * (0.15 + j * 0.12)), S(ry * (0.3 + j * 0.25)), 0, 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
} });
function bigTree(ctx, X, Y, S, rnd, P, d, x, base, h) {
  const s = P.seas, segs = [], tips = [];
  const grow = (x0, y0, a, len, wd, dep) => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    segs.push([x0, y0, x1, y1, wd, dep, (rnd() - 0.5) * len * 0.18]);
    if (dep >= 6) { tips.push([x1, y1]); return; }
    const kids = dep === 0 ? 3 : 2 + (rnd() < 0.3 ? 1 : 0), spread = dep === 0 ? 1.15 : 0.85;
    for (let j = 0; j < kids; j++) {
      let na = a + (j / (kids - 1) - 0.5) * spread + (rnd() - 0.5) * 0.35;
      const up = dep < 2 ? 0.24 : 0.1; na = na * (1 - up) + (Math.PI / 2) * up;   // 위로 모이는 성질 → 둥근 지붕 같은 느티나무
      grow(x1, y1, na, len * (dep === 0 ? 1.0 : 0.68 + rnd() * 0.12), wd * 0.64, dep + 1);
    }
  };
  grow(x, base, Math.PI / 2 + 0.04, h * 0.24, h * 0.065, 0);
  if (!P.night) { ctx.fillStyle = 'rgba(20,20,40,0.18)'; ctx.beginPath(); ctx.ellipse(X(x + 0.02), Y(base - 0.004), S(h * 0.45), S(h * 0.035), 0, 0, TAU); ctx.fill(); }
  const trunk = P.L(s.trunk, d); ctx.lineCap = 'round'; ctx.strokeStyle = trunk;
  for (const [x0, y0, x1, y1, wd, , bend] of segs) { ctx.lineWidth = S(wd); ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.quadraticCurveTo(X((x0 + x1) / 2 + bend), Y((y0 + y1) / 2), X(x1), Y(y1)); ctx.stroke(); }
  if (!s.tree) {                                                            // 겨울: 잎 없음, 가지 위에 쌓인 눈
    ctx.strokeStyle = P.L('#ffffff', d);
    for (const [x0, y0, x1, y1, wd, dep, bend] of segs) {
      if (dep < 1) continue; const flat = 1 - Math.abs(Math.sin(Math.atan2(y1 - y0, x1 - x0))); if (flat < 0.12) continue;
      ctx.lineWidth = S(wd * 0.7); ctx.beginPath(); ctx.moveTo(X(x0), Y(y0 + wd * 0.55)); ctx.quadraticCurveTo(X((x0 + x1) / 2 + bend), Y((y0 + y1) / 2 + wd * 0.55), X(x1), Y(y1 + wd * 0.4)); ctx.stroke();
    }
    ctx.fillStyle = P.L('#ffffff', d); for (const [tx, ty] of tips) if (rnd() < 0.5) { disc(ctx, X, Y, S, tx, ty + 0.002, 0.003 + rnd() * 0.003); ctx.fill(); }
    return;
  }
  const cols = s.tree, pts = [];                                            // 잎 덩이: 그늘 → 바탕 → 빛 세 번
  for (const [tx, ty] of tips) { if (s.sparse && rnd() < s.sparse) continue; for (let k = 0; k < 3; k++) pts.push([tx + (rnd() - 0.5) * h * 0.07, ty + (rnd() - 0.4) * h * 0.05, h * (0.022 + rnd() * 0.024), Math.floor(rnd() * cols.length)]); }
  for (const [x0, y0, x1, y1, , dep] of segs) if (dep >= 3 && !(s.sparse && rnd() < s.sparse)) pts.push([(x0 + x1) / 2, (y0 + y1) / 2, h * (0.03 + rnd() * 0.03), Math.floor(rnd() * cols.length)]);
  ctx.fillStyle = P.L(mix(cols[0], '#0a1420', 0.45), d); for (const [px, py, r] of pts) { disc(ctx, X, Y, S, px + r * 0.15, py - r * 0.25, r * 1.05); ctx.fill(); }
  for (const [px, py, r, c] of pts) { ctx.fillStyle = P.L(cols[c], d); disc(ctx, X, Y, S, px, py, r * 0.85); ctx.fill(); }
  ctx.fillStyle = P.L(mix(cols[0], '#ffffff', 0.35), d); ctx.globalAlpha = 0.7;
  for (const [px, py, r] of pts) { if (py < base + h * 0.45) continue; disc(ctx, X, Y, S, px + P.lx * 0.35 * r, py + r * 0.3, r * 0.45); ctx.fill(); }
  ctx.globalAlpha = 1;
  const dk = P.L(mix(cols[0], '#0a1420', 0.3), d), lt2 = P.L(mix(cols[cols.length - 1], '#ffffff', 0.2), d);   // 잎 잔결: 작은 점을 밝게 · 어둡게 흩뿌린다
  for (const [px, py, r] of pts) for (let k = 0; k < 5; k++) { const a = rnd() * TAU, q = rnd() * r * 0.8; ctx.fillStyle = rnd() < 0.5 ? dk : lt2; ctx.globalAlpha = 0.55; disc(ctx, X, Y, S, px + Math.cos(a) * q, py + Math.sin(a) * q, r * (0.12 + rnd() * 0.1)); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (s.blossom) { ctx.fillStyle = P.L(s.blossom, d); for (const [px, py, r] of pts) for (let k = 0; k < 3; k++) if (rnd() < 0.5) { disc(ctx, X, Y, S, px + (rnd() - 0.5) * r * 1.6, py + (rnd() - 0.5) * r * 1.4, h * 0.006); ctx.fill(); } }
}
const treeSpec = (P, rnd, d = 0.72) => { const x = 0.27, base = HOR - 0.205, h = 0.36; return { d, ext: [x - 0.3, x + 0.3, base - 0.03, base + h + 0.06], ppu: 1100, draw: (ctx, X, Y, S) => bigTree(ctx, X, Y, S, rnd, P, d, x, base, h) }; };
const blade = (ctx, X, Y, S, x, y, h, lean, w, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(X(x - w), Y(y)); ctx.quadraticCurveTo(X(x + lean * 0.3), Y(y + h * 0.6), X(x + lean), Y(y + h)); ctx.quadraticCurveTo(X(x + lean * 0.3 + w * 0.3), Y(y + h * 0.5), X(x + w), Y(y)); ctx.closePath(); ctx.fill(); };
const fgSpec = (P, rnd, d = 0.33) => ({ d, ext: WIDE, ppu: 440, draw: (ctx, X, Y, S) => {
  const s = P.seas;
  fillBelow(ctx, X, Y, WIDE, FG, vg(ctx, Y, -0.4, -0.72, P.L(s.ground[0], d), P.L(s.ground[1], d)));
  const xs = []; for (let x = WIDE[0]; x < WIDE[1]; x += 0.003 + rnd() * 0.007) if (FG(x) > -0.64) xs.push(x);
  if (s.fg === 'snow') {                                                    // 눈 둔덕: 바람 자국 · 마른 줄기에 얹힌 눈 · 반짝임
    ctx.strokeStyle = P.L('#b4c0de', d, 0.5); ctx.lineWidth = S(0.002);
    for (let k = 0; k < 18; k++) { const x = WIDE[0] + rnd() * 3.8, y = FG(x) - 0.01 - rnd() * 0.08; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.quadraticCurveTo(X(x + 0.04), Y(y + 0.006), X(x + 0.09 + rnd() * 0.06), Y(y - 0.004)); ctx.stroke(); }
    for (const x of xs) if (rnd() < 0.3) { const y = FG(x) - 0.004, h = 0.03 + rnd() * 0.08, l = (rnd() - 0.3) * 0.02; ctx.strokeStyle = P.L('#7a6450', d); ctx.lineWidth = S(0.0016); ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.quadraticCurveTo(X(x + l * 0.3), Y(y + h * 0.6), X(x + l), Y(y + h)); ctx.stroke(); ctx.fillStyle = P.L('#ffffff', d); disc(ctx, X, Y, S, x + l, y + h, 0.003); ctx.fill(); }
    ctx.fillStyle = '#ffffff'; for (let k = 0; k < 60; k++) { const x = WIDE[0] + rnd() * 3.8, y = FG(x) - rnd() * 0.12; if (y < -0.66) continue; ctx.globalAlpha = 0.5 + rnd() * 0.5; spark4(ctx, X(x), Y(y), S(0.003 + rnd() * 0.004)); }
    ctx.globalAlpha = 1; return;
  }
  const style = { reed: ['#8a7a52', '#b8a670'], dry: ['#7a6448', '#a08a62'], spring: ['#4f8c3e', '#7cb45e'], lush: ['#2f7a2e', '#4c9c42'] }[s.fg];
  for (const x of xs) { const y = FG(x) - 0.006, n = 2 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) blade(ctx, X, Y, S, x + (rnd() - 0.5) * 0.006, y, 0.025 + rnd() * (s.fg === 'lush' ? 0.09 : 0.06), (rnd() - 0.35) * 0.04, 0.0018 + rnd() * 0.0012, P.L(style[rnd() < 0.5 ? 0 : 1], d)); }
  if (s.fg === 'reed') {                                                    // 억새: 휜 줄기 끝의 깃털 이삭(노을 · 새벽엔 빛을 받아 빛난다)
    const plume = P.ly < 0 ? css(mix(P.LA(s.plume, d), P.cloud.rim, 0.5)) : P.L(s.plume, d);
    for (const x of xs) if (rnd() < 0.28) {
      const y = FG(x) - 0.004, h = 0.09 + rnd() * 0.16, lean = 0.02 + rnd() * 0.05, tx = x + lean, ty = y + h;
      ctx.strokeStyle = P.L('#9a8a5c', d); ctx.lineWidth = S(0.0016); ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.quadraticCurveTo(X(x + lean * 0.2), Y(y + h * 0.6), X(tx), Y(ty)); ctx.stroke();
      ctx.strokeStyle = plume; ctx.lineWidth = S(0.0012);
      for (let k = 0; k < 9; k++) { const a = -0.35 - k * 0.11 + (rnd() - 0.5) * 0.1, l = 0.018 + rnd() * 0.022, sy = ty - k * 0.003; ctx.globalAlpha = 0.65 + rnd() * 0.3; ctx.beginPath(); ctx.moveTo(X(tx), Y(sy)); ctx.quadraticCurveTo(X(tx + Math.cos(a) * l * 0.5), Y(sy + Math.sin(a) * l * 0.2 + 0.004), X(tx + Math.cos(a) * l), Y(sy + Math.sin(a) * l)); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
  } else if (s.fg === 'spring') {                                           // 봄: 작은 꽃
    for (const x of xs) if (rnd() < 0.35) { ctx.fillStyle = P.L(['#f6d84a', '#ffffff', '#f4a8c0'][Math.floor(rnd() * 3)], d); disc(ctx, X, Y, S, x + (rnd() - 0.5) * 0.01, FG(x) + 0.01 + rnd() * 0.04, 0.0035); ctx.fill(); }
  } else if (s.fg === 'dry') {                                              // 늦가을: 마른 씨앗 이삭
    ctx.fillStyle = P.L('#5e4a36', d); for (const x of xs) if (rnd() < 0.3) { disc(ctx, X, Y, S, x + 0.01, FG(x) + 0.04 + rnd() * 0.04, 0.0028); ctx.fill(); }
  }
} });
// 가장 앞: 맑은 낮의 새 · 밤과 새벽의 큰 별빛
const nearSpec = P => ({ d: 0.22, ext: [-0.7, 0.7, 0.0, 0.62], ppu: 700, tick: (m, t, i) => { m.position.x = m.userData.x + Math.sin(t * 0.3 + i) * 0.04; }, draw: (ctx, X, Y, S) => {
  if (P.night || P.s.id === 'dawn') { if (P.stars < 80) return; ctx.fillStyle = P.title; for (const [x, y, s] of [[-0.3, 0.5, 0.026], [0.22, 0.42, 0.018], [0.4, 0.56, 0.022], [-0.05, 0.3, 0.012], [-0.5, 0.25, 0.016]]) { ctx.globalAlpha = 0.85; spark4(ctx, X(x), Y(y), S(s)); } ctx.globalAlpha = 1; return; }
  if (P.w.id !== 'clear') return;
  ctx.strokeStyle = P.s.id === 'sunset' ? '#2a2038' : '#ffffff'; ctx.lineCap = 'round';
  for (const [x, y, s] of [[0.2, 0.42, 0.03], [0.31, 0.5, 0.02], [0.06, 0.52, 0.016], [-0.36, 0.2, 0.022], [-0.25, 0.26, 0.014]]) {
    ctx.lineWidth = S(s * 0.13);
    ctx.beginPath(); ctx.moveTo(X(x - s), Y(y + s * 0.1)); ctx.quadraticCurveTo(X(x - s * 0.45), Y(y + s * 0.75), X(x), Y(y)); ctx.quadraticCurveTo(X(x + s * 0.45), Y(y + s * 0.75), X(x + s), Y(y + s * 0.1)); ctx.stroke();
  }
} });

// ───────────────────────── 안개 · 물안개 ─────────────────────────
const veil = (P, d, a, top = HOR + 0.3) => ({ d, ext: WIDE, ppu: 110, draw: (ctx, X, Y) => {      // 깊이 사이의 옅은 막(멀수록 흐려진다)
  const g = ctx.createLinearGradient(0, Y(top), 0, Y(HOR - 0.35)); g.addColorStop(0, css(P.fogRGB, 0)); g.addColorStop(0.5, css(P.fogRGB, a)); g.addColorStop(1, css(P.fogRGB, a * 0.75));
  ctx.fillStyle = g; ctx.fillRect(0, 0, X(WIDE[1]), Y(WIDE[2]));
} });
const mistBand = (P, rnd, d, y0, y1, n, a, { rise = 0, drift = 0.04, blur = 9 } = {}) => ({ d, ext: WIDE, ppu: 200,     // 흐르는 안개 띠(rise = 피어오름)
  tick: (m, t, i) => { m.position.x = m.userData.x + Math.sin(t * 0.11 + d * 3.1 + i) * drift * m.userData.k; if (rise) m.position.y = m.userData.y + (0.5 + 0.5 * Math.sin(t * 0.17 + d * 2 + i)) * rise * m.userData.k; },
  draw: (ctx, X, Y, S) => {
    ctx.filter = `blur(${blur}px)`; ctx.fillStyle = P.mist;
    for (let k = 0; k < n; k++) { const x = WIDE[0] + rnd() * 3.8, y = y0 + rnd() * (y1 - y0), rx = 0.14 + rnd() * 0.36, ry = 0.01 + rnd() * 0.028; ctx.globalAlpha = a * (0.35 + rnd() * 0.65); ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(rx), S(ry), 0, 0, TAU); ctx.fill(); }
    ctx.filter = 'none'; ctx.globalAlpha = 1;
  } });
function mistSpecs(P, rnd) {
  const id = P.w.id, out = [], V = (...a) => out.push(veil(P, ...a)), M = (...a) => out.push(mistBand(P, rnd, ...a));
  if (id === 'fog') {
    V(2.15, 0.3); V(1.7, 0.26); V(1.3, 0.22); V(0.95, 0.18, HOR + 0.1); V(0.6, 0.12, HOR - 0.05);
    M(2.0, HOR - 0.02, HOR + 0.07, 34, 0.75); M(1.45, HOR - 0.06, HOR + 0.04, 30, 0.7, { rise: 0.012 }); M(1.1, HOR - 0.13, HOR - 0.04, 26, 0.65); M(0.7, HOR - 0.3, HOR - 0.13, 20, 0.5); M(0.42, -0.52, -0.32, 14, 0.35);
  } else if (id === 'drizzle') {                                             // 보슬비: 들에서 물안개가 피어오른다
    V(2.05, 0.22); V(1.45, 0.14);
    M(1.6, HOR - 0.01, HOR + 0.08, 20, 0.55); M(1.25, HOR - 0.07, HOR + 0.02, 26, 0.6, { rise: 0.02 }); M(0.92, HOR - 0.15, HOR - 0.07, 22, 0.55, { rise: 0.025 }); M(0.6, HOR - 0.32, HOR - 0.16, 14, 0.4, { rise: 0.03 });
  } else if (id === 'downpour') { V(2.1, 0.34); V(1.55, 0.26); V(1.05, 0.16, HOR + 0.1); M(1.5, HOR - 0.03, HOR + 0.05, 16, 0.45); }
  else if (id === 'heavysnow') { V(2.1, 0.32); V(1.5, 0.24); V(1.0, 0.14, HOR + 0.1); }
  else if (id === 'thunder') V(2.12, 0.1);
  else if (id === 'snow') V(2.12, 0.14);
  else if (id === 'cloudy') V(2.15, 0.12);
  if (P.s.id === 'dawn' && id !== 'downpour' && id !== 'fog') M(1.95, HOR - 0.015, HOR + 0.035, 18, 0.45);   // 새벽 골짜기 안개
  return out;
}

// ───────────────────────── 비 · 눈 ─────────────────────────
// 빗줄기 판: 무늬가 위아래 · 옆으로 이어지게 그리고(가장자리를 넘으면 반대편에 한 번 더), 무늬를 미끄러뜨려 떨어지게 한다
function rainSpec(P, rnd, d, n, len, wid, alpha, speed, slant) {
  const ext = [-1.3, 1.3, -1.0, 1.0], W = ext[1] - ext[0], H = ext[3] - ext[2];
  return { d, ext, ppu: 340, repeat: true,
    tick: (m, t, i) => { const mp = m.material.map, off = t * speed / H + i * 0.37 + d * 0.61; mp.offset.y = off; mp.offset.x = -off * slant * H / W; },
    draw: (ctx, X, Y, S) => {
      const cw = ctx.canvas.width, chh = ctx.canvas.height; ctx.strokeStyle = P.rain; ctx.lineCap = 'round';
      for (let k = 0; k < n; k++) {
        const x = X(ext[0] + rnd() * W), y = Y(ext[2] + rnd() * H), l = S(len * (0.6 + rnd() * 0.8)), dx = l * slant;
        ctx.globalAlpha = alpha * (0.45 + rnd() * 0.55); ctx.lineWidth = Math.max(1, S(wid));
        for (const ox of [0, -cw, cw]) for (const oy of [0, -chh, chh]) {
          if (x + ox + Math.abs(dx) < -2 || x + ox - Math.abs(dx) > cw + 2 || y + oy + 2 < 0 || y + oy - l > chh + 2) continue;
          ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(x + ox - dx, y + oy - l); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } };
}
const RAIN = {                                                               // [깊이, 줄 수, 길이, 굵기, 진하기, 떨어지는 빠르기]
  drizzle: { slant: 0.03, rows: [[0.3, 70, 0.045, 0.0024, 0.6, 0.55], [0.62, 110, 0.035, 0.0018, 0.48, 0.45], [1.05, 150, 0.026, 0.0014, 0.38, 0.38], [1.6, 190, 0.02, 0.0012, 0.3, 0.32]] },
  heavy: { slant: 0.16, rows: [[0.2, 140, 0.13, 0.0032, 0.55, 2.6], [0.42, 230, 0.1, 0.0026, 0.48, 2.3], [0.75, 340, 0.08, 0.002, 0.4, 2.0], [1.15, 460, 0.065, 0.0016, 0.34, 1.8], [1.65, 580, 0.05, 0.0013, 0.28, 1.6], [2.15, 700, 0.04, 0.0011, 0.22, 1.4]] },
  storm: { slant: 0.1, rows: [[0.3, 70, 0.09, 0.0026, 0.45, 2.0], [0.75, 130, 0.07, 0.002, 0.38, 1.8], [1.3, 200, 0.055, 0.0015, 0.3, 1.6], [1.9, 260, 0.045, 0.0012, 0.24, 1.4]] },
};
function precipSpecs(P, rnd) {
  const w = P.w, out = [], R = RAIN[w.rain];
  if (R) for (const [d, n, len, wid, a, v] of R.rows) out.push(rainSpec(P, rnd, d, n, len, wid, a, v, R.slant));
  if (w.snow) {                                                              // 눈: 깊이 세 무리(가까울수록 크게). 함박눈은 송이가 뭉친 모양
    const heavy = w.snow === 'heavy';
    // 점 크기는 거리로 나뉜다(크게 볼 때 0.06 ≈ 8px). 가까운 무리일수록 크게
    const groups = heavy ? [[1.5, 2.6, 420, 0.07], [0.7, 1.5, 300, 0.11], [0.08, 0.7, 90, 0.19]] : [[1.5, 2.6, 300, 0.04], [0.7, 1.5, 220, 0.055], [0.08, 0.7, 60, 0.085]];
    for (const [d0, d1, n, size] of groups) out.push({ points: true, d: (d0 + d1) / 2, d0, d1, n, size, sprite: d1 <= 0.7 ? 'bokeh' : heavy ? 'clump' : 'soft', v: heavy ? [0.04, 0.065] : [0.05, 0.09], sway: heavy ? 0.03 : 0.018, color: P.snow, opacity: 0.95 });
  }
  if (w.id === 'clear' || w.id === 'fog' || (P.s.id === 'dawn' && !w.rain && !w.snow)) out.push({ points: true, d: 1.4, d0: 0.2, d1: 2.6, n: 140, size: 0.045, sprite: 'soft', v: [0, 0], sway: 0.02, color: P.dust, opacity: 0.7, add: true });
  return out;
}

// ───────────────────────── 차 유리: 빗방울 · 흘러내리는 물방울 · 성에 ─────────────────────────
// 카드 창 = 차 창문. 유리 면 인쇄보다 뒤에 그려서 글자는 또렷하게 남긴다
function drop(ctx, X, Y, S, x, y, r, dim) {
  ctx.fillStyle = `rgba(8,12,30,${0.16 * dim})`; ctx.beginPath(); ctx.ellipse(X(x), Y(y - r * 0.18), S(r * 1.02), S(r * 1.08), 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(X(x), Y(y - r * 0.4), 0, X(x), Y(y), S(r));
  g.addColorStop(0, `rgba(255,255,255,${0.5 * dim})`); g.addColorStop(0.55, `rgba(215,230,255,${0.16 * dim})`); g.addColorStop(1, `rgba(255,255,255,${0.32 * dim})`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(r), S(r * 1.05), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.85 * dim})`; ctx.beginPath(); ctx.ellipse(X(x - r * 0.35), Y(y + r * 0.4), S(r * 0.22), S(r * 0.16), -0.6, 0, TAU); ctx.fill();
}
function frost(ctx, X, Y, S, rnd) {
  const fern = (x, y, a, len, dep, al) => {                                  // 얼음 고사리: 줄기 양옆으로 60° 잔가지
    const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
    ctx.globalAlpha = al; ctx.lineWidth = S(0.0012 + dep * 0.0006); ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x1), Y(y1)); ctx.stroke();
    if (dep <= 0) return;
    const m = 3 + Math.floor(rnd() * 3);
    for (let j = 1; j <= m; j++) { const t = j / (m + 1), px = x + (x1 - x) * t, py = y + (y1 - y) * t, l = len * (0.42 - t * 0.25); fern(px, py, a + 1.05, l, dep - 1, al * 0.85); fern(px, py, a - 1.05, l, dep - 1, al * 0.85); }
  };
  ctx.strokeStyle = 'rgb(240,246,255)'; ctx.lineCap = 'round';
  for (const [cx, cy, sx, sy, amt] of [[-0.47, 0.67, 1, -1, 1], [0.47, 0.67, -1, -1, 1], [-0.47, -0.67, 1, 1, 0.55], [0.47, -0.67, -1, 1, 0.55]]) {
    const g = ctx.createRadialGradient(X(cx), Y(cy), 0, X(cx), Y(cy), S(0.24)); g.addColorStop(0, `rgba(236,243,255,${0.42 * amt})`); g.addColorStop(0.6, `rgba(236,243,255,${0.12 * amt})`); g.addColorStop(1, 'rgba(236,243,255,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(X(cx - 0.25), Y(cy + 0.25), S(0.5), S(0.5));
    const a0 = Math.atan2(sy, sx);
    for (let k = 0; k < 9; k++) fern(cx + sx * rnd() * 0.02, cy + sy * rnd() * 0.02, a0 + (rnd() - 0.5) * 1.4, (0.04 + rnd() * 0.08) * amt, 2, 0.5 * amt);
  }
  for (let k = 0; k < 12; k++) {                                             // 유리에 붙은 눈송이(여섯 갈래)
    const edge = rnd() < 0.5, x = edge ? (rnd() < 0.5 ? -0.43 : 0.43) + (rnd() - 0.5) * 0.06 : -0.42 + rnd() * 0.84, y = edge ? -0.6 + rnd() * 1.2 : (rnd() < 0.5 ? 0.62 : -0.62) + (rnd() - 0.5) * 0.04, s = 0.006 + rnd() * 0.008;
    ctx.globalAlpha = 0.8; ctx.lineWidth = S(0.0012);
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 3 + k, mx = x + Math.cos(a) * s * 0.55, my = y + Math.sin(a) * s * 0.55;
      ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x + Math.cos(a) * s), Y(y + Math.sin(a) * s)); ctx.stroke();
      for (const b of [0.8, -0.8]) { ctx.beginPath(); ctx.moveTo(X(mx), Y(my)); ctx.lineTo(X(mx + Math.cos(a + b) * s * 0.35), Y(my + Math.sin(a + b) * s * 0.35)); ctx.stroke(); }
    }
  }
  ctx.globalAlpha = 1;
}
function glassSpecs(P, rnd) {
  const g = P.w.glass, E = [-0.47, 0.47, -0.67, 0.67];
  if (!g) return [];
  if (g === 'frost') return [{ d: 0.014, ext: E, ppu: 900, draw: (ctx, X, Y, S) => frost(ctx, X, Y, S, rnd) }];
  const dim = P.night ? 0.6 : 1, n = g === 'streams' ? 120 : 60, out = [{ d: 0.014, ext: E, ppu: 1000, draw: (ctx, X, Y, S) => {
    for (let k = 0; k < n; k++) {
      const x = -0.45 + rnd() * 0.9, y = -0.65 + rnd() * 1.3, r = 0.003 + Math.pow(rnd(), 2) * 0.011;
      if (g === 'streams' && rnd() < 0.2) { ctx.strokeStyle = `rgba(230,240,255,${0.18 * dim})`; ctx.lineWidth = S(r * 0.7); ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.quadraticCurveTo(X(x + (rnd() - 0.5) * 0.01), Y(y + 0.05), X(x + (rnd() - 0.5) * 0.008), Y(y + 0.08 + rnd() * 0.1)); ctx.stroke(); }
      drop(ctx, X, Y, S, x, y, r, dim);
    }
  } }];
  for (let k = 0; k < (g === 'streams' ? 4 : 2); k++) {                     // 흘러내리는 물방울
    const x = -0.4 + rnd() * 0.8, v = 0.05 + rnd() * 0.06, ph = rnd(), r = 0.006 + rnd() * 0.004;
    out.push({ d: 0.013, ext: [x - 0.012, x + 0.012, -0.04, 0.04], ppu: 1000,
      tick: (m, t) => { const u = (t * v / 1.3 + ph) % 1; m.position.y = (0.62 - u * 1.3) * m.userData.k; },
      draw: (ctx, X, Y, S) => { ctx.strokeStyle = `rgba(230,240,255,${0.28 * dim})`; ctx.lineWidth = S(r * 0.6); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X(x), Y(-0.02)); ctx.lineTo(X(x), Y(0.04)); ctx.stroke(); drop(ctx, X, Y, S, x, -0.022, r, dim); } });
  }
  return out;
}

// ───────────────────────── 한 장의 판 목록 ─────────────────────────
export function sceneSpecs(P, rnd) {
  const out = [skySpec(P, rnd), orbSpec(P), ...cloudSpecs(P, rnd)];
  if (P.w.bolt) out.push(...boltSpecs(P, rnd));
  RIDGE.forEach((f, i) => out.push(ridgeSpec(P, rnd, f, [2.25, 2.05, 1.85][i])));
  HILL.forEach((f, i) => out.push(hillSpec(P, rnd, f, [1.55, 1.38][i], [0.9, 1.15][i])));
  out.push(farFieldSpec(P, rnd), roadSpec(P, rnd), carSpec(P), midFieldSpec(P, rnd), treeSpec(P, rnd), fgSpec(P, rnd), nearSpec(P));
  out.push(...mistSpecs(P, rnd), ...precipSpecs(P, rnd), ...glassSpecs(P, rnd));
  return out;
}
