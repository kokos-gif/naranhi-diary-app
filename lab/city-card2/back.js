// 도시 카드 뒷면 · 우리 차가 달린 길. 도시마다 경로 · 바탕 지도 · 지도 각도가 다르다.
// 실제 도로 경로를 카드에 맞게 돌려 그린다(북쪽 화살표로 표시). 확대하면 굽은 길이 보인다.
import { TAU, KR, TALL, c, begin, rr, grain, T, block, isColor } from './draw.js';
import { wheelLine, lighthouse, gull, seoulTower } from './draw-more.js';
import { makeProj, WIN } from './proj.js';
import { TRIP_MAP, drawTripHead, drawTripSpans, drawTripStamps, drawTripPanels } from './back-trip.js';

const MAPWIN = { x: 57, y: 263, w: 886, h: 904 };

// TRIP(trip.js journeyOf 결과)을 주면 "기록 뒷면": 도로 자료 대신 그 여정의 위치 기록으로 길을 그리고, 날씨 칸 · 사건 표지 · 차량 신호 · 차의 일기 · 그날의 하늘을 붙인다
export function makeRouteBack(city, ROUTE, BASE, TRIP = null) {
  const P = makeProj(city, TRIP ? TRIP.line : ROUTE.line);
  const KM = TRIP ? TRIP.km : ROUTE.km;
  const legacy = !!city.legacyBack && !TRIP;                                // 속초의 손으로 맞춘 자리는 도로 뒷면에만(기록 뒷면은 지도를 줄여 붙이므로 자동 배치)
  const { TH, toKm, SC, scr } = P;
  const PTS = P.RK.map(scr);
  const CUM = [0];
  for (let i = 1; i < P.RK.length; i++) CUM.push(CUM[i - 1] + Math.hypot(P.RK[i][0] - P.RK[i - 1][0], P.RK[i][1] - P.RK[i - 1][1]));
  const KM_FIX = KM / CUM.at(-1);           // 줄인 선의 길이를 원래 거리에 맞춘다
  const atKm = km => {
    const target = km / KM_FIX;
    let i = CUM.findIndex(v => v >= target); if (i < 1) i = 1;
    const a = PTS[Math.max(0, i - 4)], b = PTS[Math.min(PTS.length - 1, i + 4)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { p: PTS[i], dir: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] };
  };
  const nearest = ([x, y]) => PTS.reduce((best, p) => { const d = Math.hypot(p[0] - x, p[1] - y); return d < best.d ? { d, p } : best; }, { d: 1e9, p: PTS[0] });

  // ── 바탕 지도: 주변 고속도로 · 주요 국도 · 강 · 해안선 · 바다 · 산 · 지명(공개 지도 자료를 줄인 것)
  const dec = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(scr(toKm([126 + a[i] / 1e4, 36 + a[i + 1] / 1e4]))); return o; };
  const BM = {
    motor: BASE.motor.map(dec), trunk: BASE.trunk.map(dec), coast: BASE.coast.map(dec), sea: BASE.sea ? dec(BASE.sea) : null, seaRows: BASE.seaRows || null,
    rivers: BASE.rivers.map((r, i) => ({ n: r.n, w: r.w, label: i < 12 || r.w === 2, lines: r.p.map(dec).sort((a, b) => b.length - a.length) })),
    peaks: BASE.peaks.map(k => ({ ...k, p: scr(toKm([k.lon, k.lat])) })),
    places: BASE.places.map(k => ({ ...k, p: scr(toKm([k.lon, k.lat])) })),
  };
  // 바다 칸(3px) → 빠른 찾기 · 칠하기 모양
  const seaRow = new Map();
  if (BM.seaRows) for (const r of BM.seaRows.rows) seaRow.set(r[0], r);
  const isSea = (x, y) => {
    if (!BM.seaRows) return false;
    const cell = BM.seaRows.cell, gx = Math.floor((x - WIN.x0) / cell), r = seaRow.get(Math.floor((y - WIN.y0) / cell));
    if (!r) return false;
    for (let i = 1; i < r.length; i += 2) if (gx >= r[i] && gx < r[i + 1]) return true;
    return false;
  };
  let seaShape = null;
  if (BM.sea) { seaShape = new Path2D(); BM.sea.forEach(([x, y], i) => (i ? seaShape.lineTo(x, y) : seaShape.moveTo(x, y))); seaShape.closePath(); }
  else if (BM.seaRows) {
    seaShape = new Path2D(); const cell = BM.seaRows.cell;
    for (const r of BM.seaRows.rows) for (let i = 1; i < r.length; i += 2) seaShape.rect(WIN.x0 + r[i] * cell, WIN.y0 + r[0] * cell - 0.25, (r[i + 1] - r[i]) * cell, cell + 0.5);
  }

  // 길 가까운 참고 지명: 위치는 지도 자료의 것을 쓰고, 길에서 떨어진 거리와 길 위 거리를 다시 잰다
  const townSrc = BASE.towns || ROUTE.towns.filter(t => t.name !== '하남');
  const TOWNS = townSrc.map(t => {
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
    if (seaShape) {
      A(0.07); ctx.fill(seaShape);
      ctx.save(); ctx.clip(seaShape);
      A(0.4); ctx.lineWidth = 1.4;
      for (let y = MAPWIN.y + 8; y < MAPWIN.y + MAPWIN.h; y += 21) { ctx.beginPath(); for (let x = MAPWIN.x; x <= MAPWIN.x + MAPWIN.w; x += 5) ctx.lineTo(x, y + Math.sin(x * 0.09 + y * 0.31) * 4); ctx.stroke(); }
      ctx.restore();
    }
    A(0.85); ctx.lineWidth = 1.8; for (const l of BM.coast) { path(l); ctx.stroke(); }
    // 강: 굵고 옅게
    for (const r of BM.rivers) { A(r.w === 2 ? 0.26 : 0.2); ctx.lineWidth = r.w === 2 ? 4.2 : 1.8; for (const l of r.lines) { path(l); ctx.stroke(); } }
    // 도로: 가늘고 또렷하게
    A(0.34); ctx.lineWidth = 0.9; for (const l of BM.trunk) { path(l); ctx.stroke(); }
    A(0.6); ctx.lineWidth = 1.7; for (const l of BM.motor) { path(l); ctx.stroke(); }
    ctx.restore();
  }

  return theme => () => {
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
    if (TRIP) T(ctx, `OUR TRIP · ${TRIP.id}`, 500, 52, { weight: 800, size: 13, ls: 3, fill: INK });
    else T(ctx, `OUR ROAD · NO.${city.no}`, 500, 53, { weight: 800, size: 14, ls: 5, fill: INK });

    // 제목 · 거리
    if (TRIP) drawTripHead(ctx, TRIP, { INK, DET, eraseOn, eraseOff });
    else {
      block(ctx, `${ROUTE.from} → ${ROUTE.to}`, { x: 88, top: 106, h: 74, align: 'left', fill: INK });
      T(ctx, '우리 차가 달린 길', 90, 232, { family: KR, weight: 700, size: 27, align: 'left', fill: DET });
      T(ctx, `${ROUTE.km.toFixed(0)} KM`, 914, 172, { family: TALL, weight: 400, size: 66, ls: 2, align: 'right', fill: INK });
      T(ctx, `약 ${Math.floor(ROUTE.minutes / 60)}시간 ${ROUTE.minutes % 60}분 · 도로 자료 기준`, 914, 206, { family: KR, weight: 600, size: 16, align: 'right', fill: DET });
    }
    ctx.strokeStyle = DET; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(88, 262); ctx.lineTo(912, 262); ctx.stroke();

    const start = PTS[0], end = PTS.at(-1);
    // 기록 뒷면: 지도 전체를 줄여 왼쪽 위에 둔다(오른쪽 · 아래에 기록 칸). 지도 안 좌표 · 바다 칸 자료는 그대로 쓴다
    if (TRIP) {
      const { s, x, y } = TRIP_MAP;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, MAPWIN.w * s, MAPWIN.h * s); ctx.clip();
      ctx.translate(x - MAPWIN.x * s, y - MAPWIN.y * s); ctx.scale(s, s);
    }
    // 바탕 지도(주변 도로 · 강 · 해안선)
    baseMap(ctx, theme, color, foilAll);
    // 글자가 놓인 자리(바탕 지도의 이름이 겹치지 않게 적어 둔다)
    const tw = (s, size, weight = 700, ls = 0) => { ctx.save(); ctx.font = `${weight} ${size}px ${KR}`; const w = ctx.measureText(s).width + ls * s.length; ctx.restore(); return w; };
    const rects = [];
    const hit = r => rects.some(q => r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1]);
    const nearRoute = (r, m) => PTS.some(([x, y]) => x > r[0] - m && x < r[0] + r[2] + m && y > r[1] - m && y < r[1] + r[3] + m);
    const inMap = r => r[0] > MAPWIN.x + 8 && r[0] + r[2] < MAPWIN.x + MAPWIN.w - 8 && r[1] > MAPWIN.y + 8 && r[1] + r[3] < MAPWIN.y + MAPWIN.h - 8;
    const free = (r, m) => inMap(r) && !hit(r) && !nearRoute(r, m);

    // 양 끝: 이름표와 작은 그림의 자리. 속초는 손으로 맞춘 자리, 다른 도시는 길 바깥쪽에서 빈 곳을 고른다
    const ends = { start: { pt: start, word: '출발', name: ROUTE.from }, end: { pt: end, word: '도착', name: ROUTE.to } };
    const DIRS = Array.from({ length: 16 }, (_, k) => [Math.cos(k * TAU / 16), Math.sin(k * TAU / 16)]);
    const outward = (pt, km) => { const q = atKm(km).p, dx = pt[0] - q[0], dy = pt[1] - q[1], L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L]; };
    const pick = (cands, score) => cands.filter(x => x.ok).sort((a, b) => score(b) - score(a))[0] || cands.sort((a, b) => score(b) - score(a))[0];
    if (legacy) {
      rects.push([start[0] - 84, start[1] - 124, 190, 232], [end[0] - 196, end[1] - 186, 300, 250]);
    } else {
      const edge = Math.min(20, KM * 0.1);
      ends.start.o = outward(start, edge); ends.end.o = outward(end, KM - edge);
      // 이름표는 카드 안쪽이면 지도 창 가장자리에 걸쳐도 된다(끝점이 지도 모서리에 붙는 도시가 있다)
      const inCard = r => (TRIP ? inMap(r) : r[0] > 64 && r[0] + r[2] < 936 && r[1] > 272 && r[1] + r[3] < 1160);   // 기록 뒷면은 지도를 잘라 붙이므로 창 안에만
      for (const e of Object.values(ends)) {
        const w = Math.max(tw(e.name, 50, 900), tw(e.word, 15) + 8) + 8, h = 70;
        const cands = DIRS.map(u => {
          const d = 30 + Math.abs(u[0]) * w / 2 + Math.abs(u[1]) * h / 2, cx = e.pt[0] + u[0] * d, cy = e.pt[1] + u[1] * d;
          const r = [cx - w / 2, cy - h / 2, w, h];
          return { u, r, ok: inCard(r) && !hit(r) && !nearRoute(r, 8), inside: inCard(r) };
        });
        const best = pick(cands.filter(x => x.inside).length ? cands.filter(x => x.inside) : cands, x => x.u[0] * e.o[0] + x.u[1] * e.o[1]);
        e.box = best.r;
        if (TRIP && !inMap(e.box)) {                                     // 기록 뒷면은 지도를 잘라 붙인다: 창 밖이면 안으로 당기고, 핀과 겹치면 옆으로 비킨다
          let [bx0, by0, bw, bh] = e.box;
          const lim = (v, a, b) => Math.min(Math.max(v, a), b);
          bx0 = lim(bx0, MAPWIN.x + 10, MAPWIN.x + MAPWIN.w - 10 - bw); by0 = lim(by0, MAPWIN.y + 10, MAPWIN.y + MAPWIN.h - 10 - bh);
          if (e.pt[0] > bx0 - 22 && e.pt[0] < bx0 + bw + 22 && e.pt[1] > by0 - 22 && e.pt[1] < by0 + bh + 22) bx0 = e.pt[0] + 26 + bw < MAPWIN.x + MAPWIN.w - 10 ? e.pt[0] + 26 : e.pt[0] - 26 - bw;
          e.box = [bx0, by0, bw, bh];
        }
        rects.push(e.box);
      }
      // 작은 그림: 빈자리가 있을 때만(크기를 줄여 가며 찾고, 없으면 그리지 않는다)
      for (const e of Object.values(ends)) {
        e.icon = null;
        for (const S of [88, 72, 58]) {
          const cands = [];
          for (const u of DIRS) for (const d of [S + 4, S + 32, S + 62]) {
            const cx = e.pt[0] + u[0] * d, by = e.pt[1] + u[1] * d + S / 2;
            const r = [cx - S * 0.6, by - S, S * 1.2, S];
            if (free(r, 8)) cands.push({ u, d, r });
          }
          if (cands.length) { e.icon = cands.sort((a, b) => (b.u[0] * e.o[0] + b.u[1] * e.o[1] - b.d / 400) - (a.u[0] * e.o[0] + a.u[1] * e.o[1] - a.d / 400))[0].r; break; }
        }
        if (e.icon) rects.push(e.icon);
      }
    }
    // 나침반 · 축척: 길과 끝점에서 먼 모서리
    const bar = 20 * SC * KM_FIX;
    // 속초는 원래 자리(오른쪽 아래 · 왼쪽 위)를 먼저, 다른 도시는 양 끝점에서 가장 먼 빈 모서리
    const farFromEnds = r => Math.min(...[start, end].map(([x, y]) => Math.hypot(x - (r[0] + r[2] / 2), y - (r[1] + r[3] / 2))));
    const corner = (cands, o) => cands.map((c, i) => ({ ...c, i, ok: inMap(c.r) && !hit(c.r) && !nearRoute(c.r, 6) }))
      .filter(c => c.ok || !cands.some((_, j) => j !== c.i)).sort((a, b) => (legacy ? a.i - b.i : farFromEnds(b.r) - farFromEnds(a.r)))[0] || { ...cands[0] };
    const compass = corner([[866, 1076], [866, 344], [134, 1076], [134, 344]].map(([x, y]) => ({ x, y, r: [x - 44, y - 46, 88, 92] })));
    rects.push(compass.r);
    const scaleAt = corner([[92, 300], [92, 1138], [908 - bar, 300], [908 - bar, 1138]].map(([x, y]) => ({ x, y, r: [x - 6, y - 18, bar + 12, 30] })));
    rects.push(scaleAt.r);

    // 바다 이름
    if (city.sea) {
      let seaAt = null;
      if (legacy) seaAt = [Math.min(890, end[0] + 74), end[1] - 30];
      else {
        const sw = tw(city.sea, 21, 800, 5);
        const ok = ([x, y]) => { const r = [x - sw / 2 - 6, y - 24, sw + 12, 32]; return isSea(x, y - 8) && isSea(r[0], r[1]) && isSea(r[0] + r[2], r[1]) && isSea(r[0], r[1] + r[3]) && isSea(r[0] + r[2], r[1] + r[3]) && free(r, 16); };
        for (const rad of [70, 100, 140, 190, 250, 320, 400]) { seaAt = DIRS.map(u => [end[0] + u[0] * rad, end[1] + u[1] * rad]).find(ok); if (seaAt) break; }
        if (!seaAt) for (let y = MAPWIN.y + 40; y < MAPWIN.y + MAPWIN.h && !seaAt; y += 24) for (let x = MAPWIN.x + 50; x < MAPWIN.x + MAPWIN.w - 50; x += 24) if (ok([x, y])) { seaAt = [x, y]; break; }
      }
      if (seaAt) {
        T(ctx, city.sea, seaAt[0], seaAt[1], { family: KR, weight: 800, size: 21, ls: 5, fill: DET });
        rects.push([seaAt[0] - 40, seaAt[1] - 24, 80, 32]);
      }
    }

    // 참고 지명(실제 위치의 작은 고리)
    for (const t of TOWNS) {
      const { p, n } = t;
      const dx = p[0] - n.p[0], dy = p[1] - n.p[1], len = Math.hypot(dx, dy) || 1;
      ctx.strokeStyle = DET; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, TAU); ctx.stroke();
      ctx.setLineDash([3, 5]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(n.p[0], n.p[1]); ctx.stroke(); ctx.setLineDash([]);
      const w = tw(t.name, 21);
      // 길 반대쪽 → 그 자리가 막혔으면 다른 쪽
      const opts = [[dx / len > -0.2, dy < 0], [dx / len <= -0.2, dy < 0], [dx / len > -0.2, dy >= 0], [dx / len <= -0.2, dy >= 0]].map(([right, up]) => {
        const lx = p[0] + (right ? 13 : -13), ly = p[1] + (up ? -6 : 20);
        return { right, lx, ly, r: [right ? lx : lx - w, ly - 21, w, 27] };
      });
      const o = legacy ? opts[0] : (opts.find(q => !hit(q.r) && !nearRoute(q.r, 4)) || opts[0]);
      T(ctx, t.name, o.lx, o.ly, { family: KR, weight: 700, size: 21, align: o.right ? 'left' : 'right', fill: DET });
      rects.push(o.r, [p[0] - 9, p[1] - 9, 18, 18]);
    }

    // 기록 뒷면: 비 · 안개 · 터널 · 밤길 구간(길 아래에 깔고 길 · 도로 이름을 위에 올린다)
    if (TRIP) drawTripSpans(ctx, TRIP, { DET, PTS });
    // 길: 바탕을 한 번 지우고 그 위에 굵은 선
    const road = () => { ctx.beginPath(); for (const [x, y] of PTS) ctx.lineTo(x, y); };
    eraseOn(); ctx.lineWidth = 13; road(); ctx.stroke(); eraseOff();
    ctx.strokeStyle = INK; ctx.lineWidth = 5.5; road(); ctx.stroke();
    // 10 km 눈금, 50 km 마다 숫자
    for (let km = 10; km < KM - 4; km += 10) {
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
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const label = rd.ref ? `${rd.name} ${rd.ref}` : rd.name;
      if (rd.km > 40) {
        if (!legacy && Math.abs(ang) > Math.PI / 2) ang += ang > 0 ? -Math.PI : Math.PI;   // 글자가 거꾸로 서지 않게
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
    if (legacy) {
      T(ctx, '출발', start[0] + 6, start[1] + 46, { family: KR, weight: 700, size: 15, ls: 3, fill: DET });
      block(ctx, ROUTE.from, { x: start[0] + 6, top: start[1] + 56, h: 40, fill: INK });
      T(ctx, '도착', end[0] - 26, end[1] - 66, { family: KR, weight: 700, size: 15, ls: 3, align: 'right', fill: DET });
      block(ctx, ROUTE.to, { x: end[0] - 24, top: end[1] - 56, h: 40, align: 'right', fill: INK });
      seoulTower(ctx, start[0] - 46, start[1] - 26, 92, DET, DET);
      wheelLine(ctx, end[0] - 150, end[1] - 96, 34, end[1] - 44, DET, DET, 12);
      lighthouse(ctx, Math.min(884, end[0] + 62), end[1] - 96, 86, DET, DET);
      gull(ctx, end[0] - 70, end[1] - 104, 12, DET); gull(ctx, end[0] - 40, end[1] - 122, 8, DET);
    } else {
      for (const e of Object.values(ends)) {
        const [x, y, w] = e.box, cx = x + w / 2;
        T(ctx, e.word, cx, y + 16, { family: KR, weight: 700, size: 15, ls: 3, fill: DET });
        block(ctx, e.name, { x: cx, top: y + 26, h: 40, fill: INK });
        if (!e.icon) continue;
        const [ix, iy, iw, ih] = e.icon;
        (e === ends.start ? (cx2, by, h) => seoulTower(ctx, cx2, by, h, DET, DET) : (cx2, by, h) => city.mini?.(ctx, cx2, by, h, DET, DET))(ix + iw / 2, iy + ih, ih);
      }
    }

    // 기록 뒷면: 비 · 안개 · 터널 · 밤길 구간과 쉼 · 충전 · 창문 · 얼음길 도장
    if (TRIP) drawTripStamps(ctx, TRIP, { INK, DET, scr, toKm, free, rects, eraseOn, eraseOff });

    // 방위 · 축척
    const { x: cx, y: cy } = compass;
    ctx.strokeStyle = DET; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, TAU); ctx.stroke();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-TH);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(8, 6); ctx.lineTo(0, 0); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
    T(ctx, 'N', 0, -36, { weight: 800, size: 15, fill: DET });
    ctx.restore();
    const { x: bx, y: by } = scaleAt;
    ctx.strokeStyle = DET; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 8); ctx.lineTo(bx + bar, by + 8); ctx.lineTo(bx + bar, by); ctx.stroke();
    T(ctx, '20 km', bx + bar / 2, by - 6, { weight: 700, size: 13, ls: 1, fill: DET });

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

    if (TRIP) {
      ctx.restore();                                                     // 지도 줄이기 끝
      const { s, x, y } = TRIP_MAP;
      ctx.strokeStyle = DET; ctx.lineWidth = 1.4; ctx.strokeRect(x, y, MAPWIN.w * s, MAPWIN.h * s);
      drawTripPanels(ctx, TRIP, { INK, DET, color });
      return ctx.canvas;
    }

    // 지나온 곳 줄
    const stops =[{ name: ROUTE.from, km: 0 }, ...TOWNS.filter(t => t.offKm <= 8).map(t => ({ name: t.name, km: t.alongKm })), { name: ROUTE.to, km: ROUTE.km }];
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
}

// 지도 자료를 아직 받지 않은 곳(관광지)의 뒷면: 같은 틀 · 이름 · 자리 표시만. 자료를 받으면 makeRouteBack 으로 바뀐다
export function makePendingBack(city) {
  return theme => () => {
    const color = isColor(), clear = !!theme.clear, foilAll = clear || !!theme.dark;
    const ctx = begin(clear ? (color ? null : '#000') : c(theme.paper), color ? 1.6 : 1);
    if (color && !clear) grain(ctx, 91, theme.dark ? 0.05 : 0.035);
    const INK = c(theme.ink, '#ff0000'), DET = c(theme.ink, foilAll ? 'rgb(170,0,0)' : '#000');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 3; rr(ctx, 40, 40, 920, 1320, 12); ctx.stroke();
    ctx.strokeStyle = DET; ctx.lineWidth = 1.2; rr(ctx, 56, 56, 888, 1288, 6); ctx.stroke();
    T(ctx, `OUR ROAD · NO.${city.no}`, 500, 110, { weight: 800, size: 14, ls: 5, fill: INK });
    block(ctx, `서울 → ${city.ko}`, { x: 500, top: 470, h: 96, fill: INK });
    T(ctx, '뒷면 지도 준비 중', 500, 650, { family: KR, weight: 800, size: 34, fill: DET });
    T(ctx, '지도 자료를 받으면 서울에서 이곳까지 우리 차가 달린 길이 그려집니다', 500, 700, { family: KR, weight: 500, size: 19, fill: DET });
    ctx.strokeStyle = DET; ctx.lineWidth = 5; ctx.setLineDash([2, 16]);
    ctx.beginPath(); ctx.moveTo(250, 960); ctx.bezierCurveTo(420, 840, 580, 1100, 750, 930); ctx.stroke(); ctx.setLineDash([]);
    for (const [x, y] of [[250, 960], [750, 930]]) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 14, 0, TAU); ctx.fill(); }
    T(ctx, '서울', 250, 1010, { family: KR, weight: 800, size: 24, fill: INK });
    T(ctx, city.ko, 750, 980, { family: KR, weight: 800, size: 24, fill: INK });
    T(ctx, `${city.region} · ${city.ll[1].toFixed(4)}°N ${city.ll[0].toFixed(4)}°E`, 500, 1294, { family: KR, weight: 500, size: 13, fill: DET });
    return ctx.canvas;
  };
}
