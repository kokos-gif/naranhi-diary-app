// 도시 카드 시안: 앞면 시안 4(유리 포일) · 5(푸른 박) + 뒷면 경로 지도.
import { W, H, TAU, KR, GEO, TALL, c, rngFrom, begin, rr, grain, T, block, rockPath, sparkPath, spark4, gradeN, gradeLetter, isColor } from './draw.js';
import { ROUTE } from './route-seoul-sokcho.js';
import { BASE } from './basemap-seoul-sokcho.js';

// ───────────────────────── 작은 그림 ─────────────────────────
function wheelLine(ctx, x, y, r, baseY, LINE, SOLID, n = 16) {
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

function lighthouse(ctx, x, baseY, h, LINE, SOLID) {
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

function gull(ctx, x, y, s, LINE) {
  ctx.strokeStyle = LINE; ctx.lineWidth = Math.max(1.5, s * 0.11); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.1); ctx.quadraticCurveTo(x - s * 0.45, y - s * 0.75, x, y); ctx.quadraticCurveTo(x + s * 0.45, y - s * 0.75, x + s, y - s * 0.1); ctx.stroke();
}

function seoulTower(ctx, x, baseY, h, LINE, SOLID) {
  ctx.strokeStyle = LINE; ctx.lineWidth = Math.max(1.5, h * 0.022); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - h * 0.55, baseY); ctx.quadraticCurveTo(x, baseY - h * 0.62, x + h * 0.55, baseY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, baseY - h * 0.3); ctx.lineTo(x, baseY - h); ctx.stroke();
  ctx.fillStyle = SOLID;
  ctx.beginPath(); ctx.roundRect(x - h * 0.085, baseY - h * 0.72, h * 0.17, h * 0.1, h * 0.03); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - h * 0.05, baseY - h * 0.3); ctx.lineTo(x - h * 0.022, baseY - h * 0.62); ctx.lineTo(x + h * 0.022, baseY - h * 0.62); ctx.lineTo(x + h * 0.05, baseY - h * 0.3); ctx.closePath(); ctx.fill();
}

function waveLine(ctx, x0, x1, y, amp, k) {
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

// ───────────────────────── 뒷면 · 우리 차가 달린 길 ─────────────────────────
// 실제 도로 경로를 카드에 맞게 22도 돌려 그린다(북쪽 화살표로 표시). 확대하면 굽은 길이 보인다.
const TH = 22 * Math.PI / 180, LON0 = 127.8, LAT0 = 37.87, COS0 = Math.cos(LAT0 * Math.PI / 180);
const toKm = ([lon, lat]) => {
  const X = (lon - LON0) * COS0 * 111.32, Y = (lat - LAT0) * 110.57;
  return [X * Math.cos(TH) - Y * Math.sin(TH), X * Math.sin(TH) + Y * Math.cos(TH)];
};
const RK = ROUTE.line.map(toKm);
const BOX = { x0: 150, y0: 330, x1: 820, y1: 1130 };
const ext = RK.reduce((e, [x, y]) => [Math.min(e[0], x), Math.min(e[1], y), Math.max(e[2], x), Math.max(e[3], y)], [1e9, 1e9, -1e9, -1e9]);
const SC = Math.min((BOX.x1 - BOX.x0) / (ext[2] - ext[0]), (BOX.y1 - BOX.y0) / (ext[3] - ext[1]));
const OX = (BOX.x0 + BOX.x1) / 2 - (ext[0] + ext[2]) / 2 * SC, OY = (BOX.y0 + BOX.y1) / 2 + (ext[1] + ext[3]) / 2 * SC;
const scr = ([X, Y]) => [OX + X * SC, OY - Y * SC];
const PTS = RK.map(scr);
const CUM = [0];
for (let i = 1; i < RK.length; i++) CUM.push(CUM[i - 1] + Math.hypot(RK[i][0] - RK[i - 1][0], RK[i][1] - RK[i - 1][1]));
const KM_FIX = ROUTE.km / CUM.at(-1);            // 줄인 선의 길이를 원래 거리에 맞춘다
const atKm = km => {
  const target = km / KM_FIX;
  let i = CUM.findIndex(v => v >= target); if (i < 1) i = 1;
  const a = PTS[Math.max(0, i - 4)], b = PTS[Math.min(PTS.length - 1, i + 4)];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { p: PTS[i], dir: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] };
};
const nearest = ([x, y]) => PTS.reduce((best, p) => { const d = Math.hypot(p[0] - x, p[1] - y); return d < best.d ? { d, p } : best; }, { d: 1e9, p: PTS[0] });

// ── 바탕 지도: 주변 고속도로 · 주요 국도 · 강 · 해안선 · 산 · 지명(공개 지도 자료를 줄인 것)
const dec = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(scr(toKm([126 + a[i] / 1e4, 36 + a[i + 1] / 1e4]))); return o; };
const MAPWIN = { x: 57, y: 263, w: 886, h: 904 };
const BM = {
  motor: BASE.motor.map(dec), trunk: BASE.trunk.map(dec), coast: BASE.coast.map(dec), sea: dec(BASE.sea),
  rivers: BASE.rivers.map((r, i) => ({ n: r.n, w: r.w, label: i < 12 || r.w === 2, lines: r.p.map(dec).sort((a, b) => b.length - a.length) })),
  peaks: BASE.peaks.map(k => ({ ...k, p: scr(toKm([k.lon, k.lat])) })),
  places: BASE.places.map(k => ({ ...k, p: scr(toKm([k.lon, k.lat])) })),
};
// 길 가까운 참고 지명: 위치는 지도 자료의 것을 쓰고, 길에서 떨어진 거리와 길 위 거리를 다시 잰다
const TOWNS = ROUTE.towns.filter(t => t.name !== '하남').map(t => {
  const b = BASE.places.find(k => k.n === t.name);
  const p = scr(toKm(b ? [b.lon, b.lat] : [t.lon, t.lat])), n = nearest(p);
  return { name: t.name, p, n, offKm: n.d / SC, alongKm: CUM[PTS.indexOf(n.p)] * KM_FIX };
});
function baseMap(ctx, theme, color, foilAll) {
  if (!color && !foilAll) return;                    // 종이 카드: 바탕 지도는 인쇄만 하고 박은 올리지 않는다
  const A = a => { ctx.globalAlpha = color ? a : a * 0.45; };
  const path = pts => { ctx.beginPath(); for (const [x, y] of pts) ctx.lineTo(x, y); };
  ctx.save();
  ctx.beginPath(); ctx.rect(MAPWIN.x, MAPWIN.y, MAPWIN.w, MAPWIN.h); ctx.clip();
  ctx.strokeStyle = ctx.fillStyle = color ? theme.ink : '#ff0000';
  // 바다: 옅게 칠하고 잔물결
  path(BM.sea); ctx.closePath(); A(0.07); ctx.fill();
  ctx.save(); path(BM.sea); ctx.closePath(); ctx.clip();
  A(0.4); ctx.lineWidth = 1.4;
  for (let y = MAPWIN.y + 8; y < MAPWIN.y + MAPWIN.h; y += 21) { ctx.beginPath(); for (let x = 300; x <= 950; x += 5) ctx.lineTo(x, y + Math.sin(x * 0.09 + y * 0.31) * 4); ctx.stroke(); }
  ctx.restore();
  A(0.85); ctx.lineWidth = 1.8; for (const l of BM.coast) { path(l); ctx.stroke(); }
  // 강: 굵고 옅게
  for (const r of BM.rivers) { A(r.w === 2 ? 0.26 : 0.2); ctx.lineWidth = r.w === 2 ? 4.2 : 1.8; for (const l of r.lines) { path(l); ctx.stroke(); } }
  // 도로: 가늘고 또렷하게
  A(0.34); ctx.lineWidth = 0.9; for (const l of BM.trunk) { path(l); ctx.stroke(); }
  A(0.6); ctx.lineWidth = 1.7; for (const l of BM.motor) { path(l); ctx.stroke(); }
  ctx.restore();
}

export const routeBack = theme => () => {
  const color = isColor(), clear = !!theme.clear, foilAll = clear || !!theme.dark;
  const ctx = begin(clear ? (color ? null : '#000') : c(theme.paper), color ? 1.6 : 1);
  if (color && !clear) grain(ctx, 91, theme.dark ? 0.05 : 0.035);
  const INK = c(theme.ink, '#ff0000');                                   // 길 · 제목 · 틀: 박이 올라가는 자리
  const DET = c(theme.ink, foilAll ? 'rgb(170,0,0)' : '#000');             // 나머지 선화
  const PIN = c(theme.ink, '#ffff00');
  const eraseOn = () => { if (clear && color) ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = ctx.strokeStyle = c(theme.paper || '#000'); };
  const eraseOff = () => { ctx.globalCompositeOperation = 'source-over'; };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // 틀 + 모서리 장식 + 머리 딱지
  ctx.strokeStyle = INK; ctx.lineWidth = 3; rr(ctx, 40, 40, 920, 1320, 12); ctx.stroke();
  ctx.strokeStyle = DET; ctx.lineWidth = 1.2; rr(ctx, 56, 56, 888, 1288, 6); ctx.stroke();
  ctx.fillStyle = DET;
  for (const [x, y] of [[78, 78], [922, 78], [78, 1322], [922, 1322]]) { ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 9, y); ctx.closePath(); ctx.fill(); }
  eraseOn(); ctx.fillRect(338, 26, 324, 44); eraseOff();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; rr(ctx, 346, 30, 308, 34, 17); ctx.stroke();
  T(ctx, 'OUR ROAD · NO.001', 500, 53, { weight: 800, size: 14, ls: 5, fill: INK });

  // 제목 · 거리
  block(ctx, `${ROUTE.from} → ${ROUTE.to}`, { x: 88, top: 106, h: 74, align: 'left', fill: INK });
  T(ctx, '우리 차가 달린 길', 90, 232, { family: KR, weight: 700, size: 27, align: 'left', fill: DET });
  T(ctx, `${ROUTE.km.toFixed(0)} KM`, 914, 172, { family: TALL, weight: 400, size: 66, ls: 2, align: 'right', fill: INK });
  T(ctx, `약 ${Math.floor(ROUTE.minutes / 60)}시간 ${ROUTE.minutes % 60}분 · 도로 자료 기준`, 914, 206, { family: KR, weight: 600, size: 16, align: 'right', fill: DET });
  ctx.strokeStyle = DET; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(88, 262); ctx.lineTo(912, 262); ctx.stroke();

  const start = PTS[0], end = PTS.at(-1);
  // 바탕 지도(주변 도로 · 강 · 해안선)
  baseMap(ctx, theme, color, foilAll);
  // 글자가 놓인 자리(바탕 지도의 이름이 겹치지 않게 적어 둔다)
  const tw = (s, size, weight = 700, ls = 0) => { ctx.save(); ctx.font = `${weight} ${size}px ${KR}`; const w = ctx.measureText(s).width + ls * s.length; ctx.restore(); return w; };
  const rects = [[start[0] - 84, start[1] - 124, 190, 232], [end[0] - 196, end[1] - 186, 300, 250], [822, 1030, 92, 96], [84, 278, 150, 38]];
  const hit = r => rects.some(q => r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1]);
  const nearRoute = (r, m) => PTS.some(([x, y]) => x > r[0] - m && x < r[0] + r[2] + m && y > r[1] - m && y < r[1] + r[3] + m);
  const inMap = r => r[0] > MAPWIN.x + 8 && r[0] + r[2] < MAPWIN.x + MAPWIN.w - 8 && r[1] > MAPWIN.y + 8 && r[1] + r[3] < MAPWIN.y + MAPWIN.h - 8;
  const free = (r, m) => inMap(r) && !hit(r) && !nearRoute(r, m);

  // 동해
  const seaAt = [Math.min(890, end[0] + 74), end[1] - 30];
  T(ctx, '동해', seaAt[0], seaAt[1], { family: KR, weight: 800, size: 21, ls: 5, fill: DET });
  rects.push([seaAt[0] - 40, seaAt[1] - 24, 80, 32]);

  // 참고 지명(실제 위치의 작은 고리)
  for (const t of TOWNS) {
    const { p, n } = t;
    const dx = p[0] - n.p[0], dy = p[1] - n.p[1], len = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = DET; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, TAU); ctx.stroke();
    ctx.setLineDash([3, 5]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(n.p[0], n.p[1]); ctx.stroke(); ctx.setLineDash([]);
    const right = dx / len > -0.2, w = tw(t.name, 21), lx = p[0] + (right ? 13 : -13), ly = p[1] + (dy < 0 ? -6 : 20);
    T(ctx, t.name, lx, ly, { family: KR, weight: 700, size: 21, align: right ? 'left' : 'right', fill: DET });
    rects.push([right ? lx : lx - w, ly - 21, w, 27], [p[0] - 9, p[1] - 9, 18, 18]);
  }

  // 길: 바탕을 한 번 지우고 그 위에 굵은 선
  const road = () => { ctx.beginPath(); for (const [x, y] of PTS) ctx.lineTo(x, y); };
  eraseOn(); ctx.lineWidth = 13; road(); ctx.stroke(); eraseOff();
  ctx.strokeStyle = INK; ctx.lineWidth = 5.5; road(); ctx.stroke();
  // 10 km 눈금, 50 km 마다 숫자
  for (let km = 10; km < ROUTE.km - 4; km += 10) {
    const { p, dir } = atKm(km), nx = -dir[1], ny = dir[0], big = km % 50 === 0, L = big ? 13 : 8;
    ctx.strokeStyle = INK; ctx.lineWidth = big ? 3 : 2;
    ctx.beginPath(); ctx.moveTo(p[0] - nx * L, p[1] - ny * L); ctx.lineTo(p[0] + nx * L, p[1] + ny * L); ctx.stroke();
    if (big) T(ctx, `${km}`, p[0] - nx * 30, p[1] - ny * 30 + 6, { family: TALL, weight: 400, size: 19, ls: 1, fill: DET });
  }
  // 도로 이름
  for (const rd of ROUTE.roads) {
    if (rd.km < 9) continue;
    const p = scr(toKm(rd.at)), n = nearest(p);
    const i = PTS.indexOf(n.p), a = PTS[Math.max(0, i - 12)], b = PTS[Math.min(PTS.length - 1, i + 12)];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), label = rd.ref ? `${rd.name} ${rd.ref}` : rd.name;
    if (rd.km > 40) {
      ctx.save(); ctx.translate(n.p[0], n.p[1]); ctx.rotate(ang);
      T(ctx, label, 0, 34, { family: KR, weight: 700, size: 18, ls: 3, fill: DET });
      ctx.restore();
    } else {
      T(ctx, label, n.p[0] - 22, n.p[1] + 6, { family: KR, weight: 700, size: 15, align: 'right', fill: DET });
      const w = tw(label, 15); rects.push([n.p[0] - 22 - w, n.p[1] - 10, w, 22]);
    }
  }

  // 출발 · 도착
  const pin = ([x, y]) => {
    eraseOn(); ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.fill(); eraseOff();
    ctx.fillStyle = PIN; ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill();
    eraseOn(); ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); eraseOff();
  };
  pin(start); pin(end);
  T(ctx, '출발', start[0] + 6, start[1] + 46, { family: KR, weight: 700, size: 15, ls: 3, fill: DET });
  block(ctx, ROUTE.from, { x: start[0] + 6, top: start[1] + 56, h: 40, fill: INK });
  T(ctx, '도착', end[0] - 26, end[1] - 66, { family: KR, weight: 700, size: 15, ls: 3, align: 'right', fill: DET });
  block(ctx, ROUTE.to, { x: end[0] - 24, top: end[1] - 56, h: 40, align: 'right', fill: INK });
  // 양 끝의 작은 그림
  seoulTower(ctx, start[0] - 46, start[1] - 26, 92, DET, DET);
  wheelLine(ctx, end[0] - 150, end[1] - 96, 34, end[1] - 44, DET, DET, 12);
  lighthouse(ctx, Math.min(884, end[0] + 62), end[1] - 96, 86, DET, DET);
  gull(ctx, end[0] - 70, end[1] - 104, 12, DET); gull(ctx, end[0] - 40, end[1] - 122, 8, DET);

  // 방위 · 축척
  const cx = 866, cy = 1076;
  ctx.strokeStyle = DET; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, TAU); ctx.stroke();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-TH);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(8, 6); ctx.lineTo(0, 0); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
  T(ctx, 'N', 0, -36, { weight: 800, size: 15, fill: DET });
  ctx.restore();
  const bar = 20 * SC * KM_FIX;
  ctx.strokeStyle = DET; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(92, 300); ctx.lineTo(92, 308); ctx.lineTo(92 + bar, 308); ctx.lineTo(92 + bar, 300); ctx.stroke();
  T(ctx, '20 km', 92 + bar / 2, 294, { weight: 700, size: 13, ls: 1, fill: DET });

  // 바탕 지도의 이름: 이미 글자가 있는 자리와 길 가까이는 건너뛴다
  const LBL = color ? theme.ink : (foilAll ? 'rgb(105,0,0)' : null);
  if (LBL) {
    const main = new Set([ROUTE.from, ROUTE.to, ...TOWNS.map(t => t.name)]);
    ctx.globalAlpha = color ? 0.8 : 1;
    for (const k of BM.places) {
      if (main.has(k.n)) continue;
      const [x, y] = k.p, w = tw(k.n, 15, 600);
      const spot = [[x + 8, y - 10], [x - 8 - w, y - 10], [x - w / 2, y - 27], [x - w / 2, y + 7]].map(([lx, ly]) => [lx, ly, w, 20]).find(r => free(r, 36));
      if (!spot || !free([x - 5, y - 5, 10, 10], 10)) continue;
      ctx.fillStyle = LBL; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
      T(ctx, k.n, spot[0], spot[1] + 15, { family: KR, weight: 600, size: 15, align: 'left', fill: LBL });
      rects.push(spot, [x - 5, y - 5, 10, 10]);
    }
    for (const k of BM.peaks) {
      const [x, y] = k.p, w = Math.max(tw(k.n, 14), 38);
      const spot = [[x + 12, y - 11], [x - 12 - w, y - 11]].map(([lx, ly]) => [lx, ly, w, 30]).find(r => free(r, 38));
      if (!spot || !free([x - 8, y - 8, 16, 14], 12)) continue;
      const left = spot[0] > x, tx = left ? spot[0] : spot[0] + w;
      ctx.strokeStyle = LBL; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 7, y + 5); ctx.lineTo(x - 7, y + 5); ctx.closePath(); ctx.stroke();
      T(ctx, k.n, tx, spot[1] + 13, { family: KR, weight: 700, size: 14, align: left ? 'left' : 'right', fill: LBL });
      T(ctx, `${k.ele} m`, tx, spot[1] + 27, { weight: 600, size: 10.5, ls: 0.5, align: left ? 'left' : 'right', fill: LBL });
      rects.push(spot, [x - 8, y - 8, 16, 14]);
    }
    ctx.globalAlpha = color ? 0.62 : 0.8;
    for (const r of BM.rivers) {
      if (!r.label) continue;
      const w = tw(r.n, 13, 600, 5), h = 16;
      let done = false;
      for (const l of r.lines) {
        if (done) break;
        if (l.length < 4) continue;
        for (const f of [0.5, 0.3, 0.7, 0.15, 0.85]) {
          const i = Math.min(l.length - 2, Math.max(1, Math.round(l.length * f))), a = l[i - 1], b = l[i + 1];
          let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
          if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
          if (Math.abs(ang) > 1.15) continue;
          const bw = w * Math.abs(Math.cos(ang)) + h * Math.abs(Math.sin(ang)) + 6, bh = w * Math.abs(Math.sin(ang)) + h * Math.abs(Math.cos(ang)) + 6;
          const rect = [l[i][0] - bw / 2, l[i][1] - bh / 2 - 6, bw, bh];
          if (!free(rect, 28)) continue;
          ctx.save(); ctx.translate(l[i][0], l[i][1]); ctx.rotate(ang);
          T(ctx, r.n, 0, -6, { family: KR, weight: 600, size: 13, ls: 5, fill: LBL });
          ctx.restore(); rects.push(rect); done = true; break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // 지나온 곳 줄
  const stops = [{ name: ROUTE.from, km: 0 }, ...TOWNS.filter(t => t.offKm <= 8).map(t => ({ name: t.name, km: t.alongKm })), { name: ROUTE.to, km: ROUTE.km }];
  const sx = km => 110 + 780 * km / ROUTE.km, sy = 1212;
  ctx.strokeStyle = DET; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(88, 1168); ctx.lineTo(912, 1168); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx(0), sy); ctx.lineTo(sx(ROUTE.km), sy); ctx.stroke();
  stops.forEach((s, i) => {
    const x = sx(s.km), edge = i === 0 || i === stops.length - 1;
    eraseOn(); ctx.beginPath(); ctx.arc(x, sy, edge ? 12 : 9, 0, TAU); ctx.fill(); eraseOff();
    ctx.fillStyle = edge ? PIN : DET; ctx.beginPath(); ctx.arc(x, sy, edge ? 9 : 6, 0, TAU); ctx.fill();
    T(ctx, `${Math.round(s.km)}`, x, sy - 18, { family: TALL, weight: 400, size: 17, ls: 1, fill: DET });
    T(ctx, s.name, x, sy + 36, { family: KR, weight: edge ? 800 : 600, size: edge ? 21 : 17, fill: edge ? INK : DET });
  });

  T(ctx, '시안 · 도로 자료로 계산한 길이며 실제 주행 기록이 아닙니다', 500, 1294, { family: KR, weight: 500, size: 13, fill: DET });
  T(ctx, '경로 · 지도 자료 © OpenStreetMap contributors', 500, 1318, { weight: 600, size: 11.5, ls: 1, fill: DET });
  return ctx.canvas;
};
