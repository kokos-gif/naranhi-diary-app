// 3D 카드(최상위 등급 S) — 도시 4곳 추가(11/12 대표 선택: 서울 · 제주 · 춘천 · 안동).
// deep-cities.js · deep-spots.js 와 같은 틀: 곳마다 색 두 벌(낮 · 밤) · 깊이별 판 목록 · 유리 인쇄 글자.
// 그림은 확실히 아는 큰 모양만(바위산 능선 · 산 위 탑 · 아치 다리 · 궁궐 지붕 / 넓은 화산 · 분화구 봉우리 · 돌담 · 유채꽃 /
// 겹친 산 · 물안개 · 호수 다리 · 나룻배 / 강가 절벽 · 초가 · 기와집 · 소나무). 상호 · 브랜드 없음. 해 둘레에 빛살 없음.
import { TAU, HOR, WIDE, G, smooth, vg, trace, fillBelow, poly, disc, hanokRoof, pineTree,
  hazeLayer, ridgeLayer, hillsLayer, seaBand, seaLayers } from './deep-world.js';

const NIGHT_BACK = { paper: '#0d0e13', ink: '#c9cddd', dark: true };
const between = (ctx, X, Y, x0, x1, f, g) => { ctx.beginPath(); trace(ctx, X, Y, x0, x1, f); for (let x = x1; x >= x0 - 1e-6; x -= 0.006) ctx.lineTo(X(x), Y(g(x))); ctx.closePath(); };
const glowLayer = (d, cx, cy, r, col) => ({ d, ext: [cx - r, cx + r, cy - r, cy + r], ppu: 300, add: true,   // 밤 불빛 번짐(숨 쉬듯)
  tick: (m, t, i) => { m.material.opacity = 0.6 + 0.4 * Math.sin(t * 1.2 + i); },
  draw: (ctx, X, Y, S) => {
    const g = ctx.createRadialGradient(X(cx), Y(cy), 0, X(cx), Y(cy), S(r));
    g.addColorStop(0, col); g.addColorStop(0.35, col.replace(/[\d.]+\)$/, '0.22)')); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S(2 * r), S(2 * r));
  } });
const lampGlow = (d, pts, col) => ({ d, ext: [-1.0, 1.0, HOR - 0.1, HOR + 0.3], ppu: 300, add: true,   // 줄지은 등의 번짐
  tick: (m, t, i) => { m.material.opacity = 0.65 + 0.35 * Math.sin(t * 1.3 + i); },
  draw: (ctx, X, Y, S) => {
    for (const [x, y] of pts) {
      if (x < -1.0 || x > 1.0) continue;
      const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), S(0.03)); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(X(x - 0.03), Y(y + 0.03), S(0.06), S(0.06));
    }
  } });

// ───────────────────────── 서울: 바위산 능선 · 산 위 탑 · 강 건너 건물 줄 · 한강 아치 다리 · 앞 궁궐 지붕 ─────────────────────────
const SE = {
  haze: x => HOR + 0.06 + 0.1 * G(x, -0.9, 0.5) + 0.06 * G(x, 1.1, 0.4) + 0.01 * Math.sin(x * 9),
  far: x => HOR + 0.02 + 0.17 * G(x, -0.6, 0.18) + 0.12 * G(x, -0.36, 0.13) + 0.07 * G(x, -0.95, 0.25) + 0.05 * G(x, 1.0, 0.35) + 0.008 * Math.sin(x * 23),
  nam: x => HOR + 0.004 + 0.1 * G(x, 0.28, 0.17),
};
const ST = { x: 0.28 }; ST.base = SE.nam(ST.x) - 0.005;
const SB = { DK: HOR + 0.03 };
SB.lamps = () => Array.from({ length: 54 }, (_, i) => [-1.85 + i * 0.07, SB.DK + 0.024]);
const seoul = {
  glass: { sub: '한강 · 아치 다리 · 궁궐 지붕', ring: 'SEOUL·HAN RIVER·CAPITAL·', coll: ['HAN RIVER', 'COLLECTION'], seed: 5006 },
  pals: [
    { name: '노을 한강', seed: 70, frame: 0xf0e4ee, title: '#ffffff', sub: '#ffe9cf', reflect: true, glint: '#fff0c0',
      sky: [[0, '#2a2a8a'], [0.4, '#7a4ac0'], [0.65, '#ff7aa0'], [0.86, '#ffb070'], [1, '#ffe6a8']],
      orb: { x: -0.3, y: HOR + 0.2, r: 0.08, color: '#fff2d0', g0: 'rgba(255,230,170,0.9)', g1: 'rgba(255,130,100,0)' },
      band: '#ffe6b0', cloud: '#ffc0c8', haze: ['#e0a8c8', '#b880b0'], far: ['#8a6aa8', '#5a4280'], rim: '#ffd8e8',
      hill: ['#5a4a88', '#2e2458'], tree: '#2a1e48', bld: ['#5a4688', '#2e2256'], bank: '#2a1e48', win: '#ffd98a',
      tower: '#f2e8ff', towerD: '#9888c8', podWin: '#ffd98a', tip: '#ff8a8a', bridge: '#3a2c68', arch: '#f0e4ff', lamp: '#ffe6a8',
      roof: '#2a2238', tile: '#5a5070', beam: '#7a3a3a', dan: ['#3aa88a', '#e85a5a', '#f0c040'],
      seaFar: ['#ffb8a0', '#a070b0'], wave: [['#ff9ab0', '#c86aa8'], ['#b868a8', '#8a50a8'], ['#7050a8', '#4a3a90'], ['#40308a', '#241a60']], crest: '#ffe2ee',
      dust: 0xffe0c0, back: { paper: '#f4e8dc', ink: '#3a2440' } },
    { name: '다리 야경', night: true, seed: 103, frame: 0x262c46, title: '#ffe9a8', sub: '#c0e6ff', reflect: true, glint: '#fdf6c8',
      sky: [[0, '#02031a'], [0.5, '#0c1450'], [0.85, '#22307e'], [1, '#44489c']],
      orb: { x: -0.36, y: 0.33, r: 0.07, color: '#f6f2d6', g0: 'rgba(210,200,255,0.5)', g1: 'rgba(140,120,255,0)' },
      band: '#b8a8ff', cloud: '#24286e', haze: ['#2e3388', '#1a1d5e'], far: ['#1c205e', '#0e103a'], rim: '#9f9cff',
      hill: ['#141850', '#080a28'], tree: '#04061a', bld: ['#161c50', '#0a0c2a'], bank: '#05061a', win: '#ffe66b', lights: ['#ff5fa8', '#5fe6ff', '#ffe66b', '#9b7bff'],
      tower: '#d8e4ff', towerD: '#4a5aa0', podWin: '#ffe9a8', tip: '#ff5f7a', bridge: '#121850', arch: '#8fd8ff', lamp: '#ffe08a',
      roof: '#0a0a1e', tile: '#2a2a50', beam: '#3a1a2a', dan: ['#1f5a50', '#6a2a3a', '#7a6a2a'],
      seaFar: ['#3a5a9a', '#122a60'], wave: [['#15407e', '#0f2c60'], ['#103068', '#0b214f'], ['#0c2456', '#08183e'], ['#0a1b48', '#050d2a']], crest: '#7fe9ff',
      dust: 0xd0c8ff, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const out = [
      hazeLayer(P, SE.haze),
      ridgeLayer(P, SE.far),
      seaBand(P, rnd),
      { d: 1.72, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {               // 산 위 탑
        between(ctx, X, Y, -0.3, 0.9, SE.nam, () => HOR - 0.003); ctx.fillStyle = vg(ctx, Y, HOR + 0.1, HOR, P.hill[0], P.hill[1]); ctx.fill();
        ctx.fillStyle = P.tree;
        for (let n = 0; n < 90; n++) { const x = -0.1 + rnd() * 0.76, y = HOR + rnd() * (SE.nam(x) - HOR); if (y < SE.nam(x) - 0.004) { disc(ctx, X, Y, S, x, y, 0.004 + rnd() * 0.004); ctx.fill(); } }
        const bx = ST.x, b = ST.base;
        ctx.fillStyle = P.tower; poly(ctx, X, Y, [[bx - 0.008, b], [bx - 0.005, b + 0.15], [bx + 0.005, b + 0.15], [bx + 0.008, b]]); ctx.fill();
        ctx.fillStyle = P.towerD; poly(ctx, X, Y, [[bx + 0.001, b], [bx + 0.001, b + 0.15], [bx + 0.005, b + 0.15], [bx + 0.008, b]]); ctx.fill();
        ctx.fillStyle = P.tower; ctx.fillRect(X(bx - 0.024), Y(b + 0.178), S(0.048), S(0.03)); ctx.fillRect(X(bx - 0.016), Y(b + 0.196), S(0.032), S(0.018));
        ctx.fillStyle = P.podWin; ctx.fillRect(X(bx - 0.022), Y(b + 0.166), S(0.044), S(0.007));
        ctx.fillStyle = P.towerD; ctx.fillRect(X(bx - 0.0016), Y(b + 0.26), S(0.0032), S(0.064));
        ctx.fillStyle = P.tip; disc(ctx, X, Y, S, bx, b + 0.262, 0.0035); ctx.fill();
      } },
      { d: 1.65, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => {               // 강 건너 건물 줄 · 강둑(탑 앞은 낮게)
        ctx.fillStyle = P.bank; ctx.fillRect(X(WIDE[0]), Y(HOR + 0.008), S(3.8), S(0.012));
        for (let x = -1.85; x < 1.85;) {
          const w = 0.018 + rnd() * 0.03, low = Math.abs(x - ST.x) < 0.16, h = low ? 0.006 + rnd() * 0.012 : 0.012 + rnd() * 0.05 + (rnd() < 0.12 ? 0.04 : 0);
          ctx.fillStyle = vg(ctx, Y, HOR + 0.008 + h, HOR, P.bld[0], P.bld[1]); ctx.fillRect(X(x), Y(HOR + 0.008 + h), S(w), S(h + 0.002));
          for (let yy = h - 0.006; yy > 0.003; yy -= 0.007) for (let xx = 0.003; xx < w - 0.003; xx += 0.006) {
            if (rnd() > (P.night ? 0.45 : 0.22)) continue;
            ctx.fillStyle = P.night && rnd() < 0.2 ? P.lights[(rnd() * P.lights.length) | 0] : P.win; ctx.globalAlpha = P.night ? 0.6 + rnd() * 0.4 : 0.4;
            ctx.fillRect(X(x + xx), Y(HOR + 0.008 + yy), S(0.0025), S(0.003));
          }
          ctx.globalAlpha = 1; x += w + 0.003 + rnd() * 0.01;
        }
      } },
      { d: 1.2, ext: WIDE, ppu: 560, draw: (ctx, X, Y, S) => {                // 한강 아치 다리: 상판 · 교각 · 아치 · 걸이줄 · 가로등
        const DK = SB.DK, foot = HOR - 0.07, span = 0.36;
        ctx.fillStyle = P.bridge; ctx.fillRect(X(WIDE[0]), Y(DK + 0.012), S(3.8), S(0.016));
        for (let x0 = -1.8; x0 < 1.85; x0 += span) {
          ctx.fillStyle = P.bridge; ctx.fillRect(X(x0 - 0.01), Y(DK), S(0.02), S(DK - foot));
          const cx = x0 + span / 2, hw = span / 2, arc = x => DK + 0.012 + 0.055 * (1 - ((x - cx) / hw) ** 2);
          ctx.strokeStyle = P.arch; ctx.lineWidth = S(0.004); ctx.beginPath(); trace(ctx, X, Y, x0, x0 + span, arc); ctx.stroke();
          ctx.lineWidth = S(0.0012); ctx.globalAlpha = 0.7;
          for (let x = x0 + 0.03; x < x0 + span - 0.02; x += 0.03) { ctx.beginPath(); ctx.moveTo(X(x), Y(DK + 0.012)); ctx.lineTo(X(x), Y(arc(x))); ctx.stroke(); }
          ctx.globalAlpha = 1;
        }
        for (const [x, y] of SB.lamps()) { ctx.fillStyle = P.lamp; ctx.globalAlpha = P.night ? 1 : 0.7; disc(ctx, X, Y, S, x, y - 0.008, 0.003); ctx.fill(); }
        ctx.globalAlpha = 1;
      } },
      ...seaLayers(P, rnd, { boats: 0, near: false }),
      { d: 0.42, ext: [-1.1, -0.05, HOR - 0.7, HOR - 0.1], ppu: 900, draw: (ctx, X, Y, S) => {   // 앞 궁궐 처마(왼쪽 아래 모서리를 두른다)
        const cx = -0.62, eave = HOR - 0.3;
        ctx.fillStyle = P.beam; for (const x of [-0.92, -0.72, -0.52, -0.32]) ctx.fillRect(X(x - 0.01), Y(eave - 0.04), S(0.02), S(0.4));
        ctx.fillStyle = P.beam; ctx.fillRect(X(cx - 0.4), Y(eave), S(0.8), S(0.05));
        for (let x = cx - 0.39, k = 0; x < cx + 0.38; x += 0.03, k++) { ctx.fillStyle = P.dan[k % 3]; ctx.fillRect(X(x), Y(eave - 0.01), S(0.022), S(0.022)); }
        hanokRoof(ctx, X, Y, S, cx, eave, 0.95, 0.16, P.roof, P.tile);
      } },
    ];
    if (P.night) out.push(lampGlow(1.19, SB.lamps().map(([x, y]) => [x, y - 0.008]), 'rgba(255,224,150,0.9)'), glowLayer(1.71, ST.x, ST.base + 0.18, 0.12, 'rgba(200,220,255,0.7)'));
    return out;
  },
};

// ───────────────────────── 제주: 넓게 누운 한라산 · 바다에 선 분화구 봉우리 · 오름 · 돌담 · 유채꽃 ─────────────────────────
const JJ = {
  haze: x => HOR + 0.03 + 0.05 * G(x, 1.2, 0.5) + 0.02 * G(x, -1.4, 0.4),
  halla: x => HOR + 0.005 + 0.26 * Math.pow(G(x, -0.35, 0.75), 1.3) - 0.018 * G(x, -0.35, 0.05) + 0.004 * Math.sin(x * 21),
  coast: x => HOR - 0.008 + 0.034 * G(x, -0.72, 0.09) + 0.028 * G(x, -0.48, 0.07) + 0.04 * G(x, 0.02, 0.1) - 0.5 * smooth(0.05, 0.55, x),
  wall: x => HOR - 0.07 - 0.45 * smooth(0.0, 0.5, x) + 0.006 * Math.sin(x * 17),
  field: x => HOR - 0.2 - 0.5 * smooth(0.05, 0.45, x) + 0.012 * Math.sin(x * 4 + 1),
};
const SEONG = [[0.26, -0.012], [0.33, 0.05], [0.4, 0.19], [0.44, 0.23], [0.53, 0.245], [0.62, 0.228], [0.66, 0.18], [0.72, 0.05], [0.8, -0.012]].map(([x, y]) => [x, HOR + y]);
const jeju = {
  glass: { sub: '한라산 · 오름 · 돌담 · 유채꽃', ring: 'JEJU·ISLAND·HALLASAN·', coll: ['ISLAND', 'COLLECTION'], seed: 5007 },
  pals: [
    { name: '유채 낮', seed: 72, frame: 0xeef4f8, title: '#ffffff', sub: '#fff6c8', glint: '#ffffff',
      sky: [[0, '#2a6ad8'], [0.45, '#6aa8f0'], [0.8, '#c8e8ff'], [1, '#f4fbff']],
      orb: { x: 0.62, y: 0.38, r: 0.06, color: '#fffef0', g0: 'rgba(255,255,230,0.85)', g1: 'rgba(200,230,255,0)' },
      band: '#ffffff', cloud: '#ffffff', haze: ['#bcd8f0', '#9cc0e0'], rim: '#eef8ff',
      mtn: ['#5a8aa0', '#2f5a6a'], streak: '#2a4a5a', seaFar: ['#9ae0f0', '#2a9ad0'], crest: '#ffffff',
      peak: ['#7aa86a', '#3a6a4a'], cliff: '#5a5040', ridgeLine: '#2a3a2a', land: ['#7ac25a', '#3e8a3a'], oreum: '#5aa848',
      stone: ['#3a3a42', '#16161c'], stoneHi: '#8a8a98', field: ['#4aa03a', '#2a6a2a'], flower: ['#ffe23a', '#fff6a0'], stem: '#3a8a30',
      dust: 0xffffe0, back: { paper: '#f2f2e4', ink: '#24323a' } },
    { name: '별밤 오름', night: true, seed: 101, frame: 0x263048, title: '#fff0b8', sub: '#c4ecff', glint: '#fdf6c8',
      sky: [[0, '#02061a'], [0.5, '#0a1a4a'], [0.85, '#1e3a7a'], [1, '#3a5a9a']],
      orb: { x: -0.3, y: 0.34, r: 0.07, color: '#f6f2d6', g0: 'rgba(200,225,255,0.55)', g1: 'rgba(120,170,255,0)' },
      band: '#9fd8ff', cloud: '#1a2a5a', haze: ['#1e3468', '#122248'], rim: '#8fb8ff',
      mtn: ['#16285a', '#0a1636'], streak: '#060c24', seaFar: ['#2a5a8a', '#0e2a58'], crest: '#7fe9ff',
      peak: ['#1a3a3a', '#0a1e22'], cliff: '#0a0e1a', ridgeLine: '#040812', land: ['#123a30', '#081e1a'], oreum: '#0e2e28',
      stone: ['#14141e', '#06060c'], stoneHi: '#4a5070', field: ['#0e2e24', '#061812'], flower: ['#c8c070', '#f0eab0'], stem: '#0a2a1a',
      dust: 0xd8e8ff, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const out = [
      hazeLayer(P, JJ.haze),
      { d: 2.05, ext: WIDE, ppu: 400, draw: (ctx, X, Y, S) => {               // 한라산: 넓은 방패 모양 · 꼭대기 분화구 · 골짜기 줄
        between(ctx, X, Y, WIDE[0], WIDE[1], JJ.halla, () => HOR - 0.003); ctx.fillStyle = vg(ctx, Y, HOR + 0.27, HOR, P.mtn[0], P.mtn[1]); ctx.fill();
        ctx.save(); between(ctx, X, Y, WIDE[0], WIDE[1], JJ.halla, () => HOR - 0.003); ctx.clip();
        ctx.strokeStyle = P.streak; ctx.globalAlpha = 0.35; ctx.lineWidth = S(0.002);
        for (let x = -1.0; x < 0.3; x += 0.035 + rnd() * 0.03) { const t = JJ.halla(x); ctx.beginPath(); ctx.moveTo(X(x), Y(t - 0.004)); ctx.lineTo(X(x + (x + 0.35) * 0.15), Y(HOR)); ctx.stroke(); }
        ctx.restore(); ctx.globalAlpha = 0.85;
        ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.004); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], JJ.halla); ctx.stroke(); ctx.globalAlpha = 1;
      } },
      seaBand(P, rnd),
      { d: 1.6, ext: [0.2, 0.86, HOR - 0.03, HOR + 0.27], ppu: 900, draw: (ctx, X, Y, S) => {   // 바다의 분화구 봉우리: 평평한 꼭대기 · 세로 골
        poly(ctx, X, Y, SEONG); ctx.fillStyle = vg(ctx, Y, HOR + 0.24, HOR, P.peak[0], P.cliff); ctx.fill();
        ctx.save(); poly(ctx, X, Y, SEONG); ctx.clip();
        ctx.strokeStyle = P.ridgeLine; ctx.globalAlpha = 0.5;
        for (let x = 0.28; x < 0.8; x += 0.014) { ctx.lineWidth = S(0.0015 + rnd() * 0.001); ctx.beginPath(); ctx.moveTo(X(0.53 + (x - 0.53) * 0.6), Y(HOR + 0.235)); ctx.quadraticCurveTo(X(x), Y(HOR + 0.1), X(x + (x - 0.53) * 0.12), Y(HOR - 0.012)); ctx.stroke(); }
        ctx.restore(); ctx.globalAlpha = 1;
        ctx.fillStyle = P.peak[0]; ctx.beginPath(); ctx.ellipse(X(0.53), Y(HOR + 0.238), S(0.085), S(0.008), 0, 0, TAU); ctx.fill();
      } },
      { d: 1.5, ext: [-0.2, 1.9, HOR - 0.6, HOR], ppu: 420, tick: (m, t) => { m.position.x = m.userData.x + Math.sin(t * 0.4) * 0.02; }, draw: (ctx, X, Y, S) => {   // 오른쪽 바다 물결 줄
        ctx.strokeStyle = P.crest;
        for (let n = 0; n < 60; n++) { const y = HOR - 0.02 - Math.pow(rnd(), 0.8) * 0.55, x = -0.1 + rnd() * 2, w = 0.03 + (HOR - y) * 0.2; ctx.globalAlpha = 0.25 + rnd() * 0.4; ctx.lineWidth = S(0.002 + (HOR - y) * 0.006); ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.quadraticCurveTo(X(x + w / 2), Y(y + 0.005), X(x + w), Y(y)); ctx.stroke(); }
        ctx.globalAlpha = 1;
      } },
      { d: 1.35, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => {               // 바닷가 땅 · 오름(왼쪽에서 앞으로 굽는 해안)
        between(ctx, X, Y, WIDE[0], 0.62, JJ.coast, () => WIDE[2]); ctx.fillStyle = vg(ctx, Y, HOR + 0.04, HOR - 0.5, P.land[0], P.land[1]); ctx.fill();
        ctx.strokeStyle = P.oreum; ctx.lineWidth = S(0.003); ctx.globalAlpha = 0.6;
        for (const c of [-0.72, -0.48, 0.02]) { ctx.beginPath(); ctx.arc(X(c), Y(HOR + 0.004), S(0.05), Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
        ctx.globalAlpha = 1;
      } },
      { d: 1.0, ext: [-1.9, 0.6, HOR - 0.6, HOR], ppu: 620, draw: (ctx, X, Y, S) => {   // 검은 돌담
        for (let x = -1.85; x < 0.5;) {
          const w = 0.009 + rnd() * 0.007, h = 0.007 + rnd() * 0.004, b = JJ.wall(x);
          for (const dy of [0, h * 0.95]) {
            ctx.fillStyle = vg(ctx, Y, b + dy + h, b + dy, P.stone[0], P.stone[1]); ctx.beginPath(); ctx.ellipse(X(x + w / 2), Y(b + dy + h / 2), S(w / 2), S(h / 2), (rnd() - 0.5) * 0.5, 0, TAU); ctx.fill();
            ctx.fillStyle = P.stoneHi; ctx.globalAlpha = 0.5; for (let k = 0; k < 3; k++) { disc(ctx, X, Y, S, x + rnd() * w, b + dy + rnd() * h, 0.0012); ctx.fill(); } ctx.globalAlpha = 1;
          }
          x += w * 0.85;
        }
      } },
      { d: 0.5, ext: [-1.9, 0.6, WIDE[2], HOR - 0.1], ppu: 520, draw: (ctx, X, Y, S) => {   // 앞 유채밭
        between(ctx, X, Y, WIDE[0], 0.5, JJ.field, () => WIDE[2]); ctx.fillStyle = vg(ctx, Y, HOR - 0.2, HOR - 0.9, P.field[0], P.field[1]); ctx.fill();
        for (let n = 0; n < 2600; n++) {
          const x = -1.85 + rnd() * 2.3, top = JJ.field(x); if (x > 0.48) continue;
          const y = top - Math.pow(rnd(), 1.6) * 0.9, k = (top - y);
          ctx.strokeStyle = P.stem; ctx.globalAlpha = 0.6; ctx.lineWidth = S(0.0012 + k * 0.002); ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x), Y(y - 0.01 - k * 0.03)); ctx.stroke();
          ctx.fillStyle = rnd() < 0.3 ? P.flower[1] : P.flower[0]; ctx.globalAlpha = 0.85; disc(ctx, X, Y, S, x, y + 0.002, 0.003 + k * 0.012); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } },
    ];
    return out;
  },
};

// ───────────────────────── 춘천: 겹겹의 산 넷 · 물안개 · 호수의 작은 섬 · 낮은 호수 다리 · 나룻배 · 앞 갈대 ─────────────────────────
const CH = {
  r: [
    x => HOR + 0.06 + 0.16 * G(x, -0.5, 0.4) + 0.12 * G(x, 0.7, 0.45) + 0.006 * Math.sin(x * 15),
    x => HOR + 0.03 + 0.12 * G(x, 0.1, 0.35) + 0.08 * G(x, -1.1, 0.4) + 0.005 * Math.sin(x * 19 + 1),
    x => HOR + 0.015 + 0.08 * G(x, 0.85, 0.3) + 0.06 * G(x, -0.4, 0.3) + 0.004 * Math.sin(x * 23 + 2),
    x => HOR + 0.004 + 0.035 * G(x, -0.9, 0.35) + 0.03 * G(x, 0.4, 0.25) + 0.003 * Math.sin(x * 29),
  ],
  reed: x => HOR - 0.48 + 0.05 * Math.sin(x * 2.5 + 1) + 0.25 * smooth(-0.3, -1.0, x),
};
const CB = { DK: HOR + 0.014 };
CB.lamps = () => Array.from({ length: 30 }, (_, i) => [0.18 + i * 0.06, CB.DK + 0.016]);
const mistBand = (P, d, y0, y1, amp) => ({ d, ext: WIDE, ppu: 220, tick: (m, t, i) => { m.position.x = m.userData.x + Math.sin(t * 0.18 + i) * amp; }, draw: (ctx, X, Y) => {
  const g = ctx.createLinearGradient(0, Y(y1), 0, Y(y0)); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, P.mist); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, Y(y1), X(WIDE[1]), Y(y0) - Y(y1));
} });
const chuncheon = {
  glass: { sub: '호수 · 물안개 · 겹친 산', ring: 'CHUNCHEON·LAKE·GANGWON·', coll: ['LAKE ROAD', 'COLLECTION'], seed: 5008 },
  pals: [
    { name: '물안개 아침', seed: 74, frame: 0xeceef6, title: '#ffffff', sub: '#f4f0ff', reflect: true, glint: '#ffffff',
      sky: [[0, '#5a7ac8'], [0.45, '#a8bce8'], [0.8, '#f0e0e8'], [1, '#fff4e8']],
      orb: { x: 0.3, y: 0.22, r: 0.06, color: '#fffaf0', g0: 'rgba(255,245,230,0.8)', g1: 'rgba(255,220,220,0)' },
      band: '#ffffff', cloud: '#ffffff', haze: ['#c8d0ec', '#a8b4dc'], rim: '#ffffff',
      ridges: [['#a4b0dc', '#8e9cd0'], ['#8292c8', '#6a7cb8'], ['#6276ae', '#485c98'], ['#40587a', '#283e5c']], mist: 'rgba(255,255,255,0.85)',
      seaFar: ['#e8e8f8', '#a8b8e0'], wave: [['#b8c8ec', '#98acdc'], ['#92a8d8', '#7890c8'], ['#6e88c0', '#5670a8'], ['#4e68a0', '#344c80']], crest: '#ffffff',
      isle: ['#4a6a5a', '#2a4a3a'], trunk: '#4a3a3a', leaf: ['#5a8a6a', '#2e5a42'], bridge: '#4a5a7a', lamp: '#fff0c0',
      boat: ['#9a6a42', '#5a3a2a'], person: '#2a2a3a', reed: ['#c8b890', '#f0e8d0'], reedGround: ['#5a6a5a', '#2a3a30'],
      dust: 0xffffff, back: { paper: '#eeeef4', ink: '#28304a' } },
    { name: '달빛 호수', night: true, seed: 105, frame: 0x283048, title: '#fff0b8', sub: '#c4ecff', reflect: true, glint: '#fdf6c8',
      sky: [[0, '#02041a'], [0.5, '#0a1648'], [0.85, '#1e2e70'], [1, '#3a4890']],
      orb: { x: 0.28, y: 0.32, r: 0.07, color: '#f6f2d6', g0: 'rgba(200,225,255,0.55)', g1: 'rgba(120,170,255,0)' },
      band: '#a8c0ff', cloud: '#1e2a60', haze: ['#24306e', '#162050'], rim: '#9fb0ff',
      ridges: [['#1e2a66', '#18225a'], ['#162058', '#10184a'], ['#0e1646', '#0a1036'], ['#080e30', '#040820']], mist: 'rgba(170,200,255,0.32)',
      seaFar: ['#3a4a8a', '#122060'], wave: [['#15307e', '#0f2460'], ['#102868', '#0b1c4f'], ['#0c2056', '#08163e'], ['#0a1848', '#050c2a']], crest: '#9fdcff',
      isle: ['#0c1a22', '#060e14'], trunk: '#0a0a14', leaf: ['#123028', '#081a14'], bridge: '#0e1446', lamp: '#ffe08a',
      boat: ['#2a2030', '#140e1a'], person: '#05060e', reed: ['#4a4a7a', '#b8b8e0'], reedGround: ['#10122e', '#06081a'],
      dust: 0xd0d8ff, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const out = [hazeLayer(P, CH.r[0], 2.4)];
    [2.2, 2.0, 1.8, 1.65].forEach((d, i) => out.push({ d, ext: WIDE, ppu: 380 + i * 30, draw: (ctx, X, Y, S) => {   // 겹친 산(먼 것일수록 옅게)
      between(ctx, X, Y, WIDE[0], WIDE[1], CH.r[i], () => HOR - 0.003); ctx.fillStyle = vg(ctx, Y, HOR + 0.2, HOR, P.ridges[i][0], P.ridges[i][1]); ctx.fill();
      ctx.globalAlpha = 0.5; ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.002); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], CH.r[i]); ctx.stroke(); ctx.globalAlpha = 1;
    } }));
    out.push(
      seaBand(P, rnd),
      mistBand(P, 2.1, HOR + 0.0, HOR + 0.08, 0.04), mistBand(P, 1.9, HOR - 0.005, HOR + 0.05, 0.05), mistBand(P, 1.62, HOR - 0.01, HOR + 0.035, 0.06),
      { d: 1.4, ext: [-0.6, 0.1, HOR - 0.04, HOR + 0.14], ppu: 1000, draw: (ctx, X, Y, S) => {   // 호수의 작은 섬 · 나무
        ctx.fillStyle = vg(ctx, Y, HOR + 0.02, HOR - 0.02, P.isle[0], P.isle[1]); ctx.beginPath(); ctx.ellipse(X(-0.25), Y(HOR - 0.004), S(0.26), S(0.022), 0, Math.PI, TAU); ctx.fill();
        for (let x = -0.44; x < -0.06; x += 0.03) pineTree(ctx, X, Y, S, x + rnd() * 0.01, HOR + 0.004 + 0.012 * G(x, -0.25, 0.12), 0.05 + 0.04 * G(x, -0.25, 0.12) + rnd() * 0.012, (rnd() - 0.5) * 0.6, rnd, P.trunk, P.leaf);
      } },
      { d: 1.28, ext: WIDE, ppu: 560, draw: (ctx, X, Y, S) => {               // 낮은 호수 다리(오른쪽)
        const DK = CB.DK, foot = HOR - 0.06;
        ctx.fillStyle = P.bridge; ctx.fillRect(X(0.12), Y(DK + 0.008), S(1.8), S(0.01));
        for (let x = 0.16; x < 1.9; x += 0.09) ctx.fillRect(X(x - 0.005), Y(DK), S(0.01), S(DK - foot));
        ctx.fillRect(X(0.12), Y(DK + 0.016), S(1.8), S(0.0025));
        for (const [x, y] of CB.lamps()) { ctx.fillStyle = P.bridge; ctx.fillRect(X(x), Y(y), S(0.002), S(y - DK - 0.008)); ctx.fillStyle = P.lamp; ctx.globalAlpha = P.night ? 1 : 0.6; disc(ctx, X, Y, S, x + 0.001, y, 0.003); ctx.fill(); ctx.globalAlpha = 1; }
      } },
      ...seaLayers(P, rnd, { boats: 0, near: false }),
      { d: 0.75, ext: [-0.35, 0.15, HOR - 0.26, HOR - 0.08], ppu: 1200, tick: (m, t) => { m.position.y = m.userData.y + Math.sin(t * 0.9) * 0.004; }, draw: (ctx, X, Y, S) => {   // 나룻배 · 노 젓는 사람
        const bx = -0.1, by = HOR - 0.2;
        ctx.fillStyle = vg(ctx, Y, by + 0.02, by - 0.01, P.boat[0], P.boat[1]); poly(ctx, X, Y, [[bx - 0.12, by + 0.02], [bx + 0.12, by + 0.02], [bx + 0.09, by - 0.008], [bx - 0.08, by - 0.008]]); ctx.fill();
        ctx.fillStyle = P.person; ctx.fillRect(X(bx - 0.012), Y(by + 0.07), S(0.024), S(0.05)); disc(ctx, X, Y, S, bx, by + 0.083, 0.012); ctx.fill();
        ctx.strokeStyle = P.person; ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.moveTo(X(bx - 0.02), Y(by + 0.05)); ctx.lineTo(X(bx + 0.11), Y(by - 0.03)); ctx.stroke();
      } },
      { d: 0.3, ext: WIDE, ppu: 480, draw: (ctx, X, Y, S) => {                // 앞 갈대(왼쪽으로 갈수록 높게)
        fillBelow(ctx, X, Y, WIDE, CH.reed, vg(ctx, Y, HOR - 0.4, HOR - 0.8, P.reedGround[0], P.reedGround[1]));
        ctx.lineCap = 'round';
        for (let x = WIDE[0]; x < WIDE[1]; x += 0.007 + rnd() * 0.014) {
          if (x > -0.2 && rnd() < 0.7) continue;
          const b = CH.reed(x) - 0.004, h = 0.06 + rnd() * 0.16, lean = 0.015 + rnd() * 0.035;
          ctx.strokeStyle = P.reed[0]; ctx.lineWidth = S(0.0024); ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.moveTo(X(x), Y(b)); ctx.quadraticCurveTo(X(x + lean * 0.2), Y(b + h * 0.6), X(x + lean), Y(b + h)); ctx.stroke();
          ctx.fillStyle = P.reed[1]; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.ellipse(X(x + lean * 1.05), Y(b + h + 0.014), S(0.005), S(0.022), -0.5, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } },
    );
    if (P.night) out.push(lampGlow(1.27, CB.lamps(), 'rgba(255,224,150,0.85)'));
    return out;
  },
};

// ───────────────────────── 안동: 강가의 높은 절벽(위에 소나무) · 강 굽이 안쪽 모래톱 마을(초가 · 기와집) · 앞 큰 소나무 ─────────────────────────
const AD = {
  haze: x => HOR + 0.05 + 0.08 * G(x, 0.6, 0.6) + 0.04 * G(x, -1.4, 0.4),
  far: x => HOR + 0.02 + 0.09 * G(x, 0.55, 0.4) + 0.06 * G(x, 1.3, 0.3) + 0.05 * G(x, -1.3, 0.3) + 0.004 * Math.sin(x * 17),
  hill: x => HOR - 0.005 + 0.03 * G(x, 0.9, 0.3) + 0.02 * G(x, 0.3, 0.2) + 0.006 * Math.sin(x * 9),
  bank: x => HOR - 0.035 + 0.008 * Math.sin(x * 6 + 1) - 0.06 * smooth(-0.05, -0.2, x),
};
const CLIFF = [[-1.9, -0.09], [-1.9, 0.3], [-1.4, 0.34], [-0.9, 0.36], [-0.5, 0.33], [-0.3, 0.28], [-0.24, 0.18], [-0.2, 0.06], [-0.17, -0.09]].map(([x, y]) => [x, HOR + y]);
const AV = [[0.05, 'thatch', 0.075], [0.2, 'tile', 0.11], [0.36, 'thatch', 0.07], [0.5, 'thatch', 0.08], [0.66, 'tile', 0.1], [0.82, 'thatch', 0.075], [0.98, 'thatch', 0.07], [1.16, 'tile', 0.1], [1.34, 'thatch', 0.075]];
const andong = {
  glass: { sub: '강 굽이 마을 · 절벽 · 초가', ring: 'ANDONG·RIVER BEND·GYEONGBUK·', coll: ['RIVER BEND', 'COLLECTION'], seed: 5009 },
  pals: [
    { name: '가을 마을', seed: 76, frame: 0xf3e6d8, title: '#ffffff', sub: '#fff1d6', reflect: true, glint: '#fff4d0',
      sky: [[0, '#3a5ac8'], [0.45, '#7aa0e8'], [0.75, '#ffc8a0'], [1, '#ffe8c0']],
      orb: { x: 0.42, y: 0.34, r: 0.06, color: '#fffbe8', g0: 'rgba(255,240,200,0.85)', g1: 'rgba(255,190,120,0)' },
      band: '#fff0c8', cloud: '#ffe8d8', haze: ['#e8c0b0', '#c89a98'], far: ['#a07a78', '#6a4a58'], rim: '#ffe0d0',
      mid: ['#b07a48', '#7a4a30'], tree: '#5a3a2a', rock: ['#d2b896', '#7a6048'], rockLine: '#5a4030', rockRim: '#fff0d8',
      sand: ['#f0dcb0', '#c8a878'], wall: ['#ecd8b4', '#b89a70'], thatch: ['#dcbc7c', '#9a7440'], thatchLine: '#7a5a30', roof: '#3a3040', tile: '#6a6080', door: '#5a3a2a',
      leaf: ['#ff9a40', '#d0602a', '#ffc040', '#8aa040'], trunk: '#5a3a2a', pineLeaf: ['#4a7a4a', '#24452c'],
      seaFar: ['#c0d8f0', '#6aa0d0'], wave: [['#8ac8e0', '#5aa0cc'], ['#5aa0cc', '#3a80b8'], ['#3a80b8', '#2a5a9a'], ['#2a5a9a', '#1a3a70']], crest: '#ffffff',
      dust: 0xfff0c8, back: { paper: '#f4ebdc', ink: '#3a2e40' } },
    { name: '달빛 마을', night: true, seed: 107, frame: 0x2a2c44, title: '#ffe9a8', sub: '#c8e4ff', reflect: true, glint: '#fdf6c8',
      sky: [[0, '#04061c'], [0.5, '#101c52'], [0.85, '#24387e'], [1, '#4a5ca8']],
      orb: { x: 0.36, y: 0.34, r: 0.075, color: '#f6f2d6', g0: 'rgba(210,220,255,0.5)', g1: 'rgba(140,160,255,0)' },
      band: '#9fb8ff', cloud: '#22306e', haze: ['#2e3d86', '#1a2560'], far: ['#1c2660', '#0e143c'], rim: '#8fa8ff',
      mid: ['#1a2050', '#0c1030'], tree: '#060a24', rock: ['#3a3e66', '#14162e'], rockLine: '#080a1a', rockRim: '#8f9cd8',
      sand: ['#4a4c78', '#22244a'], wall: ['#5a5878', '#2a2a48'], thatch: ['#4a4668', '#22203e'], thatchLine: '#0e0e22', roof: '#0a0a1e', tile: '#2a2a50', door: '#ffd27a',
      leaf: ['#3a2a4a', '#2a1e3a', '#4a3a50', '#1e2a3a'], trunk: '#0a0a14', pineLeaf: ['#14243a', '#08121e'],
      seaFar: ['#3a5a9a', '#122a60'], wave: [['#15407e', '#0f2c60'], ['#103068', '#0b214f'], ['#0c2456', '#08183e'], ['#0a1b48', '#050d2a']], crest: '#7fe9ff',
      dust: 0xffe6b8, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const out = [
      hazeLayer(P, AD.haze),
      ridgeLayer(P, AD.far),
      seaBand(P, rnd),
      { d: 1.6, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => {                // 강 건너 낮은 언덕(수평선 위로만)
        between(ctx, X, Y, WIDE[0], WIDE[1], AD.hill, () => HOR - 0.003); ctx.fillStyle = vg(ctx, Y, HOR + 0.04, HOR, P.mid[0], P.mid[1]); ctx.fill();
        ctx.fillStyle = P.tree; for (let n = 0; n < 120; n++) { const x = -1.8 + rnd() * 3.6; disc(ctx, X, Y, S, x, AD.hill(x) - 0.002, 0.004 + rnd() * 0.004); ctx.fill(); }
      } },
      { d: 1.3, ext: [-0.4, 1.9, HOR - 0.12, HOR + 0.02], ppu: 620, draw: (ctx, X, Y, S) => {   // 강 굽이 안쪽 모래톱
        between(ctx, X, Y, -0.3, 1.9, AD.bank, () => HOR - 0.1); ctx.fillStyle = vg(ctx, Y, HOR - 0.03, HOR - 0.1, P.sand[0], P.sand[1]); ctx.fill();
      } },
      { d: 1.22, ext: [-0.1, 1.5, HOR - 0.06, HOR + 0.16], ppu: 1000, draw: (ctx, X, Y, S) => {   // 마을: 둥근 나무 · 흙벽 · 초가 · 기와집
        const gy = HOR - 0.03;
        for (let n = 0; n < 26; n++) { const x = -0.05 + rnd() * 1.5, r = 0.018 + rnd() * 0.02; ctx.fillStyle = P.trunk; ctx.fillRect(X(x - 0.002), Y(gy + r), S(0.004), S(r)); ctx.fillStyle = P.leaf[n % P.leaf.length]; disc(ctx, X, Y, S, x, gy + r * 1.7, r); ctx.fill(); }
        for (const [x, kind, w] of AV) {
          const h = w * 0.36;
          ctx.fillStyle = vg(ctx, Y, gy + h, gy, P.wall[0], P.wall[1]); ctx.fillRect(X(x - w * 0.4), Y(gy + h), S(w * 0.8), S(h));
          ctx.fillStyle = P.door; ctx.globalAlpha = P.night ? 0.95 : 0.8; ctx.fillRect(X(x - w * 0.08), Y(gy + h * 0.75), S(w * 0.16), S(h * 0.6)); ctx.globalAlpha = 1;
          if (kind === 'tile') { hanokRoof(ctx, X, Y, S, x, gy + h, w * 1.25, w * 0.32, P.roof, P.tile); continue; }
          const top = gy + h + w * 0.34;
          ctx.beginPath(); ctx.moveTo(X(x - w * 0.55), Y(gy + h)); ctx.quadraticCurveTo(X(x - w * 0.55), Y(top), X(x), Y(top)); ctx.quadraticCurveTo(X(x + w * 0.55), Y(top), X(x + w * 0.55), Y(gy + h)); ctx.closePath();
          ctx.fillStyle = vg(ctx, Y, top, gy + h, P.thatch[0], P.thatch[1]); ctx.fill();
          ctx.strokeStyle = P.thatchLine; ctx.lineWidth = S(0.0012); ctx.globalAlpha = 0.6;
          for (let k = 1; k < 4; k++) { const yy = gy + h + (top - gy - h) * k / 4.2; ctx.beginPath(); ctx.moveTo(X(x - w * 0.5 * (1 - k * 0.12)), Y(yy)); ctx.quadraticCurveTo(X(x), Y(yy + 0.006), X(x + w * 0.5 * (1 - k * 0.12)), Y(yy)); ctx.stroke(); }
          ctx.globalAlpha = 1;
        }
      } },
      { d: 1.18, ext: [-1.9, -0.1, HOR - 0.12, HOR + 0.4], ppu: 700, draw: (ctx, X, Y, S) => {   // 강가 절벽: 세로 결 · 가로 금 · 위 소나무
        poly(ctx, X, Y, CLIFF); ctx.fillStyle = vg(ctx, Y, HOR + 0.36, HOR - 0.09, P.rock[0], P.rock[1]); ctx.fill();
        ctx.save(); poly(ctx, X, Y, CLIFF); ctx.clip();
        ctx.strokeStyle = P.rockLine; ctx.globalAlpha = 0.5;
        for (let x = -1.9; x < -0.15; x += 0.006 + rnd() * 0.008) { ctx.lineWidth = S(0.001 + rnd() * 0.0015); ctx.beginPath(); ctx.moveTo(X(x), Y(HOR + 0.37)); ctx.lineTo(X(x - 0.01 + rnd() * 0.02), Y(HOR - 0.1)); ctx.stroke(); }
        for (const y of [0.25, 0.16, 0.07]) { ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.moveTo(X(-1.9), Y(HOR + y)); ctx.quadraticCurveTo(X(-0.9), Y(HOR + y + 0.02), X(-0.15), Y(HOR + y - 0.01)); ctx.stroke(); }
        ctx.restore(); ctx.globalAlpha = 0.6; ctx.strokeStyle = P.rockRim; ctx.lineWidth = S(0.004);
        ctx.beginPath(); CLIFF.slice(4).forEach(([x, y], i) => (i ? ctx.lineTo(X(x - 0.004), Y(y)) : ctx.moveTo(X(x - 0.004), Y(y)))); ctx.stroke(); ctx.globalAlpha = 1;
        for (let x = -1.1; x < -0.32; x += 0.07) { const top = HOR + 0.33 + 0.02 * G(x, -0.9, 0.3) - 0.05 * smooth(-0.5, -0.3, x); pineTree(ctx, X, Y, S, x + rnd() * 0.02, top, 0.07 + rnd() * 0.04, (rnd() - 0.5) * 0.8, rnd, P.trunk, P.pineLeaf); }
      } },
      ...seaLayers(P, rnd, { boats: 0, near: false }),
      { d: 0.36, ext: [0.15, 1.2, HOR - 0.8, HOR + 0.3], ppu: 700, draw: (ctx, X, Y, S) => {   // 앞 강둑 · 소나무(오른쪽 아래)
        const bank = x => HOR - 0.5 + 0.07 * smooth(0.3, 0.75, x) + 0.008 * Math.sin(x * 23);
        between(ctx, X, Y, 0.2, 1.2, bank, () => HOR - 0.8); ctx.fillStyle = vg(ctx, Y, HOR - 0.43, HOR - 0.8, P.mid[0], P.mid[1]); ctx.fill();
        pineTree(ctx, X, Y, S, 0.6, bank(0.6) - 0.01, 0.42, -0.35, rnd, P.trunk, P.pineLeaf);
      } },
    ];
    if (P.night) out.push(glowLayer(1.21, 0.6, HOR + 0.0, 0.5, 'rgba(255,214,140,0.55)'));
    return out;
  },
};

export const DEEP_CITIES2 = { seoul, jeju, chuncheon, andong };
