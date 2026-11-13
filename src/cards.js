// 카드 18장: 정의·발급 규칙·앨범 저장. 발급은 규칙만 쓴다(같은 기록·같은 결과면 같은 카드, LLM 없음).
// 도감 3(잡은 랩터) + 보스 3 + 사건 4 + 희귀 3 + 도시 5. 구간 카드 6장은 도시 카드와 겹쳐 뺐다(재미 지침 P3-1·승인 대기 12 기본안).
// 등급은 반짝임 효과에 쓴다. art가 있는 카드는 그림 앞면·기록 뒷면.
import { clockOf } from './level.js';

export const CARDS = [
  { id: 'ev-tunnel', name: '터널 탐험', kind: '사건', grade: 'foil' },
  { id: 'ev-rest', name: '휴게소 보급', kind: '사건', grade: 'foil' },
  { id: 'ev-rain', name: '빗길 호위', kind: '사건', grade: 'foil' },
  { id: 'ev-night', name: '밤길 별빛', kind: '사건', grade: 'holo' },
  // 공룡 도감: 잡은 공룡이 카드가 된다(10/30 대표 결정 — 공격하고 친구가 되는 대신 "잡기")
  { id: 'dex-small', name: '꼬마 랩터', kind: '도감', grade: 'common', art: 'raptor', line: '작고 빨라서 둘씩 짝지어 달려와요' },
  { id: 'dex-mid', name: '랩터', kind: '도감', grade: 'common', art: 'raptor', line: '길가 풀숲에 숨어 있다 우리 차로 달려와요' },
  { id: 'dex-big', name: '큰 랩터', kind: '도감', grade: 'foil', art: 'raptor', line: '느리지만 튼튼해서 물풍선을 많이 맞혀야 잡혀요' },
  { id: 'boss-bronto', name: '브론토', kind: '보스', grade: 'holo', art: 'bronto', line: '터널 출구에서 목으로 길을 쓸어요' },
  { id: 'boss-trike', name: '트리케라', kind: '보스', grade: 'holo', art: 'trike', line: '긴 직선 길에서 옆으로 돌진해요' },
  { id: 'boss-stego', name: '스테고', kind: '보스', grade: 'holo', art: 'stego', line: '꼬리를 들 때만 물풍선이 닿아요' },
  { id: 'rare-nohit', name: '한 번도 안 다친 날', kind: '희귀', grade: 'poly' },
  { id: 'rare-allrings', name: '명사수', kind: '희귀', grade: 'poly' },   // 11/10 슈팅 개편: "고리 전부" → 명중률 카드(id 는 앨범 저장 때문에 그대로)
  { id: 'rare-saves', name: '아슬아슬 10번', kind: '희귀', grade: 'poly' },
  // 도시 카드 5장(10/30): 그림은 Codex 이미지 생성(assets/cards/web). 앞면 그림, 뒷면 받은 까닭·내 기록
  { id: 'city-seoul', name: '서울', kind: '도시', grade: 'foil', art: 'city-seoul', line: '강 위 다리가 많은 큰 도시' },
  { id: 'city-pyeongtaek', name: '평택', kind: '도시', grade: 'common', art: 'city-pyeongtaek', line: '크레인이 줄지어 선 항구 도시' },
  { id: 'city-cheonan', name: '천안', kind: '도시', grade: 'common', art: 'city-cheonan', line: '호두과자와 기차역의 도시' },
  { id: 'city-sejong', name: '세종', kind: '도시', grade: 'common', art: 'city-sejong', line: '호수와 지붕 정원의 새 도시' },
  { id: 'city-daejeon', name: '대전', kind: '도시', grade: 'holo', art: 'city-daejeon', line: '과학 탑과 로켓의 도시' },
];
const byId = Object.fromEntries(CARDS.map(c => [c.id, c]));

// 기록에서 우리 차가 길의 f(0~1) 지점을 지난 시각(초)
const tAt = (log, f) => (log.records.find(r => r.dist >= log.endDist * f) ?? log.records.at(-1)).t;
const arriveT = log => (log.events.find(e => ['charge_start', 'fuel_start', 'arrive'].includes(e.event)) ?? log.records.at(-1)).t;
const STOP_WORD = { charge: '충전', fuel: '주유', park: '주차' };

// 발급 규칙 표. 각 규칙은 [카드, 조건, 뒷면 문구]. 조건은 기록(lv)과 판 결과(r)만 본다.
const RULES = [
  ['ev-tunnel', (lv, r) => lv.tunnels.length > 0 && r.goldHit.tunnel > 0, lv => `우리 차가 ${clockOf(lv.log, lv.tunnels[0].t)}에 터널에 들어가서 나온 카드`],
  ['ev-rest', (lv, r) => lv.rests.length > 0 && r.supplies > 0, lv => `우리 차가 휴게소에서 ${lv.rests[0].min}분 쉬어서 나온 카드`],
  ['ev-rain', (lv, r) => lv.rains.length > 0 && r.finished, lv => `우리 차가 ${clockOf(lv.log, lv.rains[0].t)}에 와이퍼를 사용한 구간에서 나온 카드`],
  ['ev-night', (lv, r) => lv.daypart === 'night' && r.finished, lv => `우리 차가 ${lv.log.start}, 해 진 뒤에 출발해서 나온 카드`],
  ...['bronto', 'trike', 'stego'].map(kind => [
    `boss-${kind}`,
    (lv, r) => lv.bosses.some(b => b.kind === kind) && r.bossesBeaten.includes(kind),
    lv => `${lv.bosses.find(b => b.kind === kind).why} 자리에서 물방울 거품으로 잡은 카드`,
  ]),
  ...[['small', '꼬마 랩터'], ['mid', '랩터'], ['big', '큰 랩터']].map(([k, name]) => [
    `dex-${k}`, (lv, r) => (r.caughtBy?.[k] ?? 0) > 0, (lv, r) => `${name}를 물방울 거품에 가둬 트레일러에 태운 카드`,
  ]),
  ['rare-nohit', (lv, r) => r.finished && r.hits === 0, () => '한 판 내내 한 번도 안 다쳐서 나온 카드'],
  ['rare-allrings', (lv, r) => r.finished && (lv.mode === 'dino' ? (r.shots ?? 0) >= 60 && (r.accuracy ?? 0) >= 0.75 : r.ringsHit === r.totalRings),
    (lv, r) => (lv.mode === 'dino' ? `물풍선 열 번에 ${Math.round((r.accuracy ?? 0) * 10)}번을 맞혀서 나온 카드` : '고리를 하나도 안 놓쳐서 나온 카드')],
  ['rare-saves', (lv, r) => r.finished && (r.saves ?? 0) >= 10, () => '우리 차 바로 뒤에서 아슬아슬하게 10번 지켜서 나온 카드'],
  // 도시: 출발·도착 도시는 기록의 from·to, 지나는 도시는 구간 표처럼 오프라인으로 정한다
  ['city-seoul', (lv, r) => lv.log.from.includes('서울') && (r.ringsByPart[0] ?? 0) >= 0.5, lv => `우리 차가 ${lv.log.start}에 서울을 출발해서 나온 카드`],
  ['city-pyeongtaek', (lv, r) => lv.log.to.includes('평택') && r.finished, lv => `우리 차가 ${clockOf(lv.log, arriveT(lv.log))}에 평택에 닿아 ${STOP_WORD[lv.log.stop.kind]}해서 나온 카드`],
  ['city-cheonan', (lv, r) => lv.log.leg === 2 && lv.log.from.includes('평택') && (r.ringsByPart[0] ?? 0) >= 0.5, lv => `우리 차가 ${clockOf(lv.log, tAt(lv.log, 1 / 6))}쯤 천안을 지나서 나온 카드`],
  ['city-sejong', (lv, r) => lv.log.leg === 2 && lv.log.from.includes('평택') && (r.ringsByPart[2] ?? 0) >= 0.5, lv => `우리 차가 ${clockOf(lv.log, tAt(lv.log, 5 / 6))}쯤 세종 곁을 지나서 나온 카드`],
  ['city-daejeon', (lv, r) => lv.log.to.includes('대전') && r.finished, lv => `우리 차가 ${clockOf(lv.log, arriveT(lv.log))}에 대전에 도착해서 나온 카드`],
];
// 카드 뒷면은 기록된 단서만 표시한다. 와이퍼가 없다고 맑음을 단정하지 않는다.
const recOf = lv => `${lv.log.date} · ${lv.log.synthetic ? '시연 · ' : ''}${lv.rains.length ? '와이퍼 사용 · 날씨 미확인' : '날씨 미확인'}`;

// 판 결과에서 카드 발급. 같은 입력이면 같은 출력(순서 포함).
export function issue(lv, r) {
  const out = [];
  for (const [id, ok, why] of RULES) if (ok(lv, r)) out.push({ ...byId[id], why: why(lv, r), rec: recOf(lv) });
  return out;
}

// 기록만 보고 이 판에서 나올 수 있는 카드(?qa 표용)
export function possible(lv) {
  const best = { ringsByPart: [1, 1, 1], goldHit: { tunnel: 1 }, supplies: 1, finished: true, bossesBeaten: lv.bosses.map(b => b.kind), hits: 0, ringsHit: 1, totalRings: 1, saves: 10, shots: 100, accuracy: 1, caughtBy: { small: 1, mid: 1, big: 1 } };
  return issue(lv, best).map(c => c.id);
}

// 앨범: 브라우저 저장소. 막혀 있으면 이번 화면 동안만 기억한다(앱 전환 때 저장소 교체).
const KEY = 'escort-album-v1';
let memory = {};
export function loadAlbum() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return memory; }
}
export function addToAlbum(cards, when) {
  const album = loadAlbum();
  const fresh = [];
  for (const c of cards) {
    if (!album[c.id]) { album[c.id] = { count: 0, first: when, why: c.why, rec: c.rec }; fresh.push(c.id); }
    album[c.id].count++;
  }
  memory = album;
  try { localStorage.setItem(KEY, JSON.stringify(album)); } catch { /* 저장이 막혀도 게임은 계속한다 */ }
  return fresh;
}
