// 도시 4곳 추가(11/12 대표 선택: 서울 · 제주 · 춘천 · 안동)의 선화: 01 밤바다 포일 장면 · 02 티켓 띠 그림(검은 잉크).
// 도시 선화(art.js) · 관광지 선화(art-spots.js)와 같은 굵기 · 같은 손. 확실히 아는 큰 모양만, 상호 · 브랜드 없음.
// 해는 그리지 않고 달만 둔다(빛살 없음 · 욱일기 인상 금지).
import { TAU, rngFrom } from './draw.js';
import { hanokRoof, pine, moon, crescent } from './art.js';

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
const under = (f, x0 = 66, x1 = 934, base) => c => { c.moveTo(x0, base); for (let x = x0; x <= x1; x += 6) c.lineTo(x, f(x)); c.lineTo(x1, base); c.closePath(); };

// ───────────────────────── 01 밤바다 포일 · 도시 장면 ─────────────────────────
// 서울: 달 · 먼 바위산 능선 · 산 위 탑 · 강 건너 건물 줄 · 궁궐 지붕 · 한강 아치 다리
export function seoulNight(ctx, { LINE, SOLID, BG, HY }) {
  moon(ctx, 830, 232, 44, SOLID, LINE);
  const far = x => HY - 120 - 110 * G(x, 210, 90) - 70 * G(x, 330, 70) - 40 * G(x, 820, 160) - 5 * Math.sin(x * 0.09);
  const farP = under(far, 66, 934, HY);
  shape(ctx, farP, LINE, BG, 1.8);
  hatch(ctx, farP, LINE, { y0: HY - 330, y1: HY, step: 12, dx: -14, lw: 0.7 });
  const hill = x => HY - 62 - 118 * G(x, 610, 120);                          // 산 위 탑
  shape(ctx, under(hill, 440, 800, HY), LINE, BG, 2.2);
  const tx = 610, tb = hill(tx) + 4;
  ctx.fillStyle = BG; ctx.strokeStyle = LINE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(tx - 9, tb); ctx.lineTo(tx - 6, tb - 150); ctx.lineTo(tx + 6, tb - 150); ctx.lineTo(tx + 9, tb); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (const [y, w, h] of [[tb - 176, 46, 26], [tb - 198, 30, 12]]) { ctx.fillStyle = BG; ctx.fillRect(tx - w / 2, y, w, h); ctx.strokeRect(tx - w / 2, y, w, h); }
  ctx.fillStyle = SOLID; for (let x = tx - 18; x <= tx + 18; x += 9) ctx.fillRect(x - 1.5, tb - 166, 3, 3);
  ctx.beginPath(); ctx.moveTo(tx, tb - 198); ctx.lineTo(tx, tb - 262); ctx.stroke();
  ctx.beginPath(); ctx.arc(tx, tb - 266, 3.4, 0, TAU); ctx.fill();
  const r = rngFrom(131);                                                     // 강 건너 건물 줄
  for (let x = 70; x < 930;) {
    const w = 16 + r() * 26, tall = Math.abs(x - tx) < 120 ? 0.4 : 1, h = (24 + r() * 70) * tall;
    ctx.fillStyle = BG; ctx.fillRect(x, HY - 40 - h, w, h + 6); ctx.strokeStyle = LINE; ctx.lineWidth = 1.4; ctx.strokeRect(x, HY - 40 - h, w, h + 6);
    ctx.fillStyle = SOLID; for (let k = 0; k < 3; k++) ctx.fillRect(x + 4 + r() * (w - 8), HY - 40 - h + 6 + r() * (h - 8), 3, 3);
    x += w + 4 + r() * 6;
  }
  ctx.fillStyle = BG; ctx.fillRect(110, HY - 112, 210, 60); ctx.strokeStyle = LINE; ctx.lineWidth = 1.8; ctx.strokeRect(110, HY - 112, 210, 60);   // 궁궐: 몸채 · 기둥 · 지붕 둘
  for (let x = 120; x <= 310; x += 21) { ctx.beginPath(); ctx.moveTo(x, HY - 108); ctx.lineTo(x, HY - 54); ctx.stroke(); }
  hanokRoof(ctx, 215, HY - 112, 300, 56, LINE, BG, { lw: 2.4 });
  hanokRoof(ctx, 215, HY - 170, 190, 40, LINE, BG, { lw: 2.2 });
  const deck = HY - 30;                                                       // 한강 아치 다리
  ctx.fillStyle = BG; ctx.fillRect(66, deck - 8, 868, 12); ctx.strokeStyle = LINE; ctx.lineWidth = 2.4; ctx.strokeRect(66, deck - 8, 868, 12);
  for (let x0 = 66; x0 < 934; x0 += 174) {
    const x1 = Math.min(934, x0 + 174), cx = (x0 + x1) / 2, hw = (x1 - x0) / 2, h = 54;
    ctx.lineWidth = 2.6; ctx.beginPath(); for (let x = x0; x <= x1; x += 4) ctx.lineTo(x, deck - 8 - h * (1 - ((x - cx) / hw) ** 2)); ctx.stroke();
    ctx.lineWidth = 1; for (let x = x0 + 14; x < x1 - 6; x += 14) { ctx.beginPath(); ctx.moveTo(x, deck - 8); ctx.lineTo(x, deck - 8 - h * (1 - ((x - cx) / hw) ** 2)); ctx.stroke(); }
    ctx.fillStyle = BG; ctx.fillRect(x0 - 5, deck + 4, 10, HY - deck - 4); ctx.lineWidth = 1.6; ctx.strokeRect(x0 - 5, deck + 4, 10, HY - deck - 4);
  }
  return { x: 830, w: 50, sparks: [[480, 210, 12], [140, 240, 8], [740, 300, 7], [905, 400, 8]] };
}

// 제주: 달 · 넓게 누운 한라산(꼭대기 분화구) · 작은 오름 · 바다에 선 분화구 봉우리 · 돌담 · 유채꽃
export function jejuNight(ctx, { LINE, SOLID, BG, HY }) {
  moon(ctx, 160, 230, 42, SOLID, LINE);
  const halla = x => HY - 30 - 230 * Math.pow(G(x, 400, 300), 1.4) + 26 * G(x, 400, 26);
  const hp = under(halla, 66, 934, HY);
  shape(ctx, hp, LINE, BG, 2.4);
  hatch(ctx, hp, LINE, { y0: HY - 280, y1: HY, step: 14, dx: -10, lw: 0.7 });
  for (const [cx, w, h] of [[200, 60, 46], [270, 46, 30], [560, 70, 40]]) {    // 오름
    const f = x => HY - 18 - h * Math.pow(Math.max(0, 1 - ((x - cx) / w) ** 2), 0.7);
    shape(ctx, under(f, cx - w, cx + w, HY - 18), LINE, BG, 1.8);
  }
  const sx = 790, sb = HY - 4, top = HY - 130;                                // 분화구 봉우리(바다 쪽): 평평한 꼭대기 · 세로 골
  const peak = c => { c.moveTo(sx - 140, sb); c.quadraticCurveTo(sx - 110, sb - 30, sx - 88, top + 26); c.lineTo(sx - 70, top + 4); c.quadraticCurveTo(sx, top - 8, sx + 70, top + 4); c.lineTo(sx + 90, top + 30); c.quadraticCurveTo(sx + 112, sb - 30, sx + 140, sb); c.closePath(); };
  shape(ctx, peak, LINE, BG, 2.6);
  ctx.save(); ctx.beginPath(); peak(ctx); ctx.clip(); ctx.strokeStyle = LINE; ctx.lineWidth = 1.3;
  for (let x = sx - 128; x <= sx + 128; x += 16) { ctx.beginPath(); ctx.moveTo(x * 0.85 + sx * 0.15, top + 6); ctx.quadraticCurveTo(x + (x - sx) * 0.1, (top + sb) / 2, x + (x - sx) * 0.12, sb); ctx.stroke(); }
  ctx.restore();
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(sx, top + 2, 60, 7, 0, Math.PI, TAU); ctx.stroke();
  const r = rngFrom(141);                                                     // 돌담(왼쪽 바닷가) · 위로 유채꽃
  for (let x = 70; x < 600;) {
    const w = 18 + r() * 16, h = 13 + r() * 8, y = HY - 4 - (r() < 0.5 ? 0 : 14);
    ctx.fillStyle = BG; ctx.beginPath(); ctx.ellipse(x + w / 2, y - h / 2, w / 2, h / 2, (r() - 0.5) * 0.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = SOLID; ctx.beginPath(); ctx.arc(x + w * 0.35, y - h * 0.5, 1.6, 0, TAU); ctx.fill();
    x += w * 0.82;
  }
  ctx.fillStyle = SOLID;
  for (let n = 0; n < 120; n++) { const x = 74 + r() * 520, y = HY - 40 - r() * 34 * G(x, 330, 260); ctx.beginPath(); ctx.arc(x, y, 1.6 + r() * 1.6, 0, TAU); ctx.fill(); }
  return { x: 160, w: 46, sparks: [[520, 200, 12], [880, 230, 9], [640, 290, 7], [330, 250, 8]] };
}

// 춘천: 초승달 · 겹겹의 산 넷 · 물안개 줄 · 호수의 작은 섬 · 낮은 호수 다리 · 작은 나룻배
export function chuncheonNight(ctx, { LINE, SOLID, BG, HY }) {
  crescent(ctx, 780, 226, 40, SOLID, BG);
  const ridges = [
    [x => HY - 250 * G(x, 300, 180) - 150 * G(x, 700, 200) - 60, 0.7, 16],
    [x => HY - 170 * G(x, 520, 170) - 110 * G(x, 120, 130) - 46, 0.8, 13],
    [x => HY - 120 * G(x, 830, 150) - 90 * G(x, 380, 140) - 30, 0.9, 11],
    [x => HY - 60 * G(x, 220, 160) - 50 * G(x, 640, 120) - 14, 1.0, 9],
  ];
  ridges.forEach(([f, lw, step], i) => {
    const p = under(f, 66, 934, HY);
    shape(ctx, p, LINE, BG, 1.6 + i * 0.3);
    hatch(ctx, p, LINE, { y0: HY - 330, y1: HY, step, dx: -18, lw: lw * 0.8 });
    ctx.save(); ctx.fillStyle = BG;                                             // 물안개: 산 허리를 가로로 지운다
    const my = HY - 70 + i * 14; ctx.globalAlpha = 0.85; ctx.fillRect(66, my, 868, 8 + i * 2); ctx.restore();
  });
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.2; ctx.setLineDash([70, 22]);
  for (let k = 0; k < 3; k++) { ctx.lineDashOffset = k * 41; ctx.beginPath(); ctx.moveTo(80, HY - 66 + k * 16); ctx.lineTo(920, HY - 66 + k * 16); ctx.stroke(); }
  ctx.setLineDash([]);
  shape(ctx, c => c.ellipse(300, HY - 2, 120, 22, 0, Math.PI, TAU), LINE, BG, 2);   // 호수의 작은 섬 · 나무
  for (let x = 210; x <= 390; x += 26) pine(ctx, x, HY - 12 - 10 * G(x, 300, 60), 34 + 16 * G(x, 300, 60), (x % 3) - 1, x, LINE, BG);
  const deck = HY - 22;                                                       // 낮은 호수 다리(오른쪽)
  ctx.fillStyle = BG; ctx.fillRect(560, deck - 6, 374, 8); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.strokeRect(560, deck - 6, 374, 8);
  for (let x = 576; x < 934; x += 44) { ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, deck + 2); ctx.lineTo(x, HY); ctx.stroke(); }
  ctx.fillStyle = SOLID; for (let x = 580; x < 934; x += 22) ctx.fillRect(x, deck - 12, 3, 3);
  ctx.fillStyle = BG; ctx.beginPath(); ctx.moveTo(470, HY - 6); ctx.lineTo(530, HY - 6); ctx.lineTo(518, HY + 4); ctx.lineTo(482, HY + 4); ctx.closePath(); ctx.fill();   // 나룻배
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(500, HY - 6); ctx.lineTo(500, HY - 26); ctx.moveTo(500, HY - 22); ctx.lineTo(522, HY + 2); ctx.stroke();
  ctx.fillStyle = SOLID; ctx.beginPath(); ctx.arc(500, HY - 30, 4, 0, TAU); ctx.fill();
  return { x: 780, w: 40, sparks: [[480, 200, 12], [160, 230, 8], [650, 260, 7], [900, 330, 8]] };
}

// 안동: 보름달 · 강가의 높은 절벽(위에 소나무) · 강 굽이 안쪽 마을(초가 · 기와) · 둥근 나무 · 큰 소나무
export function andongNight(ctx, { LINE, SOLID, BG, HY }) {
  moon(ctx, 760, 226, 46, SOLID, LINE);
  const far = x => HY - 90 - 60 * G(x, 600, 200) - 40 * G(x, 880, 120);
  shape(ctx, under(far, 66, 934, HY), LINE, BG, 1.6);
  hatch(ctx, under(far, 66, 934, HY), LINE, { y0: HY - 220, y1: HY, step: 14, dx: -12, lw: 0.6 });
  const cliff = c => { c.moveTo(66, HY); c.lineTo(66, HY - 300); c.quadraticCurveTo(150, HY - 318, 230, HY - 296); c.lineTo(262, HY - 250); c.quadraticCurveTo(286, HY - 150, 300, HY - 60); c.lineTo(318, HY); c.closePath(); };
  shape(ctx, cliff, LINE, BG, 2.8);                                           // 절벽: 세로 결 · 가로 금
  hatch(ctx, cliff, LINE, { y0: HY - 320, y1: HY, step: 8, dx: -3, lw: 1 });
  ctx.save(); ctx.beginPath(); cliff(ctx); ctx.clip(); ctx.strokeStyle = LINE; ctx.lineWidth = 2;
  for (const y of [HY - 230, HY - 170, HY - 104]) { ctx.beginPath(); ctx.moveTo(66, y); ctx.quadraticCurveTo(180, y + 10, 320, y - 6); ctx.stroke(); }
  ctx.restore();
  for (const [x, h, l] of [[96, 70, 1], [150, 54, -1], [206, 64, 1]]) pine(ctx, x, HY - 300 - 6 * G(x, 150, 60), h, l, x, LINE, BG);
  const r = rngFrom(151);                                                     // 강 굽이 안쪽 마을
  ctx.fillStyle = BG; ctx.strokeStyle = LINE;
  for (const [x, h] of [[380, 40], [470, 52], [600, 46], [880, 50]]) { ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, HY - 28 - h * 0.6, h * 0.55, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, HY - 28 - h * 0.1); ctx.lineTo(x, HY - 20); ctx.stroke(); }
  const thatch = (x, w) => {                                                  // 초가: 둥근 볏짚 지붕 + 흙벽
    const y = HY - 20;
    ctx.fillStyle = BG; ctx.fillRect(x - w * 0.42, y - 24, w * 0.84, 24); ctx.lineWidth = 1.6; ctx.strokeRect(x - w * 0.42, y - 24, w * 0.84, 24);
    ctx.fillStyle = SOLID; ctx.fillRect(x - 5, y - 18, 10, 10);
    const roof = c => { c.moveTo(x - w / 2, y - 22); c.quadraticCurveTo(x - w / 2, y - 62, x, y - 64); c.quadraticCurveTo(x + w / 2, y - 62, x + w / 2, y - 22); c.closePath(); };
    shape(ctx, roof, LINE, BG, 2);
    ctx.save(); ctx.beginPath(); roof(ctx); ctx.clip(); ctx.lineWidth = 0.9;
    for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(x - w / 2, y - 22 - k * 8); ctx.quadraticCurveTo(x, y - 30 - k * 9, x + w / 2, y - 22 - k * 8); ctx.stroke(); }
    ctx.restore();
  };
  thatch(420, 74); thatch(540, 64); thatch(800, 70);
  ctx.fillStyle = BG; ctx.fillRect(630, HY - 50, 110, 30); ctx.lineWidth = 1.6; ctx.strokeRect(630, HY - 50, 110, 30);   // 기와집 하나
  ctx.fillStyle = SOLID; for (let x = 646; x < 730; x += 22) ctx.fillRect(x, HY - 42, 9, 12);
  hanokRoof(ctx, 685, HY - 50, 160, 36, LINE, BG, { lw: 2.2 });
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.2;                                 // 흙담
  ctx.beginPath(); ctx.moveTo(340, HY - 14); ctx.lineTo(934, HY - 14); ctx.stroke();
  for (let x = 344; x < 934; x += 18) { ctx.beginPath(); ctx.moveTo(x, HY - 14); ctx.lineTo(x, HY - 4 - r() * 2); ctx.stroke(); }
  pine(ctx, 900, HY - 4, 150, -1, 911, LINE, BG);
  return { x: 760, w: 52, sparks: [[480, 200, 12], [620, 290, 7], [360, 250, 8], [905, 330, 8]] };
}

// ───────────────────────── 02 티켓 · 띠 그림(검은 잉크, 위 748 · 아래 998) ─────────────────────────
const waterLines = (t, base, x0 = 60, x1 = 940) => { t.fillRect(x0, base - 2, x1 - x0, 6); for (let k = 0; k < 3; k++) { t.lineWidth = 5 - k * 1.2; t.setLineDash([60 + k * 26, 18 + k * 6]); t.lineDashOffset = k * 37; t.beginPath(); t.moveTo(x0, base + 18 + k * 16); t.lineTo(x1, base + 18 + k * 16); t.stroke(); } t.setLineDash([]); };
const fillUnder = (t, f, x0, x1, base) => { t.beginPath(); t.moveTo(x0, base); for (let x = x0; x <= x1; x += 6) t.lineTo(x, f(x)); t.lineTo(x1, base); t.closePath(); t.fill(); };

export function seoulBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const deck = bottom - 58, r = rngFrom(133);
    for (let x = 60; x < 940;) { const w = 18 + r() * 30, h = Math.abs(x - 640) < 90 ? 24 : 30 + r() * 80; t.fillRect(x, deck - h, w, h); x += w + 3; }
    fillUnder(t, x => deck - 6 - 70 * G(x, 640, 90), 520, 760, deck);
    t.fillRect(634, deck - 200, 12, 130); t.fillRect(618, deck - 222, 44, 24); t.fillRect(628, deck - 240, 24, 18); t.fillRect(638, deck - 290, 4, 50);
    t.fillRect(60, deck - 6, 880, 12);
    t.lineWidth = 5;
    for (let x0 = 60; x0 < 940; x0 += 176) { const x1 = Math.min(940, x0 + 176), cx = (x0 + x1) / 2, hw = (x1 - x0) / 2; t.beginPath(); for (let x = x0; x <= x1; x += 4) t.lineTo(x, deck - 6 - 44 * (1 - ((x - cx) / hw) ** 2)); t.stroke(); }
    waterLines(t, bottom - 40);
    t.globalCompositeOperation = 'destination-out';
    for (let x = 90; x < 930; x += 24) if (Math.abs(x - 640) > 100) t.fillRect(x, deck - 26, 4, 6);
  });
}
export function jejuBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const base = bottom - 60;
    fillUnder(t, x => base - 150 * Math.pow(G(x, 360, 260), 1.4) + 18 * G(x, 360, 22), 60, 940, base);
    t.beginPath(); t.moveTo(640, base); t.quadraticCurveTo(680, base - 30, 700, top + 40); t.lineTo(716, top + 22); t.quadraticCurveTo(790, top + 12, 864, top + 22); t.lineTo(880, top + 44); t.quadraticCurveTo(904, base - 30, 940, base); t.closePath(); t.fill();
    waterLines(t, base, 560, 940);
    t.fillRect(60, base - 2, 500, bottom - base + 2);
    t.globalCompositeOperation = 'destination-out';
    const r = rngFrom(143);
    for (let x = 70; x < 550; x += 26) for (let y = base + 10; y < bottom - 6; y += 18) { t.beginPath(); t.ellipse(x + (y % 36 ? 12 : 0), y, 10 + r() * 3, 6, 0, 0, TAU); t.fill(); }
    t.lineWidth = 2.5; for (let x = 712; x < 870; x += 18) { t.beginPath(); t.moveTo(x, top + 34); t.lineTo(x + (x - 790) * 0.25, base - 6); t.stroke(); }
  });
}
export function chuncheonBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const base = bottom - 54;
    fillUnder(t, x => base - 40 - 150 * G(x, 280, 170) - 100 * G(x, 720, 190), 60, 940, base);
    t.globalCompositeOperation = 'destination-out';
    t.fillRect(60, base - 74, 880, 10); t.fillRect(60, base - 44, 880, 6);
    t.globalCompositeOperation = 'source-over';
    fillUnder(t, x => base - 14 - 60 * G(x, 520, 160) - 40 * G(x, 120, 120), 60, 940, base);
    t.globalCompositeOperation = 'destination-out'; t.fillRect(60, base - 24, 880, 5);
    t.globalCompositeOperation = 'source-over';
    waterLines(t, base);
    t.beginPath(); t.moveTo(440, base + 10); t.lineTo(520, base + 10); t.lineTo(504, base + 24); t.lineTo(456, base + 24); t.closePath(); t.fill();
  });
}
export function andongBand(ctx, { INK, top, bottom }) {
  offscreen(ctx, t => {
    t.fillStyle = t.strokeStyle = INK;
    const base = bottom - 54;
    t.beginPath(); t.moveTo(60, base); t.lineTo(60, top + 34); t.quadraticCurveTo(150, top + 22, 240, top + 40); t.quadraticCurveTo(272, base - 80, 300, base); t.closePath(); t.fill();
    for (const [x, h] of [[100, 50], [170, 40]]) { t.fillRect(x - 3, top + 30 - h, 6, h); t.beginPath(); t.ellipse(x, top + 30 - h, 34, 10, 0, 0, TAU); t.fill(); t.beginPath(); t.ellipse(x + 8, top + 40 - h * 0.5, 24, 8, 0, 0, TAU); t.fill(); }
    for (const [x, w] of [[400, 90], [540, 80], [800, 86]]) { t.fillRect(x - w * 0.4, base - 30, w * 0.8, 30); t.beginPath(); t.moveTo(x - w / 2, base - 26); t.quadraticCurveTo(x - w / 2, base - 74, x, base - 76); t.quadraticCurveTo(x + w / 2, base - 74, x + w / 2, base - 26); t.closePath(); t.fill(); }
    t.fillRect(626, base - 36, 108, 36); hanokRoof(t, 680, base - 36, 170, 36, INK, INK, { lw: 6, tiles: false });
    waterLines(t, base);
    t.globalCompositeOperation = 'destination-out'; t.lineWidth = 3;
    for (const [x, w] of [[400, 90], [540, 80], [800, 86]]) for (let k = 1; k < 4; k++) { t.beginPath(); t.moveTo(x - w / 2 + 6, base - 30 - k * 11); t.quadraticCurveTo(x, base - 40 - k * 12, x + w / 2 - 6, base - 30 - k * 11); t.stroke(); }
    t.fillRect(395, base - 20, 10, 14); t.fillRect(535, base - 20, 10, 14); t.fillRect(795, base - 20, 10, 14);
  });
}
