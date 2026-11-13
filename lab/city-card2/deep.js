// 3D 카드(최상위 등급): 카드 앞면이 "창"이고, 그 안에 깊이가 다른 풍경 판들이 들어 있다.
// 카드를 기울이면 안쪽 풍경이 따로 움직이고, 확대하면 창을 지나 안으로 들어간다. 그림은 전부 코드(Canvas 2D).
// 바탕은 lab/city-card-3d/main.js(앞 세션 시험작, 고치지 않음). 여기서는 도시를 고를 수 있게 했고, 뒷면은 도시별 경로 지도(back.js)를 쓴다.
// 원리: 창 모양을 스텐실에 찍고, 안쪽 판들은 그 자리에만 그린다.
import * as THREE from '../../vendor/three.module.js';
import { setMode } from './draw.js';
import { makeRouteBack, makePendingBack } from './back.js';
import { CITIES } from './cities.js';
import { makeWorld } from './deep-world.js';
import { DEEP } from './deep-cities.js';
import { demoLegs, journeyOf } from './trip.js';
import { makeWallpaper, saveWallpaper } from '../../src/wallpaper.js';   // 11/13: 휴대폰 배경화면 저장

const FOV = 30, DCAM = 2.6, WIN_W = 0.93, WIN_H = 1.33;                     // DCAM: 크게 볼 때 카메라 거리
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
function tex(cw, ch, draw) {
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d'); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  draw(ctx);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// 창 안쪽에만 그려지는 재질
const inner = (mat, ref) => Object.assign(mat, { stencilWrite: true, stencilRef: ref, stencilFunc: THREE.EqualStencilFunc,
  stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp, depthTest: false, depthWrite: false });

// 깊이 d 에 판 하나를 놓는다. ext = [x0, x1, y0, y1] 는 "크게 볼 때 카드 위에서 보이는 자리"(카드 좌표)이고,
// 멀리 있는 판은 원근으로 작아 보이므로 그만큼 크게 만든다.
function addLayer(card, d, ext, ppu, draw, o = {}) {
  const [x0, x1, y0, y1] = ext, k = (DCAM + d) / DCAM;
  const t = tex(Math.round((x1 - x0) * ppu), Math.round((y1 - y0) * ppu), ctx => draw(ctx, x => (x - x0) * ppu, y => (y1 - y) * ppu, v => v * ppu));
  const mat = inner(new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: o.opacity ?? 1 }), card.ref);
  const m = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * k, (y1 - y0) * k), mat);
  m.position.set((x0 + x1) / 2 * k, (y0 + y1) / 2 * k, -d);
  m.renderOrder = 10 + card.inner.length; m.userData = { k, x: m.position.x, y: m.position.y };
  card.group.add(m); card.inner.push(mat);
  return m;
}

// ───────────────────────── 카드 ─────────────────────────
const buildWorld = makeWorld({ THREE, addLayer, inner, DCAM, WIN_W, WIN_H });   // 안쪽 풍경과 유리 면 인쇄는 deep-world.js · deep-cities.js
function makeCard(city, P, i, x, routeBack) {
  const card = { ref: i + 1, x, group: new THREE.Group(), inner: [], P, ry: 0, rx: 0, tick: () => {} };
  card.group.position.x = x;
  // 테두리(두께가 있는 틀)
  const outer = rrPath(new THREE.Shape(), 1.0, 1.4, 0.075); outer.holes.push(rrPath(new THREE.Path(), WIN_W, WIN_H, 0.05));
  const fg = new THREE.ExtrudeGeometry(outer, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 });
  fg.translate(0, 0, -0.026);
  card.group.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: P.frame, metalness: 0.55, roughness: 0.32 })));
  // 창: 색은 안 칠하고 스텐실에만 찍는다
  const hole = new THREE.ShapeGeometry(rrPath(new THREE.Shape(), WIN_W, WIN_H, 0.05), 10);
  const mask = new THREE.Mesh(hole, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: card.ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  mask.renderOrder = 1; card.group.add(mask);
  // 뒷면: 도시별 경로 지도(뒤에서 볼 때만 보인다)
  setMode('color');
  const bt = new THREE.CanvasTexture(routeBack(P.back)()); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8;
  const bgeo = hole.clone(), uv = bgeo.attributes.uv, pp = bgeo.attributes.position;
  for (let n = 0; n < uv.count; n++) uv.setXY(n, 0.5 - pp.getX(n) / WIN_W, pp.getY(n) / WIN_H + 0.5);
  const back = new THREE.Mesh(bgeo, new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide })); back.position.z = -0.012; card.group.add(back);
  buildWorld(card, P, city, DEEP[city.id]);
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
const btnIn = document.getElementById('in'), btnFlip = document.getElementById('flip'), cityBox = document.getElementById('city'), listLink = document.getElementById('list');
const btnSrc = document.getElementById('backsrc');
let backMode = new URLSearchParams(location.search).get('back') === 'trip' ? 'trip' : 'road';   // trip = 여정 기록으로 그린 뒷면(시연용 가상 기록)
const sync = () => { btnIn.classList.toggle('on', st.dive > 0.5); btnIn.textContent = st.dive > 0.5 ? '밖으로 나오기' : '안으로 들어가기'; btnFlip.classList.toggle('on', st.flip); btnSrc.classList.toggle('on', backMode === 'trip'); };
btnSrc.addEventListener('click', async () => { backMode = backMode === 'trip' ? 'road' : 'trip'; await setCity(city.id); if (st.focus < 0) st.focus = 0; st.flip = true; sync(); });
const side = () => (st.px < 0 ? 0 : 1);
// 터치 첫 탭에는 pointermove가 없을 수 있어 클릭 좌표도 직접 읽는다.
const point = e => { if (!innerWidth || !innerHeight) return; st.px = e.clientX / innerWidth * 2 - 1; st.py = -(e.clientY / innerHeight * 2 - 1); };
addEventListener('pointermove', point);
canvas.addEventListener('click', e => { point(e); if (st.dive > 0.05) st.dive = 0; else st.focus = st.focus < 0 ? side() : -1; sync(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (st.focus < 0) st.focus = side(); if (st.flip) return; st.dive = clamp(st.dive - e.deltaY * 0.0011); sync(); }, { passive: false });
btnIn.addEventListener('click', () => { if (st.focus < 0) st.focus = 0; st.flip = false; st.dive = st.dive > 0.5 ? 0 : 1; sync(); });
btnFlip.addEventListener('click', () => { st.flip = !st.flip; st.dive = 0; sync(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { st.focus = -1; st.dive = 0; st.flip = false; sync(); } });

// ───────────────────────── 도시 바꾸기 ─────────────────────────
for (const [i, ct] of CITIES.entries()) {
  if (ct.kind === 'spot' && CITIES[i - 1]?.kind !== 'spot') { const s = document.createElement('span'); s.className = 'sep'; s.textContent = '관광지'; cityBox.append(s); }
  const b = document.createElement('button');
  b.dataset.id = ct.id; b.innerHTML = `<b>${ct.no}</b>${ct.ko}`;
  cityBox.append(b);
}
cityBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setCity(b.dataset.id); });
let cards = [], city = null, loadTicket = 0;
async function setCity(id) {
  const next = CITIES.find(ct => ct.id === id) || CITIES[0], ticket = ++loadTicket;
  const [{ ROUTE }, { BASE }] = next.noMap ? [{ ROUTE: null }, { BASE: null }]
    : await Promise.all([import(`./route-seoul-${next.id}.js`), import(`./basemap-seoul-${next.id}.js`)]);
  if (ticket !== loadTicket) return;
  const routeBack = ROUTE ? makeRouteBack(next, ROUTE, BASE, backMode === 'trip' ? journeyOf(demoLegs(next.id, ROUTE, BASE)) : null) : makePendingBack(next), pals = DEEP[next.id].pals;
  st.focus = -1; st.dive = 0; st.flip = false; sync();
  cards.forEach(dropCard);
  city = next;
  cards = pals.map((P, i) => makeCard(city, P, i, i ? 0.68 : -0.68, routeBack));
  for (const b of cityBox.querySelectorAll('button')) b.classList.toggle('on', b.dataset.id === city.id);
  document.getElementById('title').textContent = `${city.ko} · 3D 카드 (최상위 등급 S)`;
  document.getElementById('hint').textContent = `${pals.map(P => P.name).join(' · ')} — 카드를 누르면 크게 · 휠을 올리면 카드 안으로 들어갑니다`;
  document.title = `3D 카드 — ${city.ko}`;
  const q = `?city=${city.id}${backMode === 'trip' ? '&back=trip' : ''}`;
  listLink.href = `index.html${q}`;
  try { history.replaceState(null, '', q); } catch { /* 주소 바꾸기 실패는 무시 */ }
}
setCity(new URLSearchParams(location.search).get('city') || 'sokcho');

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ───────────────────────── 휴대폰 배경화면(11/13 대표) ─────────────────────────
// 보고 있는 카드(없으면 첫 카드)의 창을 정면에서 크게 다시 찍는다 → src/wallpaper.js 가 세로 화면 그림으로
function cardFace(i) {
  const card = cards[i] ?? cards[0]; if (!card) return null;
  const W = 1302, H = Math.round(W * WIN_H / WIN_W), keep = { size: renderer.getSize(new THREE.Vector2()), pr: renderer.getPixelRatio(), rx: card.group.rotation.x, ry: card.group.rotation.y };
  const shot = new THREE.PerspectiveCamera(2 * Math.atan(WIN_H / 2 / DCAM) * 180 / Math.PI, WIN_W / WIN_H, 0.01, 60);
  shot.position.set(card.group.position.x, 0, DCAM); shot.lookAt(card.group.position.x, 0, 0);
  card.group.rotation.set(0, 0, 0); card.group.updateMatrixWorld(true);
  for (const m of card.inner) m.stencilFunc = THREE.EqualStencilFunc;
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.render(scene, shot);
  const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').drawImage(renderer.domElement, 0, 0, W, H);
  renderer.setPixelRatio(keep.pr); renderer.setSize(keep.size.x, keep.size.y, false); card.group.rotation.set(keep.rx, keep.ry, 0);
  return out;
}
const wallOf = i => { const k = cards[i] ? i : 0, face = cardFace(k); return face && makeWallpaper(face, { title: city.ko, sub: `${cards[k].P.name} · 나란히 다이어리` }); };
document.getElementById('wall')?.addEventListener('click', () => { const i = st.focus >= 0 ? st.focus : 0, cv = wallOf(i); if (cv) saveWallpaper(cv, `나란히-다이어리-${city.id}-${i + 1}`); });

const cam = { x: 0, z: 6, yaw: 0, pitch: 0 }; let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000), t = now / 1000, k = 1 - Math.exp(-dt * 6); last = now;
  const th = Math.tan(FOV / 2 * Math.PI / 180), fit = Math.max(1.95 / (2 * th), 2.75 / (2 * th * camera.aspect));
  const f = cards[st.focus] ? st.focus : -1, dive = f >= 0 ? st.dive : 0, calm = 1 - smooth(0, 0.3, dive), ins = smooth(0.8, 1, dive);
  cam.x += ((f >= 0 ? cards[f].x : 0) - cam.x) * k;
  cam.z += ((f >= 0 ? mix(Math.min(3.05, fit), -0.2, dive) : fit) - cam.z) * k;
  cam.yaw += (-st.px * 0.3 * ins - cam.yaw) * k; cam.pitch += (st.py * 0.2 * ins - cam.pitch) * k;
  const fov = mix(FOV, 60, smooth(0.3, 1, clamp((3.05 - cam.z) / 3.25)));   // 안으로 들어가면 시야를 넓혀 풍경이 한눈에 보이게
  if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.position.set(cam.x, 0.02 * ins, cam.z); camera.rotation.set(cam.pitch, cam.yaw, 0);
  cards.forEach((c, i) => {
    const ty = ((st.pose ? st.pose.yaw : st.px * 0.6 + Math.sin(t * 0.6 + i * 1.7) * 0.2) * calm) + (st.flip && (f < 0 || f === i) ? Math.PI : 0);
    const tx = (st.pose ? st.pose.pitch : -st.py * 0.3 + Math.sin(t * 0.45 + i) * 0.05) * calm;
    c.ry += (ty - c.ry) * k; c.rx += (tx - c.rx) * k;
    c.group.rotation.set(c.rx, c.ry, 0);
    c.tick(t, i);                                                           // 파도 · 바퀴 · 불빛 · 배 · 초롱 · 빛 띠 · 홀로그램
    // 카메라가 창을 지나 안으로 들어가면 창 밖 자르기를 끈다
    const fn = (f === i && cam.z < 0.3) ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc;
    for (const m of c.inner) m.stencilFunc = fn;
  });
  renderer.render(scene, camera);
}
const loop = now => { frame(now); requestAnimationFrame(loop); };
requestAnimationFrame(loop);

// 확인용(창이 가려져 화면 갱신이 멈췄을 때 step 으로 손으로 돌린다). 안에 들어간 채로 focus 를 바꾸지 말 것(먼저 dive(0))
window.__c3d = {
  city: setCity, focus: i => { st.focus = i; sync(); }, dive: v => { st.dive = clamp(v); sync(); }, flip: b => { st.flip = !!b; sync(); },
  pose: (yaw, pitch = 0) => { st.pose = { yaw, pitch }; }, free: () => { st.pose = null; },
  step: (n = 60) => { for (let i = 0; i < n; i++) { last = performance.now() - 33; frame(performance.now()); } },
  get cards() { return cards.length; }, get cityId() { return city?.id; },
  wallpaper: (i = 0) => wallOf(i)?.toDataURL('image/jpeg', 0.92) ?? null,   // 확인 · 영상용: 휴대폰 배경화면 그림(데이터 주소)
};
