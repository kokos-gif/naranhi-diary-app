// 첫 화면 수집 카드(공룡 · UFO)의 안쪽 깊이 그림 — 11/12 재구성("앞 3장 = 수집 3종").
// 카드 앞면이 "창"이고, 그 안에 깊이가 다른 판(하늘 · 해나 행성 · 먼 언덕 · 가까운 땅 · 스티커 · 유리 인쇄)이 있다.
// 기울이면 판마다 다르게 움직여 입체로 보인다(home.js 의 addLayer 가 깊이에 따라 크기와 자리를 맞춘다).
// 아직 놀이로 받지 않은 카드는 같은 판 위에 그림자 실루엣과 "잠깐 놀이로 받기"만 보인다 — 가진 것처럼 보이지 않게.
// 빛살 무늬 · 밝은 바탕 위 빨간 원은 쓰지 않는다(해는 크림색 원 + 망점 고리).

const TAU = Math.PI * 2;
export const PAL = {
  dino: { kr: '공룡 카드', en: 'DINO CARD', night: false, horizon: -0.2,
    sky: [[0, '#2b1680'], [0.35, '#a11fd0'], [0.62, '#ff4f9a'], [0.86, '#ff9a3d'], [1, '#ffd98a']],
    far: ['#e964b4', '#8d2fb8'], near: ['#8434c8', '#4b1790'], ground: ['#ffc27a', '#ff7f5a'], shade: 'rgba(10,6,50,0.4)' },
  ufo: { kr: 'UFO 카드', en: 'UFO CARD', night: true, horizon: -0.3,
    sky: [[0, '#04051a'], [0.45, '#0c1546'], [0.8, '#173a78'], [1, '#2b8aa0']],
    far: ['#1e2f78', '#0f1746'], near: ['#121a50', '#0a0f30'], ground: ['#22357e', '#0c1440'], shade: 'rgba(120,230,255,0.16)' },
};

// 씨앗 난수: 같은 카드 = 같은 별 자리(Math.random 을 쓰지 않는다)
function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function vgrad(ctx, Y, y0, y1, stops) { const g = ctx.createLinearGradient(0, Y(y0), 0, Y(y1)); for (const [t, c] of stops) g.addColorStop(t, c); return g; }
function ridge(ctx, X, Y, x0, x1, base, amp, f1, f2, ph, bottom) {
  ctx.beginPath(); ctx.moveTo(X(x0), Y(bottom));
  for (let x = x0; x <= x1 + 1e-6; x += 0.01) ctx.lineTo(X(x), Y(base + amp * (Math.sin(x * f1 + ph) * 0.6 + Math.sin(x * f2 + ph * 2) * 0.4)));
  ctx.lineTo(X(x1), Y(bottom)); ctx.closePath();
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// 그림자 실루엣: 스티커 모양만 남기고 어두운 보라로 칠한다(받기 전 카드)
function silhouette(img) {
  const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1a1446'; g.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * kind: 'dino' | 'ufo'
 * o = { img(불러온 스티커 그림), locked, name(한국어 이름), grade('A' | 'B' | 'C' | null), gradeText, seed }
 */
export function stickerLayers(kind, o) {
  const P = PAL[kind], H0 = P.horizon, R = rng(o.seed ?? 7);
  const stars = Array.from({ length: kind === 'ufo' ? 70 : 26 }, () => [R() * 2 - 1, H0 + 0.1 + R() * 1.0, R()]);
  const town = Array.from({ length: 16 }, (_, i) => [-0.9 + i * 0.12 + R() * 0.03, 0.05 + R() * 0.16, R()]);
  const L = [];
  // 1) 하늘: 위에서 수평선까지 색 번짐, 별(밤) 또는 가는 띠(낮)
  L.push({ d: 1.6, ext: [-1.05, 1.05, -1.15, 1.15], ppu: 200, draw: (ctx, X, Y, S) => {
    ctx.fillStyle = vgrad(ctx, Y, 1.15, H0, P.sky); ctx.fillRect(X(-1.05), Y(1.15), S(2.1), S(2.3));
    if (P.night) for (const [x, y, a] of stars) { ctx.fillStyle = `rgba(255,255,255,${0.35 + a * 0.55})`; ctx.beginPath(); ctx.arc(X(x), Y(y), S(0.003 + a * 0.005), 0, TAU); ctx.fill(); }
    else for (let i = 0; i < 8; i++) { ctx.fillStyle = `rgba(255,255,255,${0.16 - i * 0.017})`; ctx.fillRect(X(-1.05), Y(H0 + 0.05 + i * i * 0.006), S(2.1), S(0.004 + i * 0.001)); }
  } });
  // 2) 해(낮) 또는 고리 행성(밤): 빛살 없이 둥근 빛무리 + 망점 고리
  L.push({ d: 1.15, ext: [-0.8, 0.8, -0.25, 1.0], ppu: 240, draw: (ctx, X, Y, S) => {
    const ox = kind === 'ufo' ? -0.2 : 0.2, oy = kind === 'ufo' ? 0.44 : 0.36, r = kind === 'ufo' ? 0.075 : 0.11;
    const glow = ctx.createRadialGradient(X(ox), Y(oy), S(r * 0.6), X(ox), Y(oy), S(r * 3.2));
    glow.addColorStop(0, P.night ? 'rgba(170,200,255,0.42)' : 'rgba(255,240,190,0.6)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(X(ox - r * 3.4), Y(oy + r * 3.4), S(r * 6.8), S(r * 6.8));
    if (!P.night) {                                                   // 망점 고리(공룡 카드 그림과 같은 문법)
      const step = 0.03;
      for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) {
        const x = ox + (i + (j & 1) * 0.5) * step, y = oy + j * step * 0.87, dd = Math.hypot(x - ox, y - oy);
        if (dd > r * 1.15 && dd < r * 3) { ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.beginPath(); ctx.arc(X(x), Y(y), S(0.0085 * (1 - (dd - r) / (r * 2.2))), 0, TAU); ctx.fill(); }
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = S(0.004); ctx.beginPath(); ctx.arc(X(ox), Y(oy), S(r * 1.18), 0, TAU); ctx.stroke();
      ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(X(ox), Y(oy), S(r), 0, TAU); ctx.fill();
    } else {                                                          // 고리 행성
      const pg = ctx.createLinearGradient(X(ox - r), Y(oy + r), X(ox + r), Y(oy - r)); pg.addColorStop(0, '#cdb8ff'); pg.addColorStop(1, '#6f7fe0');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(X(ox), Y(oy), S(r), 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(X(ox), Y(oy)); ctx.rotate(-0.35); ctx.strokeStyle = 'rgba(255,224,138,0.85)'; ctx.lineWidth = S(0.008);
      ctx.beginPath(); ctx.ellipse(0, 0, S(r * 1.9), S(r * 0.5), 0, 0, TAU); ctx.stroke(); ctx.restore();
    }
  } });
  // 3) 먼 언덕(낮) · 먼 산줄기(밤)
  L.push({ d: 0.75, ext: [-0.95, 0.95, -1.0, 0.25], ppu: 240, draw: (ctx, X, Y) => {
    ridge(ctx, X, Y, -0.95, 0.95, H0 + 0.07, 0.045, 7, 15, 0.6 + (kind === 'ufo' ? 2 : 0), -1.0); ctx.fillStyle = vgrad(ctx, Y, H0 + 0.12, -1.0, [[0, P.far[0]], [1, P.far[1]]]); ctx.fill();
  } });
  // 4) 가까운 땅: 공룡은 언덕 + 모래 땅, UFO 는 불 켜진 작은 마을 + 길
  L.push({ d: 0.42, ext: [-0.85, 0.85, -1.0, 0.1], ppu: 280, draw: (ctx, X, Y, S) => {
    if (kind === 'ufo') {
      for (const [x, h, a] of town) {
        const w = 0.07 + a * 0.04, top = H0 - 0.02 + h * 0.6;
        ctx.fillStyle = P.near[0]; ctx.fillRect(X(x), Y(top), S(w), S(top - (H0 - 0.12)));
        ctx.fillStyle = 'rgba(255,224,138,0.75)';
        for (let wy = top - 0.025; wy > H0 - 0.08; wy -= 0.03) for (let wx = x + 0.012; wx < x + w - 0.012; wx += 0.022) if ((Math.floor(wx * 97 + wy * 61) & 3) === 0) ctx.fillRect(X(wx), Y(wy), S(0.008), S(0.01));
      }
      ctx.fillStyle = vgrad(ctx, Y, H0 - 0.08, -1.0, [[0, P.ground[0]], [1, P.ground[1]]]); ctx.fillRect(X(-0.85), Y(H0 - 0.08), S(1.7), S(1.1));
      ctx.strokeStyle = 'rgba(143,233,255,0.55)'; ctx.lineWidth = S(0.006); ctx.setLineDash([S(0.04), S(0.03)]);
      ctx.beginPath(); ctx.moveTo(X(-0.85), Y(H0 - 0.2)); ctx.lineTo(X(0.85), Y(H0 - 0.14)); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ridge(ctx, X, Y, -0.85, 0.85, H0 + 0.005, 0.03, 9, 21, 2.1, -1.0); ctx.fillStyle = vgrad(ctx, Y, H0 + 0.04, -1.0, [[0, P.near[0]], [1, P.near[1]]]); ctx.fill();
      ctx.fillStyle = vgrad(ctx, Y, H0 - 0.06, -1.0, [[0, P.ground[0]], [1, P.ground[1]]]); ctx.fillRect(X(-0.85), Y(H0 - 0.06), S(1.7), S(1.0));
    }
  } });
  // 5) 스티커(공룡 · UFO). 받기 전에는 실루엣
  L.push({ d: 0.15, ext: [-0.52, 0.52, -0.7, 0.62], ppu: 560, draw: (ctx, X, Y, S) => {
    const img = o.img; if (!img) return;
    const src = img, iw = src.width, ih = src.height;   // 11/12 대표("비어 있으니 휑하다 · 전수 노출"): 받기 전에도 실루엣 대신 제 그림. 위 「아직 없음」 딱지로 구분
    const tw = kind === 'ufo' ? 0.8 : 0.84, th = tw * ih / iw, cx = 0, foot = kind === 'ufo' ? -0.16 : -0.5;
    const top = kind === 'ufo' ? 0.08 + th / 2 : foot + th;
    if (kind === 'ufo') {                                             // 끌어당김 빛(UFO 아래로 퍼지는 옅은 원뿔)
      const g = ctx.createLinearGradient(0, Y(top - th * 0.6), 0, Y(H0 - 0.15)); g.addColorStop(0, o.locked ? 'rgba(160,170,255,0.12)' : 'rgba(143,233,255,0.34)'); g.addColorStop(1, 'rgba(143,233,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X(-0.1), Y(top - th * 0.62)); ctx.lineTo(X(0.1), Y(top - th * 0.62)); ctx.lineTo(X(0.3), Y(H0 - 0.15)); ctx.lineTo(X(-0.3), Y(H0 - 0.15)); ctx.closePath(); ctx.fill();
    } else { ctx.fillStyle = P.shade; ctx.beginPath(); ctx.ellipse(X(cx), Y(foot + 0.01), S(tw * 0.34), S(0.035), 0, 0, TAU); ctx.fill(); }
    if (o.locked) { ctx.save(); ctx.globalAlpha = 0.9; }
    ctx.drawImage(src, X(cx - tw / 2), Y(top), S(tw), S(th));
    if (o.locked) ctx.restore();
  } });
  // 6) 유리 인쇄: 안쪽 가는 틀 · 모서리 꺾쇠 · 위 딱지 · 아래 이름판(받기 전에는 "잠깐 놀이로 받기")
  L.push({ d: 0.003, ext: [-0.5, 0.5, -0.7, 0.7], ppu: 640, draw: (ctx, X, Y, S) => {
    const w = 0.93, h = 1.33, m = 0.035, x0 = -w / 2 + m, y0 = h / 2 - m, x1 = w / 2 - m, y1 = -h / 2 + m;
    ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = S(0.0035); rr(ctx, X(x0), Y(y0), S(x1 - x0), S(y0 - y1), S(0.03)); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = S(0.008);
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const cx = sx > 0 ? x0 + 0.025 : x1 - 0.025, cy = sy > 0 ? y0 - 0.025 : y1 + 0.025, Ln = 0.06;
      ctx.beginPath(); ctx.moveTo(X(cx + sx * Ln), Y(cy)); ctx.lineTo(X(cx), Y(cy)); ctx.lineTo(X(cx), Y(cy - sy * Ln)); ctx.stroke();
    }
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `800 ${S(0.03)}px Pretendard, sans-serif`; ctx.fillText(`${P.en}  ·  ${P.kr}`, X(x0 + 0.06), Y(y0 - 0.055));
    if (o.locked) {                                                   // 받기 전: 등급 대신 「아직 없음」 딱지(가진 것처럼 보이지 않게)
      const gw = 0.2, gx = x1 - 0.05 - gw, gy = y0 - 0.055;
      rr(ctx, X(gx), Y(gy + 0.028), S(gw), S(0.056), S(0.028)); ctx.fillStyle = 'rgba(13,14,19,0.82)'; ctx.fill();
      ctx.strokeStyle = 'rgba(242,238,227,0.7)'; ctx.lineWidth = S(0.004); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `900 ${S(0.03)}px Pretendard, sans-serif`; ctx.fillText('아직 없음', X(gx + gw / 2), Y(gy)); ctx.textAlign = 'left';
    }
    if (o.grade && !o.locked) {                                       // 등급 딱지(받은 카드만)
      const gw = 0.16, gx = x1 - 0.05 - gw, gy = y0 - 0.055;
      rr(ctx, X(gx), Y(gy + 0.028), S(gw), S(0.056), S(0.028)); ctx.fillStyle = 'rgba(13,14,19,0.78)'; ctx.fill();
      ctx.strokeStyle = { A: '#ffe08a', B: '#dfe6f2', C: '#f0b48a' }[o.grade] ?? '#fff'; ctx.lineWidth = S(0.004); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `900 ${S(0.03)}px Pretendard, sans-serif`; ctx.fillText(o.gradeText ?? o.grade, X(gx + gw / 2), Y(gy));
    }
    // 아래 이름판
    const by = y1 + 0.2;
    const pg = ctx.createLinearGradient(0, Y(by), 0, Y(y1)); pg.addColorStop(0, 'rgba(13,14,19,0)'); pg.addColorStop(0.35, 'rgba(13,14,19,0.72)'); pg.addColorStop(1, 'rgba(13,14,19,0.9)');
    ctx.fillStyle = pg; ctx.fillRect(X(x0), Y(by), S(x1 - x0), S(by - y1));
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    if (o.locked) {
      // 그림 안 글자는 단추가 아니다 — 상태만 말하고, 시작은 옆 정보 판의 실제 단추로(코덱스 감사 S05)
      ctx.font = `900 ${S(0.062)}px Pretendard, sans-serif`; ctx.fillText(o.name || '아직 모으지 않은 카드', X(0), Y(y1 + 0.105));
      ctx.font = `700 ${S(0.03)}px Pretendard, sans-serif`; ctx.fillStyle = 'rgba(242,238,227,0.8)'; ctx.fillText('이 여행에서 놀이를 하면 내 카드가 돼요', X(0), Y(y1 + 0.05));
    } else {
      ctx.font = `900 ${S(0.075)}px Pretendard, sans-serif`; ctx.fillText(o.name ?? '', X(0), Y(y1 + 0.11));
      ctx.font = `700 ${S(0.028)}px Pretendard, sans-serif`; ctx.fillStyle = 'rgba(242,238,227,0.8)'; ctx.fillText(o.sub ?? '', X(0), Y(y1 + 0.05));
    }
  } });
  return L;
}

// 뒷면(뒤집었을 때): 검은 판 · 무지개 가는 테 · 이름 · 바코드
export function stickerBack(kind, label) {
  const P = PAL[kind], c = document.createElement('canvas'); c.width = 512; c.height = 732;
  const g = c.getContext('2d'), hg = g.createLinearGradient(0, 0, 512, 732);
  [['#ff8fd0', 0], ['#ffe08a', 0.3], ['#8fe9ff', 0.6], ['#b79bff', 1]].forEach(([col, t]) => hg.addColorStop(t, col));
  g.fillStyle = '#0d0e13'; g.fillRect(0, 0, 512, 732);
  g.strokeStyle = hg; g.lineWidth = 3; g.beginPath(); g.roundRect(22, 22, 468, 688, 22); g.stroke();
  g.strokeStyle = 'rgba(242,238,227,0.25)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(38, 38, 436, 656, 16); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f2eee3';
  g.font = '900 54px Pretendard, sans-serif'; g.fillText(P.kr, 256, 330);
  g.font = '700 22px Pretendard, sans-serif'; g.fillStyle = '#a9aec2'; g.fillText(label ?? '나란히 다이어리', 256, 392);
  g.font = '800 16px Pretendard, sans-serif'; g.fillText(`${P.en} · NARANHI DIARY`, 256, 600);
  for (let x = 176, i = 0; x < 336; i++) { const w = 2 + ((i * 7) % 5); g.fillStyle = '#f2eee3'; g.fillRect(x, 630, w, 34); x += w + 3 + ((i * 3) % 4); }
  return c;
}
