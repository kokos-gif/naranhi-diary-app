// 카드 뒷면 지도의 투영. 브라우저(뒷면 그리기)와 tools(지도 자료 자르기)가 같은 식을 쓴다.
// 경도·위도 → 기준점에서 잰 km(동쪽 X · 북쪽 Y) → th 만큼 돌림 → 카드 좌표(1000×1400 판).
import { SEOUL } from './places.js';

export const BOX = { x0: 150, y0: 330, x1: 820, y1: 1130 };   // 길이 들어가는 칸
export const WIN = { x0: 56, y0: 262, x1: 944, y1: 1168 };    // 바탕 지도가 보이는 창

export function makeProj(place, line) {
  const TH = place.th * Math.PI / 180;
  const LON0 = place.lon0 ?? +((SEOUL.ll[0] + place.ll[0]) / 2).toFixed(2);
  const LAT0 = place.lat0 ?? +((SEOUL.ll[1] + place.ll[1]) / 2).toFixed(2);
  const COS0 = Math.cos(LAT0 * Math.PI / 180);
  const toKm = ([lon, lat]) => {
    const X = (lon - LON0) * COS0 * 111.32, Y = (lat - LAT0) * 110.57;
    return [X * Math.cos(TH) - Y * Math.sin(TH), X * Math.sin(TH) + Y * Math.cos(TH)];
  };
  const fromKm = ([x, y]) => {
    const X = x * Math.cos(TH) + y * Math.sin(TH), Y = -x * Math.sin(TH) + y * Math.cos(TH);
    return [LON0 + X / (COS0 * 111.32), LAT0 + Y / 110.57];
  };
  const RK = line.map(toKm);
  const ext = RK.reduce((e, [x, y]) => [Math.min(e[0], x), Math.min(e[1], y), Math.max(e[2], x), Math.max(e[3], y)], [1e9, 1e9, -1e9, -1e9]);
  const SC = Math.min((BOX.x1 - BOX.x0) / (ext[2] - ext[0]), (BOX.y1 - BOX.y0) / (ext[3] - ext[1]));   // 카드 px / km
  const OX = (BOX.x0 + BOX.x1) / 2 - (ext[0] + ext[2]) / 2 * SC, OY = (BOX.y0 + BOX.y1) / 2 + (ext[1] + ext[3]) / 2 * SC;
  const scr = ([X, Y]) => [OX + X * SC, OY - Y * SC];
  const unscr = ([x, y]) => [(x - OX) / SC, (OY - y) / SC];
  return { TH, LON0, LAT0, toKm, fromKm, RK, SC, OX, OY, scr, unscr };
}
