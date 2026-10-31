// 주행 기록 공급. 지금은 시연용 가상 기록 파일을 읽는다.
// 게임과 화면은 여기서 정리한 기록만 받는다. 실차와 연결할 수 있는지는 아직 확인하지 않았다(V4 기준서 10절).
// 한 여정 = 1구간(서울→평택) + 2구간(평택→대전). 기록 이름은 여정 글자 + 구간 번호(A1·A2·B1·B2).
export const LOGS = { A1: './data/drive-log-A1.json', A2: './data/drive-log-A2.json', B1: './data/drive-log-B1.json', B2: './data/drive-log-B2.json' };

export async function loadLog(id) {
  const res = await fetch(LOGS[id]);
  if (!res.ok) throw new Error(`기록 ${id}를 읽지 못했습니다 (${res.status})`);
  return normalize(id, await res.json());
}

export function normalize(id, raw) {
  let dist = 0;
  const records = raw.records.map((r, i, all) => {
    if (i) dist += haversine(all[i - 1], r);
    return { ...r, dist };
  });
  const events = records.filter(r => r.event);
  const find = name => events.find(e => e.event === name);
  const count = name => events.filter(e => e.event === name).length;
  const charge = find('charge_start'), chargeEnd = find('charge_end'), fuel = find('fuel_start'), fuelEnd = find('fuel_end');
  // 구간 끝 정차: 충전·주유·도착 주차. 게임은 이 정차 동안 한 판이다.
  const stop = charge ? { kind: 'charge', from: charge.value, to: chargeEnd?.value ?? null, min: Math.round(((chargeEnd?.t ?? charge.t) - charge.t) / 60) }
    : fuel ? { kind: 'fuel', min: Math.round(((fuelEnd?.t ?? fuel.t) - fuel.t) / 60) }
    : { kind: 'park' };
  const endEvent = charge || fuel || find('arrive');
  return {
    id, journey: raw.journey, leg: raw.leg, title: raw.title, date: raw.date, start: raw.start, from: raw.from, to: raw.to, road: raw.road ?? null,
    vehicle: raw.vehicle, label: raw.label, synthetic: raw.synthetic === true,
    records, events, totalKm: dist / 1000,
    durationMin: (records.at(-1).t - records[0].t) / 60,
    endDist: endEvent ? endEvent.dist : dist,
    stop,
    summary: {
      tunnels: count('tunnel_in'),
      rests: events.filter(e => e.event === 'stop' && e.place === 'rest_area').length,
      rains: count('rain_on'),
      windows: count('window_open'),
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
