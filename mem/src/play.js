// 카드 짝 찾기(잠깐 놀이 ③, 2026-11-12). 아이와 앱이 번갈아 3D 여행 카드 두 장씩 뒤집어 같은 그림 짝을 찾는다.
// 끝까지 하면(모든 짝이 나오면 · 이기든 지든) 이번 여행 도착 도시의 상위 카드 — 공룡 · UFO 놀이와 같은 보관함 · 같은 판정(ufo/src/reward.js).
// 규칙은 rules.js · 앱 차례는 app-player.js · 앞면 그림은 face.js. 이 파일은 화면 · 시간 · 저장만.
// 주소: ?log=<여정 id>&from=home|diary · ?mode=all(전국 16곳) · ?fast(시간 줄임) · ?bot(아이 차례도 자동 · 저장 안 함)
import { makeGame, flip, cover, winner, MODES } from './rules.js';
import { appFirst, appSecond } from './app-player.js';
import { drawFace, FACE_RATIO } from './face.js';
import { makeGate } from '../../ufo/src/gate.js';
import { loadJourney, arrivedAtEnd } from '../../ufo/src/journey.js';
import { cityOf, grantCity, gotCity, stampPlay, readStore, WHY } from '../../ufo/src/reward.js';
import { backHref } from '../../src/activities.js';
import { PLACES } from '../../lab/city-card2/places.js';

const q = new URLSearchParams(location.search);
const LOG = q.get('log'), FROM = q.get('from'), BOT = q.has('bot'), FAST = q.has('fast') || BOT;
const T = ms => (FAST ? ms * 0.15 : ms);
const $ = id => document.getElementById(id);
const NAME = Object.fromEntries(PLACES.map(p => [p.id, p.ko]));
// 기록의 도착지 이름 → 3D 카드 이름표(예: '강릉시청' → gangneung). 없으면 null(오늘의 짝 없음)
const placeOf = log => { const n = String(log?.to ?? '').replace(/(시청|군청|구청)$/, ''); return PLACES.find(p => p.ko === n)?.id ?? null; };

let log = null, game = null, timer = 0, paused = false, suspended = false, zoomBusy = false, zoomEnd = null, round = 0, modeKey = MODES[q.get('mode')] ? q.get('mode') : 'normal', kidBot = BOT, saveRetry = null, savedParts = {};
const faces = new Map();                                                    // `${곳}|${밤}` → 그림 주소(같은 판 안에서 두 장이 같은 그림)
const faceUrl = (kind, night) => faces.get(`${kind}|${night ? 1 : 0}`);

// ── 잠금: 주행 중(또는 확인 전)이면 모든 것을 멈춘다. 다시 열려도 저절로 이어 하지 않는다(멈춤 판에서 직접 누름)
const gate = makeGate();
gate.on(s => {
  if (s !== 'allowed') { paused = true; clearTimeout(timer); }
  else if (paused && game && (!game.done || zoomBusy) && $('start').hidden && $('prep').hidden) $('pause').hidden = false;
  else paused = false;
});
paused = !gate.open;
$('resume').addEventListener('click', () => { if (!gate.open || suspended || document.hidden) return; paused = false; $('pause').hidden = true; if (zoomBusy && zoomEnd) zoomEnd(); else next(); });
function suspendPlay() {
  suspended = true;
  if (!game || (game.done && !zoomBusy)) return;
  paused = true; clearTimeout(timer);
  if ($('start').hidden && $('prep').hidden) $('pause').hidden = false;
}
function restorePlay() {
  suspended = false;
  if (paused && game && (!game.done || zoomBusy) && $('start').hidden && $('prep').hidden) $('pause').hidden = false;
}
addEventListener('naranhi:pause', suspendPlay);
addEventListener('naranhi:resume', restorePlay);
addEventListener('blur', suspendPlay);
addEventListener('focus', restorePlay);
document.addEventListener('visibilitychange', () => document.hidden ? suspendPlay() : restorePlay());

// ── 말풍선(규칙에서 나온 사실만 말한다)
const say = t => { $('say').textContent = t; };
const nm = k => NAME[k] ?? k;

// ── 시작 판
function paintStart() {
  $('modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button type="button" class="mode${k === modeKey ? ' on' : ''}" data-mode="${k}">${m.name}<small>${m.sub} · ${m.time}</small></button>`).join('');
  const c = log && cityOf(log);
  $('promise').textContent = !log ? '' : !c ? '' : !arrivedAtEnd(log) ? '중간 정차에서 끝난 기록이라 상위 카드 대상이 아니에요'
    : gotCity(log) ? `${c.name} 상위 카드는 이 여행으로 이미 받았어요` : `끝까지 하면 ${c.name} 상위 카드를 받아요(이기든 지든)`;
}
$('modes').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) { modeKey = b.dataset.mode; paintStart(); } });
$('go').addEventListener('click', () => { if (gate.open) begin(); });
$('again').addEventListener('click', () => { round++; $('result').hidden = true; $('start').hidden = false; paintStart(); });

// ── 판 준비: 씨앗 = 여정 · 그 여정의 놀이 횟수 · 이 화면의 판 번호(판마다 섞는 순서가 다르고, 같은 상태면 같은 판)
function playsOf(id) { const r = readStore('escort-plays'); const v = r.ok ? r.v[id] : null; return typeof v === 'number' ? v : Number(v?.n) || 0; }
async function begin() {
  savedParts = {}; saveRetry = null;
  $('start').hidden = true; $('prep').hidden = false;
  const seed = `${log?.id ?? 'free'}|${log?.start ?? ''}|${log ? playsOf(log.id) : 0}|${round}`;
  game = makeGame(seed, modeKey, placeOf(log));
  $('prepN').textContent = `${game.kinds.length}곳`;
  await new Promise(r => setTimeout(r, 30));                                  // "섞고 있어요"가 먼저 보이게 한 번만 쉰다(한 장 약 20~30ms · 16곳 약 0.5초)
  try {
    for (const k of game.kinds) {
      const key = `${k}|${game.night[k] ? 1 : 0}`;
      if (!faces.has(key)) faces.set(key, drawFace(k, { night: game.night[k], width: 300 }).canvas.toDataURL('image/jpeg', 0.86));
    }
  } catch (e) { console.error('카드 앞면을 그리지 못했어요', e); $('prep').hidden = true; $('failMsg').textContent = String(e?.message ?? e); $('fail').hidden = false; return; }
  $('prep').hidden = true;
  buildBoard(); render();
  say(game.must ? `오늘 다녀온 ${nm(game.must)}도 숨어 있어요. 먼저 뒤집어 보세요!` : '먼저 뒤집어 보세요. 저는 잘 보고 있을게요!');
  if (!gate.open || suspended || document.hidden) { paused = true; $('pause').hidden = false; return; }
  paused = false; next();
}

// ── 카드 뒷면 선화(32장 모두 같다). 좌표 = 카드 창 비율 93 × 133. 색은 play.html 의 #nrHolo · #nrFoil 을 같이 쓴다
const BACK_SVG = `<svg viewBox="0 0 93 133" aria-hidden="true">
  <rect x="5.5" y="7.5" width="82" height="118" rx="2.6" fill="none" stroke="rgba(207,214,255,.32)" stroke-width=".45"/>
  <text x="46.5" y="17.6" text-anchor="middle" font-family="Montserrat, Pretendard, sans-serif" font-weight="700" font-size="3.6" letter-spacing="1.5" fill="#c9cddd" opacity=".75">TRAVEL · CARD</text>
  <line x1="30" y1="20.8" x2="42" y2="20.8" stroke="url(#nrFoil)" stroke-width=".35"/><line x1="51" y1="20.8" x2="63" y2="20.8" stroke="url(#nrFoil)" stroke-width=".35"/>
  <path d="M46.5 19.2 l1.1 1.6 -1.1 1.6 -1.1 -1.6z" fill="#e6e9f6"/>
  <circle cx="46.5" cy="66.5" r="24" fill="rgba(8,9,20,.35)" stroke="url(#nrFoil)" stroke-width=".55"/>
  <circle cx="46.5" cy="66.5" r="17" fill="none" stroke="rgba(207,214,255,.4)" stroke-width=".3" stroke-dasharray=".8 1.2"/>
  <text font-family="Montserrat, Pretendard, sans-serif" font-weight="700" font-size="2.7" letter-spacing=".9" fill="#c9cddd" opacity=".8"><textPath href="#nrRing" textLength="125" lengthAdjust="spacing">NARANHI DIARY · TRAVEL CARD · FAMILY ROAD ·</textPath></text>
  <rect x="38.6" y="56" width="6.4" height="21" rx="1.6" fill="url(#nrHolo)"/><rect x="48" y="56" width="6.4" height="21" rx="1.6" fill="url(#nrHolo)"/>
  <g fill="none" stroke="url(#nrFoil)" stroke-linecap="round">
    <path d="M14 104 q4.4 -2 8.8 0 t8.8 0 t8.8 0 t8.8 0 t8.8 0 t8.8 0 t8.8 0" stroke-width=".55"/>
    <path d="M14 108.5 q4.4 -2 8.8 0 t8.8 0 t8.8 0 t8.8 0 t8.8 0 t8.8 0 t8.8 0" stroke-width=".42" stroke-dasharray="9 2.6" opacity=".8"/>
    <path d="M14 113 q4.4 -2 8.8 0 t8.8 0 t8.8 0 t8.8 0 t8.8 0 t8.8 0 t8.8 0" stroke-width=".3" stroke-dasharray="5 3" opacity=".6"/>
  </g>
  <text x="46.5" y="121.4" text-anchor="middle" font-family="Pretendard, sans-serif" font-weight="700" font-size="3.4" letter-spacing=".9" fill="#c9cddd" opacity=".7">나란히 다이어리</text>
</svg>`;

// ── 판 그리기
function buildBoard() {
  document.body.classList.toggle('wide', game.mode.cols > 4);
  $('board').style.setProperty('--cols', game.mode.cols);
  $('board').innerHTML = game.cards.map(c => `<button type="button" class="card${c.kind === game.must ? ' today' : ''}" data-i="${c.i}" aria-label="카드 ${c.i + 1}"><span class="in"><span class="f back">${BACK_SVG}</span><span class="f front"><img alt="" draggable="false" src="${faceUrl(c.kind, game.night[c.kind])}"><span class="nm">${nm(c.kind)}</span></span></span></button>`).join('');
  layout();
}
function layout() {
  if (!game) return;
  const b = $('board'), r = b.getBoundingClientRect(), gap = parseFloat(getComputedStyle(b).columnGap) || 10;
  const cols = game.mode.cols, rows = game.cards.length / cols;
  const cw = Math.max(40, Math.floor(Math.min((r.width - gap * (cols - 1)) / cols, ((r.height - gap * (rows - 1)) / rows) * FACE_RATIO)));
  b.style.setProperty('--cw', `${cw}px`);
}
addEventListener('resize', layout);
function render() {
  const els = $('board').children;
  for (const c of game.cards) {
    const el = els[c.i]; if (!el) continue;
    el.classList.toggle('up', c.up || !!c.owner);
    el.classList.toggle('mine', c.owner === 'kid'); el.classList.toggle('theirs', c.owner === 'app');
    el.setAttribute('aria-label', c.up || c.owner ? `${nm(c.kind)} 카드` : `카드 ${c.i + 1}`);
  }
  document.body.dataset.turn = game.turn;
  $('kidScore').firstChild.textContent = game.score.kid; $('appScore').firstChild.textContent = game.score.app;
  $('kidTag').textContent = game.turn === 'kid' ? '내 차례' : '기다려요'; $('appTag').textContent = game.turn === 'app' ? '앱 차례' : '기다려요';
  $('left').textContent = `남은 짝 ${game.kinds.length - game.score.kid - game.score.app}`;
  const won = who => game.kinds.filter(k => game.cards.some(c => c.kind === k && c.owner === who)).map(k => `<img alt="${nm(k)}" src="${faceUrl(k, game.night[k])}">`).join('');
  $('kidWon').innerHTML = won('kid'); $('appWon').innerHTML = won('app');
}

// ── 차례 진행: 다음에 할 일(틀린 두 장 덮기 · 앱 차례 · 자동 아이) 하나를 예약한다
function next() {
  clearTimeout(timer);
  if (paused || zoomBusy || !game || game.done) return;
  document.body.classList.toggle('busy', game.open.length === 2 || game.turn === 'app');
  if (game.open.length === 2) {
    timer = setTimeout(() => {
      const was = game.turn; cover(game); render();
      say(was === 'kid' ? '아깝다! 이제 제 차례예요' : '앗, 틀렸어요. 이제 차례예요!');
      next();
    }, T(1150));
    return;
  }
  if (game.turn === 'app' || kidBot) {
    const first = game.open.length === 0;
    timer = setTimeout(() => {
      const p = first ? appFirst(game) : appSecond(game, game.open[0]);
      act(p.i, p.why);
    }, T(first ? 900 : 800));
  }
}
function act(i, why = '') {
  if (paused || zoomBusy || !game || game.done) return;
  const who = game.turn, r = flip(game, i); if (!r) return;
  render();
  const k = game.cards[i].kind;
  if (r === 'first' && who === 'app') say(why === 'pair' ? '아까 본 짝이 생각났어요!' : '어디 보자… 이 카드!');
  if (r === 'miss' && who === 'app' && why === 'slip') say('어… 헷갈렸어요');
  if (r === 'match') {
    say(k === game.must ? `오늘 다녀온 ${nm(k)}이에요!` : who === 'app' ? (why === 'recall' ? `${nm(k)}, 여기 있었죠! 한 번 더 할게요` : `${nm(k)} 짝이에요! 한 번 더 할게요`)
      : game.streak >= 3 ? '기억력이 정말 좋아요!' : `와, ${nm(k)} 짝을 찾았네요!`);
    showZoom(k, who, () => (game.done ? finish() : next()));
    return;
  }
  next();
}
$('board').addEventListener('click', e => {
  const b = e.target.closest('.card'); if (!b || !game || paused || zoomBusy || kidBot) return;
  if (game.turn !== 'kid' || game.open.length >= 2) return;
  act(+b.dataset.i);
});

// ── 짝을 찾은 순간: 그 카드를 크게 띄웠다가 내려놓는다(누르면 바로 넘어간다)
function showZoom(kind, who, done) {
  zoomBusy = true; clearTimeout(timer);
  const z = $('zoom');
  z.style.setProperty('--who', kind === game.must ? 'var(--gold)' : who === 'kid' ? 'var(--kid)' : 'var(--app)');
  z.innerHTML = `<div class="zc"><img alt="${nm(kind)}" src="${faceUrl(kind, game.night[kind])}"><p>${nm(kind)} 짝!<small>${who === 'kid' ? '내 짝이 됐어요' : '앱의 짝이 됐어요'}${kind === game.must ? ' · 오늘 다녀온 곳' : ''}</small></p></div>`;
  z.hidden = false;
  [...$('board').children].filter(el => game.cards[+el.dataset.i].kind === kind).forEach(el => { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); });
  let left = false;
  const end = () => { if (left || paused || !gate.open) return; left = true; clearTimeout(timer); z.hidden = true; z.onclick = null; zoomBusy = false; zoomEnd = null; done(); };
  zoomEnd = end; z.onclick = end;
  timer = setTimeout(end, T(1500));
}

// ── 끝: 결과 · 보상(상위 카드) · 놀이 도장
function finish() {
  clearTimeout(timer); document.body.classList.remove('busy');
  const w = winner(game), { kid, app } = game.score;
  $('resTitle').textContent = w === 'kid' ? '이겼어요!' : w === 'app' ? '이번엔 앱이 이겼어요' : '비겼어요!';
  $('resScore').innerHTML = `<span class="k">나 ${kid}</span> : <span class="a">${app} 앱</span>`;
  paintReward();
  const others = game.kinds.filter(k => k !== placeOf(log));
  $('resPreview').innerHTML = `<p class="note">판에 나온 다른 곳 · 미리보기 — 그곳에 다녀오면 받을 수 있어요</p><div class="row">${others.map(k => `<img alt="${nm(k)}" title="${nm(k)}" src="${faceUrl(k, game.night[k])}">`).join('')}</div>`;
  $('resBack').href = LOG ? backHref('mem', LOG, FROM) : '../home.html';
  $('result').hidden = false;
}
function paintReward() {
  const box = $('resReward'), c = log && cityOf(log), pid = placeOf(log);
  // 도장과 상위 카드는 따로 저장한다. 성공한 구성은 재시도해도 다시 더하지 않는다.
  if (log && !BOT && (FROM === 'home' || FROM === 'diary') && !savedParts.stamp?.ok) savedParts.stamp = stampPlay(log.id);
  const show = html => {
    const st = savedParts.stamp;
    box.innerHTML = (st && !st.ok ? `<p class="fail">놀이 도장을 저장하지 못했어요 · ${WHY[st.why] ?? '다시 해 보세요'}</p>` : '') + html;
    const failed = Object.values(savedParts).some(r => r && !r.ok);
    $('retrySave').hidden = !failed; saveRetry = failed ? paintReward : null;
  };
  if (!log) { show('<p class="note">여행 기록 없이 연 판이라 상위 카드는 없어요</p>'); return; }
  if (!c) { show(''); return; }                                               // 상위 카드가 없어도 도장 실패는 알린다
  if (!arrivedAtEnd(log)) { show('<p class="note">중간 정차에서 끝난 기록이라 상위 카드 대상이 아니에요</p>'); return; }
  const img = pid ? (faceUrl(pid, false) ?? faceUrl(pid, true) ?? drawFace(pid, { width: 300 }).canvas.toDataURL('image/jpeg', 0.86)) : '';
  if (BOT) { show(`<div class="reward">${img ? `<img alt="" src="${img}">` : ''}<div><p><b>${c.name} 상위 카드</b></p><p class="note">시험 판이라 보관하지 않았어요</p></div></div>`); return; }
  const r = savedParts.city?.ok ? savedParts.city : (savedParts.city = grantCity(log));
  const line = r.ok ? (r.dup ? `${c.name} 상위 카드는 이 여행으로 이미 받았어요` : `끝까지 해서 ${c.name} 상위 카드를 받았어요!`) : `보관하지 못했어요 · ${WHY[r.why] ?? '다시 해 보세요'}`;
  show(`<div class="reward">${img ? `<img alt="" src="${img}">` : ''}<div><p><b>★ ${c.name} 상위 카드</b></p><p class="${r.ok ? '' : 'fail'}">${line}</p></div></div>`);
}
$('retrySave').addEventListener('click', () => { if (gate.open && !suspended && !document.hidden) saveRetry?.(); });

// ── 시작: 여정을 읽는다(없거나 못 읽어도 놀이는 된다 — 상위 카드만 없다)
(async () => {
  if (LOG) {
    try { log = await loadJourney(LOG); $('route').textContent = `${log.from ?? ''} → ${log.to ?? ''}`.replace(/시청/g, ''); }
    catch (e) { log = null; $('route').textContent = '여행 기록을 열지 못했어요 · 상위 카드 없이 놀아요'; console.warn(e); }
    const back = backHref('mem', LOG, FROM); $('backTop').href = back; $('startBack').href = back;
  }
  paintStart();
  if (BOT) begin();
})();

// 확인용: 판 상태 · 자동 아이 켜기/끄기
window.__mem = { get game() { return game; }, get paused() { return paused; }, gate, bot(on = true) { kidBot = on; next(); }, begin, faces,
  // 남은 판을 기다림 없이 끝까지 돌린다(아이 · 앱 모두 앱 규칙으로). 결과 판 확인용
  rush() {
    clearTimeout(timer); zoomBusy = false; $('zoom').hidden = true;
    while (game && !game.done) {
      if (game.open.length === 2) { cover(game); continue; }
      const p = game.open.length ? appSecond(game, game.open[0]) : appFirst(game);
      flip(game, p.i);
    }
    render(); finish();
  } };
