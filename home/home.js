// 첫 화면(11/12 재구성 · 대표 결정): 지도 위에 카드 3장이 뜬다.
// 바탕 = 지도(home/map.html?embed — 가장 완성도 높은 화면), 그 위 = 3D 무대. 메뉴는 지도 · 앨범 · 수집함.
// 앞 3장 = 수집 3종: 관광지(여행) 카드 · 공룡 카드 · UFO 카드. 공룡 · UFO 카드는 그 여행에서 잠깐 놀이를 하면 생기고, 그 전에는 실루엣이다.
// 카드는 모두 "안쪽 깊이 카드": 창 모양을 스텐실에 찍고, 안쪽 판들은 그 자리에만 그린다(lab/city-card-3d 와 같음).
// 놀이 단추를 누르면 카메라가 그 카드의 창을 지나 들어간 뒤 놀이 화면으로 넘어간다.
import * as THREE from '../vendor/three.module.js';
import { cityOf } from '../ufo/src/reward.js';   // 상위 카드의 도시(11/12)
import { arrivedAtEnd } from '../ufo/src/journey.js';   // 상위 카드는 도착(주차)까지 간 기록만 — 두 놀이와 같은 판정(11/12 코드리뷰)
import { loadLog } from '../src/source.js';
import { chips, seatsSvg, seatCount } from '../src/proof.js';   // 오늘의 자리표(11/12 "차가 기록한다")
import { DINOS, GRADES } from '../src/dinobook.js';
import { tripIds } from '../src/trips.js';   // 공개 기록 목록(코덱스 C1) — 지도 · 앨범과 같은 목록
import { journalOf, tripMin, spanKo } from '../src/journal.js';   // 여행 소개 한 줄(출발 · 도착 사실) — 일기와 같은 문장
import { activity, playHref } from '../src/activities.js';   // 잠깐 놀이 목록(이름 · 시간 · 진입 주소)
import { makeTripWorld } from './trip-world.js';
import { stickerLayers, stickerBack } from './sticker-card.js';

const TAU = Math.PI * 2, FOV = 30, DCAM = 2.6, HOR = 0.05, WIN_W = 0.93, WIN_H = 1.33, CAMZ = 5.4;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const $ = id => document.getElementById(id);

// ───────────────────────── 무대 ─────────────────────────
const canvas = $('stage');
// 3D 를 그릴 수 없는 화면(WebGL 없음)이면 빈 화면으로 멈추지 않고 앨범으로 가는 길을 남긴다(11/12 코드리뷰 낮음)
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, alpha: true }); }
catch (e) { document.body.insertAdjacentHTML('beforeend', '<p role="alert" style="position:fixed;inset:auto 1.5rem 1.5rem;margin:0;padding:1rem 1.2rem;border-radius:.8rem;background:#16182a;color:#f4f1ea;font:700 1.05rem/1.5 system-ui,sans-serif;z-index:50">이 화면에서는 3D 카드를 그릴 수 없어요. <a href="./index.html?shelf" style="color:#ffd166">가족 앨범</a>에서 일기를 볼 수 있어요.</p>'); throw e; }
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
const holoMat = ref => inner(new THREE.ShaderMaterial({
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
}), ref);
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

// 깊이 카드 한 장: 두께 있는 틀 · 창(스텐실) · 뒷면 · 안쪽 판(build 가 채운다) · 유리 홀로그램 · 뒤 빛무리
function makeDeepCard(ref, { build, back, frame = 0xd9d6e6, trip = null }) {
  const card = { ref, trip, group: new THREE.Group(), inner: [], x: 0, y: 0, z: 0, s: 1, ry: 0, rx: 0, P: { night: false } };
  const outer = rrPath(new THREE.Shape(), 1.0, 1.4, 0.075); outer.holes.push(rrPath(new THREE.Path(), WIN_W, WIN_H, 0.05));
  const fg = new THREE.ExtrudeGeometry(outer, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 12 });
  fg.translate(0, 0, -0.026);
  card.frame = new THREE.Mesh(fg, frameMat(frame)); card.group.add(card.frame);
  const hole = new THREE.ShapeGeometry(rrPath(new THREE.Shape(), WIN_W, WIN_H, 0.05), 12);
  const mask = new THREE.Mesh(hole, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, stencilWrite: true, stencilRef: card.ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  mask.renderOrder = 1; card.group.add(mask);                          // 창이 깊이를 남겨야 뒤에 줄 선 카드의 그림이 앞 카드 창을 덮지 않는다
  const bt = new THREE.CanvasTexture(back); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8;
  const bgeo = hole.clone(), uv = bgeo.attributes.uv, pp = bgeo.attributes.position;
  for (let n = 0; n < uv.count; n++) uv.setXY(n, 0.5 - pp.getX(n) / WIN_W, pp.getY(n) / WIN_H + 0.5);
  const backMesh = new THREE.Mesh(bgeo, new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide })); backMesh.position.z = -0.012; card.group.add(backMesh);
  build(card);
  card.holo = new THREE.Mesh(new THREE.PlaneGeometry(WIN_W, WIN_H), holoMat(card.ref)); card.holo.position.z = 0.002; card.holo.renderOrder = 60;
  card.group.add(card.holo); card.inner.push(card.holo.material);
  const night = !!card.P?.night;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.6), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    map: tex(128, 128, ctx => { const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, night ? 'rgba(200,90,200,0.5)' : 'rgba(90,200,255,0.45)'); g.addColorStop(0.5, night ? 'rgba(255,120,120,0.14)' : 'rgba(120,255,210,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); }) }));
  glow.position.z = -0.35; glow.renderOrder = -1; card.glow = glow; card.group.add(glow);
  scene.add(card.group);
  return card;
}
function dropCard(card) {
  scene.remove(card.group);
  card.group.traverse(o => {
    o.geometry?.dispose();
    const m = o.material; if (!m) return;
    m.map?.dispose();
    if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value?.isTexture) u.value.dispose();
    m.dispose();
  });
}

// ── 관광지(여행) 카드 ①: 완성된 도시 깊이 카드(lab/city-card2 — 강릉 등)의 풍경. 유리 면 인쇄는 앱용 사본(home/deep-world-app.js)
//    뒷면은 앱이 정규화한 기록(일기와 같은 줄기)으로 그린다 — lab 시안의 demo.legs 뒷면(날씨 · 근거가 일기와 달랐다)은 쓰지 않는다(코덱스 C2)
async function cityKit(id) {
  const dir = new URL('../lab/city-card2/', import.meta.url), get = f => import(new URL(f, dir));
  const [{ CITIES }, dr, { makeWorld }, { DEEP }] = await Promise.all([get('cities.js'), get('draw.js'), import('./deep-world-app.js'), get('deep-cities.js')]);
  const city = CITIES.find(c => c.id === id), sceneSpec = DEEP[id];
  if (!city || !sceneSpec) return null;
  return { city, dr, sceneSpec, buildWorld: makeWorld({ THREE, addLayer, inner, DCAM, WIN_W, WIN_H }) };
}
const kits = new Map();
const kitOf = id => { if (!kits.has(id)) kits.set(id, cityKit(id).catch(() => null)); return kits.get(id); };
function arrivalHour(lg) { const [h, m] = String(lg.start ?? '12:00').split(':').map(Number); return (((h * 60 + m + (Number(lg.durationMin) || 0)) / 60) % 24 + 24) % 24; }
function makeCityCard(ref, t, kit, owned) {
  const pals = kit.sceneSpec.pals, hr = arrivalHour(t.lg), base = (hr >= 6 && hr < 18) || !pals[1] ? pals[0] : pals[1];   // 도착 시각이 낮이면 낮 그림, 밤이면 밤 그림
  const P = { ...base, owned: !!owned };   // 상위 카드를 실제로 받았을 때만 유리 면에 S 등급 · 일련번호(코덱스 D1)
  kit.dr.setMode('color');
  return makeDeepCard(ref, { trip: t, frame: P.frame, back: world.drawBack(t), build: c => { c.P = P; kit.buildWorld(c, P, kit.city, kit.sceneSpec); } });
}
// ── 첫 화면 도시 카드 3장(11/12 대표: "앞에 기본으로 띄우는 것은 속초 밤 · 부산 낮 · 거제 낮", 메인은 도시 위주 · 공룡 · UFO 는 놀이 단추로 뒤에)
const HOME_CITIES = [{ id: 'sokcho', pal: 1 }, { id: 'busan', pal: 0 }, { id: 'geoje', pal: 0 }];   // pal 0 = 낮 · 1 = 밤(lab/city-card2 의 pals 순서)
function cityBack(city, P) {                                           // 뒷면: 여행 기록이 없는 도시라 도시 정보만(이름 · 지역 · 좌표). 지어낸 기록은 넣지 않는다
  const cv = document.createElement('canvas'); cv.width = 620; cv.height = 886; const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 620, 886); bg.addColorStop(0, '#11131d'); bg.addColorStop(1, '#07080d'); g.fillStyle = bg; g.fillRect(0, 0, 620, 886);
  const holo = g.createLinearGradient(0, 0, 620, 0); ['#ff9ecb', '#ffd166', '#a8ffd9', '#9fe8ff', '#cdb8ff'].forEach((c, i, a) => holo.addColorStop(i / (a.length - 1), c));
  g.strokeStyle = holo; g.lineWidth = 3; g.strokeRect(26, 26, 568, 834);
  g.fillStyle = '#9aa3c7'; g.font = '800 22px Pretendard'; g.fillText(`${city.kind === 'spot' ? 'SPOT' : 'CITY'} CARD · ${city.no}`, 60, 96);
  g.fillStyle = '#f4f1ea'; g.font = '900 120px Pretendard'; g.fillText(city.ko, 56, 250);
  g.fillStyle = holo; g.font = '800 30px Pretendard'; g.fillText(city.en.split('').join(' '), 60, 310);
  [[city.region, '지역'], [`N ${city.ll[1].toFixed(4)}°`, '위도'], [`E ${city.ll[0].toFixed(4)}°`, '경도'], [P.name ?? '', '그림']].forEach(([v, k], i) => {
    const y = 470 + i * 78; g.fillStyle = '#7f88aa'; g.font = '700 22px Pretendard'; g.fillText(k, 60, y); g.fillStyle = '#f4f1ea'; g.font = '800 32px Pretendard'; g.fillText(v, 170, y);
    g.fillStyle = 'rgba(207,214,255,.18)'; g.fillRect(60, y + 26, 500, 2);
  });
  g.fillStyle = '#7f88aa'; g.font = '700 20px Pretendard'; g.fillText('그 도시에 도착한 여행이 있으면 받는 카드', 60, 820);
  return cv;
}
function makeHomeCity(ref, kit, pi) {
  const pals = kit.sceneSpec.pals, P = { ...(pals[pi] ?? pals[0]), owned: false };
  kit.dr.setMode('color');
  const card = makeDeepCard(ref, { frame: P.frame, back: cityBack(kit.city, P), build: c => { c.P = P; kit.buildWorld(c, P, kit.city, kit.sceneSpec); } });
  card.city = kit.city; return card;
}
async function buildCitySet() {
  const kits = await Promise.all(HOME_CITIES.map(h => kitOf(h.id)));
  return { city: true, cards: HOME_CITIES.map((h, n) => kits[n] && makeHomeCity(n + 1, kits[n], h.pal)).filter(Boolean) };
}
// ── 관광지(여행) 카드 ②: 완성 카드가 없는 길은 기록으로 그린 여행 카드(home/trip-world.js)
const makeTripCard = (ref, t) => makeDeepCard(ref, { trip: t, back: world.drawBack(t), build: c => world.build(c, t) });

// ── 공룡 · UFO 카드: 그 여행에서 잠깐 놀이로 받은 카드(없으면 실루엣)
const RANK = { A: 3, B: 2, C: 1 }, GRADE_KO = Object.fromEntries(GRADES), DINO_OF = new Map(DINOS.map(d => [d.kind, d]));
const UFO_NAME = { scout: '정찰선', dasher: '돌진선', bomber: '끈적이선', shield: '방패선', tractor: '집게선', mother: '큰 우주선', whale: '구름 고래선' };
// 저장값 읽기: 없음 → {} · 못 읽음(손상 · 막힘) → null. 못 읽은 것을 "아직 없음"으로 보이지 않게 한다(코덱스 감사 E02). 원문은 건드리지 않는다
const readJSON = key => { try { const s = localStorage.getItem(key); if (s == null) return {}; const v = JSON.parse(s); return v && typeof v === 'object' ? v : null; } catch { return null; } };
// 그 여행에서 공룡 놀이로 받은 카드의 **누적 최고 등급**(코덱스 D2). v2/src/diary.js 가 escort-plays[여행].cards 에 'v2:<종류><등급>' 을 중복 없이 쌓는다.
// 같은 등급이면 먼저 받은 것. 일기 스티커(최대 3장, 아이가 고른 장식)는 대표를 고르는 데 쓰지 않고 건드리지도 않는다
function dinoOf(id) {
  const list = readJSON('escort-plays')?.[id]?.cards; if (!Array.isArray(list)) return null;
  let best = null;
  for (const s of list) { const m = /^v2:([a-z]+)([ABC])$/.exec(String(s)); if (m && DINO_OF.has(m[1]) && (!best || RANK[m[2]] > RANK[best.grade])) best = { kind: m[1], grade: m[2] }; }
  return best && { ...best, d: DINO_OF.get(best.kind) };
}
function ufoOf(id) {                                                   // UFO 놀이가 그 여정에 남긴 대표 카드(ufo/src/reward.js 의 stampPlay → escort-plays[id].ufo)
  const u = readJSON('escort-plays')?.[id]?.ufo;
  return u && UFO_NAME[u.kind] && RANK[u.grade] ? { kind: u.kind, grade: u.grade } : null;
}
const imgs = new Map();
const loadImg = url => { if (!imgs.has(url)) imgs.set(url, new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; })); return imgs.get(url); };
const asset = p => new URL(`../assets/cards/${p}`, import.meta.url).href;
const seedOf = s => [...s].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) | 0, 7);
function makeStickerCard(ref, kind, t, img, got) {
  // 받기 전 칸도 그림을 다 보인다(11/12 대표: "비어 있으니 휑하다 · 전수 노출"). 받을 수 있는 대표 카드(티라노 · 정찰선)를 제 색으로, "아직" 표시만 붙인다
  const name = !got ? (kind === 'dino' ? DINOS.find(d => d.art === 'trex')?.short ?? '티라노' : UFO_NAME.scout) : kind === 'dino' ? got.d.short : UFO_NAME[got.kind];
  const gradeText = got ? `${GRADE_KO[got.grade]} 카드` : null;   // 사용자에게 보이는 등급은 금 · 은 · 동 하나로(저장값 A/B/C 는 그대로)
  const o = { img, locked: !got, name, grade: got?.grade, gradeText, sub: `${t.lg.to} 가는 길 · ${t.lg.date.replaceAll('-', '.')}`, seed: seedOf(t.id + kind) };
  return makeDeepCard(ref, { trip: t, frame: kind === 'ufo' ? 0xb8c4ff : 0xf2d6e6, back: stickerBack(kind, `${t.lg.from} → ${t.lg.to}`),
    build: c => { c.P = { night: kind === 'ufo' }; for (const s of stickerLayers(kind, o)) addLayer(c, s.d, s.ext, s.ppu, s.draw, s); } });
}
async function buildSet(t) {
  const kit = t.lg.demo ? await kitOf(t.lg.demo.city) : null;
  const dino = dinoOf(t.id), ufo = ufoOf(t.id), lost = readJSON('escort-plays') === null;   // lost = 놀이 기록을 못 읽음(없음과 다르다)
  const [dImg, uImg] = await Promise.all([loadImg(asset(`v2/${dino ? dino.d.art : 'trex'}-sticker.webp`)), loadImg(asset(`ufo/${ufo ? ufo.kind : 'scout'}-sticker.webp`))]);
  const place = kit ? makeCityCard(1, t, kit, upperOf(t).got) : makeTripCard(1, t);
  return { t, dino, ufo, lost, cards: [place, makeStickerCard(2, 'dino', t, dImg, dino), makeStickerCard(3, 'ufo', t, uImg, ufo)] };
}

// ───────────────────────── 자료 ─────────────────────────
const IDS = tripIds();   // G1 = 서울 → 강릉 시연 여정(완성 카드). 평택 두 건은 기록으로 그린 여행 카드
// Canvas에 찍은 글자는 글꼴이 나중에 도착해도 바뀌지 않으므로 먼저 준비한다.
const [logs] = await Promise.all([
  Promise.all(IDS.map(id => loadLog(id).catch(() => null))),
  document.fonts ? Promise.all([400, 700, 900].map(weight => document.fonts.load(`${weight} 16px "Pretendard"`))).catch(() => {}) : Promise.resolve(),
]);
// 11/12 대표: 첫 화면은 도시 카드 위주 — 완성된 3D 도시 카드가 있는 여행만 올린다(평택시청 · 구미시청처럼 기록으로 그린 여행 카드는 숨김. 일기 · 앨범에는 그대로 있다)
const trips = logs.map((lg, i) => lg && { id: IDS[i], lg, no: i + 1 }).filter(t => t && t.lg.demo?.city);
const KINDS = [['place', '관광지'], ['dino', '공룡'], ['ufo', 'UFO']];
// 자리: 0 = 앞(크게, 지도 오른쪽 동해 위), 1 = 뒤 왼쪽 아래, 2 = 뒤 오른쪽 위
// 11/12 대표("세 번째 카드 겹침이 애매하다"): 앞 카드 오른쪽, 두 장은 왼쪽 뒤로 계단처럼 — 세 장이 다 보이게(전에는 셋째가 앞 카드 뒤 위로 조금만 보였다)
// 11/13 대표("세 장이 너무 빽빽하게 겹친다 · 앞 카드가 속초 글자에 붙는다"): 뒤 두 장을 왼쪽으로 더 벌리고(겹침 줄임), 앞 카드는 조금 작게
const SLOT = [{ x: 0.3, y: -0.08, z: 0, s: 0.98, ry: -0.22 }, { x: -0.3, y: -0.22, z: -0.9, s: 0.84, ry: 0.42 }, { x: -0.86, y: 0.22, z: -1.8, s: 0.74, ry: 0.52 }];

// ───────────────────────── 상태 · 바탕 지도 ─────────────────────────
const q = new URLSearchParams(location.search);
const memo = (() => { try { return JSON.parse(sessionStorage.getItem('home-focus') || 'null'); } catch { return null; } })();   // 놀이에서 돌아오면 보던 카드부터
const tripIdx = Math.max(0, trips.findIndex(t => t.id === (q.get('trip') ?? memo?.trip)));
const cardIdx = Math.max(0, KINDS.findIndex(([k]) => k === (q.get('card') ?? (memo?.trip === trips[tripIdx]?.id ? memo?.card : null))));
const st = { trip: tripIdx, focus: cardIdx, dive: 0, flip: false, px: 0, py: 0, pose: null, go: null };
let set = null, cards = [], ticket = 0, diveTimer = 0;
let homePaused = false, homeRaf = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)'), heldPointers = new Set();
const mapEl = $('mapBg');
const M = () => { try { return mapEl?.contentWindow?.__embed ?? null; } catch { return null; } };   // 같은 출처라 지도 창의 손잡이를 바로 부른다
addEventListener('message', e => { if (e.source === mapEl?.contentWindow && e.data?.type === 'map-ready') { if (trips[st.trip]) M()?.focus(trips[st.trip].id); M()?.suspend?.(homePaused || document.hidden); } });

function enterGame() {
  if (!st.go) return;
  const url = st.go; st.go = null;
  clearTimeout(diveTimer); diveTimer = 0;
  location.href = url;
}
// 상위 카드(11/12 대표): 잠깐 놀이(공룡 · UFO)를 끝까지 하면 도착 도시의 상위 카드를 받는다. 보관함은 UFO 놀이의 도시 카드 보관함(escort-ufo-cards) 하나를 같이 쓴다.
// 일기 한 장(기록)에는 등급을 붙이지 않는다 — 등급은 놀이로 모으는 카드에만 있다.
function upperOf(t) {
  const c = cityOf(t.lg), v = c ? readJSON('escort-ufo-cards') : {};
  const got = Array.isArray(v?.[c?.key]?.visits) && v[c.key].visits.includes(t.lg.id ?? t.id);
  return { c, got, lost: v === null };   // lost = 상위 카드 보관함을 못 읽음 → "아직 안 받음"으로 말하지 않는다
}
// 관광지 카드의 상태: 여행 사실 한 줄이 먼저, 상위 카드는 그 아래 작게(코덱스 감사 S04). 가족의 감정 · 대화는 지어 넣지 않는다
function upperLine(t) {
  const { c, got, lost } = upperOf(t), j = (t.j ??= journalOf(t.lg));
  const fact = `${j.lines[0].s}  →  ${j.lines.at(-1).s.split(' · ')[0]}`;   // 도착 줄의 충전 · 주차 같은 덧붙임은 일기에서 본다(정보 판은 한두 줄)
  const reward = !c ? '' : lost ? '상위 카드 보관함을 불러오지 못했어요' : got ? `★ ${c.name} 상위 카드를 받았어요`
    : !arrivedAtEnd(t.lg) ? '중간 정차에서 끝난 기록이라 상위 카드 대상이 아니에요' : `놀이를 끝까지 하면 ${c.name} 상위 카드를 받아요`;
  return { got, fact, reward };
}
const btn = (id, label, small, main) => `<button id="${id}" class="btn${main ? ' main' : ''}" type="button">${label}${small ? `<small>${small}</small>` : ''}</button>`;
const twoLines = (b, s) => `<b>${b}</b>${s ? `<small>${s}</small>` : ''}`;
function fillCity() {
  const c = cards[st.focus], city = c?.city; if (!city) return;
  const t = trips[st.trip];
  $('pNo').textContent = `${city.region} · ${city.kind === 'spot' ? '관광지' : '도시'} 카드 ${city.no}`;
  $('pRoute').textContent = c.P?.name ?? '';
  $('pTitle').textContent = city.ko;
  $('pFacts').innerHTML = `<div class="oneline">${city.en} · N ${city.ll[1].toFixed(2)}° · E ${city.ll[0].toFixed(2)}°</div>`;
  $('pSeats').innerHTML = '';
  $('pSerial').textContent = `도시 카드 · ${city.en}`;
  $('count').innerHTML = `<b>${String(st.focus + 1).padStart(2, '0')}</b> / ${String(cards.length).padStart(2, '0')}`;
  $('prev').disabled = $('next').disabled = cards.length < 2;
  $('kinds').innerHTML = cards.map((k, i) => `<button type="button" class="kind${i === st.focus ? ' on' : ''} has" data-i="${i}" aria-pressed="${i === st.focus}">${k.city.ko}<small>${k.P?.night ? '밤' : '낮'}</small></button>`).join('');
  $('kState').classList.remove('got');
  $('kState').innerHTML = `<small>그 도시에 도착한 여행이 있으면 받는 카드예요${t ? ` · 지도에서 머문 곳(${t.lg.to})을 누르면 그 여행 일기` : ''}</small>`;
  // 단추 순서: 도시 카드 → 여행 일기 → 잠깐 놀이(공룡 · UFO 는 맨 뒤 — 놀이의 하위 카드)
  $('acts').innerHTML = btn('btnBig', '3D 카드 크게 보기', '', true) + btn('btnFlip', st.flip ? '앞면 보기' : '뒷면 보기') + btn('btnCollect', '수집함에서 보기')
    + (t ? btn('btnDiary', `${t.lg.to} 여행 일기`) + btn('btnMem', activity('mem').name) + btn('btnDive', activity('dino').name) + btn('btnUfo', activity('ufo').name) : '');
  document.body.dataset.mood = c.P?.night ? 'dusk' : 'day';
}
function fill() {
  if (set?.city) { fillCity(); return; }
  if (!trips.length) {
    $('pNo').textContent = '나란히 다이어리'; $('pRoute').textContent = '여행 기록을 불러오지 못했어요'; $('pTitle').textContent = '';
    $('pFacts').replaceChildren(); $('pSeats').replaceChildren(); $('kinds').replaceChildren();
    $('kState').textContent = '다시 불러오면 이어서 볼 수 있어요.'; $('count').textContent = '0 / 0';
    $('acts').innerHTML = btn('btnReload', '다시 불러오기', '', true);
    $('prev').disabled = $('next').disabled = true;
    return;
  }
  const t = trips[st.trip], lg = t.lg;
  $('pNo').textContent = `${Number(lg.date.slice(5, 7))}월 ${Number(lg.date.slice(8, 10))}일`;   // 11/12 대표: 정보를 줄인다 — 날짜만(실제 날짜로 부른다)
  $('navDiary').href = `./index.html?shelf&trip=${t.id}`;
  $('pRoute').textContent = `${lg.from}  →  ${lg.to}`;
  $('pTitle').textContent = lg.to;
  // 11/12 대표("정보량이 많다"): 3칸 표 · 좌석 · 사실 줄을 한 줄로 합친다. 좌석 · 시각별 근거는 일기 · 이동 상세에 남는다
  $('pFacts').innerHTML = `<div class="oneline">${lg.start} 출발 · ${Math.round(lg.totalKm)} km · ${spanKo(tripMin(lg))}</div>`;
  $('pSeats').innerHTML = '';
  $('pSerial').textContent = `이동 기록 · ${lg.date.replaceAll('-', '.')}`;   // 내부 기록 번호(G1 등)는 화면에 내지 않는다
  $('count').innerHTML = `<b>${String(st.trip + 1).padStart(2, '0')}</b> / ${String(trips.length).padStart(2, '0')}`;
  $('prev').disabled = $('next').disabled = trips.length < 2;
  // 수집 3종 칩: 누르면 그 카드가 앞으로 온다. 공룡 · UFO 는 받았는지 함께 보인다
  const has = { place: true, dino: !!set?.dino, ufo: !!set?.ufo };
  const chipSmall = k => (k === 'place' ? '이 여행' : has[k] ? '받음' : set?.lost ? '불러오지 못함' : '아직 없음');
  $('kinds').innerHTML = KINDS.map(([k, ko], i) => `<button type="button" class="kind${i === st.focus ? ' on' : ''}${has[k] ? ' has' : ''}" data-i="${i}" aria-pressed="${i === st.focus}">${ko}<small>${chipSmall(k)}</small></button>`).join('');
  const kind = KINDS[st.focus][0], up = upperLine(t);
  $('kState').classList.toggle('got', kind === 'place' ? up.got : has[kind]);
  // 저장값을 못 읽었을 때는 "아직 없음"이 아니라 못 읽었다고 말한다. 원문은 그대로 둔다(코덱스 감사 E02)
  const lostLine = '저장된 놀이 기록을 불러오지 못했어요 · 지우지 않고 그대로 두었어요';
  if (kind === 'place') {
    $('kState').innerHTML = up.reward ? `<small>${up.reward}</small>` : '';   // 출발 · 도착 사실은 위 한 줄과 겹쳐서 뺐다(11/12 대표). 상위 카드 안내만 작게
    $('acts').innerHTML = btn('btnDiary', '일기 펼치기', '', true) + btn('btnFlip', st.flip ? '앞면 보기' : '뒷면 보기') + (t.id === 'G1' ? btn('btnReplay', '경로 다시 보기') : '')   // 경로 다시 보기(lab/route-recap)는 서울 → 강릉 기록만 있다
      + btn('btnMem', activity('mem').name);   // 11/12: 관광지 카드의 잠깐 놀이(카드 짝 찾기) — 시간 · 주차 안내는 놀이 화면에서
  } else {
    const a = activity(kind), got = set?.[kind];
    const name = got && (kind === 'dino' ? got.d.short : UFO_NAME[got.kind]);
    $('kState').innerHTML = got ? twoLines(`${name} · ${GRADE_KO[got.grade]} 카드`, `이 여행의 ${a.name}에서 받은 가장 높은 카드예요`)
      : set?.lost ? twoLines('카드를 불러오지 못했어요', lostLine)
      : twoLines(`아직 ${kind === 'dino' ? '공룡' : 'UFO'} 카드가 없어요`, `이 여행에서 ${a.name}를 하면 이 자리에 생겨요`);
    $('acts').innerHTML = btn(kind === 'dino' ? 'btnDive' : 'btnUfo', got ? `${a.name} 한 번 더` : a.name, '', true) + btn('btnCollect', '수집함에서 보기');
  }
  document.body.dataset.mood = cards[st.focus]?.P?.night ? 'dusk' : 'day';
}
function rememberFocus() {
  if (!trips.length) return;
  const url = new URL(location.href); url.searchParams.set('trip', trips[st.trip].id); url.searchParams.delete('card');
  history.replaceState(history.state, '', url);
  try { sessionStorage.setItem('home-focus', JSON.stringify({ trip: trips[st.trip].id, card: KINDS[st.focus][0] })); } catch { /* 저장 못 해도 진행 */ }
}
const setFocus = i => {
  if (!cards.length || st.dive || !Number.isFinite(i)) return;
  st.focus = ((Math.trunc(i) % 3) + 3) % 3; st.flip = false; fill(); rememberFocus();
};
async function setTrip(i, focus = 0) {
  if (!trips.length || st.dive) return;
  if (set?.city) { st.trip = ((Math.trunc(i) % trips.length) + trips.length) % trips.length; fill(); rememberFocus(); M()?.focus(trips[st.trip].id); return; }   // 도시 카드 첫 화면: 카드는 그대로, 여행(일기 · 놀이 단추)만
  const k = ((Math.trunc(i) % trips.length) + trips.length) % trips.length, my = ++ticket;
  const next = await buildSet(trips[k]);
  if (my !== ticket) { next.cards.forEach(dropCard); return; }   // 그 사이 다른 여행을 골랐다
  cards.forEach(dropCard);
  set = next; cards = next.cards; st.trip = k; st.focus = focus; st.flip = false;
  cards.forEach((c, n) => { const sl = SLOT[(n - st.focus + 3) % 3]; Object.assign(c, { x: sl.x + shiftX, y: sl.y - 0.25, z: sl.z, s: sl.s * 0.86, ry: sl.ry, rx: 0 }); });   // 아래에서 살짝 떠오르며 들어온다
  fill(); rememberFocus(); M()?.focus(trips[k].id);
}
function dive(url) {
  rememberFocus(); st.flip = false; st.dive = 1; st.go = url;
  $('hud').inert = true; document.body.classList.add('diving');
  diveTimer = setTimeout(enterGame, 1800);                             // 창이 가려져 프레임 갱신이 멈춰도 화면 이동까지 막히지 않게 한다
}
$('prev').addEventListener('click', () => (set?.city ? setFocus(st.focus - 1) : setTrip(st.trip - 1)));
$('next').addEventListener('click', () => (set?.city ? setFocus(st.focus + 1) : setTrip(st.trip + 1)));
$('kinds').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) setFocus(+b.dataset.i); });
$('acts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || st.dive) return;
  if (b.id === 'btnReload') { location.reload(); return; }
  if (b.id === 'btnFlip') { st.flip = !st.flip; fill(); return; }
  if (b.id === 'btnBig') { const c = cards[st.focus]?.city; if (c) { rememberFocus(); location.href = `./lab/city-card2/deep.html?city=${encodeURIComponent(c.id)}`; } return; }
  if (b.id === 'btnCollect' && set?.city) { location.href = `./collect.html?kind=${cards[st.focus]?.city?.kind === 'spot' ? 'spot' : 'place'}`; return; }
  const t = trips[st.trip]; if (!t) return;
  if (b.id === 'btnFlip') { st.flip = !st.flip; fill(); return; }
  rememberFocus();
  if (b.id === 'btnDiary') location.href = `./index.html?diary=${t.id}`;
  else if (b.id === 'btnReplay') location.href = `./lab/route-recap/index.html?from=home&trip=${t.id}`;   // 재생을 닫으면 이 카드로 돌아온다
  else if (b.id === 'btnCollect') location.href = `./collect.html?kind=${KINDS[st.focus][0]}&trip=${t.id}`;   // 방금 본 카드 종류를 수집함에서 바로 짚는다(코덱스 감사 S06)
  else if (b.id === 'btnDive') dive(playHref('dino', t.id, 'home', './'));
  else if (b.id === 'btnUfo') dive(playHref('ufo', t.id, 'home', './'));
  else if (b.id === 'btnMem') dive(playHref('mem', t.id, 'home', './'));
});

// ── 누르기: 카드 위면 그 카드를 앞으로, 아니면 바탕 지도에 넘긴다(머문 도시를 고르면 그 여행의 카드로 바뀐다)
const v3 = new THREE.Vector3();
function cardAt(e) {
  const nx = e.clientX / innerWidth * 2 - 1, ny = -(e.clientY / innerHeight * 2 - 1);
  const order = cards.map((c, i) => i).sort((a, b) => cards[b].z - cards[a].z);   // 앞 카드부터
  for (const i of order) {
    const c = cards[i]; c.group.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const [px, py] of [[-0.5, -0.7], [0.5, -0.7], [0.5, 0.7], [-0.5, 0.7]]) { v3.set(px, py, 0).applyMatrix4(c.group.matrixWorld).project(camera); x0 = Math.min(x0, v3.x); x1 = Math.max(x1, v3.x); y0 = Math.min(y0, v3.y); y1 = Math.max(y1, v3.y); }
    if (nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1) return i;
  }
  return -1;
}
const point = e => { st.px = e.clientX / innerWidth * 2 - 1; st.py = -(e.clientY / innerHeight * 2 - 1); };
// 지도와 카드가 한 판처럼 같이 기운다: 같은 포인터 값을 지도에도 넘긴다(11/12 대표)
addEventListener('pointermove', e => { if (!st.dive) { point(e); M()?.lean?.(st.px, -st.py); } });
addEventListener('pointerdown', e => { heldPointers.add(e.pointerId); M()?.hold?.(true); if (!st.dive) { point(e); M()?.lean?.(st.px, -st.py); } });
const releasePointer = e => {
  heldPointers.delete(e.pointerId); M()?.hold?.(heldPointers.size > 0);
  if (e.pointerType !== 'mouse' && !heldPointers.size) { st.px = st.py = 0; M()?.lean?.(0, 0); }
};
addEventListener('pointerup', releasePointer); addEventListener('pointercancel', releasePointer);
document.documentElement.addEventListener('pointerleave', () => { heldPointers.clear(); M()?.hold?.(false); st.px = st.py = 0; M()?.lean?.(0, 0); });
canvas.addEventListener('pointermove', e => {
  if (st.dive) return;
  const onCard = cardAt(e) >= 0, onMap = !onCard && !!M()?.move(e.clientX, e.clientY);
  if (onCard) M()?.leave();
  canvas.style.cursor = onCard || onMap ? 'pointer' : 'default';
});
canvas.addEventListener('pointerleave', () => M()?.leave());
canvas.addEventListener('click', e => {
  if (!cards.length || st.dive) return;
  const i = cardAt(e);   // 좌표 판정은 이벤트 위치로 한다. touchup에서 초기화한 기울기를 되살리지 않는다.
  if (i >= 0) { if (i !== st.focus) setFocus(i); return; }
  const got = M()?.click(e.clientX, e.clientY);
  // 같은 도착지의 일기가 여럿이면(예: 평택 = A1 · B1) 지금 보는 일기가 그 도시 것일 때 다음 일기로, 아니면 그 도시의 첫 일기로(11/12 코드리뷰 8)
  const ids = (got?.trips ?? []).filter(id => trips.some(t => t.id === id)), cur = ids.indexOf(trips[st.trip]?.id);
  const pick = ids.length ? ids[cur >= 0 ? (cur + 1) % ids.length : 0] : null, k = trips.findIndex(t => t.id === pick);
  const many = () => { if (ids.length > 1) $('kState').insertAdjacentHTML('beforeend', `<small>${got.place} 일기 ${ids.indexOf(pick) + 1} / ${ids.length} · 지도에서 한 번 더 누르면 다음 일기</small>`); };
  if (k >= 0) { if (k !== st.trip) setTrip(k).then(many); else many(); }
  else if (got?.place) $('kState').innerHTML = twoLines(got.place, '이 카드에서 열 수 있는 여행 기록은 아직 없어요');   // 예: 상위 카드만 있는 구미(코덱스 C1 · 감사 6절)
  else if (got) fill();   // 관계없는 곳을 누르면 지도는 지금 여행 표시로 돌아가고(map.html), 정보 판도 그 여행 글로 되돌린다(앞서 띄운 구미 안내 등을 지운다)
});

// ───────────────────────── 움직임 ─────────────────────────
// 화면이 16:9 보다 세로로 길면(17인치 나눈 창 1270×1210 등) 세로 시야를 넓혀 카드가 가로 폭 기준 같은 크기 · 자리에 있게 한다(코덱스 E2 — 정보 판을 덮지 않게)
let baseFov = FOV, shiftX = 0;
// 정보 판을 덮지 않게(코덱스 감사 V01): 앞 카드가 손가락 · 마우스로 끝까지 기울어도 오른쪽 끝이 정보 판 왼쪽 앞에서 멈추도록
// 카드 무리 전체를 왼쪽으로 민다. 카드를 작게 만들거나 글자를 카드 위에 얹지 않는다. 기울기 폭 = frame() 의 앞 카드 회전(좌우 ±0.52 · 위아래 ±0.26)
const probe = new THREE.Object3D(), pv = new THREE.Vector3();
function fitShift() {
  const panel = document.querySelector('.panel')?.getBoundingClientRect(); if (!panel?.width) return 0;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const limit = (panel.left - 3.4 * rem) / innerWidth * 2 - 1, sl = SLOT[0];   // 11/13: 정보 판과의 틈 1.4 → 3.4rem
  let maxX = -9;
  for (const ry of [sl.ry - 0.7, sl.ry + 0.7]) for (const rx of [-0.27, 0.27]) {
    probe.position.set(sl.x, sl.y, sl.z); probe.scale.setScalar(sl.s); probe.rotation.set(rx, ry, 0); probe.updateMatrixWorld();
    for (const [px, py] of [[-0.5, -0.7], [0.5, -0.7], [0.5, 0.7], [-0.5, 0.7]]) { pv.set(px, py, 0).applyMatrix4(probe.matrixWorld).project(camera); maxX = Math.max(maxX, pv.x); }
  }
  const halfW = Math.tan(camera.fov * Math.PI / 360) * CAMZ * camera.aspect;   // z = 0 에서 화면 반폭(세계 단위)
  return maxX <= limit ? 0 : Math.max(-0.8, (limit - maxX) * halfW);
}
function resize() {
  const w = innerWidth, h = innerHeight, a = w / h;
  baseFov = a >= 16 / 9 ? FOV : 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * (16 / 9) / a) * 180 / Math.PI;
  renderer.setSize(w, h, false); camera.aspect = a; camera.fov = baseFov; camera.updateProjectionMatrix();
  if (!st.dive) { camera.position.set(0, 0, CAMZ); camera.updateMatrixWorld(); shiftX = fitShift(); }
}
addEventListener('resize', resize); resize();
const cam = { x: 0, y: 0, z: CAMZ, dive: 0 };
let last = performance.now();
function resetHomeView() {
  clearTimeout(diveTimer); diveTimer = 0;
  st.dive = 0; st.go = null; cam.dive = 0; cam.x = cam.y = 0; cam.z = CAMZ;
  camera.position.set(0, 0, CAMZ); camera.fov = baseFov; camera.updateProjectionMatrix();
  $('hud').inert = false; document.body.classList.remove('diving'); last = performance.now();
}
function refreshMotion() {
  const blocked = homePaused || document.hidden;
  M()?.suspend?.(blocked);
  if (blocked) { if (homeRaf) cancelAnimationFrame(homeRaf); homeRaf = 0; resetHomeView(); }
  else { heldPointers.clear(); st.px = st.py = 0; last = performance.now(); kickHome(); }
}
addEventListener('naranhi:pause', () => { homePaused = true; refreshMotion(); });
addEventListener('naranhi:resume', () => { homePaused = false; refreshMotion(); });
document.addEventListener('visibilitychange', refreshMotion);
addEventListener('pageshow', e => {                                    // 브라우저 뒤로가기로 돌아와도 처음 시점으로 복구한다.
  resetHomeView(); refreshMotion();
  if (e.persisted && trips.length && !set?.city) setTrip(st.trip, st.focus);           // 놀이에서 받은 카드를 다시 읽는다
});
function frame(now) {
  if (!cards.length || homePaused || document.hidden) return;
  const dt = Math.min(0.1, (now - last) / 1000), t = now / 1000, k = 1 - Math.exp(-dt * 6); last = now;
  const fc = cards[st.focus];
  cam.dive += (st.dive - cam.dive) * (1 - Math.exp(-dt * 2.6));
  const dv = cam.dive, calm = 1 - smooth(0, 0.3, dv);
  const idleYaw = reducedMotion.matches ? 0 : (M()?.idleYaw?.() ?? 0) * Math.PI / 180;
  const sway = reducedMotion.matches ? 0 : 1;
  cards.forEach((c, i) => {
    const sl = SLOT[(i - st.focus + 3) % 3], front = i === st.focus;
    c.x += (sl.x + shiftX - c.x) * k; c.y += (sl.y - c.y) * k; c.z += (sl.z - c.z) * k; c.s += (sl.s - c.s) * k;
    // 11/12 대표: 뒤 카드도 지도와 같이 포인터를 따라 기운다(따로 놀지 않게) · 좌우 폭 35% 크게(0.42 → 0.57)
    const ty = (front ? (st.pose ? st.pose.yaw : sl.ry + st.px * 0.57 + idleYaw) * calm + (st.flip ? Math.PI : 0) : sl.ry + (st.px * 0.57 + idleYaw) * calm);
    const tx = front ? (st.pose ? st.pose.pitch : -st.py * 0.22 + Math.sin(t * 0.45) * 0.04 * sway) * calm : 0.02 - st.py * 0.22 * calm;
    c.ry += (ty - c.ry) * k; c.rx += (tx - c.rx) * k;
    c.group.position.set(c.x, c.y + (front ? Math.sin(t * 0.8) * 0.012 * calm * sway : 0), c.z); c.group.scale.setScalar(c.s); c.group.rotation.set(c.rx, c.ry, 0);
    c.holo.material.uniforms.uTime.value = t; c.holo.material.uniforms.uTilt.value.set(Math.sin(c.ry), c.rx);
    if (c.frame) c.frame.material.uniforms.uTime.value = t;
    c.glow.material.opacity = front ? 0.9 : 0.25;
    c.tick?.(t, i);   // 카드 번호도 넘긴다(lab 원본 deep.js 와 같음 — 판마다의 움직임에 쓴다. 11/12 코드리뷰 1)
    const inside = front && dv > 0.5 && camera.position.z < c.z + 0.3 * c.s;
    const fn = inside ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc;
    for (const m of c.inner) m.stencilFunc = fn;
    c.group.visible = dv < 0.6 || front;
  });
  // 카메라: 평소에는 가운데, 들어갈 때는 앞 카드의 창을 지나 안쪽으로
  const e = smooth(0, 1, dv);
  cam.x = mix(0, fc.x, smooth(0, 0.6, dv)); cam.y = mix(0, fc.y, smooth(0, 0.6, dv)); cam.z = mix(CAMZ, fc.z - 0.22 * fc.s, e);
  const fov = mix(baseFov, Math.max(58, baseFov), smooth(0.55, 1, dv));
  if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.position.set(cam.x, cam.y, cam.z);
  renderer.render(scene, camera);
  if (st.go && dv > 0.97) enterGame();
}
const loop = now => { homeRaf = 0; if (homePaused || document.hidden) return; frame(now); kickHome(); };
function kickHome() { if (!homeRaf && !homePaused && !document.hidden) homeRaf = requestAnimationFrame(loop); }
fill();
// 첫 여행 카드를 못 만들면(기록 · 그림 자료 실패) 화면이 멈추지 않게 알리고 다시 불러오기를 둔다(11/12 코드리뷰 낮음)
try {
  const cs = await buildCitySet();
  if (cs.cards.length === 3) { set = cs; cards = cs.cards; st.focus = Math.min(st.focus, 2); cards.forEach((c, n) => { const sl = SLOT[(n - st.focus + 3) % 3]; Object.assign(c, { x: sl.x + shiftX, y: sl.y - 0.25, z: sl.z, s: sl.s * 0.86, ry: sl.ry, rx: 0 }); }); fill(); M()?.focus(trips[st.trip]?.id); }
  else cs.cards.forEach(dropCard);
} catch (e) { console.error('도시 카드를 만들지 못했어요', e); }
if (!set?.city && trips.length) { try { await setTrip(st.trip, st.focus); } catch (e) { console.error('첫 여행 카드를 만들지 못했어요', e); $('kState').innerHTML = twoLines('이 여행 카드를 그리지 못했어요', '다시 불러오면 이어서 볼 수 있어요'); $('acts').innerHTML = btn('btnReload', '다시 불러오기', '', true); } }
kickHome();
// 확인용: 창이 가려져 화면 갱신이 멈췄을 때 손으로 돌린다
window.__home = { focus: setFocus, trip: setTrip, flip: b => { st.flip = !!b; fill(); }, dive: v => { st.dive = clamp(v); }, pose: (yaw, pitch = 0) => { st.pose = { yaw, pitch }; }, free: () => { st.pose = null; },
  step: (n = 60) => { for (let i = 0; i < n; i++) { last = performance.now() - 33; frame(performance.now()); } }, slot: (i, o) => Object.assign(SLOT[i], o),
  info: () => ({ cam: { ...cam }, trip: trips[st.trip]?.id, focus: KINDS[st.focus][0], calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures }) };
