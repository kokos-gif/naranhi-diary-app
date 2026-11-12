// 공룡 카드의 안쪽 풍경과 유리 면 인쇄. 지역 카드(lab/city-card-3d)와 같은 틀·같은 인쇄 배치·같은 색 계열을 쓴다.
// 풍경은 전부 Canvas 2D 로 그리고, 공룡만 GPT CLI 가 다시 그린 그림(art/*.webp)을 스티커처럼 한 겹으로 세운다.
import { block, T, KR, GEO, rngFrom, rr, ringText, sparkPath, spark4, barcode } from '../city-card/draw.js';

const TAU = Math.PI * 2;

export function makeWorld({ THREE, addLayer, tex, inner, DCAM, HOR, WIN_W, WIN_H, ART }) {
  const vg = (ctx, Y, yTop, yBot, c0, c1) => { const g = ctx.createLinearGradient(0, Y(yTop), 0, Y(yBot)); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };
  const trace = (ctx, X, Y, x0, x1, f) => { for (let x = x0; x <= x1 + 1e-6; x += 0.006) ctx.lineTo(X(x), Y(f(x))); };
  const fillBelow = (ctx, X, Y, ext, f, fill) => { ctx.beginPath(); ctx.moveTo(X(ext[0]), Y(ext[2])); trace(ctx, X, Y, ext[0], ext[1], f); ctx.lineTo(X(ext[1]), Y(ext[2])); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const poly = (ctx, X, Y, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath(); };
  const disc = (ctx, X, Y, S, x, y, r) => { ctx.beginPath(); ctx.arc(X(x), Y(y), S(r), 0, TAU); };
  // 야자나무: 휜 줄기 + 초승달 잎
  const palm = (ctx, X, Y, S, x, y, h, lean, fill) => {
    const tx = x + lean, ty = y + h;
    ctx.strokeStyle = fill; ctx.lineWidth = S(h * 0.075); ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.quadraticCurveTo(X(x + lean * 0.15), Y(y + h * 0.6), X(tx), Y(ty)); ctx.stroke();
    ctx.fillStyle = fill;
    for (const a of [-0.25, 0.35, 0.95, 1.6, 2.2, 2.8, 3.4]) {
      const L = h * (0.5 + 0.12 * Math.sin(a * 3)), ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.55 - L * 0.28;
      ctx.beginPath(); ctx.moveTo(X(tx), Y(ty)); ctx.quadraticCurveTo(X(tx + Math.cos(a) * L * 0.55), Y(ty + Math.sin(a) * L * 0.5 + L * 0.3), X(ex), Y(ey));
      ctx.quadraticCurveTo(X(tx + Math.cos(a) * L * 0.45), Y(ty + Math.sin(a) * L * 0.4 + L * 0.06), X(tx), Y(ty)); ctx.fill();
    }
  };
  // 고사리 잎 한 줄기: 휜 대에 작은 잎이 쌍으로
  const fern = (ctx, X, Y, S, x, y, len, ang, bend, fill, rim) => {
    for (let t = 0.06; t < 1; t += 0.062) {
      const a = ang + bend * t, px = x + Math.cos(ang + bend * t * 0.5) * len * t, py = y + Math.sin(ang + bend * t * 0.5) * len * t, l = len * 0.46 * (1 - t * 0.85) * (0.45 + Math.sin(Math.PI * Math.min(1, t * 1.6)) * 0.6);
      for (const s of [1, -1]) {
        ctx.save(); ctx.translate(X(px), Y(py)); ctx.rotate(-(a + s * 1.05));
        ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(S(l * 0.5), 0, S(l * 0.5), S(l * 0.2), 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = rim; ctx.globalAlpha = 0.55; ctx.lineWidth = S(0.002); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(S(l * 0.9), 0); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.restore();
      }
    }
    ctx.strokeStyle = fill; ctx.lineWidth = S(0.006); ctx.beginPath();
    for (let t = 0; t <= 1; t += 0.05) ctx.lineTo(X(x + Math.cos(ang + bend * t * 0.5) * len * t), Y(y + Math.sin(ang + bend * t * 0.5) * len * t));
    ctx.stroke();
  };

  const VC = -0.2, GT = HOR + 0.01;                                    // 화산 자리 · 땅의 윗선
  const vol = x => HOR + 0.02 + 0.03 * Math.sin(x * 3 + 1) + Math.min(0.33 + 0.008 * Math.sin(x * 60), Math.max(0, 0.42 * Math.pow(Math.max(0, 1 - Math.abs(x - VC) / 0.5), 1.25)));
  const hill = x => HOR + 0.04 + 0.07 * Math.sin(x * 2.9 + 0.6) + 0.04 * Math.sin(x * 6.1 + 2) + 0.016 * Math.sin(x * 13);
  const mid = x => HOR - 0.0 + 0.05 * Math.sin(x * 3.6 + 2.2) + 0.03 * Math.sin(x * 7.7) + 0.12 * Math.exp(-(((x + 0.8) / 0.3) ** 2)) + 0.1 * Math.exp(-(((x - 0.85) / 0.3) ** 2));
  const ground = x => GT + 0.012 * Math.sin(x * 4 + 1) + 0.006 * Math.sin(x * 11);

  function buildWorld(card, P) {
    const WIDE = [-1.9, 1.9, -1.15, 0.6], rnd = rngFrom(P.night ? 211 : 97), o = P.orb;

    // ── 하늘 · 해/달 · 구름 (지역 카드와 같은 문법)
    addLayer(card, 3.0, [-2.6, 2.6, -2.0, 2.4], 190, (ctx, X, Y, S) => {
      const g = ctx.createLinearGradient(0, Y(1.3), 0, Y(HOR)); P.sky.forEach(([s, col]) => g.addColorStop(s, col));
      ctx.fillStyle = g; ctx.fillRect(0, 0, X(2.6), Y(-2.0));
      ctx.fillStyle = P.band; for (let i = 0; i < 10; i++) { ctx.globalAlpha = 0.17 - i * 0.015; ctx.fillRect(0, Y(HOR + 0.03 + i * i * 0.011), X(2.6), S(0.005 + i * 0.0012)); }
      for (let i = 0; i < (P.night ? 460 : 70); i++) { ctx.globalAlpha = (P.night ? 0.35 : 0.2) + rnd() * 0.6; ctx.fillStyle = rnd() < 0.15 ? '#ffe9a8' : '#ffffff'; disc(ctx, X, Y, S, -2.6 + rnd() * 5.2, (P.night ? HOR + 0.05 : 0.45) + rnd() * 2.0, 0.003 + rnd() * rnd() * 0.009); ctx.fill(); }
      ctx.fillStyle = '#ffffff'; for (let i = 0; i < 26; i++) { ctx.globalAlpha = 0.5 + rnd() * 0.5; spark4(ctx, X(-2.4 + rnd() * 4.8), Y((P.night ? 0.15 : 0.6) + rnd() * 1.6), S(0.012 + rnd() * 0.022)); }
      ctx.globalAlpha = 1;
    });
    addLayer(card, 2.7, [o.x - 0.62, o.x + 0.62, o.y - 0.62, o.y + 0.62], 420, (ctx, X, Y, S) => {
      const g = ctx.createRadialGradient(X(o.x), Y(o.y), S(o.r * 0.8), X(o.x), Y(o.y), S(0.62)); g.addColorStop(0, o.g0); g.addColorStop(1, o.g1); ctx.fillStyle = g; ctx.fillRect(0, 0, S(1.24), S(1.24));
      ctx.fillStyle = '#ffffff';
      for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) { const x = (i + (j & 1) * 0.5) * 0.028, y = j * 0.0245, d = Math.hypot(x, y); if (d < o.r + 0.02 || d > 0.56) continue; ctx.globalAlpha = P.night ? 0.22 : 0.42; disc(ctx, X, Y, S, o.x + x, o.y + y, 0.0095 * (1 - (d - o.r) / (0.56 - o.r))); ctx.fill(); }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S(0.004); ctx.globalAlpha = 0.6; disc(ctx, X, Y, S, o.x, o.y, o.r + 0.03); ctx.stroke();
      ctx.globalAlpha = 0.4; ctx.setLineDash([S(0.012), S(0.014)]); disc(ctx, X, Y, S, o.x, o.y, o.r + 0.07); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1; ctx.fillStyle = o.color; disc(ctx, X, Y, S, o.x, o.y, o.r); ctx.fill();
      if (P.night) { ctx.fillStyle = 'rgba(170,175,160,0.45)'; for (const [dx, dy, r] of [[-0.04, 0.03, 0.028], [0.04, -0.02, 0.02], [0.01, 0.055, 0.013], [-0.045, -0.045, 0.016]]) { disc(ctx, X, Y, S, o.x + dx, o.y + dy, r); ctx.fill(); } }
    });
    addLayer(card, 2.4, [-1.9, 1.9, -0.1, 1.1], 280, (ctx, X, Y, S) => {
      ctx.fillStyle = P.cloud;
      for (let i = 0; i < 12; i++) { const x = -1.85 + rnd() * 3.4, y = HOR + 0.5 + rnd() * 0.5, w = 0.22 + rnd() * 0.4, h = 0.026 + rnd() * 0.02; ctx.globalAlpha = 0.45 + rnd() * 0.4; rr(ctx, X(x), Y(y), S(w), S(h), S(h / 2)); ctx.fill(); rr(ctx, X(x + w * 0.18), Y(y + h * 0.8), S(w * 0.55), S(h), S(h / 2)); ctx.fill(); }
      ctx.globalAlpha = 1;
    });

    // ── 화산: 그늘진 면 · 흘러내리는 용암 줄 · 분화구 불빛
    addLayer(card, 2.2, WIDE, 460, (ctx, X, Y, S) => {
      fillBelow(ctx, X, Y, WIDE, vol, vg(ctx, Y, HOR + 0.4, HOR - 0.1, P.far[0], P.far[1]));
      ctx.fillStyle = P.far[1]; ctx.globalAlpha = 0.5; poly(ctx, X, Y, [[VC + 0.02, HOR + 0.36], [VC + 0.5, HOR + 0.02], [VC + 0.1, HOR + 0.02]]); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = P.far[1]; ctx.lineWidth = S(0.0035); ctx.globalAlpha = 0.5;
      for (const s of [-0.8, -0.55, -0.3, 0.3, 0.6, 0.85]) { ctx.beginPath(); ctx.moveTo(X(VC + s * 0.1), Y(HOR + 0.33)); ctx.lineTo(X(VC + s * 0.44), Y(HOR + 0.05)); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.lineCap = 'round';
      for (const [dx, len, lw] of [[-0.035, 0.2, 0.012], [0.01, 0.27, 0.016], [0.05, 0.15, 0.01]]) {     // 용암
        ctx.strokeStyle = P.lava2; ctx.shadowColor = P.lava2; ctx.shadowBlur = S(P.night ? 0.03 : 0.012); ctx.lineWidth = S(lw);
        ctx.beginPath(); for (let t = 0; t <= 1; t += 0.05) ctx.lineTo(X(VC + dx + dx * t * 2.2 + 0.012 * Math.sin(t * 9 + dx * 40)), Y(HOR + 0.345 - len * t)); ctx.stroke();
        ctx.strokeStyle = P.lava; ctx.lineWidth = S(lw * 0.4); ctx.stroke();
      }
      ctx.fillStyle = P.lava; ctx.beginPath(); ctx.ellipse(X(VC), Y(HOR + 0.35), S(0.085), S(0.014), 0, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.85; ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.004); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], vol); ctx.stroke(); ctx.globalAlpha = 1;
    });
    // 연기(천천히 흔들린다)
    card.smoke = addLayer(card, 2.15, [VC - 0.3, VC + 0.5, HOR + 0.3, HOR + 0.95], 420, (ctx, X, Y, S) => {
      ctx.fillStyle = P.smoke;
      for (let i = 0; i < 7; i++) { const x = VC + 0.01 + i * 0.035 + Math.sin(i * 1.7) * 0.02, y = HOR + 0.39 + i * 0.062, r = 0.032 + i * 0.011; ctx.globalAlpha = 0.9 - i * 0.09; for (const [dx, dy, k] of [[0, 0, 1], [-0.6, -0.3, 0.7], [0.7, -0.2, 0.75], [0.2, 0.5, 0.6]]) { disc(ctx, X, Y, S, x + dx * r, y + dy * r, r * k); ctx.fill(); } }
      ctx.globalAlpha = 1;
    });

    // ── 숲 언덕 두 겹 + 야자나무
    addLayer(card, 1.8, WIDE, 460, (ctx, X, Y, S) => {
      for (let x = WIDE[0]; x < WIDE[1]; x += 0.03 + rnd() * 0.03) { ctx.fillStyle = P.hill[1]; disc(ctx, X, Y, S, x, hill(x) + 0.004, 0.014 + rnd() * 0.016); ctx.fill(); }
      fillBelow(ctx, X, Y, WIDE, hill, vg(ctx, Y, HOR + 0.16, HOR - 0.15, P.hill[0], P.hill[1]));
      ctx.strokeStyle = P.hill[0]; ctx.lineWidth = S(0.003); for (let j = 1; j <= 4; j++) { ctx.globalAlpha = 0.45 - j * 0.08; ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], x => hill(x + j * 0.02) - j * 0.026); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
    addLayer(card, 1.35, WIDE, 500, (ctx, X, Y, S) => {
      for (let i = 0; i < 16; i++) { const x = -1.8 + i * 0.24 + rnd() * 0.12; if (Math.abs(x) < 0.16) continue; palm(ctx, X, Y, S, x, mid(x) - 0.01, 0.13 + rnd() * 0.12, (rnd() - 0.5) * 0.08, P.palm); }
      fillBelow(ctx, X, Y, WIDE, mid, vg(ctx, Y, HOR + 0.1, HOR - 0.2, P.mid[0], P.mid[1]));
    });

    // ── 땅: 길 · 돌 · 풀 · 세 발가락 발자국 · 공룡 그림자
    addLayer(card, 0.95, WIDE, 520, (ctx, X, Y, S) => {
      fillBelow(ctx, X, Y, WIDE, ground, vg(ctx, Y, GT + 0.02, GT - 0.5, P.ground[0], P.ground[1]));
      ctx.strokeStyle = P.path; ctx.lineCap = 'round';
      for (let j = 0; j < 6; j++) { ctx.globalAlpha = 0.5 - j * 0.06; ctx.lineWidth = S(0.004 + j * 0.0015); ctx.setLineDash([S(0.06 + j * 0.02), S(0.04)]); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], x => ground(x + j * 0.07) - 0.035 - j * j * 0.012); ctx.stroke(); }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.strokeStyle = P.fern[0]; ctx.lineWidth = S(0.004);
      for (let x = WIDE[0]; x < WIDE[1]; x += 0.025 + rnd() * 0.05) { const y = ground(x); for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(X(x), Y(y - 0.004)); ctx.lineTo(X(x + a * 0.012), Y(y + 0.014 + rnd() * 0.01)); ctx.stroke(); } }
      for (let i = 0; i < 26; i++) { const x = -1.7 + rnd() * 3.4, y = GT - 0.03 - rnd() * 0.3; ctx.fillStyle = P.ground[1]; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(0.012 + rnd() * 0.02), S(0.006 + rnd() * 0.006), 0, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 0.45; ctx.fillStyle = P.ground[1];
      for (let i = 0; i < 7; i++) { const x = 0.34 + i * 0.085, y = GT - 0.075 - (i % 2) * 0.03 - i * 0.004, s = 0.011; ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(s), S(s * 0.7), 0, 0, TAU); ctx.fill(); for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.ellipse(X(x - s * 1.3), Y(y + a * s * 1.6), S(s * 0.6), S(s * 0.32), -a * 0.6, 0, TAU); ctx.fill(); } }
      ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(10,6,50,0.3)'; ctx.beginPath(); ctx.ellipse(X(0), Y(GT - 0.075), S(0.2), S(0.022), 0, 0, TAU); ctx.fill();
      if (P.night) for (let i = 0; i < 14; i++) {                        // 빛나는 버섯
        const x = -1.2 + rnd() * 2.4, y = GT - 0.02 - rnd() * 0.12, s = 0.008 + rnd() * 0.008; if (Math.abs(x) < 0.22 && y > GT - 0.1) continue;
        ctx.fillStyle = '#e9f6ff'; ctx.fillRect(X(x - s * 0.2), Y(y + s), S(s * 0.4), S(s));
        ctx.fillStyle = P.lava; ctx.shadowColor = P.lava; ctx.shadowBlur = S(0.02); ctx.beginPath(); ctx.ellipse(X(x), Y(y + s), S(s), S(s * 0.6), 0, Math.PI, TAU); ctx.fill(); ctx.shadowBlur = 0;
      }
    });

    // ── 공룡: GPT CLI 가 다시 그린 그림을 스티커처럼 한 겹으로 세운다(살짝 들썩인다)
    const art = ART[P.art], DS = 0.66 * (P.spr?.s ?? 1), dx0 = P.spr?.x ?? 0, dy0 = GT - 0.12;   // 공룡마다 크기와 자리를 따로 줄 수 있다
    card.dino = addLayer(card, 0.8, [dx0 - DS / 2, dx0 + DS / 2, dy0, dy0 + DS], 1250, (ctx, X, Y, S) => ctx.drawImage(art, 0, 0, S(DS), S(DS)));

    // ── 앞쪽 고사리(양옆과 위에서 화면을 감싼다)
    card.ferns = addLayer(card, 0.42, [-1.0, 1.0, -0.75, 0.75], 620, (ctx, X, Y, S) => {
      for (const [x, y, len, ang, bend] of [[-0.52, -0.24, 0.44, 1.35, -0.7], [-0.56, -0.26, 0.36, 1.0, -0.6], [-0.48, -0.26, 0.3, 1.7, -0.4], [0.52, -0.24, 0.44, 1.79, 0.7], [0.56, -0.26, 0.36, 2.14, 0.6], [0.48, -0.26, 0.3, 1.44, 0.4],
        [-0.66, 0.72, 0.36, -1.0, 0.8], [-0.5, 0.74, 0.26, -1.35, 0.5], [0.66, 0.72, 0.36, -2.14, -0.8], [0.5, 0.74, 0.26, -1.79, -0.5]]) fern(ctx, X, Y, S, x, y, len, ang, bend, P.fern[y > 0 ? 1 : 0], P.rim);
    });
    // ── 가장 앞: 하늘을 나는 익룡(낮) · 큰 별빛(밤)
    card.near = addLayer(card, 0.22, [-0.7, 0.7, 0.0, 0.62], 700, (ctx, X, Y, S) => {
      if (P.night) { ctx.fillStyle = P.title; for (const [x, y, s] of [[-0.3, 0.5, 0.028], [0.36, 0.3, 0.018], [-0.08, 0.56, 0.014], [-0.5, 0.25, 0.018], [0.56, 0.2, 0.016]]) spark4(ctx, X(x), Y(y), S(s)); return; }
      ctx.fillStyle = P.palm;
      for (const [x, y, s] of [[-0.3, 0.44, 0.05], [-0.16, 0.52, 0.03], [0.44, 0.32, 0.034]]) { poly(ctx, X, Y, [[x - s, y + s * 0.25], [x - s * 0.3, y + s * 0.1], [x, y + s * 0.34], [x + s * 0.3, y + s * 0.1], [x + s, y + s * 0.25], [x + s * 0.35, y - s * 0.08], [x + s * 0.12, y - s * 0.3], [x - s * 0.1, y - s * 0.06], [x - s * 0.35, y - s * 0.08]]); ctx.fill(); }
    });

    // ── 떠다니는 빛 알갱이
    const N = 160, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const d = 0.2 + rnd() * 2.4, k = (DCAM + d) / DCAM; pos[i * 3] = (rnd() - 0.5) * 3 * k; pos[i * 3 + 1] = (HOR - 0.3 + rnd() * 1.5) * k; pos[i * 3 + 2] = -d; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dot = tex(32, 32, ctx => { const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32); });
    const pm = inner(new THREE.PointsMaterial({ size: 0.024, map: dot, color: P.dust, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, sizeAttenuation: true }), card.ref);
    const dust = new THREE.Points(pg, pm); dust.renderOrder = 40; card.group.add(dust); card.inner.push(pm);

    // ── 유리 면의 인쇄: 지역 카드와 같은 배치(틀 · 딱지 · 제목 · 아래 띠)
    const GL = [-WIN_W / 2, WIN_W / 2, -WIN_H / 2, WIN_H / 2], C = P.title, D = P.sub, L = -0.415, R = 0.415;
    const glass = addLayer(card, 0.03, GL, 900, (ctx, X, Y, S) => {
      const g = ctx.createLinearGradient(0, Y(-0.4), 0, Y(-0.665)); g.addColorStop(0, 'rgba(8,6,40,0)'); g.addColorStop(0.4, 'rgba(8,6,40,0.5)'); g.addColorStop(1, 'rgba(8,6,40,0.7)');
      ctx.fillStyle = g; ctx.fillRect(0, Y(-0.4), X(0.465), S(0.27));
      ctx.shadowColor = 'rgba(0,0,20,0.45)'; ctx.shadowBlur = S(0.02); ctx.shadowOffsetY = S(0.004);
      ctx.strokeStyle = C; ctx.globalAlpha = 0.6; ctx.lineWidth = S(0.0022); rr(ctx, X(-0.443), Y(0.643), S(0.886), S(1.286), S(0.032)); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = S(0.005);
      for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x = sx * 0.425, y = sy * 0.625; ctx.beginPath(); ctx.moveTo(X(x), Y(y - sy * 0.05)); ctx.lineTo(X(x), Y(y)); ctx.lineTo(X(x - sx * 0.05), Y(y)); ctx.stroke(); }
      ctx.lineWidth = S(0.002); ctx.globalAlpha = 0.7; for (let i = -8; i <= 8; i++) { const y = i * 0.05 + 0.1; ctx.beginPath(); ctx.moveTo(X(-0.443), Y(y)); ctx.lineTo(X(-0.443 + (i % 4 ? 0.008 : 0.016)), Y(y)); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.lineWidth = S(0.003); rr(ctx, X(L + 0.03), Y(0.602), S(0.3), S(0.048), S(0.024)); ctx.stroke();
      T(ctx, `NO.${P.no} · DINO CARD`, X(L + 0.18), Y(0.57), { family: GEO, weight: 800, size: S(0.019), ls: S(0.004), fill: C });
      T(ctx, P.period || 'LATE CRETACEOUS', X(L + 0.035), Y(0.525), { family: GEO, weight: 700, size: S(0.016), ls: S(0.005), align: 'left', fill: D });
      T(ctx, '3D CARD', X(R - 0.03), Y(0.572), { family: GEO, weight: 800, size: S(0.024), ls: S(0.006), align: 'right', fill: C });
      ctx.globalAlpha = 0.9; ringText(ctx, P.ring, X(0.33), Y(0.455), S(0.052), S(0.015), C);
      ctx.globalAlpha = 0.55; ctx.lineWidth = S(0.002); disc(ctx, X, Y, S, 0.33, 0.455, 0.07); ctx.stroke(); disc(ctx, X, Y, S, 0.33, 0.455, 0.036); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = D; spark4(ctx, X(0.33), Y(0.455), S(0.025));
      T(ctx, 'DINO COLLECTION  ·  CARD SERIES  ·  ' + P.code, X(0.432), Y(-0.02), { family: GEO, weight: 700, size: S(0.013), ls: S(0.006), rot: Math.PI / 2, fill: D });
      // 이름은 끝까지 쓴다: 창에 넘치면 글자를 줄이고, 그래도 작아지면 두 줄로 나눈다
      const MAXW = 0.76, fitH = (s, h) => { ctx.save(); ctx.font = `900 200px ${KR}`; const m = ctx.measureText(s), r = m.width / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent); ctx.restore(); return Math.min(h, MAXW / r); };
      const one = fitH(P.ko, 0.19), two = one < 0.115 && P.ko2.length > 1, h2 = two ? Math.min(...P.ko2.map(s => fitH(s, 0.112))) : one;
      const lines = two ? P.ko2 : [P.ko], top = two ? -0.165 : -0.425 + one;
      T(ctx, P.en, X(L + 0.035), Y(top + 0.022), { family: GEO, weight: 800, size: S(0.032), ls: S(0.012), align: 'left', fill: D });
      lines.forEach((s, i) => block(ctx, s, { x: X(L + 0.03), top: Y(top - i * (h2 + 0.028)), h: S(h2), align: 'left', fill: C }));
      T(ctx, P.tag, X(L + 0.035), Y(-0.455), { family: KR, weight: 700, size: S(0.022), ls: S(0.003), align: 'left', fill: D });
      ctx.strokeStyle = C; ctx.lineWidth = S(0.0025); ctx.globalAlpha = 0.75; ctx.setLineDash([S(0.012), S(0.01)]); ctx.beginPath(); ctx.moveTo(X(L + 0.03), Y(-0.49)); ctx.lineTo(X(R - 0.03), Y(-0.49)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.fillStyle = C; barcode(ctx, X(L + 0.035), Y(-0.515), S(0.25), S(0.062), 700 + P.no * 13);
      T(ctx, `${P.code}-${P.no}-A  ·  2026`, X(L + 0.035), Y(-0.607), { family: GEO, weight: 700, size: S(0.014), ls: S(0.004), align: 'left', fill: D });
      ctx.lineWidth = S(0.003); ctx.strokeStyle = C;
      for (let i = 0; i < 3; i++) { sparkPath(ctx, X(-0.075 + i * 0.052), Y(-0.545), S(0.02)); ctx.fillStyle = C; ctx.fill(); }      // 안쪽 깊이 카드는 최상위 등급이다
      T(ctx, 'GRADE A', X(-0.023), Y(-0.6), { family: GEO, weight: 800, size: S(0.016), ls: S(0.005), fill: C });
      T(ctx, 'DINO BOOK', X(0.185), Y(-0.545), { family: GEO, weight: 800, size: S(0.016), ls: S(0.004), fill: D });
      T(ctx, 'COLLECTION', X(0.185), Y(-0.575), { family: GEO, weight: 700, size: S(0.013), ls: S(0.004), fill: D });
      const n = 17, sz = 0.092, qx = R - 0.03 - sz, qy = -0.515, u = sz / n, qr = rngFrom(300 + P.no * 7);
      const corner = (cx, cy) => (cx < 5 && cy < 5) || (cx >= n - 5 && cy < 5) || (cx < 5 && cy >= n - 5);
      ctx.fillStyle = C; for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) if (!corner(cx, cy) && qr() < 0.48) ctx.fillRect(X(qx + cx * u), Y(qy - cy * u), S(u) + 0.5, S(u) + 0.5);
      ctx.lineWidth = S(u); for (const [fx, fy] of [[0, 0], [n - 5, 0], [0, n - 5]]) { ctx.strokeRect(X(qx + (fx + 0.5) * u), Y(qy - (fy + 0.5) * u), S(u * 4), S(u * 4)); ctx.fillRect(X(qx + (fx + 1.75) * u), Y(qy - (fy + 1.75) * u), S(u * 1.5), S(u * 1.5)); }
    });
    glass.renderOrder = 50;
    card.sheen = addLayer(card, 0.004, [-1.5, 1.5, -0.7, 0.7], 160, (ctx, X, Y, S) => {
      ctx.translate(X(0), Y(0)); ctx.rotate(-0.42);
      const g = ctx.createLinearGradient(-S(0.34), 0, S(0.34), 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(255,120,200,0.10)'); g.addColorStop(0.5, 'rgba(255,255,255,0.17)'); g.addColorStop(0.7, 'rgba(120,220,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(-S(0.34), -S(2), S(0.68), S(4));
    }, { add: true });
    card.sheen.renderOrder = 51;

    // 움직임: 공룡 들썩 · 연기 · 고사리 · 익룡
    card.tick = (t, i) => {
      const d = card.dino, hop = Math.abs(Math.sin(t * 2.2 + i));
      d.position.y = d.userData.y + hop * 0.014 * d.userData.k; d.rotation.z = Math.sin(t * 2.2 + i) * 0.025;
      card.smoke.position.x = card.smoke.userData.x + Math.sin(t * 0.4 + i) * 0.03;
      card.ferns.rotation.z = Math.sin(t * 0.7 + i) * 0.008;
      card.near.position.x = card.near.userData.x + Math.sin(t * 0.3 + i) * 0.06;
      dust.position.y = Math.sin(t * 0.25 + i) * 0.03;
    };
  }

  // 뒷면: 도감 기록 칸(놀이에서 만난 기록이 적히는 자리)
  function drawBack(P) {
    const W = 930, H = 1330, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'), ink = P.back.ink;
    ctx.fillStyle = P.back.paper; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = ink; ctx.lineWidth = 3; rr(ctx, 36, 36, W - 72, H - 72, 14); ctx.stroke(); ctx.lineWidth = 1.2; rr(ctx, 52, 52, W - 104, H - 104, 8); ctx.stroke();
    T(ctx, `DINO BOOK · NO.${P.no}`, W / 2, 118, { family: GEO, weight: 800, size: 20, ls: 6, fill: ink });
    block(ctx, P.ko, { x: 96, top: 170, h: Math.min(110, 700 / P.ko.length), align: 'left', fill: ink });
    T(ctx, P.en, 98, 330, { family: GEO, weight: 800, size: 26, ls: 8, align: 'left', fill: ink });
    T(ctx, P.tag, 98, 376, { family: KR, weight: 600, size: 24, align: 'left', fill: ink });
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(96, 420); ctx.lineTo(W - 96, 420); ctx.stroke();
    ['처음 만난 날', '만난 여행', '함께 논 횟수', '가장 높은 등급'].forEach((s, i) => {
      const y = 500 + i * 120; T(ctx, s, 98, y, { family: KR, weight: 700, size: 26, align: 'left', fill: ink });
      ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(330, y + 4); ctx.lineTo(W - 96, y + 4); ctx.stroke(); ctx.setLineDash([]);
    });
    for (let i = 0; i < 3; i++) { ctx.lineWidth = 3; rr(ctx, 96 + i * 150, 980, 120, 150, 14); ctx.stroke(); T(ctx, 'CBA'[i], 156 + i * 150, 1080, { family: GEO, weight: 800, size: 64, fill: ink }); }
    T(ctx, '시안 · 기록 칸은 예시입니다', W / 2, 1240, { family: KR, weight: 500, size: 20, fill: ink });
    return cv;
  }

  return { buildWorld, drawBack };
}
