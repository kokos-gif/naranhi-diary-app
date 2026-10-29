// 주행 기록 공급. 지금은 시연용 가상 기록 파일을 읽는다.
// 게임과 화면은 여기서 정리한 기록만 받는다. 실차와 연결할 수 있는지는 아직 확인하지 않았다(V4 기준서 10절).
// 한 여정 = 1구간(서울→평택) + 2구간(평택→대전). 지금 게임은 1구간만 읽는다(1단계에서 구간 선택을 붙인다).
export const LOGS = { A: './data/drive-log-A1.json', B: './data/drive-log-B1.json', A2: './data/drive-log-A2.json', B2: './data/drive-log-B2.json' };

export async function loadLog(id) {
  const res = await fetch(LOGS[id]);
  if (!res.ok) throw new Error(`기록 ${id}를 읽지 못했습니다 (${res.status})`);
  return normalize(id, await res.json());
}

function normalize(id, raw) {
  let dist = 0;
  const records = raw.records.map((r, i, all) => {
    if (i) dist += haversine(all[i - 1], r);
    return { ...r, dist };
  });
  const events = records.filter(r => r.event);
  const count = name => events.filter(e => e.event === name).length;
  const charge = events.find(e => e.event === 'charge_start');
  const chargeEnd = events.find(e => e.event === 'charge_end');
  return {
    id, title: raw.title, date: raw.date, label: raw.label, synthetic: raw.synthetic === true,
    records, events, totalKm: dist / 1000,
    durationMin: (records.at(-1).t - records[0].t) / 60,
    chargeDist: charge ? charge.dist : dist,
    summary: {
      tunnels: count('tunnel_in'),
      rests: events.filter(e => e.event === 'stop' && e.place === 'rest_area').length,
      rains: count('rain_on'),
      charge: charge ? { from: charge.value, to: chargeEnd?.value ?? null } : null,
    },
  };
}

export function pointAtDist(log, d) {
  const r = log.records;
  let i = 1;
  while (i < r.length - 1 && r[i].dist < d) i++;
  const a = r[i - 1], b = r[i];
  const f = b.dist > a.dist ? Math.min(1, Math.max(0, (d - a.dist) / (b.dist - a.dist))) : 0;
  return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f };
}

function haversine(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
