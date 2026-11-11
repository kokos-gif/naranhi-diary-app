// 안쪽 깊이 카드 시험: 카드 앞면이 "창"이고, 그 안에 깊이가 다른 풍경 판들이 들어 있다.
// 카드를 기울이면 안쪽 풍경이 따로 움직이고, 확대하면 창을 지나 안으로 들어간다. 그림은 전부 코드(Canvas 2D).
// 원리: 창 모양을 스텐실에 찍고, 안쪽 판들은 그 자리에만 그린다.
import * as THREE from '../../vendor/three.module.js';
import { setMode } from '../city-card/draw.js';
import { routeBack } from '../city-card/draw-more.js';
import { makeWorld } from './world.js';

const TAU = Math.PI * 2, FOV = 30, DCAM = 2.6, HOR = -0.1;      // DCAM: 크게 볼 때 카메라 거리, HOR: 수평선 높이
const WIN_W = 0.93, WIN_H = 1.33;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const PAL = [
  { name: '해돋이 바다', frame: 0xeceaf4, title: '#ffffff', sub: '#fff1c9',
    sky: [[0, '#2b1680'], [0.35, '#a11fd0'], [0.62, '#ff4f9a'], [0.86, '#ff9a3d'], [1, '#ffd98a']],
    orb: { x: 0.13, y: 0.2, r: 0.19, color: '#fffbe8', g0: 'rgba(255,244,190,0.85)', g1: 'rgba(255,170,90,0)' },
    band: '#fff0c0', cloud: '#ffd9cc', haze: ['#ffb3c7', '#ff7fb5'], rim: '#ffffff', tree: '#6a23a8', side: ['#8a2fc2', '#4b1790'], win: '#ffd98a',
    bridge: '#ff3d7f', lhA: '#fff6ee', lhB: '#ff3d7f', boat: '#3a1670', hull: ['#fff6ee', '#ff3d7f', '#3a1670'],
    far: ['#ffe1cc', '#ff86ad'], mid: ['#d24fd6', '#7427ad'], land: '#4a1a8a', lights: ['#fff3b0', '#ffd0e8', '#b8f4ff'],
    wave: [['#3fe0d8', '#1aa7c9'], ['#22b4dc', '#1877c9'], ['#2478d6', '#2545ad'], ['#2a47b8', '#231d7d']], crest: '#d8fff6', dust: 0xfff2c0,
    back: { paper: '#f3ead6', ink: '#27324a' } },
  { name: '밤바다', night: true, frame: 0x2a2f45, title: '#ffe9a8', sub: '#bfe9ff',
    sky: [[0, '#04051a'], [0.45, '#0c1546'], [0.8, '#173a78'], [1, '#2b8aa0']],
    orb: { x: -0.2, y: 0.33, r: 0.13, color: '#f6f2d6', g0: 'rgba(200,225,255,0.55)', g1: 'rgba(120,170,255,0)' },
    band: '#7fe9ff', cloud: '#22327c', haze: ['#2f479a', '#1a2a66'], rim: '#8fc4ff', tree: '#0a0f30', side: ['#101848', '#080c28'], win: '#ffe66b',
    bridge: '#4f7dff', lhA: '#c9d3ff', lhB: '#ff5fa8', boat: '#05081c', hull: ['#1b2360', '#5fe6ff', '#05081c'],
    far: ['#3a56a8', '#1c2a66'], mid: ['#1a2460', '#0e143c'], land: '#080b24', lights: ['#ff5fa8', '#5fe6ff', '#ffe66b'],
    wave: [['#15407e', '#0f2c60'], ['#103068', '#0b214f'], ['#0c2456', '#08183e'], ['#0a1b48', '#050d2a']], crest: '#6fe9ff', dust: 0xbfe9ff,
    back: { paper: '#0d0e13', ink: '#c9cddd', dark: true } },
];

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
const buildWorld = makeWorld({ THREE, addLayer, tex, inner, DCAM, HOR, WIN_W, WIN_H });   // 안쪽 풍경과 유리 면 인쇄는 world.js
function makeCard(P, i, x) {
  const card = { ref: i + 1, x, group: new THREE.Group(), inner: [], waves: [], P, ry: 0, rx: 0 };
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
  // 뒷면: 원래 시안의 경로 지도를 그대로 쓴다(뒤에서 볼 때만 보인다)
  setMode('color');
  const bt = new THREE.CanvasTexture(routeBack(P.back)()); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8;
  const bgeo = hole.clone(), uv = bgeo.attributes.uv, pp = bgeo.attributes.position;
  for (let n = 0; n < uv.count; n++) uv.setXY(n, 0.5 - pp.getX(n) / WIN_W, pp.getY(n) / WIN_H + 0.5);
  const back = new THREE.Mesh(bgeo, new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide })); back.position.z = -0.012; card.group.add(back);
  buildWorld(card, P);
  scene.add(card.group);
  return card;
}
const cards = PAL.map((P, i) => makeCard(P, i, i ? 0.68 : -0.68));

// ───────────────────────── 조작 ─────────────────────────
const st = { focus: -1, dive: 0, flip: false, px: 0, py: 0, pose: null };
const btnIn = document.getElementById('in'), btnFlip = document.getElementById('flip');
const sync = () => { btnIn.classList.toggle('on', st.dive > 0.5); btnIn.textContent = st.dive > 0.5 ? '밖으로 나오기' : '안으로 들어가기'; btnFlip.classList.toggle('on', st.flip); };
const side = () => (st.px < 0 ? 0 : 1);
addEventListener('pointermove', e => { st.px = e.clientX / innerWidth * 2 - 1; st.py = -(e.clientY / innerHeight * 2 - 1); });
canvas.addEventListener('click', () => { if (st.dive > 0.05) st.dive = 0; else st.focus = st.focus < 0 ? side() : -1; sync(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (st.focus < 0) st.focus = side(); if (st.flip) return; st.dive = clamp(st.dive - e.deltaY * 0.0011); sync(); }, { passive: false });
btnIn.addEventListener('click', () => { if (st.focus < 0) st.focus = 0; st.flip = false; st.dive = st.dive > 0.5 ? 0 : 1; sync(); });
btnFlip.addEventListener('click', () => { st.flip = !st.flip; st.dive = 0; sync(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { st.focus = -1; st.dive = 0; st.flip = false; sync(); } });
window.__c3d = { focus: i => { st.focus = i; sync(); }, dive: v => { st.dive = clamp(v); sync(); }, flip: b => { st.flip = !!b; sync(); }, pose: (yaw, pitch = 0) => { st.pose = { yaw, pitch }; }, free: () => { st.pose = null; } };

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const cam = { x: 0, z: 6, yaw: 0, pitch: 0 };let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000), t = now / 1000, k = 1 - Math.exp(-dt * 6); last = now;
  const th = Math.tan(FOV / 2 * Math.PI / 180), fit = Math.max(1.95 / (2 * th), 2.75 / (2 * th * camera.aspect));
  const f = st.focus, dive = f >= 0 ? st.dive : 0, calm = 1 - smooth(0, 0.3, dive), ins = smooth(0.8, 1, dive);
  cam.x += ((f >= 0 ? cards[f].x : 0) - cam.x) * k;
  cam.z += ((f >= 0 ? mix(Math.min(3.05, fit), -0.2, dive) : fit) - cam.z) * k;
  cam.yaw += (-st.px * 0.3 * ins - cam.yaw) * k; cam.pitch += (st.py * 0.2 * ins - cam.pitch) * k;
  const fov = mix(FOV, 60, smooth(0.3, 1, clamp((3.05 - cam.z) / 3.25)));    // 안으로 들어가면 시야를 넓혀 풍경이 한눈에 보이게
  if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.position.set(cam.x, 0.02 * ins, cam.z); camera.rotation.set(cam.pitch, cam.yaw, 0);
  cards.forEach((c, i) => {
    const ty = ((st.pose ? st.pose.yaw : st.px * 0.6 + Math.sin(t * 0.6 + i * 1.7) * 0.2) * calm) + (st.flip && (f < 0 || f === i) ? Math.PI : 0);
    const tx = (st.pose ? st.pose.pitch : -st.py * 0.3 + Math.sin(t * 0.45 + i) * 0.05) * calm;
    c.ry += (ty - c.ry) * k; c.rx += (tx - c.rx) * k;
    c.group.rotation.set(c.rx, c.ry, 0);
    c.waves.forEach((w, j) => { w.position.x = w.userData.x + Math.sin(t * 0.5 + j * 1.3) * 0.035 * w.userData.k; });
    c.sheen.position.x = -Math.sin(c.ry) * 1.3;
    c.dust.position.y = Math.sin(t * 0.25 + i) * 0.03;
    c.wheel.rotation.z = -t * 0.12;                                           // 대관람차가 천천히 돈다
    c.lamp.material.opacity = 0.55 + 0.45 * Math.sin(t * 1.6 + i);           // 등대 불빛
    c.boat.position.y = c.boat.userData.y + Math.sin(t * 1.1 + i) * 0.006; c.boat.rotation.z = Math.sin(t * 0.9 + i) * 0.035;
    c.near.position.x = c.near.userData.x + Math.sin(t * 0.3 + i) * 0.04;
    // 카메라가 창을 지나 안으로 들어가면 창 밖 자르기를 끈다
    const fn = (f === i && cam.z < 0.3) ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc;
    for (const m of c.inner) m.stencilFunc = fn;
  });
  renderer.render(scene, camera);
}
const loop = now => { frame(now); requestAnimationFrame(loop); };
requestAnimationFrame(loop);
// 확인용: 창이 가려져 화면 갱신이 멈췄을 때 손으로 n 번 돌린다
window.__c3d.step = (n = 60) => { for (let i = 0; i < n; i++) { last = performance.now() - 33; frame(performance.now()); } };
