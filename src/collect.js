// 수집함(2026-11-12): 관광지 카드 · 공룡 카드 · UFO 카드 세 칸을 나란히 보여 준다.
// 각 놀이가 쌓는 보관함을 읽기만 한다(여기서는 쓰지 않는다). 없는 카드를 가진 것처럼 그리지 않는다.
//   관광지 = localStorage['escort-ufo-cards'] (ufo/src/reward.js 의 grantCity 가 도시 키별 visits 로 쌓는다)
//   공룡   = localStorage['escort-v2-grades'] (src/dinobook.js 의 loadGrades)
//   UFO    = localStorage['escort-ufo-grades'] (ufo/src/reward.js 의 readDex)
import { DINOS, GRADES, loadGrades } from './dinobook.js';
import { readDex, cardHTML, UFO_SLOTS } from '../ufo/src/reward.js';   // UFO_SLOTS = 실제로 받을 수 있는 19칸(코덱스 D3)
import { KIND } from '../ufo/src/foes.js';
import { hasLog, loadLog } from './source.js';
import { tripIds } from './trips.js';
import './gfx/naranhi-sheen.js';   // 포인터를 따라가는 빛줄(--nr-x)

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cnt = v => Math.max(0, Math.floor(Number(v) || 0));
const clamp = v => Math.min(1, Math.max(0, v));

// ── 관광지: 도시 카드 보관함 ──
// ★ ufo/src/reward.js 의 CITIES 와 같이 고칠 것(CITIES 는 내보내지 않아 이름만 옮겨 적었다). 모르는 키는 기록의 도착지 이름으로 채운다.
const CITY_KEY = 'escort-ufo-cards';
const CITY_NAMES = { gumi: '구미', gangneung: '강릉' };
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
// 받은 여행 중 공개 기록(src/trips.js)에 있는 가장 최근 것으로 연다. 없으면(예: 구미 = UFO 전용 기록) 링크 없이 "기록 연결 준비 중"
const PUB = new Set(tripIds());
const cityHref = c => { const id = [...c.visits].reverse().find(v => PUB.has(v)); return id ? `./home.html?trip=${encodeURIComponent(id)}&card=place` : null; };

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

function citySlot() {
  const r = readCities(), list = r.ok ? r.list : [], top = list[0];
  let face, how, count, extra = '';
  if (top) {
    const date = top.at.slice(0, 10);
    face = `<div class="face city"><span class="cg">S</span><small class="ser">CITY CARD · GRADE S</small><strong id="cityName">${esc(top.name)}</strong><em class="en">${esc(top.key.toUpperCase())}</em>`
      + `<div class="rt" id="cityRoute"></div><p class="meta"><span id="cityTrip"></span>${date ? `${esc(date)} 도착 · ` : ''}${top.visits.length}번 여행</p></div>`;   // at = 그 여행의 도착 시각(grantCity 의 arrivalISO) — 저장한 시각이 아니다
    how = cityHref(top) ? '<p class="s-how">놀이를 도착까지 하면 도착 도시의 상위 카드를 받아요</p>' : '<p class="s-how">이 도시의 여행 기록은 앱 일기와 연결 준비 중이에요</p>';
    const shown = list.slice(0, 3);
    extra = `<span class="chips">${shown.map(c => { const h = cityHref(c); return h ? `<a class="chip" href="${h}">${esc(c.name)}<small>×${c.visits.length}</small></a>` : `<span class="chip" title="기록 연결 준비 중">${esc(c.name)}<small>×${c.visits.length}</small></span>`; }).join('')}${list.length > shown.length ? `<em class="more">+${list.length - shown.length}</em>` : ''}</span>`;
  } else {
    face = '<div class="face blank"><b>?</b><small>도착 도시 카드</small></div>';
    how = `<p class="s-how empty">${r.ok ? '아직 받은 카드가 없어요 · 정차 중 잠깐 놀이를 도착까지 하면 받아요' : '도시 카드 보관함을 읽지 못했어요(깨졌거나 막혀 있어요)'}</p>`;
  }
  count = `<b>${r.ok ? list.length : '–'}</b><span>곳</span><small>받은 도시</small>${extra}`;
  const href = top && cityHref(top), hit = href ? `<a class="hit" href="${href}" aria-label="${esc(top.name)} 여행 카드 보기"></a>` : '';
  return { html: slotHTML('01', 'CITY CARD', '관광지 카드', top ? 'gS' : 'empty', face, count, how, hit, top ? '' : ' is-empty'), top };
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

// ── 공룡: v2 공룡 도감(6종 × 금 · 은 · 동) ──
function dinoSlot() {
  const grades = loadGrades();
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
  const how = have
    ? '<p class="s-how">공룡 놀이에서 금 · 은 · 동 카드를 모아요</p>'
    : '<p class="s-how empty">아직 받은 카드가 없어요 · 정차 중 공룡 놀이를 하면 받아요</p>';
  const count = `<b>${have}</b><span>/ ${total}</span><small>모은 카드</small><em class="go">공룡 도감 ›</em>`;
  const hit = '<a class="hit" href="./index.html?album&amp;from=collect" aria-label="공룡 도감 열기"></a>';
  return slotHTML('02', 'DINO CARD', '공룡 카드', best ? `g${best.g}` : 'empty', face, count, how, hit, have ? '' : ' is-empty');
}

// ── UFO: UFO 도감(7종 × 금 A · 은 B · 동 C) ──
const UFO_KINDS = Object.keys(KIND);
const UFO_GRADES = [['A', '금'], ['B', '은'], ['C', '동']];
const ufoCard = (kind, g, n, cls = '') => `<div class="hc g-${g}${n ? '' : ' none'}${cls}" style="background:${KIND[kind].col}">${cardHTML(KIND, kind, g)}${n ? `<span class="n">×${n}</span>` : ''}</div>`;
function ufoSlot(dex) {
  let have = 0, best = null;
  // 셈과 분모는 받을 수 있는 칸(UFO_SLOTS, 19칸)만 — 구름 고래선은 B 한 칸. 지급 규칙에 없는 칸의 옛 값은 지우지 않고 세지도 않는다
  if (dex) for (const [k, g] of UFO_SLOTS) if (cnt(dex[k + g])) have++;
  if (dex) for (const [g] of UFO_GRADES) { const s = UFO_SLOTS.find(([k, sg]) => sg === g && cnt(dex[k + g])); if (s) { best = { k: s[0], g }; break; } }
  const total = UFO_SLOTS.length;
  const face = best ? `<div class="hc g-${best.g}" style="background:${KIND[best.k].col}">${cardHTML(KIND, best.k, best.g)}</div>` : '<div class="face blank"><b>?</b><small>UFO 카드</small></div>';
  const how = !dex ? '<p class="s-how empty">UFO 도감 보관함을 읽지 못했어요(깨졌거나 막혀 있어요)</p>'
    : have ? '<p class="s-how">UFO 놀이에서 돌려보내면 동, 맞게 막으면 은, 끝까지 해내면 금</p>'
      : '<p class="s-how empty">아직 받은 카드가 없어요 · 정차 중 UFO 놀이를 하면 받아요</p>';
  const count = `<b>${dex ? have : '–'}</b><span>/ ${total}</span><small>모은 카드</small><em class="go">UFO 도감 ›</em>`;
  const hit = '<button class="hit" id="ufoHit" type="button" aria-label="UFO 도감 펼치기" aria-haspopup="dialog"></button>';
  return { html: slotHTML('03', 'UFO CARD', 'UFO 카드', best ? `g${best.g} ufo` : 'empty ufo', face, count, how, hit, have ? '' : ' is-empty'), have, total };
}
// 도감 판: 가진 칸만 색, 나머지는 흐리게(게임 결과 화면과 같은 규칙)
function dexHTML(dex) {
  const head = `<i></i>${UFO_KINDS.map(k => `<span class="nm">${esc(KIND[k].short)}</span>`).join('')}`;
  const can = new Set(UFO_SLOTS.map(([k, g]) => k + g));   // 받을 수 없는 칸(고래선 A · C)은 "대상 아님"으로 비워 둔다
  const rows = UFO_GRADES.map(([g, label]) => `<span class="gl">${label}<small>${g}</small></span>${UFO_KINDS.map(k => (can.has(k + g) ? ufoCard(k, g, dex ? cnt(dex[k + g]) : 0) : '<div class="hc na" title="이 등급은 받을 수 없어요"><small>대상 아님</small></div>')).join('')}`).join('');
  return head + rows;
}

// 칸 한 개: 머리(번호 · 영문 · 이름) · 대표 카드(기울면 빛이 돈다) · 모은 수 · 받는 방법 한 줄. 칸 전체를 누르면 도감으로
function slotHTML(no, eng, title, cardCls, face, count, how, hit, extraCls) {
  return `<section class="slot nr-card${extraCls}"><header class="s-head"><div><small>${no} · ${eng}</small><h2>${title}</h2></div><i class="no" aria-hidden="true">${no}</i></header>`
    + `<div class="stage"><div class="c3d ${cardCls}">${face}<i class="foil"></i><i class="glare"></i></div></div>`
    + `<div class="s-count">${count}</div>${how}${hit}</section>`;
}

// ── 그리기 ──
const city = citySlot(), dex = readDex('user'), ufo = ufoSlot(dex);
$('slots').innerHTML = city.html + dinoSlot() + ufo.html;
if (city.top) fillCity(city.top);

// UFO 도감 판 열기 · 닫기
const dexBox = $('dex');
$('dexCount').textContent = dex ? `${ufo.have} / ${ufo.total}` : '읽지 못함';
$('dexGrid').innerHTML = dexHTML(dex);
const openDex = () => { dexBox.hidden = false; $('dexClose').focus(); };
const closeDex = () => { dexBox.hidden = true; $('ufoHit')?.focus(); };
$('ufoHit').addEventListener('click', openDex);
$('dexClose').addEventListener('click', closeDex);
dexBox.addEventListener('click', e => { if (e.target === dexBox) closeDex(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !dexBox.hidden) closeDex(); });
if (new URLSearchParams(location.search).has('ufo')) openDex();   // ?ufo = 도감 판을 펼친 채로 연다

// 기울기: 칸 위에서 포인터가 움직이면 대표 카드가 기울고 무지개 막 · 빛이 따라 돈다(움직일 때만 한 번 칠한다)
for (const slot of document.querySelectorAll('.slot')) {
  const card = slot.querySelector('.c3d');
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
