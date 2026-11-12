// 도시 카드 시안: 앞면 시안 4(유리 포일) · 5(푸른 박) + 작은 그림. 뒷면 경로 지도는 back.js.
import { W, H, TAU, KR, GEO, TALL, c, rngFrom, begin, rr, grain, T, block, rockPath, sparkPath, spark4, gradeN, gradeLetter, isColor } from './draw.js';

// ───────────────────────── 작은 그림 ─────────────────────────
export function wheelLine(ctx, x, y, r, baseY, LINE, SOLID, n = 16) {
  ctx.strokeStyle = LINE; ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.5, r * 0.035);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - r * 0.44, baseY); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.44, baseY); ctx.stroke();
  ctx.lineWidth = Math.max(1.5, r * 0.032); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.012);
  ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.36, 0, TAU); ctx.stroke();
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n + 0.1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke();
  }
  ctx.fillStyle = SOLID;
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n + 0.1;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, Math.max(2, r * 0.075), 0, TAU); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(x, y, Math.max(2.5, r * 0.1), 0, TAU); ctx.fill();
}

export function lighthouse(ctx, x, baseY, h, LINE, SOLID) {
  const bw = h * 0.17, tw = h * 0.105, bodyH = h * 0.66, topY = baseY - bodyH;
  ctx.strokeStyle = LINE; ctx.lineWidth = Math.max(1.5, h * 0.012); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - bw, baseY); ctx.lineTo(x - tw, topY); ctx.lineTo(x + tw, topY); ctx.lineTo(x + bw, baseY); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = SOLID;
  for (const [a, b] of [[0.22, 0.4], [0.62, 0.8]]) {
    const y0 = baseY - bodyH * a, y1 = baseY - bodyH * b, w0 = bw + (tw - bw) * a, w1 = bw + (tw - bw) * b;
    ctx.beginPath(); ctx.moveTo(x - w0, y0); ctx.lineTo(x - w1, y1); ctx.lineTo(x + w1, y1); ctx.lineTo(x + w0, y0); ctx.closePath(); ctx.fill();
  }
  const gy = topY - h * 0.03, lh = h * 0.13, lw = tw * 0.8, ry = gy - lh;
  ctx.beginPath(); ctx.rect(x - tw * 1.55, gy, tw * 3.1, h * 0.03); ctx.stroke();
  ctx.beginPath(); ctx.rect(x - lw, ry, lw * 2, lh); ctx.moveTo(x, ry); ctx.lineTo(x, gy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - lw * 1.3, ry); ctx.lineTo(x, ry - h * 0.1); ctx.lineTo(x + lw * 1.3, ry); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(x, ry - h * 0.115, Math.max(1.5, h * 0.014), 0, TAU); ctx.fill();
  const ly = ry + lh / 2;
  ctx.setLineDash([h * 0.05, h * 0.035]);
  for (const s of [-1, 1]) for (const dy of [-0.07, 0.05]) { ctx.beginPath(); ctx.moveTo(x + s * lw * 1.6, ly); ctx.lineTo(x + s * h * 0.42, ly + dy * h); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(x - h * 0.035, baseY); ctx.lineTo(x - h * 0.035, baseY - h * 0.06); ctx.arc(x, baseY - h * 0.06, h * 0.035, Math.PI, 0); ctx.lineTo(x + h * 0.035, baseY); ctx.stroke();
}

export function gull(ctx, x, y, s, LINE) {
  ctx.strokeStyle = LINE; ctx.lineWidth = Math.max(1.5, s * 0.11); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.1); ctx.quadraticCurveTo(x - s * 0.45, y - s * 0.75, x, y); ctx.quadraticCurveTo(x + s * 0.45, y - s * 0.75, x + s, y - s * 0.1); ctx.stroke();
}

export function seoulTower(ctx, x, baseY, h, LINE, SOLID) {
  ctx.strokeStyle = LINE; ctx.lineWidth = Math.max(1.5, h * 0.022); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - h * 0.55, baseY); ctx.quadraticCurveTo(x, baseY - h * 0.62, x + h * 0.55, baseY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, baseY - h * 0.3); ctx.lineTo(x, baseY - h); ctx.stroke();
  ctx.fillStyle = SOLID;
  ctx.beginPath(); ctx.roundRect(x - h * 0.085, baseY - h * 0.72, h * 0.17, h * 0.1, h * 0.03); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - h * 0.05, baseY - h * 0.3); ctx.lineTo(x - h * 0.022, baseY - h * 0.62); ctx.lineTo(x + h * 0.022, baseY - h * 0.62); ctx.lineTo(x + h * 0.05, baseY - h * 0.3); ctx.closePath(); ctx.fill();
}

export function waveLine(ctx, x0, x1, y, amp, k) {
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 6) ctx.lineTo(x, y + Math.sin(x * 0.034 + k) * amp);
  ctx.stroke();
}

// ───────────────────────── 시안 4 · 유리 포일 ─────────────────────────
// 반투명 카드. 인쇄는 박(C 는 흰 잉크)뿐이고 나머지는 비친다. 큰 글자를 세로로 쌓고 오른쪽에 가는 선화.
export function drawGlass() {
  const ctx = begin(isColor() ? null : '#000');
  const LINE = c('#eef2fa', '#ff0000'), SOLID = c('#ffffff', '#ffff00');
  ctx.strokeStyle = LINE; ctx.fillStyle = LINE;
  ctx.lineWidth = 3.2; rr(ctx, 40, 40, 920, 1320, 36); ctx.stroke();
  ctx.lineWidth = 1.5; rr(ctx, 58, 58, 884, 1284, 24); ctx.stroke();

  T(ctx, 'EAST SEA · GANGWON', 84, 118, { size: 15, ls: 8, align: 'left', fill: LINE });
  for (let i = 0; i < 3; i++) {
    sparkPath(ctx, 846 + i * 34, 112, 12);
    if (i < gradeN()) { ctx.fillStyle = SOLID; ctx.fill(); } else { ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; ctx.stroke(); }
  }

  // 세로로 쌓은 큰 글자
  block(ctx, '속', { x: 78, top: 164, h: 446, w: 470, align: 'left', fill: SOLID });
  block(ctx, '초', { x: 78, top: 652, h: 446, w: 470, align: 'left', fill: SOLID });

  // 오른쪽 선화
  wheelLine(ctx, 752, 322, 136, 512, LINE, SOLID);
  ctx.strokeStyle = LINE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(640, 512); ctx.lineTo(864, 512); ctx.stroke();
  gull(ctx, 636, 600, 26, LINE); gull(ctx, 862, 640, 19, LINE); gull(ctx, 716, 664, 14, LINE);
  lighthouse(ctx, 762, 1040, 330, LINE, SOLID);
  ctx.strokeStyle = LINE; ctx.lineWidth = 2.4;
  for (let k = 0; k < 3; k++) waveLine(ctx, 592 + k * 14, 918 - k * 14, 1062 + k * 24, 5, k * 1.4);
  ctx.fillStyle = SOLID;
  for (const [x, y, s] of [[596, 186, 14], [904, 208, 9], [612, 470, 8], [902, 556, 12], [590, 770, 10], [914, 830, 8], [566, 1004, 7]]) spark4(ctx, x, y, s);
  const r = rngFrom(44);
  for (let i = 0; i < 30; i++) { ctx.beginPath(); ctx.arc(580 + r() * 340, 150 + r() * 950, 1.4 + r() * 1.8, 0, TAU); ctx.fill(); }

  // 아래 글줄
  ctx.strokeStyle = LINE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(78, 1150); ctx.lineTo(922, 1150); ctx.stroke();
  T(ctx, 'SOKCHO', 500, 1262, { family: TALL, weight: 400, size: 92, ls: 44, fill: SOLID });
  T(ctx, `38.2070°N 128.5918°E  ·  NO.001  ·  GRADE ${gradeLetter()}`, 500, 1312, { weight: 600, size: 13, ls: 4, fill: LINE });
  return ctx.canvas;
}

// ───────────────────────── 시안 5 · 푸른 박 ─────────────────────────
// 회갈색 무광 종이에 푸른 박. 격자 아치 창 안에 밤바다 원반(대관람차) · 궤도 고리 · 긴 별.
// 박 자리 가운데 긴 별·반짝임은 A 등급에서만 홀로그램으로 바뀐다.
export function drawBlue() {
  const PAPER = '#cdc6bf', DARKC = '#16283a';
  const ctx = begin(c(PAPER));
  if (isColor()) grain(ctx, 55, 0.05);
  const INK = c('#1492c4', '#ff0000'), ACC = c('#7fd4f2', '#ffff00'), DARK = c(DARKC), CUT = c(PAPER);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // 제목 뒤를 도는 고리 + 제목
  ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(500, 226, 468, 118, -0.1, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(500, 226, 488, 134, -0.1, 0, TAU); ctx.stroke();
  block(ctx, '속초', { x: 500, top: 96, h: 252, w: 740, fill: INK, stroke: CUT, lw: 22 });
  ctx.fillStyle = ACC; spark4(ctx, 936, 150, 15); spark4(ctx, 70, 300, 10);
  T(ctx, 'east sea · gangwon', 500, 392, { weight: 600, size: 20, ls: 7, italic: true, fill: INK });

  // 옆 레일
  ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 2;
  for (const x of [62, 938]) {
    ctx.beginPath(); ctx.moveTo(x, 470); ctx.lineTo(x, 1200); ctx.stroke();
    for (const y of [470, 835, 1200]) { ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill(); }
  }

  // 아치 창
  const AX0 = 120, AX1 = 880, ACY = 800, AR = 380, AB = 1220;
  const arch = (inset = 0) => { ctx.beginPath(); ctx.moveTo(AX0 + inset, AB - inset); ctx.lineTo(AX0 + inset, ACY); ctx.arc(500, ACY, AR - inset, Math.PI, 0); ctx.lineTo(AX1 - inset, AB - inset); ctx.closePath(); };
  ctx.save(); arch(); ctx.clip();
  // 격자
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  for (let x = AX0; x <= AX1; x += 76) { ctx.beginPath(); ctx.moveTo(x, 400); ctx.lineTo(x, AB); ctx.stroke(); }
  for (let y = 420; y <= AB; y += 76) { ctx.beginPath(); ctx.moveTo(AX0, y); ctx.lineTo(AX1, y); ctx.stroke(); }
  // 구름 같은 박 면 + 회로 선
  ctx.fillStyle = INK;
  for (const [x, y, r] of [[250, 640, 112], [352, 556, 92], [196, 770, 84], [300, 720, 96]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = CUT; ctx.lineWidth = 2.5;
  for (const pts of [[[170, 700], [230, 700], [260, 660], [330, 660]], [[210, 790], [270, 790], [300, 760]], [[290, 560], [350, 560], [380, 600]], [[180, 620], [240, 620]]]) {
    ctx.beginPath(); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke();
    ctx.fillStyle = CUT; ctx.beginPath(); ctx.arc(pts.at(-1)[0], pts.at(-1)[1], 5, 0, TAU); ctx.fill();
  }
  // 바다(박 면) + 종이색 물결
  ctx.fillStyle = INK; ctx.fillRect(AX0, 1128, AX1 - AX0, 100);
  ctx.strokeStyle = CUT; ctx.lineWidth = 3;
  for (let k = 0; k < 3; k++) waveLine(ctx, AX0, AX1, 1152 + k * 24, 6, k * 1.7);
  // 울산바위 · 등대
  ctx.fillStyle = INK; ctx.beginPath(); rockPath(ctx, 560, 1130, 310, 132); ctx.fill();
  lighthouse(ctx, 222, 1128, 200, INK, INK);
  // 궤도 고리(뒤쪽 반)
  const DX = 524, DY = 824, DR = 214;
  ctx.strokeStyle = INK; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(DX, DY, 332, 88, -0.32, Math.PI, TAU); ctx.stroke();
  // 밤바다 원반 + 대관람차
  ctx.fillStyle = DARK; ctx.beginPath(); ctx.arc(DX, DY, DR, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(DX, DY, DR, 0, TAU); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(DX, DY, DR - 26, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(DX, DY, DR - 48, 0, TAU); ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16 + 0.1;
    ctx.beginPath(); ctx.moveTo(DX, DY); ctx.lineTo(DX + Math.cos(a) * (DR - 26), DY + Math.sin(a) * (DR - 26)); ctx.stroke();
  }
  ctx.fillStyle = INK;
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16 + 0.1;
    ctx.beginPath(); ctx.arc(DX + Math.cos(a) * (DR - 26), DY + Math.sin(a) * (DR - 26), 9, 0, TAU); ctx.fill();
  }
  // 궤도 고리(앞쪽 반)
  ctx.strokeStyle = INK; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(DX, DY, 332, 88, -0.32, 0, Math.PI); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(DX, DY, 352, 100, -0.32, 0, TAU); ctx.stroke();
  // 긴 별(강조: A 등급에서 홀로그램)
  ctx.save();
  ctx.translate(DX, DY); ctx.rotate(0.42);
  ctx.beginPath();
  for (const [x, y] of [[-440, 0], [-64, -17], [0, -116], [64, -17], [440, 0], [64, 17], [0, 116], [-64, 17]]) ctx.lineTo(x, y);
  ctx.closePath(); ctx.fillStyle = ACC; ctx.fill(); ctx.strokeStyle = DARK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = DARK;
  for (const [x, y, s] of [[0, 0, 15], [-24, -30, 7], [22, 34, 8], [26, -22, 5], [-20, 28, 5], [0, -62, 5], [0, 64, 5]]) spark4(ctx, x, y, s);
  ctx.restore();
  // 격자 위 반짝임
  ctx.fillStyle = ACC;
  for (const [x, y, s] of [[742, 520, 20], [820, 646, 12], [690, 606, 9], [300, 936, 14], [204, 1004, 9], [806, 1010, 16], [432, 500, 10], [596, 470, 7]]) spark4(ctx, x, y, s);
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  for (const [x, y] of [[652, 496], [804, 572], [348, 1028], [728, 1028], [196, 876]]) { ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; arch(); ctx.stroke();
  ctx.lineWidth = 1.5; arch(-16); ctx.stroke();

  // 아래: 갈매기 표시 · 이름표 · 등급 별
  ctx.fillStyle = INK;
  for (let i = 0; i < 3; i++) {
    const x = 86 + i * 40, y = 1297;
    ctx.beginPath(); ctx.moveTo(x + 26, y - 30); ctx.lineTo(x, y); ctx.lineTo(x + 26, y + 30); ctx.lineTo(x + 40, y + 30); ctx.lineTo(x + 14, y); ctx.lineTo(x + 40, y - 30); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = DARK; rr(ctx, 232, 1262, 330, 70, 8); ctx.fill();
  T(ctx, 'SOKCHO', 397, 1316, { family: TALL, weight: 400, size: 48, ls: 14, fill: c(PAPER, '#ff0000') });
  T(ctx, 'NO.001', 592, 1290, { weight: 800, size: 20, ls: 3, align: 'left', fill: INK });
  T(ctx, '38.2070°N 128.5918°E', 592, 1318, { weight: 600, size: 12.5, ls: 2, align: 'left', fill: INK });
  for (let i = 0; i < 3; i++) {
    sparkPath(ctx, 826 + i * 42, 1296, 17);
    if (i < gradeN()) { ctx.fillStyle = ACC; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
    else { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  return ctx.canvas;
}

