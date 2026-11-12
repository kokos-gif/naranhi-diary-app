// 날씨 카드를 평면 그림 한 장으로(앱의 일기 · 수집함용, WebGL 없이).
// 3D 카드의 판들을 정면에서 본 그대로 겹쳐 그린다: 정면에서는 깊이 d 의 판이 ext 자리에 그대로 보인다(원근 배율 k 로 키운 판이 k 만큼 작아 보이므로).
// 눈송이 · 빛 알갱이도 같은 식으로 찍고, 난수는 3D 카드(world.js)와 같은 순서로 써서 같은 그림이 나오게 한다.
// 번개는 번쩍인 순간(still), 움직이는 것(차 · 안개 띠 · 빗줄기)은 멈춘 자리.
import { WEATHERS, SKIES, palette } from './palette.js';
import { sceneSpecs } from './scene.js';
import { glassPrint } from './print.js';
import { rngFrom } from '../city-card2/draw.js';

const DCAM = 2.6, WIN_W = 0.93, WIN_H = 1.33, FOCUS = 3.05, TAU = Math.PI * 2;
export const weatherById = id => WEATHERS.find(w => w.id === id) ?? null;
export const skyById = id => SKIES.find(s => s.id === id) ?? null;
export { WEATHERS, SKIES, palette };

const colorOf = c => (typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c);
function points(o, s, rnd, ppu, L, T) {
  const col = colorOf(s.color);
  o.save(); if (s.add) o.globalCompositeOperation = 'lighter';
  for (let j = 0; j < s.n; j++) {
    const d = s.d0 + rnd() * (s.d1 - s.d0), k = (DCAM + d) / DCAM, x = (rnd() - 0.5) * 2.6 * k, y = (rnd() * 2 - 1) * 0.95 * k;
    rnd(); rnd();                                                            // 떨어지는 빠르기 · 흔들림 자리(3D 와 같은 순서)
    const cx = x / k, cy = y / k; if (Math.abs(cx) > 0.5 || Math.abs(cy) > 0.7) continue;
    const r = 0.41 * s.size / (FOCUS + d) * ppu, px = (cx - L) * ppu, py = (T - cy) * ppu;   // 크게 볼 때 화면에 찍히는 크기
    const g = o.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, col); g.addColorStop(0.45, col); g.addColorStop(1, 'rgba(255,255,255,0)');
    o.globalAlpha = s.opacity * (s.sprite === 'bokeh' ? 0.45 : 0.9); o.fillStyle = g; o.beginPath(); o.arc(px, py, r, 0, TAU); o.fill();
  }
  o.restore();
}

// width = 그림 너비(px). print = 유리 인쇄(제목 · 날짜 · 수치)를 올릴지
export function flatCard(wId, skyId, { width = 300, print = true } = {}) {
  const w = weatherById(wId), s = skyById(skyId); if (!w || !s) return null;
  return flatFrom(palette(w, s), sceneSpecs, print ? glassPrint : null, width);
}
// 판 목록(specs) · 유리 인쇄(printFn)를 받아 평면 그림 한 장(맛집 카드 등 같은 무대의 다른 카드도 쓴다)
export function flatFrom(P, specs, printFn, width = 300) {
  const rnd = rngFrom(P.seed), ppu = width / WIN_W, L = -WIN_W / 2, T = WIN_H / 2;
  const out = document.createElement('canvas'); out.width = Math.round(width); out.height = Math.round(WIN_H * ppu);
  const o = out.getContext('2d');
  for (const sp of specs(P, rnd).sort((a, b) => b.d - a.d)) {
    if (sp.points) { points(o, sp, rnd, ppu, L, T); continue; }
    let [x0, x1, y0, y1] = sp.ext;
    // 넓은 판은 창 자리만 그린다. 단 이어지는 무늬(빗줄기, repeat)는 판 크기 그대로(잘라 그리면 가장자리 이음 복사가 창 안으로 접혀 촘촘해진다 — 11/12 코드리뷰 1)
    if (x1 - x0 > 2 && !sp.repeat) { x0 = Math.max(x0, L - 0.02); x1 = Math.min(x1, -L + 0.02); y0 = Math.max(y0, -T - 0.02); y1 = Math.min(y1, T + 0.02); }   // 넓은 판은 창 자리만
    const p = Math.min(sp.ppu, ppu * 1.5), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round((x1 - x0) * p)); cv.height = Math.max(1, Math.round((y1 - y0) * p));
    const c = cv.getContext('2d'); c.lineCap = 'round'; c.lineJoin = 'round';
    sp.draw(c, x => (x - x0) * p, y => (y1 - y) * p, v => v * p);           // 그리지 않을 판도 그린다(난수 순서를 3D 와 맞춘다)
    const alpha = sp.opacity === 0 ? (sp.still ?? 0) : (sp.opacity ?? 1);
    if (alpha <= 0) continue;
    o.save(); o.globalAlpha = alpha; if (sp.add) o.globalCompositeOperation = 'lighter';
    o.drawImage(cv, (x0 - L) * ppu, (T - y1) * ppu, (x1 - x0) * ppu, (y1 - y0) * ppu); o.restore();
  }
  if (printFn) printFn(o, x => (x - L) * ppu, y => (T - y) * ppu, v => v * ppu, P, false);
  return out;
}
