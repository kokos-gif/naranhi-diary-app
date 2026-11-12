// 기록 뒷면(11/11 연구 시안): 여정 기록(trip.js journeyOf)을 카드 뒷면 칸에 붙인다.
// 머리(날짜 · 날씨 칸) / 지도 위 사건 표지 / 오른쪽 "차가 알려 준 것" / 아래 "차의 일기" · "그날의 하늘" 띠 / 맨 아래 두 줄.
// 색 판(color)이 아니면 박 · 홀로 자리 그림이므로 색은 칠하지 않고 선 · 글자만 같은 자리에 둔다.
import { TAU, KR, TALL, rr, T, block } from './draw.js';

export const TRIP_MAP = { s: 0.7, x: 66, y: 276 };            // 지도를 줄여 두는 자리(카드 좌표). 원래 지도 창 886×904 → 620×633

const tw = (ctx, s, size, weight = 700) => { ctx.save(); ctx.font = `${weight} ${size}px ${KR}`; const w = ctx.measureText(s).width; ctx.restore(); return w; };

// ───────── 머리: 출발 → 도착 · 날짜 · 거리 · 시각 · 날씨 칸 ─────────
export function drawTripHead(ctx, TRIP, o) {
  const { INK, DET, eraseOn, eraseOff } = o;
  block(ctx, `${TRIP.from} → ${TRIP.to}`, { x: 88, top: 98, h: 62, align: 'left', fill: INK });
  T(ctx, TRIP.dateText, 90, 198, { family: KR, weight: 700, size: 22, align: 'left', fill: DET });
  T(ctx, `${TRIP.km.toFixed(0)} KM`, 914, 150, { family: TALL, weight: 400, size: 58, ls: 2, align: 'right', fill: INK });
  T(ctx, `${TRIP.startClock} 출발 · ${TRIP.endClock} 도착`, 914, 182, { family: KR, weight: 600, size: 16, align: 'right', fill: DET });
  T(ctx, `${Math.floor(TRIP.durMin / 60)}시간 ${TRIP.durMin % 60}분 · 쉰 시간 포함`, 914, 204, { family: KR, weight: 500, size: 14, align: 'right', fill: DET });
  // 날씨 칸: 공책의 날씨 칸처럼 차가 기록한 것만 채운다(맑음 · 흐림은 차가 알 수 없어 칸이 없다)
  let x = 88;
  const y = 236;
  for (const ch of TRIP.chips) {
    const w = tw(ctx, ch.t, 16, 800) + 26;
    rr(ctx, x, y - 15, w, 30, 15);
    if (ch.on) {
      ctx.fillStyle = INK; ctx.fill();
      eraseOn(); T(ctx, ch.t, x + w / 2, y + 6, { family: KR, weight: 800, size: 16, fill: ctx.fillStyle }); eraseOff();
    } else {
      ctx.globalAlpha = 0.4; ctx.strokeStyle = DET; ctx.lineWidth = 1.3; ctx.stroke();
      T(ctx, ch.t, x + w / 2, y + 6, { family: KR, weight: 600, size: 16, fill: DET }); ctx.globalAlpha = 1;
    }
    x += w + 8;
  }
  T(ctx, '채운 칸 = 차가 기록한 날씨', 912, 242, { family: KR, weight: 500, size: 12.5, align: 'right', fill: DET });
}

// ───────── 지도 위 구간 표지(지도 좌표계 안에서, 길을 긋기 전에 부른다 → 길 · 도로 이름이 그 위에 온다) ─────────
export function drawTripSpans(ctx, TRIP, o) {
  const { DET, PTS } = o;
  const idx = D => { const i = TRIP.lineD.findIndex(v => v >= D); return i < 0 ? PTS.length - 1 : i; };
  const nrm = i => { const a = PTS[Math.max(0, i - 3)], b = PTS[Math.min(PTS.length - 1, i + 3)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; };
  const along = (s, gap, fn) => { let last = null; for (let i = idx(s.D1); i <= idx(s.D2); i++) { const p = PTS[i]; if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < gap) continue; last = p; fn(p, nrm(i)); } };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 터널: 그 구간 길을 굵고 어둡게 + 옆에 굴 입구
  for (const s of TRIP.tunnel) {
    const i1 = idx(s.D1), i2 = Math.max(idx(s.D2), i1 + 1);
    ctx.strokeStyle = DET; ctx.lineWidth = 21; ctx.beginPath();                // 길을 지울 때(13) 가장자리만 남아 굴처럼 보인다 for (let i = i1; i <= Math.min(i2, PTS.length - 1); i++) ctx.lineTo(PTS[i][0], PTS[i][1]); ctx.stroke();
    const i = Math.round((i1 + i2) / 2), p = PTS[Math.min(i, PTS.length - 1)], [nx, ny] = nrm(i);
    arch(ctx, p[0] + nx * 30, p[1] + ny * 30, 12, DET);
  }
  // 비: 길 양옆 빗줄기(센 비는 굵게)
  for (const s of TRIP.rain) {
    ctx.strokeStyle = DET; ctx.lineWidth = s.v >= 3 ? 3.2 : 2.2;
    along(s, 11, (p, [nx, ny]) => { for (const k of [-1, 1]) { const x = p[0] + nx * 18 * k, y = p[1] + ny * 18 * k; ctx.beginPath(); ctx.moveTo(x + 4, y - 7); ctx.lineTo(x - 4, y + 7); ctx.stroke(); } });
  }
  // 안개: 길 양옆 점
  ctx.fillStyle = DET;
  for (const s of TRIP.fog) along(s, 9, (p, [nx, ny]) => { for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(p[0] + nx * 17 * k, p[1] + ny * 17 * k, 2.8, 0, TAU); ctx.fill(); } });
  // 전조등을 켠 길: 시작 자리에 달
  for (const s of TRIP.night) { const i = idx(s.D1), p = PTS[i], [nx, ny] = nrm(i); moon(ctx, p[0] - nx * 32, p[1] - ny * 32, 12, DET); }
  ctx.restore();
}

// ───────── 지도 위 한 점 사건(출발 · 도착 핀 다음에 부른다) ─────────
export function drawTripStamps(ctx, TRIP, o) {
  const { INK, DET, scr, toKm, free, rects, eraseOn, eraseOff } = o;
  // 한 점 사건: 쉼 · 충전 · 창문 · 얼음길 알림 — 도장 + 이름표(빈자리가 있을 때만)
  const stamp = (ll, icon, label) => {
    const [x, y] = scr(toKm(ll));
    eraseOn(); ctx.beginPath(); ctx.arc(x, y, 25, 0, TAU); ctx.fill(); eraseOff();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 21, 0, TAU); ctx.stroke();
    icon(ctx, x, y, DET);
    rects.push([x - 25, y - 25, 50, 50]);
    const w = tw(ctx, label, 21, 800) + 4;
    const spot = [[x + 31, y - 15], [x - 31 - w, y - 15], [x - w / 2, y - 60], [x - w / 2, y + 31]].map(([lx, ly]) => [lx, ly, w, 29]).find(r => free(r, 2));
    if (!spot) return;
    T(ctx, label, spot[0], spot[1] + 23, { family: KR, weight: 800, size: 21, align: 'left', fill: INK });
    rects.push(spot);
  };
  for (const s of TRIP.stops) stamp(s.ll, s.kind === 'charge' ? bolt : s.kind === 'fuel' ? pump : cup, s.kind === 'charge' ? `충전 ${s.from}→${s.to}%` : s.kind === 'fuel' ? `주유 ${s.min}분` : `쉼 ${s.min}분`);
  for (const w of TRIP.windows) stamp(w.ll, flag, '창문');
  for (const e of TRIP.icy) stamp(e.ll, flake, '얼음길');
}

// ───────── 오른쪽 칸 · 차의 일기 · 그날의 하늘 · 맨 아래 두 줄 ─────────
export function drawTripPanels(ctx, TRIP, o) {
  const { INK, DET, color } = o;
  const { s: MS, x: MX, y: MY } = TRIP_MAP;
  const X0 = MX + 886 * MS + 16, X1 = 930;
  // 차가 알려 준 것: 차량 신호 한 줄씩, 오른쪽 끝에 근거
  T(ctx, '차가 알려 준 것', X0, 302, { family: KR, weight: 800, size: 19, align: 'left', fill: INK });
  T(ctx, '차량 신호 → 카드 뒷면', X0, 322, { family: KR, weight: 500, size: 12.5, align: 'left', fill: DET });
  let y = 340;
  for (const s of TRIP.signals) {
    T(ctx, s.label, X0, y + 17, { family: KR, weight: 700, size: 15, align: 'left', fill: DET });
    T(ctx, s.src, X1, y + 17, { family: KR, weight: 500, size: 11.5, align: 'right', fill: DET });
    T(ctx, s.value, X0, y + 43, { family: KR, weight: 800, size: 20, align: 'left', fill: INK });
    if (s.note) T(ctx, s.note, X1, y + 43, { family: KR, weight: 600, size: 13.5, align: 'right', fill: DET });
    ctx.save(); ctx.globalAlpha = 0.3; ctx.strokeStyle = DET; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X0, y + 55); ctx.lineTo(X1, y + 55); ctx.stroke(); ctx.restore();
    y += 62;
  }

  // 차의 일기: 줄 공책. 첫 문장 · 끝 문장은 꼭, 가운데는 다섯 줄 안에서 앞에서부터
  const DY = 924;
  ctx.strokeStyle = DET; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(88, DY); ctx.lineTo(912, DY); ctx.stroke();
  T(ctx, '차의 일기', 90, DY + 30, { family: KR, weight: 800, size: 18, align: 'left', fill: INK });
  T(ctx, '기록으로 쓴 문장 · 같은 기록이면 같은 글', 910, DY + 30, { family: KR, weight: 500, size: 12.5, align: 'right', fill: DET });
  ctx.save(); ctx.font = `600 22px ${KR}`;
  const wrap = s => { const out = []; let cur = ''; for (const w of s.split(' ')) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width > 812 && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; };
  const per = TRIP.sentences.map(wrap);
  ctx.restore();
  const keep = new Set([0, per.length - 1]);
  let n = per[0].length + (per.length > 1 ? per.at(-1).length : 0);
  for (let i = 1; i < per.length - 1; i++) if (n + per[i].length <= 5) { keep.add(i); n += per[i].length; }
  const lines = per.filter((_, i) => keep.has(i)).flat().slice(0, 5);
  const LH = 38, top = DY + 68;
  ctx.save(); ctx.globalAlpha = 0.28; ctx.strokeStyle = DET; ctx.lineWidth = 1;
  for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(88, top + k * LH + 11); ctx.lineTo(912, top + k * LH + 11); ctx.stroke(); }
  ctx.restore();
  lines.forEach((ln, k) => T(ctx, ln, 92, top + k * LH, { family: KR, weight: 600, size: 22, align: 'left', fill: DET }));

  // 그날의 하늘: 출발 → 도착 시간 띠. 색은 시각 배색, 비 · 안개 · 터널은 차량 신호 구간
  ctx.strokeStyle = DET; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(88, 1160); ctx.lineTo(912, 1160); ctx.stroke();
  T(ctx, '그날의 하늘', 90, 1182, { family: KR, weight: 800, size: 15, align: 'left', fill: INK });
  T(ctx, '색 = 기록 시각 · 빗금 = 와이퍼 · 흰 띠 = 안개등 · 검은 칸 = 터널', 910, 1182, { family: KR, weight: 500, size: 12, align: 'right', fill: DET });
  const BX0 = 110, BX1 = 890, BY = 1192, BH = 30, bx = t => BX0 + (BX1 - BX0) * t / TRIP.tEnd;
  ctx.save(); rr(ctx, BX0, BY, BX1 - BX0, BH, 6); ctx.clip();
  if (color) {
    const n2 = TRIP.sky.length - 1, sw = (BX1 - BX0) / n2;
    for (let k = 0; k < n2; k++) {
      const s = TRIP.sky[k], g = ctx.createLinearGradient(0, BY, 0, BY + BH);
      g.addColorStop(0, s.zen); g.addColorStop(1, s.hor);
      ctx.fillStyle = g; ctx.fillRect(BX0 + k * sw - 0.5, BY, sw + 1, BH);
    }
  }
  const span = (s, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(bx(s.T1), BY, Math.max(2, bx(s.T2) - bx(s.T1)), BH); ctx.clip(); fn(bx(s.T1), bx(s.T2)); ctx.restore(); };
  for (const s of TRIP.rain) span(s, (a, b) => {
    if (color) { ctx.fillStyle = 'rgba(60,78,98,0.35)'; ctx.fillRect(a, BY, b - a, BH); }
    ctx.strokeStyle = color ? 'rgba(255,255,255,0.8)' : DET; ctx.lineWidth = s.v >= 3 ? 2.2 : 1.6;
    for (let x = a - BH; x < b + BH; x += s.v >= 3 ? 6 : 8) { ctx.beginPath(); ctx.moveTo(x + 9, BY); ctx.lineTo(x, BY + BH); ctx.stroke(); }
  });
  for (const s of TRIP.fog) span(s, (a, b) => {
    if (color) { ctx.fillStyle = 'rgba(238,240,244,0.6)'; ctx.fillRect(a, BY, b - a, BH); }
    else { ctx.fillStyle = DET; for (let x = a + 3; x < b; x += 7) for (let yy = BY + 5; yy < BY + BH; yy += 7) { ctx.beginPath(); ctx.arc(x, yy, 1.3, 0, TAU); ctx.fill(); } }
  });
  for (const s of TRIP.tunnel) span(s, (a, b) => { ctx.fillStyle = color ? 'rgba(18,18,26,0.9)' : DET; ctx.fillRect(a, BY, b - a, BH); });
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; rr(ctx, BX0, BY, BX1 - BX0, BH, 6); ctx.stroke();
  // 쉼 · 충전 표지(띠 아래 작은 삼각형)
  ctx.fillStyle = DET;
  for (const s of TRIP.stops) {
    const x = bx(s.T);
    ctx.beginPath(); ctx.moveTo(x, BY + BH + 3); ctx.lineTo(x - 6, BY + BH + 12); ctx.lineTo(x + 6, BY + BH + 12); ctx.closePath(); ctx.fill();
    T(ctx, s.kind === 'charge' ? '충전' : s.kind === 'fuel' ? '주유' : '쉼', x, BY + BH + 28, { family: KR, weight: 700, size: 13, fill: DET });
  }
  // 시각: 양 끝은 출발 · 도착, 가운데는 정시마다(양 끝 글자와 겹치지 않을 때만)
  T(ctx, `${TRIP.startClock} ${TRIP.from}`, BX0, BY + BH + 48, { family: KR, weight: 700, size: 15, align: 'left', fill: INK });
  T(ctx, `${TRIP.endClock} ${TRIP.to}`, BX1, BY + BH + 48, { family: KR, weight: 700, size: 15, align: 'right', fill: INK });
  const [sh, sm] = TRIP.startClock.split(':').map(Number), h0 = sh + sm / 60;
  for (let h = Math.ceil(h0 + 0.01); (h - h0) * 3600 < TRIP.tEnd; h++) {
    const x = bx((h - h0) * 3600);
    ctx.strokeStyle = DET; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, BY - 4); ctx.lineTo(x, BY); ctx.stroke();
    if (x - BX0 > 130 && BX1 - x > 130) T(ctx, `${h % 24}시`, x, BY + BH + 48, { family: KR, weight: 600, size: 13, fill: DET });
  }

  // 맨 아래 두 줄(지우지 않는다: 앞 줄은 기록의 성격, 뒤 줄은 지도 자료 사용 조건)
  T(ctx, TRIP.synthetic ? '시연용 가상 기록(도로 자료의 길 + 정해 둔 사건) · 실제 주행 기록이 아닙니다' : '우리 차 기록 · 위치와 차량 신호로 그렸습니다', 500, 1294, { family: KR, weight: 500, size: 13, fill: DET });
  T(ctx, '경로 · 지도 자료 © OpenStreetMap contributors', 500, 1318, { weight: 600, size: 11.5, ls: 1, fill: DET });
}

// ───────── 작은 그림 ─────────
function cup(ctx, x, y, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(x - 9, y - 6); ctx.lineTo(x - 7, y + 9); ctx.lineTo(x + 5, y + 9); ctx.lineTo(x + 7, y - 6); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + 9, y + 1, 4.5, -1.3, 1.4); ctx.stroke();
}
function bolt(ctx, x, y, col) {
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x + 3, y - 13); ctx.lineTo(x - 8, y + 2); ctx.lineTo(x - 1, y + 2); ctx.lineTo(x - 4, y + 13); ctx.lineTo(x + 8, y - 3); ctx.lineTo(x + 1, y - 3); ctx.closePath(); ctx.fill();
}
function pump(ctx, x, y, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.strokeRect(x - 8, y - 10, 11, 20);
  ctx.beginPath(); ctx.moveTo(x + 3, y - 5); ctx.lineTo(x + 9, y - 1); ctx.lineTo(x + 9, y + 8); ctx.stroke();
}
function flag(ctx, x, y, col) {
  ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(x - 7, y + 12); ctx.lineTo(x - 7, y - 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 7, y - 12); ctx.quadraticCurveTo(x + 2, y - 14, x + 11, y - 6); ctx.quadraticCurveTo(x + 2, y - 1, x - 7, y - 2); ctx.closePath(); ctx.fill();
}
function flake(ctx, x, y, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 2.6;
  for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + Math.PI / 6; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); ctx.lineTo(x - Math.cos(a) * 12, y - Math.sin(a) * 12); ctx.stroke(); }
}
function arch(ctx, x, y, r, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.8); ctx.lineTo(x - r, y); ctx.arc(x, y, r, Math.PI, 0); ctx.lineTo(x + r, y + r * 0.8); ctx.stroke();
}
function moon(ctx, x, y, r, col) {                                         // 초승달(왼쪽이 둥근)
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.arc(x, y, r, -Math.PI / 2, Math.PI / 2, true); ctx.quadraticCurveTo(x - r * 0.9, y, x, y - r); ctx.closePath(); ctx.fill();
}
