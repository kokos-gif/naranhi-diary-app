// 도시 카드 시안: 그리기 도구 + 앞면 시안 1~3.
// 그림은 전부 캔버스 코드로 그린다(생성 이미지 없음). 한 디자인을 두 번 그린다:
//   color = 인쇄된 색 / mask = 빛 반사 지도 (R 박이 올라갈 자리 · G 반짝이 · B 색 위에 얹는 빛)
// 등급: C = 인쇄만 · B = R 자리에 금박 · A = R 자리에 홀로그램 + 색 위 무지개빛 + 반짝이

const W = 1000, H = 1400, TAU = Math.PI * 2;
const KR = '"Pretendard","Noto Sans KR","Malgun Gothic",sans-serif';
const GEO = '"Montserrat","Pretendard","Segoe UI",sans-serif';
const TALL = '"Anton","Bebas Neue","Impact",sans-serif';

let MODE = 'color';
let GRADE = 'C';
const GRADE_N = { C: 1, B: 2, A: 3 };
const c = (color, mask = '#000') => (MODE === 'color' ? color : mask);

// 씨앗 난수(같은 씨앗 = 같은 무늬)
const rngFrom = seed => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// ───────────────────────── 그리기 도구 ─────────────────────────
// bg 가 없으면 투명 바탕(반투명 카드용). scale 은 확대해도 선명해야 하는 면(뒷면 지도)에 쓴다
function begin(bg, scale = 1) {
  const cv = document.createElement('canvas');
  cv.width = W * scale; cv.height = H * scale;
  const ctx = cv.getContext('2d');
  ctx.scale(scale, scale);
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  return ctx;
}
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

function grain(ctx, seed, alpha, n = 14000) {
  const r = rngFrom(seed);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = r() < 0.5 ? `rgba(255,255,255,${alpha * r()})` : `rgba(0,0,0,${alpha * r()})`;
    ctx.fillRect(r() * W, r() * H, 1.6, 1.6);
  }
}

// 작은 글자
function T(ctx, s, x, y, o = {}) {
  const { size = 20, weight = 700, family = GEO, fill, align = 'center', ls = 0, italic = false, rot = 0 } = o;
  ctx.save();
  ctx.translate(x + (align === 'center' && !rot ? ls / 2 : 0), y);
  if (rot) ctx.rotate(rot);
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
  ctx.letterSpacing = ls + 'px';
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = fill; ctx.fillText(s, 0, 0);
  ctx.restore();
}

// 큰 글자: 잉크의 위·높이·너비를 직접 지정한다(글꼴마다 다른 여백을 재서 맞춤)
function block(ctx, s, o) {
  const { x, top, h, w = 0, family = KR, weight = 900, align = 'center', fill, stroke, lw = 0, shadow, italic = false } = o;
  const f = px => `${italic ? 'italic ' : ''}${weight} ${px}px ${family}`;
  ctx.save();
  ctx.letterSpacing = '0px'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = f(200);
  let m = ctx.measureText(s);
  const size = 200 * h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
  ctx.font = f(size);
  m = ctx.measureText(s);
  const natural = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const sx = w ? w / natural : 1;
  const inkW = natural * sx;
  const left = align === 'center' ? x - inkW / 2 : align === 'right' ? x - inkW : x;
  const base = top + m.actualBoundingBoxAscent;
  const put = (dx, dy, fillC, strokeC) => {
    ctx.save();
    ctx.translate(left + dx, base + dy); ctx.scale(sx, 1);
    if (strokeC && lw) { ctx.strokeStyle = strokeC; ctx.lineWidth = lw / sx; ctx.strokeText(s, m.actualBoundingBoxLeft, 0); }
    if (fillC) { ctx.fillStyle = fillC; ctx.fillText(s, m.actualBoundingBoxLeft, 0); }
    ctx.restore();
  };
  if (shadow) put(shadow.dx, shadow.dy, shadow.color, shadow.color);
  put(0, 0, null, stroke);
  put(0, 0, fill, null);
  ctx.restore();
  return { left, right: left + inkW, bottom: top + h };
}

// 원을 따라 도는 글자
function ringText(ctx, s, cx, cy, r, size, fill, family = GEO, weight = 800) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`; ctx.fillStyle = fill; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const step = TAU / s.length;
  for (let i = 0; i < s.length; i++) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(i * step - Math.PI / 2); ctx.translate(0, -r);
    ctx.fillText(s[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

// 울산바위 능선(0~1 가로, 0~1 높이). 바위 봉우리가 줄지어 선 모양
const ROCK = [[0, 0], [0.04, 0.18], [0.09, 0.3], [0.13, 0.26], [0.17, 0.5], [0.21, 0.63], [0.25, 0.56], [0.29, 0.8], [0.33, 0.93], [0.37, 0.85], [0.41, 1], [0.46, 0.9], [0.5, 0.96], [0.55, 0.74], [0.59, 0.82], [0.64, 0.6], [0.69, 0.66], [0.74, 0.44], [0.8, 0.5], [0.86, 0.28], [0.92, 0.2], [1, 0]];
function rockPath(ctx, x, base, w, h, close = true) {
  ctx.moveTo(x, base);
  for (const [px, py] of ROCK) ctx.lineTo(x + px * w, base - py * h);
  if (close) ctx.closePath();
}

// 네 갈래 반짝임
function sparkPath(ctx, x, y, s) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, r = i % 2 ? s * 0.22 : s;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}
const spark4 = (ctx, x, y, s) => { sparkPath(ctx, x, y, s); ctx.fill(); };

function barcode(ctx, x, y, w, h, seed) {
  const r = rngFrom(seed);
  let px = x;
  while (px < x + w - 4) {
    const bw = 2 + Math.floor(r() * 4) * 2.5;
    if (px + bw > x + w) break;
    ctx.fillRect(px, y, bw, h);
    px += bw + 3 + Math.floor(r() * 3) * 3;
  }
}

// 장식용 네모 코드(읽히는 QR 이 아니다)
function fakeCode(ctx, x, y, size, n, seed) {
  const r = rngFrom(seed), u = size / n;
  const finder = (cx, cy) => cx < 7 && cy < 7 || cx >= n - 7 && cy < 7 || cx < 7 && cy >= n - 7;
  for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
    const on = r() < 0.48;
    if (!finder(cx, cy) && on) ctx.fillRect(x + cx * u, y + cy * u, u + 0.4, u + 0.4);
  }
  for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    ctx.fillRect(x + fx * u, y + fy * u, 7 * u, 7 * u);
    ctx.clearRect(x + (fx + 1) * u, y + (fy + 1) * u, 5 * u, 5 * u);
  }
  return finderFill => {
    for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      ctx.fillStyle = finderFill.bg; ctx.fillRect(x + (fx + 1) * u, y + (fy + 1) * u, 5 * u, 5 * u);
      ctx.fillStyle = finderFill.ink; ctx.fillRect(x + (fx + 2) * u, y + (fy + 2) * u, 3 * u, 3 * u);
    }
  };
}

function starburst(ctx, cx, cy, r, n, depth) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = i * Math.PI / n, rad = i % 2 ? r * (1 - depth) : r;
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  ctx.closePath();
}

// ───────────────────────── 시안 1 · 밤바다 포일 ─────────────────────────
// 검은 무광 바탕에 선화. 동해 해돋이의 빛살 · 울산바위 · 대관람차, 굵은 "속초"가 바다 줄무늬로 풀린다.
function drawNight() {
  const ctx = begin(c('#0d0e13'));
  if (MODE === 'color') {
    const g = ctx.createRadialGradient(500, 520, 60, 500, 620, 900);
    g.addColorStop(0, '#1b1c27'); g.addColorStop(1, '#0a0a0f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    grain(ctx, 7, 0.05);
  }
  const LINE = c('#8b90a6', '#ff0000');   // 박 선
  const SOLID = c('#c9cddd', '#ffff00');  // 박 면 + 반짝이
  ctx.strokeStyle = LINE; ctx.fillStyle = LINE;

  // 테두리
  ctx.lineWidth = 4; rr(ctx, 30, 30, 940, 1340, 44); ctx.stroke();
  ctx.lineWidth = 1.5; rr(ctx, 46, 46, 908, 1308, 32); ctx.stroke();

  // 모서리(점대칭): 왼쪽 위 = 글자 표식, 오른쪽 위 = 등급 점(채운 개수 = 등급)
  for (let k = 0; k < 2; k++) {
    ctx.save();
    if (k) { ctx.translate(W, H); ctx.rotate(Math.PI); }
    block(ctx, '속', { x: 106, top: 84, h: 56, fill: SOLID });
    T(ctx, '001', 106, 176, { family: TALL, weight: 400, size: 22, ls: 4, fill: LINE });
    ctx.fillStyle = SOLID; ctx.strokeStyle = LINE; ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const dx = 842 + i * 30, dy = 106;
      ctx.beginPath(); ctx.moveTo(dx, dy - 10); ctx.lineTo(dx + 10, dy); ctx.lineTo(dx, dy + 10); ctx.lineTo(dx - 10, dy); ctx.closePath();
      if (i < GRADE_N[GRADE]) ctx.fill(); else ctx.stroke();
    }
    ctx.restore();
  }

  // 머리글
  T(ctx, 'EAST SEA COLLECTION', 500, 112, { size: 15, ls: 9, fill: LINE });
  ctx.strokeStyle = LINE; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(360, 134); ctx.lineTo(484, 134); ctx.moveTo(516, 134); ctx.lineTo(640, 134); ctx.stroke();
  ctx.fillStyle = SOLID; spark4(ctx, 500, 134, 9);

  // 장면
  const HY = 620, WX = 742, WY = 448, WR = 142;
  // 빛살 · 해: 바위와 관람차 자리는 비운다
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, HY);
  ctx.moveTo(WX + WR + 16, WY); ctx.arc(WX, WY, WR + 16, 0, TAU);
  rockPath(ctx, 66, HY, 380, 168);
  ctx.clip('evenodd');
  ctx.strokeStyle = LINE;
  for (let i = 0; i <= 64; i++) {
    const a = Math.PI + (i / 64) * Math.PI;
    const r0 = 176, r1 = i % 4 === 0 ? 430 : i % 2 === 0 ? 372 : 318;
    ctx.lineWidth = i % 4 === 0 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(500 + Math.cos(a) * r0, HY + Math.sin(a) * r0);
    ctx.lineTo(500 + Math.cos(a) * r1, HY + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  for (const r of [104, 124, 152]) { ctx.beginPath(); ctx.arc(500, HY, r, Math.PI, TAU); ctx.stroke(); }
  ctx.fillStyle = SOLID; ctx.beginPath(); ctx.arc(500, HY, 78, Math.PI, TAU); ctx.fill();
  ctx.restore();

  // 울산바위: 세로 결 + 윤곽
  ctx.save();
  ctx.beginPath(); rockPath(ctx, 66, HY, 380, 168); ctx.clip();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1;
  for (let x = 70; x < 450; x += 9) { ctx.beginPath(); ctx.moveTo(x, HY - 180); ctx.lineTo(x - 26, HY); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = LINE; ctx.lineWidth = 3.2;
  ctx.beginPath(); rockPath(ctx, 66, HY, 380, 168, false); ctx.stroke();

  // 대관람차
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(WX, WY); ctx.lineTo(WX - 62, HY); ctx.moveTo(WX, WY); ctx.lineTo(WX + 62, HY); ctx.stroke();
  ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(WX, WY, WR, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(WX, WY, WR - 14, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(WX, WY, 52, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16 + 0.1;
    ctx.beginPath(); ctx.moveTo(WX, WY); ctx.lineTo(WX + Math.cos(a) * WR, WY + Math.sin(a) * WR); ctx.stroke();
  }
  ctx.fillStyle = SOLID;
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16 + 0.1;
    ctx.beginPath(); ctx.arc(WX + Math.cos(a) * WR, WY + Math.sin(a) * WR, 10.5, 0, TAU); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(WX, WY, 15, 0, TAU); ctx.fill();

  // 수평선 · 물결
  ctx.strokeStyle = LINE; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(66, HY); ctx.lineTo(934, HY); ctx.stroke();
  const wr = rngFrom(11);
  for (let k = 0; k < 5; k++) {
    const y = HY + 24 + k * 20;
    ctx.lineWidth = 2.4 - k * 0.3;
    ctx.setLineDash([50 + wr() * 110, 12 + wr() * 30]); ctx.lineDashOffset = wr() * 140;
    ctx.beginPath();
    for (let x = 74; x <= 926; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.021 + k * 1.3) * 4);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 하늘의 반짝임
  ctx.fillStyle = SOLID;
  spark4(ctx, 152, 300, 17); spark4(ctx, 250, 214, 8); spark4(ctx, 884, 236, 13); spark4(ctx, 648, 176, 7);

  // 큰 글자: 아래로 갈수록 바다 줄무늬에 잘려 나간다(따로 그려서 줄무늬만 지움)
  const tc = document.createElement('canvas'); tc.width = W; tc.height = H;
  const t = tc.getContext('2d');
  block(t, '속초', { x: 500, top: 772, h: 436, w: 836, fill: SOLID });
  t.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 9; k++) t.fillRect(0, 1020 + k * 22, W, 1.6 + k * 1.05);
  ctx.drawImage(tc, 0, 0);

  // 아래 글줄
  T(ctx, 'SOKCHO', 500, 1298, { family: TALL, weight: 400, size: 62, ls: 36, fill: LINE });
  ctx.fillStyle = SOLID; spark4(ctx, 246, 1276, 12); spark4(ctx, 754, 1276, 12);
  T(ctx, '38.2070°N 128.5918°E  ·  SEORAK 1,708M  ·  NO.001', 500, 1334, { weight: 600, size: 12.5, ls: 4, fill: LINE });
  return ctx.canvas;
}

// ───────────────────────── 시안 2 · 동해 티켓 ─────────────────────────
// 해돋이 하늘에서 바다로 흐르는 색 위에 검은 무광 글자. 양옆에 절취 홈, 봉인 스티커.
function drawTicket() {
  const ctx = begin('#000');
  const INK = c('#0a0a0f', '#000');
  if (MODE === 'color') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#ff3f9c'); g.addColorStop(0.27, '#ff7b47'); g.addColorStop(0.47, '#ffd23f');
    g.addColorStop(0.56, '#8af2dc'); g.addColorStop(0.76, '#1ec9ff'); g.addColorStop(1, '#3f8bff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.filter = 'blur(90px)';
    const blob = (x, y, rx, ry, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); };
    blob(900, 180, 300, 260, '#25d0ff'); blob(120, 620, 260, 220, '#ffe14a'); blob(880, 860, 280, 240, '#ff4fa8'); blob(180, 1280, 320, 200, '#27e0d0');
    ctx.restore();
    grain(ctx, 21, 0.045);
  } else {
    ctx.fillStyle = 'rgb(0,26,215)'; ctx.fillRect(0, 0, W, H);
  }
  // 흐르는 가는 선
  ctx.strokeStyle = c('rgba(255,255,255,0.3)', 'rgb(150,96,235)'); ctx.lineWidth = 1.5;
  for (let i = 0; i < 92; i++) {
    const y0 = i * 16 - 30;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 10) ctx.lineTo(x, y0 + 20 * Math.sin(x * 0.006 + i * 0.21) + 9 * Math.sin(x * 0.017 - i * 0.13));
    ctx.stroke();
  }

  // 머리: 꼬리표 + 표 이름
  ctx.fillStyle = INK; rr(ctx, 60, 60, 150, 58, 10); ctx.fill();
  T(ctx, 'E-01', 135, 104, { family: TALL, weight: 400, size: 38, ls: 3, fill: c('#ffffff', '#ff0000') });
  T(ctx, 'EAST SEA PASS*', 236, 101, { weight: 800, size: 27, italic: true, align: 'left', fill: INK });

  // 큰 글자
  block(ctx, '속초', { x: 60, top: 152, h: 286, w: 610, align: 'left', fill: INK });
  block(ctx, 'SOK', { x: 60, top: 472, h: 250, w: 880, align: 'left', family: GEO, fill: INK });
  block(ctx, 'CHO', { x: 60, top: 748, h: 250, w: 880, align: 'left', family: GEO, fill: INK });

  // 봉인 스티커
  const SX = 806, SY = 296, SR = 122;
  ctx.fillStyle = c('#e6ebf3', '#ffff00'); starburst(ctx, SX, SY, SR, 22, 0.1); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(SX, SY, SR - 44, 0, TAU); ctx.stroke();
  ringText(ctx, 'EAST·SEA·SOKCHO·NO.001·', SX, SY, SR - 27, 17, INK);
  block(ctx, '속', { x: SX, top: SY - 44, h: 88, fill: INK });

  // 정보 줄(시안용 예시 값)
  const info = [['DATE', '2026.11.14'], ['FROM', 'SEOUL'], ['GRADE', GRADE]];
  info.forEach(([k, v], i) => {
    const x = 62 + i * 300;
    T(ctx, k, x, 1030, { weight: 700, size: 13, ls: 4, align: 'left', fill: INK });
    T(ctx, v, x, 1064, { weight: 900, size: 28, ls: 1, align: 'left', fill: INK });
  });

  // 절취선 + 꼬리
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'butt'; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(44, 1092); ctx.lineTo(956, 1092); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round';
  ctx.fillStyle = INK; barcode(ctx, 62, 1136, 876, 150, 380);
  T(ctx, '0 33380 00001 4', 62, 1334, { weight: 800, size: 22, ls: 12, align: 'left', fill: INK });
  T(ctx, '38.2070°N  128.5918°E', 938, 1334, { weight: 800, size: 17, ls: 3, align: 'right', fill: INK });
  return ctx.canvas;
}

// ───────────────────────── 시안 3 · 파도 카드 ─────────────────────────
// 위: 물결 띠가 겹겹이 밀려오는 바다 위에 울산바위 · 대관람차 · 굵은 흰 글자.
// 아래(절취 꼬리): 바코드 · 네모 코드 · 별 도장(채운 개수 = 등급) · 등급 딱지.
function drawWave() {
  const NAVY = '#27324a', CREAM = '#f3ead6', RED = '#fe5f55', YEL = '#fdb614', PAPER = '#fffdf6';
  const SPLIT = 940, HY = 430;
  const ctx = begin(c(CREAM));
  if (MODE === 'color') grain(ctx, 33, 0.035);
  const FOIL = c(NAVY, '#ff0000');

  ctx.save();
  rr(ctx, 54, 54, 892, 1292, 30); ctx.clip();
  // 하늘 + 망점(위로 갈수록 굵다)
  ctx.fillStyle = c('#4fbcff', 'rgb(0,0,90)'); ctx.fillRect(54, 54, 892, HY - 40);
  ctx.fillStyle = c('#2ea6f5', 'rgb(0,20,150)');
  for (let row = 0; row < 11; row++) {
    const y = 76 + row * 22, r = 7.5 * (1 - row / 11);
    for (let x = 66 + (row % 2) * 11; x < 946; x += 22) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  }
  // 해(빛살 없이 수평선에 걸린 반원)
  ctx.fillStyle = c(YEL, 'rgb(0,255,255)'); ctx.beginPath(); ctx.arc(522, HY, 108, 0, TAU); ctx.fill();
  ctx.strokeStyle = c(NAVY); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(522, HY, 108, 0, TAU); ctx.stroke();
  // 울산바위
  ctx.save();
  ctx.beginPath(); rockPath(ctx, 54, HY + 6, 400, 214); ctx.fillStyle = c(NAVY); ctx.fill(); ctx.clip();
  ctx.strokeStyle = c('#3a496a'); ctx.lineWidth = 12;
  for (let x = 20; x < 520; x += 36) { ctx.beginPath(); ctx.moveTo(x, 200); ctx.lineTo(x - 60, 440); ctx.stroke(); }
  ctx.restore();
  // 대관람차
  const wx = 768, wy = 282, wr = 134;
  ctx.strokeStyle = c(NAVY); ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx - 70, HY + 6); ctx.moveTo(wx, wy); ctx.lineTo(wx + 70, HY + 6); ctx.stroke();
  ctx.lineWidth = 24; ctx.beginPath(); ctx.arc(wx, wy, wr, 0, TAU); ctx.stroke();
  ctx.strokeStyle = c('#fff8e6', 'rgb(255,120,0)'); ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(wx, wy, wr, 0, TAU); ctx.stroke();
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12 + 0.13;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * (wr - 8), wy + Math.sin(a) * (wr - 8)); ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12 + 0.13, gx = wx + Math.cos(a) * wr, gy = wy + Math.sin(a) * wr;
    ctx.fillStyle = c(i % 2 ? RED : YEL, 'rgb(0,90,220)'); ctx.strokeStyle = c(NAVY); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(gx, gy, 16, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = c(YEL, 'rgb(0,255,255)'); ctx.strokeStyle = c(NAVY); ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(wx, wy, 21, 0, TAU); ctx.fill(); ctx.stroke();

  // 바다: 물결 띠가 겹겹이. 아래로 갈수록 짙어지고, 물마루는 끊어진 흰 선
  const waveY = (x, k) => HY + k * 44 + 14 * Math.sin(x * 0.0155 + k * 1.9) + 5 * Math.sin(x * 0.041 + k * 0.7);
  for (let k = 0; k < 13; k++) {
    ctx.beginPath(); ctx.moveTo(40, waveY(40, k));
    for (let x = 48; x <= 960; x += 8) ctx.lineTo(x, waveY(x, k));
    ctx.lineTo(960, SPLIT + 60); ctx.lineTo(40, SPLIT + 60); ctx.closePath();
    ctx.fillStyle = c(`hsl(${204 + k}, 92%, ${57 - k * 2.1 + (k % 2 ? 3.5 : 0)}%)`, `rgb(0,${k % 2 ? 50 : 0},${150 + (k % 3) * 35})`);
    ctx.fill();
    ctx.strokeStyle = c('#ffffff', 'rgb(255,90,0)'); ctx.lineWidth = 5;
    ctx.setLineDash([70 + (k * 37) % 90, 46 + (k * 23) % 50]); ctx.lineDashOffset = (k * 61) % 160;
    ctx.beginPath(); ctx.moveTo(40, waveY(40, k));
    for (let x = 48; x <= 960; x += 8) ctx.lineTo(x, waveY(x, k));
    ctx.stroke(); ctx.setLineDash([]);
  }

  // 절취 꼬리: 종이 바탕 + 점선(톱니는 카드 아래 가장자리를 실제로 파낸다 — card.js cardShape)
  ctx.fillStyle = c(CREAM); ctx.fillRect(40, SPLIT, 920, 460);
  ctx.strokeStyle = c(NAVY); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(54, SPLIT); ctx.lineTo(946, SPLIT); ctx.stroke();
  ctx.strokeStyle = c(NAVY); ctx.lineWidth = 3; ctx.lineCap = 'butt'; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(60, SPLIT + 16); ctx.lineTo(940, SPLIT + 16); ctx.stroke();
  ctx.setLineDash([]); ctx.lineCap = 'round';
  ctx.restore();

  // 틀
  ctx.strokeStyle = FOIL; ctx.lineWidth = 10; rr(ctx, 54, 54, 892, 1292, 30); ctx.stroke();

  // 모서리 표식(왼쪽 위): 글자 + 물결
  ctx.fillStyle = c(CREAM); ctx.strokeStyle = c(NAVY); ctx.lineWidth = 8;
  ctx.beginPath(); ctx.roundRect(50, 50, 134, 188, [26, 0, 26, 0]); ctx.fill(); ctx.stroke();
  block(ctx, '속', { x: 117, top: 80, h: 72, fill: c(NAVY) });
  ctx.strokeStyle = c(NAVY); ctx.lineWidth = 6;
  for (let i = 0; i < 2; i++) {
    const y = 186 + i * 20;
    ctx.beginPath(); ctx.moveTo(86, y); ctx.quadraticCurveTo(101, y - 15, 117, y); ctx.quadraticCurveTo(133, y + 15, 148, y); ctx.stroke();
  }

  // 큰 글자: 바다 위에 뜬 흰 글자, 남색 그림자
  block(ctx, '속초', { x: 500, top: 560, h: 290, w: 640, fill: c('#ffffff', '#ffff00'), stroke: c(NAVY), lw: 18, shadow: { dx: 13, dy: 13, color: c(NAVY) } });
  T(ctx, 'SOKCHO · EAST SEA', 500, 906, { family: TALL, weight: 400, size: 30, ls: 12, fill: c('#ffffff', 'rgb(255,60,0)') });

  // ── 꼬리 안 ──
  const INK = c(NAVY);
  // 바코드 딱지
  ctx.fillStyle = c(PAPER); ctx.strokeStyle = INK; ctx.lineWidth = 5; rr(ctx, 74, 976, 566, 216, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; barcode(ctx, 96, 996, 522, 136, 7);
  T(ctx, 'SOK.EASTSEA.CTY–001', 96, 1172, { weight: 800, size: 23, ls: 2, align: 'left', fill: INK });
  // 세로 글줄
  T(ctx, 'SOK–CTY–26.11.14', 674, 1190, { weight: 800, size: 19.5, ls: 2, align: 'left', rot: -Math.PI / 2, fill: INK });
  // 네모 코드(장식)
  ctx.fillStyle = c(PAPER); ctx.strokeStyle = INK; ctx.lineWidth = 5; rr(ctx, 694, 976, 232, 216, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  const eyes = fakeCode(ctx, 716, 990, 188, 25, 380);
  eyes({ bg: c(PAPER), ink: INK });
  // 별 도장 셋: 채운 별의 수가 등급
  for (let i = 0; i < 3; i++) {
    const cx = 122 + i * 104, cy = 1270;
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 45, 0, TAU); ctx.stroke();
    sparkPath(ctx, cx, cy, 32);
    if (i < GRADE_N[GRADE]) { ctx.fillStyle = c(NAVY, '#ffff00'); ctx.fill(); }
    else { ctx.strokeStyle = c('#b9b2a1'); ctx.lineWidth = 3; ctx.stroke(); }
  }
  T(ctx, 'NO.001', 520, 1268, { family: TALL, weight: 400, size: 40, ls: 4, fill: INK });
  T(ctx, '38.2070°N 128.5918°E', 520, 1300, { weight: 700, size: 12.5, ls: 2, fill: INK });
  // 등급 딱지(살짝 기울임)
  ctx.save();
  ctx.translate(800, 1268); ctx.rotate(-0.07);
  ctx.fillStyle = c(NAVY); rr(ctx, -122, -36, 256, 88, 8); ctx.fill();
  ctx.fillStyle = c(RED, 'rgb(0,0,140)'); rr(ctx, -130, -44, 256, 88, 8); ctx.fill();
  ctx.strokeStyle = c(NAVY); ctx.lineWidth = 5; ctx.stroke();
  T(ctx, `GRADE ${GRADE}`, -2, 17, { weight: 900, size: 44, ls: 1, fill: c('#fff8e6', '#ff0000') });
  ctx.restore();
  return ctx.canvas;
}

// ───────────────────────── 내보내기 ─────────────────────────
export const setMode = m => { MODE = m; };
export const setGradeLetter = g => { GRADE = g; };
export const gradeLetter = () => GRADE;
export const gradeN = () => GRADE_N[GRADE];
export const isColor = () => MODE === 'color';
export { W, H, TAU, KR, GEO, TALL, c, rngFrom, begin, rr, grain, T, block, ringText, rockPath, sparkPath, spark4, barcode, fakeCode, starburst, drawNight, drawTicket, drawWave };
