// 3D 카드(최상위 등급)의 도시별 장면. 도시마다 색 두 벌(낮 · 밤)과 깊이별 판 목록 · 유리 인쇄 글자를 정한다.
// 속초는 앞 세션 시험작(lab/city-card-3d)의 장면을 그대로 옮겼다. 강릉 · 부산 · 전주는 같은 틀에 새로 그렸다.
// 그림은 확실히 아는 큰 모양만(바위 능선 · 누각 · 소나무 · 현수교 · 높은 건물 · 성당 · 한옥 지붕 · 초롱). 상호 · 브랜드 없음. 해 둘레에 빛살 없음.
// 깊이(유리에서 안쪽으로): 하늘 3.0 · 해/달 2.7 · 구름 2.4 · 먼 산 2.3 · 산 2.0 · 먼 바다 1.9 · … · 파도 0.9~0.32 · 새/별빛 0.22
import { rr } from './draw.js';
import { TAU, HOR, WIDE, G, smooth, vg, trace, fillBelow, poly, disc, pines, hanokRoof, pineTree,
  hazeLayer, ridgeLayer, hillsLayer, sidesLayer, seaBand, seaLayers } from './deep-world.js';
import { DEEP_SPOTS } from './deep-spots.js';
import { DEEP_CITIES2 } from './deep-cities2.js';

const NIGHT_BACK = { paper: '#0d0e13', ink: '#c9cddd', dark: true };

// ───────────────────────── 속초: 울산바위 · 항구 · 대관람차 · 등대 ─────────────────────────
// 앞 세션의 "해돋이 바다"는 해가 산 뒤에 있어(속초의 해는 바다에서 뜬다) 이름을 "노을 바다"로 바꿨다. 그림은 같다.
const BUMPS = [[-0.42, .15, .15], [-0.3, .24, .1], [-0.2, .19, .08], [-0.1, .29, .1], [0.02, .24, .08], [0.12, .31, .1], [0.24, .21, .09], [0.36, .26, .11], [0.5, .13, .16]];
const rock = x => HOR + 0.03 + 0.05 * (0.5 + 0.5 * Math.sin(x * 2.1 + 2)) + 0.012 * Math.sin(x * 9.1) + Math.max(0, ...BUMPS.map(([c, h, w]) => h * Math.pow(Math.max(0, 1 - Math.abs(x - c) / w), 0.85)));
const SK = {
  haze: x => HOR + 0.1 + 0.07 * Math.sin(x * 2.7 + 1) + 0.04 * Math.sin(x * 5.3) + 0.018 * Math.sin(x * 13),
  hills: x => HOR - 0.02 + 0.085 * Math.sin(x * 3.1 + 0.4) + 0.045 * Math.sin(x * 6.3 + 2) + 0.02 * Math.sin(x * 11 + 1),
  sides: x => HOR - 0.06 + 0.17 * G(x, -0.78, 0.3) + 0.14 * G(x, 0.9, 0.28) + 0.012 * Math.sin(x * 8),
};
const sokcho = {
  glass: { sub: '동해 · 울산바위 · 대관람차', ring: 'SOKCHO·EAST SEA·GANGWON·', coll: ['EAST SEA', 'COLLECTION'], seed: 4031 },
  pals: [
    { name: '노을 바다', seed: 31, frame: 0xeceaf4, title: '#ffffff', sub: '#fff1c9',
      sky: [[0, '#2b1680'], [0.35, '#a11fd0'], [0.62, '#ff4f9a'], [0.86, '#ff9a3d'], [1, '#ffd98a']],
      orb: { x: 0.13, y: 0.2, r: 0.19, color: '#fffbe8', g0: 'rgba(255,244,190,0.85)', g1: 'rgba(255,170,90,0)' },
      band: '#fff0c0', cloud: '#ffd9cc', haze: ['#ffb3c7', '#ff7fb5'], rim: '#ffffff', tree: '#6a23a8', side: ['#8a2fc2', '#4b1790'], win: '#ffd98a',
      bridge: '#ff3d7f', lhA: '#fff6ee', lhB: '#ff3d7f', boat: '#3a1670', hull: ['#fff6ee', '#ff3d7f', '#3a1670'],
      far: ['#ffe1cc', '#ff86ad'], mid: ['#d24fd6', '#7427ad'], land: '#4a1a8a', lights: ['#fff3b0', '#ffd0e8', '#b8f4ff'],
      wave: [['#3fe0d8', '#1aa7c9'], ['#22b4dc', '#1877c9'], ['#2478d6', '#2545ad'], ['#2a47b8', '#231d7d']], crest: '#d8fff6', dust: 0xfff2c0,
      back: { paper: '#f3ead6', ink: '#27324a' } },
    { name: '밤바다', night: true, seed: 77, frame: 0x2a2f45, title: '#ffe9a8', sub: '#bfe9ff',
      sky: [[0, '#04051a'], [0.45, '#0c1546'], [0.8, '#173a78'], [1, '#2b8aa0']],
      orb: { x: -0.2, y: 0.33, r: 0.13, color: '#f6f2d6', g0: 'rgba(200,225,255,0.55)', g1: 'rgba(120,170,255,0)' },
      band: '#7fe9ff', cloud: '#22327c', haze: ['#2f479a', '#1a2a66'], rim: '#8fc4ff', tree: '#0a0f30', side: ['#101848', '#080c28'], win: '#ffe66b',
      bridge: '#4f7dff', lhA: '#c9d3ff', lhB: '#ff5fa8', boat: '#05081c', hull: ['#1b2360', '#5fe6ff', '#05081c'],
      far: ['#3a56a8', '#1c2a66'], mid: ['#1a2460', '#0e143c'], land: '#080b24', lights: ['#ff5fa8', '#5fe6ff', '#ffe66b'],
      wave: [['#15407e', '#0f2c60'], ['#103068', '#0b214f'], ['#0c2456', '#08183e'], ['#0a1b48', '#050d2a']], crest: '#6fe9ff', dust: 0xbfe9ff,
      back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const base = HOR - 0.035, wc = [-0.2, HOR + 0.135, 0.125], lx = 0.27, lh = 0.2, lamp = [lx, base + lh * 0.95];
    return [
      hazeLayer(P, SK.haze),
      { d: 2.0, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => {               // 울산바위: 그늘진 면 · 바위 결 · 능선의 밝은 선
        fillBelow(ctx, X, Y, WIDE, rock, vg(ctx, Y, HOR + 0.36, HOR - 0.12, P.far[0], P.far[1]));
        ctx.save(); ctx.beginPath(); ctx.moveTo(X(WIDE[0]), Y(WIDE[2])); trace(ctx, X, Y, WIDE[0], WIDE[1], rock); ctx.lineTo(X(WIDE[1]), Y(WIDE[2])); ctx.closePath(); ctx.clip();
        ctx.fillStyle = P.far[1];
        for (const [c, , w] of BUMPS) { ctx.globalAlpha = 0.5; poly(ctx, X, Y, [[c, rock(c) + 0.01], [c + w * 0.85, HOR + 0.04], [c + w * 0.12, HOR + 0.02]]); ctx.fill(); }
        ctx.strokeStyle = P.far[1]; ctx.lineWidth = S(0.0035);
        for (const [c, h, w] of BUMPS) for (const s of [-0.75, -0.45, -0.2, 0.25, 0.55]) {
          ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(X(c + w * s * 0.25), Y(rock(c + w * s * 0.25) - 0.01)); ctx.lineTo(X(c + w * s), Y(HOR + 0.03 + h * 0.12)); ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = 0.85; ctx.strokeStyle = P.rim; ctx.lineWidth = S(0.004); ctx.beginPath(); trace(ctx, X, Y, WIDE[0], WIDE[1], rock); ctx.stroke(); ctx.globalAlpha = 1;
      } },
      hillsLayer(P, rnd, SK.hills),
      sidesLayer(P, rnd, SK.sides),
      { d: 1.15, ext: WIDE, ppu: 540, draw: (ctx, X, Y, S) => {              // 항구: 건물과 창 · 전망탑 · 아치 다리 · 방파제 · 등대
        for (let i = 0; i < 34; i++) {
          const x = -1.6 + rnd() * 3.2, w = 0.03 + rnd() * 0.055, h = 0.02 + rnd() * 0.06;
          ctx.globalAlpha = 1; ctx.fillStyle = P.land; ctx.fillRect(X(x), Y(base + h), S(w), S(h + 0.01));
          if (rnd() < 0.4) ctx.fillRect(X(x + w * 0.3), Y(base + h + 0.012), S(w * 0.25), S(0.012));
          ctx.fillStyle = P.win;
          for (let yy = base + 0.008; yy < base + h - 0.008; yy += 0.011) for (let xx = x + 0.006; xx < x + w - 0.008; xx += 0.01) { if (rnd() < (P.night ? 0.55 : 0.75)) { ctx.globalAlpha = P.night ? 0.5 + rnd() * 0.5 : 0.35; ctx.fillRect(X(xx), Y(yy + 0.005), S(0.005), S(0.005)); } }
        }
        ctx.globalAlpha = 1; ctx.fillStyle = P.land;
        ctx.fillRect(X(0.02), Y(base + 0.115), S(0.011), S(0.12));
        ctx.beginPath(); ctx.ellipse(X(0.0255), Y(base + 0.118), S(0.021), S(0.008), 0, 0, TAU); ctx.fill();
        ctx.fillRect(X(0.0245), Y(base + 0.15), S(0.002), S(0.035));
        const dk = base + 0.022;
        ctx.strokeStyle = P.bridge; ctx.lineWidth = S(0.006);
        ctx.beginPath(); ctx.moveTo(X(0.4), Y(dk)); ctx.lineTo(X(0.84), Y(dk)); ctx.stroke();
        const arch = x => dk + 0.062 * (1 - ((x - 0.62) / 0.15) ** 2);
        ctx.beginPath(); for (let x = 0.47; x <= 0.7701; x += 0.005) ctx.lineTo(X(x), Y(arch(x))); ctx.stroke();
        ctx.lineWidth = S(0.002); for (let x = 0.49; x < 0.76; x += 0.02) { ctx.beginPath(); ctx.moveTo(X(x), Y(dk)); ctx.lineTo(X(x), Y(arch(x))); ctx.stroke(); }
        ctx.fillStyle = P.land; for (const x of [0.47, 0.77]) ctx.fillRect(X(x - 0.006), Y(dk), S(0.012), S(0.03));
        fillBelow(ctx, X, Y, WIDE, x => base + 0.008 * Math.sin(x * 9), P.land);
        for (let x = 0.2; x < 1.25; x += 0.014) { poly(ctx, X, Y, [[x, base], [x + 0.007, base + 0.009 + rnd() * 0.005], [x + 0.014, base]]); ctx.fill(); }
        ctx.strokeStyle = P.land; ctx.lineWidth = S(0.008);                  // 대관람차 다리
        ctx.beginPath(); ctx.moveTo(X(wc[0] - 0.075), Y(base)); ctx.lineTo(X(wc[0]), Y(wc[1])); ctx.lineTo(X(wc[0] + 0.075), Y(base)); ctx.stroke();
        ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.moveTo(X(wc[0] - 0.05), Y(base + 0.055)); ctx.lineTo(X(wc[0] + 0.05), Y(base + 0.055)); ctx.moveTo(X(wc[0] - 0.025), Y(base + 0.11)); ctx.lineTo(X(wc[0] + 0.025), Y(base + 0.11)); ctx.stroke();
        const tower = (x, h, wB, wT) => {                                    // 등대(줄무늬 몸통 · 난간 · 등실 · 지붕)
          ctx.save(); poly(ctx, X, Y, [[x - wB, base], [x - wT, base + h * 0.74], [x + wT, base + h * 0.74], [x + wB, base]]); ctx.fillStyle = P.lhA; ctx.fill(); ctx.clip();
          ctx.fillStyle = P.lhB; for (const k of [0.12, 0.42]) ctx.fillRect(X(x - wB), Y(base + h * (k + 0.16)), S(wB * 2), S(h * 0.16));
          ctx.fillStyle = 'rgba(0,0,30,0.22)'; ctx.fillRect(X(x + wT * 0.2), Y(base + h), S(wB), S(h));
          ctx.restore();
          ctx.fillStyle = P.land; ctx.fillRect(X(x - wB * 1.05), Y(base + h * 0.79), S(wB * 2.1), S(0.007));
          ctx.fillRect(X(x - wT * 0.9), Y(base + h * 0.93), S(wT * 1.8), S(h * 0.15));
          poly(ctx, X, Y, [[x - wT * 1.2, base + h * 0.93], [x, base + h * 1.02], [x + wT * 1.2, base + h * 0.93]]); ctx.fill();
          ctx.fillStyle = P.lights[0]; ctx.shadowColor = P.lights[0]; ctx.shadowBlur = S(P.night ? 0.04 : 0.012);
          ctx.fillRect(X(x - wT * 0.55), Y(base + h * 0.905), S(wT * 1.1), S(h * 0.085)); ctx.shadowBlur = 0;
        };
        tower(lx, lh, 0.026, 0.016); tower(0.98, 0.1, 0.014, 0.009);
        if (P.night) { for (let i = 0; i < 16; i++) { ctx.fillStyle = P.lights[i % 3]; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = S(0.012); disc(ctx, X, Y, S, 0.41 + i * 0.028, dk + 0.006, 0.0035); ctx.fill(); } ctx.shadowBlur = 0; }
      } },
      { d: 1.15, ext: [wc[0] - 0.16, wc[0] + 0.16, wc[1] - 0.16, wc[1] + 0.16], ppu: 1400, tick: (m, t) => { m.rotation.z = -t * 0.12; }, draw: (ctx, X, Y, S) => {   // 대관람차 바퀴(따로 돈다)
        const [cx, cy, r] = wc; ctx.strokeStyle = P.land;
        ctx.lineWidth = S(0.007); disc(ctx, X, Y, S, cx, cy, r); ctx.stroke();
        ctx.lineWidth = S(0.003); disc(ctx, X, Y, S, cx, cy, r * 0.84); ctx.stroke(); disc(ctx, X, Y, S, cx, cy, r * 0.3); ctx.stroke();
        ctx.lineWidth = S(0.002); ctx.beginPath();
        for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, r2 = i % 2 ? r * 0.84 : r; ctx.lineTo(X(cx + Math.cos(a) * r2), Y(cy + Math.sin(a) * r2)); }
        ctx.stroke();
        ctx.lineWidth = S(0.0026);
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; ctx.beginPath(); ctx.moveTo(X(cx), Y(cy)); ctx.lineTo(X(cx + Math.cos(a) * r), Y(cy + Math.sin(a) * r)); ctx.stroke(); }
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * TAU, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          ctx.fillStyle = P.land; disc(ctx, X, Y, S, x, y, 0.0145); ctx.fill();
          ctx.fillStyle = P.lights[i % P.lights.length]; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = P.night ? S(0.02) : 0;
          disc(ctx, X, Y, S, x, y, 0.0105); ctx.fill(); ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(255,255,255,0.75)'; disc(ctx, X, Y, S, x - 0.003, y + 0.003, 0.0035); ctx.fill();
        }
        ctx.fillStyle = P.land; disc(ctx, X, Y, S, cx, cy, 0.016); ctx.fill();
        ctx.fillStyle = P.lights[0]; disc(ctx, X, Y, S, cx, cy, 0.007); ctx.fill();
      } },
      { d: 1.14, ext: [lamp[0] - 0.13, lamp[0] + 0.13, lamp[1] - 0.13, lamp[1] + 0.13], ppu: 300, add: true, tick: (m, t, i) => { m.material.opacity = 0.55 + 0.45 * Math.sin(t * 1.6 + i); }, draw: (ctx, X, Y, S) => {   // 등대 불빛
        const g = ctx.createRadialGradient(X(lamp[0]), Y(lamp[1]), 0, X(lamp[0]), Y(lamp[1]), S(0.13));
        g.addColorStop(0, 'rgba(255,240,170,0.95)'); g.addColorStop(0.25, 'rgba(255,225,140,0.4)'); g.addColorStop(1, 'rgba(255,220,130,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, S(0.26), S(0.26));
      } },
      ...seaLayers(P, rnd, { near: 'fishing', bx: 0.26 }),
    ];
  },
};

// ───────────────────────── 강릉: 동해 해돋이 · 언덕 위 누각 · 소나무 숲 ─────────────────────────
// 왼쪽은 땅(먼 산 · 누각이 선 언덕 · 바닷가 소나무 숲), 오른쪽은 트인 바다. 해 · 달은 바다 위에 뜬다(동해안이라 방향이 맞다).
const GN = {
  haze: x => HOR - 0.04 + 0.16 * G(x, -0.35, 0.4) + 0.2 * G(x, -1.2, 0.5) + 0.012 * Math.sin(x * 13),
  far: x => HOR - 0.05 + 0.22 * G(x, -0.55, 0.35) + 0.12 * G(x, -0.15, 0.2) + 0.25 * G(x, -1.3, 0.45) + 0.01 * Math.sin(x * 9.3),
  hill: x => HOR - 0.14 + 0.22 * G(x, -0.22, 0.2) + 0.16 * G(x, -0.75, 0.35) + 0.008 * Math.sin(x * 14),
  shore: x => HOR - 0.1 + 0.04 * (1 - smooth(-0.1, 0.25, x)) + 0.004 * Math.sin(x * 21),
};
// 누각 실루엣: 아래 기둥 · 마루 · 난간 · 위 기둥 · 팔작지붕. u = 크기 단위
function pavilion(ctx, X, Y, S, P, cx, ground, u) {
  const span = 270 * u, deck = ground + 40 * u, eave = deck + 84 * u, xs = Array.from({ length: 6 }, (_, i) => cx - span / 2 + i * span / 5);
  if (P.pavLight) { ctx.fillStyle = P.pavLight; ctx.shadowColor = P.pavLight; ctx.shadowBlur = S(0.02); ctx.fillRect(X(cx - span / 2), Y(eave), S(span), S(eave - deck)); ctx.shadowBlur = 0; }
  ctx.fillStyle = ctx.strokeStyle = P.pav;
  for (const x of xs) ctx.fillRect(X(x - 2.5 * u), Y(deck), S(5 * u), S(deck - ground));
  ctx.fillRect(X(cx - span / 2 - 16 * u), Y(deck), S(span + 32 * u), S(8 * u));
  ctx.lineWidth = S(3 * u); ctx.beginPath(); ctx.moveTo(X(cx - span / 2 - 12 * u), Y(deck + 24 * u)); ctx.lineTo(X(cx + span / 2 + 12 * u), Y(deck + 24 * u)); ctx.stroke();
  for (let x = cx - span / 2 - 6 * u; x <= cx + span / 2 + 6 * u; x += 12 * u) ctx.fillRect(X(x - u), Y(deck + 24 * u), S(2 * u), S(24 * u));
  for (const x of xs) ctx.fillRect(X(x - 2.5 * u), Y(eave), S(5 * u), S(eave - deck));
  ctx.fillRect(X(xs[0] - 8 * u), Y(eave - 8 * u), S(span + 16 * u), S(5 * u));
  hanokRoof(ctx, X, Y, S, cx, eave, span + 160 * u, 112 * u, P.pav, P.tile);
}
const gangneung = {
  glass: { sub: '동해 · 경포대 · 소나무', ring: 'GANGNEUNG·EAST SEA·GANGWON·', coll: ['EAST SEA', 'COLLECTION'], seed: 4122 },
  pals: [
    { name: '해돋이 바다', seed: 41, frame: 0xeae6f6, title: '#ffffff', sub: '#fff1d6', reflect: true, glint: '#fff4d0',
      sky: [[0, '#1f2a78'], [0.38, '#6a46c0'], [0.66, '#ff8db0'], [0.86, '#ffbe8a'], [1, '#fff0c4']],
      orb: { x: 0.2, y: 0.03, r: 0.1, color: '#fffbe8', g0: 'rgba(255,240,200,0.9)', g1: 'rgba(255,170,120,0)' },
      band: '#fff0c8', cloud: '#ffd6dc', haze: ['#c9a8ea', '#9c80d8'], far: ['#8a72cf', '#5442a2'], rim: '#ffe9f2',
      mid: ['#3d6f86', '#22405e'], tree: '#1b3150', pav: '#1d2346', tile: '#4a5288', trunk: '#2a2440', leaf: ['#2f6a6a', '#173e48'],
      seaFar: ['#ffd2c4', '#7fcfe0'], wave: [['#6fdcd8', '#33aecb'], ['#38aed6', '#2a82c6'], ['#2b7cd0', '#2a4fae'], ['#2a4aae', '#211f7a']], crest: '#e6fffb',
      boat: '#2a2a66', hull: ['#fff6ee', '#ff6f8f', '#2a2a66'], lights: ['#fff3b0', '#ffd0e8', '#b8f4ff'], lhB: '#ff6f8f', dust: 0xfff2c8,
      back: { paper: '#f2ead8', ink: '#2a3150' } },
    { name: '달밤 바다', night: true, seed: 83, frame: 0x283048, title: '#fff0b8', sub: '#c4ecff', reflect: true, glint: '#fdf6c8',
      sky: [[0, '#03061a'], [0.5, '#0b1a4c'], [0.85, '#1a3f7c'], [1, '#3a86a6']],
      orb: { x: 0.2, y: 0.3, r: 0.09, color: '#f6f2d6', g0: 'rgba(200,225,255,0.55)', g1: 'rgba(120,170,255,0)' },
      band: '#8fe6ff', cloud: '#22327c', haze: ['#2f4a9c', '#1a2b68'], far: ['#22357c', '#121c50'], rim: '#8fc4ff',
      mid: ['#13204e', '#0a1236'], tree: '#060a26', pav: '#050820', pavLight: '#ffcf7a', tile: '#1a2350', trunk: '#050820', leaf: ['#0f1c44', '#060c28'],
      seaFar: ['#3a6a9a', '#123060'], wave: [['#15407e', '#0f2c60'], ['#103068', '#0b214f'], ['#0c2456', '#08183e'], ['#0a1b48', '#050d2a']], crest: '#7fe9ff',
      boat: '#05081c', hull: ['#1b2360', '#5fe6ff', '#05081c'], lights: ['#ffe66b', '#ff5fa8', '#5fe6ff'], lhB: '#ff5fa8', dust: 0xbfe9ff,
      back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const px = -0.22, pg = GN.hill(px) - 0.004, u = 0.00056, lampY = pg + 0.045;
    const out = [
      hazeLayer(P, GN.haze),
      ridgeLayer(P, GN.far),
      seaBand(P, rnd),
      hillsLayer(P, rnd, GN.hill),
      { d: 1.45, ext: [px - 0.2, px + 0.2, pg - 0.05, pg + 0.2], ppu: 1300, draw: (ctx, X, Y, S) => pavilion(ctx, X, Y, S, P, px, pg, u) },
      { d: 1.2, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {               // 바닷가 소나무 숲
        fillBelow(ctx, X, Y, WIDE, GN.shore, P.mid[1]);
        for (let x = WIDE[0]; x < 0.12; x += 0.03 + rnd() * 0.035) pineTree(ctx, X, Y, S, x, GN.shore(x) - 0.004, 0.05 + rnd() * 0.06, (rnd() - 0.5) * 1.2, rnd, P.trunk, P.leaf);
      } },
      { d: 0.8, ext: [-0.85, -0.05, -0.5, 0.35], ppu: 900, tick: (m, t, i) => { m.rotation.z = Math.sin(t * 0.6 + i) * 0.006; }, draw: (ctx, X, Y, S) => {   // 가까운 소나무 두 그루
        pineTree(ctx, X, Y, S, -0.6, HOR - 0.26, 0.42, 0.5, rnd, P.trunk, P.leaf);
        pineTree(ctx, X, Y, S, -0.44, HOR - 0.28, 0.3, -0.35, rnd, P.trunk, P.leaf);
      } },
      ...seaLayers(P, rnd, { boats: 6, near: 'fishing', bx: 0.25 }),
    ];
    if (P.night) out.push({ d: 1.44, ext: [px - 0.16, px + 0.16, lampY - 0.16, lampY + 0.16], ppu: 300, add: true, tick: (m, t, i) => { m.material.opacity = 0.6 + 0.4 * Math.sin(t * 1.2 + i); }, draw: (ctx, X, Y, S) => {   // 누각 등불
      const g = ctx.createRadialGradient(X(px), Y(lampY), 0, X(px), Y(lampY), S(0.16));
      g.addColorStop(0, 'rgba(255,220,150,0.8)'); g.addColorStop(0.3, 'rgba(255,200,120,0.3)'); g.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S(0.32), S(0.32));
    } });
    return out;
  },
};

// ───────────────────────── 부산: 바다를 가로지르는 현수교 · 바닷가 높은 건물 · 요트 ─────────────────────────
const BS = {
  haze: x => HOR + 0.02 + 0.1 * G(x, -1.0, 0.5) + 0.16 * G(x, 0.9, 0.55) + 0.05 * G(x, 0.2, 0.3) + 0.012 * Math.sin(x * 11),
  far: x => HOR - 0.03 + 0.17 * G(x, 0.75, 0.35) + 0.1 * G(x, 1.35, 0.3) + 0.09 * G(x, -0.95, 0.35) + 0.008 * Math.sin(x * 13),
};
const BR = { T1: -0.22, T2: 0.26, TOP: HOR + 0.25, DK: HOR + 0.006, DK2: HOR - 0.016, A1: -0.8, A2: 0.84 };
BR.mid = (BR.T1 + BR.T2) / 2; BR.half = (BR.T2 - BR.T1) / 2;
BR.main = x => BR.DK + 0.016 + (BR.TOP - 0.006 - BR.DK - 0.016) * ((x - BR.mid) / BR.half) ** 2;
BR.side = (x, tx, ax) => { const t = (x - tx) / (ax - tx); return BR.TOP - 0.006 - (BR.TOP - 0.006 - BR.DK - 0.004) * (t * 0.7 + t * t * 0.3); };
BR.cablePts = () => {                                                       // 케이블 위 불빛 자리
  const pts = [];
  for (let x = BR.T1 + 0.03; x < BR.T2 - 0.02; x += 0.03) pts.push([x, BR.main(x)]);
  for (let x = BR.T1 - 0.03; x > BR.A1; x -= 0.04) pts.push([x, BR.side(x, BR.T1, BR.A1)]);
  for (let x = BR.T2 + 0.03; x < BR.A2; x += 0.04) pts.push([x, BR.side(x, BR.T2, BR.A2)]);
  for (const tx of [BR.T1, BR.T2]) pts.push([tx, BR.TOP + 0.012]);
  return pts;
};
function skyline(ctx, X, Y, S, P, rnd, x0, x1, base, tallAt, tall) {       // 일반 높은 건물 실루엣(특정 건물 아님)
  let x = x0;
  while (x < x1) {
    const w = 0.025 + rnd() * 0.035, boost = 1 + tall * G(x, tallAt, 0.25), h = (0.03 + rnd() * 0.05) * boost;
    ctx.globalAlpha = 1; ctx.fillStyle = P.land; ctx.fillRect(X(x), Y(base + h), S(w), S(h + 0.01));
    const cap = rnd();
    if (cap < 0.25) poly(ctx, X, Y, [[x, base + h], [x + w, base + h], [x + w, base + h + w * 0.5]]), ctx.fill();
    else if (cap < 0.45) ctx.fillRect(X(x + w * 0.45), Y(base + h + 0.025), S(0.002), S(0.025));
    for (let yy = base + 0.006; yy < base + h - 0.006; yy += 0.008) for (let xx = x + 0.004; xx < x + w - 0.005; xx += 0.007) {
      if (rnd() < (P.night ? 0.5 : 0.35)) { ctx.fillStyle = P.night && rnd() < 0.25 ? P.lights[(rnd() * P.lights.length) | 0] : P.win; ctx.globalAlpha = P.night ? 0.55 + rnd() * 0.45 : 0.3; ctx.fillRect(X(xx), Y(yy + 0.004), S(0.0035), S(0.004)); }
    }
    x += w + 0.004 + rnd() * 0.012;
  }
  ctx.globalAlpha = 1; ctx.fillStyle = P.land; ctx.fillRect(X(x0 - 0.02), Y(base + 0.004), S(x1 - x0 + 0.04), S(0.016));
}
const busan = {
  glass: { sub: '남해 · 광안대교 · 요트', ring: 'BUSAN·SOUTH COAST·GWANGAN·', coll: ['SOUTH COAST', 'COLLECTION'], seed: 4553 },
  pals: [
    { name: '해질녘 바다', seed: 52, frame: 0xf0e4ee, title: '#ffffff', sub: '#ffe9cf', reflect: true, glint: '#fff0c0',
      sky: [[0, '#2a1670'], [0.36, '#8a2cc0'], [0.62, '#ff5590'], [0.84, '#ff9a48'], [1, '#ffd682']],
      orb: { x: 0.02, y: 0.2, r: 0.11, color: '#fff6dc', g0: 'rgba(255,236,180,0.85)', g1: 'rgba(255,140,90,0)' },
      band: '#fff0c0', cloud: '#ffc9d2', haze: ['#e09ad0', '#b46ac0'], far: ['#9a4cb8', '#5e2a8e'], rim: '#ffd9ec',
      land: '#3b1a6c', win: '#ffd98a', bridge: '#2e1258', cable: '#ffe6a8',
      seaFar: ['#ffb3a6', '#c56ac0'], wave: [['#ff8fb6', '#c75bb8'], ['#b45bc8', '#7a45bf'], ['#6a48c4', '#40339e'], ['#3a2f98', '#221a6a']], crest: '#ffe3f0',
      boat: '#2e1258', hull: ['#fff6ee', '#ff3d7f', '#2e1258'], sail: '#fff6ee', lights: ['#fff3b0', '#ffd0e8', '#b8f4ff'], lhB: '#ff3d7f', dust: 0xffe6c8,
      back: { paper: '#f4e9dc', ink: '#33284a' } },
    { name: '밤바다', night: true, seed: 97, frame: 0x262c46, title: '#ffe9a8', sub: '#c0e6ff', reflect: true, glint: '#fdf6c8',
      sky: [[0, '#05041a'], [0.5, '#130f4a'], [0.85, '#2a2a80'], [1, '#5a4aa8']],
      orb: { x: -0.28, y: 0.36, r: 0.07, color: '#f6f2d6', g0: 'rgba(210,200,255,0.5)', g1: 'rgba(140,120,255,0)' },
      band: '#b8a8ff', cloud: '#2a2a7c', haze: ['#33358f', '#1d1f62'], far: ['#1e2160', '#10123e'], rim: '#9f9cff',
      land: '#070722', win: '#ffe66b', bridge: '#141a52', cable: '#ffffff',
      seaFar: ['#4a4aa8', '#16185a'], wave: [['#1a2a80', '#121e62'], ['#142266', '#0e1850'], ['#0e1a56', '#0a123e'], ['#0b1448', '#050a2a']], crest: '#a8b8ff',
      boat: '#05061c', hull: ['#1b2360', '#ff5fa8', '#05061c'], sail: '#c9d3ff', lights: ['#ff5fa8', '#5fe6ff', '#ffe66b', '#9b7bff'], lhB: '#ff5fa8', dust: 0xd0c8ff,
      back: NIGHT_BACK },
  ],
  layers: (P, rnd) => [
    hazeLayer(P, BS.haze),
    ridgeLayer(P, BS.far),
    seaBand(P, rnd),
    { d: 1.6, ext: WIDE, ppu: 520, draw: (ctx, X, Y, S) => {                 // 바닷가 높은 건물(오른쪽 바닷가에 높게 · 왼쪽은 낮게)
      skyline(ctx, X, Y, S, P, rnd, -1.85, -0.38, HOR - 0.012, -1.0, 0.4);
      skyline(ctx, X, Y, S, P, rnd, 0.06, 1.85, HOR - 0.012, 0.45, 2.6);
    } },
    { d: 1.2, ext: WIDE, ppu: 560, draw: (ctx, X, Y, S) => {                 // 현수교: 교각 · 2층 상판 · 트러스 · 행어 · 주케이블 · 주탑
      const { T1, T2, TOP, DK, DK2, A1, A2 } = BR, foot = HOR - 0.08;
      ctx.fillStyle = ctx.strokeStyle = P.bridge;
      for (let x = -1.84; x < 1.9; x += 0.16) if (Math.abs(x - T1) > 0.05 && Math.abs(x - T2) > 0.05) ctx.fillRect(X(x - 0.005), Y(DK2), S(0.01), S(DK2 - foot));
      ctx.fillRect(X(WIDE[0]), Y(DK + 0.004), S(3.8), S(0.008));
      ctx.fillRect(X(WIDE[0]), Y(DK2 + 0.003), S(3.8), S(0.006));
      ctx.lineWidth = S(0.0018); ctx.beginPath(); for (let x = WIDE[0], k = 0; x <= WIDE[1]; x += 0.011, k++) ctx.lineTo(X(x), Y(k % 2 ? DK2 : DK)); ctx.stroke();
      ctx.lineWidth = S(0.0013);
      for (let x = T1 + 0.015; x < T2 - 0.008; x += 0.015) { ctx.beginPath(); ctx.moveTo(X(x), Y(BR.main(x))); ctx.lineTo(X(x), Y(DK)); ctx.stroke(); }
      for (let x = T1 - 0.015; x > A1; x -= 0.015) { ctx.beginPath(); ctx.moveTo(X(x), Y(BR.side(x, T1, A1))); ctx.lineTo(X(x), Y(DK)); ctx.stroke(); }
      for (let x = T2 + 0.015; x < A2; x += 0.015) { ctx.beginPath(); ctx.moveTo(X(x), Y(BR.side(x, T2, A2))); ctx.lineTo(X(x), Y(DK)); ctx.stroke(); }
      ctx.lineWidth = S(0.004);
      ctx.beginPath(); trace(ctx, X, Y, T1, T2, BR.main); ctx.stroke();
      ctx.beginPath(); trace(ctx, X, Y, A1, T1, x => BR.side(x, T1, A1)); ctx.stroke();
      ctx.beginPath(); trace(ctx, X, Y, T2, A2, x => BR.side(x, T2, A2)); ctx.stroke();
      for (const tx of [T1, T2]) {
        ctx.fillRect(X(tx - 0.013), Y(TOP), S(0.008), S(TOP - foot)); ctx.fillRect(X(tx + 0.005), Y(TOP), S(0.008), S(TOP - foot));
        for (const y of [TOP, TOP - 0.1, DK - 0.03]) ctx.fillRect(X(tx - 0.015), Y(y), S(0.03), S(0.007));
      }
      for (const [x, y] of BR.cablePts()) {                                 // 케이블 불빛(작은 점)
        ctx.fillStyle = P.night ? P.lights[Math.abs(Math.round(x * 33)) % P.lights.length] : P.cable;
        ctx.globalAlpha = P.night ? 1 : 0.8; disc(ctx, X, Y, S, x, y, 0.0032); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } },
    { d: 1.19, ext: [-1.0, 1.0, HOR - 0.1, HOR + 0.4], ppu: 300, add: true, tick: (m, t, i) => { m.material.opacity = (P.night ? 0.65 : 0.3) + (P.night ? 0.35 : 0.2) * Math.sin(t * 1.3 + i); }, draw: (ctx, X, Y, S) => {   // 케이블 불빛 번짐(숨 쉬듯)
      for (const [x, y] of BR.cablePts()) {
        if (x < -1.0 || x > 1.0) continue;
        const col = P.night ? P.lights[Math.abs(Math.round(x * 33)) % P.lights.length] : P.cable, g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), S(0.03));
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.globalAlpha = 0.7; ctx.fillRect(X(x - 0.03), Y(y + 0.03), S(0.06), S(0.06));
      }
      ctx.globalAlpha = 1;
    } },
    ...seaLayers(P, rnd, { boats: 8, fleet: 'yacht', near: 'yacht', bx: 0.24 }),
  ],
};

// ───────────────────────── 전주: 한옥 지붕이 겹겹이 · 성당의 둥근 탑 · 청사초롱 ─────────────────────────
// 바다 대신 지붕 줄 네 겹이 깊이를 만든다(가까울수록 크고 아래). 밤에는 창호지에 불이 켜진다.
const JJ = {
  haze: x => HOR + 0.05 + 0.1 * G(x, 0.15, 0.5) + 0.05 * G(x, -0.7, 0.4) + 0.012 * Math.sin(x * 11),
  far: x => HOR + 0.13 * G(x, 0.3, 0.3) + 0.07 * G(x, -0.35, 0.3) + 0.01 * Math.sin(x * 9),
  hills: x => HOR - 0.02 + 0.05 * Math.sin(x * 3.1 + 0.4) + 0.03 * Math.sin(x * 6.3 + 2) + 0.012 * Math.sin(x * 11 + 1),
};
function house(ctx, X, Y, S, P, rnd, cx, ground, w, h) {                     // 한옥 한 채: 기단 · 벽 · 창호 · 기둥 · 지붕
  const eave = ground + h * 0.52, bw = w * 0.62, n = 4, pw = bw * 0.035;
  ctx.fillStyle = P.wall; ctx.fillRect(X(cx - bw / 2), Y(eave), S(bw), S(eave - ground));
  for (let i = 0; i < n; i++) {
    const x0 = cx - bw / 2 + i * bw / n + bw / n * 0.14, ww = bw / n * 0.72, ya = eave - h * 0.07, yb = ground + h * 0.09, on = rnd() < (P.night ? 0.72 : 0.9);
    ctx.fillStyle = on ? P.paper : P.wood; ctx.globalAlpha = on ? 1 : 0.75;
    if (P.night && on) { ctx.shadowColor = P.paper; ctx.shadowBlur = S(0.018); }
    ctx.fillRect(X(x0), Y(ya), S(ww), S(ya - yb)); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    ctx.strokeStyle = P.wood; ctx.lineWidth = S(Math.max(0.0011, w * 0.004));          // 문살
    ctx.beginPath();
    for (let k = 1; k < 3; k++) { ctx.moveTo(X(x0 + ww * k / 3), Y(ya)); ctx.lineTo(X(x0 + ww * k / 3), Y(yb)); }
    for (let k = 1; k < 4; k++) { ctx.moveTo(X(x0), Y(ya - (ya - yb) * k / 4)); ctx.lineTo(X(x0 + ww), Y(ya - (ya - yb) * k / 4)); }
    ctx.stroke();
  }
  ctx.fillStyle = P.wood; for (let i = 0; i <= n; i++) ctx.fillRect(X(cx - bw / 2 + i * bw / n - pw / 2), Y(eave), S(pw), S(eave - ground));
  ctx.fillStyle = P.stone; ctx.fillRect(X(cx - bw / 2 - w * 0.03), Y(ground + h * 0.05), S(bw + w * 0.06), S(h * 0.08));
  hanokRoof(ctx, X, Y, S, cx, eave, w, h * 0.5, P.roof, P.tile);
}
function cathedral(ctx, X, Y, S, P, cx, base, u) {                           // 성당: 가운데 큰 탑 · 양옆 작은 탑에 둥근 지붕 · 아치 창 · 장미창
  const win = P.night ? 0.95 : 0.55;
  const arch = (x, top, w, h) => { ctx.beginPath(); ctx.moveTo(X(x - w / 2), Y(top - h)); ctx.lineTo(X(x - w / 2), Y(top)); ctx.arc(X(x), Y(top), S(w / 2), Math.PI, TAU); ctx.lineTo(X(x + w / 2), Y(top - h)); ctx.closePath(); };
  const tower = (x, w, top, dh, big) => {
    ctx.fillStyle = P.cath;
    ctx.fillRect(X(x - w / 2), Y(top), S(w), S(top - base));
    ctx.fillRect(X(x - w / 2 - 4 * u), Y(top + 3 * u), S(w + 8 * u), S(6 * u));
    ctx.beginPath(); ctx.ellipse(X(x), Y(top + 3 * u), S(w * 0.46), S(dh), 0, Math.PI, TAU); ctx.fill();
    const ly = top + 3 * u + dh, ch = (big ? 30 : 18) * u;
    ctx.fillRect(X(x - 1.6 * u), Y(ly + ch), S(3.2 * u), S(ch));
    ctx.fillRect(X(x - (big ? 8 : 5) * u), Y(ly + ch * 0.72), S((big ? 16 : 10) * u), S(3 * u));
    ctx.fillStyle = P.cathWin; ctx.globalAlpha = win;
    if (P.night) { ctx.shadowColor = P.cathWin; ctx.shadowBlur = S(0.012); }
    for (const dx of big ? [-w * 0.2, w * 0.2] : [0]) { arch(x + dx, top - (big ? 96 : 40) * u, w * 0.22, 46 * u); ctx.fill(); }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  };
  ctx.fillStyle = P.cath; ctx.fillRect(X(cx - 96 * u), Y(base + 128 * u), S(192 * u), S(128 * u));
  tower(cx - 96 * u, 44 * u, base + 190 * u, 26 * u, false);
  tower(cx + 96 * u, 44 * u, base + 190 * u, 26 * u, false);
  tower(cx, 70 * u, base + 262 * u, 44 * u, true);
  ctx.fillStyle = P.cathWin; ctx.globalAlpha = win; if (P.night) { ctx.shadowColor = P.cathWin; ctx.shadowBlur = S(0.02); }
  disc(ctx, X, Y, S, cx, base + 214 * u, 14 * u); ctx.fill();
  arch(cx, base + 34 * u, 32 * u, 34 * u); ctx.fill();
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
}
function lantern(ctx, X, Y, S, P, x, top) {                                 // 청사초롱: 붉은 몸 위아래에 푸른 띠
  const w = 0.034, h = 0.05, y0 = top - 0.014;
  ctx.strokeStyle = P.cord; ctx.lineWidth = S(0.0016); ctx.beginPath(); ctx.moveTo(X(x), Y(top)); ctx.lineTo(X(x), Y(y0)); ctx.stroke();
  if (P.night) { const g = ctx.createRadialGradient(X(x), Y(y0 - h / 2), 0, X(x), Y(y0 - h / 2), S(0.07)); g.addColorStop(0, 'rgba(255,170,120,0.55)'); g.addColorStop(1, 'rgba(255,140,100,0)'); ctx.fillStyle = g; ctx.fillRect(X(x - 0.07), Y(y0 - h / 2 + 0.07), S(0.14), S(0.14)); }
  ctx.save(); rr(ctx, X(x - w / 2), Y(y0), S(w), S(h), S(0.01)); ctx.clip();
  ctx.fillStyle = P.lanternR; ctx.fillRect(X(x - w / 2), Y(y0), S(w), S(h));
  ctx.fillStyle = P.lanternB; ctx.fillRect(X(x - w / 2), Y(y0), S(w), S(h * 0.22)); ctx.fillRect(X(x - w / 2), Y(y0 - h * 0.78), S(w), S(h * 0.22));
  ctx.fillStyle = 'rgba(255,240,200,0.35)'; ctx.fillRect(X(x - w * 0.18), Y(y0), S(w * 0.16), S(h));
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = S(0.0012); for (const k of [-0.3, 0.3]) { ctx.beginPath(); ctx.moveTo(X(x + w * k), Y(y0)); ctx.lineTo(X(x + w * k), Y(y0 - h)); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = P.cord; ctx.fillRect(X(x - w * 0.32), Y(y0 + 0.004), S(w * 0.64), S(0.005)); ctx.fillRect(X(x - w * 0.32), Y(y0 - h + 0.001), S(w * 0.64), S(0.005));
  ctx.strokeStyle = P.lanternR; ctx.lineWidth = S(0.002); ctx.beginPath(); ctx.moveTo(X(x), Y(y0 - h)); ctx.lineTo(X(x), Y(y0 - h - 0.022)); ctx.stroke();
}
const jeonju = {
  glass: { sub: '한옥마을 · 성당 · 청사초롱', ring: 'JEONJU·HANOK VILLAGE·JEONBUK·', coll: ['HANOK ROAD', 'COLLECTION'], seed: 4974 },
  pals: [
    { name: '노을 한옥', seed: 63, frame: 0xf2e8dc, title: '#ffffff', sub: '#fff0cc',
      sky: [[0, '#33206e'], [0.38, '#9a3f96'], [0.66, '#ff8460'], [0.86, '#ffbf6a'], [1, '#ffe6a6']],
      orb: { x: 0.22, y: 0.07, r: 0.1, color: '#fff7dc', g0: 'rgba(255,232,170,0.85)', g1: 'rgba(255,150,90,0)' },
      band: '#fff0c0', cloud: '#ffd2c0', haze: ['#e3a0b8', '#c27aa8'], far: ['#a35c9c', '#6e3a80'], rim: '#ffe0e8',
      mid: ['#5e3a78', '#3a2458'], tree: '#2e1c48', roofFar: '#3a2552', roof: '#2c1c44', tile: '#8a6aa6', wall: '#e9cfa8', paper: '#fff1cf', wood: '#5a3442', stone: '#9a7c90', yard: '#3a2848',
      cath: '#4a2a5e', cathWin: '#ffd98a', lanternR: '#ff4a5a', lanternB: '#2f5cff', cord: '#3a2440', dust: 0xfff0c0,
      back: { paper: '#f4ecd8', ink: '#3a2a48' } },
    { name: '초롱 밤', night: true, seed: 71, frame: 0x2c2a44, title: '#ffe9a8', sub: '#ffd9b0',
      sky: [[0, '#04051a'], [0.5, '#0e1446'], [0.85, '#20306e'], [1, '#3a4f8c']],
      orb: { x: 0.18, y: 0.33, r: 0.08, color: '#f8f0d0', g0: 'rgba(255,230,190,0.5)', g1: 'rgba(255,200,140,0)' },
      band: '#ffd9a0', cloud: '#22306e', haze: ['#2a3a80', '#18235c'], far: ['#1c2860', '#0f1640'], rim: '#9fb4ff',
      mid: ['#121a48', '#0a0f32'], tree: '#060924', roofFar: '#0a0d2c', roof: '#080a24', tile: '#2a3466', wall: '#1a1838', paper: '#ffc96a', wood: '#0c0c26', stone: '#2a2a4a', yard: '#0a0b22',
      cath: '#0c0e30', cathWin: '#ffcf6a', lanternR: '#ff4a5a', lanternB: '#3a6bff', cord: '#0c0c26', dust: 0xffd890,
      back: NIGHT_BACK },
  ],
  layers: (P, rnd) => {
    const row = (k, d, ppu) => ({ d, ext: WIDE, ppu, draw: (ctx, X, Y, S) => {   // 지붕 줄: 마당 · 집들
      const ground = HOR - 0.13 - k * 0.14, h = 0.075 + k * 0.035, w0 = 0.2 + k * 0.08;
      ctx.fillStyle = P.yard; ctx.fillRect(0, Y(ground + 0.004), X(WIDE[1]), Y(WIDE[2]) - Y(ground) + 2);
      for (let x = WIDE[0] - rnd() * w0; x < WIDE[1] + w0;) { const w = w0 * (0.75 + rnd() * 0.5); if (rnd() < 0.86) house(ctx, X, Y, S, P, rnd, x + w / 2, ground, w, h * (0.85 + rnd() * 0.3)); x += w * (0.92 + rnd() * 0.35); }
    } });
    return [
      hazeLayer(P, JJ.haze),
      ridgeLayer(P, JJ.far),
      hillsLayer(P, rnd, JJ.hills),
      { d: 1.3, ext: WIDE, ppu: 460, draw: (ctx, X, Y, S) => {               // 멀리 빽빽한 지붕들
        const ground = HOR - 0.045;
        ctx.fillStyle = P.roofFar; ctx.fillRect(0, Y(ground), X(WIDE[1]), Y(WIDE[2]) - Y(ground) + 2);
        for (let x = WIDE[0]; x < WIDE[1]; x += 0.025 + rnd() * 0.03) {
          const w = 0.045 + rnd() * 0.045, h = 0.012 + rnd() * 0.012, eave = ground + 0.008 + rnd() * 0.018;
          if (rnd() < 0.18) { ctx.fillStyle = P.tree; disc(ctx, X, Y, S, x, eave + 0.006, 0.014 + rnd() * 0.01); ctx.fill(); continue; }
          ctx.fillStyle = P.roofFar; ctx.fillRect(X(x - w * 0.3), Y(eave), S(w * 0.6), S(eave - ground) + 1);
          if (P.night && rnd() < 0.6) { ctx.fillStyle = P.paper; ctx.globalAlpha = 0.6 + rnd() * 0.4; ctx.fillRect(X(x - w * 0.2), Y(eave - 0.002), S(w * 0.4), S(0.004)); ctx.globalAlpha = 1; }
          hanokRoof(ctx, X, Y, S, x, eave, w, h, P.roofFar, null);
        }
      } },
      { d: 1.2, ext: [-0.45, 0.05, HOR - 0.12, HOR + 0.3], ppu: 1100, draw: (ctx, X, Y, S) => cathedral(ctx, X, Y, S, P, -0.2, HOR - 0.08, 0.0008) },
      row(0, 1.0, 420), row(1, 0.78, 460), row(2, 0.56, 500), row(3, 0.38, 540),
      { d: 0.3, ext: [-0.85, 0.85, 0.0, 0.48], ppu: 900, tick: (m, t, i) => { m.rotation.z = Math.sin(t * 0.8 + i) * 0.01; m.position.x = m.userData.x + Math.sin(t * 0.8 + i) * 0.006; }, draw: (ctx, X, Y, S) => {   // 초롱 줄
        const a = [-0.85, 0.4], b = [0.85, 0.34], sag = 0.12, cy = x => { const t = (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t); };
        ctx.strokeStyle = P.cord; ctx.lineWidth = S(0.0028); ctx.beginPath(); trace(ctx, X, Y, a[0], b[0], cy); ctx.stroke();
        for (let x = -0.62; x <= 0.63; x += 0.155) lantern(ctx, X, Y, S, P, x, cy(x));
      } },
    ];
  },
};

export const DEEP = { sokcho, gangneung, busan, jeonju, ...DEEP_CITIES2, ...DEEP_SPOTS };   // 11/12: 서울 · 제주 · 춘천 · 안동(deep-cities2.js) 추가 → 도시 8 + 관광지 8
