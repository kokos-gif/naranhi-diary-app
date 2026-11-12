// 대표가 고른 두 테마(01 밤바다 포일 · 02 동해 티켓)를 도시 정의 하나로 그린다.
// 틀 · 글자 쓰는 법 · 등급 표시는 테마가 정하고, 장면 · 색 · 이름 · 띠 그림은 도시가 정한다.
import { W, H, TAU, KR, GEO, TALL, c, rngFrom, begin, rr, grain, T, block, ringText, spark4, barcode, starburst, gradeN, gradeLetter, isColor } from './draw.js';

const llText = (ll, sep = ' ') => `${ll[1].toFixed(4)}°N${sep}${ll[0].toFixed(4)}°E`;

// ───────────────────────── 01 · 밤바다 포일 ─────────────────────────
// 검은 무광 바탕에 선화. 위는 도시 장면, 아래는 굵은 도시 이름이 물결(땅이면 담장) 줄무늬로 풀린다.
export function drawNightCity(city) {
  const ctx = begin(c('#0d0e13'));
  if (isColor()) {
    const g = ctx.createRadialGradient(500, 520, 60, 500, 620, 900);
    g.addColorStop(0, '#1b1c27'); g.addColorStop(1, '#0a0a0f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    grain(ctx, 7, 0.05);
  }
  const LINE = c('#8b90a6', '#ff0000');   // 박 선
  const SOLID = c('#c9cddd', '#ffff00');  // 박 면 + 반짝이
  const BG = c('#15161f', '#000000');     // 선화 뒤를 가리는 바탕
  ctx.strokeStyle = LINE; ctx.fillStyle = LINE;

  // 테두리
  ctx.lineWidth = 4; rr(ctx, 30, 30, 940, 1340, 44); ctx.stroke();
  ctx.lineWidth = 1.5; rr(ctx, 46, 46, 908, 1308, 32); ctx.stroke();

  // 모서리(점대칭): 왼쪽 위 = 글자 표식, 오른쪽 위 = 등급 점(채운 개수 = 등급)
  for (let k = 0; k < 2; k++) {
    ctx.save();
    if (k) { ctx.translate(W, H); ctx.rotate(Math.PI); }
    block(ctx, city.ko[0], { x: 106, top: 84, h: 56, fill: SOLID });
    T(ctx, city.no, 106, 176, { family: TALL, weight: 400, size: 22, ls: 4, fill: LINE });
    ctx.fillStyle = SOLID; ctx.strokeStyle = LINE; ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const dx = 842 + i * 30, dy = 106;
      ctx.beginPath(); ctx.moveTo(dx, dy - 10); ctx.lineTo(dx + 10, dy); ctx.lineTo(dx, dy + 10); ctx.lineTo(dx - 10, dy); ctx.closePath();
      if (i < gradeN()) ctx.fill(); else ctx.stroke();
    }
    ctx.restore();
  }

  // 머리글
  T(ctx, city.series, 500, 112, { size: 15, ls: 9, fill: LINE });
  ctx.strokeStyle = LINE; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(360, 134); ctx.lineTo(484, 134); ctx.moveTo(516, 134); ctx.lineTo(640, 134); ctx.stroke();
  ctx.fillStyle = SOLID; spark4(ctx, 500, 134, 9);

  // 장면
  const HY = 620;
  const look = city.night(ctx, { LINE, SOLID, BG, HY }) || {};
  const land = look.ground === 'land', tea = look.ground === 'tea';

  // 수평선(땅선) + 아래 줄: 바다면 물결, 땅이면 기와 담장
  ctx.strokeStyle = LINE; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(66, HY); ctx.lineTo(934, HY); ctx.stroke();
  const wr = rngFrom(11);
  for (let k = 0; k < 5; k++) {
    const y = HY + 24 + k * 20;
    ctx.lineWidth = 2.4 - k * 0.3;
    if (land) {
      ctx.beginPath(); ctx.moveTo(74, y); ctx.lineTo(926, y); ctx.stroke();
      ctx.lineWidth = 1.2;
      for (let x = 74 + (k % 2) * 23; x < 926; x += 46) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 20); ctx.stroke(); }
    } else if (tea) {                                                         // 차밭: 이랑 줄 위로 비스듬한 잎
      ctx.beginPath(); ctx.moveTo(74, y); ctx.lineTo(926, y); ctx.stroke();
      ctx.lineWidth = 1.1;
      for (let x = 74 + (k % 2) * 7; x < 926; x += 14) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5, y - 8); ctx.stroke(); }
    } else {
      ctx.setLineDash([50 + wr() * 110, 12 + wr() * 30]); ctx.lineDashOffset = wr() * 140;
      ctx.beginPath();
      for (let x = 74; x <= 926; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.021 + k * 1.3) * 4);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  // 물 위의 반사(해 · 달 아래 짧은 가로 줄)
  if (look.x && !land && !tea) {
    ctx.fillStyle = SOLID;
    for (let k = 0; k < 6; k++) {
      const y = HY + 13 + k * 18, w = look.w * (1 - k * 0.14) * (k % 2 ? 0.8 : 1);
      ctx.fillRect(look.x - w / 2, y, w, 3.2 - k * 0.3);
    }
  }

  // 하늘의 반짝임
  ctx.fillStyle = SOLID;
  for (const [x, y, s] of look.sparks || []) spark4(ctx, x, y, s);

  // 큰 글자: 아래로 갈수록 줄무늬에 잘려 나간다(따로 그려서 줄무늬만 지움)
  const tc = document.createElement('canvas'); tc.width = W; tc.height = H;
  const t = tc.getContext('2d');
  block(t, city.ko, { x: 500, top: 772, h: 436, w: 836, fill: SOLID });
  t.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 9; k++) t.fillRect(0, 1020 + k * 22, W, 1.6 + k * 1.05);
  ctx.drawImage(tc, 0, 0);

  // 아래 글줄: 영문 이름 양옆의 반짝임은 글자 너비에 맞춘다
  const ls = city.en.length > 7 ? 22 : 36, size = 62;
  ctx.save(); ctx.font = `400 ${size}px ${TALL}`; ctx.letterSpacing = ls + 'px'; const enW = ctx.measureText(city.en).width; ctx.restore();
  T(ctx, city.en, 500, 1298, { family: TALL, weight: 400, size, ls, fill: LINE });
  ctx.fillStyle = SOLID; spark4(ctx, 500 - enW / 2 - 34, 1276, 12); spark4(ctx, 500 + enW / 2 + 34, 1276, 12);
  T(ctx, `${llText(city.ll)}  ·  ${city.fact}  ·  NO.${city.no}`, 500, 1334, { weight: 600, size: 12.5, ls: 4, fill: LINE });
  return ctx.canvas;
}

// ───────────────────────── 02 · 동해 티켓 ─────────────────────────
// 흐르는 색 위에 검은 무광 글자. 양옆에 절취 홈, 봉인 스티커, 아래 바코드 꼬리.
export function drawTicketCity(city) {
  const tk = city.ticket;
  const ctx = begin('#000');
  const INK = c('#0a0a0f', '#000');
  if (isColor()) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    [0, 0.27, 0.47, 0.56, 0.76, 1].forEach((p, i) => g.addColorStop(p, tk.grad[i]));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.filter = 'blur(90px)';
    const blob = (x, y, rx, ry, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); };
    blob(900, 180, 300, 260, tk.blobs[0]); blob(120, 620, 260, 220, tk.blobs[1]); blob(880, 860, 280, 240, tk.blobs[2]); blob(180, 1280, 320, 200, tk.blobs[3]);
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
  T(ctx, tk.tag, 135, 104, { family: TALL, weight: 400, size: 38, ls: 3, fill: c('#ffffff', '#ff0000') });
  T(ctx, tk.pass, 236, 101, { weight: 800, size: 27, italic: true, align: 'left', fill: INK });

  // 큰 글자: 한글이 주인공, 영문은 한 줄이나 두 줄. 한 줄이면 그 아래에 도시 띠 그림
  block(ctx, city.ko, { x: 60, top: 152, h: 286, w: 610, align: 'left', fill: INK });
  const fam = tk.font === 'tall' ? TALL : GEO, wt = tk.font === 'tall' ? 400 : 900;
  const fit = (s, h) => {               // 자연 너비가 880 을 넘을 때만 줄인다(geo 는 원래대로 880 에 맞춤)
    if (tk.font !== 'tall') return 880;
    ctx.save(); ctx.font = `${wt} 200px ${fam}`; const m = ctx.measureText(s); ctx.restore();
    const nat = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    return Math.min(880, nat);
  };
  if (tk.en.length === 2) {
    block(ctx, tk.en[0], { x: 60, top: 472, h: 250, w: fit(tk.en[0], 250), align: 'left', family: fam, weight: wt, fill: INK });
    block(ctx, tk.en[1], { x: 60, top: 748, h: 250, w: fit(tk.en[1], 250), align: 'left', family: fam, weight: wt, fill: INK });
  } else {
    block(ctx, tk.en[0], { x: 60, top: 472, h: 250, w: fit(tk.en[0], 250), align: 'left', family: fam, weight: wt, fill: INK });
    city.band?.(ctx, { INK, top: 748, bottom: 998 });
  }

  // 봉인 스티커
  const SX = 806, SY = 296, SR = 122;
  ctx.fillStyle = c('#e6ebf3', '#ffff00'); starburst(ctx, SX, SY, SR, 22, 0.1); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(SX, SY, SR - 44, 0, TAU); ctx.stroke();
  ringText(ctx, `${tk.ring}·${city.en}·NO.${city.no}·`, SX, SY, SR - 27, city.en.length > 7 ? 15 : 17, INK);
  block(ctx, city.ko[0], { x: SX, top: SY - 44, h: 88, fill: INK });

  // 정보 줄(시안용 예시 값)
  const info = [['DATE', '2026.11.14'], ['FROM', 'SEOUL'], ['GRADE', gradeLetter()]];
  info.forEach(([k, v], i) => {
    const x = 62 + i * 300;
    T(ctx, k, x, 1030, { weight: 700, size: 13, ls: 4, align: 'left', fill: INK });
    T(ctx, v, x, 1064, { weight: 900, size: 28, ls: 1, align: 'left', fill: INK });
  });

  // 절취선 + 꼬리
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'butt'; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(44, 1092); ctx.lineTo(956, 1092); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round';
  ctx.fillStyle = INK; barcode(ctx, 62, 1136, 876, 150, tk.seed);
  T(ctx, `0 33380 0${city.no.padStart(4, '0')} 4`, 62, 1334, { weight: 800, size: 22, ls: 12, align: 'left', fill: INK });
  T(ctx, llText(city.ll, '  '), 938, 1334, { weight: 800, size: 17, ls: 3, align: 'right', fill: INK });
  return ctx.canvas;
}
