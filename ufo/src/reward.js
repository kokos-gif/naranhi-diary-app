// UFO 놀이 보상 (2026-11-11 · r2): 끝까지 지키면(점수와 상관없이 도착하면) 도착 도시의 S급 3D 카드 · UFO 도감(C/B/A).
// 저장 열쇠는 이 놀이 전용만 쓴다. 공룡 도감 · 그림일기 스티커 열쇠는 건드리지 않는다.
//   예외(11/12): 일기에서 들어온 사람 판은 'escort-plays'[여정 id] 에 도장(n +1)과 대표 카드(ufo = 그 여행의 누적 최고 등급)를 남긴다(stampPlay).
//   사람 보관함: 'escort-ufo-cards'(도시 카드) · 'escort-ufo-grades'(UFO 도감)
//   시험 보관함: 'escort-ufo-test-cards' · 'escort-ufo-test-grades' (?bot&save 일 때만 쓴다. 사람 보관함은 시험이 건드리지 않는다)
//   escort-ufo-cards  = { gumi: { grade: 'S', n: 다녀온 여행 수, visits: [여정 id…], last: 여정 id, at: 기록의 도착 시각(ISO) } }
//     방문은 (여정 id, 장소)로 한 번만 센다. 같은 여행을 다시 놀아도 n 이 늘지 않는다(r1 의 n = 받은 횟수였다 → 읽을 때 last 하나를 방문으로 옮긴다).
//   escort-ufo-grades = { scoutA: 장수, …, _applied: [놀이 결과 id…] }   (같은 결과 id 는 두 번 더하지 않는다 → 저장 다시 하기가 안전하다)
// r2: 저장 결과를 숨기지 않는다. 깨진 보관함은 빈 보관함으로 덮어쓰지 않고 실패로 알린다. 쓰기 실패 · 부분 실패를 돌려준다.
import { clockOf } from '../../src/level.js';

const KEYS = { user: { cards: 'escort-ufo-cards', dex: 'escort-ufo-grades' }, test: { cards: 'escort-ufo-test-cards', dex: 'escort-ufo-test-grades' } };
// 도착 도시 → 카드 열쇠. 지금은 구미만 3D 카드 화면(lab/city-card2/deep.html)이 있다
const CITIES = { 구미: { key: 'gumi', name: '구미' }, 강릉: { key: 'gangneung', name: '강릉' } };   // 11/12: 강릉(G1) 추가 · 공룡 놀이도 이 보관함에 넣는다
export const cityOf = log => CITIES[String(log.to ?? '').replace(/시청$/, '')] ?? null;
export const cityLink = c => `../lab/city-card2/deep.html?city=${c.key}`;

// 기록의 도착 시각(출발 날짜 + 출발 시각 + 마지막 기록 t). 한국 시각(+09:00)
export function arrivalISO(log) {
  const last = log.records.at(-1), [h, m] = String(log.start).split(':').map(Number), days = Math.floor((h * 3600 + m * 60 + last.t) / 86400);
  const d = new Date(`${log.date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days);
  return `${d.toISOString().slice(0, 10)}T${clockOf(log, last.t)}:00+09:00`;
}
// 읽기(11/12 A1): 없음 · 정상 · 손상 · 접근 불가를 나눈다(state). 없음만 빈 보관함(성공)이고, 손상 · 막힘은 실패다 — 원문은 덮어쓰지 않는다(손상이면 raw 에 원문 그대로)
// 공룡 놀이(v2/src/diary.js)도 이 두 함수로 escort-plays · escort-v2-grades · escort-diary-v1 을 읽고 쓴다
export function readStore(key) {
  let s;
  try { s = localStorage.getItem(key); } catch { return { ok: false, state: 'blocked', why: 'blocked' }; }
  if (s == null) return { ok: true, state: 'none', v: {} };
  try { const v = JSON.parse(s); if (v && typeof v === 'object' && !Array.isArray(v)) return { ok: true, state: 'ok', v }; } catch { /* 아래에서 손상으로 돌려준다 */ }
  return { ok: false, state: 'corrupt', why: 'corrupt', raw: s };
}
export function writeStore(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); return { ok: true }; } catch { return { ok: false, why: 'write' }; } }
const read = readStore, write = writeStore;

// 도시 카드(구미 아닌 기록이면 card: null). 돌려주는 값: { ok, card, dup, why }
export function grantCity(log, store = 'user') {
  const c = cityOf(log); if (!c) return { ok: true, card: null };
  const r = read(KEYS[store].cards); if (!r.ok) return { ok: false, why: r.why, card: { ...c, grade: 'S', n: 0 } };
  const prev = r.v[c.key] ?? {}, visits = Array.isArray(prev.visits) ? prev.visits.slice() : prev.last ? [String(prev.last)] : [];
  const dup = visits.includes(log.id); if (!dup) visits.push(log.id);
  // 도착 시각을 못 만들면(기록 시각 형식이 어긋난 경우) 빈 글자로 두고 지급은 계속한다 — 예외로 결과 판이 안 뜨는 일을 막는다(11/12 코드리뷰 낮음)
  const isoOr = l => { try { return arrivalISO(l); } catch { return ''; } };
  const entry = { grade: 'S', n: visits.length, visits, last: log.id, at: isoOr(log) }, card = { ...c, ...entry };
  if (dup && Array.isArray(prev.visits)) return { ok: true, dup: true, card };   // 이미 이 여행으로 받은 카드: 다시 쓰지 않는다
  const w = write(KEYS[store].cards, { ...r.v, [c.key]: entry });
  return w.ok ? { ok: true, dup, card } : { ok: false, why: w.why, card: { ...card, n: Math.max(0, visits.length - (dup ? 0 : 1)) } };
}
// 이번 판의 등급 카드를 도감에 더한다. grades = { scoutA: 1, … } · resultId = 이 놀이 결과 id(같은 id 는 한 번만). 돌려주는 값: { ok, dup, why }
export function saveDex(grades, resultId, store = 'user') {
  const r = read(KEYS[store].dex); if (!r.ok) return { ok: false, why: r.why };
  const applied = Array.isArray(r.v._applied) ? r.v._applied : [];
  if (applied.includes(resultId)) return { ok: true, dup: true };
  const next = { ...r.v };
  for (const [k, n] of Object.entries(grades)) next[k] = (Number(next[k]) || 0) + n;
  next._applied = [...applied, resultId].slice(-40);
  const w = write(KEYS[store].dex, next);
  return w.ok ? { ok: true } : { ok: false, why: w.why };
}
// 한 판의 보관(11/12 A2): 구성(도장 · 도시 카드 · 도감)마다 결과를 남긴다. prev = 같은 판의 앞 결과 — 성공한 구성은 다시 부르지 않고 실패한 구성만 다시 한다.
// 여러 열쇠를 한 번에 쓰는 것으로 가정하지 않는다. 도감은 결과 id(_applied), 도시는 (여정 id, 장소)로도 한 번만 센다.
// stamp = 일기 도장에 넘길 값({ ufo }) · 도장을 찍지 않는 판(시험 · 일기 밖)은 null. city = 도시 카드를 줄 기록인가
export function saveRun(prev, { log, grades, resultId, store = 'user', stamp = null, city = false }) {
  const keep = r => (r?.ok ? r : null), p = prev ?? {};
  const st = keep(p.stamp) ?? (stamp ? stampPlay(log.id, stamp) : null);
  return { id: resultId, stamp: st, city: city ? (keep(p.city) ?? grantCity(log, store)) : null, dex: keep(p.dex) ?? saveDex(grades, resultId, store) };
}
export function readDex(store = 'user') { const r = read(KEYS[store].dex); if (!r.ok) return null; const { _applied, ...v } = r.v; return v; }
// 준비판 보상 약속(11/12 감사 S03): 이 여행으로 도시 상위 카드를 이미 받았는가 — grantCity 의 dup 판정(escort-ufo-cards 의 visits)을 읽기만 한다(쓰지 않는다).
// 돌려주는 값: true = 이미 받음 · false = 아직(또는 도시 카드가 없는 도착지) · null = 보관함을 읽지 못함
export function gotCity(log, store = 'user') {
  const c = cityOf(log); if (!c) return false;
  const r = read(KEYS[store].cards); if (!r.ok) return null;
  const prev = r.v[c.key] ?? {}, visits = Array.isArray(prev.visits) ? prev.visits : prev.last ? [String(prev.last)] : [];
  return visits.includes(log.id);
}
export const WHY = { blocked: '이 화면에서 보관함을 쓸 수 없어요', corrupt: '보관함 자료가 깨져 있어 덮어쓰지 않았어요', write: '보관함에 쓰지 못했어요(공간이 모자라거나 막혀 있어요)' };

// UFO 도감에서 실제로 받을 수 있는 칸(11/12 D3) = 19개 [종류, 등급]: 일반 6종 × A · B · C(foes.js 의 gradeOf · 정찰선 무리 규칙) + 구름 고래선 B(game.js 의 고래선 지급은 B 하나뿐).
// 결과 화면과 수집함(src/collect.js)이 칸 수 · 셈에 이 목록을 쓴다. 지급 규칙은 바꾸지 않았다. 저장된 옛 값(예: 고래선 A/C)은 지우지 않고 셈에서만 뺀다
export const UFO_SLOTS = Object.freeze([...['scout', 'dasher', 'bomber', 'shield', 'tractor', 'mother'].flatMap(k => ['A', 'B', 'C'].map(g => Object.freeze([k, g]))), Object.freeze(['whale', 'B'])]);

// ── 카드 그림 ──
// 그림 파일(GPT_CLI 로 만든 UFO 카드 그림)이 있는 종류만 여기에 적는다. 없는 종류는 아래 SVG 그림으로 대신한다(없는 파일을 불러 오류를 내지 않는다).
// 11/12 대표 승인: Codex 로 만든 7종(lab/ufo-card-art → tools/ufo-cards.py → assets/cards/ufo). 주소는 이 파일 기준이라 어느 화면에서 불러도 맞다
const ART_DIR = new URL('../../assets/cards/ufo/', import.meta.url);
export const ART = Object.fromEntries(['scout', 'dasher', 'bomber', 'shield', 'tractor', 'mother', 'whale'].map(k => [k, new URL(`${k}.webp`, ART_DIR).href]));
const SKY = '<rect width="60" height="84" rx="4" fill="#1b2350"/><circle cx="9" cy="12" r="1" fill="#fff"/><circle cx="49" cy="9" r="1.3" fill="#fff"/><circle cx="52" cy="30" r=".9" fill="#fff"/><circle cx="7" cy="40" r="1.1" fill="#fff"/><circle cx="30" cy="7" r=".8" fill="#fff"/>';
// 종류마다 게임 모형과 같은 큰 형태(쐐기 · 긴 기수 · 저장통 + 집게 · 굽은 앞판 · 벌어진 두 팔 · 부속 셋 · 고래)
export function ufoSVG(kind, col) {
  let art = '';
  if (kind === 'scout') art = `<path d="M30 22 L50 56 L37 52 L30 58 L23 52 L10 56Z" fill="${col}" stroke="#eafcff" stroke-width="1"/><path d="M30 26 L34 50 L30 54 L26 50Z" fill="#1f4f63"/><ellipse cx="30" cy="40" rx="4.2" ry="5.5" fill="#c9f4ff" fill-opacity=".6"/><circle cx="30" cy="40" r="2.4" fill="#8df06a"/><circle cx="11" cy="55" r="1.6" fill="#ff6b9a"/><circle cx="49" cy="55" r="1.6" fill="#ffe14d"/><path d="M27 60 v6 M33 60 v6" stroke="#7cf0ff" stroke-width="1.6" stroke-linecap="round"/>`;
  else if (kind === 'dasher') art = `<path d="M30 12 C36 22 38 34 37 52 L42 60 L18 60 L23 52 C22 34 24 22 30 12Z" fill="${col}"/><rect x="25" y="26" width="10" height="5" rx="2" fill="#141a26"/><circle cx="28" cy="28.5" r="1" fill="#fff2a8"/><circle cx="32" cy="28.5" r="1" fill="#fff2a8"/><path d="M23 44 L10 58 L23 54Z M37 44 L50 58 L37 54Z" fill="#ffd23f"/><ellipse cx="30" cy="61" rx="11" ry="3.4" fill="#d3d9e4"/><ellipse cx="30" cy="61" rx="7" ry="2.2" fill="#6be6ff"/><path d="M26 66 v8 M30 66 v11 M34 66 v8" stroke="#6be6ff" stroke-width="1.8" stroke-linecap="round"/>`;
  else if (kind === 'bomber') art = `<path d="M30 12 v4 M22 12 h16" stroke="#ffd23f" stroke-width="2" stroke-linecap="round"/><path d="M24 17 h12 l3 3 h-18Z" fill="${col}"/><rect x="20" y="20" width="20" height="30" rx="10" fill="#ffe9c9" fill-opacity=".5" stroke="${col}" stroke-width="1.5"/><ellipse cx="30" cy="37" rx="7" ry="9" fill="#5cff7a"/><rect x="19" y="25" width="22" height="3" rx="1.5" fill="${col}"/><rect x="19" y="43" width="22" height="3" rx="1.5" fill="${col}"/><circle cx="26.5" cy="31" r="2" fill="#fff"/><circle cx="33.5" cy="31" r="2" fill="#fff"/><circle cx="26.5" cy="31.6" r="1" fill="#16202c"/><circle cx="33.5" cy="31.6" r="1" fill="#16202c"/><path d="M26 50 L22 60 L25 62 M34 50 L38 60 L35 62" stroke="#6b4a2c" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="30" cy="70" r="3.4" fill="#5cff7a"/>`;
  else if (kind === 'shield') art = `<path d="M12 30 Q30 18 48 30 L46 52 Q30 62 14 52Z" fill="#86b6ff" stroke="#9ff3ff" stroke-width="1.6"/><polygon points="30,33 35,36 35,42 30,45 25,42 25,36" fill="#bff8ff"/><circle cx="30" cy="58" r="5" fill="${col}"/><rect x="25" y="57" width="10" height="2" rx="1" fill="#ffd23f"/><circle cx="20" cy="62" r="1.6" fill="#7cf0ff"/><circle cx="40" cy="62" r="1.6" fill="#7cf0ff"/>`;
  else if (kind === 'tractor') art = `<path d="M22 50 L14 78 H46 L38 50Z" fill="#d6ff6b" fill-opacity=".35"/><circle cx="30" cy="48" r="7" fill="${col}"/><rect x="25" y="44" width="10" height="3" rx="1.5" fill="#141a26"/><path d="M25 46 Q12 38 16 22 M35 46 Q48 38 44 22" stroke="#b9a6ff" stroke-width="4.5" fill="none" stroke-linecap="round"/><circle cx="16" cy="21" r="2.2" fill="#d6ff6b"/><circle cx="44" cy="21" r="2.2" fill="#d6ff6b"/><rect x="27" y="54" width="6" height="4" rx="1.5" fill="#d6ff6b"/><rect x="22" y="70" width="16" height="6" rx="2" fill="#ffd23f"/>`;
  else if (kind === 'mother') art = `<path d="M24 52 L18 78 H42 L36 52Z" fill="#ff6b9a" fill-opacity=".35"/><circle cx="30" cy="34" r="4" fill="#8df06a"/><path d="M21 40 A9 9 0 0 1 39 40Z" fill="#c9f4ff" fill-opacity=".5" stroke="#fff" stroke-opacity=".7"/><ellipse cx="30" cy="44" rx="21" ry="7" fill="${col}"/><path d="M9 44 H3 M51 44 H57 M30 51 V57" stroke="#8f89c9" stroke-width="2"/><circle cx="4" cy="44" r="3.4" fill="#6c63c9" stroke="#7cf0ff"/><circle cx="56" cy="44" r="3.4" fill="#6c63c9" stroke="#7cf0ff"/><circle cx="30" cy="58" r="3.4" fill="#6c63c9" stroke="#7cf0ff"/>`;
  else art = `<ellipse cx="30" cy="40" rx="22" ry="13" fill="${col}"/><ellipse cx="32" cy="45" rx="17" ry="7" fill="#eef8ff"/><path d="M8 38 l-6 -7 v15Z" fill="${col}"/><circle cx="44" cy="36" r="2" fill="#16202c"/><path d="M42 44 q4 3 8 0" stroke="#2b3040" stroke-width="1.4" fill="none"/><rect x="25" y="55" width="12" height="6" rx="2" fill="#ffd23f"/><path d="M30 26 v-6 M27 22 l3 -3 l3 3" stroke="#bfe6ff" stroke-width="1.4" fill="none"/>`;
  return `<svg viewBox="0 0 60 84" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SKY}${art}</svg>`;
}
// 카드 한 장: 그림(파일 또는 SVG) · 등급 겹(C 일반 · B 포일 · A 홀로, CSS) · 등급 글자 · 이름. 이름 · 등급은 그림에 넣지 않고 여기서 올린다
// 사용자에게 보이는 등급 글자는 금 · 은 · 동(11/12 감사). 저장값 A · B · C 는 그대로다
export const GRADE_KO = Object.freeze({ A: '금', B: '은', C: '동' });
export const cardHTML = (KIND, kind, grade) => `${ART[kind] ? `<img src="${ART[kind]}" alt="" draggable="false">` : ufoSVG(kind, KIND[kind].col)}<s class="sh"></s><s class="sw"></s><em>${GRADE_KO[grade] ?? grade}</em><b>${KIND[kind].short}</b>`;

// 결과 화면의 도시 카드(S급). note = 저장 상태 한 줄. 누르면 3D 카드 화면(구미) 또는 지도 위 그 여행의 장소 카드로 간다
// state(11/12 감사): 'new' = 이번에 받음 · 'have' = 이 여행으로 이미 받음 · 'fail' = 보관 실패 · 'test' = 시험 판(보관 안 함). 새 카드 · 이미 있던 카드 · 실패를 같은 "받았어요"로 합치지 않는다
const CITY_SAY = { new: n => `끝까지 지켜서 ${n} 상위 카드를 받았어요`, have: n => `${n} 상위 카드는 이 여행으로 이미 받았어요`, fail: n => `${n} 상위 카드를 아직 보관하지 못했어요`, test: n => `이번 판은 ${n} 상위 카드를 보관하지 않았어요` };
export function cityCardHTML(c, log, note, state = 'new') {
  const km = Math.round(log.totalKm);
  return `<div class="city-card"><div class="cc-face"><span class="cc-s">S</span><small>${log.from.replace(/시청$/, '')} → ${c.name} · ${km}km</small><strong>${c.name}</strong><i class="cc-ufo">${ufoSVG('mother', '#a9a3d9')}</i><em>${log.date} 도착${c.n ? ` · ${c.n}번째 여행` : ''}</em></div></div>
    <div class="cc-side"><h2>상위 카드 · ${c.name}</h2><p>${(CITY_SAY[state] ?? CITY_SAY.new)(c.name)}</p><p class="cc-save say${state === 'fail' ? ' fail' : ''}">${note}</p><a class="back-link" href="${c.key === 'gumi' ? cityLink(c) : `../home.html?trip=${encodeURIComponent(log.id)}&card=place`}">${c.key === 'gumi' ? '3D 카드 보기' : '여행 카드 보기'}</a></div>`;
}

// 놀이 도장(11/12): 일기에서 들어온 UFO 판도 공룡 놀이와 같은 놀이 횟수(escort-plays)에 1을 더한다 → 일기 한 장에 도장이 찍힌다.
// 옛 값(숫자)도 읽고, 이 여정의 다른 항목(cards 등)은 그대로 둔다. 깨진 보관함은 덮어쓰지 않는다.
// extra(11/12): 첫 화면 UFO 카드용 대표 카드 { ufo: { kind, grade } }. 값이 없으면(잡은 카드 없음) 전에 남긴 것을 지우지 않는다
// 대표 카드(11/12 D2): 그 여행의 누적 최고 등급만 남긴다. 새 카드가 더 높은 등급일 때만 바꾸고(A > B > C), 같거나 낮으면 먼저 받은 것을 그대로 둔다
const RANK = { A: 3, B: 2, C: 1 };
export function betterUfo(prev, next) {
  const rp = RANK[prev?.grade] ?? 0, rn = RANK[next?.grade] ?? 0;
  return rn > rp ? { kind: next.kind, grade: next.grade } : prev;
}
export function stampPlay(id, extra = {}) {
  const r = read('escort-plays'); if (!r.ok) return { ok: false, why: r.why };
  const old = r.v[id], cur = typeof old === 'number' ? { n: old } : (old && typeof old === 'object' ? old : {});
  const add = Object.fromEntries(Object.entries(extra ?? {}).filter(([, v]) => v != null));
  if (add.ufo) add.ufo = betterUfo(cur.ufo, add.ufo);
  const next = { ...cur, ...add, n: (Number(cur.n) || 0) + 1 };
  const w = write('escort-plays', { ...r.v, [id]: next });
  return w.ok ? { ok: true, n: next.n, ufo: next.ufo ?? null } : w;
}
