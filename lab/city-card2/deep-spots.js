// 3D 카드(최상위 등급 S) — 관광지 7곳의 장면. 하늘 · 해/달 · 구름 · 새/별빛 · 유리 인쇄는 deep-world.js 가 같이 그리고,
// 여기서는 관광지마다 색 두 벌(낮 · 밤)과 깊이별 판만 정한다(도시 카드 deep-cities.js 와 같은 틀).
// 그림은 확실히 아는 큰 모양만: 성곽 · 문루 · 촛대바위 · 두 바위섬 · 첨성대 · 고분 · 풍차 · 사장교 · 차밭 이랑 · 삼나무. 상호 · 브랜드 없음. 해 둘레에 빛살 없음.
import { TAU, HOR, WIDE, G, smooth, vg, trace, fillBelow, poly, disc, hanokRoof, pineTree,
  hazeLayer, ridgeLayer, hillsLayer, seaBand, seaLayers } from './deep-world.js';

const NIGHT_BACK = { paper: '#0d0e13', ink: '#c9cddd', dark: true };
const glowLayer = (d, cx, cy, r, col) => ({ d, ext: [cx - r, cx + r, cy - r, cy + r], ppu: 300, add: true,   // 밤 불빛 번짐(숨 쉬듯)
  tick: (m, t, i) => { m.material.opacity = 0.6 + 0.4 * Math.sin(t * 1.2 + i); },
  draw: (ctx, X, Y, S) => {
    const g = ctx.createRadialGradient(X(cx), Y(cy), 0, X(cx), Y(cy), S(r));
    g.addColorStop(0, col); g.addColorStop(0.35, col.replace(/[\d.]+\)$/, '0.22)')); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S(2 * r), S(2 * r));
  } });
const between = (ctx, X, Y, x0, x1, f, g) => { ctx.beginPath(); trace(ctx, X, Y, x0, x1, f); for (let x = x1; x >= x0 - 1e-6; x -= 0.006) ctx.lineTo(X(x), Y(g(x))); ctx.closePath(); };
const SEA_DAY = {
  seaFar: ['#ffd2c4', '#7fcfe0'], wave: [['#6fdcd8', '#33aecb'], ['#38aed6', '#2a82c6'], ['#2b7cd0', '#2a4fae'], ['#2a4aae', '#211f7a']], crest: '#e6fffb',
  boat: '#2a2a66', hull: ['#fff6ee', '#ff6f8f', '#2a2a66'], sail: '#fff6ee', lights: ['#fff3b0', '#ffd0e8', '#b8f4ff'], lhB: '#ff6f8f', reflect: true, glint: '#fff4d0',
};
const SEA_NIGHT = {
  seaFar: ['#3a6a9a', '#123060'], wave: [['#15407e', '#0f2c60'], ['#103068', '#0b214f'], ['#0c2456', '#08183e'], ['#0a1b48', '#050d2a']], crest: '#7fe9ff',
  boat: '#05081c', hull: ['#1b2360', '#5fe6ff', '#05081c'], sail: '#c9d3ff', lights: ['#ffe66b', '#ff5fa8', '#5fe6ff'], lhB: '#ff5fa8', reflect: true, glint: '#fdf6c8',
};

// 바위 면: 세로 결 · 가로 금 · 해 쪽 가장자리 밝게
function rockFace(ctx, X, Y, S, P, pts, rnd) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys);
  poly(ctx, X, Y, pts); ctx.fillStyle = vg(ctx, Y, y1, HOR - 0.08, P.rock[0], P.rock[1]); ctx.fill();
  ctx.save(); poly(ctx, X, Y, pts); ctx.clip();
  ctx.strokeStyle = P.rockLine; ctx.globalAlpha = 0.5;
  for (let x = x0; x < x1; x += 0.006 + rnd() * 0.006) { ctx.lineWidth = S(0.001 + rnd() * 0.0015); ctx.beginPath(); ctx.moveTo(X(x), Y(y1)); ctx.lineTo(X(x - 0.012 + rnd() * 0.024), Y(HOR - 0.1)); ctx.stroke(); }
  for (let k = 0; k < 6; k++) { const y = HOR - 0.05 + rnd() * (y1 - HOR); ctx.lineWidth = S(0.0015); ctx.beginPath(); ctx.moveTo(X(x0), Y(y)); ctx.lineTo(X(x1), Y(y + (rnd() - 0.5) * 0.02)); ctx.stroke(); }
  ctx.globalAlpha = 0.55; ctx.strokeStyle = P.rockRim; ctx.lineWidth = S(0.005);
  ctx.beginPath(); pts.slice(Math.floor(pts.length / 2) - 1, pts.length - 1).forEach(([x, y], i) => (i ? ctx.lineTo(X(x - 0.003), Y(y)) : ctx.moveTo(X(x - 0.003), Y(y)))); ctx.stroke();
  ctx.restore(); ctx.globalAlpha = 1;
}

// ───────────────────────── 수원 화성: 산을 따라 오르는 성벽 · 홍예 축대 위 2층 문루 · 깃발 · 억새 ─────────────────────────
const HW = {
  haze: x => HOR + 0.04 + 0.12 * G(x, -0.6, 0.5) + 0.07 * G(x, 0.95, 0.5) + 0.01 * Math.sin(x * 11),
  far: x => HOR - 0.02 + 0.15 * G(x, -0.7, 0.32) + 0.08 * G(x, -0.25, 0.25) + 0.06 * G(x, 1.05, 0.4) + 0.008 * Math.sin(x * 13),
  wallFar: x => HOR + 0.005 + 0.07 * G(x, -0.75, 0.4) + 0.03 * G(x, -0.25, 0.25) + 0.02 * G(x, 1.0, 0.4),
  hill: x => HOR - 0.07 + 0.03 * Math.sin(x * 2.2 + 0.6) + 0.008 * Math.sin(x * 7),
  near: x => HOR - 0.36 + 0.05 * Math.sin(x * 2.4 + 1) + 0.02 * Math.sin(x * 6.1),
};
const HG = { cx: 0.03 };
HG.gnd = HW.hill(HG.cx) - 0.03;
HG.wall = x => HG.gnd + 0.085 - 0.05 * Math.min(1, Math.abs(x - HG.cx) / 1.2) + 0.006 * Math.sin(x * 5);
function wallBand(ctx, X, Y, S, P, x0, x1, top, h, mer) {                  // 성벽: 몸 · 돌 줄 · 여장(총안) · 밤엔 발밑 등
  const bot = x => top(x) - h;
  between(ctx, X, Y, x0, x1, top, bot); ctx.fillStyle = vg(ctx, Y, HOR + 0.12, HOR - 0.12, P.wall[0], P.wall[1]); ctx.fill();
  ctx.strokeStyle = P.stone; ctx.globalAlpha = 0.45; ctx.lineWidth = S(h * 0.035);
  for (let j = 1; j < 5; j++) { ctx.beginPath(); trace(ctx, X, Y, x0, x1, x => top(x) - h * j / 5); ctx.stroke(); }
  ctx.globalAlpha = 1;
  for (let x = x0; x < x1; x += mer) {
    const y = top(x + mer * 0.35);
    ctx.fillStyle = P.wall[0]; ctx.fillRect(X(x), Y(y + h * 0.32), S(mer * 0.72), S(h * 0.34));
    ctx.fillStyle = P.slit; ctx.fillRect(X(x + mer * 0.3), Y(y + h * 0.24), S(mer * 0.12), S(h * 0.12));
  }
  if (P.wallLamp) {
    ctx.fillStyle = P.wallLamp; ctx.shadowColor = P.wallLamp; ctx.shadowBlur = S(h * 0.5);
    for (let x = x0 + mer / 2; x < x1; x += mer * 3) { disc(ctx, X, Y, S, x, bot(x) + h * 0.14, h * 0.07); ctx.fill(); }
    ctx.shadowBlur = 0;
  }
}
function gate(ctx, X, Y, S, P, cx, gnd) {                                    // 문루: 홍예 축대 + 아래층 · 위층 누각 + 팔작지붕 둘
  const bw = 0.34, bh = 0.12, top = gnd + bh;
  ctx.fillStyle = vg(ctx, Y, top, gnd, P.wall[0], P.wall[1]); ctx.fillRect(X(cx - bw / 2), Y(top), S(bw), S(bh + 0.1));
  ctx.strokeStyle = P.stone; ctx.globalAlpha = 0.5; ctx.lineWidth = S(0.0015);
  for (let y = gnd + 0.012, k = 0; y < top - 0.004; y += 0.012, k++) {
    ctx.beginPath(); ctx.moveTo(X(cx - bw / 2), Y(y)); ctx.lineTo(X(cx + bw / 2), Y(y)); ctx.stroke();
    for (let x = cx - bw / 2 + (k % 2) * 0.012; x < cx + bw / 2; x += 0.024) { ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x), Y(y + 0.012)); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  const aw = 0.048, ay = gnd + 0.048;                                       // 홍예(무지개 문)
  ctx.fillStyle = P.arch; ctx.beginPath(); ctx.moveTo(X(cx - aw), Y(gnd - 0.1)); ctx.lineTo(X(cx - aw), Y(ay)); ctx.arc(X(cx), Y(ay), S(aw), Math.PI, 0); ctx.lineTo(X(cx + aw), Y(gnd - 0.1)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = P.stone; ctx.lineWidth = S(0.005); ctx.beginPath(); ctx.arc(X(cx), Y(ay), S(aw + 0.012), Math.PI, 0); ctx.stroke();
  ctx.fillStyle = P.wall[0]; ctx.fillRect(X(cx - bw / 2 - 0.006), Y(top + 0.008), S(bw + 0.012), S(0.01));
  const body = (f, h, w) => {
    ctx.fillStyle = P.body; ctx.fillRect(X(cx - w / 2), Y(f + h), S(w), S(h));
    if (P.lamp) { ctx.fillStyle = P.lamp; ctx.globalAlpha = 0.85; ctx.fillRect(X(cx - w / 2 + 0.006), Y(f + h - 0.008), S(w - 0.012), S(h - 0.014)); ctx.globalAlpha = 1; }
    ctx.fillStyle = P.col; for (let k = 0; k <= 6; k++) ctx.fillRect(X(cx - w / 2 + k * w / 6 - 0.002), Y(f + h), S(0.004), S(h));
    ctx.fillRect(X(cx - w / 2 - 0.006), Y(f + 0.006), S(w + 0.012), S(0.006));
  };
  const f1 = top + 0.01, h1 = 0.048, w1 = 0.26, f2 = f1 + h1 + 0.03, h2 = 0.038, w2 = 0.18;
  body(f2, h2, w2); hanokRoof(ctx, X, Y, S, cx, f2 + h2, w2 + 0.12, 0.058, P.roof, P.tile);
  body(f1, h1, w1); hanokRoof(ctx, X, Y, S, cx, f1 + h1, w1 + 0.16, 0.064, P.roof, P.tile);
}
const hwaseong = {
  glass: { sub: '수원 · 성곽 · 문루', ring: 'SUWON·HWASEONG·GYEONGGI·', coll: ['FORTRESS ROAD', 'COLLECTION'], seed: 5101 },
  pals: [
    { name: '가을 낮', seed: 61, frame: 0xf3e6d8, title: '#ffffff', sub: '#fff1d6', glint: '#fff4d0',
      sky: [[0, '#2a56c8'], [0.4, '#5f8ff0'], [0.7, '#ffb889'], [0.88, '#ffd59e'], [1, '#fff0cf']],
      orb: { x: 0.34, y: 0.3, r: 0.065, color: '#fffbe8', g0: 'rgba(255,240,200,0.85)', g1: 'rgba(255,190,120,0)' },
      band: '#fff0c8', cloud: '#ffe2d0', haze: ['#e9b8a6', '#c99088'], far: ['#b0755f', '#7a4a48'], rim: '#ffe2c8',
      mid: ['#c98a48', '#8a5232'], tree: '#6a3a2a', wall: ['#ece0c8', '#b9a184'], stone: '#8a7258', slit: '#3a2a26',
      body: '#5a2a24', col: '#b8483a', roof: '#3b3044', tile: '#6f6584', arch: '#2a1f2a',
      flags: ['#ffd23f', '#3f7bff', '#ff5a4f', '#ffffff', '#2a2a2a'], ground: ['#b88a4a', '#7a5230'], grass: ['#e8d2a8', '#fff2d6'],
      dust: 0xfff0c8, back: { paper: '#f4ebdc', ink: '#3a2e40' } },
    { name: '성곽 야경', night: true, seed: 79, frame: 0x2a2c44, title: '#ffe9a8', sub: '#c8e4ff', glint: '#fdf6c8',
      sky: [[0, '#04061c'], [0.5, '#101c52'], [0.85, '#24387e'], [1, '#4a5ca8']],
      orb: { x: -0.32, y: 0.34, r: 0.075, color: '#f6f2d6', g0: 'rgba(210,220,255,0.5)', g1: 'rgba(140,160,255,0)' },
      band: '#9fb8ff', cloud: '#22306e', haze: ['#2e3d86', '#1a2560'], far: ['#1c2660', '#0e143c'], rim: '#8fa8ff',
      mid: ['#1a2050', '#0c1030'], tree: '#060a24', wall: ['#f0d498', '#8a6a48'], stone: '#5a4632', slit: '#ffe08a',
      body: '#2a1418', col: '#6a3028', lamp: '#ffcf7a', roof: '#120e24', tile: '#3a3260', arch: '#ffd88a',
      flags: ['#ffe066', '#7fb0ff', '#ff8a7a', '#ffffff', '#c9cddd'], ground: ['#1a1838', '#0a0a20'], grass: ['#5a5a8a', '#c8c8f0'],
      wallLamp: '#ffd27a', dust: 0xffe6b8, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const out = [
      hazeLayer(P, HW.haze),
      ridgeLayer(P, HW.far),
      { d: 1.75, ext: WIDE, ppu: 420, draw: (ctx, X, Y, S) => wallBand(ctx, X, Y, S, P, -1.6, 1.6, HW.wallFar, 0.022, 0.03) },   // 산을 따라 오르는 먼 성벽
      hillsLayer(P, rnd, HW.hill, 1.3),
      { d: 1.12, ext: WIDE, ppu: 560, draw: (ctx, X, Y, S) => {               // 문루 양옆 성벽 + 깃발(오방색)
        wallBand(ctx, X, Y, S, P, -1.4, HG.cx - 0.16, HG.wall, 0.075, 0.05);
        wallBand(ctx, X, Y, S, P, HG.cx + 0.16, 1.45, HG.wall, 0.075, 0.05);
        let k = 0;
        for (let x = -1.25; x < 1.35; x += 0.17) {
          if (Math.abs(x - HG.cx) < 0.22) continue;
          const y = HG.wall(x) + 0.026;
          ctx.fillStyle = P.col; ctx.fillRect(X(x), Y(y + 0.075), S(0.003), S(0.075));
          ctx.fillStyle = P.flags[k++ % P.flags.length]; poly(ctx, X, Y, [[x + 0.003, y + 0.075], [x + 0.05, y + 0.064], [x + 0.003, y + 0.048]]); ctx.fill();
        }
      } },
      { d: 1.1, ext: [HG.cx - 0.28, HG.cx + 0.28, HG.gnd - 0.04, HG.gnd + 0.34], ppu: 1200, draw: (ctx, X, Y, S) => gate(ctx, X, Y, S, P, HG.cx, HG.gnd) },
      { d: 0.62, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {               // 앞 언덕 억새(가운데는 문루가 보이게 듬성듬성)
        fillBelow(ctx, X, Y, WIDE, HW.near, vg(ctx, Y, HOR - 0.3, HOR - 0.7, P.ground[0], P.ground[1]));
        ctx.lineCap = 'round';
        for (let x = WIDE[0]; x < WIDE[1]; x += 0.008 + rnd() * 0.016) {
          if (Math.abs(x - HG.cx) < 0.32 && rnd() < 0.75) continue;
          const b = HW.near(x) - 0.004, h = 0.05 + rnd() * 0.13, lean = 0.015 + rnd() * 0.035;
          ctx.strokeStyle = P.grass[0]; ctx.lineWidth = S(0.0022); ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.moveTo(X(x), Y(b)); ctx.quadraticCurveTo(X(x + lean * 0.2), Y(b + h * 0.6), X(x + lean), Y(b + h)); ctx.stroke();
          ctx.fillStyle = P.grass[1]; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.ellipse(X(x + lean * 1.05), Y(b + h + 0.014), S(0.005), S(0.02), -0.5, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } },
    ];
    if (P.night) out.push(glowLayer(1.09, HG.cx, HG.gnd + 0.16, 0.24, 'rgba(255,214,140,0.75)'));
    return out;
  },
};

// ───────────────────────── 추암 촛대바위: 바다에 선 가는 바위 기둥 · 둘레 바위 · 왼쪽 벼랑 소나무 · 해돋이 ─────────────────────────
const CU = {
  haze: x => HOR + 0.015 + 0.04 * G(x, -1.2, 0.5) + 0.03 * G(x, 1.3, 0.4),
  far: x => HOR - 0.01 + 0.07 * G(x, -1.55, 0.3) + 0.05 * G(x, 1.6, 0.3) + 0.004 * Math.sin(x * 17),
  cliff: x => HOR - 0.1 + 0.42 * smooth(-0.22, -0.5, x) + 0.03 * Math.sin(x * 13) * smooth(-0.2, -0.6, x),
};
const PILLAR = [[-0.175, -0.08], [-0.165, 0.05], [-0.15, 0.17], [-0.137, 0.27], [-0.122, 0.33], [-0.1, 0.35], [-0.082, 0.338], [-0.07, 0.29], [-0.064, 0.18], [-0.05, 0.07], [-0.03, -0.08]].map(([x, y]) => [x, HOR + y]);
const CU_ROCKS = [
  [[-0.33, -0.09], [-0.31, -0.03], [-0.275, -0.005], [-0.245, -0.04], [-0.222, -0.02], [-0.195, -0.09]],
  [[-0.03, -0.09], [-0.01, -0.025], [0.025, 0.008], [0.055, -0.03], [0.085, -0.016], [0.12, -0.09]],
].map(r => r.map(([x, y]) => [x, HOR + y]));
const chuam = {
  glass: { sub: '동해 · 촛대바위 · 해돋이', ring: 'DONGHAE·CHUAM·GANGWON·', coll: ['EAST SEA', 'COLLECTION'], seed: 5102 },
  pals: [
    { name: '해돋이 바다', seed: 62, frame: 0xeae6f6, title: '#ffffff', sub: '#fff1d6', ...SEA_DAY,
      sky: [[0, '#1c2a7a'], [0.4, '#5a4ac8'], [0.68, '#ff86ae'], [0.86, '#ffbb86'], [1, '#ffefc2']],
      orb: { x: 0.2, y: HOR + 0.1, r: 0.08, color: '#fff6dc', g0: 'rgba(255,230,180,0.9)', g1: 'rgba(255,150,110,0)' },
      band: '#fff0c8', cloud: '#ffd0dc', haze: ['#c8a8e8', '#a080d0'], far: ['#7a68c0', '#4a3a90'], rim: '#ffe2f0',
      rock: ['#7a6a9a', '#2e2a4a'], rockLine: '#1f1a33', rockRim: '#ffc9a8', cliff: ['#4a3f6e', '#231e3c'], trunk: '#2a2440', leaf: ['#3a5a6a', '#1b2f40'],
      seaFar: ['#ffc8bc', '#7ccbe0'], dust: 0xfff2c8, back: { paper: '#f2ead8', ink: '#2a3150' } },
    { name: '달밤 바다', night: true, seed: 86, frame: 0x283048, title: '#fff0b8', sub: '#c4ecff', ...SEA_NIGHT,
      sky: [[0, '#03061a'], [0.5, '#0b1a4c'], [0.85, '#1a3f7c'], [1, '#3a86a6']],
      orb: { x: 0.24, y: 0.28, r: 0.085, color: '#f6f2d6', g0: 'rgba(200,225,255,0.55)', g1: 'rgba(120,170,255,0)' },
      band: '#8fe6ff', cloud: '#22327c', haze: ['#2f4a9c', '#1a2b68'], far: ['#22357c', '#121c50'], rim: '#8fc4ff',
      rock: ['#2e3a70', '#0e1434'], rockLine: '#05081c', rockRim: '#9fc4ff', cliff: ['#141c48', '#070b26'], trunk: '#050820', leaf: ['#0f1c44', '#060c28'],
      dust: 0xbfe9ff, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => [
    hazeLayer(P, CU.haze),
    ridgeLayer(P, CU.far),
    seaBand(P, rnd),
    { d: 1.15, ext: [-0.36, 0.16, HOR - 0.1, HOR + 0.38], ppu: 1300, draw: (ctx, X, Y, S) => { rockFace(ctx, X, Y, S, P, PILLAR, rnd); for (const r of CU_ROCKS) rockFace(ctx, X, Y, S, P, r, rnd); } },
    { d: 0.95, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {                 // 왼쪽 벼랑 + 소나무
      fillBelow(ctx, X, Y, [WIDE[0], -0.2, WIDE[2]], CU.cliff, vg(ctx, Y, HOR + 0.32, HOR - 0.2, P.cliff[0], P.cliff[1]));
      ctx.save(); ctx.beginPath(); ctx.moveTo(X(WIDE[0]), Y(WIDE[2])); trace(ctx, X, Y, WIDE[0], -0.2, CU.cliff); ctx.lineTo(X(-0.2), Y(WIDE[2])); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = P.rockLine; ctx.globalAlpha = 0.45;
      for (let x = WIDE[0]; x < -0.2; x += 0.008 + rnd() * 0.008) { ctx.lineWidth = S(0.0014); ctx.beginPath(); ctx.moveTo(X(x), Y(CU.cliff(x))); ctx.lineTo(X(x - 0.02), Y(HOR - 0.3)); ctx.stroke(); }
      ctx.restore(); ctx.globalAlpha = 1;
      for (let x = -1.5; x < -0.3; x += 0.05 + rnd() * 0.06) pineTree(ctx, X, Y, S, x, CU.cliff(x) - 0.006, 0.06 + rnd() * 0.07, (rnd() - 0.2) * 1.3, rnd, P.trunk, P.leaf);
    } },
    ...seaLayers(P, rnd, { boats: 4, near: 'fishing', bx: 0.34 }),
  ],
};

// ───────────────────────── 꽃지해변: 두 바위섬(할미 · 할아비) 사이로 지는 해 · 바위 위 소나무 · 앞 모래 갯벌 ─────────────────────────
const KJ = {
  haze: x => HOR + 0.02 + 0.05 * G(x, -1.1, 0.5) + 0.04 * G(x, 1.2, 0.5),
  far: x => HOR - 0.005 + 0.035 * G(x, -1.4, 0.4) + 0.03 * G(x, 1.5, 0.35),
  sand: x => HOR - 0.47 + 0.012 * Math.sin(x * 5 + 1) + 0.006 * Math.sin(x * 13),
};
function islet(ctx, X, Y, S, P, rnd, c, w, h, trees) {
  const f = x => HOR - 0.07 + h * Math.pow(Math.max(0, 1 - ((x - c) / w) ** 2), 0.45) + 0.005 * Math.sin(x * 60);
  const pts = [];
  for (let x = c - w; x <= c + w + 1e-6; x += 0.004) pts.push([x, f(x)]);
  pts.push([c + w, HOR - 0.1], [c - w, HOR - 0.1]);
  rockFace(ctx, X, Y, S, P, pts, rnd);
  for (let k = 0; k < trees; k++) { const x = c - w * 0.6 + (k + rnd() * 0.6) * (w * 1.2 / trees); pineTree(ctx, X, Y, S, x, f(x) - 0.006, 0.05 + rnd() * 0.05, (rnd() - 0.5) * 1.4, rnd, P.trunk, P.leaf); }
}
const kkotji = {
  glass: { sub: '서해 · 두 바위섬 · 해넘이', ring: 'TAEAN·KKOTJI·CHUNGNAM·', coll: ['WEST COAST', 'COLLECTION'], seed: 5103 },
  pals: [
    { name: '해넘이 바다', seed: 63, frame: 0xf2e2ea, title: '#ffffff', sub: '#ffe9cf', ...SEA_DAY,
      sky: [[0, '#2a1a6a'], [0.38, '#8a3aa8'], [0.62, '#ff6a7a'], [0.84, '#ffa54a'], [1, '#ffd98a']],
      orb: { x: -0.01, y: HOR + 0.05, r: 0.1, color: '#fff2c8', g0: 'rgba(255,220,150,0.9)', g1: 'rgba(255,120,80,0)' },
      band: '#ffe6b0', cloud: '#ffb8a8', haze: ['#e8a0b8', '#c07098'], far: ['#9a5090', '#5a2a6a'], rim: '#ffd0c0',
      rock: ['#6a3a62', '#2a1630'], rockLine: '#1a0c20', rockRim: '#ffb07a', trunk: '#2a1424', leaf: ['#4a3a4a', '#241628'],
      seaFar: ['#ffb890', '#c06090'], wave: [['#ff9a9a', '#d0609a'], ['#c0609a', '#8a4aa0'], ['#7a4aa8', '#4a3490'], ['#40308a', '#241a60']], crest: '#ffe0e8',
      boat: '#2a1438', glint: '#fff0c0', sand: ['#e8b890', '#a8706a'], sandLine: '#fff0d8', dust: 0xffe0c0, back: { paper: '#f4e8dc', ink: '#3a2440' } },
    { name: '별밤 바다', night: true, seed: 88, frame: 0x262c46, title: '#ffe9a8', sub: '#c0e6ff', ...SEA_NIGHT,
      sky: [[0, '#02041a'], [0.5, '#0c1450'], [0.85, '#22307e'], [1, '#4a4aa0']],
      orb: { x: 0.3, y: 0.32, r: 0.07, color: '#f6f2d6', g0: 'rgba(210,200,255,0.5)', g1: 'rgba(140,120,255,0)' },
      band: '#b8a8ff', cloud: '#2a2a7c', haze: ['#33358f', '#1d1f62'], far: ['#1e2160', '#10123e'], rim: '#9f9cff',
      rock: ['#24285e', '#0a0c2a'], rockLine: '#04061a', rockRim: '#a8a8ff', trunk: '#04061a', leaf: ['#121a46', '#070a26'],
      sand: ['#2a2a54', '#12122e'], sandLine: '#8a9ad0', dust: 0xd0c8ff, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => [
    hazeLayer(P, KJ.haze),
    ridgeLayer(P, KJ.far),
    seaBand(P, rnd),
    { d: 1.35, ext: [-0.75, 0.0, HOR - 0.12, HOR + 0.3], ppu: 1000, draw: (ctx, X, Y, S) => islet(ctx, X, Y, S, P, rnd, -0.36, 0.22, 0.13, 6) },   // 할미바위
    { d: 1.25, ext: [0.0, 0.75, HOR - 0.12, HOR + 0.38], ppu: 1000, draw: (ctx, X, Y, S) => islet(ctx, X, Y, S, P, rnd, 0.33, 0.24, 0.18, 7) },    // 할아비바위
    ...seaLayers(P, rnd, { boats: 3, near: false }),
    { d: 0.26, ext: WIDE, ppu: 480, draw: (ctx, X, Y, S) => {                 // 앞 모래 갯벌: 물결 자국
      fillBelow(ctx, X, Y, WIDE, KJ.sand, vg(ctx, Y, HOR - 0.45, HOR - 0.75, P.sand[0], P.sand[1]));
      ctx.strokeStyle = P.sandLine; ctx.lineCap = 'round';
      for (let j = 1; j < 12; j++) { ctx.globalAlpha = 0.45 - j * 0.025; ctx.lineWidth = S(0.0025); ctx.setLineDash([S(0.04 + rnd() * 0.08), S(0.02 + rnd() * 0.03)]); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], x => KJ.sand(x) - j * 0.022 + 0.004 * Math.sin(x * 23 + j)); ctx.stroke(); }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    } },
  ],
};

// ───────────────────────── 경주: 첨성대 · 대릉원 고분 · 둥근 나무 · 꽃밭 ─────────────────────────
const GJ = {
  haze: x => HOR + 0.04 + 0.08 * G(x, 0.6, 0.5) + 0.05 * G(x, -1.0, 0.4),
  far: x => HOR - 0.01 + 0.13 * G(x, 0.75, 0.42) + 0.07 * G(x, -0.95, 0.4) + 0.008 * Math.sin(x * 12),
  field: x => HOR - 0.035 + 0.004 * Math.sin(x * 9),
  near: x => HOR - 0.38 + 0.015 * Math.sin(x * 4 + 1),
};
function mound(ctx, X, Y, S, P, cx, rx, ry, base) {                          // 고분: 낮고 둥근 봉분
  const f = x => base + ry * Math.pow(Math.max(0, 1 - ((x - cx) / rx) ** 2), 0.7);
  ctx.beginPath(); trace(ctx, X, Y, cx - rx, cx + rx, f); ctx.lineTo(X(cx + rx), Y(base - 0.012)); ctx.lineTo(X(cx - rx), Y(base - 0.012)); ctx.closePath();
  ctx.fillStyle = vg(ctx, Y, base + ry, base, P.mound[0], P.mound[1]); ctx.fill();
  ctx.globalAlpha = 0.6; ctx.strokeStyle = P.moundRim; ctx.lineWidth = S(0.003); ctx.beginPath(); trace(ctx, X, Y, cx - rx * 0.85, cx + rx * 0.25, x => f(x) - 0.002); ctx.stroke(); ctx.globalAlpha = 1;
}
function cheomseong(ctx, X, Y, S, P, cx, b, Hh) {                            // 첨성대: 기단 두 단 · 병 모양 몸(27단) · 가운데 네모 창 · 위 정(井)자 돌
  const r = t => 0.04 + 0.04 * Math.pow(1 - t, 2.2);                        // 아래가 둥글게 퍼지고 위는 곧게 선 병 모양
  ctx.fillStyle = P.stone[1]; ctx.fillRect(X(cx - 0.1), Y(b + 0.012), S(0.2), S(0.012));
  ctx.fillStyle = P.stone[0]; ctx.fillRect(X(cx - 0.086), Y(b + 0.024), S(0.172), S(0.012));
  const b0 = b + 0.024;
  ctx.beginPath();
  for (let t = 0; t <= 1.0001; t += 0.02) ctx.lineTo(X(cx - r(t)), Y(b0 + t * Hh));
  for (let t = 1; t >= -0.0001; t -= 0.02) ctx.lineTo(X(cx + r(t)), Y(b0 + t * Hh));
  ctx.closePath(); ctx.fillStyle = vg(ctx, Y, b0 + Hh, b0, P.stone[0], P.stone[1]); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = P.course; ctx.globalAlpha = 0.6;
  for (let k = 1; k < 27; k++) {
    const t = k / 27, y = b0 + t * Hh;
    ctx.lineWidth = S(0.0012); ctx.beginPath(); ctx.moveTo(X(cx - 0.08), Y(y)); ctx.lineTo(X(cx + 0.08), Y(y)); ctx.stroke();
    for (let j = -4; j <= 4; j++) { const x = cx + (j + (k % 2) * 0.5) * r(t) / 3.4; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x), Y(y - Hh / 27)); ctx.stroke(); }
  }
  ctx.globalAlpha = 0.22; ctx.fillStyle = P.course; ctx.fillRect(X(cx - 0.09), Y(b0 + Hh), S(0.032), S(Hh));   // 왼쪽 그늘
  ctx.restore(); ctx.globalAlpha = 1;
  ctx.fillStyle = P.win; ctx.fillRect(X(cx - 0.014), Y(b0 + 0.47 * Hh + 0.028), S(0.028), S(0.028));
  const tw = r(1) * 2 + 0.024, ty = b0 + Hh;
  ctx.fillStyle = P.stone[0]; ctx.fillRect(X(cx - tw / 2), Y(ty + 0.012), S(tw), S(0.012)); ctx.fillRect(X(cx - tw / 2 - 0.004), Y(ty + 0.026), S(tw + 0.008), S(0.012));
  ctx.fillStyle = P.course; ctx.globalAlpha = 0.7; for (const dx of [-tw / 4, tw / 4]) ctx.fillRect(X(cx + dx - 0.003), Y(ty + 0.026), S(0.006), S(0.026)); ctx.globalAlpha = 1;
}
function roundTree(ctx, X, Y, S, P, rnd, x, base, h) {
  ctx.strokeStyle = P.trunk; ctx.lineWidth = S(h * 0.06); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(X(x), Y(base)); ctx.lineTo(X(x + 0.004), Y(base + h * 0.55)); ctx.stroke();
  for (let k = 0; k < 8; k++) { const a = rnd() * TAU; ctx.fillStyle = P.leaf[k % 2]; disc(ctx, X, Y, S, x + Math.cos(a) * h * 0.2, base + h * 0.68 + Math.sin(a) * h * 0.15, h * (0.15 + rnd() * 0.12)); ctx.fill(); }
}
const gyeongju = {
  glass: { sub: '첨성대 · 고분 · 신라', ring: 'GYEONGJU·SILLA·GYEONGBUK·', coll: ['SILLA ROAD', 'COLLECTION'], seed: 5104 },
  pals: [
    { name: '노을 고분', seed: 64, frame: 0xf0e2e8, title: '#ffffff', sub: '#fff1d6', glint: '#fff4d0',
      sky: [[0, '#24307a'], [0.4, '#7a5ac0'], [0.66, '#ff9a9a'], [0.86, '#ffc88a'], [1, '#fff0c8']],
      orb: { x: 0.38, y: HOR + 0.08, r: 0.08, color: '#fff4d8', g0: 'rgba(255,230,180,0.85)', g1: 'rgba(255,150,110,0)' },
      band: '#fff0c8', cloud: '#ffd2d8', haze: ['#d8a8c8', '#b088b0'], far: ['#8a6aa8', '#5a4280'], rim: '#ffe0ec',
      mound: ['#7a9a5a', '#3e5a36'], moundRim: '#ffe2b0', field: ['#8aa858', '#4a6a38'], stone: ['#ecd6ae', '#a88a68'], course: '#6a5440', win: '#2a2020',
      leaf: ['#5a8a5a', '#2a4a34'], trunk: '#3a2a2a', flowers: ['#ff8ac0', '#ffb0d8', '#ffffff', '#d070c0'], flowerField: ['#b8708a', '#6a3a5a'],
      dust: 0xfff0c8, back: { paper: '#f2e8d8', ink: '#3a2e3a' } },
    { name: '달빛 첨성대', night: true, seed: 91, frame: 0x262c46, title: '#ffe9a8', sub: '#c8e4ff', glint: '#fdf6c8',
      sky: [[0, '#03051a'], [0.5, '#0e1a4e'], [0.85, '#22367a'], [1, '#3e5aa0']],
      orb: { x: 0.3, y: 0.34, r: 0.075, color: '#f6f2d6', g0: 'rgba(210,220,255,0.5)', g1: 'rgba(140,160,255,0)' },
      band: '#9fb8ff', cloud: '#22306e', haze: ['#2e3d86', '#1a2560'], far: ['#1c2660', '#0e143c'], rim: '#8fa8ff',
      mound: ['#1e3050', '#0a1430'], moundRim: '#7fa0ff', field: ['#14203e', '#080e24'], stone: ['#ffdc98', '#b08850'], course: '#7a5a30', win: '#fff2b0',
      leaf: ['#14284a', '#081430'], trunk: '#050a1a', flowers: ['#ff8ac0', '#9fb8ff', '#ffffff', '#ffd0f0'], flowerField: ['#1a1a3a', '#0a0a20'],
      dust: 0xffe6b8, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const cx = -0.2, b = HOR - 0.13, Hh = 0.32;
    const out = [
      hazeLayer(P, GJ.haze),
      ridgeLayer(P, GJ.far),
      { d: 1.75, ext: WIDE, ppu: 420, draw: (ctx, X, Y, S) => {               // 들판 + 먼 고분들
        fillBelow(ctx, X, Y, WIDE, GJ.field, vg(ctx, Y, HOR, HOR - 0.4, P.field[0], P.field[1]));
        for (const [mx, rx, ry] of [[-1.35, 0.2, 0.05], [-0.95, 0.15, 0.04], [0.55, 0.18, 0.05], [0.95, 0.26, 0.07], [1.45, 0.2, 0.05]]) mound(ctx, X, Y, S, P, mx, rx, ry, GJ.field(mx) - 0.002);
      } },
      { d: 1.35, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {               // 가까운 큰 고분
        for (const [mx, rx, ry, by] of [[-0.85, 0.24, 0.1, HOR - 0.07], [0.3, 0.32, 0.14, HOR - 0.08], [0.78, 0.2, 0.085, HOR - 0.075]]) mound(ctx, X, Y, S, P, mx, rx, ry, by);
      } },
      { d: 1.0, ext: [cx - 0.13, cx + 0.13, b - 0.02, b + 0.42], ppu: 1500, draw: (ctx, X, Y, S) => cheomseong(ctx, X, Y, S, P, cx, b, Hh) },
      { d: 0.95, ext: [-0.9, 0.9, HOR - 0.2, HOR + 0.22], ppu: 800, draw: (ctx, X, Y, S) => {
        roundTree(ctx, X, Y, S, P, rnd, 0.06, HOR - 0.14, 0.16); roundTree(ctx, X, Y, S, P, rnd, 0.55, HOR - 0.15, 0.2); roundTree(ctx, X, Y, S, P, rnd, -0.6, HOR - 0.14, 0.14);
      } },
      { d: 0.5, ext: WIDE, ppu: 480, draw: (ctx, X, Y, S) => {                // 앞 꽃밭
        fillBelow(ctx, X, Y, WIDE, GJ.near, vg(ctx, Y, HOR - 0.36, HOR - 0.8, P.flowerField[0], P.flowerField[1]));
        for (let n = 0; n < 1400; n++) {
          const x = WIDE[0] + rnd() * 3.8, y = GJ.near(x) - Math.pow(rnd(), 0.7) * 0.6;
          ctx.globalAlpha = 0.5 + rnd() * 0.5; ctx.fillStyle = P.flowers[(rnd() * P.flowers.length) | 0];
          disc(ctx, X, Y, S, x, y, 0.002 + rnd() * 0.004 * (1 + (GJ.near(x) - y) * 3)); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } },
    ];
    if (P.night) out.push(glowLayer(0.99, cx, b + 0.2, 0.26, 'rgba(255,214,140,0.7)'));
    return out;
  },
};

// ───────────────────────── 거제 바람의 언덕: 바다로 내려가는 풀 언덕 · 풍차(날개가 돈다) · 먼 섬 ─────────────────────────
const GE = {
  haze: x => HOR + 0.01 + 0.035 * G(x, 0.9, 0.5) + 0.02 * G(x, -1.4, 0.4),
  isl: x => HOR - 0.01 + 0.05 * G(x, 0.5, 0.16) + 0.035 * G(x, 0.85, 0.12) + 0.07 * G(x, 1.45, 0.3) + 0.004 * Math.sin(x * 21),
  hill: x => HOR - 0.32 + 0.5 * smooth(0.3, -0.9, x) + 0.01 * Math.sin(x * 9),
  near: x => HOR - 0.45 + 0.42 * smooth(0.25, -0.8, x) + 0.012 * Math.sin(x * 7),
};
const WM = { x: -0.28 };
WM.g = GE.hill(WM.x) - 0.004; WM.top = WM.g + 0.17; WM.hub = [WM.x, WM.top + 0.03];
function grassField(ctx, X, Y, S, P, rnd, f, x0, x1, n, len) {               // 바람에 한쪽으로 눕는 풀
  ctx.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    const x = x0 + rnd() * (x1 - x0), y = f(x) - Math.pow(rnd(), 0.8) * 0.5, l = len * (0.6 + rnd() * 0.8) * (1 + (f(x) - y) * 2);
    ctx.strokeStyle = P.grass[k % 2]; ctx.globalAlpha = 0.5 + rnd() * 0.4; ctx.lineWidth = S(0.0016 + rnd() * 0.0016);
    ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.quadraticCurveTo(X(x + l * 0.2), Y(y + l * 0.7), X(x + l * 0.75), Y(y + l)); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function windmill(ctx, X, Y, S, P) {
  const { x, g, top } = WM, w0 = 0.05, w1 = 0.03;
  poly(ctx, X, Y, [[x - w0, g], [x + w0, g], [x + w1, top], [x - w1, top]]); ctx.fillStyle = vg(ctx, Y, top, g, P.tower[0], P.tower[1]); ctx.fill();
  ctx.strokeStyle = P.towerLine; ctx.globalAlpha = 0.35; ctx.lineWidth = S(0.0012);
  for (let y = g + 0.012; y < top; y += 0.012) { const hw = w0 + (w1 - w0) * (y - g) / (top - g); ctx.beginPath(); ctx.moveTo(X(x - hw), Y(y)); ctx.lineTo(X(x + hw), Y(y)); ctx.stroke(); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = P.door; ctx.beginPath(); ctx.moveTo(X(x - 0.012), Y(g)); ctx.lineTo(X(x - 0.012), Y(g + 0.028)); ctx.arc(X(x), Y(g + 0.028), S(0.012), Math.PI, 0); ctx.lineTo(X(x + 0.012), Y(g)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.win; ctx.fillRect(X(x - 0.008), Y(g + 0.11), S(0.016), S(0.018));
  ctx.fillStyle = P.cap; ctx.beginPath(); ctx.moveTo(X(x - w1 - 0.012), Y(top)); ctx.quadraticCurveTo(X(x), Y(top + 0.075), X(x + w1 + 0.012), Y(top)); ctx.closePath(); ctx.fill();
}
function blades(ctx, X, Y, S, P) {
  const [hx, hy] = WM.hub;
  for (let k = 0; k < 4; k++) {
    const a = 0.35 + k * Math.PI / 2, u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]];
    const p = (r, s) => [hx + u[0] * r + n[0] * s, hy + u[1] * r + n[1] * s], seg = (A, B) => { ctx.beginPath(); ctx.moveTo(X(A[0]), Y(A[1])); ctx.lineTo(X(B[0]), Y(B[1])); ctx.stroke(); };
    poly(ctx, X, Y, [p(0.03, 0.004), p(0.15, 0.004), p(0.15, 0.03), p(0.03, 0.026)]); ctx.fillStyle = P.blade; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = P.bladeLine; ctx.lineWidth = S(0.004); seg([hx, hy], p(0.155, 0));
    ctx.lineWidth = S(0.0012);
    for (let r = 0.03; r <= 0.151; r += 0.015) seg(p(r, 0.004), p(r, 0.03));
    seg(p(0.03, 0.017), p(0.15, 0.017)); seg(p(0.03, 0.03), p(0.15, 0.03));
  }
  ctx.fillStyle = P.cap; disc(ctx, X, Y, S, hx, hy, 0.01); ctx.fill();
}
const geoje = {
  glass: { sub: '남해 · 바람의 언덕 · 풍차', ring: 'GEOJE·WINDY HILL·GYEONGNAM·', coll: ['SOUTH COAST', 'COLLECTION'], seed: 5105 },
  pals: [
    { name: '바람 부는 낮', seed: 65, frame: 0xe4f0f4, title: '#ffffff', sub: '#e8fbff', ...SEA_DAY,
      sky: [[0, '#1f5fd8'], [0.45, '#4aa8ff'], [0.78, '#a8e4ff'], [1, '#e8fbff']],
      orb: { x: 0.42, y: 0.4, r: 0.06, color: '#fffef0', g0: 'rgba(255,255,230,0.8)', g1: 'rgba(200,240,255,0)' },
      band: '#ffffff', cloud: '#ffffff', haze: ['#a8d8f0', '#80bce0'], far: ['#5a9ab0', '#2e6a88'], rim: '#e8fbff',
      hill: ['#7ad070', '#3a9a5a'], near: ['#5ab860', '#2a7a46'], grass: ['#c8f0a0', '#2f8a4a'],
      tower: ['#ffffff', '#d8e2ee'], towerLine: '#5a6a80', cap: '#3a4a6a', door: '#3a4a6a', win: '#9ad8ff', blade: '#ffffff', bladeLine: '#3a4a6a',
      seaFar: ['#a8ecff', '#3ab8e0'], wave: [['#5ad8e8', '#2ab0d8'], ['#2aa8e0', '#1a80c8'], ['#1a78c8', '#1458a8'], ['#1450a0', '#0a3a80']], crest: '#f0ffff',
      boat: '#1a3a6a', glint: '#ffffff', dust: 0xf0fff8, back: { paper: '#eef4f2', ink: '#1f3a4a' } },
    { name: '별밤 언덕', night: true, seed: 93, frame: 0x283048, title: '#fff0b8', sub: '#c4ecff', ...SEA_NIGHT,
      sky: [[0, '#02051a'], [0.5, '#0a1848'], [0.85, '#1a3a78'], [1, '#2e6a9a']],
      orb: { x: 0.36, y: 0.36, r: 0.07, color: '#f6f2d6', g0: 'rgba(200,225,255,0.55)', g1: 'rgba(120,170,255,0)' },
      band: '#8fe6ff', cloud: '#22327c', haze: ['#2f4a9c', '#1a2b68'], far: ['#1a2c6a', '#0c1640'], rim: '#8fc4ff',
      hill: ['#1a3a50', '#0a1a30'], near: ['#123048', '#06121e'], grass: ['#4a7aa0', '#0a1a30'],
      tower: ['#e8e4d0', '#7a7a92'], towerLine: '#2a2a40', cap: '#141a3a', door: '#141a3a', win: '#ffd27a', blade: '#c9cddd', bladeLine: '#141a3a',
      dust: 0xbfe9ff, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => [
    hazeLayer(P, GE.haze),
    ridgeLayer(P, GE.isl),
    seaBand(P, rnd),
    ...seaLayers(P, rnd, { boats: 5, near: false }),
    { d: 0.85, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {                 // 풀 언덕(바다 쪽으로 내려간다)
      fillBelow(ctx, X, Y, [WIDE[0], 0.6, WIDE[2]], GE.hill, vg(ctx, Y, HOR + 0.18, HOR - 0.3, P.hill[0], P.hill[1]));
      grassField(ctx, X, Y, S, P, rnd, GE.hill, WIDE[0], 0.45, 1300, 0.018);
    } },
    { d: 0.84, ext: [WM.x - 0.08, WM.x + 0.08, WM.g - 0.01, WM.top + 0.09], ppu: 1600, draw: (ctx, X, Y, S) => windmill(ctx, X, Y, S, P) },
    { d: 0.83, ext: [WM.hub[0] - 0.17, WM.hub[0] + 0.17, WM.hub[1] - 0.17, WM.hub[1] + 0.17], ppu: 1300, tick: (m, t) => { m.rotation.z = -t * 0.4; }, draw: (ctx, X, Y, S) => blades(ctx, X, Y, S, P) },
    { d: 0.3, ext: WIDE, ppu: 480, draw: (ctx, X, Y, S) => {                  // 발밑 풀 비탈
      fillBelow(ctx, X, Y, WIDE, GE.near, vg(ctx, Y, HOR - 0.2, HOR - 0.7, P.near[0], P.near[1]));
      grassField(ctx, X, Y, S, P, rnd, GE.near, WIDE[0], WIDE[1], 900, 0.04);
    } },
  ],
};

// ───────────────────────── 여수: 돌산 앞바다를 건너는 사장교 · 불 켜진 언덕 마을 · 고깃배 ─────────────────────────
const YS = {
  haze: x => HOR + 0.04 + 0.1 * G(x, -0.95, 0.5) + 0.07 * G(x, 1.0, 0.5),
  far: x => HOR + 0.11 * G(x, -1.05, 0.4) + 0.13 * G(x, 0.95, 0.35) + 0.04 * G(x, 0.15, 0.3) + 0.006 * Math.sin(x * 14),
  town: x => HOR + 0.03 + 0.05 * G(x, -0.8, 0.3) + 0.045 * G(x, 0.85, 0.28) + 0.006 * Math.sin(x * 23),
};
const YB = { T1: -0.24, T2: 0.3, TOP: HOR + 0.29, DK: HOR + 0.03 };
YB.span = (YB.T2 - YB.T1) / 2;
YB.cables = () => {                                                         // [주탑 쪽 끝, 상판 쪽 끝]
  const out = [];
  for (const tx of [YB.T1, YB.T2]) for (let k = 1; k <= 10; k++) for (const s of [-1, 1]) out.push([[tx, YB.TOP - 0.015 - k * 0.0075], [tx + s * k * (YB.span - 0.02) / 10, YB.DK + 0.008]]);
  return out;
};
YB.lights = () => [...YB.cables().filter((_, i) => i % 2 === 0).map(([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), ...Array.from({ length: 60 }, (_, i) => [-1.2 + i * 0.04, YB.DK + 0.014])];
const yeosu = {
  glass: { sub: '남해 · 돌산대교 · 밤바다', ring: 'YEOSU·DOLSAN·JEONNAM·', coll: ['SOUTH COAST', 'COLLECTION'], seed: 5106 },
  pals: [
    { name: '노을 항구', seed: 66, frame: 0xf0e4ee, title: '#ffffff', sub: '#ffe9cf', ...SEA_DAY,
      sky: [[0, '#2a1670'], [0.36, '#8a2cc0'], [0.62, '#ff5590'], [0.84, '#ff9a48'], [1, '#ffd682']],
      orb: { x: -0.32, y: HOR + 0.07, r: 0.09, color: '#fff6dc', g0: 'rgba(255,236,180,0.85)', g1: 'rgba(255,140,90,0)' },
      band: '#fff0c0', cloud: '#ffc9d2', haze: ['#e09ad0', '#b46ac0'], far: ['#9a4cb8', '#5e2a8e'], rim: '#ffd9ec',
      land: ['#4a2278', '#2a1050'], win: '#ffd98a', bridge: '#2e1258', cable: '#ffe6a8',
      seaFar: ['#ffb3a6', '#c56ac0'], wave: [['#ff8fb6', '#c75bb8'], ['#b45bc8', '#7a45bf'], ['#6a48c4', '#40339e'], ['#3a2f98', '#221a6a']], crest: '#ffe3f0',
      boat: '#2e1258', hull: ['#fff6ee', '#ff3d7f', '#2e1258'], lhB: '#ff3d7f', glint: '#fff0c0', dust: 0xffe6c8, back: { paper: '#f4e9dc', ink: '#33284a' } },
    { name: '여수 밤바다', night: true, seed: 95, frame: 0x262c46, title: '#ffe9a8', sub: '#c0e6ff', ...SEA_NIGHT,
      sky: [[0, '#05041a'], [0.5, '#130f4a'], [0.85, '#2a2a80'], [1, '#5a4aa8']],
      orb: { x: 0.36, y: 0.38, r: 0.068, color: '#f6f2d6', g0: 'rgba(210,200,255,0.5)', g1: 'rgba(140,120,255,0)' },
      band: '#b8a8ff', cloud: '#2a2a7c', haze: ['#33358f', '#1d1f62'], far: ['#1e2160', '#10123e'], rim: '#9f9cff',
      land: ['#0c0c30', '#060618'], win: '#ffe66b', bridge: '#141a52', cable: '#ffffff', lights: ['#ff5fa8', '#5fe6ff', '#ffe66b', '#9b7bff', '#7cff9a'],
      dust: 0xd0c8ff, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const out = [
      hazeLayer(P, YS.haze),
      ridgeLayer(P, YS.far),
      seaBand(P, rnd),
      { d: 1.65, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => {               // 바닷가 언덕 마을과 불빛(수평선 위로만)
        between(ctx, X, Y, WIDE[0], WIDE[1], YS.town, () => HOR - 0.003); ctx.fillStyle = vg(ctx, Y, HOR + 0.1, HOR, P.land[0], P.land[1]); ctx.fill();
        for (let i = 0; i < (P.night ? 620 : 300); i++) {
          const x = WIDE[0] + rnd() * 3.8, y = HOR + rnd() * (YS.town(x) - HOR - 0.006);
          ctx.fillStyle = P.night && rnd() < 0.3 ? P.lights[(rnd() * P.lights.length) | 0] : P.win; ctx.globalAlpha = P.night ? 0.5 + rnd() * 0.5 : 0.35;
          ctx.fillRect(X(x), Y(y + 0.003), S(0.003), S(0.003));
        }
        ctx.globalAlpha = 1;
      } },
      { d: 1.25, ext: WIDE, ppu: 560, draw: (ctx, X, Y, S) => {               // 사장교: H형 주탑 둘 · 부채꼴 케이블 · 상판 · 교각
        const { T1, T2, TOP, DK } = YB, foot = HOR - 0.07;
        ctx.fillStyle = ctx.strokeStyle = P.bridge;
        ctx.fillRect(X(-1.3), Y(DK + 0.008), S(2.6), S(0.012));
        for (let x = -1.25; x < 1.3; x += 0.13) if (Math.abs(x - T1) > 0.06 && Math.abs(x - T2) > 0.06) ctx.fillRect(X(x - 0.005), Y(DK), S(0.01), S(DK - foot));
        for (const tx of [T1, T2]) {
          ctx.fillRect(X(tx - 0.02), Y(TOP), S(0.009), S(TOP - foot)); ctx.fillRect(X(tx + 0.011), Y(TOP), S(0.009), S(TOP - foot));
          for (const y of [TOP - 0.004, TOP - 0.12, DK - 0.02]) ctx.fillRect(X(tx - 0.022), Y(y), S(0.044), S(0.007));
        }
        ctx.lineWidth = S(0.0016);
        for (const [a, b] of YB.cables()) { ctx.beginPath(); ctx.moveTo(X(a[0]), Y(a[1])); ctx.lineTo(X(b[0]), Y(b[1])); ctx.stroke(); }
        for (const [x, y] of YB.lights()) {
          ctx.fillStyle = P.night ? P.lights[Math.abs(Math.round(x * 37)) % P.lights.length] : P.cable;
          ctx.globalAlpha = P.night ? 1 : 0.75; disc(ctx, X, Y, S, x, y, 0.003); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } },
      ...seaLayers(P, rnd, { boats: 6, near: 'fishing', bx: -0.3 }),
    ];
    if (P.night) out.push({ d: 1.24, ext: [-1.0, 1.0, HOR - 0.1, HOR + 0.4], ppu: 300, add: true, tick: (m, t, i) => { m.material.opacity = 0.65 + 0.35 * Math.sin(t * 1.3 + i); }, draw: (ctx, X, Y, S) => {
      for (const [x, y] of YB.lights()) {
        if (x < -1.0 || x > 1.0) continue;
        const col = P.lights[Math.abs(Math.round(x * 37)) % P.lights.length], g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), S(0.026));
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.globalAlpha = 0.7; ctx.fillRect(X(x - 0.026), Y(y + 0.026), S(0.052), S(0.052));
      }
      ctx.globalAlpha = 1;
    } });
    return out;
  },
};

// ───────────────────────── 보성 녹차밭: 언덕을 따라 감기는 차 이랑 · 삼나무 줄 · 아침 안개 ─────────────────────────
const BO = {
  haze: x => HOR + 0.07 + 0.05 * G(x, -0.3, 0.8),
  far: x => HOR + 0.03 + 0.12 * G(x, -0.65, 0.45) + 0.1 * G(x, 0.85, 0.4) + 0.006 * Math.sin(x * 13),
  h1: x => HOR + 0.04 + 0.16 * G(x, 0.42, 0.42) + 0.04 * G(x, -0.9, 0.4),
  h2: x => HOR - 0.07 + 0.2 * G(x, -0.52, 0.42),
  h3: x => HOR - 0.27 + 0.1 * G(x, 0.2, 0.55),
};
function teaHill(ctx, X, Y, S, P, f, gap) {                                 // 차밭: 언덕 윤곽을 따라 내려가는 이랑(진한 골 + 밝은 잎 줄)
  fillBelow(ctx, X, Y, WIDE, f, vg(ctx, Y, HOR + 0.15, HOR - 0.5, P.tea[0], P.tea[1]));
  ctx.lineCap = 'round';
  for (let j = 1; j < 70; j++) {
    const g = x => f(x) - j * gap;
    ctx.strokeStyle = P.row; ctx.globalAlpha = 0.7; ctx.lineWidth = S(gap * 0.45); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], g); ctx.stroke();
    ctx.strokeStyle = P.rowHi; ctx.globalAlpha = 0.55; ctx.lineWidth = S(gap * 0.16); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], x => g(x) + gap * 0.42); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function cedar(ctx, X, Y, S, P, x, base, h) {                               // 삼나무: 길쭉한 원뿔
  const w = h * 0.11;
  ctx.fillStyle = P.cedar[1]; ctx.beginPath(); ctx.ellipse(X(x), Y(base + h * 0.55), S(w), S(h * 0.48), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = P.cedar[0]; ctx.beginPath(); ctx.ellipse(X(x - w * 0.25), Y(base + h * 0.58), S(w * 0.6), S(h * 0.44), 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = P.cedar[1]; ctx.lineWidth = S(h * 0.025); ctx.beginPath(); ctx.moveTo(X(x), Y(base)); ctx.lineTo(X(x), Y(base + h * 0.12)); ctx.stroke();
}
const boseong = {
  glass: { sub: '차밭 이랑 · 삼나무 길', ring: 'BOSEONG·GREEN TEA·JEONNAM·', coll: ['GREEN TEA', 'COLLECTION'], seed: 5107 },
  pals: [
    { name: '아침 녹차밭', seed: 67, frame: 0xe6f2e4, title: '#ffffff', sub: '#f0ffe8', glint: '#ffffff',
      sky: [[0, '#4a8ad8'], [0.5, '#9ac8f0'], [0.82, '#e8f4e0'], [1, '#fffbe8']],
      orb: { x: 0.3, y: 0.36, r: 0.06, color: '#fffef0', g0: 'rgba(255,255,230,0.8)', g1: 'rgba(220,255,230,0)' },
      band: '#ffffff', cloud: '#ffffff', haze: ['#cfe8d8', '#a8d0c0'], far: ['#7ab0a0', '#4a8478'], rim: '#f0fff4',
      tea: ['#8ad85a', '#3a9a48'], row: '#2a7a3a', rowHi: '#d0f590', cedar: ['#2f6a44', '#163a26'], mist: 'rgba(255,255,255,0.75)',
      dust: 0xf4fff0, back: { paper: '#eef4e6', ink: '#1f3a2a' } },
    { name: '달빛 녹차밭', night: true, seed: 97, frame: 0x263a40, title: '#f0ffb8', sub: '#c8f4ff', glint: '#fdf6c8',
      sky: [[0, '#020a1a'], [0.5, '#0a2048'], [0.85, '#1a4070'], [1, '#2e6a8a']],
      orb: { x: -0.3, y: 0.36, r: 0.07, color: '#f6f2d6', g0: 'rgba(200,240,230,0.5)', g1: 'rgba(120,200,190,0)' },
      band: '#9fffe0', cloud: '#1a3a5a', haze: ['#1e4a5a', '#123040'], far: ['#123a44', '#08202a'], rim: '#8fe0d0',
      tea: ['#1e5a4a', '#0a2a26'], row: '#04140f', rowHi: '#5ab89a', cedar: ['#0c2a22', '#030f0c'], mist: 'rgba(170,220,255,0.3)', fly: '#d8ff7a',
      dust: 0xd8ffe0, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const out = [
      hazeLayer(P, BO.haze),
      ridgeLayer(P, BO.far),
      { d: 1.6, ext: WIDE, ppu: 260, draw: (ctx, X, Y) => {                   // 아침 안개 띠
        const g = ctx.createLinearGradient(0, Y(HOR + 0.14), 0, Y(HOR - 0.04));
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, P.mist); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, Y(HOR + 0.14), X(WIDE[1]), Y(HOR - 0.04) - Y(HOR + 0.14));
      } },
      { d: 1.45, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => teaHill(ctx, X, Y, S, P, BO.h1, 0.016) },
      { d: 1.2, ext: [-0.4, 0.85, HOR - 0.1, HOR + 0.34], ppu: 900, draw: (ctx, X, Y, S) => {   // 삼나무 줄(언덕 허리의 길을 따라)
        for (let x = -0.16; x < 0.58; x += 0.068) { const base = HOR - 0.02 + 0.05 * G(x, 0.25, 0.4); cedar(ctx, X, Y, S, P, x, base, 0.1 + 0.045 * G(x, 0.2, 0.3) + 0.012 * Math.sin(x * 40)); }
      } },
      { d: 1.05, ext: WIDE, ppu: 560, draw: (ctx, X, Y, S) => teaHill(ctx, X, Y, S, P, BO.h2, 0.02) },
      { d: 0.7, ext: WIDE, ppu: 560, draw: (ctx, X, Y, S) => teaHill(ctx, X, Y, S, P, BO.h3, 0.028) },
    ];
    if (P.night) out.push({ d: 0.45, ext: [-0.8, 0.8, HOR - 0.45, HOR + 0.1], ppu: 500, add: true, tick: (m, t, i) => { m.material.opacity = 0.55 + 0.45 * Math.sin(t * 1.7 + i); m.position.y = m.userData.y + Math.sin(t * 0.5) * 0.01; }, draw: (ctx, X, Y, S) => {   // 반딧불
      ctx.fillStyle = P.fly; ctx.shadowColor = P.fly; ctx.shadowBlur = S(0.02);
      for (let n = 0; n < 40; n++) { ctx.globalAlpha = 0.5 + rnd() * 0.5; disc(ctx, X, Y, S, -0.78 + rnd() * 1.56, HOR - 0.43 + rnd() * 0.5, 0.003 + rnd() * 0.003); ctx.fill(); }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    } });
    return out;
  },
};

// ───────────────────────── 구미: 누운 거인 같은 금오산 · 폭포 · 낙동강 다리 · 강변 억새 (UFO 지키기 평택→구미의 S 보상) ─────────────────────────
const GM = {
  haze: x => HOR + 0.05 + 0.1 * G(x, 0.9, 0.5) + 0.04 * G(x, -1.3, 0.4),
  far: x => HOR + 0.02 + 0.08 * G(x, 1.0, 0.4) + 0.06 * G(x, -1.4, 0.4) + 0.005 * Math.sin(x * 15),
  geum: x => HOR + 0.01 + 0.2 * G(x, -0.48, 0.12) + 0.27 * G(x, -0.2, 0.19) + 0.2 * G(x, 0.1, 0.15) + 0.08 * G(x, 0.38, 0.18) + 0.006 * Math.sin(x * 37),
  reed: x => HOR - 0.42 + 0.03 * Math.sin(x * 3 + 1) + 0.01 * Math.sin(x * 11),
};
const GB = { DK: HOR + 0.035 };
GB.lamps = () => Array.from({ length: 52 }, (_, i) => [-1.8 + i * 0.07, GB.DK + 0.05]);
const gumi = {
  glass: { sub: '낙동강 · 금오산 · 강다리', ring: 'GUMI·NAKDONG·GYEONGBUK·', coll: ['NAKDONG RIVER', 'COLLECTION'], seed: 5005 },
  pals: [
    { name: '노을 강변', seed: 68, frame: 0xf0e2ea, title: '#ffffff', sub: '#ffe9cf', ...SEA_DAY,
      sky: [[0, '#26206e'], [0.38, '#7a3ab0'], [0.62, '#ff6f8a'], [0.84, '#ffa95a'], [1, '#ffe0a0']],
      orb: { x: 0.3, y: HOR + 0.24, r: 0.08, color: '#fff0c8', g0: 'rgba(255,225,160,0.9)', g1: 'rgba(255,120,90,0)' },
      band: '#ffe6b0', cloud: '#ffbcc0', haze: ['#e0a0c0', '#b878a8'], far: ['#8a5aa0', '#563a80'], rim: '#ffd8e0',
      mtn: ['#5a3a78', '#2a1a48'], cliff: '#1a0c2a', fall: '#ffe8ff', land: ['#3a2058', '#1e0e38'], win: '#ffd98a', bridge: '#2a1450', lamp: '#ffe6a8',
      reed: ['#e8c09a', '#fff0d8'], reedGround: ['#6a3a5a', '#3a1a38'],
      seaFar: ['#ffb890', '#b06aa0'], wave: [['#ff9aa8', '#c8649e'], ['#b8609e', '#8448a0'], ['#7048a8', '#46348e'], ['#3e2e88', '#22185e']], crest: '#ffe2ec', glint: '#fff0c0',
      dust: 0xffe0c0, back: { paper: '#f4e8dc', ink: '#3a2440' } },
    { name: '강변 야경', night: true, seed: 99, frame: 0x262c46, title: '#ffe9a8', sub: '#c0e6ff', ...SEA_NIGHT,
      sky: [[0, '#03041a'], [0.5, '#0e1450'], [0.85, '#24307e'], [1, '#4a4aa0']],
      orb: { x: 0.36, y: 0.34, r: 0.07, color: '#f6f2d6', g0: 'rgba(210,200,255,0.5)', g1: 'rgba(140,120,255,0)' },
      band: '#b8a8ff', cloud: '#2a2a7c', haze: ['#33358f', '#1d1f62'], far: ['#1e2160', '#10123e'], rim: '#9f9cff',
      mtn: ['#1a1e50', '#0a0c28'], cliff: '#04061a', fall: '#c8d8ff', land: ['#0c0c30', '#060618'], win: '#ffe66b', bridge: '#141a52', lamp: '#ffe08a',
      lights: ['#ff5fa8', '#5fe6ff', '#ffe66b', '#9b7bff'], reed: ['#5a5a8a', '#c8c8f0'], reedGround: ['#14143a', '#08081e'],
      dust: 0xd0c8ff, back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const out = [
      hazeLayer(P, GM.haze),
      ridgeLayer(P, GM.far),
      seaBand(P, rnd),
      { d: 1.75, ext: WIDE, ppu: 440, draw: (ctx, X, Y, S) => {               // 금오산: 수평선 위로만(강을 가리지 않게)
        between(ctx, X, Y, WIDE[0], WIDE[1], GM.geum, () => HOR - 0.003); ctx.fillStyle = vg(ctx, Y, HOR + 0.3, HOR, P.mtn[0], P.mtn[1]); ctx.fill();
        ctx.save(); between(ctx, X, Y, WIDE[0], WIDE[1], GM.geum, () => HOR - 0.003); ctx.clip();
        ctx.strokeStyle = P.cliff; ctx.globalAlpha = 0.5;
        for (let x = -0.62; x < 0.3; x += 0.006 + rnd() * 0.006) { const top = GM.geum(x) - 0.01 - rnd() * 0.03; ctx.lineWidth = S(0.0012 + rnd() * 0.0015); ctx.beginPath(); ctx.moveTo(X(x), Y(top)); ctx.lineTo(X(x - 0.006), Y(top - 0.04 - rnd() * 0.08)); ctx.stroke(); }
        ctx.restore(); ctx.globalAlpha = 0.75;
        ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.004); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], GM.geum); ctx.stroke();
        const fx = -0.12, ft = GM.geum(fx) - 0.06;                             // 폭포
        ctx.globalAlpha = 0.9; ctx.strokeStyle = P.fall; ctx.lineWidth = S(0.004); ctx.beginPath(); ctx.moveTo(X(fx), Y(ft)); ctx.lineTo(X(fx + 0.002), Y(ft - 0.07)); ctx.stroke();
        ctx.globalAlpha = 1;
      } },
      { d: 1.6, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => {                // 강 건너 낮은 건물 · 불빛(오른쪽)
        for (let x = 0.28; x < 1.85;) {
          const w = 0.02 + rnd() * 0.03, h = 0.006 + rnd() * 0.022;
          ctx.fillStyle = P.land[0]; ctx.fillRect(X(x), Y(HOR + h), S(w), S(h + 0.003));
          for (let k = 0; k < 4; k++) { ctx.fillStyle = P.night && rnd() < 0.3 ? P.lights[(rnd() * P.lights.length) | 0] : P.win; ctx.globalAlpha = P.night ? 0.6 + rnd() * 0.4 : 0.35; ctx.fillRect(X(x + rnd() * w), Y(HOR + rnd() * h), S(0.003), S(0.003)); }
          ctx.globalAlpha = 1; x += w + 0.004 + rnd() * 0.02;
        }
      } },
      { d: 1.2, ext: WIDE, ppu: 560, draw: (ctx, X, Y, S) => {                // 낙동강 다리: 상판 · 교각 · 난간 · 가로등
        const DK = GB.DK, foot = HOR - 0.07;
        ctx.fillStyle = P.bridge;
        ctx.fillRect(X(WIDE[0]), Y(DK + 0.012), S(3.8), S(0.016));
        for (let x = -1.8; x < 1.85; x += 0.14) ctx.fillRect(X(x - 0.008), Y(DK), S(0.016), S(DK - foot));
        ctx.fillRect(X(WIDE[0]), Y(DK + 0.022), S(3.8), S(0.003));
        for (const [x, y] of GB.lamps()) {
          ctx.fillStyle = P.bridge; ctx.fillRect(X(x), Y(y), S(0.0025), S(y - DK - 0.012));
          ctx.fillStyle = P.lamp; ctx.globalAlpha = P.night ? 1 : 0.7; disc(ctx, X, Y, S, x + 0.001, y, 0.0035); ctx.fill(); ctx.globalAlpha = 1;
        }
      } },
      ...seaLayers(P, rnd, { boats: 0, near: false }),
      { d: 0.3, ext: WIDE, ppu: 480, draw: (ctx, X, Y, S) => {                // 강변 억새
        fillBelow(ctx, X, Y, WIDE, GM.reed, vg(ctx, Y, HOR - 0.4, HOR - 0.75, P.reedGround[0], P.reedGround[1]));
        ctx.lineCap = 'round';
        for (let x = WIDE[0]; x < WIDE[1]; x += 0.007 + rnd() * 0.014) {
          if (Math.abs(x) < 0.25 && rnd() < 0.6) continue;
          const b = GM.reed(x) - 0.004, h = 0.06 + rnd() * 0.14, lean = 0.015 + rnd() * 0.035;
          ctx.strokeStyle = P.reed[0]; ctx.lineWidth = S(0.0024); ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.moveTo(X(x), Y(b)); ctx.quadraticCurveTo(X(x + lean * 0.2), Y(b + h * 0.6), X(x + lean), Y(b + h)); ctx.stroke();
          ctx.fillStyle = P.reed[1]; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.ellipse(X(x + lean * 1.05), Y(b + h + 0.014), S(0.005), S(0.022), -0.5, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } },
    ];
    if (P.night) out.push({ d: 1.19, ext: [-1.0, 1.0, HOR - 0.1, HOR + 0.3], ppu: 300, add: true, tick: (m, t, i) => { m.material.opacity = 0.65 + 0.35 * Math.sin(t * 1.3 + i); }, draw: (ctx, X, Y, S) => {
      for (const [x, y] of GB.lamps()) {
        if (x < -1.0 || x > 1.0) continue;
        const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), S(0.03)); g.addColorStop(0, 'rgba(255,224,150,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(X(x - 0.03), Y(y + 0.03), S(0.06), S(0.06));
      }
    } });
    return out;
  },
};

export const DEEP_SPOTS = { hwaseong, chuam, kkotji, gyeongju, geoje, yeosu, boseong, gumi };
