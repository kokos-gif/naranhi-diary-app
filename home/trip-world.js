// 여행 카드의 안쪽 풍경과 유리 면 인쇄(전부 Canvas 2D). 여행 기록 한 건으로 그린다:
// 출발 시각 → 하늘 색 · 해/달, 비 기록 → 구름과 빗줄기, 도착지 이름 → 큰 제목, 거리 · 시간 → 정보 줄.
// 좌표는 "크게 볼 때 카드 위에서 보이는 자리"(카드 가운데 0, 위가 +). X · Y · S 가 픽셀로 바꿔 준다.
import { block, T, KR, GEO, rngFrom, rr, ringText, sparkPath, spark4, barcode } from '../lab/city-card/draw.js';

const TAU = Math.PI * 2;
const MOOD = {
  day: { sky: [[0, '#1b2fb4'], [0.45, '#2f8fe8'], [0.8, '#7fe6dc'], [1, '#fff2b0']], orb: { x: 0.2, y: 0.4, r: 0.12, color: '#fffbe8', g0: 'rgba(255,250,200,0.85)', g1: 'rgba(255,240,170,0)' },
    band: '#ffffff', cloud: '#f2fbff', far: ['#6fb7f0', '#3f7fd8'], rim: '#eaf8ff', hill: ['#3fd0a8', '#1f8f8a'], tree: '#136a70', town: '#1c2f7a', win: '#ffe28a',
    ground: ['#b8ec7a', '#3fb07a'], road: '#2b2d4a', mark: '#fffbe8', canopy: ['#2fc58f', '#128a78'], title: '#ffffff', sub: '#fff4c2', dust: 0xfff6c8 },
  dusk: { sky: [[0, '#0a0a2c'], [0.4, '#3a1a86'], [0.74, '#d0408e'], [1, '#ff9a5c']], orb: { x: 0.17, y: 0.2, r: 0.15, color: '#fff1d6', g0: 'rgba(255,220,170,0.8)', g1: 'rgba(255,150,110,0)' },
    band: '#ffd0e6', cloud: '#5a3aa0', far: ['#7a3fb8', '#3a1f7a'], rim: '#ffb8e0', hill: ['#5a2fa0', '#2a165e'], tree: '#1a0e44', town: '#120a36', win: '#ffd76a',
    ground: ['#5a3a9a', '#1f1450'], road: '#12102a', mark: '#ffe9c0', canopy: ['#4a2a90', '#22124e'], title: '#ffe9a8', sub: '#ffd0e6', dust: 0xffd9a8, night: true },
};

export function makeTripWorld({ THREE, addLayer, tex, inner, DCAM, HOR, WIN_W, WIN_H }) {
  const vg = (ctx, Y, yTop, yBot, c0, c1) => { const g = ctx.createLinearGradient(0, Y(yTop), 0, Y(yBot)); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };
  const trace = (ctx, X, Y, x0, x1, f) => { for (let x = x0; x <= x1 + 1e-6; x += 0.006) ctx.lineTo(X(x), Y(f(x))); };
  const fillBelow = (ctx, X, Y, ext, f, fill) => { ctx.beginPath(); ctx.moveTo(X(ext[0]), Y(ext[2])); trace(ctx, X, Y, ext[0], ext[1], f); ctx.lineTo(X(ext[1]), Y(ext[2])); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const poly = (ctx, X, Y, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath(); };
  const disc = (ctx, X, Y, S, x, y, r) => { ctx.beginPath(); ctx.arc(X(x), Y(y), S(r), 0, TAU); };

  const GT = HOR, VX = 0.04;                                           // 땅의 윗선 · 길이 사라지는 자리
  const far1 = x => HOR + 0.13 + 0.07 * Math.sin(x * 2.3 + 1.2) + 0.04 * Math.sin(x * 5.1) + 0.015 * Math.sin(x * 12);
  const far2 = x => HOR + 0.06 + 0.05 * Math.sin(x * 3.4 + 2.6) + 0.03 * Math.sin(x * 7.9 + 1) + 0.1 * Math.exp(-(((x + 0.62) / 0.3) ** 2));
  const hill = x => HOR + 0.005 + 0.03 * Math.sin(x * 4.2 + 0.5) + 0.018 * Math.sin(x * 9.3) + 0.09 * Math.exp(-(((x - 0.8) / 0.32) ** 2)) + 0.07 * Math.exp(-(((x + 0.85) / 0.3) ** 2));
  // 길: t = 0(지평선) ~ 1(카드 아래). 가운데 선의 자리와 반쪽 너비
  const roadY = t => GT - (GT + 1.15) * Math.pow(t, 1.55);
  const roadX = t => VX + 0.17 * Math.sin((1 - t) * 2.5) * (1 - t) + 0.07 * t;
  const roadW = t => 0.012 + 0.36 * Math.pow(t, 1.45);

  function build(card, trip) {
    const lg = trip.lg, hour = parseInt(lg.start, 10), rain = lg.summary.rains > 0, P = MOOD[hour >= 17 || hour < 6 ? 'dusk' : 'day'];
    const WIDE = [-1.9, 1.9, -1.15, 0.6], rnd = rngFrom(trip.no * 97 + 5), o = P.orb;
    card.P = P;

    // ── 하늘
    addLayer(card, 3.0, [-2.6, 2.6, -2.0, 2.4], 190, (ctx, X, Y, S) => {
      const g = ctx.createLinearGradient(0, Y(1.3), 0, Y(HOR)); P.sky.forEach(([s, col]) => g.addColorStop(s, col));
      ctx.fillStyle = g; ctx.fillRect(0, 0, X(2.6), Y(-2.0));
      ctx.fillStyle = P.band; for (let i = 0; i < 10; i++) { ctx.globalAlpha = 0.17 - i * 0.015; ctx.fillRect(0, Y(HOR + 0.03 + i * i * 0.011), X(2.6), S(0.005 + i * 0.0012)); }
      for (let i = 0; i < (P.night ? 420 : 60); i++) { ctx.globalAlpha = (P.night ? 0.3 : 0.2) + rnd() * 0.6; ctx.fillStyle = rnd() < 0.15 ? '#ffe9a8' : '#ffffff'; disc(ctx, X, Y, S, -2.6 + rnd() * 5.2, (P.night ? 0.3 : 0.5) + rnd() * 1.9, 0.003 + rnd() * rnd() * 0.009); ctx.fill(); }
      ctx.fillStyle = '#ffffff'; for (let i = 0; i < 24; i++) { ctx.globalAlpha = 0.5 + rnd() * 0.5; spark4(ctx, X(-2.4 + rnd() * 4.8), Y(0.55 + rnd() * 1.6), S(0.012 + rnd() * 0.02)); }
      ctx.globalAlpha = 1;
    });
    // ── 해: 빛살 없이 둥근 빛무리 · 망점 · 고리
    addLayer(card, 2.7, [o.x - 0.62, o.x + 0.62, o.y - 0.62, o.y + 0.62], 420, (ctx, X, Y, S) => {
      const g = ctx.createRadialGradient(X(o.x), Y(o.y), S(o.r * 0.8), X(o.x), Y(o.y), S(0.62)); g.addColorStop(0, o.g0); g.addColorStop(1, o.g1); ctx.fillStyle = g; ctx.fillRect(0, 0, S(1.24), S(1.24));
      ctx.fillStyle = '#ffffff';
      for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) { const x = (i + (j & 1) * 0.5) * 0.028, y = j * 0.0245, d = Math.hypot(x, y); if (d < o.r + 0.02 || d > 0.56) continue; ctx.globalAlpha = P.night ? 0.3 : 0.42; disc(ctx, X, Y, S, o.x + x, o.y + y, 0.0095 * (1 - (d - o.r) / (0.56 - o.r))); ctx.fill(); }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S(0.004); ctx.globalAlpha = 0.6; disc(ctx, X, Y, S, o.x, o.y, o.r + 0.03); ctx.stroke();
      ctx.globalAlpha = 0.4; ctx.setLineDash([S(0.012), S(0.014)]); disc(ctx, X, Y, S, o.x, o.y, o.r + 0.07); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1; ctx.fillStyle = o.color; disc(ctx, X, Y, S, o.x, o.y, o.r); ctx.fill();
    });
    // ── 구름(비가 온 날은 더 많이 · 더 낮게)
    card.clouds = addLayer(card, 2.4, [-1.9, 1.9, -0.1, 1.1], 280, (ctx, X, Y, S) => {
      ctx.fillStyle = P.cloud;
      for (let i = 0; i < (rain ? 22 : 11); i++) { const x = -1.85 + rnd() * 3.4, y = HOR + (rain ? 0.34 : 0.48) + rnd() * 0.5, w = 0.22 + rnd() * 0.42, h = 0.028 + rnd() * 0.024; ctx.globalAlpha = (rain ? 0.6 : 0.45) + rnd() * 0.35; rr(ctx, X(x), Y(y), S(w), S(h), S(h / 2)); ctx.fill(); rr(ctx, X(x + w * 0.18), Y(y + h * 0.8), S(w * 0.55), S(h), S(h / 2)); ctx.fill(); rr(ctx, X(x - w * 0.1), Y(y - h * 0.8), S(w * 0.7), S(h * 0.8), S(h * 0.4)); ctx.fill(); }
      ctx.globalAlpha = 1;
    });
    // ── 먼 산 두 겹
    addLayer(card, 2.2, WIDE, 320, (ctx, X, Y, S) => {
      fillBelow(ctx, X, Y, WIDE, far1, vg(ctx, Y, HOR + 0.24, HOR - 0.1, P.far[0], P.far[1]));
      ctx.globalAlpha = 0.8; ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.004); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], far1); ctx.stroke(); ctx.globalAlpha = 1;
    });
    addLayer(card, 1.9, WIDE, 400, (ctx, X, Y, S) => {
      fillBelow(ctx, X, Y, WIDE, far2, vg(ctx, Y, HOR + 0.18, HOR - 0.1, P.far[1], P.hill[1]));
      ctx.strokeStyle = P.far[0]; ctx.lineWidth = S(0.003); for (let j = 1; j <= 4; j++) { ctx.globalAlpha = 0.4 - j * 0.07; ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], x => far2(x + j * 0.02) - j * 0.024); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
    // ── 도착지의 낮은 건물 줄(길이 사라지는 곳에 모여 있다) + 창
    addLayer(card, 1.6, WIDE, 560, (ctx, X, Y, S) => {
      const base = HOR + 0.002;
      for (let i = 0; i < 46; i++) {
        const x = VX - 0.55 + rnd() * 1.1 + (rnd() - 0.5) * 1.6 * (i % 5 === 0 ? 1 : 0), near = Math.max(0, 1 - Math.abs(x - VX) / 0.5), w = 0.022 + rnd() * 0.04, h = 0.014 + rnd() * 0.03 + near * near * (0.03 + rnd() * 0.07);
        ctx.globalAlpha = 1; ctx.fillStyle = P.town; ctx.fillRect(X(x), Y(base + h), S(w), S(h + 0.01));
        if (rnd() < 0.3) ctx.fillRect(X(x + w * 0.4), Y(base + h + 0.014), S(0.003), S(0.014));
        ctx.fillStyle = P.win;
        for (let yy = base + 0.006; yy < base + h - 0.006; yy += 0.0095) for (let xx = x + 0.005; xx < x + w - 0.006; xx += 0.0085) if (rnd() < (P.night ? 0.6 : 0.5)) { ctx.globalAlpha = P.night ? 0.55 + rnd() * 0.45 : 0.4; ctx.fillRect(X(xx), Y(yy + 0.004), S(0.004), S(0.004)); }
      }
      ctx.globalAlpha = 1;
    });
    // ── 가까운 언덕 + 나무
    addLayer(card, 1.3, WIDE, 480, (ctx, X, Y, S) => {
      ctx.fillStyle = P.tree;
      for (let x = WIDE[0]; x < WIDE[1]; x += 0.016 + rnd() * 0.02) { if (Math.abs(x - VX) < 0.16) continue; const h = 0.014 + rnd() * 0.022, y = hill(x) - 0.003; poly(ctx, X, Y, [[x - h * 0.34, y], [x, y + h], [x + h * 0.34, y]]); ctx.fill(); }
      fillBelow(ctx, X, Y, WIDE, hill, vg(ctx, Y, HOR + 0.1, HOR - 0.16, P.hill[0], P.hill[1]));
    });
    // ── 땅과 길: 밭고랑 선 · 길 · 가운데 점선 · 길가 기둥
    addLayer(card, 1.0, WIDE, 560, (ctx, X, Y, S) => {
      fillBelow(ctx, X, Y, WIDE, () => GT, vg(ctx, Y, GT, GT - 0.9, P.ground[0], P.ground[1]));
      ctx.strokeStyle = P.ground[1]; ctx.lineWidth = S(0.003);
      for (let a = -1.9; a <= 1.9; a += 0.12) { ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(X(VX), Y(GT)); ctx.lineTo(X(VX + a * 3), Y(GT - 1.2)); ctx.stroke(); }
      for (let j = 1; j < 9; j++) { ctx.globalAlpha = 0.25; const y = roadY(j / 9); ctx.beginPath(); ctx.moveTo(X(WIDE[0]), Y(y)); ctx.lineTo(X(WIDE[1]), Y(y)); ctx.stroke(); }
      ctx.globalAlpha = 1;
      const L = [], R = [];
      for (let t = 0; t <= 1.0001; t += 0.02) { L.push([roadX(t) - roadW(t), roadY(t)]); R.push([roadX(t) + roadW(t), roadY(t)]); }
      poly(ctx, X, Y, [...L, ...R.reverse()]); ctx.fillStyle = P.road; ctx.fill();
      ctx.strokeStyle = P.mark; ctx.lineJoin = 'round';
      for (const side of [-1, 1]) { ctx.lineWidth = S(0.005); ctx.globalAlpha = 0.9; ctx.beginPath(); for (let t = 0; t <= 1.0001; t += 0.02) ctx.lineTo(X(roadX(t) + side * roadW(t) * 0.93), Y(roadY(t))); ctx.stroke(); }
      ctx.fillStyle = P.mark; ctx.globalAlpha = 0.95;
      for (let k = 0; k < 14; k++) { const t0 = Math.pow(k / 14, 1.5) * 0.98 + 0.02, t1 = Math.pow((k + 0.5) / 14, 1.5) * 0.98 + 0.02, w0 = roadW(t0) * 0.045, w1 = roadW(t1) * 0.045; poly(ctx, X, Y, [[roadX(t0) - w0, roadY(t0)], [roadX(t0) + w0, roadY(t0)], [roadX(t1) + w1, roadY(t1)], [roadX(t1) - w1, roadY(t1)]]); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (let k = 1; k < 9; k++) for (const side of [-1, 1]) {            // 길가 기둥(가까울수록 크다)
        const t = Math.pow(k / 9, 1.4), x = roadX(t) + side * roadW(t) * 1.16, y = roadY(t), h = 0.012 + 0.07 * t;
        ctx.fillStyle = P.mark; ctx.fillRect(X(x - h * 0.06), Y(y + h), S(h * 0.12), S(h)); ctx.fillStyle = P.night ? '#ff5fa8' : '#ff7a3d'; ctx.fillRect(X(x - h * 0.09), Y(y + h), S(h * 0.18), S(h * 0.22));
      }
    });
    // ── 우리 차(뒷모습 · 스티커처럼 흰 테와 검은 외곽선)
    const ct = 0.3, cx = roadX(ct) + roadW(ct) * 0.42, cy = roadY(ct) + 0.002, cs = 0.2, cq = 0.5;   // 제목에 가리지 않게 길 위쪽에, 그만큼 작게
    card.car = addLayer(card, 0.78, [cx - 0.2, cx + 0.2, cy - 0.05, cy + 0.27], 1200, (ctx, X, Y, S) => {
      ctx.translate(X(cx), Y(cy)); ctx.scale(cq, cq); ctx.translate(-X(cx), -Y(cy));
      ctx.fillStyle = 'rgba(10,6,40,0.32)'; ctx.beginPath(); ctx.ellipse(X(cx), Y(cy + 0.006), S(cs * 0.6), S(0.016), 0, 0, TAU); ctx.fill();
      const body = new Path2D(); body.roundRect(X(cx - cs / 2), Y(cy + 0.115), S(cs), S(0.1), S(0.028));
      body.moveTo(X(cx - cs * 0.36), Y(cy + 0.11)); body.lineTo(X(cx - cs * 0.27), Y(cy + 0.185)); body.quadraticCurveTo(X(cx), Y(cy + 0.2), X(cx + cs * 0.27), Y(cy + 0.185)); body.lineTo(X(cx + cs * 0.36), Y(cy + 0.11)); body.closePath();
      ctx.lineJoin = 'round'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S(0.03); ctx.stroke(body);
      ctx.fillStyle = '#16122e'; for (const s of [-1, 1]) { rr(ctx, X(cx + s * cs * 0.36 - 0.02), Y(cy + 0.04), S(0.04), S(0.045), S(0.01)); ctx.fill(); }
      ctx.fillStyle = '#ff4a5e'; ctx.fill(body); ctx.strokeStyle = '#1d1650'; ctx.lineWidth = S(0.007); ctx.stroke(body);
      ctx.fillStyle = '#d92c50'; ctx.fillRect(X(cx - cs / 2 + 0.006), Y(cy + 0.05), S(cs - 0.012), S(0.022));
      const win = new Path2D(); win.moveTo(X(cx - cs * 0.29), Y(cy + 0.118)); win.lineTo(X(cx - cs * 0.22), Y(cy + 0.172)); win.quadraticCurveTo(X(cx), Y(cy + 0.184), X(cx + cs * 0.22), Y(cy + 0.172)); win.lineTo(X(cx + cs * 0.29), Y(cy + 0.118)); win.closePath();
      ctx.fillStyle = '#1d2a6a'; ctx.fill(win); ctx.stroke(win);
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; poly(ctx, X, Y, [[cx - cs * 0.2, cy + 0.126], [cx - cs * 0.15, cy + 0.165], [cx - cs * 0.07, cy + 0.168], [cx - cs * 0.12, cy + 0.126]]); ctx.fill();
      for (const s of [-1, 1]) { ctx.fillStyle = '#ffe26a'; ctx.shadowColor = '#ffe26a'; ctx.shadowBlur = S(P.night ? 0.03 : 0.008); rr(ctx, X(cx + s * cs * 0.4 - 0.016), Y(cy + 0.098), S(0.032), S(0.02), S(0.007)); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke(); }
      ctx.fillStyle = '#fffdf2'; rr(ctx, X(cx - 0.03), Y(cy + 0.072), S(0.06), S(0.022), S(0.004)); ctx.fill(); ctx.lineWidth = S(0.004); ctx.stroke();
    });
    // ── 길가의 큰 나무(양옆에서 화면을 감싼다)
    card.trees = addLayer(card, 0.5, [-1.0, 1.0, -0.8, 0.5], 620, (ctx, X, Y, S) => {
      for (const [x, y, r] of [[-0.56, -0.36, 0.2], [-0.74, -0.2, 0.15], [0.6, -0.4, 0.21], [0.78, -0.22, 0.14], [-0.42, -0.5, 0.1], [0.46, -0.54, 0.1]]) {
        ctx.fillStyle = '#2a1840'; ctx.fillRect(X(x - r * 0.07), Y(y + r * 0.2), S(r * 0.14), S(r * 0.9));
        for (const [dx, dy, k, c] of [[0, 0.75, 1, 1], [-0.55, 0.45, 0.72, 1], [0.55, 0.5, 0.7, 1], [-0.2, 1.05, 0.62, 0], [0.3, 1.0, 0.55, 0]]) {
          ctx.fillStyle = P.canopy[c]; disc(ctx, X, Y, S, x + dx * r, y + dy * r, r * k * 0.62); ctx.fill();
          ctx.globalAlpha = 0.5; ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.arc(X(x + dx * r), Y(y + dy * r), S(r * k * 0.62), Math.PI * 1.1, Math.PI * 1.75); ctx.stroke(); ctx.globalAlpha = 1;
        }
      }
    });
    // ── 비 온 날: 빗줄기(아래로 흐른다)
    if (rain) card.rain = addLayer(card, 0.3, [-0.8, 0.8, -0.9, 0.9], 420, (ctx, X, Y, S) => {
      ctx.strokeStyle = '#eaf6ff'; ctx.lineCap = 'round';
      for (let i = 0; i < 220; i++) { const x = -0.8 + rnd() * 1.6, y = -0.9 + rnd() * 1.8, l = 0.03 + rnd() * 0.05; ctx.globalAlpha = 0.25 + rnd() * 0.45; ctx.lineWidth = S(0.0024 + rnd() * 0.002); ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x - l * 0.28), Y(y - l)); ctx.stroke(); }
    });
    // ── 떠다니는 빛 알갱이
    const N = 150, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const d = 0.2 + rnd() * 2.4, k = (DCAM + d) / DCAM; pos[i * 3] = (rnd() - 0.5) * 3 * k; pos[i * 3 + 1] = (HOR - 0.3 + rnd() * 1.5) * k; pos[i * 3 + 2] = -d; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dot = tex(32, 32, ctx => { const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32); });
    const pm = inner(new THREE.PointsMaterial({ size: 0.022, map: dot, color: P.dust, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, sizeAttenuation: true }), card.ref);
    const dust = new THREE.Points(pg, pm); dust.renderOrder = 40; card.group.add(dust); card.inner.push(pm);

    // ── 유리 면의 인쇄: 틀 · 딱지 · 도착지 이름 · 아래 띠(바코드 · 등급 별 · 네모 코드)
    const GL = [-WIN_W / 2, WIN_W / 2, -WIN_H / 2, WIN_H / 2], C = P.title, D = P.sub, L = -0.415, R = 0.415;
    const km = Math.round(lg.totalKm), hh = Math.floor(lg.durationMin / 60), mm = Math.round(lg.durationMin % 60), code = `TRP-${String(trip.no).padStart(3, '0')}`;
    const glass = addLayer(card, 0.03, GL, 900, (ctx, X, Y, S) => {
      const g = ctx.createLinearGradient(0, Y(-0.38), 0, Y(-0.665)); g.addColorStop(0, 'rgba(8,6,40,0)'); g.addColorStop(0.4, 'rgba(8,6,40,0.5)'); g.addColorStop(1, 'rgba(8,6,40,0.72)');
      ctx.fillStyle = g; ctx.fillRect(0, Y(-0.38), X(0.465), S(0.29));
      ctx.shadowColor = 'rgba(0,0,20,0.45)'; ctx.shadowBlur = S(0.02); ctx.shadowOffsetY = S(0.004);
      ctx.strokeStyle = C; ctx.globalAlpha = 0.6; ctx.lineWidth = S(0.0022); rr(ctx, X(-0.443), Y(0.643), S(0.886), S(1.286), S(0.032)); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = S(0.005);
      for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x = sx * 0.425, y = sy * 0.625; ctx.beginPath(); ctx.moveTo(X(x), Y(y - sy * 0.05)); ctx.lineTo(X(x), Y(y)); ctx.lineTo(X(x - sx * 0.05), Y(y)); ctx.stroke(); }
      ctx.lineWidth = S(0.002); ctx.globalAlpha = 0.7; for (let i = -8; i <= 8; i++) { const y = i * 0.05 + 0.1; ctx.beginPath(); ctx.moveTo(X(-0.443), Y(y)); ctx.lineTo(X(-0.443 + (i % 4 ? 0.008 : 0.016)), Y(y)); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.lineWidth = S(0.003); rr(ctx, X(L + 0.03), Y(0.602), S(0.3), S(0.048), S(0.024)); ctx.stroke();
      T(ctx, `여행 ${String(trip.no).padStart(3, '0')}`, X(L + 0.18), Y(0.57), { family: KR, weight: 800, size: S(0.019), ls: S(0.004), fill: C });
      T(ctx, `${lg.date.replaceAll('-', '.')}   ${lg.start}`, X(L + 0.035), Y(0.525), { family: GEO, weight: 700, size: S(0.016), ls: S(0.004), align: 'left', fill: D });
      ctx.globalAlpha = 0.55; ctx.lineWidth = S(0.002); disc(ctx, X, Y, S, -0.3, 0.4, 0.077); ctx.stroke(); disc(ctx, X, Y, S, -0.3, 0.4, 0.04); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = D; spark4(ctx, X(-0.3), Y(0.4), S(0.027));
      // 도착지 이름은 끝까지 쓴다(넘치면 줄인다)
      ctx.save(); ctx.font = `900 200px ${KR}`; const m = ctx.measureText(lg.to), ratio = m.width / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent); ctx.restore();
      const th = Math.min(0.2, 0.76 / ratio), top = -0.43 + th;
      T(ctx, `${lg.from}  →  ${lg.to}`, X(L + 0.035), Y(top + 0.024), { family: KR, weight: 800, size: S(0.026), ls: S(0.006), align: 'left', fill: D });
      block(ctx, lg.to, { x: X(L + 0.03), top: Y(top), h: S(th), align: 'left', fill: C });
      T(ctx, `${km} KM  ·  ${hh ? hh + '시간 ' : ''}${mm}분  ·  ${lg.title}`, X(L + 0.035), Y(-0.462), { family: KR, weight: 700, size: S(0.021), ls: S(0.003), align: 'left', fill: D });
      ctx.strokeStyle = C; ctx.lineWidth = S(0.0025); ctx.globalAlpha = 0.75; ctx.setLineDash([S(0.012), S(0.01)]); ctx.beginPath(); ctx.moveTo(X(L + 0.03), Y(-0.49)); ctx.lineTo(X(R - 0.03), Y(-0.49)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.fillStyle = C; barcode(ctx, X(L + 0.035), Y(-0.515), S(0.25), S(0.062), 900 + trip.no * 31);
      T(ctx, `${code}  ·  ${lg.date.slice(0, 4)}`, X(L + 0.035), Y(-0.607), { family: GEO, weight: 700, size: S(0.014), ls: S(0.004), align: 'left', fill: D });
      ctx.lineWidth = S(0.003); ctx.strokeStyle = C;
      for (let i = 0; i < 3; i++) { sparkPath(ctx, X(-0.075 + i * 0.052), Y(-0.545), S(0.02)); ctx.fillStyle = C; ctx.fill(); }
      T(ctx, '여행 기록', X(0.185), Y(-0.56), { family: KR, weight: 800, size: S(0.019), ls: S(0.002), fill: D });
    });
    glass.renderOrder = 50;

    card.tick = t => {
      const c = card.car; c.position.y = c.userData.y + Math.abs(Math.sin(t * 5.2)) * 0.004 * c.userData.k; c.rotation.z = Math.sin(t * 1.3) * 0.012;
      card.clouds.position.x = card.clouds.userData.x + Math.sin(t * 0.12 + trip.no) * 0.12;
      card.trees.rotation.z = Math.sin(t * 0.6 + trip.no) * 0.006;
      if (card.rain) { const r = card.rain, k = r.userData.k; r.position.y = r.userData.y - ((t * 0.9) % 0.45) * k + 0.22 * k; r.position.x = r.userData.x + ((t * 0.25) % 0.126) * k; }
      dust.position.y = Math.sin(t * 0.25 + trip.no) * 0.03;
    };
  }

  // 뒷면: 그날의 기록(실제 기록의 길 모양 + 사실 몇 줄)
  function drawBack(trip) {
    const lg = trip.lg, W = 930, H = 1330, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'), ink = '#0d0e13', paper = '#f6f3ea';
    ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, 0); [[0, '#ff5fa2'], [0.36, '#ff8a5c'], [0.58, '#ffd166'], [1, '#35d6c8']].forEach(([s, c]) => g.addColorStop(s, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 26);
    ctx.strokeStyle = ink; ctx.lineWidth = 3; rr(ctx, 40, 56, W - 80, H - 96, 14); ctx.stroke();
    T(ctx, `여행 기록 · ${String(trip.no).padStart(3, '0')}`, W / 2, 112, { family: KR, weight: 800, size: 20, ls: 2, fill: ink });
    ctx.save(); ctx.font = `900 200px ${KR}`; const s = `${lg.from} → ${lg.to}`, m = ctx.measureText(s), ratio = m.width / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent); ctx.restore();
    block(ctx, s, { x: 90, top: 150, h: Math.min(96, 750 / ratio), align: 'left', fill: ink });
    T(ctx, `${lg.date.replaceAll('-', '.')}  ·  ${lg.start} 출발  ·  ${lg.title}`, 92, 300, { family: KR, weight: 700, size: 26, align: 'left', fill: ink });
    // 길 모양(기록의 좌표 그대로, 위가 북쪽)
    const rs = lg.records, lat = rs.map(r => r.lat), lon = rs.map(r => r.lon), a0 = Math.min(...lat), a1 = Math.max(...lat), o0 = Math.min(...lon), o1 = Math.max(...lon);
    const kx = Math.cos((a0 + a1) / 2 * Math.PI / 180), sc = Math.min(700 / ((o1 - o0) * kx || 1), 560 / (a1 - a0 || 1)), px = r => [W / 2 + ((r.lon - (o0 + o1) / 2) * kx) * sc, 650 - (r.lat - (a0 + a1) / 2) * sc];
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = ink; ctx.lineWidth = 9; ctx.beginPath(); rs.forEach(r => ctx.lineTo(...px(r))); ctx.stroke();
    ctx.strokeStyle = paper; ctx.lineWidth = 2; ctx.setLineDash([10, 12]); ctx.beginPath(); rs.forEach(r => ctx.lineTo(...px(r))); ctx.stroke(); ctx.setLineDash([]);
    for (const [r, name] of [[rs[0], lg.from], [rs.at(-1), lg.to]]) { const [x, y] = px(r); ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.fill(); ctx.fillStyle = paper; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); T(ctx, name, x + 30, y + 10, { family: KR, weight: 900, size: 30, align: 'left', fill: ink }); }
    ctx.setLineDash([8, 10]); ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.beginPath(); ctx.moveTo(90, 990); ctx.lineTo(W - 90, 990); ctx.stroke(); ctx.setLineDash([]);
    const facts = [['거리', `${Math.round(lg.totalKm)} km`], ['걸린 시간', `${Math.floor(lg.durationMin / 60) ? Math.floor(lg.durationMin / 60) + '시간 ' : ''}${Math.round(lg.durationMin % 60)}분`], ['터널 추정', `${lg.summary.tunnels}개`], ['휴게소', `${lg.summary.rests}곳`]];
    facts.forEach(([k, v], i) => { const x = 92 + i * 190; T(ctx, k, x, 1040, { family: KR, weight: 700, size: 20, align: 'left', fill: '#5a5c6a' }); T(ctx, v, x, 1086, { family: KR, weight: 900, size: 34, align: 'left', fill: ink }); });
    ctx.fillStyle = ink; barcode(ctx, 92, 1140, 300, 70, 77 + trip.no);
    T(ctx, '시연용 가상 기록', W - 92, 1196, { family: KR, weight: 600, size: 18, align: 'right', fill: '#5a5c6a' });
    return cv;
  }
  return { build, drawBack };
}
