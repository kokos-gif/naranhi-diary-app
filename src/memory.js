// 추억 카드: 놀이를 하지 않아도 여정이 끝나면 보관함에 남는 한 장(기획서 v2.0 3번 "여정 기록 · 게임을 하지 않아도 기본 추억 카드").
// 기록에서만 만든다 → 같은 기록 = 같은 카드. 색은 그날의 길·날씨·시간이고(빗길 청록 · 밤길 남색 · 노을길 복숭아 · 맑은 낮 하늘),
// 색에 따른 등급·희귀도·보상 차이는 없다. 놀이를 마치면 이 카드에 놀이 도장("지켰어요")이 붙는다.
// 도장 여부는 보관함의 놀이 횟수(localStorage escort-plays)로 본다. 18장 도감(cards.js)은 놀이 보상이라 따로 간다.
export const MOOD = {
  rain:  { name: '와이퍼 켠 날', tone: '청록', a: '#167b7d', b: '#62c6b6' },
  night: { name: '밤길',   tone: '남색',   a: '#17224f', b: '#4b5fa6' },
  dusk:  { name: '늦은 오후', tone: '복숭아', a: '#d9603a', b: '#ffbe85' },
  day:   { name: '낮길', tone: '하늘',  a: '#2d7ad6', b: '#9bd6ff' },
};
const hourOf = start => Number(String(start ?? '12:00').split(':')[0]) || 0;
// 비가 한 번이라도 왔으면 빗길. 아니면 출발 시각으로 낮·노을·밤(level.js 의 daypart 와 같은 경계).
export function moodOf(log) {
  if (log.summary?.rains) return 'rain';
  const h = hourOf(log.start);
  return h >= 18 || h < 6 ? 'night' : h >= 16 ? 'dusk' : 'day';
}
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
// 이동 기록 한 줄(11/12 브랜드 "나란히 다이어리": 차의 1인칭 독백 대신 기록의 사실을 명사형으로 — 11/07 글루온 "차가 화자"를 대신한다).
// 신호에서 온 사실만, 기록 → 문장 틀이라 같은 기록이면 같은 줄. 생성형 아님. 와이퍼로 비를 단정하지 않는다("와이퍼 사용"만 적는다).
const MOOD_LINE = { rain: '와이퍼 사용', night: '밤길', dusk: '늦은 오후', day: '낮길' };
export function carLine(log) {
  const s = log.summary ?? {}, parts = [MOOD_LINE[moodOf(log)]];
  if (s.tunnels) parts.push(`터널 ${s.tunnels}곳`);
  if (s.rests) parts.push(`휴게소 ${s.rests}번`);
  const st = log.stop ?? {};
  if (st.kind === 'charge') parts.push(st.min ? `충전 ${st.min}분` : '충전');
  else if (st.kind === 'fuel') parts.push(st.min ? `주유 ${st.min}분` : '주유');
  else parts.push(`${log.to} 도착 · 주차`);
  return parts.join(' · ');
}
export const CAR_THANKS = '이 일기에 놀이 도장이 찍혔어요.';   // 이름은 옛 그대로(부르는 곳 유지). 차의 말이 아니라 알림이다
export const CAR_ASK = '정차 중에 잠깐 놀이를 할 수 있어요.';
export function memoryCard(log) {
  const mood = moodOf(log), m = MOOD[mood];
  const t = Math.max(0, Math.round(Number(log.arriveMin ?? log.durationMin) || 0)), h = Math.floor(t / 60), mm = t % 60;   // 출발 → 도착(일기와 같은 기준, 11/12 코드리뷰 2)
  return {
    id: `mem-${log.id}`, mood, moodName: m.name, tone: m.tone,
    date: log.date, dow: DOW[new Date(log.date + 'T00:00:00').getDay()], start: log.start,
    title: `${log.to}에 간 길`, from: log.from, to: log.to, line: carLine(log),
    facts: [`${h ? h + '시간 ' : ''}${mm}분`, `${log.totalKm.toFixed(0)}km`, `${m.name} · ${m.tone}`],
  };
}
// 카드 HTML. size: 'mini'(보관함 줄) · 'big'(결과 화면). stamped 면 도장, delay(ms) 면 도장이 그때 찍힌다(결과 연출).
export function memCardHtml(c, { stamped = false, plays = 0, size = 'mini', delay = 0 } = {}) {
  const stamp = stamped ? `<span class="stamp" style="animation-delay:${delay}ms"><i>놀이 도장</i><b>지켰어요</b>${plays > 1 ? `<small>${plays}번</small>` : ''}</span>` : '';
  return `<div class="mem ${size}" data-mood="${c.mood}" style="--ma:${MOOD[c.mood].a};--mb:${MOOD[c.mood].b}">
    <span class="mem-sky"></span><span class="mem-road"></span>
    <small class="mem-date">${c.date.slice(5).replace('-', '/')} <i>${c.dow}</i></small>
    <b class="mem-title">${c.title}</b>
    <em class="mem-sub">${size === 'big' ? `${c.from} → ${c.to} · ${c.start} 출발` : c.moodName}</em>
    ${size === 'big' ? `<span class="mem-line">${c.line}</span>` : ''}
    ${stamp}</div>`;
}
