// 여정 공급 (UFO 놀이, 2026-11-11 r2): 요청한 여정 id 를 그대로 읽는다. 모르는 id 를 다른 시연 기록(C1)으로 바꾸지 않는다.
//   Native 모드: 앱 자산 /assets/journeys/<id>.json (기존 전달 계약) · PC 시연: data/drive-log-<id>.json
//   실패는 종류를 나눠 알린다: 잘못된 id · 없는 기록 · 파일 오류 · 자료 오류 · 길 놀이 불가(위치가 빠졌거나 너무 짧음).
//   길 놀이를 못 만들어도 일기 · 이동 기록은 그대로다(이 화면은 놀이만 막는다).
import { normalize, loadLog, hasLog, LOGS } from '../../src/source.js';

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export class JourneyError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const okPoint = r => r && Number.isFinite(r.t) && Number.isFinite(r.lat) && Number.isFinite(r.lon) && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180;

export async function loadJourney(id, { native = false } = {}) {
  if (!ID_RE.test(String(id))) throw new JourneyError('bad-id', '여행 기록 이름이 올바르지 않아요.');
  // 파일이 아니라 코드로 만드는 시연 여정(G1 = 서울 → 강릉)은 앱과 같은 공급(loadLog)으로 읽는다(11/12: 첫 화면의 잠깐 놀이에서 들어온다)
  if (!native && hasLog(id) && !Object.hasOwn(LOGS, id)) {
    let log;
    try { log = await loadLog(id); } catch { throw new JourneyError('json', '여행 기록을 만들지 못했어요.'); }
    if (!(log.totalKm > 0.5)) throw new JourneyError('no-route', '길이 너무 짧아 길 놀이를 만들 수 없어요.');
    return log;
  }
  const url = native ? `/assets/journeys/${id}.json` : new URL(`../../data/drive-log-${id}.json`, import.meta.url);
  let res;
  try { res = await fetch(url); } catch { throw new JourneyError('network', '여행 기록 파일을 불러오지 못했어요.'); }
  if (res.status === 404) throw new JourneyError('missing', `여행 기록 ${id} 를 찾지 못했어요.`);
  if (!res.ok) throw new JourneyError('http', `여행 기록 파일을 읽지 못했어요 (${res.status}).`);
  let raw;
  try { raw = await res.json(); } catch { throw new JourneyError('json', '여행 기록 파일이 깨져 있어요.'); }
  const recs = Array.isArray(raw?.records) ? raw.records : null;
  if (!recs || recs.length < 2) throw new JourneyError('no-route', '위치 기록이 없어 길 놀이를 만들 수 없어요.');
  if (!recs.every(okPoint)) throw new JourneyError('no-route', '위치가 빠진 구간이 있어 길 놀이를 만들 수 없어요.');
  const log = normalize(id, raw);
  if (!(log.totalKm > 0.5)) throw new JourneyError('no-route', '길이 너무 짧아 길 놀이를 만들 수 없어요.');
  return log;
}

// 도시 카드를 줄 수 있는 기록인가: 마지막 정차가 도착(주차)이어야 한다. 중간 충전 · 주유에서 끝난 구간은 여행 도착이 아니다
export const arrivedAtEnd = log => log.stop?.kind === 'park' && log.events.some(e => e.event === 'arrive');
