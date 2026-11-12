// 카드 뒷면 지도와 같은 투영(../proj.js 를 그대로 쓴다). 도시는 실행 인자로 받는다.
// 사용: tools 폴더에서 node <스크립트> <도시 id>
import { byId, PLACES } from '../places.js';
import { makeProj, WIN } from '../proj.js';

export const ID = process.argv[2];
export const PLACE = byId(ID);
if (!PLACE) { console.error('도시 id 를 주세요:', PLACES.map(p => p.id).join(' | ')); process.exit(1); }
const { ROUTE } = await import(`../route-seoul-${ID}.js`);
export { ROUTE, WIN };
export const P = makeProj(PLACE, ROUTE.line);
export const { toKm, fromKm, scr, unscr, SC } = P;
export const inWin = (p, m = 0) => { const [x, y] = scr(toKm(p)); return x >= WIN.x0 - m && x <= WIN.x1 + m && y >= WIN.y0 - m && y <= WIN.y1 + m; };
export const winBbox = (padDeg = 0.06) => {
  const cs = [[WIN.x0, WIN.y0], [WIN.x1, WIN.y0], [WIN.x0, WIN.y1], [WIN.x1, WIN.y1]].map(p => fromKm(unscr(p)));
  const lon = cs.map(p => p[0]), lat = cs.map(p => p[1]);
  return { s: Math.min(...lat) - padDeg, w: Math.min(...lon) - padDeg, n: Math.max(...lat) + padDeg, e: Math.max(...lon) + padDeg };
};
