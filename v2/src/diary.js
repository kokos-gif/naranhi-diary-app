// 여행 카드·그림일기에서 들어온 판(from=home/diary)은 같은 여행에 놀이 기록과 도장을 남긴다.
// 개발용 직접 진입(from 없음)은 아무 일도 하지 않는다 → 도장도 남기지 않는다.
// 화면(play.html)을 고치지 않으려고 필요한 요소와 스타일 링크를 여기서 넣는다. 놀이 규칙·점수에는 손대지 않고, 여기서 오류가 나도 놀이는 계속된다.
import { memoryCard, memCardHtml } from '../../src/memory.js';
import { hasLog } from '../../src/source.js';
import { journalOf, pickStickers, addStickers } from '../../src/journal.js';   // 그림일기 한 장에 붙는 공룡 스티커(11/10 A안)
import { grantCity, cityOf } from '../../ufo/src/reward.js';   // 상위 카드(11/12 대표: 잠깐 놀이를 끝까지 하면 도착 도시 상위 카드 — UFO 놀이와 같은 보관함)
import { arrivedAtEnd } from '../../ufo/src/journey.js';      // 도착 판정은 UFO 놀이와 같은 함수 하나(11/12 코드리뷰)

const qs = new URLSearchParams(location.search);
const fromHome = qs.get('from') === 'home';
const fromDiary = fromHome || qs.get('from') === 'diary';
const requestedLog = qs.get('log');
const KEY = hasLog(requestedLog) ? requestedLog : 'A1'; // play.js와 같은 기록 선택 규칙
const PLAYS = 'escort-plays', DEX = 'escort-v2-grades';   // 여정별 놀이 기록(옛 판과 같이 쓴다) · v2 누적 도감(칸별 장수)
let finished = false;

// 깨진 값은 빈 객체로 읽는다. 저장소 자체가 막혀 있으면 예외가 그대로 올라간다(부르는 쪽이 저장 실패로 다룬다).
function readObj(key) {
  const raw = localStorage.getItem(key);
  try { const v = JSON.parse(raw || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
// 옛 저장값(숫자)도 읽는다(src/main.js 의 playOf 와 같은 규칙).
const playOf = (plays, id) => { const v = plays[id]; return typeof v === 'number' ? { n: v, cards: [] } : { n: v?.n || 0, cards: Array.isArray(v?.cards) ? v.cards : [] }; };

function css() {
  if (document.getElementById('diaryCss')) return;
  const l = document.createElement('link'); l.id = 'diaryCss'; l.rel = 'stylesheet'; l.href = './diary.css';
  document.head.appendChild(l);
}

// 시작 화면: 그날의 추억 카드와 차의 한마디. 이미 놀았던 여정이면 도장이 붙은 채로 보인다.
export function diaryStart(log) {
  if (!fromDiary) return;
  try {
    css();
    const sub = document.getElementById('startSub');
    if (!sub || document.getElementById('diaryStart')) return;
    let n = 0;
    try { n = playOf(readObj(PLAYS), KEY).n; } catch { /* 읽기가 막혀도 카드는 보인다(도장 없이) */ }
    sub.insertAdjacentHTML('afterend', `<div id="diaryStart">${memCardHtml(memoryCard(log), { size: 'big', stamped: n > 0, plays: n })}</div>`);
  } catch (e) { console.warn('그림일기 연결(시작 화면) 실패', e); }
}

// 놀이 끝: 이 여정의 놀이 횟수를 1 올리고, 이번 판에서 얻은 칸을 남기고, 결과 화면에 도장 찍힌 카드를 붙인다. 한 판에 한 번만.
export function diaryFinish(log, G) {
  if (!fromDiary || finished) return;
  finished = true;
  try {
    css();
    const got = Object.entries(G?.grades ?? {}).filter(([, v]) => v > 0);   // [칸, 장수] 예: ['raptorA', 2]
    let n = 0, saved = false, dexSaved = false;
    try {
      const plays = readObj(PLAYS), old = plays[KEY], cur = playOf(plays, KEY);
      n = cur.n;
      // v2 칸은 'v2:' 를 붙여 옛 판 카드 id 와 섞이지 않게 한다. 다른 여정 값과 이 여정의 다른 항목은 그대로 둔다.
      plays[KEY] = { ...(old && typeof old === 'object' ? old : {}), n: cur.n + 1, cards: [...new Set([...cur.cards, ...got.map(([k]) => 'v2:' + k)])] };
      localStorage.setItem(PLAYS, JSON.stringify(plays));
      n = cur.n + 1; saved = true;
      const dex = readObj(DEX);
      for (const [k, v] of got) dex[k] = (Number(dex[k]) || 0) + v;
      localStorage.setItem(DEX, JSON.stringify(dex));
      dexSaved = true;
    } catch (e) { console.warn('그림일기 저장 실패', e); }
    // 놀이의 흔적: 잡은 공룡 가운데 대표 몇 마리를 그날 일기의 구간에 스티커로. 이미 붙은 스티커와 아이가 고른 장면은 덮어쓰지 않는다
    let stuck = 0;
    if (saved) { try { stuck = addStickers(KEY, pickStickers(G?.trail, journalOf(log))); } catch (e) { console.warn('공룡 스티커 저장 실패', e); } }
    // 상위 카드: 도착(주차)까지 간 기록이고 그 도시 카드가 있으면 받는다. 같은 여행은 한 번만(grantCity 가 센다)
    let upper = null;
    if (saved && cityOf(log) && arrivedAtEnd(log)) { try { const r = grantCity({ ...log, id: KEY }); if (r.ok && r.card) upper = r; } catch (e) { console.warn('상위 카드 저장 실패', e); } }

    // 저장하지 못했으면 새 도장을 찍은 척하지 않는다: 카드는 저장돼 있던 상태 그대로 보이고, 못 했다고 한 줄로 알린다.
    const fail = !saved ? '놀이 기록을 저장하지 못했어요' : !dexSaved ? '모은 카드를 저장하지 못했어요' : '';
    const card = memCardHtml(memoryCard(log), { size: 'big', stamped: n > 0, plays: n, delay: saved ? 1900 : 0 });
    const line = document.getElementById('resLine'), again = document.getElementById('again');
    if (line && !document.getElementById('diaryEnd')) {
      line.insertAdjacentHTML('afterend', `<div id="diaryEnd">${card}${stuck ? `<p class="car-say">일기에 공룡 스티커 ${stuck}장을 붙였어요</p>` : ''}${upper ? `<p class="car-say">${upper.card.name} 상위 카드${upper.dup ? '는 이미 받았어요' : '를 받았어요'}</p>` : ''}${fail ? `<p class="car-say fail">${fail}</p>` : ''}</div>`);
    }
    if (again && !document.getElementById('diaryBack')) {
      const b = document.createElement('button');
      b.type = 'button'; b.id = 'diaryBack'; b.className = 'btn diary-back'; b.textContent = '일기로 돌아가기';
      b.addEventListener('click', () => { location.href = fromHome ? `../home.html?trip=${encodeURIComponent(KEY)}` : `../index.html?diary=${encodeURIComponent(KEY)}`; });
      again.parentNode.insertBefore(b, again);
    }
  } catch (e) { console.warn('그림일기 연결(결과 화면) 실패', e); }
}
