// 화면 흐름(기록 → 게임 → 결과·카드), 입력, 효과음, HUD, 정차 잠금, 개발 확인 표(?qa).
import { loadLog, koreaRegions, hasLog } from './source.js';
import { buildLevel, MODES, clockOf } from './level.js';
import { Game } from './game.js';
import { Stage } from './scene.js';
import { makeMap } from './map2d.js';
import { makeSignals, panelText } from './signals.js';
import { CARDS, issue, possible, loadAlbum, addToAlbum } from './cards.js';
import { memoryCard, memCardHtml, CAR_THANKS } from './memory.js';
import { STYLE1 as SKIN } from './skins.js';
import { loadModels } from './models.js';
import { sfx, setMusic, stopMusic } from './fx.js';
import { dinobookHtml, DINOS, GRADES, loadGrades, gradesState } from './dinobook.js';
import { openActivities, playHref } from './activities.js';   // 잠깐 놀이 목록(구조 지침 6절): 일기 · 이동 상세의 놀이 단추를 여기서 만든다
import { journalOf, journalSvg, diaryOf, saveScene, compareLine, tripMin, spanKo, diaryStory, routeMapSvg } from './journal.js';
import { chips, seatsSvg, seatCount } from './proof.js';
import { tripIds } from './trips.js';   // 근거 칩 · 오늘의 자리표(11/12 "차가 기록한다")
import { weatherCards, weatherHref, paintWeather } from './weather.js';   // 날씨 카드(11/12 대표): 그 여행에서 차가 겪은 날씨마다 한 장이 일기에 저절로 붙는다

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const input = { tx: 0, tz: 0, star: false, tap: false, hold: false };   // tap = 누른 순간(한 발) · hold = 누르고 있는 중(모으기)
const BOSS_NAME = { bronto: '브론토', trike: '트리케라', stego: '스테고' };
const BOSS_TIP = { bronto: '빨간 차선을 피하며 계속 쏴요!', trike: '돌진할 때 꾹 눌러 큰 물풍선!', stego: '꼬리를 들 때(노란 바)만 맞아요. 튕긴 풍선은 피해요' };
let slowT = 0;
let lowFpsSec = 0, degraded = false, fakeFps = null;   // 적응형 저품질(지침 3-3). fakeFps 는 ?qa 시험용
let lastWipeToast = -1e9;   // "괜찮아" 토스트 마지막 시각(초). 10초에 한 번만
// 아이 탈것: 'car' 자동차 · 'plane' 비행기(하늘에서 호위). 기록 화면에서 고르고 이 기기에 기억한다
let vehicle = (() => { try { return localStorage.getItem('escort-vehicle') === 'plane' ? 'plane' : 'car'; } catch { return 'car'; } })();
const keys = new Set();
const QA = new URLSearchParams(location.search).has('qa');
const sig = makeSignals();
let log, level, game, stage, mini, raf = 0, last = 0, journey = 'A', leg = 1, paused = false, locked = false, session = 0, frames = 0, fpsT = 0, fps = 0, lockAt = 0, lockMs = null;

function show(id) { for (const s of ['shelf', 'diary', 'record', 'game', 'result', 'album']) $(s).hidden = s !== id; }
// 보관함: 여정마다 한 장. 2구간(길 따라가기)은 미완성이라 개발 확인(?qa) 때만 보인다(11/02 대표 결정: 1구간만).
const SHELF = tripIds(QA);   // 공개 기록 목록은 src/trips.js 한 곳(코덱스 C1). G1 = 서울 → 강릉 시연 여정
const playsKey = 'escort-plays';
const loadPlays = () => { try { const v = JSON.parse(localStorage.getItem(playsKey) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
// 여정별 놀이 기록: { n: 놀이 횟수, cards: 이 길에서 받은 카드 id 목록 }. 옛 저장값(숫자)도 읽는다(코드리뷰 11/08 #6: 전역 도감의 최초 등록 여정을 세던 것을 고침)
const playOf = (plays, id) => { const v = plays[id], n = Number(typeof v === 'number' ? v : v?.n); return { n: Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0, cards: Array.isArray(v?.cards) ? v.cards : [] }; };
async function openShelf() {
  endSession();
  const sid = session;
  const plays = loadPlays();
  const logs = await Promise.all(SHELF.map(id => loadLog(id).catch(() => null)));
  const regions = await koreaRegions();   // 표지 = 일기와 같은 실제 길 그림(11/12 대표). 경계를 못 읽으면 길만
  if (sid !== session) return;
  // 11/12 앨범 개편: 일기마다 세로 표지 카드 한 장(모양은 src/gfx/album-grid.css).
  // 표지 그림 = 일기 화면(#dyPic)과 같은 그림(아이가 고른 장면 · 공룡 스티커 포함)을 표지 크기로 잘라 쓴다. 글자는 그림 위가 아니라 아래 검은 띠에만
  let stamped = 0, km = 0;
  $('shelfList').innerHTML = logs.map((lg, i) => {
    if (!lg) return '';
    const id = SHELF[i], n = playOf(plays, id).n;
    const j = journalOf(lg), dy = diaryOf(id), [mo = '', d = '', dow = ''] = j.dateShort.split(' ');
    if (n > 0) stamped++;
    km += lg.totalKm;
    // 가족이 고른 장면을 표지에서도 알아보게(구조 지침 8절). 내부 기록 번호(G1 · A1)는 화면에 내지 않는다(코덱스 감사 6절)
    const pick = dy.scene ? j.scenes.find(s => s.id === dy.scene)?.label : null;
    const code = pick ? `<i class="cv-pick">고른 장면 · ${pick}</i>` : `<i>일기 ${String(i + 1).padStart(2, '0')}</i>`;
    const tail = n > 0 ? `<em class="cv-stamp"><i class="cv-star" aria-hidden="true"></i>놀이 도장${n > 1 ? ` ${n}` : ''}</em>` : `<i>${j.dateText.slice(0, 4)}년</i>`;
    const facts = [`${lg.start} 출발`, `${lg.totalKm.toFixed(0)}km`];   // 11/12 대표: 표지 글자를 줄이고 크게(걸린 시간은 일기 안에)
    return `<button type="button" class="cv" data-trip="${id}" aria-label="${j.dateText} ${lg.from}에서 ${lg.to}까지 그림일기 펼치기">
      <span class="cv-pic">${routeMapSvg(lg, j, { scene: dy.scene, stickers: dy.stickers, regions, w: 1000, h: 820, cover: true })}</span>
      <span class="cv-band"><span class="cv-code">${code}${tail}</span>
        <b class="cv-date">${mo} ${d}<small>${dow}</small></b>
        <span class="cv-route">${lg.from} → ${lg.to}</span>
        <span class="cv-facts">${facts.map(f => `<i>${f}</i>`).join('')}</span></span>
    </button>`;
  }).join('');
  const total = logs.filter(Boolean).length;
  $('shelfFacts').innerHTML = [['일기', total, '장'], ['도장 찍힌 일기', stamped, '장'], ['함께 달린 거리', Math.round(km), 'km']]
    .map(([k, v, unit]) => `<div><dt>${k}</dt><dd>${v}<small>${unit}</small></dd></div>`).join('');
  // 못 읽은 기록은 조용히 빼지 않고 알린다 — "없음"과 "못 읽음"은 다르다(코덱스 감사 E02)
  const failed = logs.length - total;
  $('shelfNote').hidden = !failed;
  $('shelfNote').innerHTML = failed ? `<b>${total ? `일기 ${failed}장을 불러오지 못했어요` : '일기를 불러오지 못했어요'}</b><button type="button" class="secondary" data-reload>다시 불러오기</button>` : '';
  show('shelf');
}
// 일기를 열지 못했을 때: 앨범으로 돌아와 같은 일기를 다시 열 수 있게 한다(처음 주소로 들어온 경우도 같은 흐름 · 코덱스 감사 E03)
async function diaryFail(id, err) {
  console.error('일기 열기 실패', err);
  await openShelf().catch(() => show('shelf'));
  $('shelfNote').hidden = false;
  $('shelfNote').innerHTML = `<b>일기를 열지 못했어요</b><button type="button" class="secondary" data-retry="${id}">다시 열기</button>`;
}
const tryDiary = id => openDiary(id).catch(err => diaryFail(id, err));
// 잠깐 놀이 단추(일기 · 이동 상세 공통). 차가 주차(P)가 아니면 누를 수 없다. 2구간(개발 확인)의 공룡은 옛 놀이 그대로
const playButtons = () => openActivities(QA).map(a => `<button type="button" class="secondary dy-act" data-play="${a.id}"${sig.gear !== 'P' ? ' disabled' : ''}>${a.name}<small>주차 중 · ${a.id === 'dino' && !isNewPlay() ? '3분' : a.time}</small></button>`).join('');
// 일기의 놀이 칸(11/12 대표: "뜬금없이 왜 있나"): 놀이마다 이 길과 어떻게 이어지는지 한 줄로. 판은 도착한 뒤 오늘 달린 길에서 만들어진다
const PLAY_WHY = {
  dino: j => `오늘 달린 ${j.km}km 길 위로 공룡이 나타나요`,
  ufo: j => `이 길을 따라 날아오는 UFO에게서 차를 지켜요`,
  mem: j => `${j.to} 여행 카드로 짝을 찾아요`,
};
const routePlays = j => openActivities(QA).map(a => `<button type="button" class="dy-act" data-play="${a.id}"${sig.gear !== 'P' ? ' disabled' : ''}><b>${a.name}</b><span>${(PLAY_WHY[a.id] ?? (() => a.desc))(j)}</span><small>${a.id === 'dino' && !isNewPlay() ? '3분' : a.time}</small></button>`).join('');
// 표지 그림: 일기 그림(journalSvg)을 5:7 표지에 꽉 차게 가운데를 잘라 쓴다. 그림 속 글자는 CSS 로 숨기고,
// 그림 정의 id(jr…)는 일기 화면 그림과 겹치지 않게 cv… 로 바꾼다(같은 id 가 두 번 있으면 숨은 쪽 정의를 집어 그림이 깨질 수 있다)
const coverSvg = (j, dy) => journalSvg(j, { scene: dy.scene, stickers: dy.stickers })
  .replaceAll(`jr${j.id}`, `cv${j.id}`)
  .replace('class="dy-svg"', 'class="cv-svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true"');
document.addEventListener('click', e => {
  const t = e.target.closest('[data-trip]'); if (t) { tryDiary(t.dataset.trip); return; }
  if (e.target.closest('[data-reload]')) { openShelf(); return; }
  const r = e.target.closest('[data-retry]'); if (r) { tryDiary(r.dataset.retry); return; }
  const p = e.target.closest('[data-play]');
  if (p && !p.disabled) { if (p.dataset.play === 'dino' && !isNewPlay()) start(); else location.href = playHref(p.dataset.play, logId(), 'diary', './'); }
});
const logId = () => `${journey}${leg}`;

// ───────── 그림일기 한 장(11/10 A안 「일기 속 공룡 소동」) ─────────
// 보관함에서 여정을 누르면 여기. 놀이 없이도 한 장이 완성되고, 아이가 장면을 고르거나 놀이를 하면 같은 장에 흔적이 더해진다.
// 그림·문장·저장은 src/journal.js. 놀이(v2)는 끝나면 ?diary=<여정> 으로 이 화면에 돌아온다.
async function openDiary(id) {
  endSession();
  const sid = session, nextLog = await loadLog(id);
  if (sid !== session) return;
  journey = id[0]; leg = Number(id[1]);
  log = nextLog;
  await renderDiary();
  if (sid === session) show('diary');
}
async function renderDiary() {
  const sid = session, diaryLog = log, id = logId(), j = journalOf(diaryLog), dy = diaryOf(id), plays = playOf(loadPlays(), id).n;
  const kid = dy.scene ? j.scenes.find(s => s.id === dy.scene) : null;
  $('dyDate').textContent = j.dateText;
  $('shelfHome').href = `./home.html?trip=${id}`;
  $('dyRoute').textContent = `${j.from} → ${j.to} · ${j.km}km`;
  // 11/12 대표: 정보 나열을 걷어 낸다 — 좌석 · 날씨 단서 칩은 머리에서 빼고 일기 글 속 한 문장으로(근거 칩은 「이동 상세」에 남는다)
  $('dySeats').innerHTML = ''; $('dyClues').innerHTML = '';
  const regions = await koreaRegions();   // 실제 지나온 길을 그릴 경계 자료(못 읽으면 길만)
  if (sid !== session || logId() !== id) return;
  $('dyPic').innerHTML = routeMapSvg(diaryLog, j, { scene: kid?.id, stickers: dy.stickers, plays, regions });
  $('dyText').innerHTML = diaryStory(diaryLog, j, { scene: kid?.id, stickers: dy.stickers, plays }).map(p => `<p>${p}</p>`).join('');
  // 차량 신호로 만든 날씨 테마 카드: 맑다가 비가 오면 두 장. 누르면 3D 카드로(돌아오기 = 이 일기)
  const wx = weatherCards(diaryLog);
  $('dyWx').innerHTML = wx.length ? `<b class="dy-wx-h">날씨 그림 ${wx.length}장 · 시연/추정<small>차량 신호에서 고른 그림 · 실제 기상 관측이 아닙니다</small></b><div class="dy-wx-row">${wx.map(c =>
    `<a class="wx-card" href="${weatherHref('./', c.w, c.sky, `&from=diary&trip=${encodeURIComponent(id)}`)}" title="3D 날씨 카드로 보기"><span class="wx-img" data-wx="${c.w}" data-sky="${c.sky}"></span><b>${c.ko} · ${c.qualityLabel} <em>${c.skyKo}</em></b><small>${c.at}부터 · ${c.why}</small></a>`).join('')}</div>` : '<p class="dy-wx-h">날씨 미확인<small>사용할 수 있는 날씨 근거가 없어요.</small></p>';
  paintWeather($('dyWx'), 240);
  $('dyAsk').textContent = '남기고 싶은 장면';
  $('dyScenes').innerHTML = j.scenes.map(s => `<button type="button" class="dy-scene${s.id === kid?.id ? ' on' : ''}" aria-pressed="${s.id === kid?.id}" data-scene="${s.id}">${s.label}</button>`).join('');
  $('dyPlays').innerHTML = routePlays(j);
  // 같은 길, 다른 날: 같은 출발지·도착지의 다른 일기(지금 보관함에 있는 것 중)
  const others = (await Promise.all(SHELF.filter(o => o !== id).map(o => loadLog(o).catch(() => null)))).filter(o => o && o.from === diaryLog.from && o.to === diaryLog.to);
  if (sid !== session || logId() !== id) return;   // 그사이 다른 화면을 열었으면 그리지 않는다
  $('dyOther').hidden = !others.length;
  $('dyOther').innerHTML = others.length ? '<b class="dy-other-h">같은 길, 다른 날</b>' + others.map(o => {
    const oj = journalOf(o);
    return `<button type="button" class="dy-day" data-diary="${o.id}"><i style="background:linear-gradient(90deg,${oj.sky.filter((_, k) => k % 4 === 0).map(s => s.zen).join(',')})"></i><span><b>${oj.dateShort} · ${oj.startClock} 출발</b><small>${compareLine(j, oj)}</small></span></button>`;
  }).join('') : '';
}
document.addEventListener('click', e => {
  const sc = e.target.closest('[data-scene]');
  if (sc && !$('diary').hidden) {
    // 실패 이유에 맞게 알린다. 손상된 원문은 그대로 두고 덮어쓰지 않는다(src/journal.js · 코덱스 감사 E03)
    try { saveScene(logId(), sc.dataset.scene); } catch (err) {
      $('dyAsk').textContent = err?.why === 'corrupt' ? '저장된 일기를 읽지 못해 이번 선택은 저장하지 않았어요' : err?.why === 'blocked' ? '이 브라우저에서는 선택을 저장할 수 없어요' : '선택을 저장하지 못했어요';
      return;
    }
    renderDiary();
    return;
  }
  const d = e.target.closest('[data-diary]');
  if (d) tryDiary(d.dataset.diary);
});
// 새 놀이(v2)로 넘어가는 판인가: 1구간이고 ?v1 이 아닐 때
function isNewPlay(l = leg) { return l === 1 && !new URLSearchParams(location.search).has('v1'); }
function playLabel(l = leg) { return `놀이 시작 <small>주차 중 · ${isNewPlay(l) ? '약 2분' : '3분'}</small>`; }
const OLD_HINT = '좌우로 움직여 겨누고, 톡톡 눌러 물풍선을 쏴요. 꾹 눌렀다 떼면 큰 물풍선! 두 손가락·휠·▲▼로 시야를 바꿔요.<br>키보드: 방향키·AD 이동 · 스페이스 쏘기(꾹 = 큰 물풍선) · E 응원 별 · G 기어';

// detail = 일기에서 "이동 상세"로 들어옴(코덱스 감사 S01): 오른쪽은 놀이 준비 대신 시각별 기록 · 같은 일기로 돌아가기, 놀이는 아래 작게.
// 옛 기록 화면(놀이 결과의 "기록 보기" · ?qa 2구간)은 그대로 둔다
async function openRecord(j = journey, l = leg, detail = false) {
  endSession();
  const sid = session, nextLog = await loadLog(`${j}${l}`);
  if (sid !== session) return false;
  journey = j; leg = l;
  log = nextLog;
  document.querySelector('.sheet.record').classList.toggle('detail', detail);
  $('recBack').hidden = $('recDetail').hidden = !detail;
  if (detail) {
    const jr = journalOf(log);
    $('recLines').innerHTML = jr.lines.map(x => `<p>${x.s}${chips(x.src)}</p>`).join('');
    $('recReplay').hidden = logId() !== 'G1';   // 경로 재생은 지금 서울 → 강릉 기록만 있다. 다른 기록을 그 재생으로 대신 잇지 않는다
    $('recReplay').href = `./lab/route-recap/index.html?from=diary&trip=${logId()}`;
    $('recPlays').innerHTML = playButtons();
  }
  document.querySelectorAll('[data-journey]').forEach(b => b.classList.toggle('on', b.dataset.journey === j));
  $('shelfHome').href = `./home.html?trip=${logId()}`;
  document.querySelectorAll('[data-leg]').forEach(b => b.classList.toggle('on', Number(b.dataset.leg) === l));
  $('recTitle').textContent = detail ? `${journalOf(log).dateShort} · ${log.title}` : `${log.date} · ${log.title}`;   // 이동 상세는 일기와 같은 날짜 표기
  makeMap($('recMap'), log, { big: true }).draw(null);
  const s = log.summary;
  const stop = { charge: `충전 ${log.stop.from}% → ${log.stop.to}%`, fuel: `주유 ${log.stop.min}분`, park: '도착 주차' }[log.stop.kind];
  $('recSummary').innerHTML = [   // 셋째 칸 = 근거 칩(src/proof.js)
    [`${log.from} → ${log.to}`, `${log.start} 출발 · 도착까지 ${spanKo(tripMin(log))} · ${log.totalKm.toFixed(0)}km`, 'navi'],
    ...(log.seats ? [['가족들이 앉은 자리', `${seatCount(log.seats)}자리`, 'car']] : log.synthetic ? [] : [['가족들이 앉은 자리', '받지 못함', 'car']]),   // 11/13 대표: "함께 탄 자리"는 AI 티 → 가족들이 앉은 자리
    ['터널 추정', `${s.tunnels}개`, 'map'],
    ['휴게소', `${s.rests}곳`, 'map'],
    ['와이퍼 사용', s.rains ? `${s.rains}구간` : '없음', 'car'],
    ['도착 후', stop, log.stop.kind === 'park' ? ['navi', 'car'] : 'car'],
  ].map(([k, v, src]) => `<li><span>${k}${chips(src)}</span><b>${v}</b></li>`).join('');
  const mode = MODES[l === 2 ? 'follow' : 'dino'];
  $('modeName').textContent = isNewPlay(l) ? '공룡 놀이' : mode.name;
  // 1구간은 새 놀이(v2)로 넘어가므로 안내도 새 놀이 기준. 2구간(개발용)·?v1 은 옛 문구 그대로
  const fresh = isNewPlay(l);
  $('recEyebrow').textContent = '놀이';
  $('modeGoal').textContent = fresh ? '물풍선으로 공룡을 막아 주세요' : mode.goal;
  $('recHint').hidden = fresh;
  $('recHint').innerHTML = fresh ? '' : OLD_HINT;
  $('play').innerHTML = playLabel(l);
  $('modeArt').src = l === 2 ? './assets/cards/web/city-daejeon.webp' : './assets/cards/v2/raptor-sticker.webp';
  level = buildLevel(log);
  if (QA) qaTable();
  show('record');
  return true;
}

// 가운데 문구는 한 번에 하나(11/09): 토스트가 뜨면 칩을 내리고, 칩이 뜨면 토스트를 내린다. 보스 배너는 위 띠라 따로 둔다
let toastTimer = 0, chipTimer = 0;
function toast(text, ms = 2200) {
  $('chip').classList.remove('on'); clearTimeout(chipTimer);
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms);
}
// 사건 칩: 기록 사건이 화면에 뜨는 자리. "기록 때문"임을 문구에 적는다.
let pendingChip = null;
function chip(c) {
  if (!$('bossBox').hidden) { pendingChip = c; return; }   // 보스 박스와 겹치지 않게(11/09): 보스가 끝난 뒤 보여 준다
  $('toast').classList.remove('on'); clearTimeout(toastTimer);
  $('chip').innerHTML = `<small>이동 기록</small>${c.text}`;
  $('chip').classList.add('on');
  sfx.chip();
  clearTimeout(chipTimer);
  chipTimer = setTimeout(() => $('chip').classList.remove('on'), 3600);
}
function blink(id, cls = 'on') { const el = $(id); el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function flash() { $('flash').classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => $('flash').classList.remove('on'))); }
// 점수 팝업: 월드 좌표(s, x, y)를 화면 좌표로 바꿔 띄우고 위로 사라진다
function pop(s, x, y, text, cls = '') {
  const p = stage.project(s, x, y);
  if (!p) return;
  const el = document.createElement('div');
  el.className = `pop ${cls}`; el.textContent = text;
  el.style.left = `${p.x}px`; el.style.top = `${p.y}px`;
  $('pops').appendChild(el);
  setTimeout(() => el.remove(), 850);
}

const hooks = {
  toast: text => toast(text),
  chip,
  ring: r => sfx.ring(!!r.gold),
  hit: () => { sfx.hit(); stage.shake = 0.35; flash(); },
  // 출발 3초: 3·2·1 → 출발! + 우리 차 경적, 아이 차 앞바퀴 들썩
  count: n => {
    sfx.count(n);
    $('count').classList.toggle('go', n === 0);
    $('count').textContent = n ? String(n) : '출발!';
    if (n === 0) { sfx.horn(); stage.wheelie = 0.5; setMusic('calm'); setTimeout(() => { $('count').textContent = ''; }, 700); }
  },
  tapHint: nudge => { if (nudge) sfx.horn(); toast(nudge ? '빵! 화면을 톡톡 눌러 물풍선을 쏴요' : '좌우로 움직여 겨누고, 톡톡 눌러 물풍선을 쏴요', 2600); },
  // 예고 1.5초: 화면 가장자리 화살표 + 공룡 울음
  warn: e => { sfx.growl(); blink(e.side < 0 ? 'warnL' : 'warnR'); stage.dust(e); },
  // 11/10 슈팅 개편: 톡 = 퓻(가볍게) · 큰 물풍선 = 큰 소리. 작은 명중 = 퐁, 큰 명중 = 철퍽 + 화면 들썩 + 숫자
  shot: kind => (kind === 'big' ? sfx.big() : kind === 'auto' ? sfx.shot() : sfx.tap()),
  splashAt: (s, x, y) => stage.splash(s, x, (y ?? 0) + 0.6, 0.5),
  splash: (e, boss, heavy, dmg) => {
    (heavy ? sfx.splash : sfx.pop)();
    stage.splash(e.s, e.cx, (e.y ?? 0) + (boss ? 4 : 2), 0, level.V);
    if (heavy) { stage.bump = 0.15; pop(e.s, e.cx, (e.y ?? 0) + (boss ? 6.5 : 3.6), `−${dmg}`, 'auto'); }
  },
  boom: (s, x, r, n) => { stage.boom(s, x, r); if (n >= 2) pop(s, x, 4, `물벼락! ${n}마리`, 'save'); },
  charged: () => sfx.charged(),
  cone: () => { sfx.bounce(); stage.bump = 0.25; },   // 고깔: 덜컹(생명은 그대로)
  // 잡기: 거품에 갇혀 트레일러로. 우리 차 바로 앞이면 아슬아슬(슬로모·감사 경적)
  capture: (e, pts, save, auto) => {
    sfx.catch();
    if (save) { sfx.save(); setTimeout(sfx.thanks, 200); slowT = 0.3; pop(e.s, e.cx, (e.y ?? 0) + 3, `아슬아슬! +${pts}`, 'save'); }
    else if (auto) pop(e.s, e.cx, (e.y ?? 0) + 2.8, `도우미 +${pts}`, 'auto');   // 도우미가 잡은 것은 작게, "잡았다!" 없이(11/09)
    else pop(e.s, e.cx, (e.y ?? 0) + 2.8, `잡았다! +${pts}`);
    if (e.practice && game.caught === 1) toast('잡았다! 잡은 공룡은 트레일러에 타고, 끝나면 도감 카드가 돼요', 3200);
  },
  // 우리 차 피격: 붉은 테두리 + 우리 차 놀람 + 달아나는 공룡 자리에 흙먼지 + 0.25초 슬로모(11/09: 맞은 게 안 보이던 것)
  dadHit: e => { sfx.dadHit(); blink('vignette'); setTimeout(() => $('vignette').classList.remove('on'), 60); stage.dadSurprise(); if (e) { stage.dust(e); slowT = Math.max(slowT, 0.25); } },
  // 실패를 보이게(P0-3): 점수가 붉게 깎여 내려가고 아이 차에 "괜찮아" 하트
  wipe: (before, after, msg) => {
    // "괜찮아" 토스트는 10초에 한 번만(11/09). 점수 뱃지는 늘 보인다(실패는 보이게, P0-3)
    const nowS = performance.now() / 1000;
    if (nowS - lastWipeToast > 10) { toast(msg, 2000); lastWipeToast = nowS; }
    stage.cheer();
    const t0 = performance.now(), tick = () => {
      const k = Math.min(1, (performance.now() - t0) / 800);
      $('penalty').textContent = `점수 ${Math.round(before + (after - before) * k).toLocaleString()} (−20%)`;
      if (k < 1) requestAnimationFrame(tick); else setTimeout(() => { $('penalty').textContent = ''; }, 900);
    };
    tick();
  },
  boss: (B, ev, pts) => {
    const name = BOSS_NAME[B.kind];
    if (ev === 'start') {
      sfx.bossIn(); setMusic('rush'); toast(`${name} 등장! ${BOSS_TIP[B.kind]}`, 3200); $('bossBox').hidden = false; $('bossName').textContent = name; $('bossTip').textContent = BOSS_TIP[B.kind];
      // 보스 등장 1.1초: 가운데 이름 크게(11/09 레드팀 A2). 칩은 보스 동안 미뤄 둔다(A3)
      $('count').textContent = name; $('count').className = 'count boss'; slowT = Math.max(slowT, 0.5);
      const sid = session; setTimeout(() => { if (sid === session && $('count').classList.contains('boss')) { $('count').textContent = ''; $('count').className = 'count'; } }, 1100);
    }
    else if (ev === 'bounce') { sfx.bounce(); toast('팅! 꼬리를 들 때 맞혀요', 1200); }
    else if (ev === 'rush') { sfx.growl(); toast('트리케라가 돌진한다! 꾹 눌러 큰 물풍선!', 1800); }
    else if (ev === 'stun') { sfx.bounce(); toast('멈칫! 큰 물풍선이 통했어요', 1400); }
    else {
      $('bossBox').hidden = true; setMusic(PHASES_MUSIC());
      if (pendingChip) { const c = pendingChip; pendingChip = null; const sid = session; setTimeout(() => { if (sid === session && !locked) chip(c); }, 2800); }
      if (ev === 'down') { sfx.bossDown(); sfx.catch(); toast(`잡았다! ${name}가 거품에 갇혀 따라와요`, 2600); pop(B.s, B.cx, 6, `+${pts}`, 'boss'); }
      else toast(`${name}가 숲으로 돌아갔어요. 다음엔 꼭!`, 2000);
    }
  },
  friend: () => { sfx.friend(); toast(SKIN.friendText, 900); },
  star: () => { sfx.star(); toast('응원 별! 5초 동안 물풍선이 세 갈래로 쏟아져요'); },
  phase: (i, name, music) => { $('phase').textContent = name; if (!game.boss) setMusic(music); },
  finish: g => { stopMusic(); sfx.park(); $('bossBox').hidden = true; const sid = session; setTimeout(() => { if (sid === session) showResult(g); }, 1000); },
};
const PHASES_MUSIC = () => (game.phase === 3 ? 'rush' : 'calm');
// 화면/판을 떠날 때 한곳에서 정리(코드리뷰 11/08 #3): 다음 판 raf, 결과 연출 타이머, 음악. session 번호가 바뀌면 늦게 오는 콜백은 무시된다
function endSession() { session++; cancelAnimationFrame(raf); resultTimers.forEach(clearTimeout); resultTimers = []; stopMusic(); $('reveal').hidden = true; $('revealStage').innerHTML = ''; }

async function start() {
  if (sig.gear !== 'P') { lock(); return; }
  // 1구간(공룡 놀이)은 새 판(v2)에서 연다. 끝나면 v2 가 같은 여정에 도장을 남긴다(v2/src/diary.js). 옛 판은 주소에 ?v1 이 있을 때만.
  if (leg === 1 && !new URLSearchParams(location.search).has('v1')) { location.href = `./v2/play.html?log=${logId()}&from=diary`; return; }
  endSession();
  const sid = session;
  $('play').innerHTML = '불러오는 중…';
  await loadModels();
  if (sid !== session) return;
  $('play').innerHTML = playLabel();
  level = buildLevel(log);
  game = new Game(level, hooks, { vehicle });
  show('game');
  stage ??= new Stage($('view'), SKIN);
  stage.vehicle = vehicle;
  stage.resize();
  stage.load(level);
  mini = makeMap($('mini'), log);
  Object.assign(input, { tx: 0, tz: 0, star: false, tap: false, hold: false });
  const short = n => (n || '').replace('시청', '');
  $('fromName').textContent = short(log.from); $('toName').textContent = short(log.to);
  $('phase').textContent = '조작 익히기';
  $('trailBox').hidden = level.mode !== 'follow';
  $('star').hidden = level.mode !== 'dino';
  $('bossBox').hidden = true; $('penalty').textContent = ''; $('count').textContent = '';
  $('scoreLabel').textContent = level.mode === 'dino' ? '잡은 공룡' : '점수';
  slowT = 0;
  // 카드 소개(수집 게임임을 처음에 보여 준다): 오늘 모을 수 있는 카드 3장 → 출발 누르면 3·2·1
  stage.render(game, 0);
  showIntro();
}
function go() {
  $('intro').hidden = true;
  paused = false;
  toast(level.mode === 'dino' ? '공룡이 우리 차를 쫓아와요! 좌우로 겨누고 톡톡 쏴요. 꾹 누르면 큰 물풍선!' : '빛나는 바퀴 자국 위를 달려요!', 3400);
  last = performance.now();
  raf = requestAnimationFrame(loop);
}
function showIntro() {
  paused = true;
  const ids = possible(level), pick = [...ids.filter(i => i.startsWith('city')).slice(0, 1), ...ids.filter(i => i.startsWith('dex')).slice(1, 2), ...ids.filter(i => i.startsWith('boss')).slice(0, 1)];
  const how = { city: '이 도시를 지나면', dex: '공룡을 잡으면', boss: '보스를 잡으면' };
  $('introCards').innerHTML = pick.map(id => {
    const c = CARDS.find(x => x.id === id);
    return `<figure class="ic" data-id="${c.id}"><div class="ic-art"><img src="./assets/cards/web/${c.art}.webp" alt=""></div><figcaption><b>${c.name}</b><span>${how[id.split('-')[0]]}</span></figcaption></figure>`;
  }).join('');
  $('introTitle').textContent = level.mode === 'dino' ? (vehicle === 'plane' ? '하늘에서 공룡을 잡아 카드를 모아요' : '공룡을 잡아 카드를 모아요') : '바퀴 자국을 따라 카드를 모아요';
  $('introSub').textContent = `${log.from} → ${log.to} · 오늘 받을 수 있는 카드 ${ids.length}장`;
  $('intro').hidden = false;
}

function loop(now) {
  raf = requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // 아슬아슬 슬로모(P1-1): 0.3초 동안 시간이 0.3배로 흐른다
  if (slowT > 0) { slowT -= dt; dt *= 0.3; }
  frames++; fpsT += dt;
  if (fpsT >= 1) {
    fps = Math.round(frames / fpsT); frames = 0; fpsT = 0;
    const f = fakeFps ?? fps;
    lowFpsSec = f < 40 ? lowFpsSec + 1 : 0;
    if (lowFpsSec >= 3 && !degraded && !new URLSearchParams(location.search).has('q')) { degraded = true; stage.degrade(); if (QA) console.info('적응형 저품질: 3초 평균 fps', f, '→ 픽셀 비율 1.0'); }
  }
  if (document.hidden || paused || locked) return;
  const kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  if (kx) input.tx = clamp(input.tx + kx * dt * 1.8, -1, 1);
  const kz = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
  if (kz) input.tz = clamp(input.tz + kz * dt * 1.6, -1, 1);
  game.update(dt, input);
  stage.render(game, dt);
  hud();
}

const cache = {};
let tierShown = 0;
function setText(id, v) { v = String(v); if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }
function setHtml(id, v) { if (cache[id] !== v) { cache[id] = v; $(id).innerHTML = v; } }
function hud() {
  const rem = Math.max(0, level.T_END - game.t);
  setText('clock', `${Math.floor(rem / 60)}:${String(Math.floor(rem % 60)).padStart(2, '0')}`);
  const prog = Math.min(1, game.s / (level.V * level.T_DRIVE));
  $('bar').style.width = `${prog * 100}%`;
  $('barCar').style.left = `${prog * 100}%`;
  setHtml('lives', [0, 1, 2].map(i => `<i class="${i < game.lives ? 'on' : ''}"></i>`).join(''));
  setText('combo', game.combo >= 3 ? `콤보 ${game.combo}${game.comboTier ? ` · ${game.comboTier + 1}연발` : ''}` : '');
  // 연속 명중으로 두 발·세 발이 되는 순간을 알린다
  if (game.comboTier > tierShown) { sfx.combo(game.comboTier * 5); toast(game.comboTier === 1 ? '콤보 10! 물풍선이 두 발씩 나가요' : '콤보 24! 물풍선이 세 발씩 나가요', 1500); }
  tierShown = game.comboTier;
  // HUD는 "잡은 수"(신규 ⑥): 주행 중엔 잡은 공룡 수만 크게, 점수는 결과 화면에서
  setText('score', level.mode === 'dino' ? game.caught : game.score.toLocaleString());
  if (game.boss) {
    $('bossBar').style.width = `${(game.boss.hp / game.boss.max) * 100}%`;
    $('bossBox').classList.toggle('vuln', game.boss.kind === 'stego' && game.boss.vuln);
  }
  setText('starN', game.stars);
  setText('stopInfo', panelText(sig, log));
  if (level.mode === 'follow') $('trailBar').style.width = `${game.trail * 100}%`;
  $('star').classList.toggle('ready', game.stars > 0 && game.starTime === 0);
  $('star').classList.toggle('active', game.starTime > 0);
  mini.draw(Math.min(1, game.s / (level.V * level.T_DRIVE)) * log.endDist);
}

function cardHtml(c, open = true) {
  if (!open || !c.art) return `<div class="tcard ${c.grade}${open ? '' : ' locked'}" data-kind="${c.kind}" data-id="${c.id}"><i>${c.kind}</i><b>${open ? c.name : '?'}</b>${open && c.why ? `<p>${c.why}</p>` : ''}</div>`;
  // 그림 카드: 앞면 그림·반짝임, 누르면 뒷면(받은 까닭·소개·내 기록)
  return `<div class="tcard art ${c.grade}" data-kind="${c.kind}" data-id="${c.id}" data-flip><div class="tc-in">
    <div class="tc-face tc-front"><img src="./assets/cards/web/${c.art}.webp" alt=""><span class="tc-shine"></span><span class="tc-glare"></span><span class="tc-spark"></span><i>${c.kind}</i><b>${c.name}</b></div>
    <div class="tc-face tc-back"><div class="tc-panel"><b>${c.name}</b><em>받은 까닭</em><p>${c.why ?? '—'}</p>${c.line ? `<em>${c.kind === '도시' ? '이 도시는' : '이 친구는'}</em><p>${c.line}</p>` : ''}<em>내 기록</em><p>${c.rec ?? '—'}</p></div></div>
  </div></div>`;
}
document.addEventListener('click', e => { const t = e.target.closest('[data-flip]'); if (t) { t.classList.toggle('flipped'); sfx.flip(); } });

// 한 줄 자랑(신규 ④): 잡은 수·아슬아슬 수·보스 이름 중 가장 큰 것 하나를 아이가 가족에게 말하게
function brag(g) {
  if (level.mode !== 'dino') return `내가 바퀴 자국을 ${Math.round(g.onTrailTime)}초나 따라갔어!`;
  if (g.bossesBeaten.length) return `내가 ${g.bossesBeaten.map(k => BOSS_NAME[k]).join('·')}를 잡았어!`;
  if (g.saves >= 5) return `우리 차 바로 앞에서 ${g.saves}번이나 잡았어요!`;
  return `내가 공룡 ${g.caught}마리 잡았어!`;
}

// 결과 화면 연출(P2-4): 점수 카운트업 → 별 하나씩 → 친구 행렬 → 카드가 뒷면으로 깔린 뒤 0.5초 간격으로 뒤집힘
let resultTimers = [];
function later(ms, fn) { const sid = session; resultTimers.push(setTimeout(() => { if (sid === session) fn(); }, ms)); }
function showResult(g) {
  cancelAnimationFrame(raf);
  resultTimers.forEach(clearTimeout); resultTimers = [];
  const sid = session;
  const s = log.summary;
  $('stars').textContent = '☆☆☆';
  for (let i = 1; i <= g.grade; i++) later(1200 + i * 350, () => { $('stars').textContent = '★'.repeat(i) + '☆'.repeat(3 - i); sfx.count(0); });
  $('resTitle').textContent = level.mode === 'dino'
    ? ['', '우리 차를 따라왔어요', '우리 차를 잘 지켰어요', '우리 차를 완벽하게 지켰어요'][g.grade]
    : ['', '우리 차 길을 따라왔어요', '우리 차 바퀴 자국을 잘 따라갔어요', '우리 차 길을 똑같이 달렸어요'][g.grade];
  $('brag').textContent = brag(g);
  // 아이에게 보이는 칸은 셋(점수·잡은 공룡·아슬아슬). 지난 고리·주차 보너스·다시 출발은 개발 확인(?qa)에서만(11/09: 축하 화면에 "다시 출발 12번"이 적히던 것)
  $('resList').innerHTML = [
    ['점수', '<b id="scoreUp">0</b>'],
    ...(level.mode === 'dino' ? [['잡은 공룡', `${g.caught}마리`], ['명중', `열 번에 ${Math.round(g.accuracy * 10)}번`], ['아슬아슬', `${g.saves}번`]] : [['자국 위에 있던 시간', `${Math.round(g.onTrailTime)}초`]]),
    ...(QA ? [['지난 고리', `${g.ringsHit} / ${g.totalRings}`], ['주차 보너스', `${g.parkBonus}`], ['다시 출발', `${g.respawns}번`], ['도우미가 잡음', `${g.autoCaught ?? 0}마리`]] : []),
  ].map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join('');
  const t0 = performance.now(), up = () => {
    const k = Math.min(1, (performance.now() - t0) / 1200), el = $('scoreUp');
    if (!el || sid !== session) return;
    el.textContent = Math.round(g.score * (1 - Math.pow(1 - k, 3))).toLocaleString();
    if (k < 1) requestAnimationFrame(up);
  };
  up();
  // 트레일러에 탄 공룡: 잡은 보스 + 잡은 랩터 종류별
  const RN = { small: '꼬마 랩터', mid: '랩터', big: '큰 랩터' };
  const parade = [...g.bossFriends.map(k => BOSS_NAME[k]), ...Object.entries(g.caughtBy).filter(([, n]) => n).map(([k, n]) => `${RN[k]} ×${n}`)];
  $('friends').innerHTML = '';
  parade.forEach((p, i) => later(2400 + i * 300, () => { $('friends').insertAdjacentHTML('beforeend', `<span>${p}</span>`); sfx.friend(); }));
  const cards = issue(level, g.result());
  const fresh = addToAlbum(cards, `${log.date} ${logId()}`);
  // 11/12 코드리뷰 3: 이 여정의 다른 항목(UFO 대표 카드 ufo 등)은 그대로 두고 n · cards 만 바꾼다. 저장값이 깨졌거나 막혀 있으면 덮어쓰지 않는다(원문 보존 — JSON.parse 실패는 아래 catch 로)
  try { const raw = localStorage.getItem(playsKey), p = raw == null ? {} : JSON.parse(raw); if (p && typeof p === 'object' && !Array.isArray(p)) { const old = p[logId()], cur = playOf(p, logId()); p[logId()] = { ...(old && typeof old === 'object' ? old : {}), n: cur.n + 1, cards: [...new Set([...cur.cards, ...cards.map(c => c.id)])] }; localStorage.setItem(playsKey, JSON.stringify(p)); } } catch { /* 깨졌거나 막혀 있으면 쓰지 않고 계속 */ }
  $('cards').innerHTML = cards.length ? cards.map(c => cardHtml(c).replace('tcard', `tcard${fresh.includes(c.id) ? ' new' : ''} facedown`)).join('') : '<p class="hint">이번 판에는 새 카드가 없어요</p>';
  // 새 카드 공개(11/09 레드팀 S3): 가운데 한 장씩 크게 — 뒷면 그림(0.55초) → 앞면. 끝나면 격자의 같은 카드도 앞면. 화면을 누르면 건너뛴다
  const start = 2600 + parade.length * 300;
  // 새 카드 1.9초 · 이미 가진 카드 1.1초(지침 1-2 ⑤)
  const at = []; let acc = start; cards.forEach(c => { at.push(acc); acc += fresh.includes(c.id) ? 1900 : 1100; }); const revealEnd = acc;
  const gridCards = [...$('cards').querySelectorAll('.tcard')];
  const openGrid = i => { const g = gridCards[i]; if (!g) return; g.classList.remove('facedown'); if (g.classList.contains('new')) g.classList.add('fresh'); };
  const endReveal = () => { $('reveal').hidden = true; $('revealStage').innerHTML = ''; gridCards.forEach((_, i) => openGrid(i)); };
  if (cards.length) {
    $('revealStage').innerHTML = ''; $('revealCap').innerHTML = '';
    later(start - 150, () => { $('reveal').hidden = false; });
    cards.forEach((c, i) => {
      later(at[i], () => {
        if ($('reveal').hidden) return;
        $('revealStage').innerHTML = cardHtml(c).replace('tcard', `tcard facedown${fresh.includes(c.id) ? ' new' : ''}`);
        blink('revealStage', 'in');
        $('revealCap').innerHTML = `<small>${i + 1} / ${cards.length} · ${c.kind} 카드</small>${c.why ?? c.name}`;
        sfx.flip();
      });
      later(at[i] + 550, () => {
        const el = $('revealStage').querySelector('.tcard'); if (!el) return;
        el.classList.remove('facedown');
        if (fresh.includes(c.id)) { el.classList.add('fresh'); sfx.newCard(); } else sfx.flip();
        openGrid(i);
      });
    });
    later(revealEnd, endReveal);
  }
  $('reveal').onclick = () => { if (!$('reveal').hidden) { endReveal(); sfx.flip(); } };
  const places = [s.tunnels ? `터널 ${s.tunnels}곳` : '', s.rests ? `휴게소 ${s.rests}곳` : '', s.rains ? '와이퍼 사용' : ''].filter(Boolean).join(' · ');
  const endTxt = { charge: '도착 · 충전', fuel: '도착 · 주유', park: '도착 · 주차' }[log.stop.kind];
  $('journey').textContent = `${log.date} ${log.start} ${log.from} 출발 · ${log.to} ${endTxt} · ${Math.round(log.endDist / 1000)}km${places ? ` · ${places}` : ''}`;   // 11/12 브랜드: 차의 독백 대신 기록의 사실
  // 오늘의 추억 카드에 도장: 카드가 다 뒤집힌 뒤에 찍힌다
  const stampAt = revealEnd + 300, plays = playOf(loadPlays(), logId()).n || 1;
  $('memSlot').innerHTML = memCardHtml(memoryCard(log), { stamped: true, plays, size: 'big', delay: stampAt });
  $('memSay').textContent = '';
  later(stampAt, () => { sfx.newCard(); $('memSay').textContent = CAR_THANKS; });   // 도장이 찍히면 한 줄로 알린다(11/12 브랜드: 차 1인칭 대신 사실)
  show('result');
}

let albumReturn = 'shelf';
function openAlbum() {
  albumReturn = ['shelf', 'diary', 'record', 'result'].find(id => !$(id).hidden) ?? 'shelf';
  endSession();
  const album = loadAlbum();
  const grades = loadGrades(), slots = DINOS.flatMap(d => GRADES.map(([g]) => Number(grades[d.kind + g])));
  const n = slots.filter(v => Number.isFinite(v) && v >= 1).length, lost = gradesState() === 'lost';
  // 공룡은 6종 × 금 · 은 · 동 = 18칸. "18종"이라 하지 않는다(코덱스 감사 6절). 못 읽었으면 0장처럼 보이지 않게 따로 알린다(E02)
  $('albumCount').textContent = lost ? '카드를 불러오지 못했어요' : `모은 카드 ${n} / ${slots.length}`;
  $('albumBar').style.width = `${lost ? 0 : (n / slots.length) * 100}%`;
  $('dinobook').innerHTML = lost ? '<p class="dinobook-empty">저장된 공룡 카드를 읽지 못했어요. 지우지 않고 그대로 두었어요.</p>' : dinobookHtml(grades);   // 옛 카드는 아래에 보존한다
  $('albumGrid').innerHTML = CARDS.map(c => cardHtml({ ...c, why: album[c.id]?.why, rec: album[c.id]?.rec }, !!album[c.id])).join('');
  show('album');
}

// 정차 잠금: D가 되면 게임을 멈추고(상태는 그대로 둔다) 잠금 화면을 띄운다
function lock() { $('lock').hidden = false; $('lockMsg').textContent = sig.gear === '?' ? '차량 상태를 확인하고 있어요. 이용 허용 전에는 놀이가 잠겨요.' : '놀이는 주차한 뒤에 이용할 수 있어요'; $('resume').hidden = true; $('lockPark').hidden = sig.native || sig.gear === 'P'; }
sig.on(gear => {
  $('gear').textContent = gear;
  $('gearBtn').hidden = sig.native;
  $('gear').classList.toggle('d', gear === 'D');
  $('play').disabled = gear !== 'P';
  document.querySelectorAll('[data-play]').forEach(b => { b.disabled = gear !== 'P'; });
  if (gear !== 'P') {
    lockAt = performance.now();
    if (game && !game.finished && !$('game').hidden) { locked = true; stopMusic(); }
    lock();
    lockMs = Math.round(performance.now() - lockAt);
  } else {
    $('lockPark').hidden = true;
    $('lockMsg').textContent = '주차했어요. 이어서 놀까요?';
    $('resume').hidden = !(game && !game.finished && !$('game').hidden);
    if ($('resume').hidden) $('lock').hidden = true;
  }
});
$('resume').addEventListener('click', () => { if (sig.gear !== 'P') return; $('lock').hidden = true; locked = false; last = performance.now(); if (game && !paused) setMusic(game.boss ? 'rush' : PHASES_MUSIC()); });
$('gearBtn').addEventListener('click', () => sig.toggle());
$('lockPark').addEventListener('click', () => sig.set('P'));
setInterval(() => { if (log && !$('record').hidden) $('panelText').textContent = panelText(sig, log); }, 500);

// 입력: 앞뒤·좌우 이동 + 탭 하나(재미 지침 1절 5). 드래그 = 이동, 150ms·8px 미만으로 짧게 누르면 = 큰 물풍선.
// 마우스는 움직이기만 해도 따라가고(화면 위쪽 = 앞으로, 아래쪽 = 뒤로), 클릭이 탭이다.
// 시야: 휠 · 두 손가락 벌리기/모으기 · 오른쪽 ▲▼ 버튼(차 화면엔 휠이 없다)
const view = $('view');
let dragging = false, downAt = 0, downX = 0, downY = 0;
const touches = new Map();
let pinch0 = 0;
function aim(e) {
  const r = view.getBoundingClientRect(), yn = (e.clientY - r.top) / r.height;
  input.tx = clamp((((e.clientX - r.left) / r.width) * 2 - 1) * 1.3, -1, 1);
  input.tz = clamp(1 - ((yn - 0.3) / 0.55) * 2, -1, 1);
}
view.addEventListener('pointerdown', e => {
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); dragging = false; return; }
  dragging = true; downAt = performance.now(); downX = e.clientX; downY = e.clientY;
  view.setPointerCapture(e.pointerId);
  // 11/10 슈팅 개편: 누른 자리로 차가 가고(터치도), 누른 순간 한 발. 누르고 있으면 모으고 떼면 큰 물풍선
  aim(e);
  input.tap = true; input.hold = true;
});
view.addEventListener('pointermove', e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2 && stage) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); stage.zoom((pinch0 - d) * 0.003); pinch0 = d; return; }
  if (e.pointerType === 'mouse' || dragging) aim(e);
});
const lift = e => {
  touches.delete(e.pointerId);
  input.hold = false;
  dragging = false;
};
view.addEventListener('pointerup', lift);
view.addEventListener('pointercancel', lift);
view.addEventListener('wheel', e => { e.preventDefault(); stage?.zoom(e.deltaY * 0.0012); }, { passive: false });
for (const [id, d] of [['viewUp', 0.15], ['viewDown', -0.15]]) $(id).addEventListener('pointerdown', e => { e.stopPropagation(); stage?.zoom(d); });
$('star').addEventListener('pointerdown', e => { e.stopPropagation(); input.star = true; });
addEventListener('keydown', e => {
  if (e.code === 'Space') { if (!e.repeat) input.tap = true; input.hold = true; e.preventDefault(); }
  else if (e.code === 'KeyE') input.star = true;
  else if (e.code === 'KeyG') sig.toggle();
  else if (e.code === 'Escape' && game && !game.finished && !locked && $('intro').hidden) { paused = !paused; toast(paused ? '일시정지 · Esc로 계속' : '계속!', paused ? 60000 : 800); }
  else if (e.code === 'Equal' || e.code === 'NumpadAdd') stage?.zoom(0.1);
  else if (e.code === 'Minus' || e.code === 'NumpadSubtract') stage?.zoom(-0.1);
  else keys.add(e.code);
});
addEventListener('keyup', e => { if (e.code === 'Space') input.hold = false; keys.delete(e.code); });

document.querySelectorAll('[data-journey]').forEach(b => b.addEventListener('click', () => openRecord(b.dataset.journey, leg)));
document.querySelectorAll('[data-leg]').forEach(b => b.addEventListener('click', () => openRecord(journey, Number(b.dataset.leg))));
$('play').addEventListener('click', start);
$('introGo').addEventListener('click', () => { sfx.count(1); go(); });
// 탈것 고르기(기록 화면): 자동차 · 비행기
function markVehicle() { document.querySelectorAll('[data-vehicle]').forEach(b => b.classList.toggle('on', b.dataset.vehicle === vehicle)); }
document.querySelectorAll('[data-vehicle]').forEach(b => b.addEventListener('click', () => {
  vehicle = b.dataset.vehicle;
  try { localStorage.setItem('escort-vehicle', vehicle); } catch { /* 저장이 막혀도 이번 화면 동안은 기억한다 */ }
  markVehicle();
}));
markVehicle();
$('again').addEventListener('click', start);
$('back').addEventListener('click', () => openRecord());
$('albumBtn').addEventListener('click', openAlbum);
// 돌아가기: 수집함에서 왔으면(?album&from=collect) 수집함으로, 앨범이 아직 그려지지 않았으면(?album 으로 바로 연 경우) 앨범을 그려서 연다
$('albumBack').addEventListener('click', () => {
  if (albumReturn === 'collect') location.href = './collect.html';
  else if (albumReturn === 'shelf' && !$('shelfList').childElementCount) openShelf();
  else show(albumReturn);
});

// 개발 확인 표(?qa): 5절 매핑표 — 기록 항목이 화면 어디에 나오는지
function qaTable() {
  const lv = level, s = log.summary, ok = v => (v ? '✔' : '—');
  const rows = [
    ['좌표 궤적', `${log.records.length}점 · ${log.totalKm.toFixed(1)}km`, `도로 곡선 · 우리 차 차선 · 미니맵`, '—'],
    ['출발 시각', `${log.start}`, `하늘 ${({ day: '낮', dusk: '노을', night: '밤' })[lv.daypart]}`, lv.chips[0].text],
    ['터널', `${s.tunnels}개`, `터널 ${lv.tunnels.length} · 금색 고리 ${lv.rings.filter(r => r.gold === 'tunnel').length} · 브론토 ${ok(lv.bosses.some(b => b.kind === 'bronto'))}`, lv.chips.find(c => c.key === 'tunnel')?.text ?? '—'],
    ['휴게소', `${s.rests}곳`, `휴게소 장면 · 보급 고리 ${lv.rings.filter(r => r.gold === 'rest').length}`, lv.chips.find(c => c.key === 'rest')?.text ?? '—'],
    ['비', `${s.rains}구간`, `비·흐림 · 스테고 ${ok(lv.bosses.some(b => b.kind === 'stego'))} · 물웅덩이 ${lv.obstacles.filter(o => o.kind === 'puddle').length}`, lv.chips.find(c => c.key === 'rain')?.text ?? '—'],
    ['창문', `${s.windows}번`, `깃발 ${lv.marks.filter(m => m.kind === 'window_open').length * 4}개`, lv.chips.find(c => c.key === 'window')?.text ?? '—'],
    ['급제동', `${lv.marks.filter(m => m.kind === 'hard_brake').length}번`, '우리 차 브레이크등 · 구름 띠(연출만)', '칩 없음(운전 행동)'],
    ['기어 P/D', sig.gear, 'P면 놀이 열림 · D면 잠금', `잠금까지 ${lockMs ?? '-'}ms`],
    ['구간 끝 정차', log.stop.kind, `신호 패널 "${panelText(sig, log)}" · 도착 장소`, lv.chips.find(c => c.key === 'end')?.text],
    ['주행거리', `${log.totalKm.toFixed(1)}km`, `랩터 ${lv.enemies.length}마리(×${lv.crowd.toFixed(2)})`, '—'],
    ['긴 직선(좌표 계산)', lv.straight ? `${lv.straight.km.toFixed(1)}km` : '없음', `트리케라 ${ok(lv.bosses.some(b => b.kind === 'trike'))}`, lv.chips.find(c => c.key === 'straight')?.text ?? '—'],
    ['카드(나올 수 있는 것)', `${possible(lv).length}장`, possible(lv).join(' '), '—'],
  ];
  $('qa').hidden = false;
  $('qa').innerHTML = `<b>?qa 기록→화면 매핑 · ${logId()} · ${MODES[lv.mode].name}</b><table>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
}

if (QA || new URLSearchParams(location.search).has('rec')) {   // ?rec: 개발 표시 없이 녹화 봇만(tools/record.mjs)
  window.__pleos = {
    get game() { return game; }, get level() { return level; }, get stage() { return stage; }, get fps() { return fps; }, get lockMs() { return lockMs; },
    sig, skip(t) { game.t = t; }, start, openRecord, issue, clockOf,
    get degraded() { return degraded; }, set fakeFps(v) { fakeFps = v; },
    get input() { return input; },   // 녹화 봇(tools/record.mjs)이 tx·tap 을 넣는 자리
    // 화면이 숨어 프레임이 안 돌 때(캡처용): n프레임을 직접 돌린다
    step(n = 60, dt = 1 / 60) { for (let i = 0; i < n; i++) { game.update(dt, input); stage.render(game, dt); } hud(); },
  };
}

loadModels().catch(err => console.error('모델을 불러오지 못했습니다', err));
document.querySelectorAll('.qa-only').forEach(el => { el.hidden = !QA; });
$('shelfBtn').addEventListener('click', openShelf);
// (11/12) 앨범 머리의 "공룡 도감" 단추는 탭(지도 · 앨범 · 수집함)으로 바뀌었다. 도감은 수집함 → index.html?album 으로 들어온다
$('dyBack').addEventListener('click', openShelf);
$('dyRecord').addEventListener('click', () => openRecord(journey, leg, true));
for (const id of ['recBack', 'recToDiary']) $(id).addEventListener('click', () => tryDiary(logId()));   // 이동 상세 → 같은 일기
// ?diary=A1: 놀이(v2)에서 "그림일기로 돌아가기"를 누르면 같은 일기로 돌아온다
const startDiary = new URLSearchParams(location.search).get('diary');
const startTrip = new URLSearchParams(location.search).get('trip');
const validTrip = id => hasLog(id ?? '');   // 기록 공급(src/source.js)에 있는 여정이면 연다(11/12: C1 평택 → 구미 추가 — 옛 정규식은 A · B · G 만 받았다)
const initialTrip = validTrip(startDiary) ? startDiary : validTrip(startTrip) ? startTrip : 'A1';
journey = initialTrip[0]; leg = Number(initialTrip[1]);
$('shelfHome').href = `./home.html?trip=${initialTrip}`;
// ?album: 공룡 도감을 바로 연다(수집함에서 올 때 &from=collect → 돌아가기가 수집함으로)
const startParams = new URLSearchParams(location.search);
const openAlbumAtStart = async () => { openAlbum(); albumReturn = startParams.get('from') === 'collect' ? 'collect' : 'shelf'; };
// 처음 주소로 일기를 못 열면 옛 기록 화면이 아니라 앨범 + "다시 열기"로(코덱스 감사 E03)
(validTrip(startDiary) ? tryDiary(startDiary) : startParams.has('album') ? openAlbumAtStart() : openShelf()).catch(err => {
  console.error('기록 불러오기 실패', err);
  show('shelf');
  $('shelfNote').hidden = false;
  $('shelfNote').innerHTML = '<b>기록을 불러오지 못했어요</b><button type="button" class="secondary" data-reload>다시 불러오기</button>';
});
