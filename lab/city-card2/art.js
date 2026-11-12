// 도시별 선화: 앞면 01(밤바다 포일)의 장면 · 02(동해 티켓)의 띠 그림 · 뒷면 끝점의 작은 그림.
// 확실히 아는 큰 모양만 그린다(바위 능선 · 누각 · 현수교 · 한옥 지붕 · 성당 탑). 특정 상호 · 브랜드 없음.
// 해에서 퍼지는 빛살 · 밝은 바탕의 빨간 원 · 겹친 반원 무늬는 쓰지 않는다.
import { W, TAU, rngFrom, rockPath } from './draw.js';

// ───────────────────────── 공용 작은 그림 ─────────────────────────
// 한옥 지붕(팔작지붕): 처마 끝이 들리고 용마루 양끝이 솟는다. bg 가 있으면 뒤를 가린다
export function hanokRoof(ctx, cx, eaveY, w, h, LINE, BG, { lw = 2.4, tiles = true } = {}) {
  const up = h * 0.32, rw = w * 0.27;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, eaveY - up);
  ctx.quadraticCurveTo(cx - w * 0.36, eaveY + 2, cx - w * 0.24, eaveY);
  ctx.lineTo(cx + w * 0.24, eaveY);
  ctx.quadraticCurveTo(cx + w * 0.36, eaveY + 2, cx + w / 2, eaveY - up);
  ctx.quadraticCurveTo(cx + w * 0.37, eaveY - h * 0.55, cx + rw, eaveY - h);
  ctx.lineTo(cx - rw, eaveY - h);
  ctx.quadraticCurveTo(cx - w * 0.37, eaveY - h * 0.55, cx - w / 2, eaveY - up);
  ctx.closePath();
  if (BG) { ctx.fillStyle = BG; ctx.fill(); }
  ctx.strokeStyle = LINE; ctx.lineWidth = lw; ctx.stroke();
  // 용마루: 굵게, 양끝이 살짝 솟는다
  ctx.lineWidth = lw * 1.7;
  ctx.beginPath();
  ctx.moveTo(cx - rw - w * 0.035, eaveY - h - h * 0.12);
  ctx.quadraticCurveTo(cx - rw, eaveY - h, cx - rw + w * 0.05, eaveY - h);
  ctx.lineTo(cx + rw - w * 0.05, eaveY - h);
  ctx.quadraticCurveTo(cx + rw, eaveY - h, cx + rw + w * 0.035, eaveY - h - h * 0.12);
  ctx.stroke();
  if (!tiles) return;
  // 기와골
  ctx.lineWidth = Math.max(0.8, lw * 0.45);
  const step = w / 30;
  for (let x = cx - w * 0.45; x <= cx + w * 0.45; x += step) {
    const d = Math.abs(x - cx);
    const yTop = d <= rw ? eaveY - h : eaveY - h + (h - up) * Math.min(1, (d - rw) / (w / 2 - rw));
    const yEave = d <= w * 0.24 ? eaveY : eaveY - up * Math.pow(Math.min(1, (d - w * 0.24) / (w * 0.26)), 2);
    if (yEave - yTop < 8) continue;
    ctx.beginPath(); ctx.moveTo(x, yTop + 4); ctx.lineTo(x, yEave - 3); ctx.stroke();
  }
}

// 누각: 아래 기둥 위에 마루 · 난간 · 위 기둥 · 팔작지붕
export function pavilion(ctx, cx, groundY, s, LINE, SOLID, BG) {
  const span = 270 * s, deckY = groundY - 40 * s, eaveY = deckY - 84 * s, n = 6;
  const xs = Array.from({ length: n }, (_, i) => cx - span / 2 + i * span / (n - 1));
  ctx.strokeStyle = LINE; ctx.lineWidth = Math.max(1.2, 3 * s);
  for (const x of xs) { ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x, deckY); ctx.stroke(); }
  ctx.lineWidth = Math.max(1.4, 3.4 * s);
  ctx.beginPath(); ctx.rect(cx - span / 2 - 16 * s, deckY - 7 * s, span + 32 * s, 7 * s); ctx.stroke();
  // 난간
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.beginPath(); ctx.moveTo(cx - span / 2 - 12 * s, deckY - 26 * s); ctx.lineTo(cx + span / 2 + 12 * s, deckY - 26 * s); ctx.stroke();
  if (s > 0.5) for (let x = cx - span / 2 - 6 * s; x <= cx + span / 2 + 6 * s; x += 12 * s) { ctx.beginPath(); ctx.moveTo(x, deckY - 7 * s); ctx.lineTo(x, deckY - 26 * s); ctx.stroke(); }
  // 위 기둥 · 창방
  ctx.lineWidth = Math.max(1.2, 3 * s);
  for (const x of xs) { ctx.beginPath(); ctx.moveTo(x, deckY - 7 * s); ctx.lineTo(x, eaveY); ctx.stroke(); }
  ctx.lineWidth = Math.max(1, 2.2 * s);
  ctx.beginPath(); ctx.moveTo(xs[0] - 8 * s, eaveY + 12 * s); ctx.lineTo(xs.at(-1) + 8 * s, eaveY + 12 * s); ctx.stroke();
  hanokRoof(ctx, cx, eaveY, span + 160 * s, 112 * s, LINE, BG, { lw: Math.max(1.2, 2.6 * s), tiles: s > 0.5 });
  // 현판
  ctx.fillStyle = SOLID; ctx.fillRect(cx - 26 * s, eaveY + 16 * s, 52 * s, 16 * s);
}

// 소나무: 휜 줄기 + 납작한 솔잎 덩어리 여러 층
export function pine(ctx, x, baseY, h, lean, seed, LINE, BG) {
  const r = rngFrom(seed);
  const top = [x + lean * h * 0.2, baseY - h * 0.86];
  ctx.strokeStyle = LINE; ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, h * 0.034);
  ctx.beginPath(); ctx.moveTo(x, baseY);
  ctx.bezierCurveTo(x - lean * h * 0.16, baseY - h * 0.3, x + lean * h * 0.28, baseY - h * 0.55, top[0], top[1]); ctx.stroke();
  // 나무껍질
  ctx.lineWidth = 1;
  for (let k = 1; k < 7; k++) { const y = baseY - h * 0.1 * k, dx = lean * h * 0.06 * Math.sin(k); ctx.beginPath(); ctx.moveTo(x + dx - 4, y); ctx.lineTo(x + dx + 4, y - 3); ctx.stroke(); }
  // 가지와 솔잎 덩어리
  const pads = [[top[0], top[1] - h * 0.02, h * 0.42, h * 0.1]];
  for (let k = 0; k < 3; k++) {
    const t = 0.42 + k * 0.15, by = baseY - h * t, bx = x + lean * h * (0.02 + k * 0.06);
    const dir = k % 2 ? lean : -lean, ex = bx + dir * h * (0.2 + r() * 0.1), ey = by - h * 0.06;
    ctx.lineWidth = Math.max(2, h * 0.016);
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + ex) / 2, by - h * 0.07, ex, ey); ctx.stroke();
    pads.push([ex, ey - h * 0.02, h * (0.26 + r() * 0.1), h * 0.08]);
  }
  for (const [cx, cy, w, hh] of pads) {
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy);
    const n = 4;
    for (let i = 0; i < n; i++) {
      const x0 = cx - w / 2 + i * w / n, x1 = x0 + w / n;
      ctx.quadraticCurveTo((x0 + x1) / 2, cy - hh * (1.1 + (i % 2) * 0.3), x1, cy - (i === n - 1 ? 0 : hh * 0.2));
    }
    ctx.quadraticCurveTo(cx, cy + hh * 0.35, cx - w / 2, cy);
    ctx.closePath();
    if (BG) { ctx.fillStyle = BG; ctx.fill(); }
    ctx.lineWidth = 2; ctx.stroke();
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 3; i++) { const yy = cy - hh * (0.15 + i * 0.28), ww = w * (0.6 - i * 0.14); ctx.beginPath(); ctx.moveTo(cx - ww / 2, yy); ctx.lineTo(cx + ww / 2, yy); ctx.stroke(); }
  }
}

// 보름달(박 면) + 가는 선의 얼룩
export function moon(ctx, x, y, r, SOLID, LINE) {
  ctx.fillStyle = SOLID; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.4;
  for (const [dx, dy, k] of [[-0.32, -0.18, 0.2], [0.22, 0.3, 0.13], [0.36, -0.34, 0.09], [-0.12, 0.42, 0.08]]) { ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, k * r, 0, TAU); ctx.stroke(); }
}
// 초승달
export function crescent(ctx, x, y, r, SOLID, BG) {
  ctx.fillStyle = SOLID; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = BG; ctx.beginPath(); ctx.arc(x + r * 0.42, y - r * 0.22, r * 0.86, 0, TAU); ctx.fill();
}

// 현수교: 두 주탑 · 주케이블 · 수직 케이블 · 2층 상판
export function suspension(ctx, o) {
  const { x0, x1, t1, t2, topY, deckY, footY, LINE, SOLID, BG, s = 1, lights = true, step = 16 } = o;
  const mid = (t1 + t2) / 2, half = (t2 - t1) / 2, sag = deckY - 16 * s;
  const mainY = x => sag - (sag - topY - 6 * s) * Math.pow((x - mid) / half, 2);
  const sideY = (x, tx, ex) => { const t = (x - tx) / (ex - tx); return topY + 6 * s + (deckY - 4 * s - topY - 6 * s) * (t * 0.7 + t * t * 0.3); };
  // 상판 뒤를 비운다
  if (BG) { ctx.fillStyle = BG; ctx.fillRect(x0, deckY - 3 * s, x1 - x0, 20 * s); }
  ctx.strokeStyle = LINE; ctx.lineCap = 'round';
  // 수직 케이블
  ctx.lineWidth = Math.max(0.8, 1.1 * s);
  for (let x = t1 + step * s; x < t2 - 4 * s; x += step * s) { ctx.beginPath(); ctx.moveTo(x, mainY(x)); ctx.lineTo(x, deckY); ctx.stroke(); }
  for (let x = t1 - step * s; x > x0 + 6 * s; x -= step * s) { ctx.beginPath(); ctx.moveTo(x, sideY(x, t1, x0)); ctx.lineTo(x, deckY); ctx.stroke(); }
  for (let x = t2 + step * s; x < x1 - 6 * s; x += step * s) { ctx.beginPath(); ctx.moveTo(x, sideY(x, t2, x1)); ctx.lineTo(x, deckY); ctx.stroke(); }
  // 주케이블
  ctx.lineWidth = Math.max(1.4, 2.6 * s);
  ctx.beginPath(); for (let x = t1; x <= t2; x += 4) ctx.lineTo(x, mainY(x)); ctx.stroke();
  ctx.beginPath(); for (let x = t1; x >= x0; x -= 4) ctx.lineTo(x, sideY(x, t1, x0)); ctx.stroke();
  ctx.beginPath(); for (let x = t2; x <= x1; x += 4) ctx.lineTo(x, sideY(x, t2, x1)); ctx.stroke();
  // 2층 상판
  ctx.lineWidth = Math.max(1.4, 2.6 * s);
  ctx.beginPath(); ctx.moveTo(x0, deckY); ctx.lineTo(x1, deckY); ctx.moveTo(x0, deckY + 14 * s); ctx.lineTo(x1, deckY + 14 * s); ctx.stroke();
  ctx.lineWidth = Math.max(0.8, 1.1 * s);
  ctx.beginPath(); for (let x = x0, k = 0; x <= x1; x += 9 * s, k++) ctx.lineTo(x, deckY + (k % 2 ? 14 * s : 0)); ctx.stroke();
  // 주탑
  for (const tx of [t1, t2]) {
    ctx.lineWidth = Math.max(1.6, 4 * s);
    ctx.beginPath(); ctx.moveTo(tx - 9 * s, footY); ctx.lineTo(tx - 7 * s, topY); ctx.moveTo(tx + 9 * s, footY); ctx.lineTo(tx + 7 * s, topY); ctx.stroke();
    ctx.lineWidth = Math.max(1.2, 3 * s);
    for (const y of [topY + 4 * s, topY + (deckY - topY) * 0.45, deckY + 26 * s]) { ctx.beginPath(); ctx.moveTo(tx - 9 * s, y); ctx.lineTo(tx + 9 * s, y); ctx.stroke(); }
  }
  // 불빛
  if (lights) {
    ctx.fillStyle = SOLID;
    for (let x = t1 + 18 * s; x < t2 - 10 * s; x += 30 * s) { ctx.beginPath(); ctx.arc(x, mainY(x), 3.4 * s, 0, TAU); ctx.fill(); }
    for (const tx of [t1, t2]) { ctx.beginPath(); ctx.arc(tx, topY - 6 * s, 5 * s, 0, TAU); ctx.fill(); }
  }
}

// 바닷가 높은 건물들(특정 건물이 아닌 일반 실루엣)
function skyline(ctx, x0, x1, baseY, LINE, SOLID, seed) {
  const r = rngFrom(seed);
  let x = x0;
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.3;
  while (x < x1 - 24) {
    const w = 26 + r() * 40, tall = x > 600 ? 1.55 : x < 200 ? 0.8 : 1, h = (46 + r() * 100) * tall;
    ctx.strokeRect(x, baseY - h, w, h);
    if (r() < 0.35) { ctx.beginPath(); ctx.moveTo(x + w / 2, baseY - h); ctx.lineTo(x + w / 2, baseY - h - 14 - r() * 18); ctx.stroke(); }
    ctx.fillStyle = SOLID;
    for (let yy = baseY - h + 10; yy < baseY - 8; yy += 13) for (let xx = x + 6; xx < x + w - 6; xx += 9) if (r() < 0.2) ctx.fillRect(xx, yy, 3.2, 4.5);
    x += w + 5 + r() * 12;
  }
}

// 성당: 가운데 큰 탑과 양옆 작은 탑에 둥근 지붕(돔), 둥근 아치 창
function cathedral(ctx, cx, baseY, s, LINE, SOLID, BG) {
  ctx.strokeStyle = LINE; ctx.lineWidth = Math.max(1.2, 2.4 * s);
  const tower = (x, w, topY, domeH, big) => {
    if (BG) { ctx.fillStyle = BG; ctx.fillRect(x - w / 2, topY, w, baseY - topY); }
    ctx.strokeRect(x - w / 2, topY, w, baseY - topY);
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 4 * s, topY); ctx.lineTo(x + w / 2 + 4 * s, topY); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, topY, w * 0.46, domeH, 0, Math.PI, TAU); ctx.stroke();
    // 등탑 + 십자
    const ly = topY - domeH;
    ctx.beginPath(); ctx.moveTo(x, ly); ctx.lineTo(x, ly - (big ? 30 : 18) * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - (big ? 8 : 5) * s, ly - (big ? 22 : 13) * s); ctx.lineTo(x + (big ? 8 : 5) * s, ly - (big ? 22 : 13) * s); ctx.stroke();
    // 아치 창
    const aw = w * 0.22, ay = topY + (big ? 96 : 40) * s;
    for (const dx of big ? [-w * 0.2, w * 0.2] : [0]) {
      ctx.beginPath(); ctx.moveTo(x + dx - aw / 2, ay + 46 * s); ctx.lineTo(x + dx - aw / 2, ay); ctx.arc(x + dx, ay, aw / 2, Math.PI, TAU); ctx.lineTo(x + dx + aw / 2, ay + 46 * s); ctx.stroke();
    }
  };
  // 정면 벽
  const wallTop = baseY - 128 * s;
  if (BG) { ctx.fillStyle = BG; ctx.fillRect(cx - 96 * s, wallTop, 192 * s, baseY - wallTop); }
  ctx.strokeRect(cx - 96 * s, wallTop, 192 * s, baseY - wallTop);
  tower(cx - 96 * s, 44 * s, baseY - 190 * s, 26 * s, false);
  tower(cx + 96 * s, 44 * s, baseY - 190 * s, 26 * s, false);
  tower(cx, 70 * s, baseY - 262 * s, 44 * s, true);
  // 장미창
  ctx.fillStyle = SOLID; ctx.beginPath(); ctx.arc(cx, baseY - 262 * s + 48 * s, 14 * s, 0, TAU); ctx.fill();
  // 문
  ctx.beginPath(); ctx.moveTo(cx - 16 * s, baseY); ctx.lineTo(cx - 16 * s, baseY - 34 * s); ctx.arc(cx, baseY - 34 * s, 16 * s, Math.PI, TAU); ctx.lineTo(cx + 16 * s, baseY); ctx.stroke();
}

// 한옥 한 채: 지붕 아래 벽 · 기둥 · 문
function hanokHouse(ctx, cx, groundY, w, h, LINE, BG, lw = 2.2) {
  const eaveY = groundY - h * 0.5, bw = w * 0.62;
  if (BG) { ctx.fillStyle = BG; ctx.fillRect(cx - bw / 2, eaveY, bw, groundY - eaveY); }
  ctx.strokeStyle = LINE; ctx.lineWidth = lw;
  ctx.strokeRect(cx - bw / 2, eaveY + 4, bw, groundY - eaveY - 4);
  for (let i = 1; i < 4; i++) { const x = cx - bw / 2 + i * bw / 4; ctx.beginPath(); ctx.moveTo(x, eaveY + 4); ctx.lineTo(x, groundY); ctx.stroke(); }
  // 문살
  ctx.lineWidth = lw * 0.45;
  for (let i = 0; i < 4; i++) {
    const x = cx - bw / 2 + i * bw / 4 + 6, ww = bw / 4 - 12, y = eaveY + 14, hh = (groundY - eaveY) - 26;
    if (ww < 10 || hh < 10) continue;
    ctx.strokeRect(x, y, ww, hh);
    for (let k = 1; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + ww * k / 3, y); ctx.lineTo(x + ww * k / 3, y + hh); ctx.stroke(); }
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x, y + hh * k / 4); ctx.lineTo(x + ww, y + hh * k / 4); ctx.stroke(); }
  }
  hanokRoof(ctx, cx, eaveY, w, h * 0.5, LINE, BG, { lw });
}

// ───────────────────────── 01 밤바다 포일 · 도시 장면 ─────────────────────────
// k = { LINE, SOLID, BG, HY }. 돌려주는 값: 물 위 반사 자리 { x, w } (없으면 null)

// 속초: 울산바위 · 대관람차 · 줄무늬 해(빛살 없이 가로 띠 하늘)
export function sokchoNight(ctx, { LINE, SOLID, BG, HY }) {
  const WX = 742, WY = 448, WR = 142, SX = 500, SR = 92;
  // 하늘의 가로 띠: 바위 · 관람차 · 해 자리는 비운다
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, HY - 6);
  ctx.moveTo(WX + WR + 16, WY); ctx.arc(WX, WY, WR + 16, 0, TAU);
  ctx.moveTo(SX + SR + 14, HY); ctx.arc(SX, HY, SR + 14, 0, TAU);
  rockPath(ctx, 66, HY, 380, 168);
  ctx.clip('evenodd');
  const r = rngFrom(31);
  ctx.strokeStyle = LINE;
  for (let k = 0; k < 10; k++) {
    const y = HY - 22 - k * 27;
    ctx.lineWidth = k < 3 ? 1.9 : 1.1;
    ctx.setLineDash([40 + r() * 170, 16 + r() * 44]); ctx.lineDashOffset = r() * 220;
    ctx.beginPath(); ctx.moveTo(70, y); ctx.lineTo(930, y); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
  // 해: 반원에 가로 줄무늬(아래로 갈수록 굵게)
  const tc = document.createElement('canvas'); tc.width = ctx.canvas.width; tc.height = ctx.canvas.height;
  const t = tc.getContext('2d');
  t.fillStyle = SOLID; t.beginPath(); t.arc(SX, HY, SR, Math.PI, TAU); t.fill();
  t.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 6; k++) t.fillRect(0, HY - 8 - k * 14, W, 6.5 - k * 1.05);
  ctx.drawImage(tc, 0, 0);
  // 울산바위: 세로 결 + 윤곽
  ctx.save();
  ctx.beginPath(); rockPath(ctx, 66, HY, 380, 168); ctx.clip();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1;
  for (let x = 70; x < 450; x += 9) { ctx.beginPath(); ctx.moveTo(x, HY - 180); ctx.lineTo(x - 26, HY); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = LINE; ctx.lineWidth = 3.2;
  ctx.beginPath(); rockPath(ctx, 66, HY, 380, 168, false); ctx.stroke();
  // 대관람차
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(WX, WY); ctx.lineTo(WX - 62, HY); ctx.moveTo(WX, WY); ctx.lineTo(WX + 62, HY); ctx.stroke();
  ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(WX, WY, WR, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(WX, WY, WR - 14, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(WX, WY, 52, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + 0.1; ctx.beginPath(); ctx.moveTo(WX, WY); ctx.lineTo(WX + Math.cos(a) * WR, WY + Math.sin(a) * WR); ctx.stroke(); }
  ctx.fillStyle = SOLID;
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + 0.1; ctx.beginPath(); ctx.arc(WX + Math.cos(a) * WR, WY + Math.sin(a) * WR, 10.5, 0, TAU); ctx.fill(); }
  ctx.beginPath(); ctx.arc(WX, WY, 15, 0, TAU); ctx.fill();
  return { x: SX, w: SR * 1.1, sparks: [[152, 300, 17], [250, 214, 8], [884, 236, 13], [612, 176, 7]] };
}

// 강릉: 보름달 · 소나무 · 바닷가 누각
export function gangneungNight(ctx, { LINE, SOLID, BG, HY }) {
  moon(ctx, 318, 268, 58, SOLID, LINE);
  // 언덕
  ctx.strokeStyle = LINE; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(470, HY); ctx.quadraticCurveTo(560, HY - 62, 700, HY - 64); ctx.quadraticCurveTo(850, HY - 66, 934, HY - 22); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.moveTo(470, HY); ctx.quadraticCurveTo(560, HY - 62, 700, HY - 64); ctx.quadraticCurveTo(850, HY - 66, 934, HY - 22); ctx.lineTo(934, HY); ctx.closePath(); ctx.clip();
  ctx.lineWidth = 1; for (let x = 480; x < 934; x += 10) { ctx.beginPath(); ctx.moveTo(x, HY - 70); ctx.lineTo(x - 18, HY); ctx.stroke(); }
  ctx.restore();
  pavilion(ctx, 712, HY - 62, 1, LINE, SOLID, BG);
  pine(ctx, 112, HY, 330, 1, 41, LINE, BG);
  pine(ctx, 214, HY, 236, -1, 42, LINE, BG);
  pine(ctx, 902, HY - 24, 170, -1, 43, LINE, BG);
  return { x: 318, w: 64, sparks: [[470, 190, 12], [560, 300, 7], [870, 214, 14], [178, 186, 8]] };
}

// 부산: 초승달 · 바닷가 높은 건물 · 현수교
export function busanNight(ctx, { LINE, SOLID, BG, HY }) {
  crescent(ctx, 196, 238, 48, SOLID, BG);
  skyline(ctx, 72, 928, HY - 10, LINE, SOLID, 51);
  ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(66, HY - 10); ctx.lineTo(934, HY - 10); ctx.stroke();
  suspension(ctx, { x0: 66, x1: 934, t1: 340, t2: 660, topY: 300, deckY: 566, footY: HY + 6, LINE, SOLID, BG });
  return { x: 500, w: 120, sparks: [[420, 196, 12], [760, 170, 8], [884, 246, 14], [96, 330, 7]] };
}

// 전주: 보름달 · 성당의 둥근 탑 · 한옥 지붕들
export function jeonjuNight(ctx, { LINE, SOLID, BG, HY }) {
  moon(ctx, 778, 244, 50, SOLID, LINE);
  cathedral(ctx, 338, HY - 70, 1, LINE, SOLID, BG);
  hanokHouse(ctx, 160, HY, 270, 150, LINE, BG);
  hanokHouse(ctx, 822, HY, 260, 160, LINE, BG);
  hanokHouse(ctx, 520, HY, 330, 176, LINE, BG);
  return { x: 778, w: 54, ground: 'land', sparks: [[600, 190, 12], [104, 250, 8], [910, 380, 9], [470, 300, 7]] };
}

// ───────────────────────── 02 동해 티켓 · 띠 그림(검은 잉크) ─────────────────────────
export function busanBand(ctx, { INK, top, bottom }) {
  suspension(ctx, { x0: 60, x1: 940, t1: 300, t2: 700, topY: top + 12, deckY: bottom - 54, footY: bottom - 4, LINE: INK, SOLID: INK, BG: null, s: 2.2, lights: false, step: 13 });
}
export function jeonjuBand(ctx, { INK, top, bottom, TAU: _ }) {
  const tc = document.createElement('canvas'); tc.width = ctx.canvas.width; tc.height = ctx.canvas.height;
  const t = tc.getContext('2d'); t.lineCap = 'round'; t.lineJoin = 'round';
  // 지붕 세 채를 검게 채우고 기와골만 비운다
  const roofs = [[230, bottom - 40, 420, 150], [700, bottom - 20, 520, 190], [470, bottom - 6, 300, 96]];
  for (const [cx, ey, w, h] of roofs) {
    hanokRoof(t, cx, ey, w, h, INK, INK, { lw: 6, tiles: false });
    t.save(); t.globalCompositeOperation = 'destination-out'; t.lineWidth = 4.2;
    const up = h * 0.32, rw = w * 0.27;
    for (let x = cx - w * 0.43; x <= cx + w * 0.43; x += w / 22) {
      const d = Math.abs(x - cx);
      const yTop = d <= rw ? ey - h : ey - h + (h - up) * Math.min(1, (d - rw) / (w / 2 - rw));
      const yEave = d <= w * 0.24 ? ey : ey - up * Math.pow(Math.min(1, (d - w * 0.24) / (w * 0.26)), 2);
      if (yEave - yTop < 26) continue;
      t.beginPath(); t.moveTo(x, yTop + 16); t.lineTo(x, yEave - 10); t.stroke();
    }
    t.restore();
  }
  // 아래 땅선
  t.fillStyle = INK; t.fillRect(60, bottom - 6, 880, 8);
  ctx.drawImage(tc, 0, 0);
}

// ───────────────────────── 뒷면 끝점의 작은 그림 ─────────────────────────
export function gangneungMini(ctx, x, baseY, h, LINE, SOLID) { pavilion(ctx, x, baseY, h / 300, LINE, SOLID, null); }
export function busanMini(ctx, x, baseY, h, LINE, SOLID) {
  suspension(ctx, { x0: x - h * 0.62, x1: x + h * 0.62, t1: x - h * 0.3, t2: x + h * 0.3, topY: baseY - h * 0.92, deckY: baseY - h * 0.22, footY: baseY, LINE, SOLID, BG: null, s: 0.4, lights: false, step: 9 });
}
export function jeonjuMini(ctx, x, baseY, h, LINE) { hanokHouse(ctx, x, baseY, h * 1.15, h * 0.9, LINE, null, 1.6); }
