// 추억 카드: 놀이를 하지 않아도 여정이 끝나면 보관함에 남는 한 장(기획서 v2.0 3번 "여정 기록 · 게임을 하지 않아도 기본 추억 카드").
// 기록에서만 만든다 → 같은 기록 = 같은 카드. 색은 그날의 길·날씨·시간이고(빗길 청록 · 밤길 남색 · 노을길 복숭아 · 맑은 낮 하늘),
// 색에 따른 등급·희귀도·보상 차이는 없다. 놀이를 마치면 이 카드에 도장("우리 차, 내가 지켰어")이 붙는다.
// 도장 여부는 보관함의 놀이 횟수(localStorage escort-plays)로 본다. 18장 도감(cards.js)은 놀이 보상이라 따로 간다.
export const MOOD = {
  rain:  { name: '빗길',   tone: '청록',   a: '#167b7d', b: '#62c6b6' },
  night: { name: '밤길',   tone: '남색',   a: '#17224f', b: '#4b5fa6' },
  dusk:  { name: '노을길', tone: '복숭아', a: '#d9603a', b: '#ffbe85' },
  day:   { name: '맑은 낮', tone: '하늘',  a: '#2d7ad6', b: '#9bd6ff' },
};
const hourOf = start => Number(String(start ?? '12:00').split(':')[0]) || 0;
// 비가 한 번이라도 왔으면 빗길. 아니면 출발 시각으로 낮·노을·밤(level.js 의 daypart 와 같은 경계).
export function moodOf(log) {
  if (log.summary?.rains) return 'rain';
  const h = hourOf(log.start);
  return h >= 18 || h < 6 ? 'night' : h >= 16 ? 'dusk' : 'day';
}
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
// 차의 한 줄(글루온 11/07: 일기의 화자는 우리 차). 신호에서 온 사실만, 기록 → 문장 틀이라 같은 기록이면 같은 문장. 생성형 아님.
// 규칙: 와이퍼는 추정이라 "같아", 얼굴·이모지 없음, 한 줄.
// 11/10: 일기답게 짧게. 앞은 본 것을 낱말로 늘어놓고("비 온 것 같은 길, 터널 둘, 휴게소 한 번") 끝에만 한 마디 한다("25분 충전하며 쉬었어").
const MOOD_LINE = { rain: '비 온 것 같은 길', night: '어두운 밤길', dusk: '노을 지는 길', day: '맑은 낮 길' };
export function carLine(log) {
  const s = log.summary ?? {}, parts = [MOOD_LINE[moodOf(log)]];
  if (s.tunnels) parts.push(`터널 ${['', '하나', '둘', '셋', '넷'][s.tunnels] ?? s.tunnels + '개'}`);
  if (s.rests) parts.push(`휴게소 ${['', '한', '두', '세', '네'][s.rests] ?? s.rests} 번`);
  const st = log.stop ?? {};
  if (st.kind === 'charge') parts.push(`${st.min ? st.min + '분 ' : ''}충전하며 쉬었어`);
  else if (st.kind === 'fuel') parts.push(`주유하고 ${st.min ? st.min + '분 ' : ''}쉬었어`);
  else parts.push(`${log.to}에 도착해서 주차했어`);
  return parts.join(', ') + '.';
}
export const CAR_THANKS = '고마워, 오늘 길 잘 지켜줬어.';
export function memoryCard(log) {
  const mood = moodOf(log), m = MOOD[mood];
  const h = Math.floor(log.durationMin / 60), mm = Math.round(log.durationMin % 60);
  return {
    id: `mem-${log.id}`, mood, moodName: m.name, tone: m.tone,
    date: log.date, dow: DOW[new Date(log.date + 'T00:00:00').getDay()], start: log.start,
    title: `${log.to}에 간 길`, from: log.from, to: log.to, line: carLine(log),
    facts: [`${h ? h + '시간 ' : ''}${mm}분`, `${log.totalKm.toFixed(0)}km`, `${m.name} · ${m.tone}`],
  };
}
// 카드 HTML. size: 'mini'(보관함 줄) · 'big'(결과 화면). stamped 면 도장, delay(ms) 면 도장이 그때 찍힌다(결과 연출).
export function memCardHtml(c, { stamped = false, plays = 0, size = 'mini', delay = 0 } = {}) {
  const stamp = stamped ? `<span class="stamp" style="animation-delay:${delay}ms"><i>우리 차</i><b>내가 지켰어</b>${plays > 1 ? `<small>${plays}번</small>` : ''}</span>` : '';
  return `<div class="mem ${size}" data-mood="${c.mood}" style="--ma:${MOOD[c.mood].a};--mb:${MOOD[c.mood].b}">
    <span class="mem-sky"></span><span class="mem-road"></span>
    <small class="mem-date">${c.date.slice(5).replace('-', '/')} <i>${c.dow}</i></small>
    <b class="mem-title">${c.title}</b>
    <em class="mem-sub">${size === 'big' ? `${c.from} → ${c.to} · ${c.start} 출발` : c.moodName}</em>
    ${size === 'big' ? `<q class="mem-line">${c.line}</q>` : ''}
    ${stamp}</div>`;
}
