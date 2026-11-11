// 카드 뒷면 지도와 같은 투영(draw-more.js 와 숫자를 맞춘다)
import { ROUTE } from '../route-seoul-sokcho.js';
export { ROUTE };
export const TH = 22 * Math.PI / 180, LON0 = 127.8, LAT0 = 37.87, COS0 = Math.cos(LAT0 * Math.PI / 180);
export const toKm = ([lon, lat]) => {
  const X = (lon - LON0) * COS0 * 111.32, Y = (lat - LAT0) * 110.57;
  return [X * Math.cos(TH) - Y * Math.sin(TH), X * Math.sin(TH) + Y * Math.cos(TH)];
};
export const fromKm = ([x, y]) => {
  const X = x * Math.cos(TH) + y * Math.sin(TH), Y = -x * Math.sin(TH) + y * Math.cos(TH);
  return [LON0 + X / (COS0 * 111.32), LAT0 + Y / 110.57];
};
const RK = ROUTE.line.map(toKm);
export const BOX = { x0: 150, y0: 330, x1: 820, y1: 1130 };
const ext = RK.reduce((e, [x, y]) => [Math.min(e[0], x), Math.min(e[1], y), Math.max(e[2], x), Math.max(e[3], y)], [1e9, 1e9, -1e9, -1e9]);
export const SC = Math.min((BOX.x1 - BOX.x0) / (ext[2] - ext[0]), (BOX.y1 - BOX.y0) / (ext[3] - ext[1]));
export const OX = (BOX.x0 + BOX.x1) / 2 - (ext[0] + ext[2]) / 2 * SC, OY = (BOX.y0 + BOX.y1) / 2 + (ext[1] + ext[3]) / 2 * SC;
export const scr = ([X, Y]) => [OX + X * SC, OY - Y * SC];
export const unscr = ([x, y]) => [(x - OX) / SC, (OY - y) / SC];
// 카드에서 지도가 보이는 창(카드 좌표)
export const WIN = { x0: 56, y0: 262, x1: 944, y1: 1168 };
export const inWin = (p, m = 0) => { const [x, y] = scr(toKm(p)); return x >= WIN.x0 - m && x <= WIN.x1 + m && y >= WIN.y0 - m && y <= WIN.y1 + m; };
export const winBbox = (padDeg = 0.06) => {
  const cs = [[WIN.x0, WIN.y0], [WIN.x1, WIN.y0], [WIN.x0, WIN.y1], [WIN.x1, WIN.y1]].map(p => fromKm(unscr(p)));
  const lon = cs.map(p => p[0]), lat = cs.map(p => p[1]);
  return { s: Math.min(...lat) - padDeg, w: Math.min(...lon) - padDeg, n: Math.max(...lat) + padDeg, e: Math.max(...lon) + padDeg };
};
