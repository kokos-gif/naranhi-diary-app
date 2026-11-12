// 맛집 카드 8종(11/12 대표): 인천 짜장면 · 강릉 막국수 · 대전 빵집 · 전주 비빔밥 · 부산 돼지국밥 · 의정부 부대찌개 · 속초 물회 · 수원 갈비.
// 종류마다 한 장(등급 없음). 그 도시에 도착한 여행이 있으면 모은 카드로 센다(수집함). 가게 이름은 쓰지 않는다(도시 · 음식만).
// 그림은 전부 코드(Canvas 2D): 위에서 내려다본 그릇 한 상. 어두운 바탕 · 금빛 선 · 꺾쇠(카드 문법)는 다른 카드와 같다.
// 기억 규칙: 밝은 바탕의 빨간 원 · 방사형 빛살 금지 → 바탕은 늘 어둡고, 빨간 국물도 그릇 속 재료로만 그린다.
export const FOODS = [
  { id: 'jjajang', no: '01', city: '인천', dish: '짜장면', en: 'JJAJANGMYEON', cityEn: 'INCHEON', bg: ['#1b1a2c', '#3a2a22'], acc: '#f2c14e', line: '항구 마을의 검은 소스 국수' },
  { id: 'makguksu', no: '02', city: '강릉', dish: '막국수', en: 'MAKGUKSU', cityEn: 'GANGNEUNG', bg: ['#132339', '#1e3c4a'], acc: '#8fe9ff', line: '메밀면에 매콤한 양념 한 숟갈' },
  { id: 'bread', no: '03', city: '대전', dish: '빵집', en: 'BAKERY', cityEn: 'DAEJEON', bg: ['#2a1b13', '#4a2f1f'], acc: '#ffd28a', line: '바삭하게 튀긴 소보로빵' },
  { id: 'bibimbap', no: '04', city: '전주', dish: '비빔밥', en: 'BIBIMBAP', cityEn: 'JEONJU', bg: ['#1b2318', '#38381d'], acc: '#e9c46a', line: '놋그릇 위 나물 일곱 가지 · 노른자' },
  { id: 'gukbap', no: '05', city: '부산', dish: '돼지국밥', en: 'DWAEJI-GUKBAP', cityEn: 'BUSAN', bg: ['#151e2c', '#28323f'], acc: '#f4efe4', line: '뽀얀 국물 · 수육 · 송송 파' },
  { id: 'budae', no: '06', city: '의정부', dish: '부대찌개', en: 'BUDAE-JJIGAE', cityEn: 'UIJEONGBU', bg: ['#21151a', '#3d2126'], acc: '#ffb05a', line: '햄 · 소시지 · 라면 사리' },
  { id: 'mulhoe', no: '07', city: '속초', dish: '물회', en: 'MULHOE', cityEn: 'SOKCHO', bg: ['#0e2133', '#113a52'], acc: '#9ff0ff', line: '살얼음 육수에 싱싱한 회' },
  { id: 'galbi', no: '08', city: '수원', dish: '갈비', en: 'GALBI', cityEn: 'SUWON', bg: ['#23130e', '#3d2015'], acc: '#ffcf7a', line: '숯불에 굽는 큰 갈비' },
];
export const foodOfPlace = name => FOODS.find(f => String(name ?? '').startsWith(f.city)) ?? null;

const TAU = Math.PI * 2;
const KR = '"Pretendard","Noto Sans KR","Malgun Gothic",sans-serif', GEO = '"Montserrat","Pretendard","Segoe UI",sans-serif';
const rng = seed => { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
const radial = (c, x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
// 울퉁불퉁한 덩어리(소스 · 국물 위 재료): 둘레 반지름에 물결을 섞은 닫힌 곡선
function blob(c, x, y, r, R, wob = 0.12, n = 14) {
  const pts = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, k = 1 + (R() - 0.5) * 2 * wob; return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]; });
  c.beginPath(); c.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  c.closePath();
}
// 국수 가닥: 그릇 안에서 휘어 도는 짧은 호를 겹친다
function noodles(c, x, y, r, R, cols, n, lw) {
  c.save(); circle(c, x, y, r); c.clip(); c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * r * 0.9, cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d, rr = r * (0.18 + R() * 0.35), a0 = R() * TAU;
    c.strokeStyle = cols[i % cols.length]; c.lineWidth = lw * (0.8 + R() * 0.4); c.beginPath(); c.arc(cx, cy, rr, a0, a0 + 1.2 + R() * 1.8); c.stroke();
  }
  c.restore();
}
function strips(c, x, y, r, R, col, edge, n, len, w, ang = null) {           // 채 썬 재료(오이 · 당근 · 무)
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * r, cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d, t = ang ?? R() * Math.PI, l = len * (0.7 + R() * 0.6);
    const dx = Math.cos(t) * l / 2, dy = Math.sin(t) * l / 2;
    c.strokeStyle = edge; c.lineWidth = w + 2; c.beginPath(); c.moveTo(cx - dx, cy - dy); c.lineTo(cx + dx, cy + dy); c.stroke();
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(cx - dx, cy - dy); c.lineTo(cx + dx, cy + dy); c.stroke();
  }
}
function dots(c, x, y, r, R, cols, n, s) { for (let i = 0; i < n; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r; c.fillStyle = cols[i % cols.length]; c.beginPath(); c.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s, s * 0.6, R() * TAU, 0, TAU); c.fill(); } }
function gloss(c, x, y, rx, ry, a = 0.5) { c.fillStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.ellipse(x, y, rx, ry, -0.6, 0, TAU); c.fill(); }
// 그릇: 바깥 테(빛이 왼쪽 위) + 안쪽 바닥. inner = 안쪽 반지름 비율
function bowl(c, x, y, r, rim, inner = 0.84, base = '#000') {
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.ellipse(x + r * 0.06, y + r * 0.1, r * 1.04, r * 1.0, 0, 0, TAU); c.fill();   // 그림자
  c.fillStyle = radial(c, x - r * 0.35, y - r * 0.4, r * 0.1, r * 1.1, rim); circle(c, x, y, r); c.fill();
  c.fillStyle = base; circle(c, x, y, r * inner); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = r * 0.025; c.beginPath(); c.arc(x, y, r * 0.96, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
  return r * inner;
}

const DISH = {
  jjajang(c, x, y, r, R) {
    const ri = bowl(c, x, y, r, [[0, '#ffffff'], [0.7, '#e6eaf2'], [1, '#aab4c6']], 0.84, '#e9cf96');
    c.strokeStyle = '#3a63c4'; c.lineWidth = r * 0.025; circle(c, x, y, r * 0.92); c.stroke();
    c.setLineDash([r * 0.05, r * 0.04]); circle(c, x, y, r * 0.88); c.stroke(); c.setLineDash([]);
    noodles(c, x, y, ri, R, ['#f0d69c', '#dcb877', '#f6e2b2'], 120, r * 0.035);
    c.fillStyle = radial(c, x - r * 0.12, y - r * 0.12, r * 0.05, r * 0.6, [[0, '#7a4a28'], [0.5, '#3f2414'], [1, '#24130a']]);
    blob(c, x + r * 0.04, y + r * 0.02, r * 0.52, R, 0.13); c.fill();
    for (let i = 0; i < 26; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * 0.42; c.fillStyle = R() < 0.6 ? '#c79a62' : '#5c3420'; c.beginPath(); c.roundRect(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.06, r * 0.05, r * 0.012); c.fill(); }   // 양파 · 고기 깍둑
    gloss(c, x - r * 0.18, y - r * 0.2, r * 0.14, r * 0.05, 0.35);
    strips(c, x + r * 0.2, y - r * 0.2, r * 0.16, R, '#9ad46c', '#3e7a2a', 12, r * 0.28, r * 0.03, -0.7);   // 오이채
  },
  makguksu(c, x, y, r, R) {
    const ri = bowl(c, x, y, r, [[0, '#f4f7fa'], [0.6, '#c6ced8'], [1, '#7c8696']], 0.86, '#cfc0a2');
    noodles(c, x, y, ri, R, ['#8c7a68', '#a48e78', '#73624f', '#9c8a76'], 150, r * 0.03);
    // 양념: 둥근 덩이가 아니라 면에 번져 묻은 모양(밝은 그릇 위 빨간 원으로 보이지 않게)
    strips(c, x - r * 0.12, y + r * 0.02, r * 0.34, R, '#c8563c', '#8a2e1c', 26, r * 0.22, r * 0.032);
    c.fillStyle = radial(c, x - r * 0.25, y - r * 0.05, r * 0.03, r * 0.32, [[0, '#e8664a'], [0.6, '#b8381e'], [1, '#8a2414']]);
    blob(c, x - r * 0.2, y + r * 0.04, r * 0.17, R, 0.38, 9); c.fill(); blob(c, x - r * 0.04, y - r * 0.06, r * 0.1, R, 0.4, 8); c.fill();
    gloss(c, x - r * 0.24, y - r * 0.01, r * 0.05, r * 0.02, 0.4);
    strips(c, x - r * 0.18, y + r * 0.02, r * 0.14, R, '#a6dc78', '#4a8a34', 6, r * 0.2, r * 0.024, 0.5);
    strips(c, x + r * 0.22, y + r * 0.22, r * 0.18, R, '#a6dc78', '#4a8a34', 10, r * 0.24, r * 0.026);
    c.fillStyle = '#f8f6ee'; c.beginPath(); c.ellipse(x + r * 0.22, y - r * 0.2, r * 0.17, r * 0.13, -0.4, 0, TAU); c.fill();   // 삶은 달걀 반쪽
    c.fillStyle = radial(c, x + r * 0.2, y - r * 0.22, 0, r * 0.08, [[0, '#ffe07a'], [1, '#f0b020']]); circle(c, x + r * 0.22, y - r * 0.2, r * 0.075); c.fill();
    dots(c, x, y, ri * 0.8, R, ['#1e2a1e', '#2c3a28'], 40, r * 0.025);       // 김 가루
    dots(c, x, y, ri * 0.7, R, ['#f4e6c4'], 30, r * 0.012);                   // 깨
  },
  bread(c, x, y, r, R) {
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.ellipse(x + r * 0.06, y + r * 0.1, r * 1.04, r * 1.0, 0, 0, TAU); c.fill();
    c.fillStyle = radial(c, x - r * 0.3, y - r * 0.3, r * 0.1, r, [[0, '#c48a52'], [1, '#7a4a26']]); circle(c, x, y, r); c.fill();   // 나무 쟁반
    c.strokeStyle = 'rgba(60,30,12,0.35)'; c.lineWidth = r * 0.012;
    for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(x + r * 0.1, y - r * 0.05, r * (0.15 + i * 0.1), r * (0.1 + i * 0.09), 0.2, 0, TAU); c.stroke(); }
    c.fillStyle = '#efe4cc'; c.beginPath(); c.roundRect(x - r * 0.62, y - r * 0.5, r * 1.15, r * 1.0, r * 0.08); c.fill();   // 기름종이
    c.strokeStyle = 'rgba(160,120,80,0.35)'; c.lineWidth = r * 0.01; c.stroke();
    for (const [bx, by, br] of [[-0.24, -0.12, 0.34], [0.26, 0.04, 0.3], [-0.08, 0.32, 0.26]]) {          // 튀긴 소보로빵 셋
      const X = x + bx * r, Y = y + by * r, B = br * r;
      c.fillStyle = 'rgba(40,20,8,0.35)'; c.beginPath(); c.ellipse(X + B * 0.08, Y + B * 0.12, B, B * 0.95, 0, 0, TAU); c.fill();
      c.fillStyle = radial(c, X - B * 0.3, Y - B * 0.3, B * 0.1, B, [[0, '#f2bf62'], [0.7, '#d08a32'], [1, '#9a5a1e']]); blob(c, X, Y, B, R, 0.06, 18); c.fill();
      for (let i = 0; i < 70; i++) { const a = R() * TAU, d = Math.sqrt(R()) * B * 0.85; c.fillStyle = ['#ffd987', '#e8a64a', '#b8702a'][i % 3]; circle(c, X + Math.cos(a) * d, Y + Math.sin(a) * d, B * (0.04 + R() * 0.05)); c.fill(); }   // 소보로 알갱이
      gloss(c, X - B * 0.35, Y - B * 0.38, B * 0.2, B * 0.08, 0.25);
    }
  },
  bibimbap(c, x, y, r, R) {
    const ri = bowl(c, x, y, r, [[0, '#fff0b8'], [0.45, '#e2b45a'], [1, '#93641e']], 0.86, '#f3eedf');
    const parts = [
      ['#3f8f3a', '#2a6a28', 'leaf'], ['#f2e8b4', '#c8b878', 'sprout'], ['#f58a36', '#c45a16', 'strip'], ['#7c4a2a', '#4a2a16', 'strip'],
      ['#f7f3e8', '#c8c0aa', 'strip'], ['#6c4a34', '#3a2618', 'slice'], ['#8a3e2a', '#5a2214', 'crumb'],
    ];
    parts.forEach(([col, edge, kind], k) => {
      const a = k / parts.length * TAU - Math.PI / 2, px = x + Math.cos(a) * ri * 0.55, py = y + Math.sin(a) * ri * 0.55, pr = ri * 0.3;
      c.fillStyle = edge; blob(c, px, py, pr * 0.92, R, 0.15, 10); c.fill();
      if (kind === 'leaf') strips(c, px, py, pr * 0.8, R, col, edge, 18, pr * 0.6, r * 0.04);
      else if (kind === 'sprout') { strips(c, px, py, pr * 0.8, R, col, edge, 20, pr * 0.55, r * 0.018); dots(c, px, py, pr * 0.8, R, ['#f6e080'], 14, r * 0.02); }
      else if (kind === 'slice') { for (let i = 0; i < 6; i++) { const q = R() * TAU, d = R() * pr * 0.6; c.fillStyle = col; c.beginPath(); c.ellipse(px + Math.cos(q) * d, py + Math.sin(q) * d, pr * 0.28, pr * 0.14, R() * 3, 0, TAU); c.fill(); } }
      else if (kind === 'crumb') { dots(c, px, py, pr * 0.8, R, [col, edge, '#a65a3a'], 40, r * 0.03); }
      else strips(c, px, py, pr * 0.8, R, col, edge, 22, pr * 0.6, r * 0.022);
    });
    c.fillStyle = 'rgba(255,255,255,0.9)'; blob(c, x, y, ri * 0.24, R, 0.12); c.fill();   // 노른자 받침
    c.fillStyle = radial(c, x - ri * 0.04, y - ri * 0.05, 0, ri * 0.15, [[0, '#ffe58a'], [0.7, '#ffb820'], [1, '#e08a10']]); circle(c, x, y, ri * 0.15); c.fill();
    gloss(c, x - ri * 0.05, y - ri * 0.07, ri * 0.05, ri * 0.025, 0.7);
    dots(c, x, y, ri * 0.3, R, ['#f6ecd2'], 10, r * 0.02);                   // 잣
    c.fillStyle = radial(c, x + ri * 0.62, y + ri * 0.35, 0, ri * 0.12, [[0, '#d8482a'], [1, '#9a2a18']]); blob(c, x + ri * 0.62, y + ri * 0.35, ri * 0.1, R, 0.2, 8); c.fill();   // 고추장 한 숟갈(가장자리)
  },
  gukbap(c, x, y, r, R) {
    const ri = bowl(c, x, y, r, [[0, '#5a5048'], [0.5, '#2e2722'], [1, '#14100d']], 0.82, '#efe5d2');
    dots(c, x, y, r * 0.95, R, ['rgba(255,255,255,0.08)', 'rgba(0,0,0,0.2)'], 120, r * 0.012);   // 뚝배기 결
    c.fillStyle = radial(c, x - ri * 0.3, y - ri * 0.3, ri * 0.1, ri, [[0, '#fbf6ec'], [1, '#e2d6bf']]); circle(c, x, y, ri); c.fill();
    for (let i = 0; i < 7; i++) {                                            // 수육 조각
      const a = i / 7 * TAU + R() * 0.4, d = ri * (0.25 + R() * 0.35), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, rot = a + 1.4;
      c.save(); c.translate(px, py); c.rotate(rot);
      c.fillStyle = '#e8c4b2'; c.beginPath(); c.roundRect(-ri * 0.2, -ri * 0.09, ri * 0.4, ri * 0.18, ri * 0.05); c.fill();
      c.fillStyle = '#f8ece2'; c.beginPath(); c.roundRect(-ri * 0.2, -ri * 0.09, ri * 0.4, ri * 0.06, ri * 0.03); c.fill();
      c.fillStyle = '#c99a86'; c.fillRect(-ri * 0.2, ri * 0.04, ri * 0.4, ri * 0.02);
      c.restore();
    }
    c.lineWidth = r * 0.018;
    for (let i = 0; i < 34; i++) { const a = R() * TAU, d = Math.sqrt(R()) * ri * 0.85; c.strokeStyle = R() < 0.5 ? '#5fb24a' : '#9ad672'; circle(c, x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.02 + R() * 0.015)); c.stroke(); }   // 송송 썬 파
    c.fillStyle = radial(c, x + ri * 0.35, y - ri * 0.4, 0, ri * 0.12, [[0, '#e0583a'], [1, '#a8301c']]); blob(c, x + ri * 0.35, y - ri * 0.4, ri * 0.1, R, 0.2, 8); c.fill();   // 다대기
    dots(c, x, y, ri * 0.8, R, ['#3a3028'], 30, r * 0.008);                   // 후추
  },
  budae(c, x, y, r, R) {
    c.fillStyle = '#2a2a30'; for (const s of [-1, 1]) { c.beginPath(); c.roundRect(x + s * r * 1.02 - r * 0.12, y - r * 0.08, r * 0.24, r * 0.16, r * 0.06); c.fill(); }   // 손잡이
    const ri = bowl(c, x, y, r, [[0, '#f2f4f8'], [0.6, '#b8c0cc'], [1, '#6c7480']], 0.9, '#c84a24');
    c.fillStyle = radial(c, x - ri * 0.3, y - ri * 0.3, ri * 0.1, ri, [[0, '#f07a3a'], [1, '#b0381c']]); circle(c, x, y, ri); c.fill();
    c.strokeStyle = '#f5d067'; c.lineWidth = r * 0.03;                       // 라면 사리
    for (let i = 0; i < 9; i++) { c.beginPath(); for (let k = 0; k <= 20; k++) { const u = k / 20, px = x - ri * 0.35 + u * ri * 0.5, py = y + ri * 0.15 + i * ri * 0.04 + Math.sin(u * 18 + i) * ri * 0.02; k ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); }
    for (let i = 0; i < 16; i++) { const a = R() * TAU, d = Math.sqrt(R()) * ri * 0.88; c.fillStyle = R() < 0.5 ? '#e8743e' : '#c24a26'; blob(c, x + Math.cos(a) * d, y + Math.sin(a) * d, ri * (0.06 + R() * 0.05), R, 0.35, 7); c.fill(); }   // 김치 조각
    c.strokeStyle = '#f6f0dc'; c.lineWidth = r * 0.012;                     // 팽이버섯 한 줌
    for (let i = 0; i < 18; i++) { const px = x + ri * 0.42 + (R() - 0.5) * ri * 0.16, py = y - ri * 0.42 + R() * ri * 0.1; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + ri * 0.05, py + ri * 0.12, px + ri * 0.02, py + ri * 0.26); c.stroke(); }
    for (let i = 0; i < 13; i++) {                                           // 소시지(단면)
      const a = R() * TAU, d = ri * (0.45 + R() * 0.35), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, sr = ri * 0.08;
      c.fillStyle = '#a84a3a'; circle(c, px, py, sr); c.fill(); c.fillStyle = '#eba38f'; circle(c, px, py, sr * 0.78); c.fill(); dots(c, px, py, sr * 0.6, R, ['#c96a5a'], 5, sr * 0.1);
    }
    for (let i = 0; i < 7; i++) { const a = R() * TAU, d = ri * (0.3 + R() * 0.5), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; c.fillStyle = '#f4b8a4'; c.save(); c.translate(px, py); c.rotate(R() * 3); c.beginPath(); c.roundRect(-ri * 0.08, -ri * 0.05, ri * 0.16, ri * 0.1, ri * 0.02); c.fill(); c.restore(); }   // 햄
    for (let i = 0; i < 6; i++) { c.fillStyle = '#f8f4ec'; c.save(); c.translate(x + (R() - 0.5) * ri * 1.2, y + (R() - 0.5) * ri * 1.2); c.rotate(R()); c.fillRect(-ri * 0.05, -ri * 0.05, ri * 0.1, ri * 0.1); c.restore(); }   // 두부
    strips(c, x, y, ri * 0.8, R, '#7cc45a', '#3e7a2a', 10, ri * 0.22, r * 0.025);   // 파
    c.fillStyle = '#ffd84a'; c.save(); c.translate(x + ri * 0.1, y - ri * 0.18); c.rotate(0.3); c.beginPath(); c.moveTo(-ri * 0.16, -ri * 0.16); c.lineTo(ri * 0.16, -ri * 0.16); c.quadraticCurveTo(ri * 0.2, ri * 0.05, ri * 0.14, ri * 0.18); c.quadraticCurveTo(0, ri * 0.24, -ri * 0.18, ri * 0.14); c.closePath(); c.fill(); c.restore();   // 녹는 치즈
    gloss(c, x - ri * 0.4, y - ri * 0.35, ri * 0.12, ri * 0.04, 0.3);
  },
  mulhoe(c, x, y, r, R) {
    const ri = bowl(c, x, y, r, [[0, '#ffffff'], [0.6, '#d8eef4'], [1, '#8ab6c4']], 0.86, '#e4683e');
    c.fillStyle = radial(c, x - ri * 0.3, y - ri * 0.3, ri * 0.1, ri, [[0, '#ff9a6a'], [1, '#d24a2a']]); circle(c, x, y, ri); c.fill();
    for (let i = 0; i < 30; i++) { const a = R() * TAU, d = Math.sqrt(R()) * ri * 0.9; c.fillStyle = `rgba(255,${235 + Math.floor(R() * 20)},${230 + Math.floor(R() * 25)},${0.45 + R() * 0.3})`; blob(c, x + Math.cos(a) * d, y + Math.sin(a) * d, ri * (0.05 + R() * 0.07), R, 0.3, 6); c.fill(); }   // 살얼음(국물을 잘게 덮는다)
    strips(c, x + ri * 0.05, y - ri * 0.5, ri * 0.25, R, '#f8f4dc', '#cfc8a0', 12, ri * 0.24, r * 0.022);   // 배채
    dots(c, x - ri * 0.5, y + ri * 0.45, ri * 0.2, R, ['#1e2a1e', '#2c3a28'], 18, r * 0.03);                   // 김
    c.fillStyle = '#5fb04a'; blob(c, x + ri * 0.3, y + ri * 0.3, ri * 0.3, R, 0.3, 12); c.fill(); c.fillStyle = '#8fd46a'; blob(c, x + ri * 0.28, y + ri * 0.26, ri * 0.22, R, 0.3, 10); c.fill();   // 상추
    for (let i = 0; i < 14; i++) {                                           // 회(두 겹 반원으로 넉넉히)
      const a = -2.4 + (i % 7) * 0.4, d = ri * (i < 7 ? 0.3 : 0.52), px = x - ri * 0.05 + Math.cos(a) * d, py = y - ri * 0.05 + Math.sin(a) * d;
      c.save(); c.translate(px, py); c.rotate(a + 1.57);
      c.fillStyle = '#f8ebe6'; c.beginPath(); c.ellipse(0, 0, ri * 0.17, ri * 0.07, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(232,150,140,0.6)'; c.lineWidth = ri * 0.012; for (const o of [-0.03, 0, 0.03]) { c.beginPath(); c.moveTo(-ri * 0.14, o * ri); c.lineTo(ri * 0.14, o * ri); c.stroke(); }
      c.restore();
    }
    strips(c, x - ri * 0.2, y + ri * 0.35, ri * 0.2, R, '#9ed874', '#4a8a34', 10, ri * 0.24, r * 0.022);   // 오이채
    strips(c, x - ri * 0.45, y + ri * 0.05, ri * 0.15, R, '#f8f4dc', '#cfc8a0', 10, ri * 0.22, r * 0.022);   // 배채
    dots(c, x, y, ri * 0.8, R, ['#f8ecc8'], 40, r * 0.012);
    gloss(c, x - ri * 0.45, y - ri * 0.45, ri * 0.14, ri * 0.05, 0.35);
  },
  galbi(c, x, y, r, R) {
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.ellipse(x + r * 0.06, y + r * 0.1, r * 1.04, r, 0, 0, TAU); c.fill();
    c.fillStyle = radial(c, x, y, r * 0.2, r, [[0, '#ffb04a'], [0.5, '#c4501c'], [1, '#2a1610']]); circle(c, x, y, r); c.fill();   // 숯불
    c.fillStyle = '#1a1614'; circle(c, x, y, r); c.fill();
    c.save(); circle(c, x, y, r * 0.94); c.clip();
    c.fillStyle = radial(c, x, y, r * 0.1, r, [[0, '#ff9a3a'], [0.6, '#a83a14'], [1, '#2a120a']]); c.fillRect(x - r, y - r, r * 2, r * 2);
    c.strokeStyle = '#2a2624'; c.lineWidth = r * 0.04;                       // 석쇠
    for (let k = -8; k <= 8; k++) { c.beginPath(); c.moveTo(x + k * r * 0.12, y - r); c.lineTo(x + k * r * 0.12, y + r); c.stroke(); }
    c.restore();
    c.strokeStyle = '#4a4440'; c.lineWidth = r * 0.06; circle(c, x, y, r * 0.96); c.stroke();
    for (const [ox, oy, rot] of [[-0.05, -0.18, -0.25], [0.05, 0.22, -0.15]]) {   // 갈비 두 대: 뼈 + 펼친 고기
      c.save(); c.translate(x + ox * r, y + oy * r); c.rotate(rot);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.roundRect(-r * 0.66, -r * 0.13, r * 1.34, r * 0.3, r * 0.1); c.fill();
      c.fillStyle = radial(c, -r * 0.1, -r * 0.05, 0, r * 0.7, [[0, '#a85a2e'], [0.7, '#7a3a1a'], [1, '#4a200e']]); c.beginPath(); c.roundRect(-r * 0.6, -r * 0.16, r * 1.08, r * 0.3, r * 0.1); c.fill();
      c.strokeStyle = 'rgba(255,220,180,0.25)'; c.lineWidth = r * 0.012; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-r * 0.55, -r * 0.1 + i * r * 0.06); c.quadraticCurveTo(0, -r * 0.13 + i * r * 0.07, r * 0.42, -r * 0.1 + i * r * 0.06); c.stroke(); }   // 기름 결
      c.strokeStyle = '#2a120a'; c.lineWidth = r * 0.025; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-r * 0.48 + i * r * 0.17, -r * 0.15); c.lineTo(-r * 0.56 + i * r * 0.17, r * 0.13); c.stroke(); }   // 석쇠 자국
      c.fillStyle = '#efe2c8'; c.beginPath(); c.roundRect(r * 0.42, -r * 0.08, r * 0.3, r * 0.14, r * 0.07); c.fill();   // 뼈
      c.restore();
    }
    c.fillStyle = '#6cbf4a'; blob(c, x + r * 0.62, y - r * 0.55, r * 0.22, R, 0.3, 10); c.fill();   // 상추 · 마늘
    for (const [gx, gy] of [[0.5, 0.62], [0.62, 0.5]]) { c.fillStyle = '#f6efdc'; c.beginPath(); c.ellipse(x + gx * r, y + gy * r, r * 0.06, r * 0.04, 0.5, 0, TAU); c.fill(); }
  },
};

// 음식만 그리기(위에서 본 모양). 3D 맛집 카드(lab/food-card)가 비스듬히 눌러 접시 위에 얹는다
export const drawDish = (c, id, x, y, r, R) => DISH[id]?.(c, x, y, r, R);
export const foodRng = rng;

// 카드 한 장(5:7). canvas 크기에 맞춰 그린다
export function drawFood(cv, f) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, u = W / 500, R = rng(4100 + Number(f.no) * 97);
  c.save(); c.scale(u, u);
  const g = c.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, f.bg[0]); g.addColorStop(1, f.bg[1]); c.fillStyle = g; c.fillRect(0, 0, 500, 700);
  c.strokeStyle = 'rgba(255,255,255,0.04)'; c.lineWidth = 2; for (let k = -700; k < 500; k += 26) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 700, 700); c.stroke(); }   // 식탁보 결
  c.strokeStyle = f.acc; c.globalAlpha = 0.55; c.lineWidth = 2; c.beginPath(); c.roundRect(18, 18, 464, 664, 22); c.stroke(); c.globalAlpha = 1;
  c.lineWidth = 4; for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = sx > 0 ? 30 : 470, y = sy > 0 ? 30 : 670; c.beginPath(); c.moveTo(x, y + sy * 26); c.lineTo(x, y); c.lineTo(x + sx * 26, y); c.stroke(); }
  c.fillStyle = f.acc; c.font = `800 17px ${GEO}`; c.textBaseline = 'alphabetic'; c.letterSpacing = '3px';
  c.textAlign = 'left'; c.fillText(`NO.F${f.no} · FOOD CARD`, 48, 70);
  c.textAlign = 'right'; c.fillText(f.cityEn, 452, 70);
  c.letterSpacing = '0px';
  DISH[f.id](c, 250, 300, 170, R);
  c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 10;
  c.font = `900 ${f.dish.length > 3 ? 66 : 76}px ${KR}`; c.fillText(f.dish, 250, 568);
  c.shadowBlur = 0; c.fillStyle = f.acc; c.font = `800 25px ${KR}`; c.fillText(`${f.city} 맛집`, 250, 608);
  c.fillStyle = 'rgba(255,255,255,0.72)'; c.font = `600 17px ${KR}`; c.fillText(f.line, 250, 640);
  c.strokeStyle = f.acc; c.globalAlpha = 0.5; c.setLineDash([8, 7]); c.lineWidth = 2; c.beginPath(); c.moveTo(60, 482); c.lineTo(440, 482); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  c.fillStyle = f.acc; c.font = `700 13px ${GEO}`; c.letterSpacing = '3px'; c.fillText(f.en, 250, 502); c.letterSpacing = '0px';   // 큰 이름(위 끝 ≈ 513) 위에 겹치지 않게
  c.restore();
}
