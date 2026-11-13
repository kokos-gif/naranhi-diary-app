import { hostMode } from './signals.js';
// 홈에서 시작한 네이티브 문맥도 기억하고 놀이 왕복 링크에 명시한다.
const nativeHost = hostMode() === 'native';
const hostHref = url => nativeHost ? `${url}${url.includes('?') ? '&' : '?'}host=android` : url;
// 잠깐 놀이 목록(코덱스 구조 지침 6절 · 13-1, 2026-11-12). 화면(홈 · 일기 · 수집함 · 놀이 결과)은 이름 · 시간 · 진입 주소를 여기서 읽는다.
// 놀이가 늘어도 홈 카드 3장 · 주 메뉴 3개 · 수집 3종은 자동으로 늘지 않는다. 만들지 않은 놀이는 공개 목록에 넣지 않는다(state: 'dev').
// state: 'public' = 사용자 화면, 'qa' = ?qa 에서만, 'dev' = 개발 목록에만 보관.
export const ACTIVITIES = [
  { id: 'dino', name: '공룡 놀이', desc: '길 위에서 공룡을 잡아요', time: '약 2분', path: 'v2/play.html', card: 'dino', state: 'public' },
  { id: 'ufo', name: 'UFO 놀이', desc: 'UFO를 막아 우리 차를 지켜요', time: '2분 · 3분', path: 'ufo/play.html', card: 'ufo', state: 'public' },
  // 11/12: 관광지 카드에 붙는 놀이(card: 'place' → 끝나면 지도 위 그 여행의 관광지 카드로 돌아온다)
  { id: 'mem', name: '카드 짝 찾기', desc: '앱과 번갈아 여행 카드 짝을 찾아요', time: '약 2분', path: 'mem/play.html', card: 'place', state: 'public' },
  // 다음 후보(미구현 · 공개하지 않음): 지나온 순서 — 이 여행의 장면 세 개를 시각 순서대로 놓는다(구조 지침 7절)
  { id: 'order', name: '지나온 순서', desc: '이번 여행의 장면을 순서대로 놓아요', time: '짧은 놀이', path: null, card: null, state: 'dev' },
];
export const activity = id => ACTIVITIES.find(a => a.id === id) ?? null;
export const openActivities = (qa = false) => ACTIVITIES.filter(a => a.path && (a.state === 'public' || (qa && a.state === 'qa')));

// base = 부르는 화면에서 앱 뿌리까지('./' 또는 '../'). from = 놀이가 끝나면 돌아갈 곳(home · diary).
// 수집함에서 들어갈 때도 from=home 으로 보낸다 — 놀이 기록은 from=home/diary 일 때만 그 여행에 남는다(v2/src/diary.js).
export const playHref = (id, trip, from = 'home', base = './') => {
  const a = activity(id);
  return a?.path && trip ? hostHref(`${base}${a.path}?log=${encodeURIComponent(trip)}&from=${from === 'diary' ? 'diary' : 'home'}`) : null;
};
// 놀이에서 같은 여행으로 돌아가는 주소: 일기에서 왔으면 그 일기, 그 밖에는 지도 위 그 여행의 같은 카드
export const backHref = (id, trip, from, base = '../') => {
  if (!trip) return hostHref(`${base}home.html`);
  const t = encodeURIComponent(trip);
  return hostHref(from === 'diary' ? `${base}index.html?diary=${t}` : `${base}home.html?trip=${t}&card=${activity(id)?.card ?? 'place'}`);
};
