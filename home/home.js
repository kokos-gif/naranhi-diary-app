// 새 첫 화면의 3D 무대. 카드가 주인공이다: 여행마다 "안쪽 깊이 카드" 한 장, 기울이면 홀로그램 빛이 흐르고,
// "카드 안으로 들어가 놀기"를 누르면 카메라가 카드의 창을 지나 들어간 뒤 놀이 화면으로 넘어간다.
// 원리: 창 모양을 스텐실에 찍고, 안쪽 판들은 그 자리에만 그린다(lab/city-card-3d 와 같음).
import * as THREE from '../vendor/three.module.js';
import { cityOf } from '../ufo/src/reward.js';   // 상위 카드의 도시(11/12)
import { arrivedAtEnd } from '../ufo/src/journey.js';   // 상위 카드는 도착(주차)까지 간 기록만 — 두 놀이와 같은 판정(11/12 코드리뷰)
import { loadLog } from '../src/source.js';
import { chips, seatsSvg, seatCount } from '../src/proof.js';   // 오늘의 자리표(11/12 "차가 기록한다")
import { makeTripWorld } from './trip-world.js';

const TAU = Math.PI * 2, FOV = 30, DCAM = 2.6, HOR = 0.05, WIN_W = 0.93, WIN_H = 1.33, CAMZ = 5.4;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const $ = id => document.getElementById(id);

// ───────────────────────── 무대 ─────────────────────────
const canvas = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, alpha: true });
renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));   // 차량 화면 기준(1.5 이하)
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.01, 60);
camera.rotation.order = 'YXZ';

function rrPath(S, w, h, r) {
  const x = -w / 2, y = -h / 2;
  S.moveTo(x + r, y); S.lineTo(x + w - r, y); S.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  S.lineTo(x + w, y + h - r); S.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  S.lineTo(x + r, y + h); S.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  S.lineTo(x, y + r); S.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return S;
}
function tex(cw, ch, draw) {
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d'); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; draw(ctx);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const inner = (mat, ref) => Object.assign(mat, { stencilWrite: true, stencilRef: ref, stencilFunc: THREE.EqualStencilFunc,
  stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp, depthTest: false, depthWrite: false });
function addLayer(card, d, ext, ppu, draw, o = {}) {
  const [x0, x1, y0, y1] = ext, k = (DCAM + d) / DCAM;
  if (x1 - x0 > 2.5) ppu *= 0.7;                                       // 넓은 판은 해상도를 낮춘다
  const t = tex(Math.round((x1 - x0) * ppu), Math.round((y1 - y0) * ppu), ctx => draw(ctx, x => (x - x0) * ppu, y => (y1 - y) * ppu, v => v * ppu));
  const mat = inner(new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending }), card.ref);
  const m = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * k, (y1 - y0) * k), mat);
  m.position.set((x0 + x1) / 2 * k, (y0 + y1) / 2 * k, -d); m.renderOrder = 10 + card.inner.length; m.userData = { k, x: m.position.x, y: m.position.y };
  card.group.add(m); card.inner.push(mat);
  return m;
}
const world = makeTripWorld({ THREE, addLayer, tex, inner, DCAM, HOR, WIN_W, WIN_H });

// ── 홀로그램: 유리 면 위를 흐르는 무지개 띠 · 가는 빗금 · 반짝이(기울기에 따라 움직인다)
const RAINBOW = 'vec3 rb(float t) { return 0.5 + 0.5 * cos(6.2831 * (t + vec3(0.0, 0.33, 0.67))); }';
const holoMat = ref => (ref ? m => inner(m, ref) : m => Object.assign(m, { depthWrite: false }))(new THREE.ShaderMaterial({
  transparent: true, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uTilt: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec2 uTilt; ${RAINBOW}
    void main() {
      float d = vUv.x * 0.9 + vUv.y * 1.3 + uTilt.x * 1.7 + uTilt.y * 1.1;
      float w = abs(fract(d * 0.8) - 0.5);
      float band = smoothstep(0.34, 0.0, w);
      float fine = 0.5 + 0.5 * sin((vUv.x - vUv.y) * 230.0);
      vec3 col = rb(d * 1.4 + 0.12 * sin(vUv.y * 9.0));
      float a = (0.012 + 0.13 * band * band) * (0.72 + 0.28 * fine);
      vec2 g = floor(vUv * vec2(64.0, 92.0)); float h = fract(sin(dot(g, vec2(127.1, 311.7))) * 43758.5453);
      float tw = step(0.986, h) * (0.5 + 0.5 * sin(uTime * 3.0 + h * 40.0)) * smoothstep(0.5, 0.0, w);
      gl_FragColor = vec4(col * a + vec3(tw) * 0.6, 1.0);
    }`,
}));
// ── 테두리: 보는 각도에 따라 색이 도는 금속(홀로그램 박)
const frameMat = base => new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uBase: { value: new THREE.Color(base) } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uTime; uniform vec3 uBase; ${RAINBOW}
    void main() {
      float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      vec3 ir = rb(f * 1.6 + vP.y * 0.55 + vP.x * 0.4 + uTime * 0.04);
      vec3 col = mix(uBase, ir, 0.38) * (0.5 + 0.6 * pow(1.0 - f, 2.0)) + ir * pow(f, 2.5) * 0.55;
      gl_FragColor = vec4(col, 1.0);
    }`,
});

function makeCard(trip, i) {
  const card = { ref: i + 1, trip, group: new THREE.Group(), inner: [], x: 0, y: 0, z: 0, s: 1, ry: 0, rx: 0 };
  const outer = rrPath(new THREE.Shape(), 1.0, 1.4, 0.075); outer.holes.push(rrPath(new THREE.Path(), WIN_W, WIN_H, 0.05));
  const fg = new THREE.ExtrudeGeometry(outer, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 12 });
  fg.translate(0, 0, -0.026);
  card.frame = new THREE.Mesh(fg, frameMat(0xd9d6e6)); card.group.add(card.frame);
  const hole = new THREE.ShapeGeometry(rrPath(new THREE.Shape(), WIN_W, WIN_H, 0.05), 12);
  const mask = new THREE.Mesh(hole, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, stencilWrite: true, stencilRef: card.ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  mask.renderOrder = 1; card.group.add(mask);                          // 창이 깊이를 남겨야 뒤에 줄 선 카드의 그림이 앞 카드 창을 덮지 않는다
  const bt = new THREE.CanvasTexture(world.drawBack(trip)); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8;
  const bgeo = hole.clone(), uv = bgeo.attributes.uv, pp = bgeo.attributes.position;
  for (let n = 0; n < uv.count; n++) uv.setXY(n, 0.5 - pp.getX(n) / WIN_W, pp.getY(n) / WIN_H + 0.5);
  const back = new THREE.Mesh(bgeo, new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide })); back.position.z = -0.012; card.group.add(back);
  world.build(card, trip);
  card.holo = new THREE.Mesh(new THREE.PlaneGeometry(WIN_W, WIN_H), holoMat(card.ref)); card.holo.position.z = 0.002; card.holo.renderOrder = 60;
  card.group.add(card.holo); card.inner.push(card.holo.material);
  // 카드 뒤의 빛무리
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.6), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    map: tex(128, 128, ctx => { const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, card.P.night ? 'rgba(200,90,200,0.55)' : 'rgba(90,200,255,0.5)'); g.addColorStop(0.5, card.P.night ? 'rgba(255,120,120,0.16)' : 'rgba(120,255,210,0.14)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); }) }));
  glow.position.z = -0.35; glow.renderOrder = -1; card.glow = glow; card.group.add(glow);
  scene.add(card.group);
  return card;
}

// ── 완성 카드(lab/city-card2)를 그대로 쓰는 일반 카드: 앞면 = 완성 그림(밤바다 포일 / 동해 티켓), 뒷면 = 그 여정의 기록 지도
const STYLE = { foil: { draw: 'drawNightCity', back: { paper: '#0d0e13', ink: '#c9cddd', dark: true }, edge: 0x0d0e13, night: true, name: '밤바다 포일' },
  ticket: { draw: 'drawTicketCity', back: { paper: '#f6f3ea', ink: '#0a0a0f' }, edge: 0xf6f3ea, night: false, name: '동해 티켓' } };
const STYLE_KEY = 'escort-card-style';                              // 보는 취향일 뿐이다. 카드나 기록은 바뀌지 않는다
const savedStyle = () => { try { return localStorage.getItem(STYLE_KEY) === 'ticket' ? 'ticket' : 'foil'; } catch { return 'foil'; } };
async function cityKit(id) {
  const dir = new URL('../lab/city-card2/', import.meta.url), get = f => import(new URL(f, dir));
  const [{ CITIES }, dc, dr, { makeRouteBack }, { journeyOf }, { ROUTE }, { BASE }] = await Promise.all([get('cities.js'), get('draw-city.js'), get('draw.js'), get('back.js'), get('trip.js'), get(`route-seoul-${id}.js`), get(`basemap-seoul-${id}.js`)]);
  return { city: CITIES.find(c => c.id === id), dc, dr, makeRouteBack, journeyOf, ROUTE, BASE };
}
function makeFlatCard(trip, i, kit) {
  const card = { ref: 0, flat: true, trip, group: new THREE.Group(), inner: [], x: 0, y: 0, z: 0, s: 1, ry: 0, rx: 0, P: { night: true }, style: null };
  const shape = rrPath(new THREE.Shape(), 1.0, 1.4, 0.06), face = new THREE.ShapeGeometry(shape, 12), rear = face.clone();
  for (const [g, flip] of [[face, false], [rear, true]]) { const uv = g.attributes.uv, pp = g.attributes.position; for (let n = 0; n < uv.count; n++) uv.setXY(n, flip ? 0.5 - pp.getX(n) : pp.getX(n) + 0.5, pp.getY(n) / 1.4 + 0.5); }
  const edge = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false, curveSegments: 12 }), new THREE.MeshBasicMaterial({ color: 0x0d0e13 })); edge.position.z = -0.007;
  const front = new THREE.Mesh(face, new THREE.MeshBasicMaterial()); front.position.z = 0.0076;
  const back = new THREE.Mesh(rear, new THREE.MeshBasicMaterial({ side: THREE.BackSide })); back.position.z = -0.0076;
  card.holo = new THREE.Mesh(face, holoMat(null)); card.holo.position.z = 0.0082; card.holo.renderOrder = 60;
  const glowTex = night => tex(128, 128, ctx => { const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, night ? 'rgba(213,188,131,0.42)' : 'rgba(255,110,170,0.45)'); g.addColorStop(0.5, night ? 'rgba(90,140,255,0.14)' : 'rgba(60,210,200,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); });
  card.glow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.6), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); card.glow.position.z = -0.35; card.glow.renderOrder = -1;
  card.group.add(card.glow, edge, front, back, card.holo);
  const record = kit.journeyOf(trip.lg.demo.legs);
  const canvasTex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  card.paint = style => {                                           // 모양만 갈아 끼운다(같은 카드 · 같은 기록)
    const S = STYLE[style]; kit.dr.setMode('color'); kit.dr.setGradeLetter('C');
    for (const [mesh, cv] of [[front, kit.dc[S.draw](kit.city)], [back, kit.makeRouteBack(kit.city, kit.ROUTE, kit.BASE, record)(S.back)()]]) { mesh.material.map?.dispose(); mesh.material.map = canvasTex(cv); mesh.material.needsUpdate = true; }
    card.glow.material.map?.dispose(); card.glow.material.map = glowTex(S.night); card.glow.material.needsUpdate = true;
    edge.material.color.set(S.edge); card.style = style; card.P = { night: S.night };
  };
  card.paint(savedStyle());
  scene.add(card.group);
  return card;
}

// ───────────────────────── 자료 ─────────────────────────
const IDS = ['G1', 'A1', 'B1'];   // G1 = 서울 → 강릉 시연 여정(완성 카드). 평택 두 건은 완성 카드가 없어 대체 그림으로 둔다
// Canvas에 찍은 글자는 글꼴이 나중에 도착해도 바뀌지 않으므로 먼저 준비한다.
const [logs] = await Promise.all([
  Promise.all(IDS.map(id => loadLog(id).catch(() => null))),
  document.fonts ? Promise.all([400, 700, 900].map(weight => document.fonts.load(`${weight} 16px "Pretendard"`))).catch(() => {}) : Promise.resolve(),
]);
const trips = logs.map((lg, i) => lg && { id: IDS[i], lg, no: i + 1 }).filter(Boolean);
const kits = new Map();
for (const t of trips) if (t.lg.demo && !kits.has(t.lg.demo.city)) kits.set(t.lg.demo.city, await cityKit(t.lg.demo.city).catch(() => null));
const cards = trips.map((t, i) => (t.lg.demo && kits.get(t.lg.demo.city) ? makeFlatCard(t, i, kits.get(t.lg.demo.city)) : makeCard(t, i)));
// 자리: 0 = 앞(크게), 1 = 뒤에서 비스듬히 기다리는 다음 카드
const SLOT = [{ x: -1.36, y: -0.03, z: 0, s: 1.3, ry: 0.2 }, { x: -0.16, y: -0.2, z: -1.1, s: 0.86, ry: -0.5 }, { x: -0.5, y: -0.36, z: -2.1, s: 0.7, ry: -0.6 }];

// ───────────────────────── 화면 글자(오른쪽 정보 판) ─────────────────────────
const requestedTrip = new URLSearchParams(location.search).get('trip');
const st = { focus: Math.max(0, trips.findIndex(trip => trip.id === requestedTrip)), dive: 0, flip: false, px: 0, py: 0, pose: null, go: null };
let diveTimer = 0;
function enterGame() {
  if (!st.go) return;
  const url = st.go; st.go = null;
  clearTimeout(diveTimer); diveTimer = 0;
  location.href = url;
}
function barsOf(s) {
  const seg = []; let h = 2166136261, x = 0;
  for (let i = 0; x < 100; i++) {
    h = Math.imul(h ^ s.charCodeAt(i % s.length), 16777619) >>> 0;
    const w = 0.8 + (h >>> 29) * 0.45, g = 0.9 + ((h >>> 25) & 7) * 0.3;
    seg.push(`var(--ink) ${x.toFixed(1)}% ${(x + w).toFixed(1)}%`, `transparent ${(x + w).toFixed(1)}% ${(x + w + g).toFixed(1)}%`); x += w + g;
  }
  return `linear-gradient(90deg, ${seg.join(', ')})`;
}
// 상위 카드(11/12 대표): 잠깐 놀이(공룡 · UFO)를 끝까지 하면 도착 도시의 상위 카드를 받는다. 보관함은 UFO 놀이의 도시 카드 보관함(escort-ufo-cards) 하나를 같이 쓴다.
// 일기 한 장(기록)에는 등급을 붙이지 않는다 — 등급은 놀이로 모으는 카드에만 있다.
function paintUpper(t) {
  const el = $('pUpper'), c = cityOf(t.lg);
  let got = false;
  if (c) try { const v = JSON.parse(localStorage.getItem('escort-ufo-cards') || '{}'); got = Array.isArray(v?.[c.key]?.visits) && v[c.key].visits.includes(t.lg.id ?? t.id); } catch { /* 못 읽으면 안 받은 것으로 보인다 */ }
  el.classList.toggle('got', got);
  el.textContent = !c ? '이 길의 상위 카드는 아직 준비 중이에요' : got ? `${c.name} 상위 카드를 받았어요`
    : !arrivedAtEnd(t.lg) ? `중간 정차에서 끝난 기록이라 ${c.name} 상위 카드는 도착한 뒤에 받아요` : `잠깐 놀이를 끝까지 하면 ${c.name} 상위 카드`;
}
function fill() {
  if (!trips.length) {
    $('pNo').textContent = '일기 한 장';
    $('pRoute').textContent = '';
    $('pTitle').textContent = '읽기 실패';
    $('pLead').textContent = '여행 기록을 다시 불러와 주세요.';
    $('pFacts').replaceChildren(); $('pSeats').replaceChildren();
    $('count').textContent = '0 / 0';
    for (const id of ['prev', 'next', 'btnDiary', 'btnFlip', 'btnUfo']) $(id).disabled = true;
    $('btnDive').textContent = '다시 불러오기';
    return;
  }
  const { lg, no } = trips[st.focus], minutes = Math.round(lg.durationMin), h = Math.floor(minutes / 60), m = minutes % 60, num = String(no).padStart(3, '0');
  $('pNo').textContent = `${Number(lg.date.slice(5, 7))}월 ${Number(lg.date.slice(8, 10))}일의 일기`;   // 11/12 브랜드: 여행 카드 → 일기 한 장(실제 날짜로 부른다)
  $('navDiary').href = `./index.html?shelf&trip=${trips[st.focus].id}`;
  $('pRoute').textContent = `${lg.from}  →  ${lg.to}`;
  $('pTitle').textContent = lg.to;
  $('pLead').textContent = lg.date.replaceAll('-', '.');
  const facts = [['출발', lg.start], ['걸린 시간', `${h ? h + '시간 ' : ''}${m}분`], ['거리', `${Math.round(lg.totalKm)} km`]];
  $('pFacts').innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('pSeats').innerHTML = lg.seats ? `${seatsSvg(lg.seats, 'home')}<p><b>함께 탄 자리 ${seatCount(lg.seats)} / ${lg.seats.length}</b>${chips('car')}</p>` : '';
  // 인쇄 띠: 적는 값은 전부 이 기록의 실제 값이고, 막대 무늬는 기록 ID로 정해진다(같은 여행 = 같은 무늬)
  $('pCode').textContent = `${num} · ${lg.date.replaceAll('-', '.')} · ${lg.start} · ${Math.round(lg.totalKm)} km`;
  $('pBars').style.background = barsOf(`${trips[st.focus].id}|${lg.date}|${lg.start}`);
  $('pSerial').textContent = `이동 기록 · ${trips[st.focus].id}`;
  $('bgNum').textContent = lg.date.slice(5).replace('-', '·');
  $('count').innerHTML = `<b>${String(st.focus + 1).padStart(2, '0')}</b> / ${String(trips.length).padStart(2, '0')}`;
  $('btnFlip').textContent = st.flip ? '표지 보기' : '이동 기록 보기';
  $('btnReplay').hidden = trips[st.focus].id !== 'G1';   // 경로 다시 보기(lab/route-recap)는 서울 → 강릉 기록만 있다
  paintUpper(trips[st.focus]);
  $('btnStyle').hidden = !cards[st.focus].flat; if (cards[st.focus].flat) $('btnStyle').textContent = `표지 꾸미기 · ${STYLE[cards[st.focus].style].name}`;
  $('prev').disabled = $('next').disabled = trips.length < 2;
  document.body.dataset.mood = cards[st.focus].P.night ? 'dusk' : 'day';
}
function rememberFocus() {
  if (!trips.length) return;
  const url = new URL(location.href); url.searchParams.set('trip', trips[st.focus].id);
  history.replaceState(history.state, '', url);
}
const setFocus = i => {
  if (!trips.length || st.dive || !Number.isFinite(i)) return;
  st.focus = ((Math.trunc(i) % trips.length) + trips.length) % trips.length;
  st.flip = false; fill(); rememberFocus();
};
$('prev').addEventListener('click', () => setFocus(st.focus - 1));
$('next').addEventListener('click', () => setFocus(st.focus + 1));
$('btnFlip').addEventListener('click', () => { if (!trips.length || st.dive) return; st.flip = !st.flip; fill(); });
$('btnStyle').addEventListener('click', () => {
  const c = cards[st.focus]; if (!c?.flat || st.dive) return;
  const next = c.style === 'foil' ? 'ticket' : 'foil'; c.paint(next); try { localStorage.setItem(STYLE_KEY, next); } catch { /* 저장소를 못 써도 진행 */ }
  fill();
});
$('btnDiary').addEventListener('click', () => { if (!trips.length || st.dive) return; rememberFocus(); location.href = `./index.html?diary=${trips[st.focus].id}`; });
$('btnUfo').addEventListener('click', () => {   // 잠깐 놀이 둘째 판(11/12 대표: 우리 차 지키기 놀이 = 미니게임)
  if (!trips.length || st.dive) return;
  rememberFocus(); location.href = `./ufo/play.html?log=${trips[st.focus].id}&from=home`;
});
$('btnReplay').addEventListener('click', () => { if (!st.dive) location.href = './lab/route-recap/index.html'; });
$('btnDive').addEventListener('click', () => {
  if (!trips.length) { location.reload(); return; }
  if (st.dive) return;
  rememberFocus(); st.flip = false; st.dive = 1; st.go = `./v2/play.html?log=${trips[st.focus].id}&from=home`;
  $('hud').inert = true; document.body.classList.add('diving');
  // 창이 가려져 프레임 갱신이 멈춰도 화면 이동까지 막히지 않게 한다.
  diveTimer = setTimeout(enterGame, 1800);
});
const point = e => { st.px = e.clientX / innerWidth * 2 - 1; st.py = -(e.clientY / innerHeight * 2 - 1); };
addEventListener('pointermove', e => { if (!st.dive) point(e); });
canvas.addEventListener('click', e => {                               // 움직임 없이 누른 경우에도 실제 누른 위치를 쓴다.
  if (!trips.length || st.dive) return;
  point(e);
  let best = -1, bd = 0.28;
  cards.forEach((c, i) => { const p = c.group.position.clone().project(camera), d = Math.hypot(p.x - st.px, (p.y - st.py) * 0.6); if (d < bd) { bd = d; best = i; } });
  if (best >= 0 && best !== st.focus) setFocus(best);
});
fill(); rememberFocus();

// ───────────────────────── 움직임 ─────────────────────────
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const cam = { x: 0, y: 0, z: CAMZ, dive: 0 };
let last = performance.now();
addEventListener('pageshow', () => {                                // 브라우저 뒤로가기로 돌아와도 처음 시점으로 복구한다.
  clearTimeout(diveTimer); diveTimer = 0;
  st.dive = 0; st.go = null; cam.dive = 0; cam.x = cam.y = 0; cam.z = CAMZ;
  camera.position.set(0, 0, CAMZ); camera.fov = FOV; camera.updateProjectionMatrix();
  $('hud').inert = false; document.body.classList.remove('diving'); last = performance.now();
});
function frame(now) {
  if (!cards.length) return;
  const dt = Math.min(0.1, (now - last) / 1000), t = now / 1000, k = 1 - Math.exp(-dt * 6); last = now;
  const fc = cards[st.focus];
  cam.dive += (st.dive - cam.dive) * (1 - Math.exp(-dt * 2.6));
  const dv = cam.dive, calm = 1 - smooth(0, 0.3, dv);
  cards.forEach((c, i) => {
    const sl = SLOT[(i - st.focus + cards.length) % cards.length], front = i === st.focus;
    c.x += (sl.x - c.x) * k; c.y += (sl.y - c.y) * k; c.z += (sl.z - c.z) * k; c.s += (sl.s - c.s) * k;
    const ty = (front ? (st.pose ? st.pose.yaw : sl.ry + st.px * 0.42 + Math.sin(t * 0.6) * 0.1) * calm + (st.flip ? Math.PI : 0) : sl.ry + Math.sin(t * 0.5 + i) * 0.06);
    const tx = front ? (st.pose ? st.pose.pitch : -st.py * 0.22 + Math.sin(t * 0.45) * 0.04) * calm : 0.02;
    c.ry += (ty - c.ry) * k; c.rx += (tx - c.rx) * k;
    c.group.position.set(c.x, c.y + (front ? Math.sin(t * 0.8) * 0.012 * calm : 0), c.z); c.group.scale.setScalar(c.s); c.group.rotation.set(c.rx, c.ry, 0);
    c.holo.material.uniforms.uTime.value = t; c.holo.material.uniforms.uTilt.value.set(Math.sin(c.ry), c.rx);
    if (c.frame) c.frame.material.uniforms.uTime.value = t;
    c.glow.material.opacity = front ? 1 : 0.35;
    c.tick?.(t);
    const inside = front && dv > 0.5 && camera.position.z < c.z + 0.3 * c.s;
    const fn = inside ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc;
    for (const m of c.inner) m.stencilFunc = fn;
    c.group.visible = dv < 0.6 || front;
  });
  // 카메라: 평소에는 가운데, 들어갈 때는 앞 카드의 창을 지나 안쪽으로
  const e = smooth(0, 1, dv);
  cam.x = mix(0, fc.x, smooth(0, 0.6, dv)); cam.y = mix(0, fc.y, smooth(0, 0.6, dv)); cam.z = mix(CAMZ, fc.flat ? fc.z + 1.25 * fc.s : fc.z - 0.22 * fc.s, e);   // 일반 카드는 안으로 들어가지 않고 가까이 다가가기만 한다
  const fov = fc.flat ? FOV : mix(FOV, 58, smooth(0.55, 1, dv));
  if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.position.set(cam.x, cam.y, cam.z);
  renderer.render(scene, camera);
  if (st.go && dv > 0.97) enterGame();
}
const loop = now => { frame(now); requestAnimationFrame(loop); };
requestAnimationFrame(loop);
// 확인용: 창이 가려져 화면 갱신이 멈췄을 때 손으로 돌린다
window.__home = { focus: setFocus, flip: b => { st.flip = !!b; fill(); }, dive: v => { st.dive = clamp(v); }, pose: (yaw, pitch = 0) => { st.pose = { yaw, pitch }; }, free: () => { st.pose = null; },
  step: (n = 60) => { for (let i = 0; i < n; i++) { last = performance.now() - 33; frame(performance.now()); } }, info: () => ({ cam: { ...cam }, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures }) };
