// 맛집 카드의 음식 · 식탁(비스듬히 내려다본 3/4 시점). 전부 Canvas 2D, 카드 좌표(가운데 0, 위 +)로 그린다.
// 원리: 그릇 입구 가운데(cx, cy)를 기준으로 바닥 좌표 (u, v) 와 높이 z 를 화면 (cx + u, cy + v·SQ + z) 로 옮긴다(v 가 클수록 먼 쪽 = 화면 위).
// 면 · 나물은 가닥을 하나씩 그 위에 얹어 쌓인 높이가 보이게 하고, 그릇은 몸통 음영 · 입구 테 · 안쪽 벽을 나눠 그린다.
// 그림 규칙: 방사형 빛살 금지 · 밝은 바탕 위 빨간 동그라미 금지(양념은 번진 모양 · 국물은 고명으로 덮는다). 가게 이름 · 상표 없음.
import { foodRng } from '../../src/food.js';

const TAU = Math.PI * 2;
export const SQ = 0.4;                                                      // 내려다보는 각도(세로로 눌린 정도)
export const DISH_AT = { cx: 0.05, cy: -0.155, R: 0.31 };                     // 그릇 입구 가운데 · 반지름(카드 좌표)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mixHex = (a, b, t) => { const A = hexRGB(a), B = hexRGB(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };

// ── 기본 도구
function lin(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
function rad(ctx, x, y, r0, r1, stops) { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
const ell = (o, x, y, rx, ry, a0 = 0, a1 = TAU, ccw = false) => o.ctx.ellipse(o.X(x), o.Y(y), Math.max(0.1, o.S(rx)), Math.max(0.1, o.S(ry)), 0, a0, a1, ccw);
// 바닥 좌표 → 화면
const at = (o, u, v, z = 0) => [o.X(o.cx + u), o.Y(o.cy + v * SQ + z)];
function blurFill(o, px, alpha, path, fill) { const { ctx } = o; ctx.save(); ctx.filter = `blur(${Math.max(1, Math.round(px))}px)`; ctx.globalAlpha = alpha; ctx.fillStyle = fill; path(); ctx.fill(); ctx.restore(); }

// 둥근 그릇: 그림자 → 몸통 → 안쪽 벽 → (음식) → 앞쪽 테. 반환값 = 음식을 그릴 때 쓰는 clip · 마무리 함수
// k = { depth, foot, body: [어두움, 중간, 밝음], inner: [위, 아래], lip, lipHi, pattern(o) }
function bowl(o, k) {
  const { ctx, cx, cy, R } = o, Ri = R * 0.94, foot = R * (k.foot ?? 0.56), dep = k.depth;
  blurFill(o, o.S(0.03), 0.55, () => { ctx.beginPath(); ell(o, cx + 0.02, cy - dep - 0.012, R * 1.05, R * SQ * 0.75); }, '#000');   // 식탁 위 그림자
  // 몸통(앞에서 보이는 겉면)
  ctx.beginPath(); ell(o, cx, cy, R, R * SQ, 0, Math.PI, false);
  ctx.bezierCurveTo(o.X(cx - R), o.Y(cy - dep * 0.7), o.X(cx - foot * 1.05), o.Y(cy - dep), o.X(cx - foot), o.Y(cy - dep));
  ell(o, cx, cy - dep, foot, foot * SQ, Math.PI, 0, true);
  ctx.bezierCurveTo(o.X(cx + foot * 1.05), o.Y(cy - dep), o.X(cx + R), o.Y(cy - dep * 0.7), o.X(cx + R), o.Y(cy));
  ctx.closePath();
  const [d0, m0, h0] = k.body;
  ctx.fillStyle = lin(ctx, o.X(cx - R), 0, o.X(cx + R), 0, [[0, d0], [0.18, m0], [0.34, h0], [0.52, m0], [0.86, d0], [1, d0]]); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = lin(ctx, 0, o.Y(cy), 0, o.Y(cy - dep), [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.35)']]); ctx.fillRect(o.X(cx - R), o.Y(cy), o.S(2 * R), o.S(dep + 0.02));   // 아래로 갈수록 어둡게
  blurFill(o, o.S(0.01), 0.5, () => { ctx.beginPath(); ctx.ellipse(o.X(cx - R * 0.42), o.Y(cy - dep * 0.42), o.S(R * 0.07), o.S(dep * 0.38), 0.12, 0, TAU); }, '#ffffff');   // 세로 반짝임
  k.pattern?.(o, dep);
  ctx.restore();
  // 안쪽 벽(먼 쪽이 보인다)
  ctx.beginPath(); ell(o, cx, cy, Ri, Ri * SQ); ctx.fillStyle = lin(ctx, 0, o.Y(cy + Ri * SQ), 0, o.Y(cy - Ri * SQ), [[0, k.inner[0]], [1, k.inner[1]]]); ctx.fill();
  const clip = () => { ctx.beginPath(); ell(o, cx, cy, Ri, Ri * SQ, 0, Math.PI, false); ctx.lineTo(o.X(cx - Ri), o.Y(cy + 0.6)); ctx.lineTo(o.X(cx + Ri), o.Y(cy + 0.6)); ctx.closePath(); ctx.clip(); };
  const lip = () => {                                                        // 입구 테(두께 · 위쪽 반짝임)
    ctx.lineWidth = o.S(R * 0.055); ctx.strokeStyle = k.lip; ctx.beginPath(); ell(o, cx, cy, R * 0.97, R * 0.97 * SQ); ctx.stroke();
    ctx.lineWidth = o.S(R * 0.012); ctx.strokeStyle = k.lipHi; ctx.globalAlpha = 0.9; ctx.beginPath(); ell(o, cx, cy, R * 0.995, R * 0.995 * SQ, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); ctx.globalAlpha = 1;
  };
  return { clip, lip, Ri };
}

// 쌓인 높이(가운데가 높은 둔덕)
const moundZ = (H, Rm) => (u, v) => H * Math.pow(Math.max(0, 1 - (u * u + v * v) / (Rm * Rm)), 0.65);
// 소용돌이 가닥(면): 둔덕 위에 감긴 곡선을 먼 것부터
// tone = [그늘, 밝음]: 높이 · 앞뒤에 따라 가닥마다 밝기를 달리한다(둔덕이 둥글게 보이게)
function strands(o, { n, Rm, z, cols, w, shade, rnd, lift = 0, tone = null }) {
  const { ctx } = o, list = [];
  for (let i = 0; i < n; i++) {
    const th0 = rnd() * TAU, span = (0.6 + rnd() * 1.6) * (rnd() < 0.5 ? 1 : -1), r0 = Rm * (0.08 + rnd() * 0.9), r1 = clamp(r0 + (rnd() - 0.5) * Rm * 0.7, Rm * 0.05, Rm * 0.98);
    const pts = []; let vs = 0;
    for (let t = 0; t <= 1.0001; t += 1 / 22) { const th = th0 + span * t, r = r0 + (r1 - r0) * t + Math.sin(t * 9 + i) * Rm * 0.025, u = r * Math.cos(th), v = r * Math.sin(th); pts.push([u, v]); vs += v; }
    const mu = pts.reduce((a, [u]) => a + u, 0) / pts.length, mv = vs / pts.length, h = z(mu, mv) / Math.max(1e-6, z(0, 0));
    const lit = clamp(0.25 + 0.75 * h - mu / Rm * 0.25 + (rnd() - 0.5) * 0.2, 0, 1);
    list.push({ pts, v: mv, col: tone ? mixHex(tone[0], tone[1], lit) : cols[i % cols.length] });
  }
  list.sort((a, b) => b.v - a.v);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of list) {
    const path = dz => { ctx.beginPath(); s.pts.forEach(([u, v], j) => { const [x, y] = at(o, u, v, z(u, v) + lift + dz); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); };
    ctx.strokeStyle = shade; ctx.globalAlpha = 0.7; ctx.lineWidth = o.S(w * 1.6); path(-0.0018); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.strokeStyle = s.col; ctx.lineWidth = o.S(w); path(0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = o.S(w * 0.3); path(0.001); ctx.stroke();
  }
}
// 짧은 채(오이 · 무 · 당근 · 김 · 파): 둔덕 위 (u, v) 근처에 흩어 놓는다
function julienne(o, { n, u0, v0, spread, z, len, w, col, edge, rnd, lift = 0.004 }) {
  const { ctx } = o; ctx.lineCap = 'round';
  const items = Array.from({ length: n }, () => { const a = rnd() * TAU, d = Math.sqrt(rnd()) * spread; return { u: u0 + Math.cos(a) * d, v: v0 + Math.sin(a) * d, ang: rnd() * Math.PI, h: rnd() * 0.012 }; }).sort((a, b) => b.v - a.v);
  for (const it of items) {
    const du = Math.cos(it.ang) * len / 2, dv = Math.sin(it.ang) * len / 2, zz = z(it.u, it.v) + lift + it.h;
    const [x0, y0] = at(o, it.u - du, it.v - dv, zz), [x1, y1] = at(o, it.u + du, it.v + dv, zz);
    ctx.strokeStyle = edge; ctx.lineWidth = o.S(w * 1.5); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = o.S(w); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
}
// 둔덕 위에 놓인 납작한 조각(편육 · 햄 · 회 · 표고): 네 모서리를 옮겨 그린다
function slab(o, u, v, zz, w, h, ang, fill, edge, hi) {
  const { ctx } = o, c = Math.cos(ang), s = Math.sin(ang);
  const pts = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => at(o, u + a * c - b * s, v + a * s + b * c, zz));
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = o.S(0.0025); ctx.stroke(); }
  if (hi) { ctx.strokeStyle = hi; ctx.lineWidth = o.S(0.002); ctx.beginPath(); ctx.moveTo(...pts[3]); ctx.lineTo(...pts[2]); ctx.stroke(); }
}
// 둔덕 위 둥근 것(달걀 · 소시지 · 깨 · 얼음): 납작한 타원
function blobAt(o, u, v, zz, r, fill, ry = SQ) { const [x, y] = at(o, u, v, zz); o.ctx.beginPath(); o.ctx.ellipse(x, y, o.S(r), o.S(r * ry), 0, 0, TAU); o.ctx.fillStyle = fill; o.ctx.fill(); return [x, y]; }
function seeds(o, { n, Rm, z, cols, rnd, s = 0.0035 }) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * Rm, u = Math.cos(a) * d, v = Math.sin(a) * d; blobAt(o, u, v, z(u, v) + 0.006, s, cols[i % cols.length], 0.55); } }
// 국물 면: 입구보다 조금 아래 · 먼 쪽에 반사 띠
function broth(o, Ri, drop, cols, glint = 'rgba(255,255,255,0.5)') {
  const { ctx, cx, cy } = o, r = Ri * 0.97;
  ctx.beginPath(); ell(o, cx, cy - drop, r, r * SQ); ctx.fillStyle = lin(ctx, 0, o.Y(cy - drop + r * SQ), 0, o.Y(cy - drop - r * SQ), [[0, cols[0]], [1, cols[1]]]); ctx.fill();
  blurFill(o, o.S(0.008), 0.6, () => { ctx.beginPath(); ell(o, cx - r * 0.15, cy - drop + r * SQ * 0.55, r * 0.55, r * SQ * 0.16); }, glint);
}
// 반찬 작은 접시 · 수저 · 김
function sideDish(o, x, y, r, plate, fillFood) {
  const { ctx } = o;
  blurFill(o, o.S(0.012), 0.45, () => { ctx.beginPath(); ell(o, x + 0.01, y - 0.012, r * 1.05, r * SQ * 0.8); }, '#000');
  ctx.beginPath(); ell(o, x, y - 0.012, r, r * SQ); ctx.fillStyle = plate[1]; ctx.fill();
  ctx.beginPath(); ell(o, x, y, r, r * SQ); ctx.fillStyle = plate[0]; ctx.fill();
  ctx.beginPath(); ell(o, x, y, r * 0.8, r * 0.8 * SQ); ctx.fillStyle = plate[2]; ctx.fill();
  ctx.save(); ctx.beginPath(); ell(o, x, y + 0.004, r * 0.78, r * 0.78 * SQ + 0.02); ctx.clip(); fillFood(x, y); ctx.restore();
}
function cutlery(o, P) {                                                   // 숟가락 · 젓가락(스테인리스, 오른쪽에 비스듬히)
  const { ctx } = o, metal = lin(ctx, o.X(0.33), 0, o.X(0.43), 0, [[0, '#8d929e'], [0.4, '#eef1f6'], [0.6, '#b9bfca'], [1, '#6e7380']]);
  blurFill(o, o.S(0.006), 0.5, () => { ctx.beginPath(); ctx.moveTo(o.X(0.39), o.Y(-0.4)); ctx.lineTo(o.X(0.445), o.Y(-0.12)); ctx.lineTo(o.X(0.46), o.Y(-0.12)); ctx.lineTo(o.X(0.41), o.Y(-0.4)); ctx.closePath(); }, '#000');
  ctx.lineCap = 'round'; ctx.strokeStyle = metal;
  for (const dx of [0, 0.022]) { ctx.lineWidth = o.S(0.009); ctx.beginPath(); ctx.moveTo(o.X(0.4 + dx * 0.7), o.Y(-0.4)); ctx.lineTo(o.X(0.445 + dx * 0.7), o.Y(-0.13)); ctx.stroke(); }
  ctx.lineWidth = o.S(0.011); ctx.beginPath(); ctx.moveTo(o.X(0.375), o.Y(-0.4)); ctx.lineTo(o.X(0.405), o.Y(-0.24)); ctx.stroke();
  ctx.fillStyle = metal; ctx.beginPath(); ctx.ellipse(o.X(0.41), o.Y(-0.205), o.S(0.022), o.S(0.04), -0.18, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(o.X(0.405), o.Y(-0.196), o.S(0.007), o.S(0.02), -0.18, 0, TAU); ctx.fill();
}

// ───────────────────────── 음식 여덟 가지 ─────────────────────────
const D = {
  // 인천 짜장면: 흰 사기그릇(푸른 띠) · 노란 면 위 윤기 나는 검은 소스 · 오이채 / 반찬: 단무지 · 양파 · 춘장
  jjajang(o, rnd) {
    const { ctx } = o;
    sideDish(o, -0.355, -0.115, 0.072, ['#f4f2ec', '#c9c6be', '#fbfaf6'], (x, y) => {
      for (let i = 0; i < 4; i++) { const [px, py] = [o.X(x - 0.04 + i * 0.022), o.Y(y + 0.006 + (i % 2) * 0.008)]; ctx.fillStyle = '#f6d23a'; ctx.beginPath(); ctx.ellipse(px, py, o.S(0.018), o.S(0.008), 0.3, 0, Math.PI); ctx.fill(); ctx.strokeStyle = '#d9a91a'; ctx.lineWidth = o.S(0.002); ctx.stroke(); }
      for (let i = 0; i < 3; i++) { ctx.fillStyle = '#f3efe2'; ctx.beginPath(); ctx.roundRect(o.X(x + 0.02 + i * 0.012), o.Y(y + 0.01 - i * 0.004), o.S(0.016), o.S(0.012), o.S(0.003)); ctx.fill(); }
      ctx.fillStyle = '#20140c'; ctx.beginPath(); ctx.ellipse(o.X(x + 0.045), o.Y(y - 0.004), o.S(0.016), o.S(0.007), 0, 0, TAU); ctx.fill();
    });
    const b = bowl(o, { depth: 0.13, body: ['#a9aab3', '#e9eaee', '#ffffff'], inner: ['#f6f6f8', '#d4d6de'], lip: '#f2f3f6', lipHi: '#ffffff',
      pattern: (o2, dep) => { ctx.strokeStyle = '#2f5fae'; ctx.lineWidth = o2.S(0.005); ctx.beginPath(); ell(o2, o2.cx, o2.cy - dep * 0.18, o2.R * 0.99, o2.R * SQ, 0.05 * Math.PI, 0.95 * Math.PI); ctx.stroke();
        ctx.lineWidth = o2.S(0.0025); for (let i = 0; i < 9; i++) { const a = 0.12 * Math.PI + i * 0.095 * Math.PI, x = o2.cx + Math.cos(a) * o2.R * 0.98, y = o2.cy - dep * 0.18 - Math.sin(a) * o2.R * SQ - 0.012; ctx.beginPath(); ctx.arc(o2.X(x), o2.Y(y), o2.S(0.007), 0, TAU); ctx.stroke(); } } });
    const Rm = b.Ri * 0.92, z = moundZ(0.1, Rm);
    ctx.save(); b.clip();
    strands(o, { n: 260, Rm, z, cols: [], tone: ['#b8862e', '#fbe2a6'], w: 0.0042, shade: '#7a5620', rnd });
    // 소스: 둔덕 위 넓은 덩어리(가장자리가 고르지 않다)
    // 소스: 꼭대기에 국자로 얹은 둥근 덩어리(가장자리는 면 사이로 흘러내린 물결)
    const Rs = Rm * 0.58, sz = (u, v) => z(u, v) + 0.035 * Math.pow(Math.max(0, 1 - (u * u + v * v) / (Rs * Rs)), 0.6) + 0.004;
    const pts = []; for (let i = 0; i < 64; i++) { const a = i / 64 * TAU, r = Rs * (1 + 0.1 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 11 + 2)); pts.push([Math.cos(a) * r, Math.sin(a) * r + 0.01]); }
    ctx.beginPath(); pts.forEach(([u, v], i) => { const [x, y] = at(o, u, v, sz(u * 0.98, v * 0.98)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
    const [sx, sy] = at(o, -0.04, 0.05, sz(0, 0)); ctx.fillStyle = rad(ctx, sx, sy, 0, o.S(Rs * 1.3), [[0, '#6e4626'], [0.35, '#4a2c16'], [0.75, '#2a180a'], [1, '#160c05']]); ctx.fill();
    ctx.save(); ctx.clip();
    for (let i = 0; i < 90; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * Rs * 0.92, u = Math.cos(a) * d, v = Math.sin(a) * d + 0.01, kind = i % 5;   // 깍둑 건더기(양파 · 애호박 · 돼지고기 · 감자) — 윗면이 밝은 작은 육면체
      const [x, y] = at(o, u, v, sz(u, v)), s = o.S(0.006 + rnd() * 0.005), top = ['#e8d0a0', '#a8c068', '#8a5a36', '#f0d8a0', '#d8b880'][kind], side = ['#9a7a4a', '#5a7a2a', '#4a2a16', '#a88a58', '#8a6a40'][kind];
      ctx.globalAlpha = 0.9; ctx.fillStyle = side; ctx.fillRect(x - s, y - s * 0.3, s * 2, s * 1.1); ctx.fillStyle = top; ctx.fillRect(x - s, y - s * 0.75, s * 2, s * 0.6); }
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.lineCap = 'round'; for (let i = 0; i < 16; i++) { const a = 2.2 + rnd() * 1.6, d = Rs * (0.25 + rnd() * 0.6), u = Math.cos(a) * d, v = Math.sin(a) * d * 0.6 + 0.03, [x, y] = at(o, u, v, sz(u, v) + 0.002);   // 윤기(왼쪽 위에서 빛)
      ctx.strokeStyle = `rgba(255,236,206,${0.35 + rnd() * 0.4})`; ctx.lineWidth = o.S(0.0025 + rnd() * 0.002); ctx.beginPath(); ctx.ellipse(x, y, o.S(0.012 + rnd() * 0.016), o.S(0.004 + rnd() * 0.004), -0.2, 3.5, 5.6); ctx.stroke(); }
    julienne(o, { n: 46, u0: 0.02, v0: 0.03, spread: Rs * 0.32, z: sz, len: 0.075, w: 0.0055, col: '#a8ea74', edge: '#2a7426', rnd, lift: 0.006 });
    ctx.restore(); b.lip();
  },
  // 강릉 막국수: 넓은 백자 그릇 · 메밀면 둔덕 · 번진 양념 · 오이 · 삶은 달걀 · 김 · 깨 · 동치미 국물 조금
  makguksu(o, rnd) {
    const { ctx } = o;
    sideDish(o, -0.355, -0.115, 0.072, ['#eef0ea', '#b9bdb4', '#f8f9f4'], (x, y) => {   // 동치미(무 · 배 · 국물)
      ctx.fillStyle = 'rgba(240,230,200,0.9)'; ctx.beginPath(); ctx.ellipse(o.X(x), o.Y(y), o.S(0.062), o.S(0.022), 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#fbf7ea' : '#f2e9cc'; ctx.beginPath(); ctx.roundRect(o.X(x - 0.045 + i * 0.019), o.Y(y + 0.006 - (i % 2) * 0.008), o.S(0.016), o.S(0.012), o.S(0.003)); ctx.fill(); }
    });
    const b = bowl(o, { depth: 0.12, foot: 0.5, body: ['#9fa7a6', '#dfe6e3', '#f7fbf8'], inner: ['#eef3f0', '#cfd8d4'], lip: '#e9efec', lipHi: '#ffffff' });
    const Rm = b.Ri * 0.88, z = moundZ(0.12, Rm);
    ctx.save(); b.clip();
    broth(o, b.Ri, 0.035, ['#ece2c8', '#cdbf9c']);
    strands(o, { n: 300, Rm, z, cols: [], tone: ['#5e5044', '#c4b4a0'], w: 0.0038, shade: '#3a3028', rnd });
    // 양념: 꼭대기에 번진 모양(동그라미 X) + 고춧가루 알
    const sp = []; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, r = Rm * (0.26 + 0.08 * Math.sin(a * 4 + 2) + 0.05 * Math.sin(a * 9)); sp.push([Math.cos(a) * r * 1.3 - 0.01, Math.sin(a) * r + 0.02]); }
    ctx.beginPath(); sp.forEach(([u, v], i) => { const [x, y] = at(o, u, v, z(u, v) + 0.012); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
    ctx.fillStyle = '#a8321e'; ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
    for (let i = 0; i < 40; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * Rm * 0.3, u = Math.cos(a) * d * 1.3, v = Math.sin(a) * d + 0.02; blobAt(o, u, v, z(u, v) + 0.014, 0.0035, i % 3 ? '#7a1a0e' : '#e0553a', 0.6); }
    julienne(o, { n: 26, u0: -0.07, v0: -0.03, spread: Rm * 0.2, z, len: 0.065, w: 0.0055, col: '#a8e07a', edge: '#3c7a32', rnd, lift: 0.016 });
    julienne(o, { n: 18, u0: 0.08, v0: 0.06, spread: Rm * 0.2, z, len: 0.06, w: 0.004, col: '#2a3326', edge: '#0e140c', rnd, lift: 0.016 });   // 김
    { const u = 0.06, v = -0.05, zz = z(u, v) + 0.02, [x, y] = at(o, u, v, zz);                                       // 삶은 달걀 반쪽
      ctx.fillStyle = '#fbfaf3'; ctx.beginPath(); ctx.ellipse(x, y, o.S(0.04), o.S(0.028), -0.3, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d8d4c4'; ctx.lineWidth = o.S(0.002); ctx.stroke();
      ctx.fillStyle = rad(ctx, x - o.S(0.004), y - o.S(0.003), 0, o.S(0.02), [[0, '#ffd75a'], [1, '#f0b22a']]); ctx.beginPath(); ctx.ellipse(x, y, o.S(0.02), o.S(0.015), -0.3, 0, TAU); ctx.fill(); }
    seeds(o, { n: 60, Rm: Rm * 0.6, z, cols: ['#f2e2b8', '#d8c08a'], rnd });
    ctx.restore(); b.lip();
  },
  // 대전 빵집: 나무 쟁반 위 종이 · 소보로빵 셋(울퉁불퉁 껍질) · 단팥빵 하나
  bread(o, rnd) {
    const { ctx, cx, cy } = o;
    const tray = [[-0.27, -0.18], [0.29, -0.18], [0.36, 0.06], [-0.2, 0.06]].map(([u, v]) => at(o, u, v / SQ * 1, 0));
    blurFill(o, o.S(0.02), 0.5, () => { ctx.beginPath(); tray.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + o.S(0.02)) : ctx.moveTo(x, y + o.S(0.02)))); ctx.closePath(); }, '#000');
    ctx.beginPath(); tray.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, tray[2][1], 0, tray[0][1], [[0, '#a8743e'], [1, '#7a4e26']]); ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(60,30,10,0.25)'; ctx.lineWidth = o.S(0.002); for (let i = 0; i < 16; i++) { const y = tray[2][1] + (tray[0][1] - tray[2][1]) * i / 16; ctx.beginPath(); ctx.moveTo(o.X(-0.4), y); ctx.bezierCurveTo(o.X(-0.1), y + o.S(0.004), o.X(0.1), y - o.S(0.004), o.X(0.5), y); ctx.stroke(); } ctx.restore();
    const paper = [[-0.22, -0.16], [0.25, -0.16], [0.31, 0.045], [-0.16, 0.045]].map(([u, v]) => at(o, u, v / SQ, 0.004));
    ctx.beginPath(); paper.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = '#f4ead6'; ctx.fill();
    ctx.strokeStyle = 'rgba(160,120,70,0.35)'; ctx.lineWidth = o.S(0.0025); ctx.stroke();
    const bun = (u, v, r, top, crumb) => {
      const [x, y] = at(o, u, v / SQ, 0.006), h = r * 0.55;
      blurFill(o, o.S(0.01), 0.45, () => { ctx.beginPath(); ctx.ellipse(x + o.S(0.01), y + o.S(0.004), o.S(r * 1.02), o.S(r * SQ * 0.9), 0, 0, TAU); }, '#3a2410');
      ctx.beginPath(); ctx.ellipse(x, y, o.S(r), o.S(r * SQ), 0, 0, Math.PI); ctx.bezierCurveTo(x - o.S(r), y - o.S(h * 1.2), x + o.S(r), y - o.S(h * 1.2), x + o.S(r), y);
      ctx.fillStyle = rad(ctx, x - o.S(r * 0.3), y - o.S(h * 0.8), 0, o.S(r * 1.3), [[0, top[0]], [0.6, top[1]], [1, top[2]]]); ctx.fill();
      if (crumb) for (let i = 0; i < 90; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.92, px = x + Math.cos(a) * o.S(r) * d, py = y - o.S(h * 0.55) + Math.sin(a) * o.S(r * 0.62) * d; const s = o.S(0.004 + rnd() * 0.006);
        ctx.fillStyle = rnd() < 0.5 ? '#f2c878' : '#c88a3e'; ctx.beginPath(); ctx.ellipse(px, py, s, s * 0.75, rnd() * 3, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,245,220,0.6)'; ctx.beginPath(); ctx.arc(px - s * 0.3, py - s * 0.3, s * 0.3, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(255,240,210,0.55)'; ctx.beginPath(); ctx.ellipse(x - o.S(r * 0.3), y - o.S(h * 0.85), o.S(r * 0.35), o.S(h * 0.18), -0.2, 0, TAU); ctx.fill();
        for (let i = 0; i < 9; i++) { ctx.fillStyle = '#1e140c'; ctx.beginPath(); ctx.arc(x + o.S((rnd() - 0.5) * r * 0.25), y - o.S(h * 0.95) + o.S((rnd() - 0.5) * 0.008), o.S(0.003), 0, TAU); ctx.fill(); } }   // 단팥빵: 반질한 껍질 · 깨
    };
    bun(-0.09, 0.025, 0.105, ['#e8b462', '#c07a30', '#7a4618'], true);
    bun(0.15, 0.03, 0.1, ['#e8b462', '#c07a30', '#7a4618'], true);
    bun(0.27, -0.06, 0.085, ['#c88446', '#8e4e1e', '#4e2a10'], false);
    bun(0.02, -0.07, 0.11, ['#f0bf6a', '#c8823a', '#7e4a1c'], true);
  },
  // 전주 비빔밥: 놋그릇(금빛) · 밥 위 나물 일곱 가지를 둘러 담고 가운데 노른자 · 잣
  bibimbap(o, rnd) {
    const { ctx } = o;
    sideDish(o, -0.355, -0.115, 0.072, ['#d9b25a', '#8a6a24', '#f0d48a'], (x, y) => {   // 콩나물국(놋그릇)
      ctx.fillStyle = 'rgba(236,226,190,0.95)'; ctx.beginPath(); ctx.ellipse(o.X(x), o.Y(y), o.S(0.064), o.S(0.023), 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#f6efc8'; ctx.lineWidth = o.S(0.003); for (let i = 0; i < 10; i++) { const px = o.X(x - 0.045 + rnd() * 0.09), py = o.Y(y - 0.01 + rnd() * 0.02); ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + o.S(0.01), py - o.S(0.006), px + o.S(0.02), py); ctx.stroke(); ctx.fillStyle = '#f2d65a'; ctx.beginPath(); ctx.arc(px, py, o.S(0.003), 0, TAU); ctx.fill(); }
    });
    const b = bowl(o, { depth: 0.12, foot: 0.52, body: ['#7a5418', '#d6a744', '#fff0a8'], inner: ['#f6dc8a', '#b98a30'], lip: '#e8c262', lipHi: '#fff6c8' });
    const Rm = b.Ri * 0.94, z = moundZ(0.075, Rm);
    ctx.save(); b.clip();
    // 밥 바닥
    ctx.beginPath(); ell(o, o.cx, o.cy - 0.012, b.Ri * 0.97, b.Ri * 0.97 * SQ); ctx.fillStyle = '#f4efe2'; ctx.fill();
    const SEG = [['#f3e6a0', '#c8b060', 'sprout'], ['#5a7a2a', '#2e4a14', 'leaf'], ['#e86a2a', '#a8401a', 'julienne'], ['#6a4a2e', '#3a2614', 'fern'], ['#f4f0e6', '#d0b8a0', 'radish'], ['#7a5a3e', '#3e2a1a', 'mushroom'], ['#8fb84a', '#4e7a22', 'zucchini']];
    SEG.forEach(([col, edge, kind], i) => {                                  // 부채꼴 칸(둘레 → 가운데)
      const a0 = i / SEG.length * TAU + 0.2, a1 = (i + 1) / SEG.length * TAU + 0.2, items = [];
      for (let k = 0; k < 150; k++) { const a = a0 + (a1 - a0) * (0.06 + rnd() * 0.88), d = Rm * (0.22 + rnd() * 0.76), u = Math.cos(a) * d, v = Math.sin(a) * d; items.push({ u, v, a, d }); }
      items.sort((p, q) => q.v - p.v);
      for (const it of items) { const zz = z(it.u, it.v) + 0.006 + rnd() * 0.006, [x, y] = at(o, it.u, it.v, zz); ctx.lineCap = 'round';
        if (kind === 'sprout') { ctx.strokeStyle = edge; ctx.lineWidth = o.S(0.005); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + o.S(0.016), y - o.S(0.013), x + o.S(0.032), y); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = o.S(0.0035); ctx.stroke(); ctx.fillStyle = '#f6d23a'; ctx.beginPath(); ctx.ellipse(x, y, o.S(0.007), o.S(0.005), 0, 0, TAU); ctx.fill(); }
        else if (kind === 'leaf') { ctx.fillStyle = rnd() < 0.5 ? col : edge; ctx.beginPath(); ctx.ellipse(x, y, o.S(0.018), o.S(0.009), it.a, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = o.S(0.0015); ctx.beginPath(); ctx.moveTo(x - o.S(0.012), y); ctx.lineTo(x + o.S(0.012), y); ctx.stroke(); }
        else if (kind === 'mushroom') { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, o.S(0.018), o.S(0.008), it.a, 0, TAU); ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = o.S(0.002); ctx.stroke(); }
        else if (kind === 'zucchini') { ctx.fillStyle = '#eef5c8'; ctx.beginPath(); ctx.ellipse(x, y, o.S(0.016), o.S(0.009), it.a, 0, Math.PI); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = o.S(0.004); ctx.stroke(); }
        else { const L = kind === 'fern' ? 0.042 : 0.034; ctx.strokeStyle = edge; ctx.lineWidth = o.S(0.0065); ctx.beginPath(); ctx.moveTo(x - o.S(L / 2) * Math.cos(it.a + 1.4), y - o.S(L / 2) * Math.sin(it.a + 1.4) * SQ); ctx.lineTo(x + o.S(L / 2) * Math.cos(it.a + 1.4), y + o.S(L / 2) * Math.sin(it.a + 1.4) * SQ); ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = o.S(0.0042); ctx.stroke(); } }
    });
    { const [x, y] = at(o, 0, 0.01, z(0, 0) + 0.018);                         // 가운데: 육회 위 노른자 · 잣
      ctx.fillStyle = '#7a2a1e'; ctx.beginPath(); ctx.ellipse(x, y + o.S(0.004), o.S(0.06), o.S(0.026), 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 20; i++) { ctx.strokeStyle = i % 2 ? '#9a3a2a' : '#5e1e14'; ctx.lineWidth = o.S(0.004); const a = rnd() * TAU, d = rnd() * 0.05; ctx.beginPath(); ctx.moveTo(x + o.S(Math.cos(a) * d), y + o.S(Math.sin(a) * d * SQ)); ctx.lineTo(x + o.S(Math.cos(a) * d + 0.015), y + o.S(Math.sin(a) * d * SQ + 0.004)); ctx.stroke(); }
      ctx.fillStyle = rad(ctx, x - o.S(0.008), y - o.S(0.012), 0, o.S(0.032), [[0, '#ffe07a'], [0.55, '#ffb21e'], [1, '#e0860a']]); ctx.beginPath(); ctx.ellipse(x, y - o.S(0.008), o.S(0.03), o.S(0.02), 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(x - o.S(0.01), y - o.S(0.016), o.S(0.008), o.S(0.004), -0.3, 0, TAU); ctx.fill();
      for (const [dx, dy] of [[0.04, 0.01], [0.045, -0.006], [-0.042, 0.004]]) { ctx.fillStyle = '#f6ecd0'; ctx.beginPath(); ctx.ellipse(x + o.S(dx), y + o.S(dy), o.S(0.006), o.S(0.0045), 0.4, 0, TAU); ctx.fill(); } }
    ctx.restore(); b.lip();
  },
  // 부산 돼지국밥: 검은 뚝배기(받침 위) · 뽀얀 국물 · 수육 · 송송 파 · 들깨 / 반찬: 부추 무침 · 깍두기
  gukbap(o, rnd) {
    const { ctx, cx, cy, R } = o;
    sideDish(o, -0.355, -0.115, 0.072, ['#f0eee8', '#bdb9b0', '#f9f8f4'], (x, y) => {
      for (let i = 0; i < 7; i++) { const px = o.X(x - 0.045 + (i % 4) * 0.026), py = o.Y(y + (i < 4 ? 0.006 : -0.008)); ctx.fillStyle = i % 2 ? '#d8603a' : '#c8482a'; ctx.beginPath(); ctx.roundRect(px, py - o.S(0.008), o.S(0.018), o.S(0.014), o.S(0.003)); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(px + o.S(0.003), py - o.S(0.007), o.S(0.006), o.S(0.003)); }   // 깍두기(네모)
    });
    blurFill(o, o.S(0.02), 0.5, () => { ctx.beginPath(); ell(o, cx + 0.02, cy - 0.15, R * 1.3, R * 1.3 * SQ * 0.8); }, '#000');
    ctx.beginPath(); ell(o, cx, cy - 0.14, R * 1.26, R * 1.26 * SQ); ctx.fillStyle = '#3a2a22'; ctx.fill();                // 나무 받침
    ctx.beginPath(); ell(o, cx, cy - 0.13, R * 1.24, R * 1.24 * SQ); ctx.fillStyle = lin(ctx, o.X(cx - R), 0, o.X(cx + R), 0, [[0, '#6a4630'], [0.5, '#8a5e3e'], [1, '#5a3a26']]); ctx.fill();
    const b = bowl(o, { depth: 0.13, foot: 0.7, body: ['#120e0c', '#2c2420', '#57483e'], inner: ['#2a221e', '#140f0c'], lip: '#2e2622', lipHi: '#8a7a6e',
      pattern: (o2, dep) => { for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(200,180,160,${0.08 + rnd() * 0.12})`; ctx.beginPath(); ctx.arc(o2.X(o2.cx + (rnd() - 0.5) * 2 * o2.R), o2.Y(o2.cy - rnd() * dep), o2.S(0.0015 + rnd() * 0.002), 0, TAU); ctx.fill(); } } });   // 뚝배기 결
    ctx.save(); b.clip();
    broth(o, b.Ri, 0.018, ['#f2ebdc', '#d6c8ae'], 'rgba(255,255,250,0.7)');
    const z = () => 0;
    for (const [u, v, a] of [[-0.07, 0.04, 0.4], [0.03, 0.07, -0.3], [0.1, 0.0, 0.8], [-0.02, -0.04, -0.6], [-0.12, -0.02, 1.2]]) {   // 수육(살 + 비계)
      slab(o, u, v, -0.012, 0.055, 0.024, a, lin(ctx, 0, 0, 0, o.S(0.03), [[0, '#e9d6cc'], [1, '#c9aea0']]), '#a8887a', '#fffaf4');
      const c = Math.cos(a), s = Math.sin(a), p0 = at(o, u - 0.05 * c + 0.016 * s, v - 0.05 * s - 0.016 * c, -0.01), p1 = at(o, u + 0.05 * c + 0.016 * s, v + 0.05 * s - 0.016 * c, -0.01);
      ctx.strokeStyle = '#fbf6ee'; ctx.lineWidth = o.S(0.006); ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...p1); ctx.stroke();
    }
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * b.Ri * 0.8, u = Math.cos(a) * d, v = Math.sin(a) * d, [x, y] = at(o, u, v, -0.006);   // 송송 파
      ctx.strokeStyle = i % 3 ? '#5ab040' : '#c6e88a'; ctx.lineWidth = o.S(0.0028); ctx.beginPath(); ctx.ellipse(x, y, o.S(0.007), o.S(0.004), rnd() * 3, 0, TAU); ctx.stroke(); }
    seeds(o, { n: 70, Rm: b.Ri * 0.75, z: () => -0.012, cols: ['#a88a5a', '#6e5638'], rnd, s: 0.0028 });
    ctx.restore(); b.lip();
  },
  // 의정부 부대찌개: 넓은 양은 냄비(손잡이) · 라면 사리 · 소시지 · 햄 · 치즈 · 김치 · 떡 · 파
  budae(o, rnd) {
    const { ctx, cx, cy, R } = o;
    for (const s of [-1, 1]) { ctx.fillStyle = '#b08a3a'; ctx.beginPath(); ctx.roundRect(o.X(cx + s * R * 1.08 - 0.03), o.Y(cy - 0.012), o.S(0.06), o.S(0.022), o.S(0.008)); ctx.fill(); ctx.fillStyle = '#e8c870'; ctx.fillRect(o.X(cx + s * R * 1.08 - 0.025), o.Y(cy - 0.01), o.S(0.05), o.S(0.004)); }
    const b = bowl(o, { depth: 0.08, foot: 0.86, body: ['#8a6a2a', '#e0c070', '#fff0b0'], inner: ['#f0d488', '#a8843a'], lip: '#e8c870', lipHi: '#fff8d8' });
    ctx.save(); b.clip();
    broth(o, b.Ri, 0.022, ['#9a3e1a', '#6a240e'], 'rgba(255,220,180,0.4)');
    const Z = -0.02;
    // 라면 사리(꼬불꼬불 네모 덩어리)
    ctx.save(); const [rx, ry] = at(o, 0.02, 0.07, Z + 0.014); ctx.beginPath(); ctx.ellipse(rx, ry, o.S(0.15), o.S(0.075), -0.1, 0, TAU); ctx.clip();
    ctx.fillStyle = '#c89a3a'; ctx.fillRect(rx - o.S(0.15), ry - o.S(0.075), o.S(0.3), o.S(0.15)); ctx.strokeStyle = '#f6d880'; ctx.lineWidth = o.S(0.0035); for (let k = 0; k < 28; k++) { ctx.beginPath(); for (let t = 0; t <= 60; t++) { const x = rx - o.S(0.15) + o.S(0.3) * t / 60, y = ry - o.S(0.075) + o.S(0.15) * k / 28 + Math.sin(t * 1.3 + k) * o.S(0.004); t ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    ctx.restore();
    for (const [u, v, a] of [[0.1, 0.06, 0.3], [0.13, -0.02, -0.4]]) slab(o, u, v, Z + 0.004, 0.05, 0.03, a, '#e89a9a', '#b86a6a', '#ffd8d8');              // 햄
    slab(o, -0.03, 0.0, Z + 0.026, 0.055, 0.055, 0.5, 'rgba(255,212,84,0.97)', '#e0a830', '#fff2b8');                                                      // 치즈
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + 0.3, d = b.Ri * (0.62 + (i % 2) * 0.16), u = Math.cos(a) * d, v = Math.sin(a) * d * 0.9, [x, y] = at(o, u, v, Z + 0.006);   // 소시지 동그란 단면
      ctx.fillStyle = '#c86a4a'; ctx.beginPath(); ctx.ellipse(x, y, o.S(0.022), o.S(0.014), 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#f0b294'; ctx.beginPath(); ctx.ellipse(x, y - o.S(0.002), o.S(0.016), o.S(0.009), 0, 0, TAU); ctx.fill(); }
    for (let i = 0; i < 22; i++) { const u = -0.24 + rnd() * 0.2, v = -0.14 + rnd() * 0.18; slab(o, u, v, Z + 0.004, 0.034, 0.022, rnd() * 3, i % 2 ? '#e0603a' : '#c8401e', '#7a1c0c', '#ffb08a'); }   // 김치
    for (let i = 0; i < 16; i++) { const a = rnd() * TAU, d = b.Ri * (0.2 + rnd() * 0.66), u = Math.cos(a) * d, v = Math.sin(a) * d; slab(o, u, v, Z + 0.008, 0.03, 0.02, rnd() * 3, '#d88a8a', '#a85a5a', '#ffd0d0'); }   // 햄 조각
    for (let i = 0; i < 26; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * b.Ri * 0.85, [x, y] = at(o, Math.cos(a) * d, Math.sin(a) * d, Z + 0.004); ctx.fillStyle = '#a8603a'; ctx.beginPath(); ctx.ellipse(x, y, o.S(0.006), o.S(0.004), 0, 0, TAU); ctx.fill(); }   // 콩
    for (let i = 0; i < 5; i++) { const u = 0.02 + rnd() * 0.12, v = -0.08 + rnd() * 0.04; slab(o, u, v, Z + 0.006, 0.022, 0.008, rnd() * 3, '#f6f2ea', '#c8c2b4', '#ffffff'); }   // 떡
    julienne(o, { n: 60, u0: 0, v0: 0.0, spread: b.Ri * 0.8, z: () => Z, len: 0.055, w: 0.0055, col: '#7ccc4a', edge: '#2e6a1e', rnd, lift: 0.024 });
    for (let i = 0; i < 18; i++) { const a = rnd() * TAU, d = b.Ri * (0.55 + rnd() * 0.35), [x, y] = at(o, Math.cos(a) * d, Math.sin(a) * d, Z + 0.006); ctx.strokeStyle = '#f4f0e0'; ctx.lineWidth = o.S(0.004); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + o.S(0.03), y - o.S(0.004)); ctx.stroke(); }   // 팽이버섯
    ctx.restore(); b.lip();
  },
  // 속초 물회: 큰 스테인리스 대접 · 살얼음 육수 · 흰살 회 · 오이 · 배 · 상추 · 얼음 조각 · 깨
  mulhoe(o, rnd) {
    const { ctx } = o;
    const b = bowl(o, { depth: 0.13, foot: 0.5, body: ['#6e7480', '#d8dde6', '#ffffff'], inner: ['#e6eaf0', '#9aa2ae'], lip: '#dfe4ec', lipHi: '#ffffff' });
    const Rm = b.Ri * 0.88, z = moundZ(0.06, Rm);
    ctx.save(); b.clip();
    broth(o, b.Ri, 0.03, ['#f6c6a6', '#e89a78'], 'rgba(255,250,240,0.75)');
    julienne(o, { n: 120, u0: 0, v0: 0.03, spread: Rm * 0.75, z, len: 0.065, w: 0.006, col: '#bfe88a', edge: '#4e8a2e', rnd, lift: -0.01 });   // 상추 · 오이
    for (let i = 0; i < 26; i++) { const a = rnd() * TAU, d = Rm * (0.1 + rnd() * 0.72), u = Math.cos(a) * d, v = Math.sin(a) * d; slab(o, u, v, z(u, v) + 0.01, 0.036, 0.017, rnd() * 3, lin(ctx, 0, 0, o.S(0.04), 0, [[0, '#fff6f2'], [1, '#f2c8c0']]), '#d8a8a0', '#ffffff'); }   // 회
    julienne(o, { n: 24, u0: 0.05, v0: 0.06, spread: Rm * 0.3, z, len: 0.06, w: 0.0055, col: '#fbf6e2', edge: '#cfc6a0', rnd, lift: 0.02 });   // 배
    for (let i = 0; i < 9; i++) { const a = rnd() * TAU, d = Rm * (0.5 + rnd() * 0.45), u = Math.cos(a) * d, v = Math.sin(a) * d, [x, y] = at(o, u, v, -0.022);   // 얼음 조각
      ctx.fillStyle = 'rgba(235,248,255,0.75)'; ctx.beginPath(); ctx.moveTo(x - o.S(0.02), y); ctx.lineTo(x - o.S(0.006), y - o.S(0.012)); ctx.lineTo(x + o.S(0.018), y - o.S(0.006)); ctx.lineTo(x + o.S(0.012), y + o.S(0.008)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = o.S(0.002); ctx.stroke(); }
    seeds(o, { n: 70, Rm: Rm * 0.7, z, cols: ['#f2e2b8', '#d8c08a'], rnd });
    ctx.restore(); b.lip();
  },
  // 수원 갈비: 숯불 화로 위 석쇠 · 칼집 낸 갈비 두 대 · 상추 · 마늘 · 쌈장
  galbi(o, rnd) {
    const { ctx, cx, cy, R } = o;
    sideDish(o, -0.355, -0.115, 0.072, ['#efede6', '#b8b4aa', '#f8f7f2'], (x, y) => {   // 상추 · 마늘
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#6ab84a' : '#4e9a34'; ctx.beginPath(); ctx.ellipse(o.X(x - 0.03 + i * 0.02), o.Y(y + 0.006), o.S(0.03), o.S(0.016), 0.4 * i, 0, TAU); ctx.fill(); }
      for (const dx of [0.03, 0.045]) { ctx.fillStyle = '#f8f2e2'; ctx.beginPath(); ctx.ellipse(o.X(x + dx), o.Y(y - 0.006), o.S(0.008), o.S(0.006), 0, 0, TAU); ctx.fill(); }
    });
    const b = bowl(o, { depth: 0.12, foot: 0.86, body: ['#141416', '#3a3a40', '#6a6a72'], inner: ['#2a1a14', '#120a08'], lip: '#4a4a52', lipHi: '#9a9aa6' });
    ctx.save(); b.clip();
    ctx.beginPath(); ell(o, o.cx, o.cy - 0.03, b.Ri, b.Ri * SQ); ctx.fillStyle = '#1a0c06'; ctx.fill();
    for (let i = 0; i < 40; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * b.Ri * 0.9, [x, y] = at(o, Math.cos(a) * d, Math.sin(a) * d, -0.03);   // 숯불(점점이 빛)
      ctx.fillStyle = rad(ctx, x, y, 0, o.S(0.03), [[0, 'rgba(255,170,60,0.9)'], [1, 'rgba(255,80,20,0)']]); ctx.beginPath(); ctx.arc(x, y, o.S(0.03), 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = o.S(0.004);                     // 석쇠
    for (let k = -8; k <= 8; k++) { const u = k * 0.026; ctx.beginPath(); ctx.moveTo(...at(o, u, -0.24, 0)); ctx.lineTo(...at(o, u, 0.24, 0)); ctx.stroke(); }
    for (const [u, v, a] of [[-0.02, 0.06, 0.12], [0.03, -0.05, -0.08]]) {   // 갈비(뼈 + 펼친 고기)
      const c = Math.cos(a), s = Math.sin(a), Lh = 0.17, Wh = 0.05;
      const corner = (p, q) => at(o, u + p * c - q * s, v + p * s + q * c, 0.012);
      ctx.beginPath(); const steps = 20; for (let i = 0; i <= steps; i++) { const p = -Lh + 2 * Lh * i / steps; const [x, y] = corner(p, Wh + Math.sin(i * 1.7) * 0.004); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      for (let i = steps; i >= 0; i--) { const p = -Lh + 2 * Lh * i / steps; const [x, y] = corner(p, -Wh + Math.sin(i * 2.1) * 0.004); ctx.lineTo(x, y); } ctx.closePath();
      const [gx, gy] = corner(0, 0); ctx.fillStyle = rad(ctx, gx, gy - o.S(0.01), 0, o.S(0.18), [[0, '#9a4a22'], [0.6, '#6e2e12'], [1, '#3e1606']]); ctx.fill();
      ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(20,6,2,0.85)'; ctx.lineWidth = o.S(0.006); for (let k = -6; k <= 6; k++) { ctx.beginPath(); ctx.moveTo(...corner(k * 0.026 - 0.012, -Wh)); ctx.lineTo(...corner(k * 0.026 + 0.012, Wh)); ctx.stroke(); }   // 석쇠 자국
      ctx.strokeStyle = 'rgba(255,200,140,0.45)'; ctx.lineWidth = o.S(0.003); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(...corner(-Lh * 0.9, -0.02 + k * 0.013)); ctx.quadraticCurveTo(...corner(0, -0.01 + k * 0.014), ...corner(Lh * 0.9, -0.02 + k * 0.013)); ctx.stroke(); }   // 기름 윤기
      ctx.restore();
      const [bx, by] = corner(Lh + 0.02, 0); ctx.fillStyle = lin(ctx, bx, by - o.S(0.01), bx, by + o.S(0.01), [[0, '#fbf3e0'], [1, '#d8c8a8']]); ctx.beginPath(); ctx.ellipse(bx, by, o.S(0.03), o.S(0.012), -a, 0, TAU); ctx.fill();   // 뼈
    }
    ctx.restore(); b.lip();
  },
};

// 식탁(검은 호두나무 결) — 그릇 뒤 먼 가장자리가 수평선 조금 아래
export function tableLayer(P) {
  const night = !!P.night, top = -0.15;
  return { d: 0.3, ext: [-0.85, 0.85, -1.05, top + 0.01], ppu: 640, draw: (ctx, X, Y, S) => {
    ctx.fillStyle = lin(ctx, 0, Y(top), 0, Y(-1.05), night ? [[0, '#3a2a24'], [0.25, '#24180f'], [1, '#0c0705']] : [[0, '#8a5e3c'], [0.3, '#5e3c22'], [1, '#26160a']]);
    ctx.fillRect(0, Y(top), X(0.85), Y(-1.05) - Y(top));
    ctx.fillStyle = night ? 'rgba(255,214,160,0.25)' : 'rgba(255,236,206,0.55)'; ctx.fillRect(0, Y(top) - 1, X(0.85), S(0.004));   // 앞쪽 모서리 빛
    const rnd = foodRng(321);
    for (let k = 1; k < 40; k++) { const y = top - 0.004 - 0.0035 * Math.pow(k, 1.45); if (y < -1.05) break; ctx.strokeStyle = night ? `rgba(0,0,0,${0.18 + rnd() * 0.2})` : `rgba(40,20,8,${0.12 + rnd() * 0.18})`; ctx.lineWidth = S(0.0012 + k * 0.00012);
      ctx.beginPath(); const ph = rnd() * 6, amp = 0.002 + k * 0.0002; for (let x = -0.85; x <= 0.85; x += 0.02) { const yy = y + Math.sin(x * 7 + ph) * amp; x === -0.85 ? ctx.moveTo(X(x), Y(yy)) : ctx.lineTo(X(x), Y(yy)); } ctx.stroke(); }
    const sh = ctx.createRadialGradient(X(0.06), Y(-0.25), S(0.05), X(0.06), Y(-0.25), S(0.7)); sh.addColorStop(0, night ? 'rgba(255,190,120,0.18)' : 'rgba(255,240,215,0.22)'); sh.addColorStop(1, 'rgba(0,0,0,0)');   // 그릇 둘레 빛 웅덩이
    ctx.fillStyle = sh; ctx.fillRect(0, Y(top), X(0.85), Y(-1.05) - Y(top));
  } };
}
// 음식 판(식탁 위). 숟가락 · 젓가락까지
export function dishLayer(P) {
  const id = P.f.id, { cx, cy, R } = DISH_AT;
  return { d: 0.27, ext: [-0.55, 0.55, -0.6, 0.12], ppu: 1100, draw: (ctx, X, Y, S) => {
    const o = { ctx, X, Y, S, cx, cy, R };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (id !== 'bread' && id !== 'galbi') cutlery(o, P);
    D[id]?.(o, foodRng(4100 + Number(P.f.no) * 97));
    if (id === 'bread' || id === 'galbi') cutlery(o, P);
  } };
}
// 김(뜨거운 음식) · 차가운 물회는 서린 김 없이
const HOT = { jjajang: 0.6, gukbap: 1, budae: 1, galbi: 0.8, bibimbap: 0.35, makguksu: 0, mulhoe: 0, bread: 0.25 };
export function steamLayer(P) {
  const k = HOT[P.f.id] ?? 0; if (!k) return null;
  const { cx, cy } = DISH_AT;
  return { d: 0.24, ext: [cx - 0.24, cx + 0.24, cy, cy + 0.5], ppu: 360, opacity: 0.4 * k, draw: (ctx, X, Y, S) => {
    ctx.strokeStyle = 'rgba(250,250,255,0.6)'; ctx.lineCap = 'round'; ctx.filter = `blur(${Math.max(2, Math.round(S(0.028)))}px)`;
    for (const [x0, ph, w] of [[-0.09, 0, 0.05], [0.0, 1.7, 0.06], [0.09, 3.1, 0.045]]) { ctx.lineWidth = S(w); ctx.beginPath(); for (let i = 0; i <= 16; i++) { const y = cy + 0.1 + i * 0.016, x = cx + x0 + Math.sin(i * 0.45 + ph) * 0.025 * (1 + i / 16); i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); } ctx.stroke(); }
  }, tick: (m, t) => { m.material.opacity = 0.4 * k * (0.6 + 0.4 * Math.sin(t * 0.9)); m.position.y = m.userData.y + Math.sin(t * 0.5) * 0.015; } };
}

// 축제 카드(커피잔 등)가 같이 쓰는 도구
export { bowl, at, blurFill, lin, rad, ell, sideDish, cutlery, julienne, slab, blobAt, seeds };
