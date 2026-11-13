// 주행 기록 공급. 지금은 시연용 가상 기록 파일을 읽는다.
// 게임과 화면은 여기서 정리한 기록만 받는다. 실차와 연결할 수 있는지는 아직 확인하지 않았다(V4 기준서 10절).
// 한 여정 = 1구간(서울→평택) + 2구간(평택→대전). 기록 이름은 여정 글자 + 구간 번호(A1·A2·B1·B2).
export const LOGS = { A1: './data/drive-log-A1.json', A2: './data/drive-log-A2.json', B1: './data/drive-log-B1.json', B2: './data/drive-log-B2.json', C1: './data/drive-log-C1.json' };

// 파일이 아니라 코드로 만드는 시연 여정. G1 = 서울 → 강릉: 완성 카드 시안(lab/city-card2)의 강릉 가상 구간을 그대로 읽는다.
// 그래서 카드 뒷면 · 그림일기 · 놀이가 같은 날짜 · 같은 길 · 같은 사건을 본다. 평택 기록에 강릉 그림을 붙이지 않는다.
const DEMO = {
  G1: async () => {
    const dir = new URL('../lab/city-card2/', import.meta.url);
    const [{ demoLegs }, { ROUTE }, { BASE }] = await Promise.all([import(new URL('trip.js', dir)), import(new URL('route-seoul-gangneung.js', dir)), import(new URL('basemap-seoul-gangneung.js', dir))]);
    const legs = demoLegs('gangneung', ROUTE, BASE), leg = legs[0];
    // 시안 자료는 source: 'synthetic' 으로 적는다 → 앱의 표시(synthetic: true)로 통일한다. 표시가 없다고 실제 기록으로 보지 않는다.
    const log = normalize('G1', { ...leg, journey: 'G', leg: 1, synthetic: true, label: '시연용 가상 주행 기록', title: '새벽에 떠난 길' });
    log.demo = { city: 'gangneung', legs };          // 첫 화면이 완성 카드와 기록 뒷면을 그릴 때 쓴다
    return log;
  },
};
const demoCache = new Map();
export const hasLog = id => typeof id === 'string' && (Object.hasOwn(LOGS, id) || Object.hasOwn(DEMO, id));
export async function loadLog(id) {
  if (Object.hasOwn(DEMO, id)) {
    // 만들기가 한 번 실패하면 실패를 붙잡아 두지 않고 지운다 → 다시 불러오기 단추 · 다음 화면에서 새로 시도한다(11/12 코드리뷰 낮음)
    if (!demoCache.has(id)) demoCache.set(id, DEMO[id]().then(withPassage).catch(e => { demoCache.delete(id); throw e; }));
    const log = await demoCache.get(id);
    if (log.passage) return log;
    // 경계 자료를 한 번 못 읽었으면(지나온 길 없음) 그 상태로 굳히지 않고 다음에 다시 붙여 본다(코덱스 7절 9)
    const again = withPassage(log); demoCache.set(id, again); return again;
  }
  if (!Object.hasOwn(LOGS, id)) throw new Error(`기록 ${id}를 찾지 못했습니다`);
  const res = await fetch(new URL(LOGS[id].replace('./', '../'), import.meta.url));   // 어느 화면에서 불러도 같은 자리를 읽는다
  if (!res.ok) throw new Error(`기록 ${id}를 읽지 못했습니다 (${res.status})`);
  return withPassage(normalize(id, await res.json()));
}

// 지나온 길(src/passage.js · 2차 연구 9절 s1~s3): 지나온 시 · 군, 도 경계, 해 뜨는 쪽 시간을 기록에 붙인다.
// 경계 자료를 못 읽으면(오프라인 · Node 검사) passage 없이 그대로 돌려준다 — 일기는 passage 가 없으면 그 줄을 빼고 만든다.
let regionsP = null;
async function withPassage(log) {
  try {
    regionsP ??= Promise.all([import('./passage.js'), fetch(new URL('../lab/korea-map/data/kr-municipalities-2018-topo.json', import.meta.url)).then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))))])
      .then(([m, topo]) => ({ m, regions: m.decodeRegions(topo) }));
    const { m, regions } = await regionsP;
    log.passage = m.passage(log, regions);
  } catch { regionsP = null; }
  return log;
}
// 일기 지도(11/12 대표: 그림 대신 실제로 지나온 길): 지나온 길과 같은 경계 자료(시군구)를 그대로 쓴다. 못 읽으면 null → 일기는 길만 그린다
export async function koreaRegions() {
  try {
    regionsP ??= Promise.all([import('./passage.js'), fetch(new URL('../lab/korea-map/data/kr-municipalities-2018-topo.json', import.meta.url)).then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))))])
      .then(([m, topo]) => ({ m, regions: m.decodeRegions(topo) }));
    return (await regionsP).regions;
  } catch { regionsP = null; return null; }
}

// 함께 탄 자리(11/12 대표 D1 승인 · src/proof.js): 좌석 착석 신호로 몇 자리에 앉았는지만 담는다. 누구인지는 담지 않는다.
// 실차 수신 전이라 시연용 가상 값이다(기록에 seats 가 있으면 그것을 쓴다). 순서 = 운전석 · 조수석 · 뒷줄 왼쪽 · 가운데 · 오른쪽.
const DEMO_SEATS = { G1: [1, 1, 1, 0, 1], A1: [1, 1, 1, 0, 0], A2: [1, 1, 1, 0, 0], B1: [1, 1, 1, 0, 1], B2: [1, 1, 1, 0, 1], C1: [1, 1, 0, 0, 1] };
// 가상 좌석은 시연 기록(synthetic: true)에만 붙인다. 실제 기록에 좌석 값이 없으면 지어 채우지 않고 null(= 받지 못함)로 둔다(코덱스 C4)
const seatsOf = (id, raw) => (Array.isArray(raw.seats) ? raw.seats.map(Boolean) : raw.synthetic === true ? DEMO_SEATS[id]?.map(Boolean) ?? null : null);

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
    // 수신 단계의 지원 여부·품질을 보존해 소비자가 미수신을 정상 신호로 오인하지 않게 한다.
    ...Object.fromEntries(['capabilities', 'q', 'quality', 'status', 'supported', 'available', 'valid', 'stale'].filter(k => Object.hasOwn(raw, k)).map(k => [k, raw[k]])),
    seats: seatsOf(id, raw),
    records, events, totalKm: dist / 1000,
    durationMin: (records.at(-1).t - records[0].t) / 60,   // 기록 전체(끝 정차 · 충전 포함)
    arriveMin: ((endEvent ? endEvent.t : records.at(-1).t) - records[0].t) / 60,   // 출발 → 도착(일기의 도착 시각과 같은 기준. 끝 충전 · 주유는 빼고 따로 적는다 — 11/12 코드리뷰 2)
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
