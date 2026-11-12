// 여행 카드·그림일기에서 들어온 판(from=home/diary)은 같은 여행에 놀이 기록과 도장을 남긴다.
// 개발용 직접 진입(from 없음)은 아무 일도 하지 않는다 → 도장도 남기지 않는다.
// 11/12 A3: from 은 돌아갈 곳일 뿐 저장 허용 조건이 아니다. 시험 판(?bot=…, idle 포함)은 사용자 저장(도장 · 공룡 도감 · 일기 스티커 · 도시 상위 카드)을 하지 않는다.
//   QA 로 꼭 저장해 봐야 할 때만 주소에 &savebot=1 을 명시한다(그때는 사용자 보관함에 쓴다 — 확인 뒤 직접 되돌린다).
// 화면(play.html)을 고치지 않으려고 필요한 요소와 스타일 링크를 여기서 넣는다. 놀이 규칙·점수에는 손대지 않고, 여기서 오류가 나도 놀이는 계속된다.
import { memoryCard, memCardHtml } from '../../src/memory.js';
import { hasLog } from '../../src/source.js';
import { journalOf, pickStickers, addStickers } from '../../src/journal.js';   // 그림일기 한 장에 붙는 공룡 스티커(11/10 A안)
import { grantCity, cityOf, readStore, writeStore, WHY } from '../../ufo/src/reward.js';   // 상위 카드(11/12 대표: 잠깐 놀이를 끝까지 하면 도착 도시 상위 카드 — UFO 놀이와 같은 보관함) · 저장값 읽기/쓰기(없음 · 정상 · 손상 · 접근 불가)
import { arrivedAtEnd } from '../../ufo/src/journey.js';      // 도착 판정은 UFO 놀이와 같은 함수 하나(11/12 코드리뷰)

const qs = new URLSearchParams(location.search);
const fromHome = qs.get('from') === 'home';
const fromDiary = fromHome || qs.get('from') === 'diary';
const TEST = qs.has('bot'), SAVE = fromDiary && hasLog(qs.get('log') ?? 'A1') && (!TEST || qs.get('savebot') === '1');   // 시험 판은 기본 무저장(A3)
const requestedLog = qs.get('log');
const KEY = requestedLog ?? 'A1'; // play.js 와 같은 기록 선택 규칙(모르는 id 는 A1 로 바꾸지 않는다 — play.js 가 실패 판을 띄운다. 11/12 코드리뷰 5)
const PLAYS = 'escort-plays', DEX = 'escort-v2-grades', DIARY = 'escort-diary-v1';   // 여정별 놀이 기록(옛 판과 같이 쓴다) · v2 누적 도감(칸별 장수) · 그림일기(스티커 · 고른 장면)
// 이 판의 결과 id(한 판 한 번). 벽시계는 이 id 에만 쓰고 놀이 규칙에는 쓰지 않는다
const RESULT_ID = `${KEY}-v2-${Date.now().toString(36)}`;
let finished = false;

// 옛 저장값(숫자)도 읽는다(src/main.js 의 playOf 와 같은 규칙).
const playOf = (plays, id) => { const v = plays[id]; return typeof v === 'number' ? { n: v, cards: [] } : { n: v?.n || 0, cards: Array.isArray(v?.cards) ? v.cards : [] }; };

function css() {
  if (document.getElementById('diaryCss')) return;
  const l = document.createElement('link'); l.id = 'diaryCss'; l.rel = 'stylesheet'; l.href = './diary.css';
  document.head.appendChild(l);
}

// ── 한 판의 저장(11/12 A1 · A2) ──
// 구성(도장 · 도감 · 일기 스티커 · 상위 카드)마다 결과 { ok, why } 를 run.parts 에 남긴다. 다시 저장하면 실패한 구성만 다시 하고, 성공한 구성은 다시 더하지 않는다.
// 열쇠 하나 = 쓰기 한 번 = 구성 하나. 여러 열쇠를 한 번에 쓰는 것으로 가정하지 않는다.
// 읽기가 손상 · 접근 불가면 그 열쇠는 쓰지 않는다(원문 그대로) → 실패로 알린다. 없음만 빈 값으로 시작한다.

// 놀이 횟수 +1 과 이 여행에서 받은 칸의 누적 목록(중복 없음, 'v2:종류등급'). 다른 여정 값 · 이 여정의 다른 항목(옛 카드 id · UFO 대표 ufo 등)은 그대로 둔다
function stampDino(key, got) {
  const r = readStore(PLAYS); if (!r.ok) return { ok: false, why: r.why };
  const plays = r.v, old = plays[key], cur = playOf(plays, key);
  plays[key] = { ...(old && typeof old === 'object' ? old : {}), n: cur.n + 1, cards: [...new Set([...cur.cards, ...got.map(([k]) => 'v2:' + k)])] };
  const w = writeStore(PLAYS, plays);
  return w.ok ? { ok: true, n: cur.n + 1 } : { ok: false, why: w.why };
}
// 누적 공룡 도감에 이번 판의 장수를 더한다(받은 칸이 없으면 쓰지 않는다)
function addDex(got) {
  if (!got.length) return { ok: true };
  const r = readStore(DEX); if (!r.ok) return { ok: false, why: r.why };
  const dex = { ...r.v };
  for (const [k, v] of got) dex[k] = (Number(dex[k]) || 0) + v;
  return writeStore(DEX, dex);
}
// 그날 일기의 구간에 대표 공룡 스티커. 이미 붙은 스티커와 아이가 고른 장면은 덮어쓰지 않는다(journal.js 의 addStickers).
// journal.js 는 깨진 일기 저장값을 빈 값으로 읽으므로, 여기서 먼저 상태를 보고 손상 · 막힘이면 부르지 않는다(원문 보존)
function stickDiary(key, picks) {
  let fresh;
  try { fresh = typeof picks === 'function' ? picks() : picks ?? []; } catch { return { ok: false, why: 'pick' }; }
  if (!fresh.length) return { ok: true, n: 0 };
  const r = readStore(DIARY); if (!r.ok) return { ok: false, why: r.why };
  try { return { ok: true, n: addStickers(key, fresh) }; } catch { return { ok: false, why: 'write' }; }
}
// 상위 카드: 같은 여행은 한 번만(grantCity 가 (여정 id, 장소)로 센다)
function upperCard(log) { try { return grantCity(log); } catch { return { ok: false, why: 'write' }; } }

// job = { key, got: [[칸, 장수]…], picks: 스티커 목록 또는 그것을 만드는 함수, upper: 상위 카드를 줄 기록(없으면 null) }
export function saveParts(run, job) {
  const P = run.parts;
  if (!P.plays?.ok) P.plays = stampDino(job.key, job.got);
  if (!P.dex?.ok) P.dex = addDex(job.got);
  if (!P.stickers?.ok) P.stickers = stickDiary(job.key, job.picks);
  if (job.upper && !P.upper?.ok) P.upper = upperCard(job.upper);
  return run;
}
export const newRun = () => ({ id: RESULT_ID, parts: {} });
export const failedParts = run => Object.entries(run.parts).filter(([, r]) => r && !r.ok).map(([k, r]) => [k, r.why]);
const PART = { plays: '놀이 도장을 저장하지 못했어요', dex: '모은 카드를 도감에 넣지 못했어요', stickers: '일기에 공룡 스티커를 붙이지 못했어요', upper: '상위 카드를 보관하지 못했어요' };

// 시작 화면: 그날의 추억 카드와 차의 한마디. 이미 놀았던 여정이면 도장이 붙은 채로 보인다.
export function diaryStart(log) {
  if (!fromDiary) return;
  try {
    css();
    const sub = document.getElementById('startSub');
    if (!sub || document.getElementById('diaryStart')) return;
    const r = readStore(PLAYS), n = r.ok ? playOf(r.v, KEY).n : 0;   // 읽기가 막히거나 깨져도 카드는 보인다(도장 없이)
    sub.insertAdjacentHTML('afterend', `<div id="diaryStart">${memCardHtml(memoryCard(log), { size: 'big', stamped: n > 0, plays: n })}</div>`);
  } catch (e) { console.warn('그림일기 연결(시작 화면) 실패', e); }
}

// 놀이 끝: 이 여정의 놀이 횟수를 1 올리고, 이번 판에서 얻은 칸을 남기고, 결과 화면에 도장 찍힌 카드를 붙인다. 한 판에 한 번만(다시 저장은 실패한 구성만).
export function diaryFinish(log, G, { canSave = () => true } = {}) {   // canSave = 지금 저장해도 되는가(주차 P 일 때만 — play.js 가 넘긴다. 11/12 코드리뷰 낮음)
  if (!fromDiary || finished) return;
  finished = true;
  try {
    css();
    const got = Object.entries(G?.grades ?? {}).filter(([, v]) => v > 0);   // [칸, 장수] 예: ['raptorA', 2]
    const job = { key: KEY, got, picks: () => pickStickers(G?.trail, journalOf(log)), upper: cityOf(log) && arrivedAtEnd(log) ? { ...log, id: KEY } : null };
    const run = newRun();
    if (SAVE) saveParts(run, job);
    let first = true;
    // 저장하지 못한 구성은 찍은 척하지 않는다: 카드는 저장돼 있던 상태 그대로 보이고, 못 한 것을 줄마다 알리고(실패 줄) "다시 저장" 단추를 둔다(다시 저장은 실패한 구성만 한다)
    // 글자 색은 card-hud.css 의 .say(보통) · .say.sub(보조) · .say.fail(실패)을 따른다(11/12 감사 V04). 새로 받은 상위 카드와 이미 받은 카드를 같은 "받았어요"로 합치지 않는다
    const paint = () => {
      const P = run.parts, pl = P.plays, st = P.stickers, up = P.upper;
      let n = pl?.ok ? pl.n : 0;
      if (!pl?.ok) { const r = readStore(PLAYS); n = r.ok ? playOf(r.v, KEY).n : 0; }
      const card = memCardHtml(memoryCard(log), { size: 'big', stamped: n > 0, plays: n, delay: first && pl?.ok ? 1900 : 0 });
      const say = [!SAVE && ['sub', '시험 판이라 도장 · 도감 · 일기 스티커 · 상위 카드를 저장하지 않았어요'],
        st?.ok && st.n && ['', `일기에 공룡 스티커 ${st.n}장을 붙였어요`],
        up?.ok && up.card && (up.dup ? ['sub', `${up.card.name} 상위 카드는 이 여행으로 이미 받았어요`] : ['', `끝까지 해서 ${up.card.name} 상위 카드를 새로 받았어요`])].filter(Boolean).map(([k, s]) => `<p class="car-say say${k ? ' ' + k : ''}">${s}</p>`).join('');
      const fails = failedParts(run).map(([k, why]) => `<p class="car-say say fail">${PART[k]}${WHY[why] ? ` — ${WHY[why]}` : ''}</p>`);
      const retry = fails.length ? '<button type="button" id="diaryRetry" class="btn">다시 저장</button>' : '';
      let box = document.getElementById('diaryEnd');
      if (!box) { const line = document.getElementById('resLine'); if (!line) return; line.insertAdjacentHTML('afterend', '<div id="diaryEnd"></div>'); box = document.getElementById('diaryEnd'); }
      box.innerHTML = card + say + fails.join('') + retry;
      document.getElementById('diaryRetry')?.addEventListener('click', () => { if (!canSave()) return; saveParts(run, job); paint(); });
      first = false;
    };
    paint();
    // 돌아가기 단추(11/12 감사 S02): 예전 "일기로 돌아가기"(여기서 만들던 단추)는 결과 판의 「이 여행으로 돌아가기」(play.html #resBack · 주소는 play.js 가 activities.js 의 backHref 로)로 옮겼다 — from 과 관계없이 항상 보인다
  } catch (e) { console.warn('그림일기 연결(결과 화면) 실패', e); }
}
