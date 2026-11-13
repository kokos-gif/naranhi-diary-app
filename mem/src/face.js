// 카드 짝 찾기의 앞면 그림: 3D 카드(lab/city-card2)를 정면에서 본 모습을 한 장의 2D 그림으로 만든다.
// 3D 카드와 같은 판 목록 · 같은 씨앗을 그대로 쓴다(makeWorld 에 "판을 바로 그리는" addLayer 를 넘긴다).
//   3D 카드의 판은 깊이 d 만큼 뒤에 있지만 (DCAM + d) / DCAM 배로 커져 있어서, 정면에서 보면 원래 ext 크기 그대로 보인다.
//   그래서 판마다 ext 를 창(WIN_W × WIN_H, 가운데 0,0) 위에 그대로 겹치면 정면 모습이 된다. 움직임(tick) · 기울기 무지개는 없다.
// 판 16장을 동시에 살려 두지 않으려는 것(그리기 1번 = 그림 1장). 짝을 찾은 순간의 큰 모습도 이 그림을 쓴다.
import * as THREE from '../../vendor/three.module.js';
import { CITIES } from '../../lab/city-card2/cities.js';
import { makeWorld } from '../../lab/city-card2/deep-world.js';
import { DEEP } from '../../lab/city-card2/deep-cities.js';

const DCAM = 2.6, WIN_W = 0.93, WIN_H = 1.33;   // lab/city-card2/deep.js 와 같은 값
export const FACE_RATIO = WIN_W / WIN_H;

export function drawFace(id, { night = false, width = 320 } = {}) {
  const scene = DEEP[id], city = CITIES.find(c => c.id === id);
  if (!scene || !city) throw new Error(`3D 카드가 없는 곳: ${id}`);
  const P = scene.pals[night ? 1 : 0];
  const W = width, H = Math.round(width / FACE_RATIO), ppuF = W / WIN_W;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const o = out.getContext('2d');
  const win = [-WIN_W / 2, WIN_W / 2, -WIN_H / 2, WIN_H / 2];

  function addLayer(card, d, ext, ppu, draw, opt = {}) {
    const [x0, x1, y0, y1] = ext;
    const cx0 = Math.max(x0, win[0]), cx1 = Math.min(x1, win[1]), cy0 = Math.max(y0, win[2]), cy1 = Math.min(y1, win[3]);
    const stub = { position: { x: 0, y: 0, z: 0 }, userData: { x: 0, y: 0, k: 1 }, material: { opacity: 1 }, renderOrder: 0 };
    if (cx1 <= cx0 || cy1 <= cy0) return stub;
    const pl = Math.min(ppu, ppuF * 1.15);                                    // 창 안에 보이는 만큼만, 앞면 해상도에 맞춰 그린다
    const cw = Math.max(1, Math.round((cx1 - cx0) * pl)), ch = Math.max(1, Math.round((cy1 - cy0) * pl));
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d'); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.translate(-(cx0 - x0) * pl, -(y1 - cy1) * pl);                         // 판의 원래 좌표(왼쪽 위 = ext 의 왼쪽 위)를 그대로 쓴다
    draw(ctx, x => (x - x0) * pl, y => (y1 - y) * pl, v => v * pl);
    o.save(); if (opt.add) o.globalCompositeOperation = 'lighter'; o.globalAlpha = opt.opacity ?? 1;
    o.drawImage(cv, (cx0 - win[0]) * ppuF, (win[3] - cy1) * ppuF, (cx1 - cx0) * ppuF, (cy1 - cy0) * ppuF);
    o.restore();
    return stub;
  }
  const group = { position: { x: 0 }, add(obj) {                              // 유리 면 인쇄(이름 · 틀)는 그 그림을 맨 위에 얹는다. 빛 알갱이는 뺀다
    const img = obj?.material?.uniforms?.map?.value?.image;
    if (img) o.drawImage(img, 0, 0, W, H);
  } };
  const card = { ref: 1, group, inner: [], tick: () => {} };
  makeWorld({ THREE, addLayer, inner: m => m, DCAM, WIN_W, WIN_H })(card, P, city, scene);
  return { canvas: out, name: city.ko, night: !!P.night, look: P.name };
}
