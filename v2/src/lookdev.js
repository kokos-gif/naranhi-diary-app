// 1단계 룩 기준 장면 (v2, 2026-11-10): 도시 한 구간 + 우리 차 2종 + 빛 + 새 카메라. 규칙은 없다.
// 우리 차가 큰길을 달리고, 차가 다가오는 건물부터 흰 점토 모형에 색이 차오른다(색칠 규칙의 그림만 미리 본다).
// 주소 옵션(캡처용): ?car=suv|sedan · time=day|dusk|night · rain=1 · cam=chase|side|front|high · t=초(고정) · paint=wave|all|none
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Post2 } from './post2.js';
import { makeSky } from '../../src/gfx/sky.js';
import { rngFrom } from '../../src/level.js';
import * as K from './kit.js';
import { makeFamilyCar, makeKidPlane } from './cars.js';
import { loadCar } from './kenney.js';

const qs = new URLSearchParams(location.search);
const S = { car: qs.get('car') ?? 'suv', time: qs.get('time') ?? 'dusk', rain: qs.has('rain'), cam: qs.get('cam') ?? 'chase', paint: qs.get('paint') ?? 'wave', paused: false, t: Number(qs.get('t') ?? 0), fixed: qs.has('t'),
  blur: qs.has('blur') ? Number(qs.get('blur')) : 0.72,                      // 초점 흐림 세기(0 = 끔)
  orbit: { yaw: Number(qs.get('yaw') ?? 0.6), pitch: Number(qs.get('pitch') ?? 0.22), dist: Number(qs.get('dist') ?? 9) } };   // 돌려 보기: 우리 차 둘레

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
const post = new Post2(renderer);   // 접촉 음영 + 깊이 기반 초점 흐림. 종이 결·붓 필터 없음
renderer.info.autoReset = false;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(46, 1, 0.3, 2600);
const sky = makeSky(); scene.add(sky.mesh);
scene.fog = new THREE.Fog('#dcefff', 120, 620);
const hemi = new THREE.HemisphereLight('#e4f3ff', '#b9a48a', 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3dc', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 420 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);

// ── 땅: 큰길(4차로 + 트램 선로) · 인도 · 블록 바닥 ──
const ROAD_W = 16, WALK = 5.2, FRONT = ROAD_W / 2 + WALK, LEN = 560;
function roadTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#565a72'; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 20},0.035)`; g.fillRect((i * 97) % 512, (i * 193) % 1024, 2 + (i % 3), 2); }
  g.fillStyle = '#f4f1e6'; g.fillRect(14, 0, 7, 1024); g.fillRect(491, 0, 7, 1024);                 // 가장자리 선
  g.fillStyle = '#ffd766'; g.fillRect(252, 0, 4, 1024); g.fillRect(260, 0, 4, 1024);                 // 가운데 노란 두 줄
  g.fillStyle = '#f4f1e6'; for (const x of [134, 378]) for (let y = 0; y < 1024; y += 256) g.fillRect(x - 3, y + 40, 6, 130);   // 차선
  g.fillStyle = '#8f93a6'; for (const x of [404, 452]) g.fillRect(x, 0, 5, 1024);                    // 트램 선로
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, LEN / 26); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const flat = (w, d, color, x, y, z, extra = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra })); m.position.set(x, y - 0.15, z); m.receiveShadow = true; scene.add(m); return m; };
flat(1600, 1600, '#cdbfa6', 0, -0.05, LEN / 2);                                                   // 블록 바닥(광장 돌)
const road = flat(ROAD_W, LEN + 200, '#ffffff', 0, 0, LEN / 2, { map: roadTexture(), roughness: 0.82 });
for (const sx of [-1, 1]) { flat(WALK, LEN + 200, '#e3dccb', sx * (ROAD_W / 2 + WALK / 2), 0.2, LEN / 2); flat(0.4, LEN + 200, '#f6f2e8', sx * (ROAD_W / 2 + 0.2), 0.24, LEN / 2); }

// ── 도시 배치(시드 난수: 같은 씨앗 = 같은 도시) ──
const rng = rngFrom('lookdev-city-1'), pick = a => a[Math.floor(rng() * a.length)];
const WALLS = ['#ffd166', '#ff9ec4', '#8ee3c8', '#9ad1ff', '#c7a6ff', '#ffb38a', '#fff0a8', '#a8e6a1', '#ff9d8f', '#8fdcec', '#f7c6e0', '#bfe6ff'];
const ROOFS = ['#6b6fa8', '#c8553d', '#3f8f8a', '#8a5a44', '#4b5d8a', '#b0506a'];
const ACCS = ['#ef476f', '#06b89a', '#118ab2', '#f78c2a', '#7b5cd6', '#e63946', '#2a9d8f'];
const LEAVES = ['#5fb46a', '#6cc07a', '#4fa864', '#8fd07a', '#ffb3cf', '#f6a8c8'];
const mat = K.cityMaterial(), groups = [];
const TYPES = [
  { w: 8, floors: 3, roof: 'gable', shop: true, style: 0 }, { w: 9, floors: 4, roof: 'flat', shop: true, style: 1 }, { w: 7, floors: 4, roof: 'mansard', shop: true, style: 2 },
  { w: 10, floors: 5, roof: 'flat', shop: true, style: 0 }, { w: 8, floors: 5, roof: 'mansard', shop: false, style: 1 }, { w: 11, floors: 3, roof: 'gable', shop: true, style: 2 },
  { w: 9, floors: 6, roof: 'flat', shop: true, style: 2 }, { w: 7, floors: 3, roof: 'flat', shop: false, style: 0 }, { w: 12, floors: 4, roof: 'mansard', shop: true, style: 1 },
  { w: 8, floors: 4, roof: 'gable', shop: false, style: 2 },
].map(o => ({ ...o, ...K.building(o), items: [] }));
const TOWERS = [{ w: 14, floors: 9, d: 14, roof: 'flat', shop: false, style: 2 }, { w: 16, floors: 12, d: 14, roof: 'mansard', shop: false, style: 0 }, { w: 12, floors: 8, d: 12, roof: 'flat', shop: false, style: 1 }].map(o => ({ ...o, ...K.building(o), items: [] }));
const VIA_Z = 262, PLAZA_Z = 150, CROSS = [96, 206, 330, 440];
const inGap = z => CROSS.some(c => z > c - 7 && z < c + 7) || Math.abs(z - VIA_Z) < 6;
for (const side of [-1, 1]) {
  for (let z = -30; z < LEN;) {
    const t = pick(TYPES);
    if (inGap(z) || inGap(z + t.w) || inGap(z + t.w / 2) || (side < 0 && z + t.w > PLAZA_Z - 16 && z < PLAZA_Z + 16)) { z += 2; continue; }
    t.items.push({ x: side * FRONT, z: z + t.w / 2, ry: side < 0 ? Math.PI / 2 : -Math.PI / 2, wall: pick(WALLS), roof: pick(ROOFS), accent: pick(ACCS) });
    z += t.w + 0.06;
  }
  for (let z = -40; z < LEN + 40;) {   // 둘째 줄: 높은 건물
    const t = pick(TOWERS);
    t.items.push({ x: side * (FRONT + 13 + rng() * 5), z: z + t.w / 2, ry: side < 0 ? Math.PI / 2 : -Math.PI / 2, wall: pick(WALLS), roof: pick(ROOFS), accent: pick(ACCS), back: true });
    z += t.w + 1.5 + rng() * 5;
  }
}
for (const t of [...TYPES, ...TOWERS]) if (t.items.length) { const im = K.instanced(t.geo, t.items, mat, t.h); scene.add(im); groups.push(im); }

// 가로 소품: 가로등·가로수·벤치·화분·볼라드·우체통·소화전·신호등·정류장·파라솔
const prop = (def, items) => { if (!items.length) return; const im = K.instanced(def.geo, items, mat, def.h); scene.add(im); groups.push(im); };
const lamps = [], trees = [[], [], []], benches = [], planters = [], bollards = [], mails = [], hyds = [], lights = [], stops = [], umbs = [];
for (const side of [-1, 1]) {
  const cx = side * (ROAD_W / 2 + 0.9), wx = side * (ROAD_W / 2 + 3.4), face = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  for (let z = -20, i = 0; z < LEN; z += 7, i++) {
    if (inGap(z)) continue;
    if (i % 2 === 0) lamps.push({ x: cx, z, y: 0.2, ry: Math.PI / 2 });
    else trees[Math.floor(rng() * 3)].push({ x: cx + side * 0.2, z, y: 0.2, s: 0.85 + rng() * 0.4, accent: pick(LEAVES), ry: rng() * 6 });
    const r = rng();
    if (r < 0.2) benches.push({ x: wx, z: z + 3.5, y: 0.2, ry: face });
    else if (r < 0.48) planters.push({ x: wx + side * 1.0, z: z + 3.5, y: 0.2, ry: face + Math.PI / 2, accent: pick(ACCS) });
    else if (r < 0.56) mails.push({ x: cx + side * 0.3, z: z + 3.5, y: 0.2, ry: face, accent: pick(ACCS) });
    else if (r < 0.62) hyds.push({ x: cx + side * 0.2, z: z + 3.5, y: 0.2 });
    else if (r < 0.74) umbs.push({ x: wx + side * 0.6, z: z + 3.5, y: 0.2, accent: pick(ACCS), ry: rng() * 3 });
    else if (r < 0.79) stops.push({ x: cx + side * 1.2, z: z + 3.5, y: 0.2, ry: face, accent: pick(ACCS) });
  }
  for (const c of CROSS) for (const dz of [-6.2, 6.2]) { lights.push({ x: cx, z: c + dz, y: 0.2, ry: dz < 0 ? 0 : Math.PI }); for (let k = 0; k < 3; k++) bollards.push({ x: cx + side * (0.9 + k * 1.2), z: c + dz * 0.94, y: 0.2 }); }
}
prop(K.lamp(), lamps); [0, 1, 2].forEach(k => prop(K.tree(k), trees[k])); prop(K.bench(), benches); prop(K.planter(), planters); prop(K.bollard(), bollards);
prop(K.mailbox(), mails); prop(K.hydrant(), hyds); prop(K.trafficLight(), lights); prop(K.busStop(), stops); prop(K.umbrella(), umbs);
// 광장: 시계탑 + 분수 + 나무
prop(K.clockTower(), [{ x: -(FRONT + 11), z: PLAZA_Z, wall: '#ffe2a8', roof: '#c8553d', accent: '#118ab2' }]);
prop(K.fountain(), [{ x: -(FRONT + 1.5), z: PLAZA_Z - 9, y: 0.05, s: 0.8 }]);
// 건널목
for (const c of CROSS) for (let k = 0; k < 9; k++) flat(1.0, 4.2, '#f4f1e6', -ROAD_W / 2 + 1.3 + k * 1.68, 0.03, c).material.roughness = 0.7;
// 고가 철교 + 기차, 트램
const via = K.viaduct(180, 9.2, 22); prop(via, [{ x: 0, z: VIA_Z, wall: '#fff' }]);
const trainDef = K.train(), trainItems = [{ x: -60, y: 9.2, z: VIA_Z, accent: '#e5484d', wall: '#3f7fe0', roof: '#2b3040' }];
const trainIM = K.instanced(trainDef.geo, trainItems, mat, trainDef.h); scene.add(trainIM); groups.push(trainIM);
const tramDef = K.tram(), tramItems = [{ x: 5.5, y: 0.02, z: 60, accent: '#f78c2a' }];
const tramIM = K.instanced(tramDef.geo, tramItems, mat, tramDef.h); scene.add(tramIM); groups.push(tramIM);
// 먼 스카이라인 + 언덕(안개 속 실루엣)
{
  const far = new K.Parts();
  for (let i = 0; i < 150; i++) { const side = i % 2 ? 1 : -1, x = side * (60 + rng() * 240), z = -80 + rng() * (LEN + 500), w = 12 + rng() * 16, h = 16 + rng() * 46; far.bx(w, h, w, x, 0, z, pick(WALLS), 0); if (rng() < 0.35) far.bx(w * 0.6, h * 0.25, w * 0.6, x, h, z, pick(WALLS), 0); }
  const m = new THREE.Mesh(far.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); m.receiveShadow = true; scene.add(m);
  const hill = new THREE.MeshStandardMaterial({ color: '#8fbf8a', roughness: 1 });
  for (let i = 0; i < 9; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), hill); h.scale.set(220 + rng() * 160, 50 + rng() * 60, 180); h.position.set((i - 4) * 190 + rng() * 60, -8, LEN + 380 + rng() * 120); scene.add(h); }
}

// ── 주인공들 ──
const cars = { suv: makeFamilyCar('suv'), sedan: makeFamilyCar('sedan') };
for (const c of Object.values(cars)) scene.add(c.root);
const plane = makeKidPlane(); plane.root.scale.setScalar(1.15); scene.add(plane.root);
// 기존 차 자산을 넣어 보기(차 고르기 화면 cars.html 에서 넘어온다): ?hero=이름 = 우리 차 자리 · ?kid=이름 = 아이 탈것 자리 · &flip=1 = 앞뒤 뒤집기
// k = 차 고르기 화면과 같은 배율(세단 4.6m 기준) — 차끼리의 크기 차이가 그대로 온다
let hero = null, kidCar = null;
const wrap = (c, s) => { c.root.scale.setScalar(s); if (qs.has('flip')) c.root.rotation.y += Math.PI; const g = new THREE.Group(); g.add(c.root); scene.add(g); return g; };
if (qs.get('hero')) loadCar(qs.get('hero')).then(c => { hero = wrap(c, Number(qs.get('k') ?? 1.85)); }).catch(e => console.error('우리 차 모델을 불러오지 못했습니다', e));
if (qs.get('kid')) loadCar(qs.get('kid')).then(c => { kidCar = wrap(c, 1.9 / c.size.z); }).catch(e => console.error('아이 탈것 모델을 불러오지 못했습니다', e));
// 비(카메라를 따라오는 선)
const rain = (() => {
  const N = 1400, pos = new Float32Array(N * 6), r = rngFrom('rain');
  for (let i = 0; i < N; i++) { const x = (r() - 0.5) * 90, y = r() * 44, z = (r() - 0.5) * 90; pos.set([x, y, z, x - 0.25, y - 1.9, z], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#dbe9f7', transparent: true, opacity: 0.5, depthWrite: false })); m.frustumCulled = false; scene.add(m); return m;
})();

// ── 빛: 낮 · 노을 · 밤 ──
const LOOK = {
  // 안개는 아주 멀리서만(예전엔 110~560m 라 길 끝이 하얗게 날아갔다). 거리감은 초점 흐림이 맡는다
  day: { sunI: 2.7, sunC: '#fff3dc', hemiI: 1.0, hemiC: '#e4f3ff', env: 0.5, night: 0, fogN: 420, fogF: 2400 },
  dusk: { sunI: 2.5, sunC: '#ffb27a', hemiI: 0.95, hemiC: '#ffd9c8', env: 0.42, night: 0.18, fogN: 340, fogF: 2000 },
  night: { sunI: 0.55, sunC: '#8fa6ff', hemiI: 0.42, hemiC: '#8ea6ff', env: 0.16, night: 1, fogN: 240, fogF: 1500 },
};
function applyLook() {
  const L = LOOK[S.time], hz = sky.set(S.time, S.rain, S.time === 'dusk' ? -1.45 : -0.9);
  scene.fog.color.copy(hz); scene.fog.near = L.fogN; scene.fog.far = L.fogF; scene.background = hz;
  sun.intensity = L.sunI * (S.rain ? 0.6 : 1); sun.color.set(L.sunC); hemi.intensity = L.hemiI; hemi.color.set(L.hemiC); scene.environmentIntensity = L.env;
  K.U.night.value = L.night; post.grade(S.time);
  rain.visible = S.rain; road.material.roughness = S.rain ? 0.28 : 0.82; road.material.metalness = S.rain ? 0.25 : 0;
}

function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  // 그리기 버퍼 높이를 1080 줄 안쪽으로(4K·배율 175% 화면에서 3300×1650 으로 그려 26fps 가 나오던 것)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, 1080 / h));
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const b = renderer.getDrawingBufferSize(new THREE.Vector2()); post.setSize(b.x, b.y);
}
addEventListener('resize', resize);
addEventListener('keydown', e => {
  if (e.code === 'Digit1') S.car = 'suv'; else if (e.code === 'Digit2') S.car = 'sedan';
  else if (e.code === 'KeyT') { S.time = { day: 'dusk', dusk: 'night', night: 'day' }[S.time]; applyLook(); }
  else if (e.code === 'KeyR') { S.rain = !S.rain; applyLook(); }
  else if (e.code === 'KeyC') S.cam = { chase: 'side', side: 'front', front: 'high', high: 'orbit', orbit: 'chase' }[S.cam];
  else if (e.code === 'KeyF') S.blur = S.blur > 0 ? 0 : 0.72;
  else if (e.code === 'KeyP') S.paint = { wave: 'all', all: 'none', none: 'wave' }[S.paint];
  else if (e.code === 'Space') { S.paused = !S.paused; e.preventDefault(); }
});

// 돌려 보기: 화면을 끌면 우리 차 둘레를 돌고(자동으로 돌려 보기 카메라가 된다), 휠로 다가가거나 물러난다
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); S.cam = 'orbit'; });
canvas.addEventListener('pointermove', e => { if (!drag) return; S.orbit.yaw -= (e.clientX - drag[0]) * 0.006; S.orbit.pitch = Math.min(1.35, Math.max(-0.02, S.orbit.pitch + (e.clientY - drag[1]) * 0.005)); drag = [e.clientX, e.clientY]; });
addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); S.cam = 'orbit'; S.orbit.dist = Math.min(60, Math.max(3.5, S.orbit.dist * (1 + e.deltaY * 0.001))); }, { passive: false });

const SPEED = 13, v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
let first = true, last = performance.now(), frames = 0, fpsT = 0, fps = 0;
function frame(dt) {
  if (!S.paused && !S.fixed) S.t += dt;
  const t = S.t, carZ = 24 + ((t * SPEED) % (LEN - 110)), carX = -1.9;
  for (const [k, c] of Object.entries(cars)) {
    c.root.visible = !hero && k === S.car;
    c.root.position.set(carX, 0.02, carZ);
    c.update(dt, { speed: S.paused ? 0 : SPEED, night: K.U.night.value, wiping: S.rain });
  }
  if (hero) hero.position.set(carX, 0.02, carZ);
  if (kidCar) { kidCar.position.set(carX + 3.6, 0.02, carZ - 0.8 + Math.sin(t * 0.5) * 0.8); plane.root.visible = false; }
  // 아이 비행기: 우리 차 왼쪽 앞 하늘에서 까딱거리며 따라간다
  plane.root.position.set(carX - 3.6 + Math.sin(t * 0.7) * 0.6, 3.3 + Math.sin(t * 1.3) * 0.35, carZ + 4.2 + Math.sin(t * 0.5) * 0.8);
  plane.root.rotation.set(Math.sin(t * 1.3) * 0.08, 0.12, Math.sin(t * 0.7) * -0.18); plane.update(t);
  // 기차·트램
  trainIM.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-110 + ((t * 9) % 240), 9.2, VIA_Z)); trainIM.instanceMatrix.needsUpdate = true;
  tramIM.setMatrixAt(0, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(5.5, 0.02, LEN - ((t * 7 + 300) % (LEN + 60)))); tramIM.instanceMatrix.needsUpdate = true;
  // 색칠: 차가 다가오면 그 건물에 색이 차오른다(오른쪽 길가는 조금 먼저)
  for (const im of groups) K.setPaint(im, it => {
    if (S.paint === 'all') return 1; if (S.paint === 'none') return 0;
    const lead = it.back ? 18 : it.x > 0 ? 58 : 34;
    return Math.min(1, Math.max(0, (carZ + lead - it.z) / 16));
  });
  // 카메라
  let p, l;
  if (S.cam === 'side') { p = v0.set(carX + 7.4, 1.5, carZ + 4.6); l = v1.set(carX, 1.15, carZ + 0.6); }
  else if (S.cam === 'front') { p = v0.set(carX - 3.4, 1.7, carZ + 10.5); l = v1.set(carX + 0.4, 1.3, carZ); }
  else if (S.cam === 'high') { p = v0.set(carX + 2, 15, carZ - 22); l = v1.set(carX, 2, carZ + 22); }
  else if (S.cam === 'orbit') { const o = S.orbit, cp = Math.cos(o.pitch); l = v1.set(carX, 1.0, carZ + 0.2); p = v0.set(l.x + Math.sin(o.yaw) * cp * o.dist, Math.max(0.35, l.y + Math.sin(o.pitch) * o.dist), l.z - Math.cos(o.yaw) * cp * o.dist); }
  else { p = v0.set(carX + 1.3, 2.9, carZ - 8.4); l = v1.set(carX - 0.4, 2.1, carZ + 14); }   // 우리 차가 화면 아래 가운데에 크게
  if (first || S.fixed || S.cam === 'orbit') { camPos.copy(p); camLook.copy(l); first = false; } else { const a = 1 - Math.exp(-dt * 6); camPos.lerp(p, a); camLook.lerp(l, a); }
  camera.position.copy(camPos); camera.lookAt(camLook);
  sky.update(camera, t);
  sun.target.position.set(carX, 0, carZ + 10); sun.position.copy(sun.target.position).addScaledVector(sky.u.uSunDir.value, 200);
  if (S.rain) rain.position.set(camera.position.x, camera.position.y - 20 - ((t * 46) % 22), camera.position.z + 14);
  // 초점은 늘 우리 차에 맞춘다
  renderer.info.reset();
  post.render(scene, camera, t, { focus: camera.position.distanceTo(v1.set(carX, 1.1, carZ)), blur: S.blur });
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  frames++; fpsT += dt; if (fpsT >= 1) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
  frame(dt);
  const I = renderer.info;
  document.getElementById('stat').textContent = `${fps} fps\n삼각형 ${(I.render.triangles / 1000).toFixed(0)}천`;
}
resize(); applyLook();
// 캡처·확인용 손잡이
window.__look = { S, applyLook, frame, renderer, scene, cars, counts: () => ({ buildings: [...TYPES, ...TOWERS].reduce((n, t) => n + t.items.length, 0), types: TYPES.length + TOWERS.length, props: lamps.length + trees.flat().length + benches.length + planters.length + bollards.length + mails.length + hyds.length + lights.length + stops.length + umbs.length }) };
requestAnimationFrame(loop);
