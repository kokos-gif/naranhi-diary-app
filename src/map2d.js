// 2D 노선 지도: 기록 화면(크게)과 게임 미니맵(작게). 북쪽이 위다.
import { pointAtDist } from './source.js';

export function makeMap(canvas, log, { big = false } = {}) {
  // 캔버스를 크게(고해상도) 잡아도 선·글씨 비율이 같도록 k배 한다(10/31: 미니맵이 작고 흐렸다)
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, k = W / (big ? 560 : 300), pad = (big ? 56 : 34) * k;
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
  b.beginPath(); b.roundRect(0, 0, W, H, (big ? 18 : 26) * k); b.fill();

  const line = (from, to, color, width) => {
    b.strokeStyle = color; b.lineWidth = width; b.lineJoin = b.lineCap = 'round'; b.beginPath();
    for (let i = from; i <= to; i++) { const [x, y] = P(recs[i]); i === from ? b.moveTo(x, y) : b.lineTo(x, y); }
    b.stroke();
  };
  const lw = (big ? 8 : 9) * k;
  line(0, recs.length - 1, '#cfc6ae', lw + 4);
  line(0, recs.length - 1, '#e8834e', lw);
  // 비 온 구간은 파란 선
  let rainFrom = null;
  recs.forEach((r, i) => {
    if (r.event === 'rain_on') rainFrom = i;
    if (r.event === 'rain_off' && rainFrom !== null) { line(rainFrom, i, '#4aa3df', lw); rainFrom = null; }
  });

  const icon = (r, color, text) => {
    const [x, y] = P(r), rad = (big ? 15 : 15) * k;
    b.fillStyle = color; b.strokeStyle = '#fff'; b.lineWidth = 3 * k;
    b.beginPath(); b.arc(x, y, rad, 0, Math.PI * 2); b.fill(); b.stroke();
    b.fillStyle = '#fff'; b.font = `bold ${(big ? 14 : 14) * k}px "Malgun Gothic", sans-serif`; b.textAlign = 'center'; b.textBaseline = 'middle';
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
    b.font = `bold ${(big ? 20 : 26) * k}px "Malgun Gothic", sans-serif`; b.textAlign = 'left'; b.textBaseline = 'middle';
    b.lineWidth = 6 * k; b.strokeStyle = '#fff'; b.strokeText(text, x + 14 * k, y); b.fillStyle = '#1f2a33'; b.fillText(text, x + 14 * k, y);
    b.fillStyle = '#1f2a33'; b.beginPath(); b.arc(x, y, (big ? 7 : 9) * k, 0, Math.PI * 2); b.fill();
  };
  const short = name => (name || '').replace('시청', '');
  tag(recs[0], short(log.from));
  tag(recs.at(-1), short(log.to));
  if (big) {
    b.font = `${13 * k}px "Malgun Gothic", sans-serif`; b.fillStyle = '#6b7068'; b.textAlign = 'left';
    b.fillText(`굴 터널 · P 휴게소 · 비 비 온 구간 · ⚡ 충전 · 주 주유 · 북쪽이 위 · ${log.road ? log.road + ' · ' : ''}© OpenStreetMap`, 16 * k, H - 16 * k);
  }

  return {
    draw(dist) {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(base, 0, 0);
      if (dist == null) return;
      const [x, y] = P(pointAtDist(log, dist));
      // 지금 자리: 빨간 우리 차 점 + 퍼지는 고리
      const pulse = (performance.now() / 900) % 1;
      ctx.strokeStyle = `rgba(255,90,78,${1 - pulse})`; ctx.lineWidth = 4 * k; ctx.beginPath(); ctx.arc(x, y, (12 + pulse * 18) * k, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff5a4e'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * k;
      ctx.beginPath(); ctx.arc(x, y, 12 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    },
  };
}
