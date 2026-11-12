// 지나온 길 (11/12 대표: "더 붙여볼 데이터" → docs/차-데이터-앱적용-차별화-2차연구-2026-11-12.md 9절 s1~s3)
// 도장은 도착지 한 곳만 남긴다. 위치선으로 세 가지를 계산한다(위치 · 시각만 쓰므로 차량만의 차별점은 아니다 — 표현 기능).
//   s1 지나온 시 · 군 · 구 : 위치선 × 단순화한 2018 시군구 경계(lab/korea-map/data/kr-municipalities-2018-topo.json) → 근거 칩 "지도 대조"
//   s2 시 · 도 경계를 넘은 때 : 시간순 체류 구간에서 시 · 도가 바뀐 시각(약 · 지도 대조)                    → "지도 대조"
//   s3 해 뜨는(지는) 쪽으로 달린 시간 : 진행 방향 × 날짜 · 좌표로 계산한 해 위치                            → "앱 계산"
// 해를 "봤다"고 쓰지 않는다. 관측한 일출 · 실제 날씨가 아니다 — 방향과 계산한 해 위치만 적는다.
// 11/12 외부 검토 B1~B4 반영:
//   B1 해 방향 = 정확한 초 합계 + 붙은 것만 합친 [t1, t2] 구간 목록(재생의 현재형 자막은 구간 안에서만)
//   B2 표본 사이 거리 문턱 대신 1분 시간 창의 위치 변화로 이동 · 방향을 본다(1 · 5 · 60초 표본이 같은 답). 중복 · 역순 시각, 긴 위치 공백을 먼저 나눈다
//   B3 고유 지역 목록(지도 집계용)과 시간순 체류 구간(stays)을 따로 만든다. 경계는 체류 구간에서 → 왕복이면 경계 2건. 지도 밖 · 불명 구간은 앞 지역으로 잇지 않는다
// 같은 기록 = 같은 결과(난수 없음).

const RAD = Math.PI / 180;

// 2018 행정구역 코드 앞 두 자리 → 시 · 도
export const SIDO = { 11: '서울', 21: '부산', 22: '대구', 23: '인천', 24: '광주', 25: '대전', 26: '울산', 29: '세종', 31: '경기', 32: '강원', 33: '충북', 34: '충남', 35: '전북', 36: '전남', 37: '경북', 38: '경남', 39: '제주' };

// TopoJSON → 지역 목록 { code, name, sido, rings: [[lon, lat] …][], box }
export function decodeRegions(topo) {
  const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
  const arcs = topo.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]); });
  const ring = ids => {
    const out = [];
    for (const ai of ids) {
      const pts = ai < 0 ? arcs[~ai].slice().reverse() : arcs[ai];
      out.push(...(out.length ? pts.slice(1) : pts));
    }
    return out;
  };
  const obj = topo.objects[Object.keys(topo.objects)[0]];
  return obj.geometries.map(g => {
    const polys = g.type === 'Polygon' ? [g.arcs] : g.arcs;
    const rings = polys.flatMap(p => p.map(ring));
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const r of rings) for (const [x, y] of r) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }
    const { code, name } = g.properties;
    return { code: String(code), name, sido: SIDO[String(code).slice(0, 2)] ?? '', rings, box };
  });
}

// 짝홀 규칙: 모든 고리(구멍 포함)를 한꺼번에 세면 구멍도 맞게 빠진다
function inside(reg, lon, lat) {
  const b = reg.box;
  if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) return false;
  let c = false;
  for (const r of reg.rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c;
    }
  }
  return c;
}
const regionAt = (regions, lon, lat) => regions.find(r => inside(r, lon, lat)) ?? null;

// 출발 날짜 · 시각(한국 시간)과 출발 뒤 초 → 세계시 밀리초
const epochOf = (log, t) => {
  const [y, m, d] = log.date.split('-').map(Number), [hh, mm] = log.start.split(':').map(Number);
  return Date.UTC(y, m - 1, d, hh - 9, mm) + t * 1000;
};
export const clockOf = (log, t) => {
  const k = new Date(epochOf(log, t) + 9 * 3600e3);
  return `${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`;
};

// 해 위치(저정밀 근사식): 방위각(북 0° 시계 방향)과 고도(도). 외부 기준과 대조하기 전이라 오차를 확정해 적지 않는다
export function sunAt(ms, lat, lon) {
  const d = ms / 86400000 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const H = ((gmst * 15 + lon) * RAD - ra);
  const la = lat * RAD;
  const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { az: (az / RAD + 360) % 360, el: el / RAD };
}
const bearing = (a, b) => {
  const y = Math.sin((b.lon - a.lon) * RAD) * Math.cos(b.lat * RAD);
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lon - a.lon) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
};
const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
// 두 점 사이 거리(m) — 수십 km 안에서는 평면 근사로 충분하다. 기록의 dist 칸에 기대지 않는다(수신 주기와 무관)
const meters = (a, b) => Math.hypot((b.lon - a.lon) * Math.cos(((a.lat + b.lat) / 2) * RAD), b.lat - a.lat) * 111195;

// ───────── B2 위치선 정리: 중복 · 역순 시각을 떼어 내고, 긴 위치 공백에서 나눈다 ─────────
const GAP_SEC = 300;    // 표본 사이가 5분보다 비면 "위치 공백"
const STILL_M = 200;    // 공백 양 끝이 200m 안이면 그 자리에 머문 것(정차 중 기록 없음)으로 보고 잇는다
function cleanTrack(records) {
  const pts = [];
  let dup = 0, back = 0;
  for (const p of records ?? []) {
    if (!Number.isFinite(p?.t) || !Number.isFinite(p?.lat) || !Number.isFinite(p?.lon)) continue;
    const last = pts.at(-1);
    if (last && p.t === last.t) { dup++; continue; }      // 같은 시각 두 번째 표본 = 버린다(첫 표본 유지)
    if (last && p.t < last.t) { back++; continue; }       // 거꾸로 간 시각 = 버린다(순서를 지어내지 않는다)
    pts.push({ t: p.t, lat: p.lat, lon: p.lon });
  }
  const segs = [];
  let cur = [], holes = 0;
  for (const p of pts) {
    const q = cur.at(-1);
    if (q && p.t - q.t > GAP_SEC && meters(q, p) > STILL_M) { segs.push(cur); cur = []; holes++; }   // 움직인 공백: 그 사이는 잇지 않는다
    cur.push(p);
  }
  if (cur.length) segs.push(cur);
  return { segs, n: pts.length, dup, back, holes };
}
// 구간 안에서 시각 t 의 위치(선형 보간)
function posAt(seg, t) {
  let lo = 0, hi = seg.length - 1;
  if (t <= seg[0].t) return seg[0];
  if (t >= seg[hi].t) return seg[hi];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (seg[m].t <= t) lo = m; else hi = m; }
  const a = seg[lo], b = seg[hi], f = (t - a.t) / (b.t - a.t);
  return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f };
}

// ───────── B1 해 뜨는(지는) 쪽: 정확한 초 합계 + 구간 목록 ─────────
// 1초 칸마다: 앞뒤 30초(1분 창)의 위치 변화가 초속 1.5m 이상이면 움직이는 중, 그 변화의 방향이 진행 방향.
// 해가 지평선 근처(고도 -6° ~ 15°)이고 진행 방향이 해 방위의 ±45° 안이면 그 1초를 센다. 서로 붙은 칸만 한 구간으로 합친다.
const SUN_EL = [-6, 15], SUN_CONE = 45, SUN_MIN = 10, WIN = 60, MOVE_MPS = 1.5;
function sunward(log, segs) {
  const acc = { rise: 0, set: 0 }, spans = { rise: [], set: [] };
  for (const seg of segs) {
    if (seg.length < 2) continue;
    const s0 = seg[0].t, s1 = seg.at(-1).t;
    for (let t = Math.ceil(s0); t + 1 <= s1; t++) {
      const m = t + 0.5, wa = Math.max(s0, m - WIN / 2), wb = Math.min(s1, m + WIN / 2);
      if (wb - wa < WIN / 2) continue;                                   // 구간 끝이라 창이 너무 짧다
      const A = posAt(seg, wa), B = posAt(seg, wb);
      if (meters(A, B) / (wb - wa) < MOVE_MPS) continue;                 // 이 1분 동안 거의 움직이지 않았다 = 방향 없음
      const P = posAt(seg, m), s = sunAt(epochOf(log, m), P.lat, P.lon);
      if (s.el < SUN_EL[0] || s.el > SUN_EL[1]) continue;
      if (angDiff(bearing(A, B), s.az) > SUN_CONE) continue;
      const kind = s.az < 180 ? 'rise' : 'set', list = spans[kind], last = list.at(-1);
      acc[kind] += 1;
      if (last && last[1] === t) last[1] = t + 1; else list.push([t, t + 1]);
    }
  }
  const kind = acc.rise >= acc.set ? 'rise' : 'set', sec = acc[kind];
  // sec = 정확한 초 합계, spans = [t1, t2) 목록(출발 뒤 초), min = 글자 표시용 반올림(끝 시각을 만드는 데 쓰지 않는다), t = 첫 구간 시작(옛 칸 호환)
  return sec >= SUN_MIN * 60 ? { kind, sec, min: Math.round(sec / 60), t: spans[kind][0][0], spans: spans[kind] } : null;
}
// 재생 자막: 시각 t(출발 뒤 초)가 구간 안인가
export const inSpans = (spans, t) => Array.isArray(spans) && spans.some(([a, b]) => t >= a && t < b);

// ───────── B3 시간순 체류 구간 → 고유 지역 목록 · 경계 ─────────
const STEP = 300;                      // 위치선을 약 300m 간격으로 촘촘히 → 좁은 구 · 군을 건너뛰지 않는다
const MIN_KM = 0.5, MIN_STAY = 300;    // 0.5km 미만 · 5분 미만 머문 지역 = 경계 자료 단순화로 생긴 스침(처음 · 마지막은 남긴다)
const UNK_KM = 1, UNK_SEC = 120;       // 지도 밖 1km 미만 · 2분 미만 = 해안선 · 경계 틈. 그보다 길면 "모름" 구간으로 남긴다(앞 지역으로 잇지 않는다)
const SAND_KM = 2, SAND_SEC = 300;     // 같은 지역 사이에 낀 짧은 체류(아래 "흔들림")
function stayRuns(segs, regions) {
  const runs = [];
  segs.forEach((seg, si) => {
    if (si) runs.push({ reg: null, gap: true, t1: segs[si - 1].at(-1).t, t2: seg[0].t, km: 0 });   // 움직인 위치 공백: 어디였는지 모른다
    let cur = null, prev = null;
    const visit = p => {
      const reg = cur && inside(cur, p.lon, p.lat) ? cur : regionAt(regions, p.lon, p.lat);
      const km = prev ? meters(prev, p) / 1000 : 0, run = runs.at(-1);
      if (run && !run.gap && run.reg === reg) { run.t2 = p.t; run.km += km; }
      else { if (run && !run.gap) run.t2 = p.t; runs.push({ reg, t1: p.t, t2: p.t, km }); }
      prev = p; cur = reg;
    };
    seg.forEach((b, i) => {
      if (!i) { visit(b); return; }
      const a = seg[i - 1], n = Math.max(1, Math.ceil(meters(a, b) / STEP));
      for (let k = 1; k <= n; k++) { const f = k / n; visit({ lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, t: a.t + (b.t - a.t) * f }); }
    });
  });
  // 스침 · 짧은 틈을 빼고, 그 자리에서 이웃한 같은 지역을 합친다. 실제 왕복(길게 머문 B 를 사이에 둔 A)은 B 가 남으니 합쳐지지 않는다
  const keep = runs.filter((r, i) => {
    if (r.gap || i === 0 || i === runs.length - 1) return true;
    const dur = r.t2 - r.t1;
    return r.reg ? !(r.km < MIN_KM && dur < MIN_STAY) : !(r.km < UNK_KM && dur < UNK_SEC);
  });
  const out = [];
  for (const r of keep) {
    const last = out.at(-1);
    if (last && !last.gap && !r.gap && last.reg === r.reg) { last.t2 = r.t2; last.km += r.km; continue; }
    if (last && !last.gap && !r.gap) last.t2 = r.t1;                    // 뺀 틈은 다음 체류 시작까지만 앞 체류로 둔다(길이가 위 문턱으로 묶인다)
    out.push({ ...r });
  }
  // A → X → A 에서 X 가 2km 미만 · 5분 미만이면 경계를 따라 난 길의 흔들림으로 보고 A 하나로 합친다(앞에서부터 하나씩).
  // 그래서 흔들림 구간의 경계 시각 = 흔들림이 끝나고 새 지역에 이어 들어선 때(표본 주기가 달라도 같은 쪽을 고른다).
  // 실제 왕복(서울 → 경기에 오래 머묾 → 서울)은 X 가 길어서 남는다 = 경계 2건
  for (;;) {
    let pick = -1;
    for (let i = 1; i < out.length - 1 && pick < 0; i++) {
      const a = out[i - 1], x = out[i], b = out[i + 1];
      if (a.gap || x.gap || b.gap || !a.reg || a.reg !== b.reg) continue;
      if (x.km < SAND_KM && x.t2 - x.t1 < SAND_SEC) pick = i;
    }
    if (pick < 0) break;
    const [a, x, b] = out.slice(pick - 1, pick + 2);
    out.splice(pick - 1, 3, { ...a, t2: b.t2, km: a.km + x.km + b.km });
  }
  return out.map(r => ({ code: r.reg?.code ?? null, name: r.reg?.name ?? null, sido: r.reg?.sido ?? null, t1: Math.round(r.t1), t2: Math.round(r.t2), km: Math.round(r.km * 10) / 10, ...(r.gap ? { gap: true } : {}) }));
}

export function passage(log, regions) {
  const track = cleanTrack(log.records);
  const stays = stayRuns(track.segs, regions ?? []);
  // 고유 지역 목록(지도 집계용): 처음 들어선 순서, t = 처음 들어선 시각, km = 모든 체류의 합, n = 들어선 횟수
  const seen = new Map();
  for (const s of stays) {
    if (!s.code) continue;
    const o = seen.get(s.code);
    if (o) { o.km += s.km; o.n++; } else seen.set(s.code, { code: s.code, name: s.name, sido: s.sido, t: s.t1, km: s.km, n: 1 });
  }
  const list = [...seen.values()].map(x => ({ ...x, km: Math.round(x.km * 10) / 10 }));
  // 시 · 도 경계: 시간순 체류 구간에서 시 · 도가 바뀐 자리. 사이에 "모름" 구간이 끼면 gap = 시각을 알 수 없음. until = 그 시 · 도에 이어 머문 끝
  const crossings = [];
  let prevK = null, unknown = false, open = null;
  for (const s of stays) {
    if (!s.code) { unknown = true; open = null; continue; }
    if (prevK && prevK.sido !== s.sido) { open = { t: s.t1, clock: clockOf(log, s.t1), from: prevK.sido, to: s.sido, ...(unknown ? { gap: true } : {}) }; crossings.push(open); }
    else if (unknown) open = null;
    if (open) open.until = s.t2;
    prevK = s; unknown = false;
  }
  const lastStay = stays.at(-1);
  // regions = 고유 목록(옛 모양 { code, name, sido, t, km } + n). stays = 시간순 체류(code 가 null 이면 지도 밖 · 불명). end = 끝난 자리의 지역(모르면 null)
  return {
    regions: list, stays, end: lastStay?.code ? { code: lastStay.code, name: lastStay.name, sido: lastStay.sido } : null,
    sidos: [...new Set(list.map(x => x.sido))], crossings, sun: sunward(log, track.segs),
    track: { n: track.n, dup: track.dup, back: track.back, holes: track.holes },
  };
}

// 경로 다시 보기(lab/route-recap)의 고정 시연 자료 DATA → passage 입력. 앱과 재생이 같은 입력 모양을 쓰도록 한 곳에 둔다
export const recapLog = DATA => ({ id: DATA.id, date: DATA.date, start: DATA.start, records: DATA.records.map(([t, lon, lat, dist]) => ({ t, lon, lat, dist })) });

// 일기 · 다시 보기에 붙일 문장 후보(근거 칩 키는 src/proof.js 의 SRC). 계산 시각은 "약"을 붙인다
export function passageLines(log, ps) {
  const out = [];
  if (ps.regions.length > 1) out.push({ t: ps.regions[0].t, s: `시 · 군 · 구 ${ps.regions.length}곳을 지남`, src: 'map' });
  for (const c of ps.crossings) out.push({ t: c.t, s: c.gap ? `${c.to}에 들어섬(위치 공백 · 시각 모름)` : `약 ${c.clock} ${c.to}에 들어섬`, src: 'map' });
  if (ps.sun) out.push({ t: ps.sun.t, s: `${ps.sun.kind === 'rise' ? '해 뜨는' : '해 지는'} 쪽으로 달린 약 ${ps.sun.min}분`, src: 'calc' });
  return out;
}
