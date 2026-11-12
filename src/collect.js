// 수집함(2026-11-12): 관광지 카드 · 공룡 카드 · UFO 카드 세 칸을 나란히 보여 준다.
// 각 놀이가 쌓는 보관함을 읽기만 한다(여기서는 쓰지 않는다). 없는 카드를 가진 것처럼 그리지 않는다.
//   관광지 = localStorage['escort-ufo-cards'] (ufo/src/reward.js 의 grantCity 가 도시 키별 visits 로 쌓는다)
//   공룡   = localStorage['escort-v2-grades'] (src/dinobook.js 의 loadGrades)
//   UFO    = localStorage['escort-ufo-grades'] (ufo/src/reward.js 의 readDex)
// 주소(홈이 보낸다): ?kind=place|dino|ufo = 보던 카드 종류(그 칸을 강조 · 포커스) · ?trip=<여행 ID> = 빈 칸의 놀이 버튼이 갈 여행 · ?ufo = UFO 도감을 펼친 채로
import { DINOS, GRADES, loadGrades, gradesState } from './dinobook.js';
import { readDex, cityOf, cardHTML, UFO_SLOTS } from '../ufo/src/reward.js';
import { PLACES } from '../lab/city-card2/places.js';   // 만들어 둔 3D 도시 · 관광지 카드 16종(11/12)   // UFO_SLOTS = 실제로 받을 수 있는 19칸(코덱스 D3)
import { KIND } from '../ufo/src/foes.js';
import { hasLog, loadLog } from './source.js';
import { tripIds } from './trips.js';
import { activity, playHref } from './activities.js';
import './gfx/naranhi-sheen.js';   // 포인터를 따라가는 빛줄(--nr-x)
// 11/12 대표: 날씨 카드(여행하면 차가 겪은 날씨대로 저절로) · 맛집 카드(그 도시에 도착하면) 두 칸을 더한다. 둘 다 저장소를 쓰지 않고 공개 여행 기록에서 센다
import { weatherCards, weatherHref, paintWeather, fontsReady, WEATHERS } from './weather.js';
import { FOODS, foodOfPlace } from './food.js';
import { foodDeepPalette as foodPalette, foodDeepSpecs as foodSpecs, foodGlass as foodPrint } from '../lab/food-card/deep-food.js';   // 맛집 카드 = 3D 카드(11/12 대표) — 여기는 정면에서 본 평면 그림
import { flatFrom } from '../lab/weather-card/flat.js';
import { FESTIVALS, festDeepPalette, festDeepSpecs, festGlass } from '../lab/food-card/deep-festival.js';   // 축제 카드 8종(11/12 대표)
import { festivalOfPlace } from '../lab/food-card/festival.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cnt = v => Math.max(0, Math.floor(Number(v) || 0));
const clamp = v => Math.min(1, Math.max(0, v));

// ── 들어온 주소 ──
const qs = new URLSearchParams(location.search);
// 기록이 있는 여행만 받는다. 없으면 "지도에서 여행 고르기"로 안내한다(G1 로 대신 보내지 않는다)
const TRIP = hasLog(qs.get('trip')) ? qs.get('trip') : null;
const KIND_IN = ['place', 'spot', 'dino', 'ufo', 'weather', 'food', 'fest'].includes(qs.get('kind')) ? qs.get('kind') : null;

// ── 빈 칸 · 읽기 실패의 다음 행동(감사 S05 · E02) ──
// 여행이 있으면 그 여행의 놀이로, 없으면 지도에서 여행부터 고른다. 읽기 실패는 "아직 없음"과 따로 말하고 다시 불러오기를 준다
const pickTrip = (label = '지도에서 여행 고르기') => `<a class="act" href="./home.html">${label} ›</a>`;
const playAct = id => { const h = playHref(id, TRIP, 'home', './'); return h ? `<a class="act" data-play="${id}" href="${esc(h)}">이 여행에서 ${esc(activity(id).name)} ›</a>` : pickTrip(); };
const RETRY = '<button class="act" type="button" data-retry>다시 불러오기</button>';
const FAIL = '저장된 카드를 불러오지 못했어요';
const howBox = (msg, act, id = '') => `<div class="s-how empty"${id ? ` id="${id}"` : ''}><p>${msg}</p>${act}</div>`;

// ── 관광지: 도시 카드 보관함 ──
// ★ ufo/src/reward.js 의 CITIES 와 같이 고칠 것(CITIES 는 내보내지 않아 이름만 옮겨 적었다). 모르는 키는 기록의 도착지 이름으로 채운다.
const CITY_KEY = 'escort-ufo-cards';
const CITY_NAMES = Object.fromEntries(PLACES.map(p => [p.id, p.ko]));   // 11/12: 구미 · 강릉 둘만 적혀 있던 것을 카드 목록에서 가져온다
// 읽기: 없음 = 빈 보관함 · 막힘 / 깨짐 = 실패(reward.js 의 read 와 같은 판정)
function readCities() {
  let s;
  try { s = localStorage.getItem(CITY_KEY); } catch { return { ok: false }; }
  if (s == null) return { ok: true, list: [] };
  let v;
  try { v = JSON.parse(s); } catch { return { ok: false }; }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false };
  const list = [];
  for (const [key, e] of Object.entries(v)) {
    if (!e || typeof e !== 'object') continue;
    const visits = Array.isArray(e.visits) ? e.visits.map(String) : e.last ? [String(e.last)] : [];
    if (!visits.length) continue;   // 다녀온 여행이 없는 항목은 받은 카드로 세지 않는다
    list.push({ key, name: CITY_NAMES[key] ?? key, visits, last: String(e.last ?? visits.at(-1)), at: typeof e.at === 'string' ? e.at : '' });
  }
  list.sort((a, b) => (b.at > a.at ? 1 : b.at < a.at ? -1 : 0));   // 가장 최근에 받은 도시가 대표
  return { ok: true, list };
}
// 관광지 상세 = 앱 첫 화면의 그 여행 카드(3D, 뒷면 = 실제 기록). 메뉴의 "수집함"으로 한 번에 돌아온다(코덱스 D4 — lab 시안 화면으로 보내지 않는다).
// 받은 여행 중 공개 기록(src/trips.js)에 있는 가장 최근 것으로 연다. 없으면(예: 구미 = UFO 전용 기록) 링크처럼 보이지 않게 두고 "열 수 있는 여행 기록은 아직 없어요"
// (카드는 그대로 보관 · 표시한다. 지우거나 다른 여행에 지어 붙이지 않는다 — 감사 E06)
const PUB = new Set(tripIds());
const cityHref = c => { const id = [...c.visits].reverse().find(v => PUB.has(v)); return id ? `./home.html?trip=${encodeURIComponent(id)}&card=place` : null; };
const NO_TRIP = '열 수 있는 여행 기록은 아직 없어요';

// 기록의 경로를 카드 안 작은 선으로(위도 · 경도를 그대로 줄여 그린다. 지어낸 길을 그리지 않는다)
function routeSVG(records) {
  const pts = records.map(r => [Number(r.lon ?? r.lng), Number(r.lat)]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (pts.length < 2) return '';
  const k = Math.cos((pts.reduce((s, p) => s + p[1], 0) / pts.length) * Math.PI / 180);
  const xs = pts.map(p => p[0] * k), ys = pts.map(p => -p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const W = 100, H = 56, pad = 7, s = Math.min((W - pad * 2) / Math.max(1e-9, x1 - x0), (H - pad * 2) / Math.max(1e-9, y1 - y0));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  const step = Math.max(1, Math.ceil(pts.length / 140));
  const P = [];
  for (let i = 0; i < pts.length; i += step) P.push([ox + (xs[i] - x0) * s, oy + (ys[i] - y0) * s]);
  const last = [ox + (xs.at(-1) - x0) * s, oy + (ys.at(-1) - y0) * s]; P.push(last);
  const line = P.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return `<svg class="route" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stop-color="#8fe9ff"/><stop offset=".5" stop-color="#ffe08a"/><stop offset="1" stop-color="#ff8fd0"/></linearGradient></defs>`
    + `<polyline class="glow" points="${line}"/><polyline class="ln" points="${line}"/><circle class="a" cx="${P[0][0].toFixed(1)}" cy="${P[0][1].toFixed(1)}" r="2.2"/><circle class="b" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3"/></svg>`;
}

// ── 카드 전부 펼치기(11/12 대표: "수집함도 꽉 차 있게 — 금 · 은 · 동 + 3D") ──
// 칸마다 대표 카드 한 장 대신 그 종류의 카드 전부를 깐다. 모은 카드는 제 색 + 장수, 아직인 카드도 그림은 보이되 옅게(장수 · 빛 없음 — 가진 것처럼 보이지 않게)
const row = (label, cells) => `<span class="gl">${label}</span>${cells}`;
function dinoDeck(grades) {
  return `<div class="deck d6">${GRADES.map(([g, label]) => row(label, DINOS.map(d => {
    const n = cnt(grades[d.kind + g]);
    return `<div class="mc dino g${g}${n ? '' : ' yet'}" title="${esc(d.short)} ${label}"><img src="./assets/cards/v2/${d.art}.webp" alt="" draggable="false"><b>${esc(d.short)}</b>${n ? `<span class="n">×${n}</span>` : ''}</div>`;
  }).join(''))).join('')}</div>`;
}
function ufoDeck(dex) {
  const can = new Set(UFO_SLOTS.map(([k, g]) => k + g));
  return `<div class="deck d7">${UFO_GRADES.map(([g, label]) => row(label, UFO_KINDS.map(k => {
    if (!can.has(k + g)) return '<div class="mc na"></div>';   // 받을 수 없는 칸(고래선 금 · 동)
    const n = dex ? cnt(dex[k + g]) : 0;
    return `<div class="mc ufo${n ? '' : ' yet'}" title="${esc(KIND[k].short)} ${label}">${ufoCard(k, g, n)}${n ? `<span class="n">×${n}</span>` : ''}</div>`;
  }).join(''))).join('')}</div>`;
}
// 3D 도시 카드: 만들어 둔 도시 · 관광지 카드 전부(lab/city-card2/places.js 의 PLACES 16종 — 도시 9 · 관광지 7).
// 11/12 대표("관광지가 2종만 보인다"): 전에는 받을 수 있는 도시(reward.js 의 CITIES = 구미 · 강릉)만 깔아 2칸이었다. 받은 것은 ×N, 아직인 것도 제 이름으로 깔고 누르면 3D 카드를 연다
// 11/12 대표("관광지와 도시가 합쳐져 있다"): kind = 'city'(도시 9) · 'spot'(관광지 7)로 칸을 나눈다
const placesOf = kind => PLACES.filter(p => (p.kind === 'spot') === (kind === 'spot'));
function cityDeck(list, kind = 'city') {
  const got = new Map(list.map(c => [c.key, c]));
  return `<div class="deck d9">${placesOf(kind).map(p => {
    const c = got.get(p.id);
    return `<a class="mc city mini${c ? ' has' : ''}" href="./lab/city-card2/deep.html?city=${encodeURIComponent(p.id)}" title="${esc(p.ko)} 3D 카드 보기"><div class="face city"><small class="ser">${p.kind === 'spot' ? 'SPOT' : 'CITY'} ${esc(p.no)}</small><strong>${esc(p.ko)}</strong><em class="en">${esc(p.en)}</em><p class="meta">${c ? `${c.visits.length}번 여행 · 받음` : '아직 없음'}</p></div>${c ? `<span class="n">×${c.visits.length}</span>` : ''}</a>`;
  }).join('')}</div>`;
}
async function fillDeckRoutes() {
  for (const id of PUB) {
    try {
      const log = await loadLog(id), c = cityOf(log), box = c && document.querySelector(`.deck .rt[data-city="${c.key}"]`);
      if (box && !box.innerHTML) box.innerHTML = routeSVG(log.records ?? []);
    } catch { /* 기록을 못 읽으면 길 없이 둔다 */ }
  }
}

function citySlot() {
  const r = readCities(), list = r.ok ? r.list : [], top = list[0];
  let face, how, count, extra = '';
  if (r.ok) face = cityDeck(list, 'city');   // 11/12: 받은 도시 · 아직인 도시를 모두 깐다(아래 대표 카드 한 장 대신)
  if (top) {
    const date = top.at.slice(0, 10);
    if (!face) face = `<div class="face city"><span class="cg">S</span><small class="ser">CITY CARD · GRADE S</small><strong id="cityName">${esc(top.name)}</strong><em class="en">${esc(top.key.toUpperCase())}</em>`
      + `<div class="rt" id="cityRoute"></div><p class="meta"><span id="cityTrip"></span>${date ? `${esc(date)} 도착 · ` : ''}${top.visits.length}번 여행</p></div>`;   // at = 그 여행의 도착 시각(grantCity 의 arrivalISO) — 저장한 시각이 아니다
    how = cityHref(top) ? '<p class="s-how">놀이를 도착까지 하면 도착 도시의 상위 카드를 받아요</p>' : `<p class="s-how">${NO_TRIP}</p>`;
    const shown = list.slice(0, 3);
    // 열 수 있는 여행이 없는 도시 칩은 링크처럼 보이지 않게(.off: 점선 · 흐린 글자 · 기본 커서)
    extra = `<span class="chips">${shown.map(c => { const h = cityHref(c); return h ? `<a class="chip" href="${h}" aria-label="${esc(c.name)} 여행 카드 보기">${esc(c.name)}<small>×${c.visits.length}</small></a>` : `<span class="chip off" title="${NO_TRIP}">${esc(c.name)}<small>×${c.visits.length}</small><span class="sr-only"> · ${NO_TRIP}</span></span>`; }).join('')}${list.length > shown.length ? `<em class="more">+${list.length - shown.length}</em>` : ''}</span>`;
  } else {
    face ??= '<div class="face blank"><b>?</b><small>도착 도시 카드</small></div>';
    how = r.ok ? howBox('아직 모은 도시 카드가 없어요 · 놀이를 끝까지 하면 받아요', TRIP ? playAct('dino') : pickTrip(), 'cityHow') : howBox(FAIL, RETRY);
  }
  count = `<b>${r.ok ? list.length : '–'}</b><span>곳</span><small>카드를 모은 도시</small>${extra}`;
  const href = top && cityHref(top), hit = href ? `<a class="hit" href="${href}" aria-label="${esc(top.name)} 여행 카드 보기"></a>` : '';
  return { html: slotHTML('place', '01', 'CITY CARD', '도시 카드', r.ok ? 'deck' : top ? 'gS' : 'empty', face, count, how, hit, top ? '' : ' is-empty'), top };
}
// 대표 도시 카드에 그 여행 기록의 출발 → 도착 · 거리 · 경로를 얹는다(기록이 없으면 비워 둔다)
async function fillCity(top) {
  const id = top.last;
  if (!hasLog(id)) return;
  try {
    const log = await loadLog(id);
    const from = String(log.from ?? '').replace(/시청$/, ''), to = String(log.to ?? '').replace(/시청$/, '');
    if (!CITY_NAMES[top.key] && to) $('cityName').textContent = to;
    if (from && to) $('cityTrip').textContent = `${from} → ${to}${Number.isFinite(log.totalKm) ? ` · ${Math.round(log.totalKm)}km` : ''}`;
    $('cityRoute').innerHTML = routeSVG(log.records ?? []);
  } catch { /* 기록을 못 읽으면 경로 없이 둔다 */ }
}
// ?trip 의 도착지 이름으로 놀이 버튼 글자를 채운다(못 읽으면 "이 여행에서 …" 그대로).
// 도착지에 도시 카드가 없는 여행이면(reward.js 의 cityOf = null) 관광지 빈 칸은 놀이 대신 다른 여행 고르기로 안내한다
async function fillTrip() {
  if (!TRIP) return;
  let log;
  try { log = await loadLog(TRIP); } catch { return; }
  const to = String(log.to ?? '').replace(/시청$/, '');
  if (to) for (const a of document.querySelectorAll('[data-play]')) a.textContent = `${to} 여행에서 ${activity(a.dataset.play).name} ›`;
  const how = $('cityHow');
  if (how && !cityOf(log)) how.innerHTML = `<p>이 여행의 도착지는 아직 도시 카드가 없는 곳이에요</p>${pickTrip('지도에서 다른 여행 고르기')}`;
}

// ── 공룡: v2 공룡 도감(6종 × 금 · 은 · 동) ──
function dinoSlot() {
  // loadGrades 는 막힘 · 깨짐을 빈 값({})으로 돌려준다 → gradesState 로 먼저 읽기 실패('lost')를 가려 "아직 없음"과 따로 말한다(감사 E02)
  const ok = gradesState() !== 'lost', grades = ok ? loadGrades() : {};
  let have = 0, best = null;
  for (const d of DINOS) for (const [g] of GRADES) if (cnt(grades[d.kind + g])) have++;
  for (const [g, label] of GRADES) {   // GRADES 순서 = 금 → 은 → 동. 가장 높은 등급을 가진 첫 공룡이 대표
    const d = DINOS.find(x => cnt(grades[x.kind + g]));
    if (d) { best = { d, g, label }; break; }
  }
  const total = DINOS.length * GRADES.length;
  const face = best
    ? `<div class="face dino g${best.g}"><img src="./assets/cards/v2/${best.d.art}.webp" alt="" draggable="false"><em>${best.label}</em><b>${esc(best.d.short)}</b></div>`
    : '<div class="face dino none"><img src="./assets/cards/v2/trex-sticker.webp" alt="" draggable="false"><b>?</b></div>';
  const how = !ok ? howBox(FAIL, RETRY)
    : have ? '<p class="s-how">공룡 놀이에서 금 · 은 · 동 카드를 모아요</p>'
      : howBox('아직 모은 공룡 카드가 없어요', TRIP ? playAct('dino') : pickTrip());
  // 셈 = 가진 (공룡, 등급) 칸 수(장수가 아니다). 같은 카드를 여러 장 받아도 한 종으로 센다
  const count = `<b>${ok ? have : '–'}</b><span>/ ${total}</span><small>모은 카드 종류</small><em class="go">공룡 도감 ›</em>`;
  const hit = '<a class="hit" href="./index.html?album&amp;from=collect" aria-label="공룡 도감 열기"></a>';
  return slotHTML('dino', '06', 'DINO CARD', '공룡 카드', ok ? 'deck' : 'empty', ok ? dinoDeck(grades) : face, count, how, hit, have ? '' : ' is-empty');   // 11/12: 6종 × 금 · 은 · 동 전부
}

// ── UFO: UFO 도감(7종 · 받을 수 있는 카드 19종) ──
const UFO_KINDS = Object.keys(KIND);
const UFO_GRADES = [['A', '금'], ['B', '은'], ['C', '동']];
// 카드 안 등급 표시는 reward.js 의 cardHTML 이 금 · 은 · 동(GRADE_KO)으로 그린다
const ufoArt = (kind, g) => cardHTML(KIND, kind, g);
const ufoCard = (kind, g, n, cls = '') => `<div class="hc g-${g}${n ? '' : ' none'}${cls}" style="background:${KIND[kind].col}">${ufoArt(kind, g)}${n ? `<span class="n">×${n}</span>` : ''}</div>`;
function ufoSlot(dex) {
  let have = 0, best = null;
  // 셈과 분모는 받을 수 있는 칸(UFO_SLOTS, 19칸)만 — 구름 고래선은 B 한 칸. 지급 규칙에 없는 칸의 옛 값은 지우지 않고 세지도 않는다
  if (dex) for (const [k, g] of UFO_SLOTS) if (cnt(dex[k + g])) have++;
  if (dex) for (const [g] of UFO_GRADES) { const s = UFO_SLOTS.find(([k, sg]) => sg === g && cnt(dex[k + g])); if (s) { best = { k: s[0], g }; break; } }
  const total = UFO_SLOTS.length;
  const face = best ? `<div class="hc g-${best.g}" style="background:${KIND[best.k].col}">${ufoArt(best.k, best.g)}</div>` : '<div class="face blank"><b>?</b><small>UFO 카드</small></div>';
  // 등급 규칙(ufo/src/foes.js 의 gradeOf): 그냥 돌려보내면 동, 종류별 대응(피하기 · 막기 · 끊기 …)을 하면 은, 그 대응을 놓침 없이 하면 금
  const how = !dex ? howBox(FAIL, RETRY)
    : have ? '<p class="s-how">돌려보내면 동 · 종류별 조건을 해내면 은 · 금 (조건은 UFO 도감에)</p>'
      : howBox('아직 모은 UFO 카드가 없어요', TRIP ? playAct('ufo') : pickTrip());
  const count = `<b>${dex ? have : '–'}</b><span>/ ${total}</span><small>모은 카드 종류</small><em class="go">UFO 도감 ›</em>`;
  const hit = '<button class="hit" id="ufoHit" type="button" aria-label="UFO 도감 펼치기" aria-haspopup="dialog"></button>';
  return { html: slotHTML('ufo', '07', 'UFO CARD', 'UFO 카드', dex ? 'deck' : 'empty ufo', dex ? ufoDeck(dex) : face, count, how, hit, have ? '' : ' is-empty'), have, total };   // 11/12: 7종 × 금 · 은 · 동 전부(받을 수 있는 19칸)
}
// 도감 판: 가진 칸만 색, 나머지는 흐리게(게임 결과 화면과 같은 규칙). 은 · 금 카드 아래에는 그 종류의 조건(놀이가 쓰는 말 그대로 — foes.js KIND 의 B · A)
function dexHTML(dex) {
  const head = `<i></i>${UFO_KINDS.map(k => `<span class="nm">${esc(KIND[k].short)}</span>`).join('')}`;
  const can = new Set(UFO_SLOTS.map(([k, g]) => k + g));   // 받을 수 없는 칸(고래선 금 · 동)은 "해당 등급 없음"으로 비워 둔다
  const cell = (k, g) => {
    if (!can.has(k + g)) return '<div class="cell"><div class="hc na"><small>해당 등급 없음</small></div></div>';
    const rule = g === 'C' ? '' : KIND[k][g];
    return `<div class="cell">${ufoCard(k, g, dex ? cnt(dex[k + g]) : 0)}${rule ? `<small class="rule">${esc(rule)}</small>` : ''}</div>`;
  };
  const rows = UFO_GRADES.map(([g, label]) => `<span class="gl">${label}</span>${UFO_KINDS.map(k => cell(k, g)).join('')}`).join('');
  return head + rows;
}

// 칸 한 개: 머리(번호 · 영문 · 이름) · 대표 카드(기울면 빛이 돈다) · 모은 수 · 받는 방법 한 줄. 칸 전체를 누르면 도감으로
function slotHTML(kind, no, eng, title, cardCls, face, count, how, hit, extraCls) {
  return `<section class="slot nr-card${extraCls}" data-kind="${kind}" aria-label="${title}"><header class="s-head"><div><small>${no} · ${eng}</small><h2>${title}</h2></div><i class="no" aria-hidden="true">${no}</i></header>`
    + (cardCls === 'deck' ? `<div class="stage deck-stage">${face}</div>` : `<div class="stage"><div class="c3d ${cardCls}">${face}<i class="foil"></i><i class="glare"></i></div></div>`)
    + `<div class="s-count">${count}</div>${how}${hit}</section>`;
}

// ── 관광지 카드(11/12): 도시 카드와 나눈 칸. 아직 놀이로 받는 길이 없어 모두 '아직 없음'으로 깔고, 누르면 3D 카드를 연다
function spotSlot() {
  const r = readCities(), list = r.ok ? r.list : [], spots = placesOf('spot'), have = list.filter(c => spots.some(p => p.id === c.key)).length;
  const count = `<b>${r.ok ? have : '–'}</b><span>/ ${spots.length}</span><small>모은 관광지</small>`;
  return slotHTML('spot', '02', 'SPOT CARD', '관광지 카드', 'deck', cityDeck(list, 'spot'), count, '<p class="s-how">카드를 누르면 3D 로 크게 볼 수 있어요</p>', '', '');
}

// ── 날씨 카드 · 맛집 카드(11/12): 8칸씩 모두 깔고, 공개 여행 기록에서 센 장수만 ×N
function weatherSlot() {
  // 링크 이름은 보이는 글자(날씨 이름 · ×N)로 읽히게 aria-label 을 두지 않는다(11/12 코드리뷰 8)
  const deck = `<div class="deck d4" id="wxDeck">${WEATHERS.map(w => `<a class="mc wx" data-wxc="${w.id}" href="${weatherHref('./', w.id, 'day', '&from=collect')}" title="${esc(w.ko)} 날씨 카드 3D 로 보기"><span class="wx-img" data-wx="${w.id}" data-sky="day"></span><b>${esc(w.ko)}</b></a>`).join('')}</div>`;
  const count = `<b id="wxHave">–</b><span>/ ${WEATHERS.length}</span><small>모은 날씨</small>`;
  // 지금 차 신호로 받을 수 있는 것은 맑음 · 안개 · 보슬비 · 폭우. 눈 · 함박눈 · 번개 · 흐림은 기상청 관측을 붙이면 받는다(11/12 코드리뷰 7)
  return slotHTML('weather', '03', 'WEATHER CARD', '날씨 카드', 'deck', deck, count, '<p class="s-how">여행하면 차가 겪은 날씨대로 저절로 받아요(와이퍼 · 안개등 · 시각). 눈 · 번개 · 흐림은 기상청 연결 뒤</p>', '', '');
}
function foodSlot() {
  const deck = `<div class="deck d4" id="foodDeck">${FOODS.map(f => `<a class="mc food" data-food="${f.id}" href="./lab/food-card/index.html?f=${f.id}&from=collect" title="${esc(f.city)} ${esc(f.dish)} 3D 카드로 보기"><canvas width="250" height="358" aria-hidden="true"></canvas><b>${esc(f.city)} ${esc(f.dish)}</b></a>`).join('')}</div>`;
  const count = `<b id="foodHave">–</b><span>/ ${FOODS.length}</span><small>모은 맛집</small>`;
  return slotHTML('food', '04', 'FOOD CARD', '맛집 카드', 'deck', deck, count, '<p class="s-how">그 도시에 도착한 여행이 있으면 받아요(종류마다 한 장)</p>', '', '');
}
function festSlot() {
  const deck = `<div class="deck d4" id="festDeck">${FESTIVALS.map(f => `<a class="mc food fest" data-fest="${f.id}" href="./lab/food-card/index.html?set=fest&f=${f.id}&from=collect" title="${esc(f.place)} ${esc(f.name)} 3D 카드로 보기"><canvas width="250" height="358" aria-hidden="true"></canvas><b>${esc(f.city)} ${esc(f.name)}</b></a>`).join('')}</div>`;
  const count = `<b id="festHave">–</b><span>/ ${FESTIVALS.length}</span><small>모은 축제</small>`;
  return slotHTML('fest', '05', 'FESTIVAL CARD', '축제 카드', 'deck', deck, count, '<p class="s-how">그 도시에 도착한 여행이 있으면 받아요(열리는 때는 해마다 달라요)</p>', '', '');
}
// 평면 그림 채우기: 한 장씩 쉬어 가며(화면이 멈추지 않게) · 한 장이 실패해도 나머지는 그린다
const yieldTask = () => new Promise(r => { const mc = new MessageChannel(); mc.port1.onmessage = () => r(); mc.port2.postMessage(0); });
async function paintFlat(deck, sel, pal, specs, print) {
  for (const el of deck.querySelectorAll(sel)) {
    await yieldTask();
    try { const cv = el.querySelector('canvas'), pic = flatFrom(pal(el), specs, print, cv.width); cv.getContext('2d').drawImage(pic, 0, 0, cv.width, cv.height); } catch { el.classList.add('fail'); }
  }
}
const tag = (el, n) => { el.querySelector('.n')?.remove(); if (n) el.insertAdjacentHTML('beforeend', `<span class="n">×${n}</span>`); };
async function fillWeatherFood() {
  const deckW = $('wxDeck'), deckF = $('foodDeck'), deckE = $('festDeck');
  // 맛집 그림: 글꼴을 기다린 뒤, 한 장이 실패해도 나머지 · 날씨 칸은 그대로 간다(11/12 코드리뷰 4 · 5)
  fontsReady().then(async () => {
    await paintFlat(deckF, '.mc.food:not(.fest)', el => foodPalette(FOODS.find(f => f.id === el.dataset.food)), foodSpecs, foodPrint);
    await paintFlat(deckE, '.mc.fest', el => festDeepPalette(FESTIVALS.find(f => f.id === el.dataset.fest)), festDeepSpecs, festGlass);
  });
  const logs = (await Promise.all([...PUB].map(id => loadLog(id).catch(() => null)))).filter(Boolean);
  const wx = {}, food = {}, fest = {};
  for (const lg of logs) {
    for (const c of weatherCards(lg)) (wx[c.w] ??= { n: 0, sky: c.sky }).n++;   // 그림은 처음 받은 날씨의 하늘로
    // 도착한 여행만: 일기(journalOf)와 같은 기준 — 끝이 충전 · 주유면 "근처 도착"이라 세지 않는다(11/12 코드리뷰 9)
    const ev = lg.events ?? [], arrived = ev.some(e => e.event === 'arrive') && !ev.some(e => e.event === 'charge_start' || e.event === 'fuel_start');
    const f = foodOfPlace(lg.to); if (f && arrived) food[f.id] = (food[f.id] ?? 0) + 1;
    const e = festivalOfPlace(lg.to); if (e && arrived) fest[e.id] = (fest[e.id] ?? 0) + 1;
  }
  for (const el of deckW.querySelectorAll('.mc.wx')) {
    const got = wx[el.dataset.wxc]; tag(el, got?.n ?? 0);
    if (got) { el.querySelector('.wx-img').dataset.sky = got.sky; el.href = weatherHref('./', el.dataset.wxc, got.sky, '&from=collect'); }
  }
  for (const el of deckF.querySelectorAll('.mc.food')) tag(el, food[el.dataset.food] ?? 0);
  for (const el of deckE.querySelectorAll('.mc.fest')) tag(el, fest[el.dataset.fest] ?? 0);
  $('wxHave').textContent = Object.keys(wx).length; $('foodHave').textContent = Object.keys(food).length; $('festHave').textContent = Object.keys(fest).length;
  await paintWeather(deckW, 220);
}

// ── 그리기 ──
const city = citySlot(), dex = readDex('user'), ufo = ufoSlot(dex);
// 11/12 대표: 도시 · 관광지 · 날씨 · 맛집이 앞, 공룡 · UFO(잠깐 놀이의 카드)는 맨 뒤
$('slots').innerHTML = city.html + spotSlot() + weatherSlot() + foodSlot() + festSlot() + dinoSlot() + ufo.html;
fillWeatherFood().catch(() => { for (const id of ['wxHave', 'foodHave', 'festHave']) $(id).textContent = '–'; });
// 칸 일곱은 옆으로 이어진다(한 화면에 셋). 머리의 칸 이름을 누르면 그 칸으로
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => document.querySelector(`.slot[data-kind="${b.dataset.go}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' })));
if (city.top && document.getElementById('cityRoute')) fillCity(city.top);
fillDeckRoutes();
fillTrip();
addEventListener('click', e => { if (e.target.closest('[data-retry]')) location.reload(); });   // 다시 불러오기 = 같은 주소로 다시 읽는다

// UFO 도감 판 열기 · 닫기
const dexBox = $('dex');
$('dexCount').textContent = dex ? `${ufo.have} / ${ufo.total}` : '불러오지 못함';
$('dexSub').textContent = `${UFO_KINDS.length}종의 UFO · 카드 ${UFO_SLOTS.length}종`;
$('dexGrid').innerHTML = dexHTML(dex);
if (!dex) $('dexHow').innerHTML = `${FAIL} ${RETRY}`;
const openDex = () => { dexBox.hidden = false; $('dexClose').focus(); };
const closeDex = () => { dexBox.hidden = true; $('ufoHit')?.focus(); };
$('ufoHit').addEventListener('click', openDex);
$('dexClose').addEventListener('click', closeDex);
dexBox.addEventListener('click', e => { if (e.target === dexBox) closeDex(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !dexBox.hidden) closeDex(); });

// ?kind = 홈에서 보던 카드 종류: 그 칸을 강조하고 포커스를 옮긴다(새 화면 · 탭을 만들지 않는다 — 감사 S06)
if (KIND_IN) {
  const slot = document.querySelector(`.slot[data-kind="${KIND_IN}"]`);
  if (slot) {
    slot.classList.add('picked');
    let target = slot.querySelector('.hit') ?? slot.querySelector('.act');
    if (!target) { slot.tabIndex = -1; target = slot; }
    slot.scrollIntoView({ block: 'nearest' });
    target.focus({ preventScroll: true });
  }
}
if (qs.has('ufo')) openDex();   // ?ufo = 도감 판을 펼친 채로 연다

// 기울기: 칸 위에서 포인터가 움직이면 대표 카드가 기울고 무지개 막 · 빛이 따라 돈다(움직일 때만 한 번 칠한다)
for (const slot of document.querySelectorAll('.slot')) {
  const card = slot.querySelector('.c3d');
  if (!card) continue;   // 카드를 펼친 칸(.deck)은 기울이지 않는다
  let raf = 0, px = 0.5, py = 0.5;
  const paint = () => {
    raf = 0;
    card.style.setProperty('--ry', `${((px - 0.5) * 30).toFixed(1)}deg`);
    card.style.setProperty('--rx', `${((0.5 - py) * 24).toFixed(1)}deg`);
    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  };
  slot.addEventListener('pointermove', e => {
    const r = slot.getBoundingClientRect();
    px = clamp((e.clientX - r.left) / r.width); py = clamp((e.clientY - r.top) / r.height);
    slot.classList.add('live');
    if (!raf) raf = requestAnimationFrame(paint);
  }, { passive: true });
  slot.addEventListener('pointerleave', () => { slot.classList.remove('live'); for (const k of ['--rx', '--ry', '--mx', '--my']) card.style.removeProperty(k); });
}
