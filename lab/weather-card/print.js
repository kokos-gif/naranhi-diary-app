// 날씨 카드 유리 면 인쇄(앞) · 뒷면 날씨 기록.
// 앞 인쇄 틀은 도시 3D 카드(lab/city-card2/deep-world.js 의 glassPrint)를 날씨용으로 옮겼다(원본은 고치지 않음).
// 같은 그림을 두 번 그린다: 색(mask=false) · 홀로그램 자리(mask=true, 흰색일수록 무지개가 세다).
import { block, T, KR, GEO, rngFrom, rr, ringText, sparkPath, barcode } from '../city-card2/draw.js';

const TAU = Math.PI * 2;
const disc = (ctx, X, Y, S, x, y, r) => { ctx.beginPath(); ctx.arc(X(x), Y(y), S(r), 0, TAU); };
const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], KDOW = ['일', '월', '화', '수', '목', '금', '토'];
const signed = v => (v < 0 ? `−${-v}` : `${v}`);
const dateParts = s => { const [y, m, d] = s.split('-').map(Number); return { y, m, d, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), dot: `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}` }; };

// 앞면 수치 셋: 기온 · 습도 + 그 날씨다운 것 하나
export function frontStats(P) {
  const w = P.w, r = w.rec, out = [`${signed(P.temp)}°C`, `습도 ${r.hum}%`];
  if (w.id === 'thunder') out.push(`낙뢰 ${r.lightning}`);
  else if (r.rain) out.push(`${r.rain[0]} ${r.rain[1]}`);
  else if (w.id === 'fog') out.push(`보이는 거리 ${r.vis}`);
  else out.push(`바람 ${r.wind[1]}m/s`);
  return out.map(v => `예시 ${v}`);
}

// 도장 속 날씨 기호(빛살 없이)
function glyph(ctx, X, Y, S, id, x, y, s) {
  ctx.save(); ctx.lineWidth = S(s * 0.13); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const line = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.lineTo(X(x1), Y(y1)); ctx.stroke(); };
  const flake = (cx, cy, r) => { for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3 + Math.PI / 2; line(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r); } };
  const cloud = (cx, cy, k) => { disc(ctx, X, Y, S, cx - k * 0.38, cy, k * 0.3); ctx.fill(); disc(ctx, X, Y, S, cx + k * 0.02, cy + k * 0.16, k * 0.4); ctx.fill(); disc(ctx, X, Y, S, cx + k * 0.42, cy - k * 0.02, k * 0.28); ctx.fill(); ctx.fillRect(X(cx - k * 0.38), Y(cy), S(k * 0.8), S(k * 0.28)); };
  if (id === 'clear') { disc(ctx, X, Y, S, x, y, s * 0.42); ctx.stroke(); disc(ctx, X, Y, S, x, y, s * 0.2); ctx.fill(); }
  else if (id === 'fog') { for (const [dy, w] of [[0.3, 0.7], [0, 0.95], [-0.3, 0.6]]) line(x - s * w * 0.5, y + s * dy, x + s * w * 0.5, y + s * dy); }
  else if (id === 'drizzle') { cloud(x, y + s * 0.18, s * 0.9); for (const dx of [-0.3, 0, 0.3]) { disc(ctx, X, Y, S, x + s * dx, y - s * 0.38, s * 0.06); ctx.fill(); } }
  else if (id === 'snow') flake(x, y, s * 0.48);
  else if (id === 'heavysnow') { flake(x - s * 0.12, y + s * 0.08, s * 0.4); flake(x + s * 0.34, y - s * 0.3, s * 0.18); }
  else if (id === 'downpour') { cloud(x, y + s * 0.2, s * 0.9); for (const dx of [-0.32, -0.08, 0.16, 0.4]) line(x + s * dx, y - s * 0.12, x + s * (dx - 0.12), y - s * 0.5); }
  else if (id === 'thunder') {
    cloud(x, y + s * 0.22, s * 0.9);
    ctx.beginPath(); [[0.06, -0.06], [-0.12, -0.3], [0.0, -0.3], [-0.1, -0.6], [0.16, -0.24], [0.04, -0.24], [0.14, -0.06]].forEach(([dx, dy], i) => (i ? ctx.lineTo(X(x + s * dx), Y(y + s * dy)) : ctx.moveTo(X(x + s * dx), Y(y + s * dy)))); ctx.closePath(); ctx.fill();
  } else if (id === 'cloudy') cloud(x, y - s * 0.05, s * 1.05);
  ctx.restore();
}

export function glassPrint(ctx, X, Y, S, P, mask) {
  const w = P.w, r = w.rec, dp = dateParts(r.date), EN3 = r.en.slice(0, 3);
  const C = mask ? '#ffffff' : P.title, D = mask ? '#8a8a8a' : P.sub, L = -0.415, R = 0.415;
  if (!mask) {
    // 제목 · 아래 띠 밑을 어둡게(눈 덮인 들 · 밝은 안개 위에서도 글자가 읽히게)
    // 아래 띠 밑만 어둡게 + 제목 뒤에 흐린 그림자 한 덩이(눈밭 · 안개 위에서도 글자가 읽히고, 들판 색은 살린다)
    const gr = ctx.createLinearGradient(0, Y(-0.42), 0, Y(-0.665)); gr.addColorStop(0, 'rgba(8,6,40,0)'); gr.addColorStop(0.4, 'rgba(8,6,40,0.45)'); gr.addColorStop(1, 'rgba(8,6,40,0.66)');
    ctx.fillStyle = gr; ctx.fillRect(0, Y(-0.42), X(0.465), S(0.25));
    ctx.save(); ctx.filter = `blur(${Math.round(S(0.035))}px)`; ctx.fillStyle = 'rgba(8,6,40,0.34)';
    ctx.beginPath(); ctx.ellipse(X(-0.2), Y(-0.31), S(0.3), S(0.15), 0, 0, TAU); ctx.fill(); ctx.restore();
    const gt = ctx.createLinearGradient(0, Y(0.665), 0, Y(0.44)); gt.addColorStop(0, 'rgba(8,6,40,0.38)'); gt.addColorStop(1, 'rgba(8,6,40,0)');
    ctx.fillStyle = gt; ctx.fillRect(0, 0, X(0.465), S(0.23));
    ctx.fillStyle = 'rgba(8,6,40,0.28)'; disc(ctx, X, Y, S, 0.32, 0.44, 0.088); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,20,0.5)'; ctx.shadowBlur = S(0.02); ctx.shadowOffsetY = S(0.004);
  }
  // 가는 안쪽 틀 · 모서리 꺾쇠 · 가운데 눈금
  ctx.strokeStyle = C; ctx.globalAlpha = 0.6; ctx.lineWidth = S(0.0022); rr(ctx, X(-0.443), Y(0.643), S(0.886), S(1.286), S(0.032)); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = S(0.005);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x = sx * 0.425, y = sy * 0.625; ctx.beginPath(); ctx.moveTo(X(x), Y(y - sy * 0.05)); ctx.lineTo(X(x), Y(y)); ctx.lineTo(X(x - sx * 0.05), Y(y)); ctx.stroke(); }
  ctx.lineWidth = S(0.002); ctx.globalAlpha = 0.7;
  for (let i = -8; i <= 8; i++) { const y = i * 0.05 + 0.1; ctx.beginPath(); ctx.moveTo(X(-0.443), Y(y)); ctx.lineTo(X(-0.443 + (i % 4 ? 0.008 : 0.016)), Y(y)); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // 위: 알약 딱지 · 날짜와 시각 · 좌표 · 둥근 글자 도장(가운데 날씨 기호)
  ctx.lineWidth = S(0.003); rr(ctx, X(L + 0.03), Y(0.602), S(0.34), S(0.048), S(0.024)); ctx.stroke();
  T(ctx, `NO.W${w.no} · WEATHER CARD`, X(L + 0.2), Y(0.57), { family: GEO, weight: 800, size: S(0.018), ls: S(0.0032), fill: C });
  T(ctx, `${dp.dot} ${DOW[dp.dow]}  ·  ${P.time}`, X(L + 0.035), Y(0.524), { family: GEO, weight: 700, size: S(0.017), ls: S(0.003), align: 'left', fill: D });
  T(ctx, `${r.ll[1].toFixed(4)}°N   ${r.ll[0].toFixed(4)}°E`, X(L + 0.035), Y(0.495), { family: GEO, weight: 600, size: S(0.013), ls: S(0.003), align: 'left', fill: D });
  T(ctx, '3D CARD', X(R - 0.03), Y(0.572), { family: GEO, weight: 800, size: S(0.024), ls: S(0.006), align: 'right', fill: C });
  const ring = `${w.en}·${P.s.en}·`;
  ctx.globalAlpha = 0.9; ringText(ctx, ring, X(0.32), Y(0.44), S(0.058), S(Math.min(0.0165, 0.34 / ring.length)), C);
  ctx.globalAlpha = 0.55; ctx.lineWidth = S(0.002); ctx.strokeStyle = C; disc(ctx, X, Y, S, 0.32, 0.44, 0.078); ctx.stroke(); disc(ctx, X, Y, S, 0.32, 0.44, 0.04); ctx.stroke();
  ctx.globalAlpha = 1; ctx.fillStyle = D; ctx.strokeStyle = D; glyph(ctx, X, Y, S, w.id, 0.32, 0.44, 0.052);
  T(ctx, `W${w.no}  ·  WEATHER CARD SERIES  ·  ${P.s.en}`, X(0.432), Y(-0.02), { family: GEO, weight: 700, size: S(0.013), ls: S(0.006), rot: Math.PI / 2, fill: D });
  // 제목: 영문 · 큰 한글 · 하늘과 곳 · 수치 셋
  T(ctx, w.en, X(L + 0.035), Y(-0.165), { family: GEO, weight: 800, size: S(0.036), ls: S(w.en.length > 8 ? 0.008 : 0.014), align: 'left', fill: D });
  block(ctx, w.ko, { x: X(L + 0.03), top: Y(-0.19), h: S(0.155), align: 'left', fill: C });
  T(ctx, `${P.skyName} · ${r.place}`, X(L + 0.035), Y(-0.393), { family: KR, weight: 700, size: S(0.022), ls: S(0.002), align: 'left', fill: C });
  T(ctx, frontStats(P).join('   ·   '), X(L + 0.035), Y(-0.44), { family: KR, weight: 600, size: S(0.018), ls: S(0.0015), align: 'left', fill: D });
  // 아래 띠: 바코드 · 등급 별(최상위 = 넷 다 채움) · 네모 코드
  ctx.strokeStyle = C; ctx.lineWidth = S(0.0025); ctx.globalAlpha = 0.75; ctx.setLineDash([S(0.012), S(0.01)]);
  ctx.beginPath(); ctx.moveTo(X(L + 0.03), Y(-0.49)); ctx.lineTo(X(R - 0.03), Y(-0.49)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  ctx.fillStyle = C; barcode(ctx, X(L + 0.035), Y(-0.515), S(0.25), S(0.062), P.seed);
  T(ctx, `${EN3}-W${w.no}-S  ·  ${dp.y}`, X(L + 0.035), Y(-0.607), { family: GEO, weight: 700, size: S(0.014), ls: S(0.004), align: 'left', fill: D });
  ctx.fillStyle = C;
  for (let i = 0; i < 4; i++) { sparkPath(ctx, X(-0.1 + i * 0.045), Y(-0.545), S(0.018)); ctx.fill(); }
  T(ctx, 'GRADE S', X(-0.0325), Y(-0.6), { family: GEO, weight: 800, size: S(0.016), ls: S(0.005), fill: C });
  T(ctx, 'DEMO', X(0.185), Y(-0.545), { family: GEO, weight: 800, size: S(0.016), ls: S(0.004), fill: D });
  T(ctx, 'COLLECTION', X(0.185), Y(-0.575), { family: GEO, weight: 700, size: S(0.013), ls: S(0.004), fill: D });
  const n = 17, sz = 0.092, qx = R - 0.03 - sz, qy = -0.515, u = sz / n, qr = rngFrom(905 + Number(w.no) * 7 + P.s.id.length);
  const corner = (cx, cy) => (cx < 5 && cy < 5) || (cx >= n - 5 && cy < 5) || (cx < 5 && cy >= n - 5);
  ctx.fillStyle = C;
  for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) if (!corner(cx, cy) && qr() < 0.48) ctx.fillRect(X(qx + cx * u), Y(qy - cy * u), S(u) + 0.5, S(u) + 0.5);
  ctx.lineWidth = S(u);
  for (const [fx, fy] of [[0, 0], [n - 5, 0], [0, n - 5]]) { ctx.strokeRect(X(qx + (fx + 0.5) * u), Y(qy - (fy + 0.5) * u), S(u * 4), S(u * 4)); ctx.fillRect(X(qx + (fx + 1.75) * u), Y(qy - (fy + 1.75) * u), S(u * 1.5), S(u * 1.5)); }
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

// 뒷면: 날씨 기록. 위 띠 = 이 카드의 하늘색 그대로, 하늘색 칩 다섯, 그 날 날씨로 알 수 있는 것과 근거
export function makeBack(P) {
  const W = 1116, H = 1596, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), w = P.w, r = w.rec, dp = dateParts(r.date), dark = P.night;
  const paper = dark ? '#0e1018' : '#f3f1ea', ink = dark ? '#dfe3f0' : '#22273a', soft = dark ? '#8c92aa' : '#6b7084', line = dark ? 'rgba(255,255,255,0.12)' : 'rgba(30,35,60,0.13)';
  c.fillStyle = paper; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, 0, 330); P.sky.forEach(([o, col]) => g.addColorStop(o * 0.85, col)); c.fillStyle = g; c.fillRect(0, 0, W, 330);
  c.save(); c.shadowColor = 'rgba(0,0,30,0.5)'; c.shadowBlur = 10;
  T(c, 'WEATHER DEMO', 64, 78, { family: GEO, weight: 800, size: 26, ls: 6, align: 'left', fill: 'rgba(255,255,255,0.92)' });
  T(c, `NO.W${w.no}-S`, W - 64, 78, { family: GEO, weight: 800, size: 26, ls: 4, align: 'right', fill: 'rgba(255,255,255,0.92)' });
  block(c, w.ko, { x: 64, top: 118, h: 104, align: 'left', fill: '#ffffff' });
  T(c, `${P.skyName} · ${w.en}`, 64, 290, { family: KR, weight: 800, size: 34, ls: 1, align: 'left', fill: '#ffffff' });
  c.restore();
  // 하늘색 칩
  T(c, '날씨 그림 예시 · 실제 관측 아님', 64, 392, { family: KR, weight: 700, size: 26, align: 'left', fill: soft });
  for (let k = 0; k < 5; k++) {
    const col = P.skyAt(k / 4), x = 64 + k * 200, hex = '#' + col.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    c.fillStyle = `rgb(${col.map(Math.round).join(',')})`; c.beginPath(); c.roundRect(x, 414, 172, 70, 12); c.fill();
    c.strokeStyle = line; c.lineWidth = 2; c.stroke();
    T(c, hex.toUpperCase(), x + 4, 516, { family: GEO, weight: 700, size: 20, ls: 2, align: 'left', fill: soft });
  }
  // 기록 표
  const rows = [
    ['날짜 · 시각', `${dp.y}년 ${dp.m}월 ${dp.d}일 (${KDOW[dp.dow]}) ${P.time}`, '가상 예시'],
    ['곳', r.place, '가상 예시'],
    ['날씨', `${w.ko} · ${P.skyName}`, '가상 예시'],
    ['기온 · 습도', `${signed(P.temp)}°C · ${r.hum}%`, '가상 예시'],
    ['바람', r.wind[0] === '고요' ? `고요 ${r.wind[1]} m/s` : `${r.wind[0]}풍 ${r.wind[1]} m/s`, '가상 예시'],
    ['비 · 눈', r.rain ? `${r.rain[0]} ${r.rain[1]}` : '없음', '가상 예시'],
    ['보이는 거리', r.vis, '가상 예시'],
    ...(r.lightning ? [['낙뢰', r.lightning, '가상 예시']] : []),
    ['해 뜸 · 해 짐', `${P.sun.rise} · ${P.sun.set}`, '예시 계산'],
    ['와이퍼', w.wiper, '가상 예시'],
    ['전조등', P.lightsOn ? '켜짐' : '꺼짐', '가상 예시'],
  ];
  let y = 590;
  for (const [k, v, src] of rows) {
    c.fillStyle = line; c.fillRect(64, y - 46, W - 128, 2);
    T(c, k, 64, y, { family: KR, weight: 600, size: 27, align: 'left', fill: soft });
    T(c, v, 320, y, { family: KR, weight: 800, size: 31, align: 'left', fill: ink });
    c.font = `700 20px ${KR}`; const tw = c.measureText(src).width + 28;
    c.strokeStyle = soft; c.lineWidth = 2; c.beginPath(); c.roundRect(W - 64 - tw, y - 28, tw, 36, 18); c.stroke();
    T(c, src, W - 64 - tw / 2, y - 3, { family: KR, weight: 700, size: 20, fill: soft });
    y += 74;
  }
  c.fillStyle = line; c.fillRect(64, y - 46, W - 128, 2);
  T(c, '모든 날짜 · 장소 · 차량 상태 · 기상 수치는 가상 예시입니다', 64, H - 116, { family: KR, weight: 600, size: 21, align: 'left', fill: soft });
  T(c, '실제 여행 관측 아님 · 해 뜸과 해 짐은 예시 좌표로 계산', 64, H - 78, { family: KR, weight: 600, size: 21, align: 'left', fill: soft });
  return cv;
}
