// 관광지 7곳의 선화: 01 밤바다 포일 장면 · 02 동해 티켓 띠 그림(검은 잉크). 도시 선화(art.js)와 같은 굵기 · 같은 손.
// 확실히 아는 큰 모양만 그린다. 해돋이 · 해넘이는 반원 + 가로 줄로 끊고 빛살은 그리지 않는다(욱일기 인상 금지).
import { W, TAU, rngFrom } from './draw.js';
import { hanokRoof, pavilion, pine, moon, crescent } from './art.js';
import { gull } from './draw-more.js';

const G = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
function offscreen(ctx, fn) {                                                // 따로 그려서 일부만 지울 때(지우개가 바탕까지 지우지 않게)
  const tc = document.createElement('canvas'); tc.width = ctx.canvas.width; tc.height = ctx.canvas.height;
  const t = tc.getContext('2d'); t.setTransform(ctx.getTransform()); t.lineCap = 'round'; t.lineJoin = 'round';
  fn(t);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(tc, 0, 0); ctx.restore();
}
function shape(ctx, path, LINE, BG, lw) { ctx.beginPath(); path(ctx); if (BG) { ctx.fillStyle = BG; ctx.fill(); } ctx.strokeStyle = LINE; ctx.lineWidth = lw; ctx.stroke(); }
function hatch(ctx, path, LINE, { x0 = 40, x1 = 960, y0 = 150, y1 = 640, step = 9, dx = -24, lw = 1 } = {}) {
  ctx.save(); ctx.beginPath(); path(ctx); ctx.clip();
  ctx.strokeStyle = LINE; ctx.lineWidth = lw;
  for (let x = x0; x < x1 + Math.abs(dx); x += step) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + dx, y1); ctx.stroke(); }
  ctx.restore();
}
function skyBands(ctx, HY, LINE, seed, holes, n = 9) {                       // 하늘의 끊긴 가로 줄(속초 01 과 같은 손)
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, HY - 6); holes?.(ctx); ctx.clip('evenodd');
  const r = rngFrom(seed); ctx.strokeStyle = LINE;
  for (let k = 0; k < n; k++) {
    const y = HY - 22 - k * 27; ctx.lineWidth = k < 3 ? 1.9 : 1.1;
    ctx.setLineDash([40 + r() * 170, 16 + r() * 44]); ctx.lineDashOffset = r() * 220;
    ctx.beginPath(); ctx.moveTo(70, y); ctx.lineTo(930, y); ctx.stroke();
  }
  ctx.setLineDash([]); ctx.restore();
}
const halfSun = (ctx, x, HY, r, SOLID) => offscreen(ctx, t => {             // 수평선의 반원 해: 가로 줄로 끊는다(빛살 없음)
  t.fillStyle = SOLID; t.beginPath(); t.arc(x, HY, r, Math.PI, TAU); t.fill();
  t.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 6; k++) t.fillRect(0, HY - 8 - k * r * 0.152, W, 6.5 - k * 1.05);
});
const sunHole = (x, HY, r) => c => { c.moveTo(x + r + 14, HY); c.arc(x, HY, r + 14, 0, TAU); };

// ───────────────────────── 01 밤바다 포일 · 관광지 장면 ─────────────────────────
// 수원 화성: 보름달 · 언덕을 따라 이어진 성벽(여장 · 총안) · 홍예 축대 위 2층 문루 · 깃발 · 포루
export function hwaseongNight(ctx, { LINE, SOLID, BG, HY }) {
  moon(ctx, 800, 250, 50, SOLID, LINE);
  const hill = x => HY - 96 - 110 * G(x, 250, 200) - 40 * G(x, 700, 180);
  const hillPath = c => { c.moveTo(66, HY); for (let x = 66; x <= 934; x += 6) c.lineTo(x, hill(x)); c.lineTo(934, HY); c.closePath(); };
  hatch(ctx, hillPath, LINE, { y0: 300, y1: HY, step: 13, dx: -20, lw: 0.8 });
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.6; ctx.beginPath(); for (let x = 66; x <= 934; x += 6) ctx.lineTo(x, hill(x)); ctx.stroke();
  // 성벽: 몸 · 돌 줄 · 여장
  const wt = x => HY - 64 - 16 * Math.sin((x - 66) / 868 * Math.PI);
  const wallPath = c => { c.moveTo(66, HY); for (let x = 66; x <= 934; x += 6) c.lineTo(x, wt(x)); c.lineTo(934, HY); c.closePath(); };
  shape(ctx, wallPath, LINE, BG, 2.6);
  ctx.save(); ctx.beginPath(); wallPath(ctx); ctx.clip(); ctx.strokeStyle = LINE; ctx.lineWidth = 0.9;
  for (let y = HY - 12, k = 0; y > HY - 90; y -= 13, k++) { ctx.beginPath(); ctx.moveTo(66, y); ctx.lineTo(934, y); ctx.stroke(); for (let x = 66 + (k % 2) * 15; x < 934; x += 30) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 13); ctx.stroke(); } }
  ctx.restore();
  const flags = [];
  for (let x = 70, i = 0; x < 920; x += 44, i++) {
    const top = wt(x + 17) - 28;
    ctx.fillStyle = BG; ctx.fillRect(x, top, 34, 30); ctx.strokeStyle = LINE; ctx.lineWidth = 1.8; ctx.strokeRect(x, top, 34, 30);
    ctx.lineWidth = 1.2; ctx.strokeRect(x + 13, top + 9, 8, 12);
    if (i % 4 === 1) flags.push([x + 17, top]);
  }
  // 포루(오른쪽 성벽 위 작은 누각)
  pavilion(ctx, 812, wt(812) - 26, 0.42, LINE, SOLID, BG);
  // 깃발
  for (const [fx, top] of flags) {
    if (fx > 300 && fx < 650 || fx > 740) continue;
    ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx, top); ctx.lineTo(fx, top - 52); ctx.stroke();
    ctx.fillStyle = SOLID; ctx.beginPath(); ctx.moveTo(fx, top - 52); ctx.quadraticCurveTo(fx + 18, top - 50, fx + 32, top - 42); ctx.quadraticCurveTo(fx + 16, top - 38, fx, top - 32); ctx.closePath(); ctx.fill();
  }
  // 문루: 홍예 축대 → 위층 → 아래층(아래층 지붕이 위층 발을 가린다)
  const cx = 470, yb = HY - 122;
  const body = (y, w, h, n) => { ctx.fillStyle = BG; ctx.fillRect(cx - w / 2, y - h, w, h); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.strokeRect(cx - w / 2, y - h, w, h); ctx.lineWidth = 1.4; for (let k = 1; k < n; k++) { const x = cx - w / 2 + k * w / n; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x, y); ctx.stroke(); } };
  const y2 = yb - 80;
  body(y2, 186, 38, 5); hanokRoof(ctx, cx, y2 - 38, 276, 62, LINE, BG, { lw: 2.4 });
  body(yb, 262, 46, 7);
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - 140, yb - 14); ctx.lineTo(cx + 140, yb - 14); ctx.stroke();
  hanokRoof(ctx, cx, yb - 46, 366, 64, LINE, BG, { lw: 2.6 });
  const basePath = c => { c.rect(cx - 152, yb, 304, HY - yb); };
  shape(ctx, basePath, LINE, BG, 3);
  ctx.save(); ctx.beginPath(); basePath(ctx); ctx.clip(); ctx.strokeStyle = LINE; ctx.lineWidth = 1;
  for (let y = HY - 14, k = 0; y > yb; y -= 15, k++) { ctx.beginPath(); ctx.moveTo(cx - 152, y); ctx.lineTo(cx + 152, y); ctx.stroke(); for (let x = cx - 152 + (k % 2) * 19; x < cx + 152; x += 38) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 15); ctx.stroke(); } }
  ctx.restore();
  const arch = c => { c.moveTo(cx - 44, HY); c.lineTo(cx - 44, HY - 60); c.arc(cx, HY - 60, 44, Math.PI, TAU); c.lineTo(cx + 44, HY); c.closePath(); };
  ctx.beginPath(); arch(ctx); ctx.fillStyle = SOLID; ctx.fill(); ctx.strokeStyle = LINE; ctx.lineWidth = 3; ctx.stroke();
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, HY - 60, 58, Math.PI, TAU); ctx.stroke();
  for (let a = Math.PI + 0.26; a < TAU - 0.1; a += 0.26) { ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 44, HY - 60 + Math.sin(a) * 44); ctx.lineTo(cx + Math.cos(a) * 58, HY - 60 + Math.sin(a) * 58); ctx.stroke(); }
  return { x: 800, w: 56, ground: 'land', sparks: [[160, 250, 12], [370, 214, 8], [640, 290, 7], [905, 390, 10]] };
}

// 추암 촛대바위: 수평선의 반원 해 · 바다에 선 가는 바위 기둥 · 둘레 바위 · 왼쪽 벼랑 소나무 · 갈매기
export function chuamNight(ctx, { LINE, SOLID, BG, HY }) {
  const SX = 650, SR = 84;
  skyBands(ctx, HY, LINE, 71, sunHole(SX, HY, SR));
  halfSun(ctx, SX, HY, SR, SOLID);
  const cliff = c => { c.moveTo(66, HY); c.lineTo(66, HY - 236); c.quadraticCurveTo(112, HY - 252, 150, HY - 214); c.quadraticCurveTo(180, HY - 150, 162, HY - 80); c.lineTo(146, HY); c.closePath(); };
  const pillar = c => { c.moveTo(262, HY); c.lineTo(268, HY - 90); c.quadraticCurveTo(276, HY - 200, 300, HY - 300); c.quadraticCurveTo(312, HY - 338, 334, HY - 332); c.quadraticCurveTo(354, HY - 320, 350, HY - 280); c.quadraticCurveTo(354, HY - 170, 372, HY - 70); c.lineTo(384, HY); c.closePath(); };
  const rocks = c => {
    c.moveTo(150, HY); c.lineTo(172, HY - 54); c.lineTo(202, HY - 72); c.lineTo(228, HY - 42); c.lineTo(248, HY - 62); c.lineTo(264, HY); c.closePath();
    c.moveTo(382, HY); c.lineTo(400, HY - 86); c.lineTo(430, HY - 106); c.lineTo(456, HY - 68); c.lineTo(486, HY - 90); c.lineTo(520, HY - 32); c.lineTo(540, HY); c.closePath();
  };
  for (const [p, lw, step, dx] of [[cliff, 3, 9, -22], [rocks, 2.6, 8, -18], [pillar, 3.2, 7, -10]]) { shape(ctx, p, LINE, BG, lw); hatch(ctx, p, LINE, { y0: HY - 360, y1: HY, step, dx }); }
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.6;
  for (const [y, x0, x1] of [[HY - 240, 296, 330], [HY - 170, 284, 340], [HY - 110, 278, 352]]) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y + 6); ctx.stroke(); }
  pine(ctx, 94, HY - 238, 124, 1, 51, LINE, BG); pine(ctx, 140, HY - 220, 86, -1, 52, LINE, BG);
  gull(ctx, 470, 300, 14, LINE); gull(ctx, 522, 268, 9, LINE); gull(ctx, 860, 330, 11, LINE);
  return { x: SX, w: SR * 1.1, sparks: [[210, 214, 9], [560, 210, 12], [880, 240, 14], [770, 390, 7]] };
}

// 꽃지해변: 두 바위섬(왼쪽 할미 · 오른쪽 할아비) 사이로 지는 반원 해 · 바위 위 소나무
export function kkotjiNight(ctx, { LINE, SOLID, BG, HY }) {
  const SX = 500, SR = 66;
  skyBands(ctx, HY, LINE, 63, sunHole(SX, HY, SR), 8);
  halfSun(ctx, SX, HY, SR, SOLID);
  const halmi = c => { c.moveTo(150, HY); c.lineTo(166, HY - 70); c.quadraticCurveTo(190, HY - 132, 250, HY - 138); c.quadraticCurveTo(330, HY - 140, 372, HY - 96); c.lineTo(400, HY - 30); c.lineTo(410, HY); c.closePath(); };
  const halabi = c => { c.moveTo(590, HY); c.lineTo(604, HY - 96); c.quadraticCurveTo(620, HY - 186, 690, HY - 196); c.quadraticCurveTo(780, HY - 204, 830, HY - 160); c.quadraticCurveTo(870, HY - 110, 880, HY - 40); c.lineTo(890, HY); c.closePath(); };
  for (const p of [halmi, halabi]) { shape(ctx, p, LINE, BG, 3); hatch(ctx, p, LINE, { y0: HY - 230, y1: HY, step: 9, dx: -24 }); }
  pine(ctx, 214, HY - 130, 118, 1, 61, LINE, BG); pine(ctx, 298, HY - 136, 92, -1, 62, LINE, BG); pine(ctx, 352, HY - 110, 70, 1, 63, LINE, BG);
  pine(ctx, 660, HY - 192, 150, -1, 64, LINE, BG); pine(ctx, 742, HY - 198, 120, 1, 65, LINE, BG); pine(ctx, 808, HY - 166, 96, -1, 66, LINE, BG);
  gull(ctx, 452, 330, 12, LINE); gull(ctx, 560, 300, 8, LINE);
  return { x: SX, w: SR * 1.1, sparks: [[190, 236, 10], [420, 250, 7], [900, 270, 13], [600, 206, 8]] };
}

// 경주: 초승달 · 대릉원 고분 셋 · 둥근 나무 · 첨성대(기단 두 단 · 27단 몸 · 네모 창 · 정(井)자 돌)
export function gyeongjuNight(ctx, { LINE, SOLID, BG, HY }) {
  crescent(ctx, 806, 236, 44, SOLID, BG);
  const mound = (cx, rx, ry) => c => { c.moveTo(cx - rx, HY); c.ellipse(cx, HY, rx, ry, 0, Math.PI, TAU); c.closePath(); };
  for (const [cx, rx, ry] of [[862, 150, 96], [602, 212, 150], [410, 120, 70]]) { const p = mound(cx, rx, ry); shape(ctx, p, LINE, BG, 2.8); hatch(ctx, p, LINE, { y0: HY - 160, y1: HY, step: 11, dx: -14, lw: 0.9 }); }
  const tree = (x, h) => {
    ctx.strokeStyle = LINE; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, HY); ctx.lineTo(x + 2, HY - h * 0.5); ctx.stroke();
    for (const [dx, dy, r] of [[0, -0.72, 0.26], [-0.2, -0.6, 0.2], [0.2, -0.62, 0.21], [0.02, -0.92, 0.18]]) { ctx.beginPath(); ctx.arc(x + dx * h, HY + dy * h, r * h, 0, TAU); ctx.fillStyle = BG; ctx.fill(); ctx.lineWidth = 1.8; ctx.stroke(); }
  };
  tree(492, 118); tree(752, 92);
  const cx = 252, b0 = HY - 34, Hc = 290, r = t => 38 + 38 * Math.pow(1 - t, 2.2);   // 아래가 둥글게 퍼지고 위는 곧게 선 병 모양
  ctx.strokeStyle = LINE; ctx.lineWidth = 2.4;
  for (const [w, y0, h] of [[178, HY - 18, 18], [152, HY - 34, 16]]) { ctx.fillStyle = BG; ctx.fillRect(cx - w / 2, y0, w, h); ctx.strokeRect(cx - w / 2, y0, w, h); }
  const body = c => { c.moveTo(cx - r(0), b0); for (let t = 0; t <= 1.0001; t += 0.02) c.lineTo(cx - r(t), b0 - t * Hc); for (let t = 1; t >= -0.0001; t -= 0.02) c.lineTo(cx + r(t), b0 - t * Hc); c.closePath(); };
  shape(ctx, body, LINE, BG, 3);
  ctx.save(); ctx.beginPath(); body(ctx); ctx.clip(); ctx.strokeStyle = LINE; ctx.lineWidth = 1.1;
  for (let k = 1; k < 27; k++) {
    const t = k / 27, y = b0 - t * Hc;
    ctx.beginPath(); ctx.moveTo(cx - 80, y); ctx.lineTo(cx + 80, y); ctx.stroke();
    for (let j = -3; j <= 3; j++) { const x = cx + (j + (k % 2) * 0.5) * r(t) / 3.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + Hc / 27); ctx.stroke(); }
  }
  ctx.restore();
  const wy = b0 - 0.47 * Hc;
  ctx.fillStyle = SOLID; ctx.fillRect(cx - 15, wy - 30, 30, 30); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.strokeRect(cx - 15, wy - 30, 30, 30);
  const tw = r(1) * 2 + 22, ty = b0 - Hc;
  for (const [dw, y] of [[0, ty - 14], [8, ty - 28]]) { ctx.fillStyle = BG; ctx.fillRect(cx - tw / 2 - dw / 2, y, tw + dw, 14); ctx.lineWidth = 2.2; ctx.strokeRect(cx - tw / 2 - dw / 2, y, tw + dw, 14); }
  ctx.lineWidth = 1.6; for (const dx of [-tw / 4, tw / 4]) { ctx.beginPath(); ctx.moveTo(cx + dx, ty - 28); ctx.lineTo(cx + dx, ty); ctx.stroke(); }
  return { x: 806, w: 48, ground: 'land', sparks: [[430, 214, 12], [560, 330, 7], [150, 300, 9], [910, 410, 8]] };
}

// 거제 바람의 언덕: 초승달 · 바다로 내려가는 풀 언덕 · 풍차(격자 날개 넷) · 먼 섬
export function geojeNight(ctx, { LINE, SOLID, BG, HY }) {
  crescent(ctx, 770, 236, 44, SOLID, BG);
  const isl = c => { c.moveTo(640, HY); c.quadraticCurveTo(700, HY - 46, 780, HY - 40); c.quadraticCurveTo(844, HY - 52, 900, HY - 12); c.lineTo(912, HY); c.closePath(); };
  shape(ctx, isl, LINE, BG, 2); hatch(ctx, isl, LINE, { y0: HY - 60, y1: HY, step: 10, dx: -12, lw: 0.8 });
  const hill = x => HY - 250 * Math.pow(Math.max(0, 1 - (x - 66) / 600), 1.6) - 12;
  const hillPath = c => { c.moveTo(66, HY); for (let x = 66; x <= 666; x += 6) c.lineTo(x, hill(x)); c.lineTo(690, HY); c.closePath(); };
  shape(ctx, hillPath, LINE, BG, 2.8);
  ctx.save(); ctx.beginPath(); hillPath(ctx); ctx.clip();
  const r = rngFrom(77); ctx.strokeStyle = LINE; ctx.lineWidth = 1.1;
  for (let k = 0; k < 260; k++) { const x = 70 + r() * 600, y = hill(x) + 8 + r() * (HY - hill(x)); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3, y - 6, x + 10, y - 10); ctx.stroke(); }
  ctx.restore();
  const wx = 300, gy = hill(wx) + 4, ty = gy - 170, hub = [wx, ty - 18];
  const tower = c => { c.moveTo(wx - 46, gy); c.lineTo(wx - 28, ty); c.lineTo(wx + 28, ty); c.lineTo(wx + 46, gy); c.closePath(); };
  shape(ctx, tower, LINE, BG, 3);
  ctx.save(); ctx.beginPath(); tower(ctx); ctx.clip(); ctx.strokeStyle = LINE; ctx.lineWidth = 0.9; for (let y = gy - 14; y > ty; y -= 14) { ctx.beginPath(); ctx.moveTo(wx - 50, y); ctx.lineTo(wx + 50, y); ctx.stroke(); } ctx.restore();
  ctx.fillStyle = SOLID; ctx.beginPath(); ctx.moveTo(wx - 13, gy); ctx.lineTo(wx - 13, gy - 26); ctx.arc(wx, gy - 26, 13, Math.PI, TAU); ctx.lineTo(wx + 13, gy); ctx.closePath(); ctx.fill();
  ctx.fillRect(wx - 8, gy - 100, 16, 18);
  shape(ctx, c => { c.moveTo(wx - 38, ty); c.quadraticCurveTo(wx, ty - 64, wx + 38, ty); c.closePath(); }, LINE, BG, 2.6);
  for (let k = 0; k < 4; k++) {                                             // 격자 날개
    const a = -0.35 + k * Math.PI / 2, u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]], p = (rr, s) => [hub[0] + u[0] * rr + n[0] * s, hub[1] + u[1] * rr + n[1] * s];
    const quad = [p(24, 4), p(140, 4), p(140, 30), p(24, 26)];
    ctx.beginPath(); quad.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = BG; ctx.fill(); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
    ctx.lineWidth = 1.1;
    for (let rr = 38; rr < 140; rr += 14) { const [a1, a2] = [p(rr, 4), p(rr, 28)]; ctx.beginPath(); ctx.moveTo(...a1); ctx.lineTo(...a2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(...p(24, 16)); ctx.lineTo(...p(140, 16)); ctx.stroke();
    ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(...hub); ctx.lineTo(...p(146, 0)); ctx.stroke();
  }
  ctx.fillStyle = SOLID; ctx.beginPath(); ctx.arc(hub[0], hub[1], 9, 0, TAU); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(560, HY - 4); ctx.lineTo(600, HY - 4); ctx.lineTo(592, HY + 4); ctx.lineTo(566, HY + 4); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(580, HY - 4); ctx.lineTo(580, HY - 44); ctx.lineTo(600, HY - 10); ctx.closePath(); ctx.stroke();
  return { x: 770, w: 50, sparks: [[500, 220, 12], [640, 320, 7], [905, 390, 9], [470, 400, 6]] };
}

// 여수: 보름달 · 불빛 언덕 마을 · 사장교(H형 주탑 둘 · 부채꼴 케이블 · 상판 불빛)
export function yeosuNight(ctx, { LINE, SOLID, BG, HY }) {
  moon(ctx, 220, 236, 46, SOLID, LINE);
  const hill = x => HY - 70 - 56 * G(x, 780, 150) - 34 * G(x, 430, 200) - 20 * G(x, 120, 120);
  const hillPath = c => { c.moveTo(66, HY); for (let x = 66; x <= 934; x += 6) c.lineTo(x, hill(x)); c.lineTo(934, HY); c.closePath(); };
  shape(ctx, hillPath, LINE, BG, 1.8);
  const r = rngFrom(83); ctx.fillStyle = SOLID;
  for (let k = 0; k < 140; k++) { const x = 80 + r() * 840, y = hill(x) + 8 + r() * 60; if (y > HY - 84) continue; ctx.fillRect(x, y, 3.4, 3.4); }
  const deck = HY - 74, T = [370, 650], top = HY - 330;
  ctx.strokeStyle = LINE;
  for (const x of [120, 230, 790, 880]) { ctx.fillStyle = BG; ctx.fillRect(x - 6, deck, 12, HY - deck); ctx.lineWidth = 1.6; ctx.strokeRect(x - 6, deck, 12, HY - deck); }
  ctx.lineWidth = 1.3;                                                       // 케이블(주탑 위 → 상판)
  for (const tx of T) for (let k = 1; k <= 9; k++) for (const s of [-1, 1]) { const ay = top + 16 + k * 9, dx = k * 15; ctx.beginPath(); ctx.moveTo(tx, ay); ctx.lineTo(tx + s * dx, deck - 4); ctx.stroke(); }
  for (const tx of T) {                                                      // H형 주탑
    for (const dx of [-16, 16]) { ctx.fillStyle = BG; ctx.fillRect(tx + dx - 5, top, 10, HY - top); ctx.lineWidth = 2.4; ctx.strokeRect(tx + dx - 5, top, 10, HY - top); }
    for (const y of [top + 4, top + 120, deck + 18]) { ctx.fillStyle = BG; ctx.fillRect(tx - 22, y, 44, 8); ctx.lineWidth = 1.8; ctx.strokeRect(tx - 22, y, 44, 8); }
    ctx.fillStyle = SOLID; ctx.beginPath(); ctx.arc(tx, top - 6, 5, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = BG; ctx.fillRect(66, deck - 8, 868, 14); ctx.lineWidth = 2.4; ctx.strokeRect(66, deck - 8, 868, 14);
  ctx.fillStyle = SOLID; for (let x = 76; x < 930; x += 22) ctx.fillRect(x, deck - 13, 4, 4);
  for (const tx of T) for (let k = 2; k <= 9; k += 2) for (const s of [-1, 1]) { const ay = top + 16 + k * 9, dx = k * 15; ctx.beginPath(); ctx.arc(tx + s * dx * 0.5, (ay + deck - 4) / 2, 2.6, 0, TAU); ctx.fill(); }
  return { x: 220, w: 58, sparks: [[480, 200, 12], [860, 236, 9], [600, 280, 7], [140, 330, 8]] };
}

// 보성 녹차밭: 보름달 · 차 이랑이 감긴 언덕 셋 · 삼나무 줄
export function boseongNight(ctx, { LINE, SOLID, BG, HY }) {
  moon(ctx, 790, 232, 48, SOLID, LINE);
  const teaHill = (f, gap, lw) => {
    const p = c => { c.moveTo(66, HY); for (let x = 66; x <= 934; x += 6) c.lineTo(x, f(x)); c.lineTo(934, HY); c.closePath(); };
    shape(ctx, p, LINE, BG, 2.6);
    ctx.save(); ctx.beginPath(); p(ctx); ctx.clip(); ctx.strokeStyle = LINE;
    for (let j = 1; j < 26; j++) { ctx.lineWidth = j % 2 ? lw : lw * 0.55; ctx.beginPath(); for (let x = 66; x <= 934; x += 6) ctx.lineTo(x, f(x) + j * gap); ctx.stroke(); }
    ctx.restore();
  };
  teaHill(x => HY - 236 * G(x, 700, 260) - 8, 12, 1.6);
  for (let x = 452; x <= 600; x += 30) {                                      // 삼나무
    const h = 150 + 50 * G(x, 520, 60), base = HY - 70;
    const p = c => c.ellipse(x, base - h / 2, h * 0.1, h / 2, 0, 0, TAU);
    shape(ctx, p, LINE, BG, 2);
    ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, base - h + 10); ctx.lineTo(x, base); ctx.stroke();
    for (let y = base - h + 24; y < base - 8; y += 14) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - h * 0.07, y + 8); ctx.moveTo(x, y + 5); ctx.lineTo(x + h * 0.07, y + 13); ctx.stroke(); }
  }
  teaHill(x => HY - 200 * G(x, 230, 240), 13, 1.7);
  teaHill(x => HY - 92 * G(x, 540, 300), 14, 1.8);
  return { x: 790, w: 50, ground: 'tea', sparks: [[500, 206, 12], [640, 290, 7], [180, 260, 9], [905, 410, 8]] };
}

// ───────────────────────── 02 동해 티켓 · 띠 그림(검은 잉크, 위 748 · 아래 998) ─────────────────────────
const seaLines = (t, base) => { t.fillRect(60, base - 2, 880, 6); for (let k = 0; k < 3; k++) { t.lineWidth = 5 - k * 1.2; t.setLineDash([60 + k * 26, 18 + k * 6]); t.lineDashOffset = k * 37; t.beginPath(); t.moveTo(60, base + 18 + k * 16); t.lineTo(940, base + 18 + k * 16); t.stroke(); } t.setLineDash([]); };
function pineSil(t, x, base, h, lean) {                                       // 소나무 실루엣
  t.lineWidth = Math.max(4, h * 0.07); t.beginPath(); t.moveTo(x, base); t.quadraticCurveTo(x - lean * h * 0.1, base - h * 0.5, x + lean * h * 0.2, base - h * 0.9); t.stroke();
  for (const [dx, dy, w] of [[0.2, 0.92, 0.42], [-0.18, 0.66, 0.32], [0.3, 0.5, 0.3]]) { t.beginPath(); t.ellipse(x + lean * dx * h, base - dy * h, w * h, h * 0.09, 0, 0, TAU); t.fill(); }
}
export function hwaseongBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const wt = bottom - 70, cx = 500;
    t.fillRect(60, wt, 880, bottom - wt);
    for (let x = 64; x < 936; x += 40) t.fillRect(x, wt - 26, 30, 28);
    t.fillRect(cx - 80, bottom - 214, 160, 40); hanokRoof(t, cx, bottom - 210, 250, 44, INK, INK, { lw: 6, tiles: false });
    t.fillRect(cx - 112, bottom - 166, 224, 46); hanokRoof(t, cx, bottom - 160, 322, 50, INK, INK, { lw: 6, tiles: false });
    t.fillRect(cx - 132, bottom - 122, 264, 122);
    t.globalCompositeOperation = 'destination-out';
    t.beginPath(); t.moveTo(cx - 40, bottom); t.lineTo(cx - 40, bottom - 50); t.arc(cx, bottom - 50, 40, Math.PI, TAU); t.lineTo(cx + 40, bottom); t.closePath(); t.fill();
    for (let x = 64; x < 936; x += 40) if (Math.abs(x + 15 - cx) > 150) t.fillRect(x + 12, wt - 18, 6, 10);
    t.lineWidth = 2.5;
    for (let y = wt + 18; y < bottom - 4; y += 18) { t.beginPath(); t.moveTo(60, y); t.lineTo(cx - 140, y); t.moveTo(cx + 140, y); t.lineTo(940, y); t.stroke(); }
    for (let x = cx - 96; x <= cx + 96; x += 32) t.fillRect(x - 2, bottom - 160, 4, 34);
  });
}
export function chuamBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const base = bottom - 60;
    t.beginPath(); t.moveTo(240, base); t.lineTo(248, base - 70); t.quadraticCurveTo(256, base - 150, 280, top + 10); t.quadraticCurveTo(296, top - 4, 316, top + 12); t.quadraticCurveTo(326, base - 140, 344, base - 50); t.lineTo(356, base); t.closePath(); t.fill();
    t.beginPath(); t.moveTo(120, base); t.lineTo(150, base - 46); t.lineTo(184, base - 30); t.lineTo(210, base - 58); t.lineTo(240, base); t.closePath(); t.fill();
    t.beginPath(); t.moveTo(356, base); t.lineTo(380, base - 66); t.lineTo(420, base - 84); t.lineTo(452, base - 40); t.lineTo(500, base); t.closePath(); t.fill();
    t.beginPath(); t.moveTo(60, base); t.lineTo(60, base - 130); t.quadraticCurveTo(96, base - 140, 112, base - 104); t.lineTo(118, base); t.closePath(); t.fill();
    seaLines(t, base);
    t.globalCompositeOperation = 'destination-out'; t.lineWidth = 3;
    for (const y of [base - 150, base - 100, base - 60]) { t.beginPath(); t.moveTo(270, y); t.lineTo(330, y + 5); t.stroke(); }
  });
}
export function kkotjiBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const base = bottom - 54;
    t.beginPath(); t.moveTo(110, base); t.quadraticCurveTo(128, base - 100, 230, base - 100); t.quadraticCurveTo(330, base - 98, 360, base); t.closePath(); t.fill();
    t.beginPath(); t.moveTo(560, base); t.quadraticCurveTo(572, base - 130, 690, base - 134); t.quadraticCurveTo(840, base - 130, 880, base); t.closePath(); t.fill();
    for (const [x, b, h, l] of [[190, base - 94, 58, 1], [262, base - 96, 46, -1], [640, base - 124, 62, -1], [724, base - 130, 52, 1], [800, base - 110, 44, -1]]) pineSil(t, x, b, h, l);
    seaLines(t, base);
  });
}
export function gyeongjuBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = INK;
    const base = bottom - 4;
    for (const [cx, rx, ry] of [[880, 130, 84], [660, 200, 130], [440, 110, 62]]) { t.beginPath(); t.ellipse(cx, base, rx, ry, 0, Math.PI, TAU); t.fill(); }
    t.fillRect(60, base - 4, 880, 8);
    const cx = 220, b0 = base - 24, Hc = 196, r = tt => 28 + 28 * Math.pow(1 - tt, 2.2);
    t.fillRect(cx - 70, base - 12, 140, 12); t.fillRect(cx - 60, base - 24, 120, 12);
    t.beginPath(); for (let tt = 0; tt <= 1.0001; tt += 0.02) t.lineTo(cx - r(tt), b0 - tt * Hc); for (let tt = 1; tt >= -0.0001; tt -= 0.02) t.lineTo(cx + r(tt), b0 - tt * Hc); t.closePath(); t.fill();
    const tw = r(1) * 2 + 18; t.fillRect(cx - tw / 2, b0 - Hc - 10, tw, 10); t.fillRect(cx - tw / 2 - 4, b0 - Hc - 22, tw + 8, 12);
    t.globalCompositeOperation = 'destination-out';
    t.fillRect(cx - 11, b0 - 0.47 * Hc - 22, 22, 22);
    t.lineWidth = 2; for (let k = 1; k < 20; k++) { const y = b0 - k * Hc / 20; if (Math.abs(y - (b0 - 0.47 * Hc - 11)) < 14) continue; t.beginPath(); t.moveTo(cx - 60, y); t.lineTo(cx + 60, y); t.stroke(); }
  });
}
export function geojeBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const hill = x => bottom - 6 - 110 * Math.pow(Math.max(0, 1 - (x - 60) / 700), 1.4);
    t.beginPath(); t.moveTo(60, bottom); for (let x = 60; x <= 760; x += 6) t.lineTo(x, hill(x)); t.lineTo(780, bottom); t.closePath(); t.fill();
    t.fillRect(60, bottom - 8, 880, 8);
    t.beginPath(); t.moveTo(780, bottom - 6); t.quadraticCurveTo(840, bottom - 40, 900, bottom - 30); t.quadraticCurveTo(930, bottom - 32, 940, bottom - 6); t.closePath(); t.fill();
    const wx = 250, gy = hill(wx) + 2, ty = gy - 92, hub = [wx, ty - 12];
    t.beginPath(); t.moveTo(wx - 30, gy); t.lineTo(wx - 18, ty); t.lineTo(wx + 18, ty); t.lineTo(wx + 30, gy); t.closePath(); t.fill();
    t.beginPath(); t.moveTo(wx - 26, ty); t.quadraticCurveTo(wx, ty - 40, wx + 26, ty); t.closePath(); t.fill();
    const blades = [];
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2, u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]], p = (rr, s) => [hub[0] + u[0] * rr + n[0] * s, hub[1] + u[1] * rr + n[1] * s];
      t.lineWidth = 5; t.beginPath(); t.moveTo(...hub); t.lineTo(...p(84, 0)); t.stroke();
      t.beginPath(); [p(16, 3), p(82, 3), p(82, 20), p(16, 17)].forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y))); t.closePath(); t.fill();
      blades.push(p);
    }
    t.globalCompositeOperation = 'destination-out';
    t.beginPath(); t.moveTo(wx - 8, gy); t.lineTo(wx - 8, gy - 16); t.arc(wx, gy - 16, 8, Math.PI, TAU); t.lineTo(wx + 8, gy); t.closePath(); t.fill();
    for (const p of blades) for (let rr = 24; rr < 80; rr += 13) { const q = [p(rr, 7), p(rr + 8, 7), p(rr + 8, 15), p(rr, 14)]; t.beginPath(); q.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y))); t.closePath(); t.fill(); }
  });
}
export function yeosuBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const deck = bottom - 50, T = [330, 670], tp = top + 6;
    t.fillRect(60, deck - 6, 880, 14);
    for (const x of [110, 210, 790, 890]) t.fillRect(x - 6, deck, 12, bottom - deck);
    for (const tx of T) { t.fillRect(tx - 18, tp, 11, bottom - tp); t.fillRect(tx + 7, tp, 11, bottom - tp); for (const y of [tp + 2, tp + 70, deck + 14]) t.fillRect(tx - 22, y, 44, 9); }
    t.lineWidth = 2.6;
    for (const tx of T) for (let k = 1; k <= 8; k++) for (const s of [-1, 1]) { const ay = tp + 10 + k * 8, dx = k * 20; t.beginPath(); t.moveTo(tx, ay); t.lineTo(tx + s * dx, deck - 5); t.stroke(); }
    t.fillRect(60, bottom - 6, 880, 6);
  });
}
export function boseongBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = INK;
    const hill = (f, gap) => {
      t.globalCompositeOperation = 'source-over';
      t.beginPath(); t.moveTo(60, bottom); for (let x = 60; x <= 940; x += 6) t.lineTo(x, f(x)); t.lineTo(940, bottom); t.closePath(); t.fill();
      t.save(); t.clip(); t.globalCompositeOperation = 'destination-out'; t.lineWidth = gap * 0.32;
      for (let j = 1; j < 20; j++) { t.beginPath(); for (let x = 60; x <= 940; x += 6) t.lineTo(x, f(x) + j * gap); t.stroke(); }
      t.restore();
    };
    hill(x => bottom - 190 * G(x, 700, 240) - 6, 15);
    t.globalCompositeOperation = 'source-over';
    for (let x = 420; x <= 560; x += 28) { const h = 120 + 40 * G(x, 490, 50); t.beginPath(); t.ellipse(x, bottom - 60 - h / 2, h * 0.1, h / 2, 0, 0, TAU); t.fill(); }
    hill(x => bottom - 150 * G(x, 220, 220), 16);
    hill(x => bottom - 64 * G(x, 520, 300), 16);
  });
}

// ───────────────────────── 구미(UFO 지키기 판 평택→구미의 S 보상 카드) ─────────────────────────
// 01: 보름달 · 누운 거인 같은 금오산 긴 능선(머리 · 가슴 · 무릎) · 바위 결 · 폭포 · 낙동강을 건너는 다리 · 강 건너 불빛
export function gumiNight(ctx, { LINE, SOLID, BG, HY }) {
  moon(ctx, 800, 236, 46, SOLID, LINE);
  const ridge = x => HY - 40 - 150 * G(x, 210, 70) - 210 * G(x, 360, 110) - 150 * G(x, 520, 80) - 60 * G(x, 650, 90) - 6 * Math.sin(x * 0.11);
  const mtn = c => { c.moveTo(66, HY); for (let x = 66; x <= 800; x += 6) c.lineTo(x, ridge(x)); c.lineTo(800, HY); c.closePath(); };
  shape(ctx, mtn, LINE, BG, 2.8);
  hatch(ctx, mtn, LINE, { y0: HY - 280, y1: HY, step: 9, dx: -8, lw: 0.9 });
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.6;
  for (const [x0, x1, dy] of [[250, 300, 70], [330, 420, 96], [470, 540, 60], [180, 230, 110]]) { ctx.beginPath(); for (let x = x0; x <= x1; x += 5) ctx.lineTo(x, ridge(x) + dy + Math.sin(x * 0.2) * 3); ctx.stroke(); }
  ctx.fillStyle = SOLID; ctx.fillRect(338, ridge(338) + 44, 3.4, 78);           // 폭포
  // 강 건너 불빛 마을(오른쪽)
  const r = rngFrom(97);
  for (let x = 806; x < 930;) { const w = 14 + r() * 18, h = 18 + r() * 40; ctx.fillStyle = BG; ctx.fillRect(x, HY - 34 - h, w, h); ctx.strokeStyle = LINE; ctx.lineWidth = 1.4; ctx.strokeRect(x, HY - 34 - h, w, h); ctx.fillStyle = SOLID; for (let k = 0; k < 3; k++) ctx.fillRect(x + 4 + r() * (w - 8), HY - 34 - h + 6 + r() * (h - 12), 3, 3); x += w + 3; }
  // 낙동강 다리: 상판 · 교각 · 난간 · 가로등
  const deck = HY - 34;
  for (let x = 96; x < 934; x += 70) { ctx.fillStyle = BG; ctx.fillRect(x - 6, deck, 12, HY - deck); ctx.strokeStyle = LINE; ctx.lineWidth = 1.6; ctx.strokeRect(x - 6, deck, 12, HY - deck); }
  ctx.fillStyle = BG; ctx.fillRect(66, deck - 10, 868, 12); ctx.strokeStyle = LINE; ctx.lineWidth = 2.4; ctx.strokeRect(66, deck - 10, 868, 12);
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(66, deck - 18); ctx.lineTo(934, deck - 18); ctx.stroke();
  for (let x = 84; x < 934; x += 46) { ctx.beginPath(); ctx.moveTo(x, deck - 10); ctx.lineTo(x, deck - 40); ctx.stroke(); ctx.fillStyle = SOLID; ctx.beginPath(); ctx.arc(x, deck - 42, 3.6, 0, TAU); ctx.fill(); }
  return { x: 800, w: 54, sparks: [[480, 206, 12], [620, 300, 7], [160, 300, 9], [905, 380, 8]] };
}
export function gumiBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const deck = bottom - 40, ridge = x => deck - 20 - 110 * G(x, 230, 70) - 150 * G(x, 380, 110) - 110 * G(x, 540, 80) - 40 * G(x, 680, 90);
    t.beginPath(); t.moveTo(60, deck); for (let x = 60; x <= 940; x += 6) t.lineTo(x, ridge(x)); t.lineTo(940, deck); t.closePath(); t.fill();
    t.fillRect(60, deck - 6, 880, 12);
    for (let x = 60; x <= 940; x += 70) t.fillRect(x - 5, deck, 10, bottom - deck);
    for (let x = 80; x < 940; x += 46) { t.fillRect(x - 1.5, deck - 30, 3, 24); t.beginPath(); t.arc(x, deck - 32, 5, 0, TAU); t.fill(); }
    t.lineWidth = 4; t.setLineDash([50, 16]);
    for (let k = 0; k < 2; k++) { t.beginPath(); t.moveTo(60, bottom - 16 + k * 10); t.lineTo(940, bottom - 16 + k * 10); t.stroke(); }
    t.setLineDash([]);
    t.globalCompositeOperation = 'destination-out';
    t.fillRect(372, ridge(372) + 26, 4, 60);                                     // 폭포
  });
}
