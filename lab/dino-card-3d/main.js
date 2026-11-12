// 공룡 카드 시험: 지역 카드(lab/city-card-3d)의 무대를 그대로 가져와 풍경과 인쇄만 바꿨다.
// 카드 앞면이 "창"이고 그 안에 깊이가 다른 판들이 있다. 공룡 그림만 GPT CLI 로 다시 그린 것이고 나머지는 코드로 그린다.
import * as THREE from '../../vendor/three.module.js';
import { makeWorld } from './world.js';

const TAU = Math.PI * 2, FOV = 30, DCAM = 2.6, HOR = -0.1;      // DCAM: 크게 볼 때 카메라 거리, HOR: 수평선 높이
const WIN_W = 0.93, WIN_H = 1.33;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// 공룡 카드 2종. 색 계열은 지역 카드(해돋이 바다 · 밤바다)와 같은 줄기다.
const PAL = [
  { art: 'trex', spr: { s: 1.13, x: -0.01 }, no: 5, ko: '티라노사우루스', ko2: ['티라노', '사우루스'], en: 'TYRANNOSAURUS', code: 'TRX', tag: '백악기 후기 · 큰 머리와 작은 앞발', ring: 'TYRANNO·DINO BOOK·REX·',
    frame: 0xeceaf4, title: '#ffffff', sub: '#fff1c9', dust: 0xfff2c0,
    sky: [[0, '#2b1680'], [0.35, '#a11fd0'], [0.62, '#ff4f9a'], [0.86, '#ff9a3d'], [1, '#ffd98a']],
    orb: { x: 0.22, y: 0.24, r: 0.15, color: '#fffbe8', g0: 'rgba(255,244,190,0.85)', g1: 'rgba(255,170,90,0)' },
    band: '#fff0c0', cloud: '#ffd9cc', far: ['#b455cc', '#6a2aa8'], rim: '#ffd0f0', lava: '#fff0a0', lava2: '#ff7a3d', smoke: '#ffe3d6',
    hill: ['#e964b4', '#8d2fb8'], mid: ['#8434c8', '#4b1790'], palm: '#3a1670', ground: ['#ffc27a', '#ff7f5a'], path: '#fff0c8', fern: ['#1fc7a0', '#0f8f8a'],
    back: { paper: '#f3ead6', ink: '#27324a' } },
  { art: 'trike', no: 3, ko: '트리케라톱스', ko2: ['트리케라', '톱스'], en: 'TRICERATOPS', code: 'TRC', tag: '백악기 후기 · 뿔 셋과 큰 프릴', ring: 'TRICERA·DINO BOOK·TOPS·', night: true,
    frame: 0x2a2f45, title: '#ffe9a8', sub: '#bfe9ff', dust: 0xd8ff9a,
    sky: [[0, '#04051a'], [0.45, '#0c1546'], [0.8, '#173a78'], [1, '#2b8aa0']],
    orb: { x: 0.24, y: 0.38, r: 0.12, color: '#f6f2d6', g0: 'rgba(200,225,255,0.55)', g1: 'rgba(120,170,255,0)' },
    band: '#7fe9ff', cloud: '#22327c', far: ['#2c469a', '#131c52'], rim: '#8fc4ff', lava: '#ffd0e6', lava2: '#ff3f8f', smoke: '#3a4c9a',
    hill: ['#1e2f78', '#0f1746'], mid: ['#121a50', '#0a0f30'], palm: '#060920', ground: ['#22357e', '#0c1440'], path: '#5f86e0', fern: ['#0f7f96', '#0a4a66'],
    back: { paper: '#0d0e13', ink: '#c9cddd' } },
];

// 나머지 4종: 낮(티라노) · 밤(트리케라톱스) 색을 바탕으로 하늘 · 산 · 땅 · 풀 색만 바꾼다
const [DAY, NIGHT] = PAL;
PAL.push(
  { ...DAY, art: 'raptor', spr: { s: 0.86 }, no: 1, ko: '랩터', ko2: ['랩터'], en: 'VELOCIRAPTOR', code: 'RPT', tag: '백악기 후기 · 작고 빠른 달리기 선수', ring: 'RAPTOR·DINO BOOK·VELOCI·',
    sky: [[0, '#0b3b8f'], [0.4, '#1f8fd6'], [0.7, '#5fe0c8'], [0.9, '#ffe28a'], [1, '#ffb36b']], far: ['#3f7fd8', '#2a4fb0'], rim: '#d8f4ff', hill: ['#3fc7b0', '#1f7fa0'], mid: ['#1f8f9a', '#135a80'], palm: '#0e3a66',
    ground: ['#ffd98a', '#ff9a5a'], fern: ['#ff6fa8', '#d8408a'], cloud: '#eafcff', band: '#ffffff', smoke: '#eafcff' },
  { ...DAY, art: 'para', no: 2, ko: '파라사우롤로푸스', ko2: ['파라사우', '롤로푸스'], en: 'PARASAUROLOPHUS', code: 'PRS', tag: '백악기 후기 · 머리 뒤로 뻗은 긴 볏', ring: 'PARA·DINO BOOK·SAUROLOPHUS·',
    sky: [[0, '#5a1fb0'], [0.4, '#ff5fa8'], [0.7, '#ffb36b'], [1, '#fff0a8']], far: ['#ff8fb8', '#c04fa8'], hill: ['#ffb36b', '#e0607a'], mid: ['#c8408a', '#7a2a90'], palm: '#4a1a70',
    ground: ['#8fe0a8', '#2fa888'], path: '#eaffd0', fern: ['#1f9f80', '#0f6f6a'] },
  { ...NIGHT, art: 'stego', no: 4, ko: '스테고사우루스', ko2: ['스테고', '사우루스'], en: 'STEGOSAURUS', code: 'STG', tag: '쥐라기 후기 · 등의 골판과 꼬리 가시', ring: 'STEGO·DINO BOOK·SAURUS·', period: 'LATE JURASSIC',
    sky: [[0, '#12063a'], [0.45, '#3a1280'], [0.8, '#8a2fb0'], [1, '#ff6fa8']], far: ['#5a2fa8', '#2a1260'], rim: '#ffb0e0', hill: ['#3a1a80', '#1c0c4a'], mid: ['#22104f', '#120830'],
    ground: ['#3a2a90', '#160c44'], path: '#b08fff', fern: ['#c03f9a', '#6a1f70'], band: '#ffb0e0', cloud: '#3a1f80', smoke: '#5a3fa8' },
  { ...NIGHT, art: 'bronto', spr: { s: 1.18, x: 0.01 }, no: 6, ko: '아파토사우루스', ko2: ['아파토', '사우루스'], en: 'APATOSAURUS', code: 'APT', tag: '쥐라기 후기 · 긴 목과 긴 꼬리', ring: 'APATO·DINO BOOK·SAURUS·', period: 'LATE JURASSIC',
    sky: [[0, '#02101a'], [0.45, '#06304a'], [0.8, '#0f6a6a'], [1, '#5fe0a8']], far: ['#1f6a7a', '#0c2f44'], rim: '#a8ffe0', hill: ['#0f4a5a', '#082a3a'], mid: ['#0a2f3a', '#051820'], palm: '#031018',
    ground: ['#14505a', '#06202a'], path: '#5fe0c8', fern: ['#1fa888', '#0c5a5a'], band: '#a8ffe0', cloud: '#0f3f5a', smoke: '#1f5a6a', lava: '#fff0a0', lava2: '#ffb347' },
);

// GPT CLI 가 다시 그린 공룡 그림(흰 바탕)에서 바탕을 떼어 내고 흰 스티커 테를 두른다
async function cutout(url, border = 16) {
  const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('그림을 못 읽음: ' + url)); img.src = url; });
  const w = img.naturalWidth, h = img.naturalHeight, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
  const im = ctx.getImageData(0, 0, w, h), d = im.data, bg = new Uint8Array(w * h), st = [];
  const light = (i, t) => d[i * 4] > t && d[i * 4 + 1] > t && d[i * 4 + 2] > t;
  const push = i => { if (!bg[i] && light(i, 228)) { bg[i] = 1; st.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (st.length) { const i = st.pop(), x = i % w; if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < w * (h - 1)) push(i + w); }
  for (let pass = 0; pass < 2; pass++) {                            // 가장자리의 밝은 번짐을 걷어 낸다
    const add = [];
    for (let i = 0; i < w * h; i++) if (!bg[i] && light(i, 150)) { const x = i % w; if ((x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (i >= w && bg[i - w]) || (i < w * (h - 1) && bg[i + w])) add.push(i); }
    for (const i of add) bg[i] = 1;
  }
  for (let i = 0; i < w * h; i++) if (bg[i]) d[i * 4 + 3] = 0;
  ctx.putImageData(im, 0, 0);
  const sil = document.createElement('canvas'); sil.width = w; sil.height = h;
  const sx = sil.getContext('2d'); sx.drawImage(cv, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#ffffff'; sx.fillRect(0, 0, w, h);
  const out = document.createElement('canvas'); out.width = w + border * 2; out.height = h + border * 2;
  const ox = out.getContext('2d');
  for (let a = 0; a < 28; a++) ox.drawImage(sil, border + Math.cos(a / 28 * TAU) * border, border + Math.sin(a / 28 * TAU) * border);
  ox.drawImage(sil, border, border); ox.drawImage(cv, border, border);
  return out;
}
const ART = {};
for (const P of PAL) ART[P.art] = await cutout(`./art/${P.art}.webp`);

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
  if (x1 - x0 > 2.5) ppu *= 0.62;                                     // 넓은 판은 해상도를 낮춘다(6장을 한꺼번에 올려도 버티게)
  const t = tex(Math.round((x1 - x0) * ppu), Math.round((y1 - y0) * ppu), ctx => draw(ctx, x => (x - x0) * ppu, y => (y1 - y) * ppu, v => v * ppu));
  const mat = inner(new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: o.opacity ?? 1 }), card.ref);
  const m = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * k, (y1 - y0) * k), mat);
  m.position.set((x0 + x1) / 2 * k, (y0 + y1) / 2 * k, -d);
  m.renderOrder = 10 + card.inner.length; m.userData = { k, x: m.position.x, y: m.position.y };
  card.group.add(m); card.inner.push(mat);
  return m;
}
// ───────────────────────── 카드 ─────────────────────────
const { buildWorld, drawBack } = makeWorld({ THREE, addLayer, tex, inner, DCAM, HOR, WIN_W, WIN_H, ART });   // 안쪽 풍경과 유리 면 인쇄는 world.js
function makeCard(P, i, x, y) {
  const card = { ref: i + 1, x, group: new THREE.Group(), inner: [], waves: [], P, ry: 0, rx: 0 };
  card.y = y; card.group.position.set(x, y, 0);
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
  const bt = new THREE.CanvasTexture(drawBack(P)); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8;
  const bgeo = hole.clone(), uv = bgeo.attributes.uv, pp = bgeo.attributes.position;
  for (let n = 0; n < uv.count; n++) uv.setXY(n, 0.5 - pp.getX(n) / WIN_W, pp.getY(n) / WIN_H + 0.5);
  const back = new THREE.Mesh(bgeo, new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide })); back.position.z = -0.012; card.group.add(back);
  buildWorld(card, P);
  scene.add(card.group);
  return card;
}
const cards = PAL.map((P, i) => makeCard(P, i, (i % 3 - 1) * 1.14, i < 3 ? 0.76 : -0.76));   // 3장씩 두 줄

// ───────────────────────── 조작 ─────────────────────────
const st = { focus: -1, dive: 0, flip: false, px: 0, py: 0, pose: null };
const btnIn = document.getElementById('in'), btnFlip = document.getElementById('flip');
const sync = () => { btnIn.classList.toggle('on', st.dive > 0.5); btnIn.textContent = st.dive > 0.5 ? '밖으로 나오기' : '안으로 들어가기'; btnFlip.classList.toggle('on', st.flip); };
const side = () => (st.px < -0.33 ? 0 : st.px < 0.33 ? 1 : 2) + (st.py > 0 ? 0 : 3);
addEventListener('pointermove', e => { st.px = e.clientX / innerWidth * 2 - 1; st.py = -(e.clientY / innerHeight * 2 - 1); });
canvas.addEventListener('click', () => { if (st.dive > 0.05) st.dive = 0; else st.focus = st.focus < 0 ? side() : -1; sync(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (st.focus < 0) st.focus = side(); if (st.flip) return; st.dive = clamp(st.dive - e.deltaY * 0.0011); sync(); }, { passive: false });
btnIn.addEventListener('click', () => { if (st.focus < 0) st.focus = 0; st.flip = false; st.dive = st.dive > 0.5 ? 0 : 1; sync(); });
btnFlip.addEventListener('click', () => { st.flip = !st.flip; st.dive = 0; sync(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { st.focus = -1; st.dive = 0; st.flip = false; sync(); } });
window.__c3d = { focus: i => { st.focus = i; sync(); }, dive: v => { st.dive = clamp(v); sync(); }, flip: b => { st.flip = !!b; sync(); }, pose: (yaw, pitch = 0) => { st.pose = { yaw, pitch }; }, free: () => { st.pose = null; } };

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const cam = { x: 0, y: 0, z: 6, yaw: 0, pitch: 0 };let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000), t = now / 1000, k = 1 - Math.exp(-dt * 6); last = now;
  const th = Math.tan(FOV / 2 * Math.PI / 180), fit = Math.max(3.75 / (2 * th), 3.7 / (2 * th * camera.aspect));
  const f = st.focus, dive = f >= 0 ? st.dive : 0, calm = 1 - smooth(0, 0.3, dive), ins = smooth(0.8, 1, dive);
  cam.x += ((f >= 0 ? cards[f].x : 0) - cam.x) * k; cam.y += ((f >= 0 ? cards[f].y : -0.06) - cam.y) * k;
  cam.z += ((f >= 0 ? mix(Math.min(3.05, fit), -0.2, dive) : fit) - cam.z) * k;
  cam.yaw += (-st.px * 0.3 * ins - cam.yaw) * k; cam.pitch += (st.py * 0.2 * ins - cam.pitch) * k;
  const fov = mix(FOV, 60, smooth(0.3, 1, clamp((3.05 - cam.z) / 3.25)));    // 안으로 들어가면 시야를 넓혀 풍경이 한눈에 보이게
  if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.position.set(cam.x, cam.y + 0.02 * ins, cam.z); camera.rotation.set(cam.pitch, cam.yaw, 0);
  cards.forEach((c, i) => {
    const ty = ((st.pose ? st.pose.yaw : st.px * 0.6 + Math.sin(t * 0.6 + i * 1.7) * 0.2) * calm) + (st.flip && (f < 0 || f === i) ? Math.PI : 0);
    const tx = (st.pose ? st.pose.pitch : -st.py * 0.3 + Math.sin(t * 0.45 + i) * 0.05) * calm;
    c.ry += (ty - c.ry) * k; c.rx += (tx - c.rx) * k;
    c.group.rotation.set(c.rx, c.ry, 0);
    c.sheen.position.x = -Math.sin(c.ry) * 1.3;
    c.tick?.(t, i);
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
window.__c3d.info = () => ({ cam: { ...cam }, pos: camera.position.toArray(), fov: camera.fov, cards: cards.map(c => [c.x, c.y, c.group.children.length]), render: { ...renderer.info.render }, memory: { ...renderer.info.memory } });
