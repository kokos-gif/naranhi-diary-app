// 2D 노선 지도: 기록 화면(크게)과 게임 미니맵(작게). 북쪽이 위다.
import { pointAtDist } from './source.js';

export function makeMap(canvas, log, { big = false } = {}) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, pad = big ? 56 : 30;
  const recs = log.records, kx = Math.cos(recs[0].lat * Math.PI / 180);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const r of recs) { const x = r.lon * kx; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, r.lat); maxY = Math.max(maxY, r.lat); }
  const sc = Math.min((W - 2 * pad) / (maxX - minX), (H - 2 * pad) / (maxY - minY));
  const ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
  const P = r => [ox + (r.lon * kx - minX) * sc, H - oy - (r.lat - minY) * sc];

  const base = document.createElement('canvas');
  base.width = W; base.height = H;
  const b = base.getContext('2d');
  b.fillStyle = big ? '#eaf1df' : 'rgba(234,241,223,.93)';
  b.beginPath(); b.roundRect(0, 0, W, H, big ? 18 : 26); b.fill();

  const line = (from, to, color, width) => {
    b.strokeStyle = color; b.lineWidth = width; b.lineJoin = b.lineCap = 'round'; b.beginPath();
    for (let i = from; i <= to; i++) { const [x, y] = P(recs[i]); i === from ? b.moveTo(x, y) : b.lineTo(x, y); }
    b.stroke();
  };
  const lw = big ? 8 : 6;
  line(0, recs.length - 1, '#cfc6ae', lw + 4);
  line(0, recs.length - 1, '#e8834e', lw);
  // 비 온 구간은 파란 선
  let rainFrom = null;
  recs.forEach((r, i) => {
    if (r.event === 'rain_on') rainFrom = i;
    if (r.event === 'rain_off' && rainFrom !== null) { line(rainFrom, i, '#4aa3df', lw); rainFrom = null; }
  });

  const icon = (r, color, text) => {
    const [x, y] = P(r), rad = big ? 15 : 13;
    b.fillStyle = color; b.strokeStyle = '#fff'; b.lineWidth = 3;
    b.beginPath(); b.arc(x, y, rad, 0, Math.PI * 2); b.fill(); b.stroke();
    b.fillStyle = '#fff'; b.font = `bold ${big ? 14 : 12}px "Malgun Gothic", sans-serif`; b.textAlign = 'center'; b.textBaseline = 'middle';
    b.fillText(text, x, y + 1);
  };
  for (const e of log.events) {
    if (e.event === 'tunnel_in') icon(e, '#3b4048', '굴');
    else if (e.event === 'stop' && e.place === 'rest_area') icon(e, '#2f7de1', 'P');
    else if (e.event === 'charge_start') icon(e, '#e3a400', '⚡');
    else if (e.event === 'fuel_start') icon(e, '#d9534f', '주');
    else if (e.event === 'rain_on') icon(e, '#4aa3df', '비');
  }
  const tag = (r, text) => {
    const [x, y] = P(r);
    b.font = `bold ${big ? 20 : 22}px "Malgun Gothic", sans-serif`; b.textAlign = 'left'; b.textBaseline = 'middle';
    b.lineWidth = 5; b.strokeStyle = '#fff'; b.strokeText(text, x + 14, y); b.fillStyle = '#1f2a33'; b.fillText(text, x + 14, y);
    b.fillStyle = '#1f2a33'; b.beginPath(); b.arc(x, y, big ? 7 : 8, 0, Math.PI * 2); b.fill();
  };
  const short = name => (name || '').replace('시청', '');
  tag(recs[0], short(log.from));
  tag(recs.at(-1), short(log.to));
  if (big) {
    b.font = '13px "Malgun Gothic", sans-serif'; b.fillStyle = '#6b7068'; b.textAlign = 'left';
    b.fillText('굴 터널 · P 휴게소 · 비 비 온 구간 · ⚡ 충전 · 주 주유 · 북쪽이 위 · © OpenStreetMap', 16, H - 16);
  }

  return {
    draw(dist) {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(base, 0, 0);
      if (dist == null) return;
      const [x, y] = P(pointAtDist(log, dist));
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1f2a33'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    },
  };
}
