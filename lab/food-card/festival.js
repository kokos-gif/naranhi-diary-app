// 축제 카드 3D(11/12 대표: 진해 벚꽃 · 부산 바다 불꽃 · 보령 머드 · 함평 나비꽃 · 안동 탈춤 · 평창 눈꽃 · 무주 반딧불 · 강릉 커피 — 8종을 수집에).
// 맛집 카드와 같은 문법: 검정 + 홀로그램 · 뒤에 그 지역 풍경(홀로 선화) · 앞에 축제의 상징 · 날리는 것(꽃잎 · 불티 · 눈 · 반딧불).
// 무대(밤하늘 · 먼 산 · 바닥)는 맛집 카드의 stageSpecs 를 같이 쓰고, 깊이 판을 쌓는 일은 날씨 카드의 world.js 가 한다.
// 그림 규칙: 방사형 빛살 · 밝은 바탕의 빨간 원 금지 → 불꽃은 점 고리와 늘어지는 꼬리로 그린다.
import { stageSpecs, HOLO, HZ, KR, GEO, TAU, glowLine, holoStroke, roof, P2, T } from './scene.js';
import { foodRng } from '../../src/food.js';

export const FESTIVALS = [
  { id: 'jinhae', no: '01', city: '진해', place: '창원 진해', name: '벚꽃축제', en: 'CHERRY BLOSSOM', cityEn: 'JINHAE', season: '봄 · 4월', ll: [128.6811, 35.1330], acc: '#ffb3de', line: '개울 따라 늘어선 벚나무 터널' },
  { id: 'fireworks', no: '02', city: '부산', place: '부산 바다', name: '불꽃축제', en: 'FIREWORKS', cityEn: 'BUSAN', season: '가을 · 11월', ll: [129.1186, 35.1532], acc: '#ffd166', line: '바다 위 다리를 비추는 밤 불꽃' },
  { id: 'mud', no: '03', city: '보령', place: '보령 해변', name: '머드축제', en: 'MUD FESTIVAL', cityEn: 'BORYEONG', season: '여름 · 7월', ll: [126.5126, 36.3150], acc: '#e3b27a', line: '갯벌 진흙으로 노는 바닷가' },
  { id: 'butterfly', no: '04', city: '함평', place: '함평', name: '나비꽃축제', en: 'BUTTERFLY', cityEn: 'HAMPYEONG', season: '봄 · 5월', ll: [126.5165, 35.0659], acc: '#a8ffd9', line: '꽃밭 위를 나는 나비 떼' },
  { id: 'mask', no: '05', city: '안동', place: '안동', name: '탈춤축제', en: 'MASK DANCE', cityEn: 'ANDONG', season: '가을 · 10월', ll: [128.7294, 36.5684], acc: '#ffcf7a', line: '하회탈과 한옥 마당의 춤' },
  { id: 'snow', no: '06', city: '평창', place: '평창', name: '눈꽃축제', en: 'SNOW FESTIVAL', cityEn: 'PYEONGCHANG', season: '겨울 · 1월', ll: [128.3903, 37.3707], acc: '#bfe9ff', line: '눈 조각과 하얀 산마루' },
  { id: 'firefly', no: '07', city: '무주', place: '무주', name: '반딧불축제', en: 'FIREFLY', cityEn: 'MUJU', season: '여름 · 8월', ll: [127.6608, 36.0068], acc: '#d8ff7a', line: '깜깜한 숲 개울가의 반딧불' },
  { id: 'coffee', no: '08', city: '강릉', place: '강릉', name: '커피축제', en: 'COFFEE FESTIVAL', cityEn: 'GANGNEUNG', season: '가을 · 10월', ll: [128.8761, 37.7519], acc: '#e9c9a0', line: '바닷가 소나무 길의 커피 한 잔' },
];
export const festivalById = id => FESTIVALS.find(f => f.id === id) ?? null;
// 도착지 이름 → 축제(창원 진해 = 진해 · 창원)
export const festivalOfPlace = name => { const n = String(name ?? ''); return FESTIVALS.find(f => n.startsWith(f.city) || (f.id === 'jinhae' && n.startsWith('창원'))) ?? null; };
export function festPalette(f) { return { f, c: { ll: f.ll }, seed: 7300 + Number(f.no) * 151, night: true, frame: 0x1b1c26, acc: f.acc }; }

// ── 뒤 풍경(홀로 선화, 판 좌표 x -0.7 ~ 0.7 · 바닥 = HZ)
const BACK = {
  jinhae(ctx, X, Y, S, st) { glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();            // 개울 · 아치 다리
    ctx.moveTo(X(-0.7), Y(HZ + 0.03)); ctx.lineTo(X(0.7), Y(HZ + 0.03));
    ctx.moveTo(X(-0.2), Y(HZ + 0.03)); ctx.quadraticCurveTo(X(0), Y(HZ + 0.16), X(0.2), Y(HZ + 0.03));
    for (let i = -3; i <= 3; i++) { const x = i * 0.05; ctx.moveTo(X(x), Y(HZ + 0.03 + 0.13 * (1 - (x / 0.2) ** 2) * 0.95)); ctx.lineTo(X(x), Y(HZ + 0.12 + 0.13 * (1 - (x / 0.2) ** 2) * 0.5)); } }); },
  fireworks(ctx, X, Y, S, st) { glowLine(ctx, S, st, 0.0035, () => { ctx.beginPath();         // 바다 위 현수교
    ctx.moveTo(X(-0.7), Y(HZ + 0.05)); ctx.lineTo(X(0.7), Y(HZ + 0.05));
    for (const x of [-0.3, 0.3]) { ctx.moveTo(X(x), Y(HZ)); ctx.lineTo(X(x), Y(HZ + 0.22)); }
    ctx.moveTo(X(-0.7), Y(HZ + 0.1)); ctx.quadraticCurveTo(X(-0.5), Y(HZ + 0.05), X(-0.3), Y(HZ + 0.22)); ctx.quadraticCurveTo(X(0), Y(HZ + 0.02), X(0.3), Y(HZ + 0.22)); ctx.quadraticCurveTo(X(0.5), Y(HZ + 0.05), X(0.7), Y(HZ + 0.1)); }); },
  mud(ctx, X, Y, S, st) { glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();                // 바닷가 · 갯벌 물결 · 섬
    ctx.moveTo(X(0.2), Y(HZ)); ctx.quadraticCurveTo(X(0.4), Y(HZ + 0.12), X(0.62), Y(HZ));
    for (let k = 0; k < 3; k++) { const y = HZ + 0.02 + k * 0.03; ctx.moveTo(X(-0.7), Y(y)); for (let x = -0.7; x < 0.7; x += 0.1) ctx.quadraticCurveTo(X(x + 0.05), Y(y + 0.015), X(x + 0.1), Y(y)); } }); },
  butterfly(ctx, X, Y, S, st) { glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();          // 꽃밭 언덕
    ctx.moveTo(X(-0.7), Y(HZ + 0.06)); ctx.bezierCurveTo(X(-0.3), Y(HZ + 0.2), X(0.2), Y(HZ + 0.02), X(0.7), Y(HZ + 0.12));
    for (let i = 0; i < 14; i++) { const x = -0.65 + i * 0.1, y = HZ + 0.04 + (i % 3) * 0.02; ctx.moveTo(X(x), Y(HZ)); ctx.lineTo(X(x), Y(y)); ctx.moveTo(X(x + 0.012), Y(y)); ctx.arc(X(x), Y(y), S(0.012), 0, TAU); } }); },
  mask(ctx, X, Y, S, st) { glowLine(ctx, S, st, 0.0035, () => { ctx.beginPath();              // 한옥 마당 · 기와지붕 둘
    for (const [cx, w, y] of [[-0.42, 0.4, 0.14], [0.42, 0.4, 0.14]]) { roof(ctx, X, Y, S, cx, HZ + y, w, 0.07); for (const s of [-1, 1]) { ctx.moveTo(X(cx + s * w * 0.28), Y(HZ)); ctx.lineTo(X(cx + s * w * 0.28), Y(HZ + y)); } } }); },
  snow(ctx, X, Y, S, st) { glowLine(ctx, S, st, 0.0035, () => { ctx.beginPath();              // 눈 덮인 산마루 · 스키 슬로프
    P2(ctx, X, Y, [[-0.7, HZ + 0.12], [-0.45, HZ + 0.4], [-0.3, HZ + 0.3], [-0.1, HZ + 0.46], [0.15, HZ + 0.25], [0.4, HZ + 0.36], [0.7, HZ + 0.14]]);
    ctx.moveTo(X(-0.1), Y(HZ + 0.46)); ctx.quadraticCurveTo(X(-0.02), Y(HZ + 0.25), X(0.12), Y(HZ + 0.02)); }); },
  firefly(ctx, X, Y, S, st) { glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();            // 깊은 숲(나무 줄기) · 개울
    for (const [x, h] of [[-0.6, 0.5], [-0.46, 0.42], [-0.34, 0.55], [0.36, 0.5], [0.5, 0.58], [0.63, 0.44]]) { ctx.moveTo(X(x), Y(HZ)); ctx.lineTo(X(x + 0.01), Y(HZ + h)); ctx.moveTo(X(x), Y(HZ + h * 0.6)); ctx.lineTo(X(x + 0.06), Y(HZ + h * 0.72)); }
    ctx.moveTo(X(-0.7), Y(HZ + 0.02)); ctx.bezierCurveTo(X(-0.2), Y(HZ + 0.05), X(0.1), Y(HZ - 0.02), X(0.7), Y(HZ + 0.03)); }); },
  coffee(ctx, X, Y, S, st) { glowLine(ctx, S, st, 0.003, () => { ctx.beginPath();             // 바닷가 소나무 · 파도
    for (const [x, h, lean] of [[-0.5, 0.36, 0.05], [-0.36, 0.28, -0.04], [0.5, 0.32, -0.05]]) { ctx.moveTo(X(x), Y(HZ)); ctx.quadraticCurveTo(X(x + lean), Y(HZ + h * 0.5), X(x + lean * 1.6), Y(HZ + h));
      for (const [ox, oy, w] of [[-0.05, 0.62, 0.07], [0.05, 0.78, 0.06], [-0.01, 0.95, 0.05]]) { const xx = x + lean * 1.4 + ox, yy = HZ + h * oy; ctx.moveTo(X(xx + w), Y(yy)); ctx.ellipse(X(xx), Y(yy), S(w), S(w * 0.32), 0, 0, TAU); } }
    for (let k = 0; k < 2; k++) { const y = HZ - 0.012 - k * 0.02; ctx.moveTo(X(-0.7), Y(y)); for (let x = -0.7; x < 0.7; x += 0.07) ctx.quadraticCurveTo(X(x + 0.035), Y(y + 0.012), X(x + 0.07), Y(y)); } }); },
};

// ── 앞의 상징(가운데 아래, 판 좌표). fill = 검은 유광 몸 + 홀로 테두리
const solid = (ctx, S, st, path, fill = '#0b0c14') => { path(); ctx.fillStyle = fill; ctx.fill(); glowLine(ctx, S, st, 0.004, path); };
const FRONT = {
  jinhae(ctx, X, Y, S, st, R) {                                         // 벚나무 한 그루: 굽은 줄기 + 꽃구름
    solid(ctx, S, st, () => { ctx.beginPath(); ctx.moveTo(X(-0.03), Y(-0.45)); ctx.quadraticCurveTo(X(-0.07), Y(-0.25), X(0.02), Y(-0.08)); ctx.lineTo(X(0.05), Y(-0.08)); ctx.quadraticCurveTo(X(0), Y(-0.25), X(0.04), Y(-0.45)); ctx.closePath(); });
    for (let i = 0; i < 46; i++) { const a = R() * TAU, d = Math.sqrt(R()), x = Math.cos(a) * 0.3 * d, y = 0.02 + Math.sin(a) * 0.15 * d; ctx.fillStyle = ['#ffb3de', '#ffd0ea', '#ff9ecb', '#fff0f7'][i % 4]; ctx.globalAlpha = 0.55 + R() * 0.4; ctx.beginPath(); ctx.arc(X(x), Y(y), S(0.03 + R() * 0.03), 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  },
  fireworks(ctx, X, Y, S, st, R) {                                      // 불꽃 셋: 점 고리 + 아래로 늘어지는 꼬리(빛살 X)
    for (const [cx, cy, r, col] of [[-0.2, 0.18, 0.17, '#ffd166'], [0.2, 0.26, 0.14, '#8fe9ff'], [0.02, -0.02, 0.12, '#ff9ecb']]) {
      for (let ring = 0; ring < 3; ring++) { const rr = r * (0.45 + ring * 0.28), n = 10 + ring * 6; for (let k = 0; k < n; k++) { const a = k / n * TAU + ring * 0.2; ctx.fillStyle = col; ctx.globalAlpha = 0.95 - ring * 0.2; ctx.beginPath(); ctx.arc(X(cx + Math.cos(a) * rr), Y(cy + Math.sin(a) * rr), S(0.006 - ring * 0.0012), 0, TAU); ctx.fill(); } }
      ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = S(0.003);
      for (let k = 0; k < 7; k++) { const x0 = cx + (k - 3) * r * 0.25; ctx.beginPath(); ctx.moveTo(X(x0), Y(cy - r * 0.2)); ctx.quadraticCurveTo(X(x0 + (k - 3) * 0.01), Y(cy - r * 0.9), X(x0 + (k - 3) * 0.02), Y(cy - r * 1.5)); ctx.stroke(); }   // 버들 꼬리
    }
    ctx.globalAlpha = 1;
  },
  mud(ctx, X, Y, S, st, R) {                                            // 진흙 물보라(둥근 방울) + 진흙 웅덩이
    solid(ctx, S, st, () => { ctx.beginPath(); ctx.ellipse(X(0), Y(-0.34), S(0.32), S(0.07), 0, 0, TAU); }, '#3a2618');
    for (let i = 0; i < 22; i++) { const x = (R() - 0.5) * 0.5, y = -0.3 + R() * 0.42, r = 0.012 + R() * 0.03; ctx.fillStyle = ['#8a5a36', '#b07a4a', '#5e3b22'][i % 3]; ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(r), S(r * 1.25), 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,240,220,0.5)'; ctx.beginPath(); ctx.arc(X(x - r * 0.3), Y(y + r * 0.4), S(r * 0.25), 0, TAU); ctx.fill(); }
  },
  butterfly(ctx, X, Y, S, st, R) {                                      // 큰 나비 한 마리 + 작은 나비 둘
    const fly = (cx, cy, s, rot) => { ctx.save(); ctx.translate(X(cx), Y(cy)); ctx.rotate(rot); const w = S(s);
      const wing = sx => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(sx * w * 0.9, -w * 1.1, sx * w * 1.4, -w * 0.2, sx * w * 0.2, w * 0.05); ctx.bezierCurveTo(sx * w * 1.0, w * 0.2, sx * w * 0.8, w * 0.9, 0, w * 0.15); };
      for (const sx of [-1, 1]) { wing(sx); const g = ctx.createLinearGradient(-w, -w, w, w); HOLO.forEach((c, i) => g.addColorStop(i / (HOLO.length - 1), c)); ctx.fillStyle = g; ctx.globalAlpha = 0.8; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#f6f2ea'; ctx.lineWidth = Math.max(1, w * 0.04); ctx.stroke(); }
      ctx.fillStyle = '#0b0c14'; ctx.beginPath(); ctx.ellipse(0, w * 0.05, w * 0.06, w * 0.3, 0, 0, TAU); ctx.fill(); ctx.restore(); };
    fly(0, -0.12, 0.2, -0.12); fly(-0.28, 0.12, 0.07, 0.3); fly(0.26, 0.2, 0.06, -0.4);
  },
  mask(ctx, X, Y, S, st) {                                              // 하회탈(웃는 눈 · 큰 턱) — 상아빛 얼굴 + 홀로 테
    solid(ctx, S, st, () => { ctx.beginPath(); ctx.moveTo(X(-0.2), Y(0.12)); ctx.bezierCurveTo(X(-0.24), Y(-0.1), X(-0.15), Y(-0.36), X(0), Y(-0.38)); ctx.bezierCurveTo(X(0.15), Y(-0.36), X(0.24), Y(-0.1), X(0.2), Y(0.12)); ctx.bezierCurveTo(X(0.12), Y(0.24), X(-0.12), Y(0.24), X(-0.2), Y(0.12)); }, '#e9dcc0');
    ctx.strokeStyle = '#2a2018'; ctx.lineWidth = S(0.012); ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(X(s * 0.13), Y(0.02)); ctx.quadraticCurveTo(X(s * 0.08), Y(0.07), X(s * 0.03), Y(0.02)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(X(s * 0.14), Y(0.1)); ctx.quadraticCurveTo(X(s * 0.08), Y(0.14), X(s * 0.03), Y(0.1)); ctx.stroke(); }   // 웃는 눈 · 눈썹
    ctx.beginPath(); ctx.moveTo(X(0), Y(0.02)); ctx.lineTo(X(-0.02), Y(-0.1)); ctx.lineTo(X(0.02), Y(-0.1)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(-0.12), Y(-0.17)); ctx.quadraticCurveTo(X(0), Y(-0.25), X(0.12), Y(-0.17)); ctx.stroke();   // 웃는 입
    ctx.fillStyle = 'rgba(255,140,120,0.35)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(X(s * 0.12), Y(-0.08), S(0.035), S(0.022), 0, 0, TAU); ctx.fill(); }
  },
  snow(ctx, X, Y, S, st, R) {                                           // 눈 조각(눈사람 성) + 눈 더미
    solid(ctx, S, st, () => { ctx.beginPath(); ctx.ellipse(X(0), Y(-0.36), S(0.34), S(0.06), 0, 0, TAU); }, '#dfe9f5');
    solid(ctx, S, st, () => { ctx.beginPath(); ctx.rect(X(-0.16), Y(0.06), S(0.32), S(0.4)); for (let i = 0; i < 4; i++) ctx.rect(X(-0.16 + i * 0.09), Y(0.11), S(0.05), S(0.05)); }, '#eef4fb');
    solid(ctx, S, st, () => { ctx.beginPath(); ctx.moveTo(X(-0.04), Y(-0.33)); ctx.lineTo(X(-0.04), Y(-0.2)); ctx.arc(X(0), Y(-0.2), S(0.04), Math.PI, 0); ctx.lineTo(X(0.04), Y(-0.33)); }, '#11131d');
  },
  firefly(ctx, X, Y, S, st, R) {                                        // 유리병 대신 손바닥 모양 풀숲 + 큰 반딧불 셋
    ctx.strokeStyle = st; ctx.lineWidth = S(0.004); for (let i = 0; i < 24; i++) { const x = -0.35 + i * 0.03; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(X(x), Y(-0.4)); ctx.quadraticCurveTo(X(x + (R() - 0.5) * 0.05), Y(-0.3), X(x + (R() - 0.5) * 0.1), Y(-0.2 + R() * 0.12)); ctx.stroke(); }
    ctx.globalAlpha = 1;
    for (const [x, y, r] of [[-0.12, -0.02, 0.05], [0.16, 0.1, 0.04], [0.02, 0.22, 0.03]]) { const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), S(r)); g.addColorStop(0, 'rgba(240,255,170,1)'); g.addColorStop(0.3, 'rgba(200,255,110,0.6)'); g.addColorStop(1, 'rgba(160,255,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(x), Y(y), S(r), 0, TAU); ctx.fill(); }
  },
  coffee(ctx, X, Y, S, st) {                                            // 비스듬히 본 커피잔 + 받침
    solid(ctx, S, st, () => { ctx.beginPath(); ctx.ellipse(X(0), Y(-0.36), S(0.3), S(0.07), 0, 0, TAU); }, '#14151f');
    solid(ctx, S, st, () => { ctx.beginPath(); ctx.moveTo(X(-0.17), Y(-0.02)); ctx.bezierCurveTo(X(-0.17), Y(-0.26), X(-0.1), Y(-0.34), X(0), Y(-0.34)); ctx.bezierCurveTo(X(0.1), Y(-0.34), X(0.17), Y(-0.26), X(0.17), Y(-0.02)); });
    glowLine(ctx, S, st, 0.004, () => { ctx.beginPath(); ctx.ellipse(X(0.22), Y(-0.15), S(0.06), S(0.07), 0, -1.4, 1.4); });
    ctx.fillStyle = '#3b2416'; ctx.beginPath(); ctx.ellipse(X(0), Y(-0.02), S(0.165), S(0.045), 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(240,220,190,0.8)'; ctx.lineWidth = S(0.006); ctx.beginPath(); ctx.moveTo(X(-0.06), Y(-0.02)); ctx.bezierCurveTo(X(-0.02), Y(0.01), X(0.02), Y(-0.05), X(0.06), Y(-0.02)); ctx.stroke();   // 라테 무늬(물결)
    glowLine(ctx, S, st, 0.004, () => { ctx.beginPath(); ctx.ellipse(X(0), Y(-0.02), S(0.17), S(0.048), 0, 0, TAU); });
  },
};
// 날리는 것
const FLOAT = {
  jinhae: { n: 90, size: 0.035, color: 0xffc4e4, v: [0.02, 0.05], sway: 0.05, opacity: 0.85 },
  fireworks: { n: 70, size: 0.025, color: 0xffe2a0, v: [0.03, 0.07], sway: 0.01, opacity: 0.8, add: true },
  mud: { n: 40, size: 0.02, color: 0xcfe8ff, v: [0.005, 0.015], sway: 0.02, opacity: 0.4, add: true },
  butterfly: { n: 50, size: 0.03, color: 0xb8ffe0, v: [0.004, 0.012], sway: 0.06, opacity: 0.6, add: true },
  mask: { n: 50, size: 0.025, color: 0xffe0a0, v: [0.006, 0.016], sway: 0.03, opacity: 0.55, add: true },
  snow: { n: 120, size: 0.04, color: 0xffffff, v: [0.03, 0.07], sway: 0.04, opacity: 0.9 },
  firefly: { n: 60, size: 0.05, color: 0xd8ff7a, v: [-0.01, 0.01], sway: 0.08, opacity: 0.85, add: true },
  coffee: { n: 40, size: 0.02, color: 0xffe8c8, v: [0.004, 0.012], sway: 0.03, opacity: 0.4, add: true },
};

export function festSpecs(P, rnd) {
  const f = P.f, specs = stageSpecs(rnd, f.id, BACK[f.id]);
  specs.push({ d: 0.42, ext: [-0.6, 0.6, -0.62, 0.5], ppu: 760, draw: (ctx, X, Y, S) => {
    ctx.save(); ctx.filter = `blur(${Math.round(S(0.03))}px)`; ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.ellipse(X(0), Y(-0.42), S(0.36), S(0.06), 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    FRONT[f.id]?.(ctx, X, Y, S, holoStroke(ctx, X, Y, S, -0.4, 0.4), foodRng(9100 + Number(f.no) * 71));
  } });
  if (f.id === 'coffee') specs.push({ d: 0.36, ext: [-0.3, 0.3, 0.0, 0.42], ppu: 300, opacity: 0.45, draw: (ctx, X, Y, S) => {
    ctx.strokeStyle = 'rgba(235,240,255,0.6)'; ctx.lineCap = 'round'; ctx.filter = `blur(${Math.round(S(0.012))}px)`;
    for (const [x0, ph] of [[-0.05, 0], [0.05, 2]]) { ctx.lineWidth = S(0.016); ctx.beginPath(); for (let k = 0; k <= 18; k++) { const y = 0.02 + k * 0.02, x = x0 + Math.sin(k * 0.55 + ph) * 0.03; k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); } ctx.stroke(); }
  }, tick: (m, t) => { m.material.opacity = 0.3 + 0.18 * Math.sin(t * 0.9); } });
  if (f.id === 'fireworks') specs.at(-1).tick = (m, t) => { m.material.opacity = 0.75 + 0.25 * Math.sin(t * 2.3); };   // 불꽃이 숨 쉬듯 반짝
  specs.push({ points: true, d0: 0.3, d1: 2.2, sprite: 'soft', ...FLOAT[f.id] });
  return specs;
}

export function festPrint(ctx, X, Y, S, P, mask) {
  const f = P.f, C = mask ? '#ffffff' : '#f6f2ea', D = mask ? '#8a8a8a' : '#b9bfd6', L = -0.415, R = 0.415;
  ctx.textBaseline = 'alphabetic';
  if (!mask) { const gr = ctx.createLinearGradient(0, Y(-0.38), 0, Y(-0.665)); gr.addColorStop(0, 'rgba(2,2,6,0)'); gr.addColorStop(0.45, 'rgba(2,2,6,0.6)'); gr.addColorStop(1, 'rgba(2,2,6,0.8)'); ctx.fillStyle = gr; ctx.fillRect(0, Y(-0.38), X(0.465), S(0.29)); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = S(0.015); }
  ctx.strokeStyle = C; ctx.globalAlpha = 0.55; ctx.lineWidth = S(0.0022); ctx.beginPath(); ctx.roundRect(X(-0.443), Y(0.643), S(0.886), S(1.286), S(0.032)); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = S(0.005);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x = sx * 0.425, y = sy * 0.625; ctx.beginPath(); ctx.moveTo(X(x), Y(y - sy * 0.05)); ctx.lineTo(X(x), Y(y)); ctx.lineTo(X(x - sx * 0.05), Y(y)); ctx.stroke(); }
  ctx.lineWidth = S(0.003); ctx.beginPath(); ctx.roundRect(X(L + 0.03), Y(0.602), S(0.36), S(0.048), S(0.024)); ctx.stroke();
  T(ctx, `NO.E${f.no} · FESTIVAL CARD`, X(L + 0.21), Y(0.57), { family: GEO, weight: 800, size: S(0.017), ls: S(0.003), fill: C });
  T(ctx, '3D CARD', X(R - 0.03), Y(0.572), { family: GEO, weight: 800, size: S(0.024), ls: S(0.006), align: 'right', fill: C });
  T(ctx, `${f.ll[1].toFixed(4)}°N   ${f.ll[0].toFixed(4)}°E`, X(L + 0.035), Y(0.522), { family: GEO, weight: 600, size: S(0.013), ls: S(0.003), align: 'left', fill: D });
  T(ctx, f.season, X(R - 0.03), Y(0.522), { weight: 800, size: S(0.018), align: 'right', fill: D });
  T(ctx, `${f.place} 축제`, X(L + 0.035), Y(-0.43), { weight: 800, size: S(0.034), align: 'left', fill: mask ? '#ffffff' : P.acc });
  T(ctx, f.name, X(L + 0.03), Y(-0.525), { weight: 900, size: S(f.name.length > 4 ? 0.084 : 0.096), ls: -S(0.003), align: 'left', fill: C });
  T(ctx, `${f.en} · ${f.cityEn}`, X(L + 0.035), Y(-0.572), { family: GEO, weight: 800, size: S(0.015), ls: S(0.004), align: 'left', fill: D });
  T(ctx, f.line, X(L + 0.035), Y(-0.612), { weight: 600, size: S(0.02), align: 'left', fill: D });
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
}

export function festBack(P) {
  const f = P.fe ?? P.f, cv = document.createElement('canvas'); cv.width = 620; cv.height = 886; const g = cv.getContext('2d');   // 3D 판(deep-festival)은 축제 원본을 P.fe 에 둔다
  const bg = g.createLinearGradient(0, 0, 620, 886); bg.addColorStop(0, '#11131d'); bg.addColorStop(1, '#050609'); g.fillStyle = bg; g.fillRect(0, 0, 620, 886);
  const holo = g.createLinearGradient(0, 0, 620, 0); HOLO.forEach((col, i) => holo.addColorStop(i / (HOLO.length - 1), col));
  g.strokeStyle = holo; g.lineWidth = 3; g.strokeRect(26, 26, 568, 834);
  g.fillStyle = '#9aa3c7'; g.font = `800 22px ${GEO}`; g.fillText(`FESTIVAL CARD · E${f.no}`, 60, 96);
  g.fillStyle = '#f4f1ea'; g.font = `900 ${f.name.length > 4 ? 86 : 100}px ${KR}`; g.fillText(f.name, 56, 230);
  g.fillStyle = holo; g.font = `800 26px ${GEO}`; g.fillText(f.en, 60, 285);
  [[`${f.place} · ${f.cityEn}`, '지역'], [f.season, '때'], [`N ${f.ll[1].toFixed(4)}°  E ${f.ll[0].toFixed(4)}°`, '좌표'], [f.line, '풍경']].forEach(([v, k], i) => {
    const y = 420 + i * 82; g.fillStyle = '#7f88aa'; g.font = `700 22px ${KR}`; g.fillText(k, 60, y); g.fillStyle = '#f4f1ea'; g.font = `800 ${v.length > 16 ? 24 : 28}px ${KR}`; g.fillText(v, 150, y);
    g.fillStyle = 'rgba(207,214,255,.18)'; g.fillRect(60, y + 28, 500, 2);
  });
  g.fillStyle = '#7f88aa'; g.font = `700 20px ${KR}`; g.fillText('그 도시에 도착한 여행이 있으면 받는 카드 · 열리는 때는 해마다 달라요', 60, 820);
  return cv;
}
