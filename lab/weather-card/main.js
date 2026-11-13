// 날씨 카드 3D 시안: 날씨 하나를 고르면 하늘 넷(낮 · 노을 · 새벽 · 밤)으로 네 장이 나란히 선다.
// 카드 앞면이 "창"이고, 그 안에 깊이가 다른 풍경 판들이 들어 있다. 카드를 기울이면 안쪽 풍경이 따로 움직이고, 확대하면 창을 지나 안으로 들어간다.
// 무대 · 조작은 도시 3D 카드(lab/city-card2/deep.js)를 복사해 고쳤다(원본은 고치지 않음). 그림은 전부 코드(Canvas 2D).
import * as THREE from '../../vendor/three.module.js';
import { WEATHERS, SKIES, palette } from './palette.js';
import { makeWorld } from './world.js';
import { makeBack } from './print.js';
import { flatCard } from './flat.js';                                   // 11/13: 배경화면용 정면 그림
import { makeWallpaper, saveWallpaper } from '../../src/wallpaper.js';

const FOV = 30, DCAM = 2.6, WIN_W = 0.93, WIN_H = 1.33, GAP = 1.1, SPAN = GAP * (SKIES.length - 1) + 1.25;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ───────────────────────── 무대 ─────────────────────────
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setClearColor(0x050508, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 60);
camera.rotation.order = 'YXZ';
scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3a55, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2, 3, 4); scene.add(sun);

function rrPath(S, w, h, r) {
  const x = -w / 2, y = -h / 2;
  S.moveTo(x + r, y); S.lineTo(x + w - r, y); S.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  S.lineTo(x + w, y + h - r); S.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  S.lineTo(x + r, y + h); S.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  S.lineTo(x, y + r); S.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return S;
}
function tex(cw, ch, draw, repeat) {
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d'); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  draw(ctx);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// 창 안쪽에만 그려지는 재질
const inner = (mat, ref) => Object.assign(mat, { stencilWrite: true, stencilRef: ref, stencilFunc: THREE.EqualStencilFunc,
  stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp, depthTest: false, depthWrite: false });
// 깊이 d 에 판 하나를 놓는다. ext = "크게 볼 때 카드 위에서 보이는 자리"(카드 좌표). 멀리 있는 판은 원근으로 작아 보이므로 그만큼 크게 만든다
function addLayer(card, d, ext, ppu, draw, o = {}) {
  const [x0, x1, y0, y1] = ext, k = (DCAM + d) / DCAM;
  const t = tex(Math.round((x1 - x0) * ppu), Math.round((y1 - y0) * ppu), ctx => draw(ctx, x => (x - x0) * ppu, y => (y1 - y) * ppu, v => v * ppu), o.repeat);
  const mat = inner(new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: o.opacity ?? 1 }), card.ref);
  const m = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * k, (y1 - y0) * k), mat);
  m.position.set((x0 + x1) / 2 * k, (y0 + y1) / 2 * k, -d);
  m.renderOrder = 10 + card.inner.length; m.userData = { k, x: m.position.x, y: m.position.y };
  card.group.add(m); card.inner.push(mat);
  return m;
}

// ───────────────────────── 카드 ─────────────────────────
const buildWorld = makeWorld({ THREE, addLayer, inner, DCAM, WIN_W, WIN_H });
function makeCard(P, i, x) {
  const card = { ref: i + 1, x, group: new THREE.Group(), inner: [], P, ry: 0, rx: 0, tick: () => {} };
  card.group.position.x = x;
  const outer = rrPath(new THREE.Shape(), 1.0, 1.4, 0.075); outer.holes.push(rrPath(new THREE.Path(), WIN_W, WIN_H, 0.05));
  const fg = new THREE.ExtrudeGeometry(outer, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 });
  fg.translate(0, 0, -0.026);
  card.group.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: P.frame, metalness: 0.55, roughness: 0.32 })));
  const hole = new THREE.ShapeGeometry(rrPath(new THREE.Shape(), WIN_W, WIN_H, 0.05), 10);
  const mask = new THREE.Mesh(hole, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: card.ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  mask.renderOrder = 1; card.group.add(mask);
  // 뒷면: 날씨 기록(뒤에서 볼 때만 보인다)
  const bt = new THREE.CanvasTexture(makeBack(P)); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8;
  const bgeo = hole.clone(), uv = bgeo.attributes.uv, pp = bgeo.attributes.position;
  for (let n = 0; n < uv.count; n++) uv.setXY(n, 0.5 - pp.getX(n) / WIN_W, pp.getY(n) / WIN_H + 0.5);
  const back = new THREE.Mesh(bgeo, new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide })); back.position.z = -0.012; card.group.add(back);
  buildWorld(card, P);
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

// ───────────────────────── 조작 ─────────────────────────
const st = { focus: -1, dive: 0, flip: false, px: 0, py: 0, pose: null };
const $ = id => document.getElementById(id);
const btnIn = $('in'), btnFlip = $('flip'), btnAll = $('all'), wBox = $('weather'), sBox = $('sky'), busy = $('busy');
const cam = { x: 0, z: 6, yaw: 0, pitch: 0 };
let cards = [], weather = null, ticket = 0;
const sync = () => {
  btnIn.classList.toggle('on', st.dive > 0.5); btnIn.textContent = st.dive > 0.5 ? '밖으로 나오기' : '안으로 들어가기';
  btnFlip.classList.toggle('on', st.flip); btnAll.classList.toggle('on', st.focus < 0);
  for (const b of sBox.querySelectorAll('button')) b.classList.toggle('on', Number(b.dataset.i) === st.focus);
  document.body.classList.toggle('focused', st.focus >= 0);
};
// 누른 자리 아래의 카드(카메라에서 카드 면까지 쏜 자리)
const under = () => {
  const th = Math.tan(camera.fov / 2 * Math.PI / 180), wx = cam.x + st.px * th * camera.aspect * cam.z;
  let best = -1, bd = 0.6; cards.forEach((c, i) => { const dd = Math.abs(c.x - wx); if (dd < bd) { bd = dd; best = i; } });
  return best;
};
// 터치 첫 탭에는 pointermove가 없을 수 있어 클릭 좌표도 직접 읽는다.
const point = e => { if (!innerWidth || !innerHeight) return; st.px = e.clientX / innerWidth * 2 - 1; st.py = -(e.clientY / innerHeight * 2 - 1); };
addEventListener('pointermove', point);
canvas.addEventListener('click', e => { point(e); if (st.dive > 0.05) st.dive = 0; else if (st.focus >= 0) st.focus = -1; else st.focus = under(); sync(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (st.focus < 0) { const u = under(); if (u < 0) return; st.focus = u; } if (st.flip) return; st.dive = clamp(st.dive - e.deltaY * 0.0011); sync(); }, { passive: false });
btnIn.addEventListener('click', () => { if (st.focus < 0) st.focus = 1; st.flip = false; st.dive = st.dive > 0.5 ? 0 : 1; sync(); });
btnFlip.addEventListener('click', () => { st.flip = !st.flip; st.dive = 0; sync(); });
btnAll.addEventListener('click', () => { st.focus = -1; st.dive = 0; st.flip = false; sync(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { st.focus = -1; st.dive = 0; st.flip = false; sync(); } });
// 11/13 대표: 휴대폰 배경화면 저장 — 보고 있는 하늘(없으면 첫 하늘)의 카드를 정면 평면 그림으로 크게 그려 세로 화면 그림으로
const wallOf = i => { if (!weather) return null; const s = SKIES[Math.max(0, i)] ?? SKIES[0], face = flatCard(weather.id, s.id, { width: 1302 }); return face && makeWallpaper(face, { title: `${weather.ko} · ${palette(weather, s).skyName}`, sub: '날씨 그림 예시 · 나란히 다이어리' }); };
$('wall')?.addEventListener('click', () => { const cv = wallOf(st.focus); if (cv) saveWallpaper(cv, `나란히-다이어리-weather-${weather.id}-${(SKIES[Math.max(0, st.focus)] ?? SKIES[0]).id}`); });
window.__wall = i => wallOf(i)?.toDataURL('image/jpeg', 0.92) ?? null;   // 확인 · 영상용

// ───────────────────────── 날씨 · 하늘 고르기 ─────────────────────────
for (const w of WEATHERS) { const b = document.createElement('button'); b.dataset.id = w.id; b.innerHTML = `<b>${w.no}</b>${w.ko}`; wBox.append(b); }
{ const s = document.createElement('span'); s.className = 'sep'; s.textContent = '하늘'; sBox.append(s); }
SKIES.forEach((s, i) => { const b = document.createElement('button'); b.dataset.i = i; b.textContent = s.ko; sBox.append(b); });
wBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setWeather(b.dataset.id); });
sBox.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = Number(b.dataset.i); st.focus = st.focus === i ? -1 : i; st.dive = 0; sync(); });
const fontsReady = Promise.all(['400 20px Pretendard', '700 20px Pretendard', '900 20px Pretendard'].map(f => document.fonts.load(f))).catch(() => {});
async function setWeather(id) {
  const w = WEATHERS.find(x => x.id === id) || WEATHERS[0], my = ++ticket;
  busy.hidden = false; st.focus = -1; st.dive = 0; st.flip = false; sync();
  await fontsReady;
  if (my !== ticket) return;
  cards.forEach(dropCard); cards = []; weather = w;
  for (const b of wBox.querySelectorAll('button')) b.classList.toggle('on', b.dataset.id === w.id);
  const pals = SKIES.map(s => palette(w, s));
  sBox.querySelectorAll('button').forEach((b, i) => { b.textContent = pals[i].skyName; });
  $('title').textContent = `날씨 그림 예시 ${w.no} · ${w.ko} — 하늘 넷`;
  $('hint').textContent = '실제 여행 관측 아님 · 카드 속 날짜·장소·수치는 가상 예시 · 누르면 크게, 휠로 카드 안으로';
  document.title = `날씨 그림 예시 — ${w.ko}`;
  try { const nq = new URLSearchParams(location.search); nq.set('w', w.id); nq.delete('sky'); history.replaceState(null, '', `?${nq}`); } catch { /* 주소 바꾸기 실패는 무시 */ }   // 돌아갈 곳(from · trip)은 남긴다
  await Promise.race([new Promise(r => requestAnimationFrame(() => r())), new Promise(r => setTimeout(r, 60))]);   // "그리는 중" 을 먼저 보이게
  for (let i = 0; i < pals.length; i++) {
    await new Promise(r => { const mc = new MessageChannel(); mc.port1.onmessage = () => r(); mc.port2.postMessage(0); });   // 카드 사이 쉼(가려진 창에서도 멈추지 않게)
    if (my !== ticket) return;
    cards.push(makeCard(pals[i], i, (i - (pals.length - 1) / 2) * GAP));
  }
  busy.hidden = true;
  return true;                                                               // 끝까지 그렸을 때만 true(도중에 다른 날씨를 고르면 undefined)
}

function resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }   // 가려진 창(크기 0)은 건너뛴다
addEventListener('resize', resize); resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000), t = now / 1000, k = 1 - Math.exp(-dt * 6); last = now;
  if (!Number.isFinite(cam.x + cam.z + cam.yaw + cam.pitch)) Object.assign(cam, { x: 0, z: 6, yaw: 0, pitch: 0 });   // 창 크기 0 에서 깨진 값 되돌리기
  if (innerWidth && camera.aspect !== innerWidth / innerHeight) resize();
  const th = Math.tan(FOV / 2 * Math.PI / 180), fit = Math.max(1.95 / (2 * th), SPAN / (2 * th * camera.aspect));
  const f = cards[st.focus] ? st.focus : -1, dive = f >= 0 ? st.dive : 0, calm = 1 - smooth(0, 0.3, dive), ins = smooth(0.8, 1, dive);
  cam.x += ((f >= 0 ? cards[f].x : 0) - cam.x) * k;
  cam.z += ((f >= 0 ? mix(Math.min(3.05, fit), -0.2, dive) : fit) - cam.z) * k;
  cam.yaw += (-st.px * 0.3 * ins - cam.yaw) * k; cam.pitch += (st.py * 0.2 * ins - cam.pitch) * k;
  const fov = mix(FOV, 60, smooth(0.3, 1, clamp((3.05 - cam.z) / 3.25)));
  if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.position.set(cam.x, 0.02 * ins, cam.z); camera.rotation.set(cam.pitch, cam.yaw, 0);
  cards.forEach((c, i) => {
    const ty = ((st.pose ? st.pose.yaw : st.px * 0.5 + Math.sin(t * 0.6 + i * 1.7) * 0.18) * calm) + (st.flip && (f < 0 || f === i) ? Math.PI : 0);
    const tx = (st.pose ? st.pose.pitch : -st.py * 0.3 + Math.sin(t * 0.45 + i) * 0.05) * calm;
    c.ry += (ty - c.ry) * k; c.rx += (tx - c.rx) * k;
    c.group.rotation.set(c.rx, c.ry, 0);
    c.tick(t, i);
    const fn = (f === i && cam.z < 0.3) ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc;   // 창을 지나 안으로 들어가면 창 밖 자르기를 끈다
    for (const m of c.inner) m.stencilFunc = fn;
  });
  renderer.render(scene, camera);
}
const loop = now => { frame(now); requestAnimationFrame(loop); };
requestAnimationFrame(loop);

const q = new URLSearchParams(location.search);
// 앱에서 들어왔으면 돌아갈 곳: 일기(?from=diary&trip=G1) · 수집함(?from=collect). 주소 글자는 정해진 모양만 받는다
{ const trip = q.get('trip'), back = $('back');
  if (q.get('from') === 'diary' && /^[A-Z]\d$/.test(trip ?? '')) { back.href = `../../index.html?diary=${trip}`; back.textContent = '← 일기로 돌아가기'; back.hidden = false; }
  else if (q.get('from') === 'collect') { back.href = '../../collect.html?kind=weather'; back.textContent = '← 수집함으로'; back.hidden = false; } }
setWeather(q.get('w') || 'clear').then(done => { if (!done) return; const si = SKIES.findIndex(s => s.id === q.get('sky')); if (si >= 0) { st.focus = si; sync(); } });

// 확인용(창이 가려져 화면 갱신이 멈췄을 때 step 으로 손으로 돌린다). 안에 들어간 채로 focus 를 바꾸지 말 것(먼저 dive(0))
window.__wc = {
  weather: setWeather, focus: i => { st.focus = i; sync(); }, dive: v => { st.dive = clamp(v); sync(); }, flip: b => { st.flip = !!b; sync(); },
  pose: (yaw, pitch = 0) => { st.pose = { yaw, pitch }; }, free: () => { st.pose = null; },
  step: (n = 60) => { for (let i = 0; i < n; i++) { last = performance.now() - 33; frame(performance.now()); } },
  get ready() { return busy.hidden && cards.length === SKIES.length; }, get weatherId() { return weather?.id; },
};
