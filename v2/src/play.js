// 우리 차 지키기 · 쥬라기 시대 — 1차 구현 (v2, 2026-11-10 · 긴장 조정 2차)
// 우리 차가 기록의 길(쥬라기 무대)을 달리고, 아이 탈것이 그 둘레를 사방으로 누비며 지킨다.
//   쏘기: 톡한 자리로 물풍선(공룡을 톡 하면 그 공룡을 겨눈다). 꾹 눌렀다 떼면 큰 물풍선(범위). 물풍선은 12m 까지만 닿는다 → 다가가야 한다.
//   막기: 날아오는 진흙은 쏘아 터뜨리거나 공룡과 우리 차 사이에 서서 받아낸다.   줍기: 체력 0 → 거품 → 카드. 다가가면 손패로.
//   긴장: 우리 차 체력(100)이 닳는다 — 매달린 랩터(초당 5) · 진흙(8) · 트리케라 돌진(18) · 티라노 물기(15). 0이면 점수 −20% 뒤 다시 출발(게임오버 없음).
//   공룡은 전부 "예고 → 공격"이고, 예고 중에 집중해서 맞히면 취소된다(랩터 2발 · 파라 1발 · 트리케라 5 · 티라노 6).
// 공룡 움직임은 땅 기준으로 말이 되게 한다: 길가에서 기다리다(땅에 서 있음) 우리 차가 오면 같이 달린다. 차보다 훨씬 빨리 달리는 공룡은 없다.
// 모든 자리·순서는 기록 id 시드에서 나온다(난수 없음). 좌표: 우리 차 기준 x = 옆(+ 오른쪽 = 화면 오른쪽), z = 앞(+).
// 방향각 face 도 이 좌표 기준(atan2(옆, 앞))이라 그릴 때는 head − face 다(11/10 실측: + 로 더해서 옆으로 뛰는 공룡·탈것이 거울처럼 거꾸로 보였다).
// 11/10 2차(대표 실측): 공룡 6종 전부(스테고 = 큰 물풍선만 들어감 · 초거대 = 물풍선 5번 인사하면 카드) · 한 마리에 카드 1~2장 · 등급 C 동/B 은/A 금(시드 난수)
//   · 스킬(랩터 카드 3장 = 우리 차 체력 +30, 5장 = 물폭탄 소나기) · 판 약 2분 15초(TF) · 우리 차 = 도시편 가족차(시작 화면에서 고름) · WASD 좌우 바로잡음.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Post2 } from './post2.js';
import { makeSky } from '../../src/gfx/sky.js';
import { moodTarget, mixMood, newMood } from '../../src/gfx/mood.js';
import { normalize, loadLog, hasLog } from '../../src/source.js';
import { buildLevel, rngFrom } from '../../src/level.js';
import { makeDino, preloadDinos, makeKenneyCar } from './assets2.js';
import { buildJurassic } from './jurassic.js';
import { makeKidPlane } from './cars.js';
import { makeFamilyCar } from '../../src/gfx/props.js';
import { snd } from './sound.js';
import { diaryStart, diaryFinish } from './diary.js';
import { backHref } from '../../src/activities.js';   // 놀이 → 같은 여행으로 돌아가는 주소(11/12 감사 S02)
import { makeSignals } from '../../src/signals.js';
import { makeGate } from '../../src/gate.js';
import { makeJuice } from '../../src/gfx/juice.js';
import { enableToonLighting, ToonPost } from '../../src/gfx/toon.js';
import { pickShield, pickTriple } from '../../src/cardcombo.js';

const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search);
const requestedLog = qs.get('log');
// 11/12 코드리뷰 5: 모르는 여행 id 를 A1 로 바꿔 놀지 않는다(UFO 와 같게 실패 판 — play.html 이 받는다). 주소에 log 가 없을 때만 개발용 기본 A1
if (requestedLog != null && !hasLog(requestedLog)) throw Object.assign(new Error(`여행 기록 ${requestedLog} 를 찾지 못했어요`), { code: 'no-log' });
const LOG_ID = requestedLog ?? 'A1', VEH = qs.get('v') ?? 'kart';
const gate = makeGate(), sig = makeSignals();
let paused = false, started = false;
// 우리 차: family = 도시편(v1) 가족차(기본) · 그 밖 = Kenney 차 이름(suv-luxury 등, 고르는 화면 = cars.html). 시작 화면에서 고르면 기억한다. ?car=이름 이 먼저
let CARNAME = qs.get('car'); if (!CARNAME) { try { CARNAME = localStorage.getItem('v2car'); } catch { /* 저장소를 못 써도 진행 */ } } CARNAME = CARNAME || 'family';
const KNAME = CARNAME === 'family' ? 'suv-luxury' : CARNAME;   // 함께 불러 두는 Kenney 차(시작 화면의 두 번째 단추)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const log = await loadLog(LOG_ID), lv = buildLevel(log);   // 기록 읽기는 공통 창구 하나로(강릉 시연 여정 포함)
// 길을 0.22배로 줄여 초속 8.8m(시속 32km)로 달린다 — 랩터가 제 보폭으로 나란히 뛸 수 있는 속도(13.6m/s 일 때는 다리만 헛돌았다)
// 판 길이(11/10 대표: 3분은 길다): 길 전체를 TF 배로 줄이고 속도는 그대로 둔다 → 달리는 시간 165초 → 약 119초(끝까지 약 2분 15초). WS = 길 그림 배율
const TF = 0.72, KS = 0.22, WS = KS * TF, V = lv.V * KS, T_DRIVE = lv.T_DRIVE * TF, T_END = T_DRIVE + (lv.T_END - lv.T_DRIVE), Lm = V * T_END, RANGE = 12;
// 출발은 곧은 길에서(11/10 대표: 커브에서 시작하면 초반이 답답하다): 처음 S0 m 는 S0 지점의 방향으로 곧게 편다(그 뒤 길은 그대로, 자리·방향이 이어진다)
const S0 = 150, c0 = (() => { const c = lv.course.sample(S0 / WS); return { x: c.x, z: c.z, tx: c.tx, tz: c.tz }; })();
const cs = s => (s >= S0 ? lv.course.sample(s / WS) : { x: c0.x - (c0.tx * (S0 - s)) / WS, z: c0.z - (c0.tz * (S0 - s)) / WS, tx: c0.tx, tz: c0.tz });
const P = (s, u = 0, y = 0, out = new THREE.Vector3()) => { const c = cs(s); return out.set(c.x * WS - c.tz * u, y, c.z * WS + c.tx * u); };
const head = s => { const c = cs(s); return Math.atan2(c.tx, c.tz); };
// 기록 사건 → 무대: 터널 = 거대한 나무 속 · 휴게소 = 쉼터 · 긴 직선 = 호수 위 통나무 다리(터널과 안 겹치는 가장 긴 토막)
const tunnels = lv.tunnels.map(t => [t.s1 * WS, Math.max(t.s2 * WS, t.s1 * WS + 44)]), rests = lv.rests.map(r => r.s * WS);
let lake = null;
if (lv.straight) {
  let spans = [[lv.straight.s1 * WS, lv.straight.s2 * WS]];
  for (const [a, b] of tunnels) spans = spans.flatMap(([x, y]) => (b < x || a > y ? [[x, y]] : [[x, a - 24], [b + 24, y]]));
  spans = spans.filter(([x, y]) => y - x > 70).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
  if (spans[0]) lake = [spans[0][0] + 8, Math.min(spans[0][1] - 8, spans[0][0] + 240)];
}
// 다리 구간: 물가에서 길이 물에 잠기기 시작하는 데까지(무대의 통나무는 ±28m 더 깔린다 — 11/10 대표: 다리가 끊겨 보였다)
const inLake = s => !!lake && s > lake[0] - 24 && s < lake[1] + 24,inTunnel = s => tunnels.some(([a, b]) => s > a && s < b);

// ── 장면 ──
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
// 그림체 시안: ?look=toon = 3D 툰(빛 3단 · 윤곽선 · 그림자 색 · 종이 결). 재질 컴파일 전에 켠다
const TOON = new URLSearchParams(location.search).get('look') === 'toon' && enableToonLighting(), post = TOON ? new ToonPost(renderer) : new Post2(renderer), scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(44, 1, 0.5, 2600), sky = makeSky(); scene.add(sky.mesh);
scene.fog = new THREE.Fog('#dcefff', 260, 1500);
const hemi = new THREE.HemisphereLight('#e4f3ff', '#7fae62', 1.0), sun = new THREE.DirectionalLight('#fff3dc', 2.5);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 420 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(hemi, sun, sun.target);
function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, 1080 / h)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const b = renderer.getDrawingBufferSize(new THREE.Vector2()); post.setSize(b.x, b.y);
}
addEventListener('resize', resize); resize();

// ── 무대 · 우리 차 · 아이 탈것 · 공룡 ──
$('startSub').textContent = '불러오는 중…';
const [stage, kenney] = await Promise.all([buildJurassic({ P, head, Lm, tunnels, rests, lake, seed: log.id }), makeKenneyCar(KNAME, 4.9), preloadDinos(['raptor', 'para', 'trike', 'stego', 'trex', 'apato'])]);
function familyCar() {   // 도시편(v1) 가족차를 그대로 빌린다(앞 = +z · 길이 5.0m → 4.9m). 지붕 짐함이 이미 있다
  const f = makeFamilyCar('#ff5a4e'), root = new THREE.Group(), k = 0.98; f.g.scale.setScalar(k); root.add(f.g);
  return { root, size: new THREE.Vector3(2.06 * k, 2.6 * k, 5.0 * k), roll(d) { for (const w of f.wheels) w.rotation.x += d / (0.46 * k); } };
}
const cars = { family: familyCar(), kenney };
let car = CARNAME === 'family' ? cars.family : kenney;   // 지금 보이는 우리 차(시작 화면에서 바꿀 수 있다 — 그림만 바뀌고 규칙은 같다)
scene.add(stage.group, cars.family.root, kenney.root); cars.family.root.visible = car === cars.family; kenney.root.visible = car === kenney;
{ // 지붕 짐받이와 여행 가방 3개(다음 단계에서 익룡이 노리는 것). Kenney 차에만 — 가족차는 지붕 짐함이 있다
  const top = kenney.size.y, rack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 2.3), new THREE.MeshStandardMaterial({ color: '#2b3040', roughness: 0.7 })); rack.position.set(0, top + 0.04, -0.3); rack.castShadow = true; kenney.root.add(rack);
  [['#e5484d', -0.35, 0.5, 0.9, 0.42, 0.62], ['#ffd23f', 0.36, 0.42, 0.62, 0.36, 0.9], ['#3f7fe0', 0.0, -0.75, 1.25, 0.38, 0.72]].forEach(([c, x, z, w, h, d]) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.08), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })); b.position.set(x, top + 0.08 + h / 2, z - 0.3); b.castShadow = true; kenney.root.add(b); });
}
const plane = VEH === 'plane', FLY = plane ? 3.4 : 0;
const kidM = plane ? (() => { const p = makeKidPlane(); p.root.scale.setScalar(1.25); return { root: p.root, roll() {}, tick: p.update }; })() : await makeKenneyCar('kart-oobi', 2.5);
if (!plane) { // 물풍선 대포와 풍선 통
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 1.1, 14), new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.4 })); can.rotation.x = Math.PI / 2 - 0.3; can.position.set(0.55, 1.15, 0.5); can.castShadow = true; kidM.root.add(can);
  ['#ff6b6b', '#5ec8ff', '#7cf08a', '#ff8fb3'].forEach((c, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 })); b.position.set(-0.45 + (i % 2) * 0.3, 1.15 + (i > 1 ? 0.22 : 0), -0.75 - (i % 2) * 0.1); kidM.root.add(b); });
}
scene.add(kidM.root);
// 손맛 연출(11/11): 흔들림 · 시야 펀치 · 번쩍임 · 고리 · 카드 날아가기. 그림 · 화면 글자 · 소리만 바꾸고 규칙(점수 · 체력 · 멈춤 시간)은 그대로다
const fx = makeJuice({ scene, camera }), SV = new THREE.Vector3(), RV = new THREE.Vector3(), L = (x, z, y) => () => loc(x, z, y, RV), KL = (dy = 0.6) => () => loc(G.kid.x, G.kid.z, 1.5 + FLY + dy, RV);
// 미리 데우기(11/10 조작 연구): 첫 공룡이 나올 때 뼈대 재질·그림자 셰이더를 처음 컴파일하느라 끊겼다(실측: 첫 랩터 프레임에 셰이더 2개 새로 컴파일).
// 공룡을 땅 밑(안 보이는 곳)에 한 마리씩 두고 시작 화면 뒤에서 두 번 그려 미리 컴파일한 뒤 치운다. 카드 그림도 미리 풀어 둔다
let warm = ['raptor', 'para', 'trike', 'stego', 'trex'].map(kd => { const d = makeDino(kd); d.root.position.set(0, -40, 0); scene.add(d.root); return d; }), warmN = 0;
['raptor', 'para', 'trike', 'stego', 'trex', 'bronto'].forEach(n => { const im = new Image(); im.src = `../assets/cards/v2/${n}.webp`; im.decode?.().catch(() => { /* 못 풀어도 진행 */ }); });
const flatRing = (a, b, color, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.renderOrder = 5; scene.add(m); return m; };
const chargeRing = flatRing(1.2, 1.5, '#5ec8ff', 0.9), aimRing = flatRing(0.7, 0.9, '#ffffff', 0.85), carRing = flatRing(2.9, 3.15, '#ffd23f', 0.5), rangeRing = flatRing(RANGE - 0.09, RANGE + 0.09, '#ffffff', 0.2);
// 그리기 묶음: 물풍선 · 진흙 · 물방울 · 거품 · 떠 있는 카드 · 예고 원
const pool = (geo, mat, n, color = false) => { const im = new THREE.InstancedMesh(geo, mat, n); im.count = 0; im.frustumCulled = false; if (color) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); scene.add(im); return im; };
const balloonIM = pool(new THREE.SphereGeometry(0.36, 14, 10), new THREE.MeshPhysicalMaterial({ roughness: 0.15, clearcoat: 1 }), 80, true); balloonIM.castShadow = true;
const mudIM = pool(new THREE.IcosahedronGeometry(0.6, 1), new THREE.MeshStandardMaterial({ color: '#6b4a2c', roughness: 1, flatShading: true }), 16); mudIM.castShadow = true;
const dropIM = pool(new THREE.SphereGeometry(0.13, 6, 5), new THREE.MeshBasicMaterial({ color: '#c8ecff' }), 420, true);
const bubbleIM = pool(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#bfeaff', transparent: true, opacity: 0.38, roughness: 0.05, clearcoat: 1, depthWrite: false }), 12);
const cardIM = pool(new RoundedBoxGeometry(0.95, 1.3, 0.08, 2, 0.06), new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.25 }), 16, true);
const teleIM = pool(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, fog: false, side: THREE.DoubleSide }), 24, true); teleIM.renderOrder = 6;
const fillIM = pool(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false, fog: false, side: THREE.DoubleSide }), 24, true); fillIM.renderOrder = 5;
const stripIM = pool(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.4, depthWrite: false, fog: false, side: THREE.DoubleSide }), 4); stripIM.renderOrder = 5;
const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E4 = new THREE.Euler(), S4 = new THREE.Vector3(), C4 = new THREE.Color(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const COLORS = ['#ff6b6b', '#ffd23f', '#5ec8ff', '#7cf08a', '#ff8fb3', '#b58cff'];
// 공룡 6종(저장소에 있는 모델 전부). 아파토(초거대)는 싸우는 상대가 아니라 호수를 건너는 배경 — 물풍선으로 인사하면 카드를 준다
const KIND = { raptor: { hp: 4, pts: 100, name: '랩터', short: '랩터', col: '#f0582e' }, para: { hp: 6, pts: 160, name: '파라사우롤로푸스', short: '파라', col: '#a6cc2f' }, trike: { hp: 12, pts: 300, name: '트리케라톱스', short: '트리케라', col: '#f58a1f' },
  stego: { hp: 6, pts: 240, name: '스테고사우루스', short: '스테고', col: '#a97be0' }, trex: { hp: 64, pts: 1500, name: '티라노사우루스', short: '티라노', col: '#d9263a' }, apato: { hp: 0, pts: 600, name: '아파토사우루스', short: '아파토', col: '#8cc23f' } };
const ART = { raptor: 'raptor', para: 'para', trike: 'trike', stego: 'stego', trex: 'trex', apato: 'bronto' };   // 카드 그림(assets/cards/web). 파라·티라노는 11/10 Codex 생성, 아파토는 브론토 그림을 쓴다
// 시험·녹화용 자동 조작(?bot=low|mid|pro, 값 없으면 mid · ?bot=idle 은 손을 안 대는 아이): gap = 쏘는 간격(초) · react = 상대를 바꾸는 데 걸리는 시간 · miss = 빗나가는 비율(%)
// multi = 움직이면서 쏠 수 있는가(키보드+마우스를 같이 쓰는 숙련만. 손가락 하나로는 끌기와 톡을 번갈아 한다)
const BOTS = { low: { gap: 0.85, react: 0.9, miss: 28, big: 0, block: 0, dodge: 0, multi: 0 }, mid: { gap: 0.42, react: 0.45, miss: 12, big: 1, block: 1, dodge: 1, multi: 0 }, pro: { gap: 0.22, react: 0.2, miss: 3, big: 1, block: 1, dodge: 1, multi: 1 } };
// 조정 값(?k=이름:값,이름:값 으로 바꿔 가며 잰다): rise = 안 맞을 때 기세가 오르는 속도(/초) · drop = 체력 1 잃을 때 기세 하락 · add = 랩터 떼에 더하는 수 · mercy = 기세가 바닥일 때 피해 배율
const T = { rise: 0.08, drop: 0.06, add: 0, mercy: 0.55, latch: 2, drain: 4, mud: 8, trike: 18, bite: 15, tail: 12, bomb: 6 };   // tail = 스테고 꼬리 · bomb = 물폭탄 소나기 피해
for (const kv of (qs.get('k') ?? '').split(',')) { const [key, val] = kv.split(':'); if (key in T && val !== undefined && !Number.isNaN(Number(val))) T[key] = Number(val); }
const BOT = !qs.has('bot') || qs.get('bot') === 'idle' ? null : BOTS[qs.get('bot')] ?? BOTS.mid;
// 쏘기 방식(11/10 조작 연구, 시작 화면에서 고름): 'tap' = 톡 한 자리로 직접 · 'auto' = 가까운 공룡에게 저절로(손은 이동·꾹·스킬만). ?fire=auto 가 먼저
let AUTO = qs.get('fire') === 'auto'; if (!qs.has('fire')) { try { AUTO = localStorage.getItem('v2fire') === 'auto'; } catch { /* 저장소를 못 써도 진행 */ } }

// ── 판 상태 ──
const G = { t: 0, count: 3.3, sm: 0, v: V, hp: 100, hpLag: 100, minHp: 100, score: 0, combo: 0, comboT: 0, inv: 0, respawns: 0, stop: 0, shake: 0, kick: 0, star: 0, alarmT: 0, on: false, finished: false, bot: BOT,
  kid: { x: -4.5, z: -2.5, tx: -4.5, tz: -2.5, vx: 0, vz: 0, face: 0, stun: 0, spin: 0, cd: 0 }, foes: [], muds: [], balloons: [], cards: [], drops: [], hand: [], caught: {}, fresh: {}, shock: null, giant: null, boss: null,
  shieldT: 0, skillN: {}, shots: 0, hits: 0, blocks: 0, hold: 0, holding: false, aim: null, planI: 0, autoT: 0, botT: 0, botSw: 0, botCh: 0, botN: 0, botTgt: null, damageBy: {}, clingT: 0, farT: -9, lastTapT: 0, smokeT: 0, smokeN: 0, bossDone: false, extraT: 0, extraN: 0, taught: {}, heat: 0, hurtT: -9, heatMax: -1, queue: null, cardN: 0, grades: {}, trail: [], skills: 0, botSk: 0, rcShown: -1, stopT: -9, autoShotT: -9, hover: null };
// 상대가 나오는 순서(기록 시드): 연습 → 파도(랩터 떼 · 진흙 던지는 파라 · 길을 가로지르는 트리케라) → 터널 출구 매복 → 호수에서 초거대 공룡 → 티라노 보스
const plan = [], rng = rngFrom('v2-foes-' + log.id), BOSS_T = Math.round(T_DRIVE - 38);
// 파도 무늬 9가지를 돌려 쓴다(11/10 대표: 랩터만 많이 나온다 → 6종이 고루). 랩터는 함께 오는 떼 · 터널 매복 · 보스 부름으로도 나온다(스킬에 쓰는 카드)
const WAVES = [['para', 1], ['raptor', 2], ['stego', 1], ['trike', 1], ['raptor', 3, true], ['para', 2], ['stego', 2], ['trike', 2], ['raptor', 3, true]];
plan.push({ t: 4, kind: 'raptor', side: -1, n: 1, easy: true }, { t: 10, kind: 'raptor', side: 1, n: 2, easy: true });
for (let t = 15, w = 0, j = 0; t < BOSS_T - 9; j++) {
  const s = V * t, ph = t < BOSS_T * 0.41 ? 0 : t < BOSS_T * 0.73 ? 1 : 2, side = j % 2 ? 1 : -1, tn = tunnels.find(([a, b]) => s > a - V * 9 && s < b + V * 1.5);
  if (tn) { t = tn[1] / V + 4; continue; }   // 나무 터널 앞뒤는 건너뛰고 터널 뒤에서 이어 간다(출구 매복은 따로). 무늬 차례는 그대로
  {
    let [kind, n, hunter] = WAVES[w % WAVES.length];
    if (kind !== 'raptor' && (inLake(s + V * 2) || inLake(s + V * 8))) [kind, n, hunter] = ['raptor', 2, false]; else w++;   // 호수 다리 위에는 길가가 없다 → 랩터(그 무늬는 다리 지나서 나온다)
    plan.push({ t, kind, side, n: n + (ph === 2 && kind === 'raptor' ? 1 : 0), hunter: !!hunter });
    if (kind !== 'raptor' && ph >= 1) plan.push({ t: t + 1.6, kind: 'raptor', side: -side, n: 2 });   // 집중 구간부터는 던지는 공룡·돌진과 함께 랩터가 반대편에서 온다(한꺼번에 둘을 봐야 한다)
  }
  t += ([5.6, 4.9, 4.3][ph] + rng() * 0.6) / 1.3;   // 11/11 밤 대표 "적이 듬성듬성" → 등장 30% 더(간격 ÷1.3)   // 판이 짧아진 만큼 촘촘히(전 7.2 · 6.2 · 5.4) — 터널·호수가 판의 큰 몫을 차지해도 9가지 무늬가 다 나오게
}
tunnels.forEach(([, b], i) => plan.push({ t: b / V + 0.3, kind: 'raptor', side: i % 2 ? -1 : 1, n: 3, ambush: true }));
if (lake) plan.push({ t: lake[0] / V - 1.5, kind: 'apato' });
plan.push({ t: BOSS_T, kind: 'trex' });
plan.sort((a, b) => a.t - b.t);

// ── 화면 글자 ──
const loc = (x, z, y = 0, out = v0) => P(G.sm + z, x, y, out);
function pop(text, cls, x, z, y = 2.2) { const p = loc(x, z, y, v2).project(camera); if (p.z > 1) return; const el = document.createElement('div'); el.className = `pop ${cls}`; el.textContent = text; el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`; el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`; $('pops').appendChild(el); setTimeout(() => el.remove(), 820); }
let toastT = 0, bigT = 0;
const toast = (text, ms = 2200) => { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); };
const big = (text, ms = 1100) => { $('big').textContent = text; clearTimeout(bigT); if (ms) bigT = setTimeout(() => { $('big').textContent = ''; }, ms); };
const blink = id => { const el = $(id); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); };
const jolt = () => { const el = $('hpBox'); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); };
const teach = (key, text, ms = 3000) => { if (!G.taught[key]) { G.taught[key] = true; toast(text, ms); } };   // 처음 한 번만 알려 준다
const hitstop = s => { if (G.star > 0 && s < 0.07) return; if (s < 0.08 && G.t - G.stopT < 0.3) return; G.stopT = G.t; G.stop = Math.max(G.stop, s); };   // 작은 멈춤은 0.3초에 한 번까지(11/10 실측: 보통 한 판에 144번·합 8초 멈췄다). 멈춤 동안에도 탈것은 제 속도로 움직인다(update 의 raw)   // 세 갈래 연사 중에는 작은 멈춤을 뺀다(화면이 계속 끊기고 판이 길어진다)

// ── 우리 차 체력 ──
const dmgK = () => (G.heat <= -0.5 ? T.mercy : G.heat < 0.5 ? (1 + T.mercy) / 2 : 1);   // 기세가 바닥이면(계속 맞는 중) 덜 아프게
function hurt(n, label, why) {
  if (G.inv > 0 || G.finished) return;
  if (G.shieldT > 0) { shieldBlock(); return; }   // 방어막 기술: 피해를 막는다
  n = Math.max(1, Math.round(n * dmgK() * DMG)); const text = `${label} −${n}`;
  G.hp = Math.max(0, G.hp - n); G.heat -= n * T.drop; G.hurtT = G.t; G.damageBy[why] = (G.damageBy[why] ?? 0) + n; G.shake = Math.max(G.shake, 0.32 + n * 0.012); G.kick = 1; G.combo = 0; hitstop(0.08); snd.hurt();
  $('hurt').classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => $('hurt').classList.remove('on'))); jolt();
  pop(text, 'bad', 0, 0, 3.2); fx.punch(0.5); fx.ring(L(0, 0, 0.25), { col: '#ff5a5a', r: 5, life: 0.4, flat: true });
  if (G.hp <= 0) wipe();
}
const DMG = 1.2;   // 11/11 밤 대표: 피해 20% 더(모든 공격 공통)
function drain(n, why) { if (G.inv > 0 || G.finished) return; if (G.shieldT > 0) { shieldBlock(true); return; } n *= dmgK() * DMG; G.hp = Math.max(0, G.hp - n); G.heat -= n * T.drop; G.hurtT = G.t; G.damageBy[why] = (G.damageBy[why] ?? 0) + n; if (G.hp <= 0) wipe(); }
function wipe() {   // 체력 0: 게임오버 없이 점수 −20%, 체력 60 으로 다시 출발. 주변 공룡은 물러난다
  G.respawns++; G.score = Math.floor(G.score * 0.8); G.hp = 60; G.inv = 3.2; G.heat = -1; G.muds.length = 0; snd.wipe(); big('괜찮아! 다시 출발', 1500);
  for (const f of G.foes) if (f.kind !== 'trex' && f.state !== 'bubble') { setS(f, f.state === 'cling' ? 'tumble' : 'flee'); f.pounces = 9; f.line = null; }
}

// ── 상대 ──
const setS = (f, s) => { f.state = s; f.st = 0; };
const ws = f => Math.hypot(f.vx, G.v + f.vz);                                   // 땅 기준 속도(발 박자는 이 값에 맞춘다)
const faceRun = f => { if (ws(f) > 0.6) f.face = Math.atan2(f.vx, G.v + f.vz); };
// 목표 자리로(우리 차 기준). 옆·앞·뒤 속도 한도가 따로다 — 앞으로는 조금만 더 빨리(fwd), 뒤로는 발을 늦추면 되니 넉넉히(back). 남은 거리를 돌려준다
function go(f, tx, tz, dt, lat = 4.5, fwd = 1.8, back = 7, acc = 4) {
  const dx = tx - f.x, dz = tz - f.z, k = Math.min(1, dt * acc);
  f.vx += (clamp(dx * 3, -lat, lat) - f.vx) * k; f.vz += (clamp(dz * 3, -back, fwd) - f.vz) * k; f.x += f.vx * dt; f.z += f.vz * dt; return Math.hypot(dx, dz);
}
const heat = () => Math.round(G.heat);   // 기세 −1~2: 안 맞고 버티면 천천히 오르고(12초에 1), 맞으면 그만큼 내려간다(update · hurt)
function spawn(e) {
  if (e.kind === 'apato') { const m = makeDino('apato', 2.5); scene.add(m.root); G.giant = { m, x: 34, z: 80, stepT: 0, v: Math.min(2.6, m.walkV), hits: 0, gave: false }; toast('초거대 공룡이 호수를 건너요! 톡 해서 물풍선으로 인사해요', 3200); return; }
  if (e.kind === 'trex') { const m = makeDino('trex'); scene.add(m.root); G.boss = { kind: 'trex', m, hp: KIND.trex.hp, max: KIND.trex.hp, x: 0, z: -34, y: 0, vx: 0, vz: 0, face: 0, state: 'enter', st: 0, stag: 0, c: 0, cyc: 0, dmgIn: 0, weak: false, side: 0 }; G.foes.push(G.boss); blink('warnB'); snd.growl(); return; }
  // 기세: 잘 막아 내면 더 많이·더 빨리 덤비고, 맞으면 덜 덤빈다 → 잘하는 아이도 체력이 닳고, 서툰 아이도 끝까지 간다(난수 아님: 그때까지의 플레이로 정해진다)
  const br = inLake(G.sm + 34), h = e.easy ? 0 : heat(), n = e.kind === 'raptor' ? clamp((e.n ?? 1) + (e.easy ? 0 : Math.min(h, 1) + T.add), 1, 7) : e.kind === 'para' ? (e.n ?? 1) + (h >= 2 ? 1 : 0) : (e.n ?? 1);   // 기세 가산은 랩터 +1 까지(11/10: +2 였을 때 카드 85%가 랩터)
  for (let i = 0; i < n; i++) {
    const alpha = e.kind === 'raptor' && !e.easy && h >= 1 && i === 0;   // 기세가 오르면 떼 맨 앞에 우두머리(더 크고 튼튼하다. 웅크림도 세 번 맞혀야 취소)
    const m = makeDino(e.kind, alpha ? 1.25 : 1, alpha ? 'alpha' : e.kind), side = ((e.kind === 'raptor' && n > 2) || e.kind === 'stego' || e.kind === 'trike') && i % 2 ? -e.side : e.side, K = KIND[e.kind];   // 스테고·트리케라 두 마리는 양옆에서
    if (alpha) teach('alpha', '우두머리 랩터가 나타났어요! 더 크고 튼튼해요');
    const f = { kind: e.kind, m, alpha, hp: e.easy ? 2 : alpha ? 8 : K.hp, max: e.easy ? 2 : alpha ? 8 : K.hp, side, i, x: 0, z: 0, y: 0, vx: 0, vz: -G.v, face: 0, state: 'wait', st: 0, stag: 0, easy: !!e.easy, heat: h, hunter: !!e.hunter && i === (h >= 1 && n > 1 ? 1 : 0), pounces: 0, throws: 0, cd: 0.6 + i * 1.1, acc: 0, weak: false };
    if (e.kind === 'raptor') { f.x = side * (br ? 3.0 + (i >> 1) * 0.7 : 6.4 + (i >> 1) * 1.5); f.z = (e.ambush ? 24 : 36) + i * 3.4; }   // 길가(다리 위에서는 다리 가장자리)에서 기다린다
    else if (e.kind === 'para') { f.x = side * 9.8; f.z = 40 + i * 6; }
    else if (e.kind === 'stego') { f.x = side * 9.0; f.z = 36 + i * 8; }
    else { f.x = side * 12.5; f.z = 60 + i * 14; }
    scene.add(m.root); G.foes.push(f);
  }
  blink(e.side < 0 ? 'warnL' : 'warnR'); snd.growl();   // x+ = 차의 오른쪽 = 화면 오른쪽(11/10 실측: 전에는 화살표가 반대편에 떴다)
}
function hitFoe(f, dmg, big2) {
  if (f.state === 'bubble') return false;
  if (f.kind === 'stego' && !big2) { f.m.flash(0.25); fx.ring(L(f.x, f.z, f.m.height * 0.6), { col: '#bff8ff', r: 1.2, life: 0.18, a: 0.6 }); pop('팅!', 'bad', f.x, f.z, f.m.height + 0.4); teach('stegoTip', '스테고 등판은 단단해요! 꾹 눌러 큰 물풍선으로 맞혀요', 3400); return false; }   // 작은 물풍선은 등판에 튕긴다
  const d = dmg * (f.weak ? 2 : 1); f.hp -= d; f.m.flash(1); f.stag = 0.2; G.hits++; G.combo++; G.comboT = 3; G.score += Math.round(10 * d * (1 + Math.min(G.combo, 30) / 30));
  pop(`−${d}`, 'dmg', f.x, f.z, f.m.height * 0.8 + 0.6); if (big2) hitstop(0.05);
  fx.ring(L(f.x, f.z, f.m.height * 0.6), { col: big2 ? '#ffe14d' : '#c8ecff', r: big2 ? 3 : 1.5, life: 0.24 }); G.shake = Math.max(G.shake, big2 ? 0.2 : 0.07); if (G.combo >= 10 && G.combo % 10 === 0) comboWow();   // 맞힐 때마다 작은 고리 · 아주 작은 흔들림 · 연속 10마다 큰 글자   // 작은 물풍선 명중은 멈추지 않는다(11/10 2차: 초반에 느려지는 느낌)
  if (f.kind === 'trex') { if (f.state === 'windup') { f.dmgIn += d; if (f.dmgIn >= f.need) { setS(f, 'flinch'); snd.block(); pop('움찔! 물기를 막았다', 'good', f.x, f.z, 6); } } }
  else if (f.kind === 'trike') { if (f.state === 'wait' || f.state === 'charge') { f.acc += d; if (f.acc >= 5) { setS(f, 'stun'); f.weak = true; f.line = null; snd.block(); pop('멈칫! 돌진을 막았다', 'good', f.x, f.z, 4); } } }
  else if (f.kind === 'stego') { if (f.state === 'windup') { setS(f, 'pace'); f.cd = 2.0; snd.block(); pop('취소! 꼬리를 막았다', 'good', f.x, f.z, 4); } }
  else if (f.state === 'cling') { setS(f, 'tumble'); snd.block(); pop('떼어 냈다!', 'good', f.x, f.z, 2.6); }
  else if (f.state === 'crouch') { f.crHits = (f.crHits ?? 0) + (big2 ? 2 : 1); if (f.crHits >= (f.alpha ? 3 : 2)) { setS(f, 'stalk'); pop('취소!', 'good', f.x, f.z, 2.6); } }   // 웅크림은 두 번 맞혀야(큰 물풍선은 한 번) 취소된다
  else if (f.kind === 'para' && f.state === 'windup') { setS(f, 'pace'); f.cd = 1.6; pop('취소!', 'good', f.x, f.z, 3.4); }
  else if (!['leap', 'tumble', 'wait', 'flee'].includes(f.state)) f.z -= big2 ? 1.6 : 0.5;
  if (f.hp <= 0) { setS(f, 'bubble'); f.line = null; snd.bubble(); hitstop(0.06); G.shake = Math.max(G.shake, 0.12); dinoKo(f); if (f === G.boss) { big('잡았다!', 1500); $('bossBox').classList.remove('on'); G.bossDone = true; G.extraT = G.t + 5; } }
  return true;
}
// 공룡이 물방울에 갇힌 순간: 고리 둘 · 번쩍 · 시야 펀치 · 흔들림 · 반짝이(그림만). 티라노는 훨씬 크게
function dinoKo(f) {
  const boss = f.kind === 'trex', h = f.m.height * 0.6;
  fx.ring(L(f.x, f.z, h), { col: '#bff4ff', r: boss ? 10 : 3.2 + f.m.rad, life: boss ? 0.75 : 0.42 });
  fx.ring(L(f.x, f.z, 0.3), { col: '#ffffff', r: boss ? 14 : 5, life: boss ? 0.9 : 0.5, flat: true, a: 0.6 });
  fx.flash('#ffffff', boss ? 0.5 : 0.14, boss ? 360 : 130); fx.punch(boss ? 1.8 : 0.6); G.shake = Math.max(G.shake, boss ? 0.75 : 0.3); snd.ko();
  burst(f.x, f.z, h, boss ? 60 : 24, boss ? 13 : 8); burst(f.x, f.z, h + 0.5, boss ? 24 : 10, boss ? 8 : 5, '#ffffff');
  if (boss) { const p = fx.screenOf(loc(f.x, f.z, h, RV)); if (p) fx.confetti(p.x, p.y, 36, 220); fx.word('잡았다!', 'gold'); } else pop('퐁!', 'good', f.x, f.z, f.m.height + 1.6);
}
// 연속 10 · 20 · 30 …: 큰 글자 · 탈것 둘레 무지개 고리
function comboWow() {
  const n = G.combo, cols = ['#ffe14d', '#7cf0ff', '#ff8fb3', '#9dff8a'];
  fx.word(`연속 ${n}!`, n >= 30 ? 'pink' : n >= 20 ? 'sky' : 'gold', null, 800); snd.combo(n);
  for (let i = 0; i < 2; i++) fx.ring(KL(0), { col: cols[(n / 10 + i) % 4], r: 2.4 + i * 1.5, life: 0.38 + i * 0.12 });
}
const tele = [];   // 이번 프레임에 그릴 예고: [x, z, 반지름, 진행 0~1, 색]
function foeStep(f, dt) {
  const k = G.kid, K = f.kind; f.m.update(dt);   // 동작(뼈대)과 맞은 번쩍임도 규칙 시계로 흐른다
  // 맞으면 잠깐 움찔: 멈춰 서지 않고(달리는 중이니까) 그 상태의 시계만 느려진다 → 계속 맞히면 공격이 늦어진다
  const slow = f.stag > 0 && !['leap', 'tumble', 'bubble', 'charge', 'cling', 'lunge', 'wait', 'flee'].includes(f.state); f.stag = Math.max(0, f.stag - dt); f.st += dt * (slow ? 0.3 : 1);
  if (f.state === 'bubble') { const top = K === 'trex' ? 4.2 : 2.3; f.vx *= 0.9; f.vz *= 0.9; f.y += (top - f.y) * Math.min(1, dt * 5); f.face += dt * 5; f.m.play('jump', { speed: 1.6 }); if (f.st > (K === 'trex' ? 1.1 : 0.7)) { drop(K, f.x, f.z, f.y, K === 'trex' ? 3 : 1 + (cardRng() < 0.45 ? 1 : 0), f.near || f.alpha || K === 'trex'); f.dead = true; if (f === G.boss) G.boss = null; } return; }
  if (f.state === 'flee') {   // 발을 늦추며 길 밖으로 빠진다
    const kk = Math.min(1, dt * 3); f.vx += ((f.side || 1) * 4 - f.vx) * kk; f.vz += (-G.v * 0.55 - f.vz) * kk; f.x += f.vx * dt; f.z += f.vz * dt; faceRun(f); f.m.move(ws(f)); if (Math.abs(f.x) > 24 || f.z < -34) f.dead = true; return; }
  if (K === 'raptor') {
    const br = inLake(G.sm + f.z), sx = f.side * (br ? 2.9 + (f.i % 2) * 0.7 : 3.3 + (f.i % 2) * 1.1), sz = 1.6 - f.i * 2.0;
    if (f.state === 'wait') { f.vx = 0; f.vz = -G.v; f.z += f.vz * dt; f.face = Math.atan2(-f.x, 4); f.m.play('idle', { speed: 1.4 }); if (f.z < 8.5 + f.i * 1.3) setS(f, 'enter'); }   // 길가에 서서 기다린다. 우리 차가 오면 같이 달린다
    else if (f.state === 'enter') { const d = go(f, sx, sz, dt); faceRun(f); f.m.move(ws(f)); if (d < 0.9) setS(f, 'stalk'); }
    else if (f.state === 'stalk') {
      go(f, sx + Math.sin(G.t * 3 + f.i * 2) * 0.4, sz, dt); faceRun(f); f.m.move(ws(f));
      // 한쪽 옆구리에는 한 마리만 매달린다(나머지는 차례를 기다린다)
      const kidT = f.hunter && k.stun <= 0, busy = G.foes.some(o => o !== f && o.side === f.side && !o.kidT && (o.state === 'cling' || o.state === 'leap' || o.state === 'crouch'));
      if (f.st > (f.easy ? 1.6 : 0.5 - f.heat * 0.08 + f.i * (0.35 - f.heat * 0.05)) && (kidT || !busy)) { setS(f, 'crouch'); f.crHits = 0; f.kidT = kidT; f.tx = kidT ? k.x : f.side * 1.45; f.tz = kidT ? k.z : clamp(f.z, -1.5, 1.5); snd.warn(); }
    } else if (f.state === 'crouch') {   // 몸을 낮추고 달린다 = 예고. 빨간 원이 찰 때까지 두 번 맞히면 취소된다
      const dur = f.easy ? 1.5 : 0.95 - Math.max(0, f.heat) * 0.07; go(f, sx, sz, dt); faceRun(f); f.m.move(ws(f));
      tele.push([f.tx, f.tz, f.kidT ? 2.0 : 1.5, f.st / dur, f.kidT ? '#ff9a3c' : '#ff3b30']);
      if (f.st >= dur) { setS(f, 'leap'); f.x0 = f.x; f.z0 = f.z; snd.leap(); f.m.play('jump', { once: true, speed: 2.2 }); }
    } else if (f.state === 'leap') {
      const u = Math.min(1, f.st / 0.42); f.x = lerp(f.x0, f.tx, u); f.z = lerp(f.z0, f.tz, u); f.y = Math.sin(u * Math.PI) * 2.3; f.face = Math.atan2(f.tx - f.x0, f.tz - f.z0 + 3);
      tele.push([f.tx, f.tz, f.kidT ? 2.0 : 1.5, 1, '#ff3b30']);
      if (u >= 1) { f.y = 0; f.vx = f.vz = 0; f.pounces++;
        if (f.kidT) { if (Math.hypot(k.x - f.tx, k.z - f.tz) < 2.0 && k.stun <= 0) { k.stun = 0.9; G.combo = 0; snd.stun(); pop('빙글!', 'bad', k.x, k.z, 2.6); G.shake = 0.25; } else pop('피했다!', 'good', k.x, k.z, 2.4); setS(f, 'recover'); }
        else { setS(f, 'cling'); f.cz = f.tz; f.biteT = 0; snd.latch(); pop('매달렸다!', 'bad', f.x, f.z, 2.6); teach('cling', '매달린 공룡을 톡 해서 얼른 떼어 내요!'); if (f.easy) { G.shake = Math.max(G.shake, 0.3); G.kick = 0.7; } else hurt(T.latch, '쿵!', 'latch'); } }   // 덮치는 순간 −3, 그 뒤로 매달려 있는 동안 계속 닳는다
    } else if (f.state === 'cling') {   // 우리 차 옆구리에 매달려 체력을 깎는다(0.3초 뒤부터 초당 5). 맞히면 떨어진다
      f.x = f.side * 1.32; f.z = f.cz; f.y = 0.55; f.vx = f.vz = 0; f.face = -f.side * Math.PI / 2; f.m.play('attack', { speed: 1.7 });
      if (f.st > (f.easy ? 6 : f.heat >= 1 ? 3.2 : 2.4)) { setS(f, 'tumble'); pop('미끄러졌다', 'good', f.x, f.z, 2.6); }   // 끝없이 매달려 있지는 못한다(손을 못 대도 피해에 끝이 있다)
      else if (!f.easy && f.st > 0.3) { drain(T.drain * dt, 'cling'); G.clingT += dt; f.biteT -= dt; if (f.biteT <= 0) { f.biteT = 0.4; snd.bite(); pop(`−${Math.max(1, Math.round(T.drain * 0.4 * dmgK()))}`, 'bad', f.x, f.z, 2.2); jolt(); } }
    } else if (f.state === 'tumble') {   // 떨어져 구른다(땅에서는 거의 멈춘다 → 우리 차 뒤로 밀려난다)
      f.vx = f.side * 3; f.vz = -G.v * 0.85; f.x += f.vx * dt; f.z += f.vz * dt; f.y = Math.max(0, Math.sin(Math.min(1, f.st / 0.6) * Math.PI) * 1.6); f.face += dt * 9; f.m.play('jump', { speed: 2 });
      if (f.st > 0.7) { f.y = 0; setS(f, f.pounces >= 2 || f.easy ? 'flee' : 'enter'); }
    } else if (f.state === 'recover') { go(f, f.x, f.z - 1.5, dt); faceRun(f); f.m.move(ws(f)); if (f.st > 0.8) setS(f, f.pounces >= 2 ? 'flee' : 'enter'); }
  } else if (K === 'para') {   // 길가에서 나란히 뛰며 진흙을 던진다(다리는 달리고 윗몸만 휘두른다). 쏴서 터뜨리거나 사이에 서서 받아낸다
    const sx = f.side * 9.8, sz = 7 + f.i * 5;
    if (inLake(G.sm + f.z + 14) || inTunnel(G.sm + f.z + 6)) { setS(f, 'flee'); return; }   // 호수·나무 터널 앞에서는 물러난다(길가가 없다)
    if (f.state === 'wait') { f.vx = 0; f.vz = -(G.v - 2.4); f.z += f.vz * dt; f.face = 0; f.m.move(2.4); if (f.z < sz + 6) setS(f, 'enter'); }   // 앞에서 걷고 있다가 우리 차가 오면 같이 뛴다
    else if (f.state === 'enter') { const d = go(f, sx, sz, dt, 3, 4, 7, 3); faceRun(f); f.m.move(ws(f)); if (d < 1.2) setS(f, 'pace'); }
    else if (f.state === 'pace') { go(f, sx, sz + Math.sin(G.t * 1.3 + f.i) * 1.2, dt, 3, 3, 3, 3); faceRun(f); f.m.move(ws(f)); f.cd -= dt; if (f.cd <= 0) { setS(f, 'windup'); snd.warn(); teach('mud', '진흙을 던져요! 쏴서 터뜨리거나 사이에 서서 막아요'); } }
    else if (f.state === 'windup') {
      go(f, sx, sz, dt, 3, 3, 3, 3); f.face = -f.side * 0.45; f.m.move(ws(f), 'attack', 1.0); tele.push([f.side * 0.6, 0.4, 1.9, f.st / 0.8, '#b9772e']);
      if (f.st >= 0.8) { G.muds.push({ x0: f.x - f.side * 0.8, z0: f.z + 1.5, y0: f.m.height * 0.9, tx: f.side * 0.6, tz: 0.4, T: 1.3, age: 0 }); snd.throw(); f.throws++; f.cd = 2.4 - f.heat * 0.3; setS(f, f.throws >= 3 + Math.max(0, f.heat - 1) ? 'flee' : 'pace'); }
    }
  } else if (K === 'trike') {   // 앞쪽 길가에 서서 땅을 긁다가(예고 줄), 우리 차가 지나갈 때 맞춰 길을 가로질러 돌진한다. 그 전에 5만큼 맞히면 멈칫한다
    const vc = 8, z0 = V * Math.abs(f.x) / vc;
    if (f.state === 'wait') {
      f.vx = 0; f.vz = -G.v; f.z += f.vz * dt; f.face = -f.side * Math.PI / 2; f.m.play('attack', { speed: 1.2 });
      if (f.z < 46) { f.line = [f.x, f.z, -f.side * 14, f.z]; if (!f.warned) { f.warned = true; snd.warn(); snd.growl(); blink(f.side < 0 ? 'warnL' : 'warnR'); teach('trike', '트리케라톱스가 길을 가로질러 돌진해요! 다가가서 집중해서 쏴요', 3400); } }
      if (f.z <= z0) { setS(f, 'charge'); f.hitCar = false; snd.charge(); }
    } else if (f.state === 'charge') {
      f.vx = -f.side * vc; f.vz = -G.v; f.x += f.vx * dt; f.z += f.vz * dt; f.face = -f.side * Math.PI / 2; f.m.move(vc); f.line = [f.x, f.z, -f.side * 14, f.z];
      if (!f.hitCar && Math.hypot(f.x, f.z) < 3.0) { f.hitCar = true; f.line = null; hurt(T.trike, '쾅!', 'trike'); }
      if (f.side * f.x < -16 || f.z < -30) f.dead = true;
    } else if (f.state === 'stun') { f.vx = 0; f.vz = -G.v; f.z += f.vz * dt; f.face = -f.side * Math.PI / 2 + Math.sin(G.t * 20) * 0.15; f.m.play('idle', { speed: 3 }); if (f.z < -30) f.dead = true; }   // 제자리에서 머리를 흔든다(두 배로 맞는다)
  } else if (K === 'stego') {   // 등판이 단단하다: 작은 물풍선은 튕긴다(hitFoe). 우리 차 옆 조금 앞에서 나란히 뛰다가 몸을 틀어 꼬리 가시를 휘두른다. 예고 중 큰 물풍선 한 방이면 취소
    const sx = f.side * 4.8, sz = 3.4;
    if (inLake(G.sm + f.z + 14) || inTunnel(G.sm + f.z + 6)) { setS(f, 'flee'); return; }   // 호수·나무 터널 앞에서는 물러난다(길가가 없다)
    if (f.state === 'wait') { f.vx = 0; f.vz = -(G.v - 1.8); f.z += f.vz * dt; f.face = 0; f.m.move(1.8); if (f.z < sz + 9) setS(f, 'enter'); }   // 앞에서 천천히 걷다가 우리 차가 오면 같이 뛴다
    else if (f.state === 'enter') { const d = go(f, sx, sz, dt, 3, 3, 7, 3); faceRun(f); f.m.move(ws(f)); if (d < 1.0) { setS(f, 'pace'); f.cd = 1.2; teach('stego', '스테고는 등판이 단단해요! 꾹 눌러 큰 물풍선으로 맞혀요', 3400); } }
    else if (f.state === 'pace') { go(f, sx, sz + Math.sin(G.t * 1.1 + f.i) * 0.8, dt, 3, 3, 3, 3); faceRun(f); f.m.move(ws(f)); f.cd -= dt; if (f.cd <= 0) { setS(f, 'windup'); snd.warn(); } }
    else if (f.state === 'windup') {   // 머리를 바깥으로 틀어 꼬리를 우리 차 쪽으로(예고 원이 찬다)
      const dur = 1.25 - Math.max(0, f.heat) * 0.1; go(f, sx, sz, dt, 3, 3, 3, 3); f.face = f.side * 0.55; f.m.move(ws(f), 'attack', 0.7); tele.push([f.side * 1.5, 1.4, 2.0, f.st / dur, '#ff6b3c']);
      if (f.st >= dur) { setS(f, 'swipe'); snd.charge(); hurt(T.tail, '휙!', 'tail'); }
    } else if (f.state === 'swipe') { go(f, sx, sz, dt, 3, 3, 3, 3); f.face = f.side * 1.1; f.m.move(ws(f), 'attack', 1.6); if (f.st > 0.5) { f.throws++; f.cd = 2.8 - f.heat * 0.3; setS(f, f.throws >= 3 ? 'flee' : 'pace'); } }
  } else if (K === 'trex') {   // 뒤에서 쫓아오는 보스. 입을 벌리는 동안(예고)이 약점: 6만큼(약점이라 3발) 맞히면 움찔하고 물기가 취소된다
    const home = -12.5;
    if (f.state === 'enter') { f.z += 5 * dt; f.m.move(G.v + 5); if (f.z >= home) { f.z = home; setS(f, 'chase'); f.c = 0; snd.roar(); G.shake = 0.6; big('티라노사우루스!', 1500); $('bossBox').classList.add('on'); $('bossName').textContent = '티라노사우루스 — 입을 벌릴 때 쏴요'; toast('뒤에서 쫓아와요! 입을 벌리면 집중해서 쏴요', 3200); } }
    else if (f.state === 'chase') { f.x += (Math.sin(G.t * 0.8) * 2.2 - f.x) * Math.min(1, dt * 2); f.z += (home - f.z) * Math.min(1, dt * 3); f.m.move(G.v); f.weak = false; f.c += dt;
      if (f.c > 1.0 && !f.roared && f.cyc % 2 === 1) { f.roared = true; G.shock = { x: f.x, z: f.z + 2, r: 0, hit: false }; snd.roar(); G.shake = 0.45; toast('포효! 우리 차 앞쪽으로 피해요', 1800); }
      if (f.c > 2.6 - heat() * 0.4) { setS(f, 'windup'); f.dmgIn = 0; f.weak = true; f.wd = heat() < 0 ? 1.8 : 1.35; f.need = heat() < 0 ? 4 : heat() === 0 ? 6 : 8; snd.warn(); blink('warnB'); } }   // 체력이 위태로우면 입을 더 오래 벌린다(막을 틈이 길다)
    else if (f.state === 'windup') { f.z += (home + 2 - f.z) * Math.min(1, dt * 3); f.m.move(G.v + 1, 'attack', 0.55); tele.push([0, -2.9, 2.7, f.st / f.wd, '#ff3b30']); if (f.st >= f.wd) { setS(f, 'lunge'); f.weak = false; f.z0 = f.z; } }
    else if (f.state === 'lunge') { const u = Math.min(1, f.st / 0.4); f.z = lerp(f.z0, -5.4, u * u); f.x *= 0.9; f.m.move(G.v + 6, 'attack', 1.6); if (u >= 1) { hurt(T.bite, '콱!', 'trex'); setS(f, 'back'); } }
    else if (f.state === 'back') { f.z += (home - f.z) * Math.min(1, dt * 2.5); f.m.move(G.v * 0.8); if (f.st > 0.9) { setS(f, 'chase'); f.c = 0; f.cyc++; f.roared = false; if (f.cyc % 2 === 0 || heat() >= 1) { const kk = ['raptor', 'para', 'stego', 'raptor', 'trike', 'para'][f.cyc % 6]; spawn({ kind: kk, side: f.cyc % 2 ? 1 : -1, n: kk === 'raptor' ? 2 : 1 }); } } }   // 두 번에 한 번(기세가 높으면 매번) 졸개를 부른다(보스만 보고 있을 수 없게). 여러 종을 돌려 가며
    else if (f.state === 'flinch') { f.z += (home - 4 - f.z) * Math.min(1, dt * 2.5); f.weak = false; f.m.move(G.v * 0.7); if (f.st > 1.3) { setS(f, 'chase'); f.c = 0.6; f.cyc++; f.roared = false; } }
    f.face = 0;
    // 도착 5초 전: 물러난다. 'leave' 는 위의 어느 상태에도 안 걸리므로 제자리로 당기는 힘과 싸우지 않는다
    if (G.t > T_DRIVE - 5 && f.state !== 'bubble') { if (f.state !== 'leave') { setS(f, 'leave'); f.weak = false; } f.z -= 7 * dt; f.m.move(Math.max(1, G.v - 7)); if (f.z < -44) { f.dead = true; G.boss = null; $('bossBox').classList.remove('on'); toast('티라노가 숲으로 돌아갔어요', 2000); } }
  }
}

// ── 물풍선 · 진흙 · 카드 ──
function fire(x, z, big2 = false, auto = false, ch = G.charge) {   // ch = 큰 물풍선을 모은 정도 0~1
  const k = G.kid; if (k.stun > 0 || (!big2 && k.cd > 0) || !G.on || G.t >= T_DRIVE) return false;
  const dx = x - k.x, dz = z - k.z; let dist = Math.hypot(dx, dz), far = false;
  if (dist > RANGE) { x = k.x + (dx / dist) * RANGE; z = k.z + (dz / dist) * RANGE; dist = RANGE; far = true; }   // 12m 까지만 닿는다(그 너머를 톡 하면 그 방향 끝에 떨어진다)
  let tgt = null, best = 3.0;
  for (const f of G.foes) if (f.state !== 'bubble' && Math.hypot(f.x - k.x, f.z - k.z) < RANGE + f.m.rad) { const d = Math.hypot(f.x - x, f.z - z) - f.m.rad * 0.5; if (d < best) { best = d; tgt = f; } }
  let mud = null; if (!tgt) for (const m of G.muds) { const d = Math.hypot(m.x - x, m.z - z); if (d < 3.2) mud = m; }
  if (far && !tgt && !mud && !auto && G.t - G.farT > 3) { G.farT = G.t; pop('더 가까이 가서!', 'bad', k.x, k.z, 2.8); }
  const n = !big2 && G.star > 0 ? 3 : 1;
  for (let i = 0; i < n; i++) G.balloons.push({ x0: k.x, z0: k.z, y0: 1.5 + FLY, x: k.x, z: k.z, y: 1.5 + FLY, tx: x + (i - (n - 1) / 2) * 1.6, tz: z, tgt: i === 0 ? tgt : null, mud: i === 0 ? mud : null, T: clamp(dist / (big2 ? 26 : 34), 0.16, 0.75), age: 0, big: big2, dmg: big2 ? 2 + Math.round(ch * 2) : 1, r: big2 ? 3.0 + ch * 1.6 : 1.5, col: i + (G.shots % 6), auto });
  k.cd = G.star > 0 ? 0.1 : 0.2; G.shots++; (big2 ? snd.big : snd.throw)();
  if (big2) { fx.punch(0.35); G.shake = Math.max(G.shake, 0.14); fx.ring(KL(0), { col: '#ffe14d', r: 2.6, life: 0.3 }); }
  return true;
}
function splash(x, z, y, r, dmg, big2) {
  let any = false;
  for (const f of G.foes) if (Math.hypot(f.x - x, f.z - z) < r + f.m.rad * 0.7 && hitFoe(f, dmg, big2)) any = true;
  for (const m of G.muds) if (!m.dead && Math.hypot(m.x - x, m.z - z) < r + 1.2) { m.dead = true; any = true; blocked(m.x, m.z, m.y); }
  burst(x, z, y, big2 ? 34 : 12, big2 ? 9 : 5.5);
  if (big2) { snd.boom(); G.shake = Math.max(G.shake, 0.2); } else if (any) snd.splat(G.combo); else snd.miss();
}
function blocked(x, z, y) { G.blocks++; G.score += 40; snd.block(); pop('막았다! +40', 'good', x, z, y + 0.6); burst(x, z, y, 10, 5, '#8a623c'); }
function burst(x, z, y, n, sp, col = '#c8ecff') {   // 물방울: 퍼지는 방향은 고정 수열. 달리는 방향으로 같이 흘러간다
  const base = loc(x, z, Math.max(0.3, y), v1), h = head(G.sm + z), fx = Math.sin(h) * G.v * 0.92, fz = Math.cos(h) * G.v * 0.92;
  for (let i = 0; i < n && G.drops.length < 400; i++) { const a = (i / n) * Math.PI * 2 + n, kk = 0.5 + ((i * 7) % 5) * 0.16; G.drops.push({ p: base.clone(), vx: fx + Math.cos(a) * sp * kk, vy: 3.5 + (i % 4) * 1.6, vz: fz + Math.sin(a) * sp * kk, life: 0.55 + (i % 3) * 0.1, col }); }
}
function megaSplash() { burst(0, 0, 1, 40, 12); snd.boom(); G.shake = 0.35; hitstop(0.1); fx.flash('#c8ecff', 0.3, 260); fx.punch(1); fx.ring(L(0, 0, 0.3), { col: '#c8ecff', r: 9, life: 0.6, flat: true }); fx.ring(L(0, 0, 2), { col: '#ffffff', r: 6, life: 0.45 }); for (const f of G.foes) if (Math.hypot(f.x, f.z) < 8 && f.kind !== 'trex') hitFoe(f, 2, true); G.muds.forEach(m => { m.dead = true; }); }
function collect(c) {
  const K = KIND[c.kind]; G.hand.push(c); c.id = G.cardN++;
  G.grades[c.kind + c.grade] = (G.grades[c.kind + c.grade] ?? 0) + 1;
  // 그림일기 스티커용: 잡은 곳의 길 비율(src/journal.js 가 일기 속 구간으로 바꾼다)
  G.trail.push({ kind: c.kind, grade: c.grade, f: clamp(G.sm / (lv.L * WS), 0, 1) });
  G.caught[c.kind] = (G.caught[c.kind] ?? 0) + 1;
  G.fresh[c.kind] = (G.fresh[c.kind] ?? 0) + 1;
  G.score += Math.round(K.pts * (1 + Math.min(G.combo, 30) / 30));
  if (c.grade === 'A') { snd.cardA(); fx.flash('#ffe14d', 0.12, 260); } else if (c.grade === 'B') snd.cardB(); else snd.card();
  fx.ring(KL(0), { col: c.grade === 'A' ? '#ffe14d' : c.grade === 'B' ? '#a6ecff' : '#ffffff', r: c.grade === 'A' ? 3.6 : c.grade === 'B' ? 2.8 : 2, life: c.grade === 'A' ? 0.5 : 0.36 });
  const el = document.createElement('div'); el.className = `hc k-${c.kind} g-${c.grade}`; el.dataset.kind = c.kind; el.dataset.id = c.id;
  el.innerHTML = cardHTML(c.kind, c.grade);
  const hand = $('hand'); hand.appendChild(el);
  { const liveH = G.hand.filter(x => !x.used); if (liveH.length > 12) { const d = liveH.filter(x => x !== c).sort((a, b) => GORD[a.grade] - GORD[b.grade] || a.id - b.id)[0]; d.used = true; hand.querySelector(`[data-id="${d.id}"]`)?.remove(); } }
  // 카드가 잡은 자리에서 손패로 날아와 들어간다(닿을 때까지 손패 자리는 비워 둔다). A = 금색 번쩍 + 색종이
  el.style.visibility = 'hidden';
  fx.flyCard({ from: loc(c.x, c.z, c.y, new THREE.Vector3()), to: el, grade: c.grade, html: `<div class="hc k-${c.kind} g-${c.grade}">${cardHTML(c.kind, c.grade)}</div>`,
    onLand: at => { el.style.visibility = ''; el.animate([{ scale: '1.35' }, { scale: '1' }], { duration: 260, easing: 'ease-out' }); if (c.grade === 'A' && at) fx.confetti(at.x, at.y, 16, 110); } });
  fanHand();
  $('deckN').textContent = G.hand.length;
  // 세트: 같은 공룡 3장 = 물벼락(우리 차 둘레 공룡을 흠뻑 적시고 매달린 것을 떼어 낸다), 서로 다른 3종 = 10초 세 갈래
  if (G.fresh[c.kind] >= 3) { G.fresh[c.kind] -= 3; let n = 0; [...hand.children].reverse().forEach(e => { if (n < 3 && e.dataset.kind === c.kind && !e.classList.contains('set')) { e.classList.add('set'); n++; } }); megaSplash(); snd.set(); toast(`${K.name} 세 장 세트! 물벼락`, 2200); big('세트!', 800); }
  const kinds = Object.keys(G.caught).length; if (kinds >= 3 && !G.rainbow) { G.rainbow = true; G.star = 10; snd.set(); toast('서로 다른 공룡 3종! 10초 동안 물풍선 세 갈래', 2600); }
}

// 카드 떨어뜨리기(11/10 대표: 한 마리에 1~2장 · 등급은 운). 등급 C 동 65% · B 은 25% · A 금 10%. 아슬아슬하게 막았거나(우리 차 바로 옆까지 온 공룡) 우두머리·보스면 B 40% · A 25%.
// 기록 시드 난수(rngFrom)라 같은 기록·같은 플레이 = 같은 카드
const cardRng = rngFrom('v2-cards-' + log.id), GORD = { C: 0, B: 1, A: 2 };
function drop(kind, x, z, y, n, lucky) { for (let i = 0; i < n; i++) { const r = cardRng(), grade = r < (lucky ? 0.25 : 0.1) ? 'A' : r < (lucky ? 0.65 : 0.35) ? 'B' : 'C'; G.cards.push({ kind, x: x + (i - (n - 1) / 2) * 1.2, z, y, age: -i * 0.12, grade }); } }
// 카드 한 장 그리기(손패·도감 공통): 그림 · 반짝임 두 겹(등급마다 다름, play.html CSS) · 등급 글자 · 이름
const cardHTML = (kind, grade) => `${ART[kind] ? `<img src="../assets/cards/v2/${ART[kind]}.webp" alt="">` : `<i>${KIND[kind].name[0]}</i>`}<s class="sh"></s><s class="sw"></s><em>${{ A: '금', B: '은', C: '동' }[grade] ?? grade}</em><b>${KIND[kind].short}</b>`;   // 보이는 등급은 금 · 은 · 동(저장값 A · B · C 는 그대로)

// ── 초거대 공룡에게 인사: 톡 하면(사거리와 무관) 물풍선이 크게 날아가고, 5번 맞히면 카드 한 장(싸우는 상대가 아니다) ──
const gSphere = new THREE.Sphere();
function giantTap(e) {   // 톡 한 자리가 초거대 공룡 몸 위인가(몸이 크니 땅 자리 대신 몸을 감싼 공으로 본다)
  const g = G.giant; if (!g || g.gave || Math.abs(g.z) > 45) return false;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  g.m.root.getWorldPosition(gSphere.center); gSphere.center.y += g.m.height * 0.45; gSphere.radius = g.m.height * 0.42; return ray.ray.intersectsSphere(gSphere);
}
function greetGiant() {
  const k = G.kid, g = G.giant; if (!g || g.gave || k.stun > 0 || k.cd > 0 || !G.on) return false;
  G.balloons.push({ x0: k.x, z0: k.z, y0: 1.5 + FLY, x: k.x, z: k.z, y: 1.5 + FLY, tx: g.x - 3, tz: g.z, gt: true, T: 0.9, age: 0, big: false, dmg: 0, r: 1.5, col: G.shots % 6 });
  k.cd = 0.25; snd.throw(); return true;
}
function giantHit() {
  const g = G.giant; if (!g) return; burst(g.x - 3, g.z, 7, 16, 6); snd.splat(G.combo); g.m.flash(0.6); g.hits++; G.score += 20;
  pop(g.hits >= 5 ? '고마워!' : `반가워! ${g.hits}/5`, 'good', g.x - 3, g.z, 13);
  if (g.hits >= 5 && !g.gave) { g.gave = true; snd.set(); drop('apato', g.x - 6, g.z, 6, 1, true); toast('초거대 공룡이 카드를 줬어요!', 2200); }
}

// ── 스킬(11/10 대표): 손패의 랩터 카드를 써서 쓴다. 1 = 랩터 3장 → 우리 차 체력 +30 · 2 = 랩터 5장 → 화면 안 공룡 모두에게 물폭탄 ──
// 낮은 등급 카드부터 쓴다(금 카드는 아껴 둔다). 쓴 카드는 손패에서 빠지지만 도감(G.grades)에는 남는다. 세 번째 스킬은 다음에
// 11/11 밤: 기술 네 가지(UFO 놀이와 같은 규칙) — 1 = 랩터 3장 → 차 고치기 · 2 = 랩터 5장 → 물폭탄 소나기 · 3 = 서로 다른 공룡 1장씩 3장 → 3초 방어막 · 4 = 같은 등급 3장 → 5초 세 갈래
const SKILLS = [{ key: 'heal', need: 3 }, { key: 'bomb', need: 5 }, { key: 'shield', need: 3 }, { key: 'tri', need: 3 }];
const raptorCards = () => G.hand.filter(c => c.kind === 'raptor' && !c.used);
function skillPick(s) {
  if (s.key === 'shield') return pickShield(G.hand, 'raptor');
  if (s.key === 'tri') return pickTriple(G.hand, 'raptor');
  const have = raptorCards().sort((a, b) => GORD[a.grade] - GORD[b.grade] || a.id - b.id);
  return { have: Math.min(have.length, s.need), need: s.need, cards: have.length >= s.need ? have.slice(0, s.need) : null };
}
const SK_MISS = { heal: n => `랩터 카드 3장이 있어야 해요 (지금 ${n}장)`, bomb: n => `랩터 카드 5장이 있어야 해요 (지금 ${n}장)`, shield: n => `서로 다른 공룡 카드 3종이 있어야 해요 (지금 ${n}종)`, tri: n => `같은 등급 카드 3장이 있어야 해요 (지금 ${n}장)` };
function fanHand() { const a = [...$('hand').children], n = a.length, m = n > 7 ? -0.65 - (n - 7) * 0.32 : -0.65; a.forEach((e, i) => { e.style.transform = `rotate(${(i - (n - 1) / 2) * Math.min(5, 36 / Math.max(1, n))}deg)`; e.style.margin = `0 ${m}rem`; }); }
let shieldPopT = -9;
function shieldBlock(quiet) { fx.shieldHit(); if (quiet || G.t - shieldPopT < 0.5) return; shieldPopT = G.t; snd.block(); pop('방어막이 막았다!', 'good', 0, 0, 3.4); fx.ring(L(0, 0, 1.4), { col: '#7fe6ff', r: 4.5, life: 0.35 }); }
function useSkill(i) {
  const s = SKILLS[i]; if (!s || !G.on || G.finished || G.count > 0 || G.t >= T_DRIVE) return false;
  const pk = skillPick(s);
  if (!pk.cards) { if (!G.bot) { snd.miss(); toast(SK_MISS[s.key](pk.have), 1600); $('sk' + i)?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-.5rem)' }, { transform: 'translateX(.4rem)' }, { transform: 'translateX(0)' }], { duration: 260 }); } return false; }
  if (s.key === 'heal' && G.hp >= 100) { if (!G.bot) toast('우리 차 체력이 가득해요', 1400); return false; }
  const btn = $('sk' + i);   // 쓴 카드는 손패에서 기술 단추로 날아가 사라진다
  for (const c of pk.cards) { c.used = true; const el = $('hand').querySelector(`[data-id="${c.id}"]`); if (el) { const r = el.getBoundingClientRect(); el.style.visibility = ''; el.style.transform = ''; el.style.margin = ''; fx.flyCard({ from: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, to: btn, grade: c.grade, html: el.outerHTML }); el.remove(); } }
  fanHand(); fx.bump(btn, 1.15);
  G.skills++; G.skillN[s.key] = (G.skillN[s.key] ?? 0) + 1;
  if (s.key === 'heal') { fx.ring(L(0, 0, 0.3), { col: '#8ff0aa', r: 6, life: 0.5, flat: true }); const n = Math.min(30, 100 - G.hp); G.hp += n; snd.heal(); big('차 고치기!', 900); pop(`+${Math.round(n)}`, 'good', 0, 0, 3.4); burst(0, 0, 1.6, 26, 6, '#8ff0aa'); }
  else if (s.key === 'bomb') {
    snd.boom(); snd.set(); G.shake = 0.55; hitstop(0.12); big('물폭탄 소나기!', 1000); fx.flash('#c8ecff', 0.3, 260); fx.punch(1.2); let n = 0;
    for (const f of G.foes) if (f.state !== 'bubble' && f.state !== 'flee' && Math.hypot(f.x, f.z) < 26) { burst(f.x, f.z, f.m.height * 0.6, 18, 7); hitFoe(f, T.bomb, true); n++; }
    G.muds.forEach(m => { if (!m.dead) { m.dead = true; burst(m.x, m.z, m.y, 8, 4, '#8a623c'); } });
    if (!n) pop('공룡이 없어요', 'bad', 0, 0, 3);
  }
  if (s.key === 'shield') { G.shieldT = 3; snd.shield(); big('방어막!', 900); fx.flash('#7fe6ff', 0.22, 240); fx.punch(0.6); fx.ring(L(0, 0, 0.3), { col: '#7fe6ff', r: 7, life: 0.5, flat: true }); }
  else if (s.key === 'tri') { G.star = Math.max(G.star, 5); snd.set(); big('세 갈래!', 900); ['#ffe14d', '#7cf0ff', '#ff8fb3'].forEach((col, j) => fx.ring(KL(0), { col, r: 2 + j * 1.2, life: 0.35 + j * 0.1 })); }
  return true;
}

// ── 아이 탈것: 우리 차 둘레를 사방으로 ──
const keys = new Set(), KEY_V = 10;   // 키보드로 "가려는 자리"가 움직이는 속도(m/s, 우리 차 기준)
function kidStep(dt) {
  const k = G.kid; k.cd = Math.max(0, k.cd - dt);
  if (k.stun > 0) { k.stun -= dt; k.spin += dt * 16; k.vx *= 0.9; k.vz *= 0.9; return; } k.spin = 0;
  const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), kz = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  // 키보드(11/10 2차, 대표: V0 조작이 낫다 → V0 방식): 누르는 동안 "가려는 자리"가 일정 속도로 움직이고 탈것은 그 자리를 부드럽게 따라간다.
  // 가려는 자리는 탈것보다 2.2m 넘게 앞서지 않는다 → 키를 떼면 2m 남짓 미끄러지듯 선다. 키로 움직일 때는 차를 돌아가는 길 찾기를 하지 않는다(차 옆구리에서 미끄러져 지나간다)
  k.keyed = !!(kx || kz);
  if (k.keyed) {
    const n = Math.hypot(kx, kz); k.tx += (kx / n) * KEY_V * dt; k.tz += (kz / n) * KEY_V * dt; G.queue = null;
    const lx = k.tx - k.x, lz = k.tz - k.z, ld = Math.hypot(lx, lz); if (ld > 2.2) { k.tx = k.x + (lx / ld) * 2.2; k.tz = k.z + (lz / ld) * 2.2; }
  }
  {
  const e = Math.hypot(k.tx / 9.5, (k.tz - 1.5) / 13); if (e > 1) { k.tx /= e; k.tz = 1.5 + (k.tz - 1.5) / e; }   // 호위 구역(타원)
  if (inLake(G.sm + k.z) && !plane) k.tx = clamp(k.tx, -4.2, 4.2);                                                // 다리 위에서는 다리 폭 안
  // 가는 자리(gx, gz): 우리 차 건너편이면 앞이나 뒤로 돌아간다(차 옆에서 막혀 서지 않게)
  let gx = k.tx, gz = k.tz;
  if (!plane && !k.keyed) {
    if (Math.abs(gx) < 2.1 && Math.abs(gz) < 3.4) gx = (gx || k.x) >= 0 ? 2.1 : -2.1;   // 목표가 차 안이면 그 옆으로
    if (gx * k.x < 0) { const zc = k.z + (gz - k.z) * k.x / (k.x - gx); if (Math.abs(zc) < 4.2) { const zEnd = zc >= 0 ? 4.6 : -4.6; if (Math.abs(k.z - zEnd) > 0.9) { gx = (k.x >= 0 ? 1 : -1) * Math.max(Math.abs(k.x), 2.4); gz = zEnd; } else gz = zEnd; } }
    else if (Math.abs(k.x) < 2.0 && Math.abs(gx) < 2.0 && Math.abs(k.z) >= 3.2 && (gz - (k.z > 0 ? 3.2 : -3.2)) * (k.z > 0 ? 1 : -1) < 0) { gx = ((gx || k.x) >= 0 ? 1 : -1) * 2.6; gz = k.z; }   // 차 바로 앞·뒤에서 반대쪽 끝으로: 먼저 옆으로 빠진다(그 뒤로는 옆면을 타고 미끄러져 간다)
  }
  let dx = (gx - k.x) * 5, dz = (gz - k.z) * 5; const sp = Math.hypot(dx, dz); if (sp > 19) { dx *= 19 / sp; dz *= 19 / sp; }
  k.vx += (dx - k.vx) * Math.min(1, dt * 10); k.vz += (dz - k.vz) * Math.min(1, dt * 10); k.x += k.vx * dt; k.z += k.vz * dt;
  }
  if (!plane && Math.abs(k.x) < 1.9 && Math.abs(k.z) < 3.2) { if (1.9 - Math.abs(k.x) < 3.2 - Math.abs(k.z)) { if (k.keyed && Math.abs(k.vx) > 0.5) k.z += (k.z >= 0 ? 1 : -1) * KEY_V * 0.8 * dt; k.x = k.x >= 0 ? 1.9 : -1.9; k.vx = 0; } else { k.z = k.z >= 0 ? 3.2 : -3.2; k.vz = 0; } }   // 키보드로 차 옆구리를 밀면 가까운 끝(앞·뒤)으로 미끄러져 돌아간다 · 우리 차와 겹치지 않게
  // 방향(11/10 2차, V0 처럼): 늘 길 방향을 보고 옆으로 움직일 때만 핸들을 살짝 꺾는다(최대 약 25°). 쏠 때 몸을 돌리지 않는다(전: 옆으로 크게 돌거나 쏜 방향이 남아 드리프트 자세로 달렸다)
  { const want = clamp(Math.atan2(k.vx * 0.5, G.v + 6), -0.45, 0.45); k.face += (want - k.face) * Math.min(1, dt * 8); }
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pointerLocal(e) {   // 화면 좌표 → 땅 위 자리 → 우리 차 기준 (x, z)
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.02) return null;
  const tt = (0.8 + FLY * 0.5 - o.y) / d.y, wx = o.x + d.x * tt, wz = o.z + d.z * tt;
  let z = 0; for (let i = 0; i < 3; i++) { const c = cs(G.sm + z), p = P(G.sm + z, 0, 0, v1); z += (wx - p.x) * c.tx + (wz - p.z) * c.tz; }
  const c = cs(G.sm + z), p = P(G.sm + z, 0, 0, v1); return { x: (wx - p.x) * -c.tz + (wz - p.z) * c.tx, z };
}
// 손가락마다 따로 본다(한 손가락으로 끌면서 다른 손가락으로 톡). 꾹 누르기는 가장 나중에 댄, 아직 안 끈 손가락 하나만 센다(G.holdId)
const downs = new Map();
const endHold = id => { if (G.holdId === id) { G.holdId = null; G.holding = false; G.hold = 0; G.aim = null; } };
canvas.addEventListener('pointerdown', e => { if (!G.on) return; snd.unlock(); G.lastTapT = G.t; try { canvas.setPointerCapture(e.pointerId); } catch { /* 잡지 못해도 진행 */ } const l = pointerLocal(e); downs.set(e.pointerId, { x: e.clientX, y: e.clientY, drag: false, l }); G.holdId = e.pointerId; G.holding = true; G.hold = 0; G.aim = l; });
canvas.addEventListener('pointermove', e => {
  const d = downs.get(e.pointerId); if (!d) { if (e.pointerType === 'mouse' && G.on) G.hover = pointerLocal(e); return; }   // 마우스는 누르지 않아도 겨눔 고리가 따라온다
  const l = pointerLocal(e); if (!l) return;
  // 마우스는 끌어도 이동하지 않는다(이동 = WASD, 마우스 = 겨누고 쏘기). 손가락만 끌기 = 이동(11/10: 마우스를 조금만 움직여도 끌기가 돼서 쏘기가 씹혔다)
  if (e.pointerType !== 'mouse' && !d.drag && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) { d.drag = true; endHold(e.pointerId); }
  if (d.drag) { G.kid.tx = l.x; G.kid.tz = l.z; G.queue = null; } else if (G.holdId === e.pointerId) G.aim = l;
});
// 톡: 닿는 거리면 바로 던지고, 멀면 그쪽으로 달려가서 던진다(손가락 하나로도 이동과 쏘기가 이어지게)
function tapShot(x, z, big2, stay = false) {   // stay = 마우스: 멀어도 달려가지 않고 그 방향 사거리 끝으로 바로 던진다
  const k = G.kid; let f = null, best = 3.0;
  for (const o of G.foes) if (o.state !== 'bubble') { const d = Math.hypot(o.x - x, o.z - z) - o.m.rad * 0.5; if (d < best) { best = d; f = o; } }
  const ch = G.charge, near = Math.hypot((f ? f.x : x) - k.x, (f ? f.z : z) - k.z) <= RANGE + (f ? f.m.rad * 0.5 : 0);
  if ((near || stay) && fire(x, z, big2, false, ch)) { G.queue = null; return true; }
  G.queue = { x, z, f, big: big2, ch, t: G.t, stay }; return false;   // 멀거나 아직 재장전 중이면 예약해 둔다(update 가 닿는 순간·장전되는 순간 던진다. 모은 정도 ch 도 함께)
}
const lift = e => { const d = downs.get(e.pointerId); if (!d) return; downs.delete(e.pointerId); const l = pointerLocal(e) ?? d.l; if (!d.drag && giantTap(e)) greetGiant(); else if (!d.drag && l) tapShot(l.x, l.z, G.holdId === e.pointerId && G.hold >= 0.35, e.pointerType === 'mouse'); endHold(e.pointerId); };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', e => { downs.delete(e.pointerId); endHold(e.pointerId); });
addEventListener('keydown', e => {
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) { if (paused) resumeGame(); else pauseGame(); } return; }
  if (!G.on) return;
  keys.add(e.code);
  if (!e.repeat && (e.code === 'Digit1' || e.code === 'KeyQ')) useSkill(0);
  if (!e.repeat && (e.code === 'Digit2' || e.code === 'KeyE')) useSkill(1);
  if (!e.repeat && (e.code === 'Digit3' || e.code === 'KeyR')) useSkill(2);
  if (!e.repeat && (e.code === 'Digit4' || e.code === 'KeyF')) useSkill(3);
  if (e.code === 'Space') { e.preventDefault(); G.lastTapT = G.t; const f = nearestFoe(RANGE); if (f) fire(f.x, f.z); }
});
addEventListener('keyup', e => keys.delete(e.code));
// 급한 순서: 매달림 → 예고 중(웅크림·던지기·돌진·입 벌림) → 그 밖 → 아직 기다리는 것
const urgent = f => (f.state === 'cling' ? 0 : f.state === 'crouch' || f.state === 'windup' || f.state === 'charge' || (f.kind === 'trike' && f.state === 'wait' && f.z < 30) ? 1 : f.state === 'leap' ? 9 : f.state === 'wait' ? 3 : 2);
function nearestFoe(maxD = 1e9) { let b = null, bs = 1e9; const k = G.kid; for (const f of G.foes) if (!['bubble', 'flee', 'tumble'].includes(f.state) && f.z < 34 && Math.hypot(f.x - k.x, f.z - k.z) < maxD + f.m.rad) { const s = urgent(f) * 100 + Math.hypot(f.x, f.z); if (s < bs) { bs = s; b = f; } } return b; }
function botStep(dt) {   // 시험·녹화용 자동 조작: 급한 상대부터, 사거리 안으로 다가가서 쏜다. 상대를 바꿀 때는 react 초 쉬고, 큰 물풍선은 0.6초 모은다
  const B = G.bot, k = G.kid; G.botT -= dt; G.botSw -= dt; G.botSk -= dt;
  // 스킬: 체력이 40 밑이면 고치기, 가까이 공룡이 5마리 넘게 몰리면 물폭탄(카드가 모자라면 안 쓴다). 4초에 한 번까지
  if (G.botSk <= 0 && ((G.hp < 40 && useSkill(0)) || (G.hp < 90 && G.muds.some(m => m.age / m.T > 0.45) && useSkill(2)) || (G.star <= 0 && G.foes.some(o => !['bubble', 'flee', 'wait', 'tumble'].includes(o.state) && Math.hypot(o.x, o.z) < 20) && useSkill(3)) || (G.foes.filter(o => !['bubble', 'flee', 'wait', 'tumble'].includes(o.state) && Math.hypot(o.x, o.z) < 20).length >= 5 && useSkill(1)))) G.botSk = 4;
  const cand = nearestFoe(), cur = G.botTgt && !G.botTgt.dead && !['bubble', 'flee', 'tumble'].includes(G.botTgt.state) ? G.botTgt : null;
  if (cand !== cur && (!cur || !cand || urgent(cand) < urgent(cur))) { G.botTgt = cand; G.botSw = B.react; G.botCh = 0; G.charge = 0; } else G.botTgt = cur ?? cand;
  const f = G.botTgt, mud = B.block && G.muds.find(m => m.age / m.T > 0.25), hunter = B.dodge && G.foes.find(o => o.kidT && (o.state === 'crouch' || o.state === 'leap'));
  if (hunter) { k.tx = hunter.tx + (hunter.tx > 0 ? -4.5 : 4.5); k.tz = hunter.tz + 2.5; }
  else if (G.shock && B.dodge && k.z < 3) { k.tx = 4; k.tz = 7; }
  else if (mud) { k.tx = Math.sign(mud.x0) * 2.3; k.tz = 0.4; }
  else if (f && Math.hypot(f.x - k.x, f.z - k.z) < RANGE + f.m.rad * 0.5 - 1.5) { k.tx = k.x; k.tz = k.z; }   // 닿는 거리면 그 자리에서 쏜다
  else if (f) { const s = Math.sign(f.x || 1); k.tx = clamp(Math.abs(f.x) < 6 ? f.x + s * 4.5 : f.x - s * 5, -8.5, 8.5); k.tz = clamp(f.z - 3, -9, 11); }   // 멀면 다가간다(가까운 상대는 바깥쪽에서, 먼 상대는 안쪽에서 5m 거리)
  else { k.tx = -4; k.tz = 2; }
  if (!f && G.giant && !G.giant.gave && Math.abs(G.giant.z) < 40 && G.botT <= 0 && greetGiant()) { G.botT = B.gap; return; }   // 상대가 없으면 초거대 공룡에게 인사
  if (!f || G.botSw > 0) return;
  if (!B.multi && Math.hypot(k.tx - k.x, k.tz - k.z) > 2.5) { G.botCh = 0; G.charge = 0; return; }   // 움직이는 동안에는 못 쏜다
  const inR = Math.hypot(f.x - k.x, f.z - k.z) < RANGE + f.m.rad * 0.5 - 0.5;
  if (G.botCh > 0) { G.botCh -= dt; G.charge = clamp((0.6 - G.botCh - 0.15) / 0.75, 0, 1); if (G.botCh <= 0) { if (inR) fire(f.x, f.z, true); G.charge = 0; G.botT = B.gap; } return; }
  if (G.botT > 0 || !inR) return;
  const crowd = f.state !== 'cling' && G.foes.some(o => o !== f && o.state !== 'bubble' && Math.hypot(o.x - f.x, o.z - f.z) < 4.2);
  if (B.big && ((crowd && G.botN++ % 3 === 0) || (f.kind === 'trike' && f.acc < 5 && f.state !== 'stun') || f.kind === 'stego')) { G.botCh = 0.6; return; }
  const miss = (G.shots * 37 + 11) % 100 < B.miss;
  fire(f.x + (miss ? (G.shots % 2 ? 4 : -4) : 0), f.z - (miss ? 3.5 : 0)); G.botT = B.gap;
}

// ── 한 프레임 ──
let mood = null; const moodT = newMood(), camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let camFirst = true, bossK = 0;
// raw = 멈춤(hitstop)으로 느려지지 않은 시간: 탈것 조작은 늘 제 속도. 출발 3초를 세는 동안에도 탈것은 움직일 수 있다(전에는 입력이 3초 동안 안 먹었다)
function update(dt, raw = dt) {
  if (paused || sig.gear !== 'P' || G.finished) return;
  if (G.count > 0) { if (!G.bot) kidStep(raw); const b = Math.ceil(G.count); G.count -= dt; const n = Math.max(0, Math.ceil(G.count)); if (n !== b) { snd.count(n); big(n ? String(n) : '출발!', n ? 0 : 800); if (!n) snd.horn(); } return; }
  G.t = Math.min(T_END, G.t + dt); G.v = G.t < T_DRIVE ? V : V * Math.max(0, 1 - (G.t - T_DRIVE) / 7); G.sm += G.v * dt;
  G.heat = clamp(G.heat + (G.t - G.hurtT > 3 ? T.rise * dt : 0), -1, G.hp < 25 ? -1 : G.hp < 45 ? 0 : 2);
  // 멀리 톡 한 것: 닿는 데까지 달려가서 던진다(1.5초 안에 못 닿으면 그만둔다)
  if (G.queue) { const q = G.queue, k = G.kid, qx = q.f && !q.f.dead ? q.f.x : q.x, qz = q.f && !q.f.dead ? q.f.z : q.z, d = Math.hypot(qx - k.x, qz - k.z); if (G.t - q.t > 1.5 || k.stun > 0) G.queue = null; else if (q.stay || d <= RANGE + (q.f ? q.f.m.rad * 0.5 : 0)) { if (fire(qx, qz, q.big, false, q.ch)) G.queue = null; } else { const u = (d - (RANGE - 2)) / d; k.tx = k.x + (qx - k.x) * u; k.tz = k.z + (qz - k.z) * u; } }
  G.inv = Math.max(0, G.inv - dt); G.star = Math.max(0, G.star - dt); G.shieldT = Math.max(0, G.shieldT - dt); G.comboT -= dt; if (G.comboT <= 0 && G.combo > 0) { G.combo--; G.comboT = 0.3; }
  while (G.planI < plan.length && plan[G.planI].t <= G.t && G.t < T_DRIVE - 6) spawn(plan[G.planI++]);
  // 보스를 일찍 잡으면 도착 전까지 랩터 떼가 이어진다(빈 시간이 없게)
  if (G.bossDone && G.t > G.extraT && G.t < T_DRIVE - 12) { G.extraT = G.t + 6.5; { const kk = ['stego', 'raptor', 'para', 'trike', 'raptor', 'stego'][G.extraN % 6]; spawn({ kind: kk, side: G.extraN % 2 ? 1 : -1, n: kk === 'raptor' ? 3 : 1, hunter: G.extraN % 2 === 1 }); } G.extraN++; }   // 여러 종을 돌려 가며
  if (G.t >= T_DRIVE && !G.arrived) { G.arrived = true; big('도착!', 1600); snd.win(); fx.confetti(innerWidth / 2, innerHeight * 0.32, 40, 260); for (const f of G.foes) if (f.state !== 'bubble' && f.kind !== 'trex') { setS(f, 'flee'); f.line = null; } G.muds.length = 0; }
  // 쉼터(휴게소 기록): 지나가면 체력 회복
  for (const s of rests) if (!G['rest' + s] && G.sm > s) { G['rest' + s] = true; G.hp = Math.min(100, G.hp + 35); snd.heal(); toast('쉼터에서 한숨 돌렸어요! 체력 +35', 2400); pop('+35', 'good', 0, 0, 3.2); }
  if (G.bot) botStep(dt); kidStep(raw);
  // 자동 쏘기(시작 화면에서 고름): 손은 이동·꾹(큰 물풍선)·스킬만. 사거리 안 가장 급한 공룡에게 0.32초마다 작은 물풍선
  if (AUTO && !G.bot && !G.holding && G.kid.cd <= 0 && G.t - G.autoShotT > 0.32 && G.t < T_DRIVE) { const f = nearestFoe(RANGE - 0.5); if (f && f.kind !== 'stego' && fire(f.x, f.z, false, true)) G.autoShotT = G.t; }
  if (G.holding) { G.hold += dt; G.charge = clamp((G.hold - 0.15) / 0.75, 0, 1); if (G.charge >= 1 && !G.full) { G.full = true; snd.charged(); } } else { G.full = false; if (!G.bot) G.charge = 0; }
  if (G.star > 0 && G.kid.cd <= 0) { const f = nearestFoe(RANGE - 1); if (f) fire(f.x, f.z, false, true); }
  // 도우미: 4초 넘게 손을 안 대고 매달린 공룡이 있으면 대신 한 발(느리다)
  G.autoT -= dt; const cl = G.foes.find(f => f.state === 'cling'); if (cl && G.autoT <= 0 && !G.bot && G.kid.cd <= 0 && G.t - G.lastTapT > 4) { fire(cl.x, cl.z, false, true); G.autoT = 1.6; }
  tele.length = 0;
  for (const f of G.foes) foeStep(f, dt);
  for (const f of G.foes) if (f.dead) { f.m.dispose(); if (f === G.boss) { G.boss = null; $('bossBox').classList.remove('on'); } }   // 보스가 어떤 길로 사라지든 보스 화면을 걷는다
  G.foes = G.foes.filter(f => !f.dead);
  // 포효 충격파: 고리가 퍼진다. 우리 차 뒤쪽에 있으면 빙글
  if (G.shock) { const sh = G.shock, k = G.kid; sh.r += 17 * dt; if (!sh.hit && Math.abs(Math.hypot(k.x - sh.x, k.z - sh.z) - sh.r) < 1.3 && k.z < 0.5 && k.stun <= 0) { sh.hit = true; k.stun = 0.9; snd.stun(); pop('빙글!', 'bad', k.x, k.z, 2.6); } if (sh.r > 24) G.shock = null; }
  // 초거대 공룡: 호수를 건너는 움직이는 지형(발소리와 흔들림)
  if (G.giant) { const g = G.giant; g.z -= (G.v - g.v) * dt; g.m.move(g.v); g.m.update(dt); g.stepT -= dt; if (g.stepT <= 0 && Math.abs(g.z) < 55) { g.stepT = 1.25; snd.stomp(); G.shake = Math.max(G.shake, 0.22 * (1 - Math.abs(g.z) / 60)); burst(g.x - 6, g.z + 4, 0.2, 16, 7); } if (g.z < -95) { g.m.dispose(); G.giant = null; } }
  // 물풍선
  for (const b of G.balloons) {
    b.age += dt; const u = Math.min(1, b.age / b.T), tx = b.gt && G.giant ? G.giant.x - 3 : b.tgt && !b.tgt.dead ? b.tgt.x : b.mud && !b.mud.dead ? b.mud.x : b.tx, tz = b.gt && G.giant ? G.giant.z : b.tgt && !b.tgt.dead ? b.tgt.z : b.mud && !b.mud.dead ? b.mud.z : b.tz, ty = b.gt ? 8 : b.mud && !b.mud.dead ? b.mud.y : 0.6;
    b.x = lerp(b.x0, tx, u); b.z = lerp(b.z0, tz, u); b.y = lerp(b.y0, ty, u) + Math.sin(u * Math.PI) * (b.big ? 2.6 : 1.5) * Math.min(1, b.T / 0.4);
    for (const m of G.muds) if (!m.dead && Math.hypot(m.x - b.x, m.z - b.z) < 1.5 && Math.abs(m.y - b.y) < 1.9) { m.dead = true; blocked(m.x, m.z, m.y); b.done = true; burst(b.x, b.z, b.y, 8, 4); }
    if (u >= 1 && !b.done) { b.done = true; if (b.gt) giantHit(); else splash(b.x, b.z, b.y, b.r, b.dmg, b.big); }
  }
  G.balloons = G.balloons.filter(b => !b.done);
  // 진흙: 던진 공룡 쪽 옆구리로 날아온다. 내려올 때 탈것이 그 사이에 있으면 받아낸다
  for (const m of G.muds) { if (m.dead) continue; m.age += dt; const u = Math.min(1, m.age / m.T); m.x = lerp(m.x0, m.tx, u); m.z = lerp(m.z0, m.tz, u); m.y = lerp(m.y0, 1.2, u) + Math.sin(u * Math.PI) * 5;
    tele.push([m.tx, m.tz, 1.5, u, '#b9772e']);
    if (u > 0.6 && Math.hypot(G.kid.x - m.x, G.kid.z - m.z) < 2.2 && G.kid.stun <= 0) { m.dead = true; blocked(m.x, m.z, m.y); }
    else if (u >= 1) { m.dead = true; hurt(T.mud, '철퍽!', 'mud'); snd.mud(); const s = document.createElement('div'); s.className = 'splat'; const w = 90 + ((G.shots * 37) % 80); s.style.cssText = `width:${w}px;height:${w * 0.8}px;left:${20 + ((G.blocks * 53 + G.shots * 17) % 60)}%;top:${25 + ((G.shots * 29) % 40)}%`; $('mud').appendChild(s); setTimeout(() => s.remove(), 2600); } }
  G.muds = G.muds.filter(m => !m.dead);
  // 카드: 떠 있다가 다가가면(또는 2.4초 뒤) 손패로
  for (const c of G.cards) { c.age += dt; if (c.age < 0) continue; const k = G.kid, d = Math.hypot(k.x - c.x, k.z - c.z); if (d < 6 || c.age > 2.4) { const sp = Math.min(1, dt * (5 + c.age * 3)); c.x += (k.x - c.x) * sp; c.z += (k.z - c.z) * sp; c.y += (1.8 + FLY - c.y) * sp; } else c.y += (2.6 + Math.sin(G.t * 4) * 0.2 - c.y) * Math.min(1, dt * 4); if (d < 1.1) { c.got = true; collect(c); } }
  G.cards = G.cards.filter(c => !c.got);
  // 체력이 낮으면 경보
  G.minHp = Math.min(G.minHp, G.hp); G.heatMax = Math.max(G.heatMax, G.heat);
  if (G.hp < 35 && G.hp > 0) { G.alarmT -= dt; if (G.alarmT <= 0) { G.alarmT = 1.0; snd.alarm(); } }
  if (G.t >= T_END && !G.finished) finish();
}
const compose = (im, i, p, rx, ry, rz, sx, sy, sz) => im.setMatrixAt(i, M4.compose(p, Q4.setFromEuler(E4.set(rx, ry, rz, 'YXZ')), S4.set(sx, sy ?? sx, sz ?? sx)));
function render(dt, raw) {
  const t = G.t, sm = G.sm, k = G.kid, clings = G.foes.filter(f => f.state === 'cling').length;
  G.kick = Math.max(0, G.kick - raw * 3); G.shake = Math.max(0, G.shake - raw);
  // 우리 차: 매달리면 흔들리고, 맞으면 덜컹
  car.root.position.copy(P(sm, 0, 0.02 + Math.abs(Math.sin(t * 22)) * 0.03 * (clings ? 1 : 0.2), v0)); car.root.rotation.set(0, head(sm), Math.sin(t * 31) * 0.035 * clings + Math.sin(t * 40) * 0.08 * G.kick, 'YXZ'); car.roll(G.v * dt);
  carRing.position.copy(v0).setY(0.12); carRing.material.opacity = G.inv > 0 ? 0.9 : 0.3 + (G.hp < 35 ? Math.abs(Math.sin(t * 8)) * 0.5 : 0); carRing.material.color.set(G.inv > 0 ? '#8ff0aa' : G.hp < 35 ? '#ff3b30' : '#ffd23f');
  // 체력이 낮으면 보닛에서 김이 난다(더 낮으면 검은 연기)
  if (G.on && dt > 0 && G.hp < 55 && !G.finished) { G.smokeT -= raw; if (G.smokeT <= 0 && G.drops.length < 400) { G.smokeT = G.hp < 30 ? 0.06 : 0.15; const h = head(sm); G.drops.push({ p: loc((G.smokeN++ % 3 - 1) * 0.3, 1.9, 1.25, v1).clone(), vx: Math.sin(h) * G.v * 0.8, vy: 1.6, vz: Math.cos(h) * G.v * 0.8, life: 0.9, col: G.hp < 30 ? '#5d626b' : '#eef3f6', g: -1.2, s: 2.4 }); } }
  // 아이 탈것(둘레의 흰 고리 = 물풍선이 닿는 거리)
  kidM.root.position.copy(loc(k.x, k.z, 0.02 + FLY + (plane ? Math.sin(t * 2.4) * 0.25 : 0), v0)); kidM.root.rotation.set(plane ? -k.vz * 0.012 : 0, head(sm + k.z) - k.face + k.spin, k.vx * (plane ? 0.035 : -0.012), 'YXZ'); kidM.roll(Math.hypot(k.vx, G.v + k.vz) * dt); kidM.tick?.(t);
  rangeRing.position.copy(v0).setY(0.11);
  chargeRing.visible = G.charge > 0.03; if (chargeRing.visible) { chargeRing.position.copy(v0).setY(0.14); chargeRing.scale.setScalar(0.6 + G.charge * 1.5); chargeRing.material.color.set(G.charge >= 1 ? '#ffd23f' : '#5ec8ff'); }
  const am = G.aim ?? G.hover; aimRing.visible = !!am && G.on && !G.finished; if (aimRing.visible) { const far = Math.hypot(am.x - k.x, am.z - k.z) > RANGE + 1.5; aimRing.material.color.set(far ? '#ff8a7a' : '#ffffff'); aimRing.position.copy(loc(am.x, am.z, 0.16, v1)); aimRing.scale.setScalar((G.charge > 0.03 ? 1 + G.charge * 3.2 : 1) * (1 + Math.sin(t * 12) * 0.06)); }
  // 공룡: 달리는 쪽으로 부드럽게 돌고, 웅크릴 때는 납작해지고, 맞으면 순간 움찔한다
  let bi = 0;
  for (const f of G.foes) {
    f.fs = f.fs === undefined || f.state === 'bubble' || f.state === 'tumble' ? f.face : f.fs + wrap(f.face - f.fs) * Math.min(1, raw * 9);
    const r = f.m.root; r.position.copy(loc(f.x, f.z, f.y, v0)); r.rotation.set(f.state === 'cling' ? -0.5 : 0, head(sm + f.z) - f.fs, 0, 'YXZ');
    const sq = f.state === 'crouch' ? 1 - 0.2 * Math.min(1, f.st / 0.3) : 1, pk = f.stag / 0.2, w = (1 + (1 - sq) * 0.4) * (1 + pk * 0.1); r.scale.set(w, sq * (1 - pk * 0.1), w);
    if (f.state === 'bubble' && bi < 12) { v0.y += f.m.height * 0.5; compose(bubbleIM, bi++, v0, 0, 0, 0, f.m.height * 0.72 * Math.min(1, f.st * 4 + 0.3)); }
    f.near = f.near || (Math.hypot(f.x, f.z) < 3.4);
  }
  bubbleIM.count = bi; bubbleIM.instanceMatrix.needsUpdate = true;
  if (G.giant) { const g = G.giant; g.m.root.position.copy(loc(g.x, g.z, -1.6, v0)); g.m.root.rotation.y = head(sm + g.z); }
  // 예고 원(테 + 차오르는 속)과 돌진 줄, 충격파
  if (G.shock) tele.push([G.shock.x, G.shock.z, G.shock.r, -1, '#ffb23c']);
  let ti = 0, fi = 0; for (const [x, z, r, u, col] of tele) { if (ti >= 24) break; loc(x, z, 0.14, v0); compose(teleIM, ti, v0, 0, 0, 0, r); teleIM.setColorAt(ti++, C4.set(col)); if (u >= 0 && fi < 24) { v0.y = 0.13; compose(fillIM, fi, v0, 0, 0, 0, r * Math.min(1, u)); fillIM.setColorAt(fi++, C4.set(col)); } }
  teleIM.count = ti; fillIM.count = fi; teleIM.instanceMatrix.needsUpdate = fillIM.instanceMatrix.needsUpdate = true; if (ti) teleIM.instanceColor.needsUpdate = true; if (fi) fillIM.instanceColor.needsUpdate = true;
  let si = 0; for (const f of G.foes) if (f.line && si < 4) { const [x, z, x2, z2] = f.line, len = Math.hypot(x2 - x, z2 - z); loc((x + x2) / 2, (z + z2) / 2, 0.13, v0); compose(stripIM, si++, v0, 0, head(sm + z) + Math.atan2(x2 - x, z2 - z), 0, 2.6, 1, len); }
  stripIM.count = si; stripIM.instanceMatrix.needsUpdate = true; stripIM.material.opacity = 0.3 + Math.abs(Math.sin(t * 12)) * 0.3;
  // 물풍선 · 진흙 · 카드 · 물방울
  G.balloons.forEach((b, i) => { if (i >= 80) return; compose(balloonIM, i, loc(b.x, b.z, b.y, v0), 0, 0, 0, b.big ? 1.9 : 1, (b.big ? 1.9 : 1) * 1.12); balloonIM.setColorAt(i, C4.set(b.big ? '#5ec8ff' : COLORS[b.col % 6])); });
  balloonIM.count = Math.min(80, G.balloons.length); balloonIM.instanceMatrix.needsUpdate = true; balloonIM.instanceColor.needsUpdate = true;
  G.muds.forEach((m, i) => { if (i < 16) compose(mudIM, i, loc(m.x, m.z, m.y, v0), t * 5, t * 3, 0, 1); }); mudIM.count = Math.min(16, G.muds.length); mudIM.instanceMatrix.needsUpdate = true;
  let ci = 0; for (const c of G.cards) if (c.age >= 0 && ci < 16) { compose(cardIM, ci, loc(c.x, c.z, c.y, v0), 0, t * 5 + ci, 0.15, 1); cardIM.setColorAt(ci++, C4.set(KIND[c.kind].col)); } cardIM.count = ci; cardIM.instanceMatrix.needsUpdate = true; if (ci) cardIM.instanceColor.needsUpdate = true;
  let di = 0; for (const d of G.drops) { d.life -= dt; d.p.x += d.vx * dt; d.p.y += d.vy * dt; d.p.z += d.vz * dt; d.vy -= (d.g ?? 20) * dt; if (d.life > 0 && di < 420) { compose(dropIM, di, d.p, 0, 0, 0, (0.6 + d.life) * (d.s ?? 1)); dropIM.setColorAt(di++, C4.set(d.col)); } } G.drops = G.drops.filter(d => d.life > 0);
  dropIM.count = di; dropIM.instanceMatrix.needsUpdate = true; if (di) dropIM.instanceColor.needsUpdate = true;
  // 카메라: 우리 차 뒤 위. 보스가 뒤에서 쫓아오면 더 뒤·더 위로 물러나 보스 등 너머로 우리 차를 본다(길 위에 머물러 나무에 가리지 않는다)
  bossK += ((G.boss ? 1 : 0) - bossK) * Math.min(1, raw * 1.6);
  // 11/10 2차(V0 처럼): 카메라가 탈것을 반쯤 따라간다(앞뒤 절반 · 옆 0.35) → 우리 차에 붙어 가는 느낌 대신 내가 모는 느낌. 보스 때는 우리 차 기준으로 돌아간다
  const tn = inTunnel(sm) ? 1 : 0, fk = 1 - bossK, an = sm + k.z * 0.5 * fk, p = P(an - lerp(15.5, 25, bossK), lerp(1.0, 4, bossK) + k.x * 0.35 * fk, lerp(12.8 - tn * 3.5, 19, bossK), v0), l = P(an + lerp(6.5, -2.5, bossK), k.x * 0.2 * fk, 1.2, v1);
  if (camFirst) { camPos.copy(p); camLook.copy(l); camFirst = false; } const a = 1 - Math.exp(-raw * 5); camPos.lerp(p, a); camLook.lerp(l, a);
  fx.shield(P(sm, 0, 0.02, SV), head(sm), Math.min(1, G.shieldT * 4) * (G.shieldT < 0.7 ? 0.55 + 0.45 * Math.sin(performance.now() * 0.03) : 1), raw);   // 방어막(끝나기 0.7초 전부터 깜박)
  camera.position.copy(camPos); fx.applyCamera(camera, G.shake, raw, camLook); fx.update(dt);   // 흔들림 · 기울기 · 시야 펀치 · 고리(src/gfx/juice.js)
  // 하늘·빛: 기록 시각에 따라 흐른다(v1 과 같은 규칙). 터널 안은 어둡다
  const sLv = sm / WS, rain = lv.rains.some(r => sLv >= r.s1 && sLv <= r.s2), tg = moodTarget(lv, t / TF, sLv, rain, moodT);
  mood = mood ? mixMood(mood, tg, 1 - Math.exp(-raw * 1.6)) : mixMood(newMood(), tg, 1);
  const hz = sky.apply(mood); scene.fog.color.copy(hz); scene.background = hz; post.gradeWith(mood); post.final.uniforms.uExposure.value = Math.max(mood.exposure, 0.98);   // 11/11 밤 대표 "화면이 어둡다, 야간에 달리는 것 같다": 밤 기록이어도 아이 눈에 잘 보이는 밝기 아래로는 내려가지 않는다(밤 색은 그대로)
  sky.update(camera, t);   // 11/12 A4: 위 주석 끝에 묻혀 돌지 않던 하늘 갱신(하늘 위치 · 시간)을 실행문으로 되살렸다
  P(sm, 0, 0, v0); sun.target.position.copy(v0); sun.position.copy(v0).addScaledVector(sky.u.uSunDir.value, 190); sun.intensity = mood.sunI; sun.color.setRGB(mood.sun.x, 0.896 * mood.sun.y / 0.93, 0.716 * mood.sun.z / 0.78); hemi.intensity = Math.max(mood.hemiI, 0.85) * (TOON ? 1.3 : 1); hemi.color.copy(mood.hemi); scene.environmentIntensity = Math.max(mood.env, 0.4) * (TOON ? 0.6 : 1);
  stage.update(sm);
  if (warm && ++warmN > 2) { warm.forEach(d => d.dispose()); warm = null; }   // 미리 데우기 끝
  post.render(scene, camera, t, { focus: camera.position.distanceTo(P(sm, 0, 1, v1)), blur: 0.5 });
  // HUD
  G.hpLag += (G.hp - G.hpLag) * Math.min(1, raw * 2.2);
  $('hpBar').style.width = `${G.hp}%`; $('hpLag').style.width = `${Math.max(G.hp, G.hpLag)}%`; $('hpNum').textContent = Math.ceil(G.hp); $('hpBox').classList.toggle('low', G.hp < 35);
  $('clingN').textContent = clings ? `매달린 공룡 ${clings}마리 — 체력이 닳고 있어요!` : G.inv > 0 ? '잠깐 안전해요' : '';
  const rem = Math.max(0, T_END - t); $('clock').textContent = `${Math.floor(rem / 60)}:${String(Math.floor(rem % 60)).padStart(2, '0')}`; $('progBar').style.width = `${Math.min(1, t / T_DRIVE) * 100}%`;
  $('score').textContent = G.score.toLocaleString(); $('combo').textContent = G.combo >= 3 ? `연속 ${G.combo}` : G.star > 0 ? '세 갈래!' : G.shieldT > 0 ? '방어막!' : '';
  const sig = `${G.hand.length}:${G.skills}`; if (sig !== G.rcShown) { G.rcShown = sig; SKILLS.forEach((s, i) => { const pk = skillPick(s), el = $('sk' + i); el.classList.toggle('ready', !!pk.cards); el.querySelector('u').textContent = `${pk.have}/${pk.need}`; }); }   // 기술 단추: 손패가 바뀔 때만 다시 센다
  $('help').classList.toggle('off', G.t > 14);   // 도움말은 처음 14초만(화면이 붐비지 않게)
  if (G.boss) $('bossBar').style.width = `${Math.max(0, G.boss.hp / G.boss.max) * 100}%`;
}
function finish() {
  G.finished = true; G.on = false; diaryFinish(log, G, { canSave: () => sig.gear === 'P' });
  $('pauseGame').hidden = true;
  const total = G.hand.length;
  $('resTitle').textContent = G.respawns === 0 && G.hp >= 60 ? '우리 차를 완벽하게 지켰어요' : G.respawns <= 1 ? '우리 차를 잘 지켰어요' : '우리 차와 끝까지 함께 왔어요'; $('resLine').textContent = `${log.from} → ${log.to} · 점수 ${G.score.toLocaleString()}`;
  // 도감: 공룡 6종 × 등급 3칸(금·은·동). 모은 칸은 그림과 장수, 못 모은 칸은 흐리게
  let filled = 0;
  $('resCards').innerHTML = Object.keys(KIND).map(kind => `<div class="col"><small>${KIND[kind].short}</small>${['A', 'B', 'C'].map(g => { const n = G.grades[kind + g] ?? 0; if (n) filled++; return `<div class="hc k-${kind} g-${g}${n ? '' : ' none'}">${cardHTML(kind, g)}${n ? `<span>×${n}</span>` : ''}</div>`; }).join('')}</div>`).join('');
  $('resStat').textContent = `모은 카드 ${total}장 · 이번 판 도감 ${filled}/18칸`;   // 18 = 공룡 6종 × 금 · 은 · 동(종 수가 아니라 칸 수)
  setTimeout(() => { $('result').hidden = false; }, 1400);
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (!gate.open) { last = now; return; }
  const raw = Math.min(0.05, (now - last) / 1000); last = now; let dt = raw;
  if (G.stop > 0) { G.stop -= raw; dt = raw * 0.3; }   // 맞는 순간 아주 잠깐 느려진다(타격감). 11/10 2차: 멈춤(5%) → 느린 동작(30%) — 화면이 서는 버벅임 대신
  if (G.on) update(dt, raw);
  render(G.on ? dt : 0, raw);
}
$('fromTo').textContent = `${log.from.replace('시청', '')} → ${log.to.replace('시청', '')}`;
$('startSub').textContent = `${log.date} · ${log.from} → ${log.to}`; diaryStart(log);
function clearControls() {
  keys.clear(); downs.clear(); G.holdId = null; G.holding = false; G.hold = 0; G.charge = 0; G.aim = null; G.hover = null; G.queue = null;
  G.kid.tx = G.kid.x; G.kid.tz = G.kid.z; G.kid.vx = 0; G.kid.vz = 0;
}
function updatePause() {
  const driving = sig.gear !== 'P';
  $('go').disabled = driving;
  $('resumeGame').disabled = driving;
  $('resumeGame').textContent = started ? '이어서 하기' : '시작 화면으로';
  $('pauseTitle').textContent = sig.gear === '?' ? '차량 상태 확인 중' : driving ? '주행 중' : '일시정지';
  $('pauseHint').textContent = sig.gear === '?' ? '이용 허용을 확인하면 이어서 할 수 있어요.' : driving ? '주차한 뒤에 이어서 할 수 있어요.' : '놀이를 끝내기 전에 나가면 이번 카드는 저장되지 않아요.';
  $('pauseHint').hidden = !driving && !started;
  $('demoGear').hidden = sig.native;
  $('demoGear').textContent = `${driving ? '주행 중 (D)' : '주차 중 (P)'} · 바꾸기`;
}
function pauseGame() {
  if (G.finished) return;
  G.on = false; paused = true; clearControls(); snd.halt(); updatePause(); $('pauseMenu').hidden = false;
  (sig.gear === 'P' ? $('resumeGame') : $('leaveGame')).focus();
}
function resumeGame() {
  if (sig.gear !== 'P' || G.finished) return;
  paused = false; $('pauseMenu').hidden = true; G.on = started; last = performance.now();
  (started ? $('pauseGame') : $('go')).focus();
}
function beginGame() {
  if (sig.gear !== 'P') { pauseGame(); return; }
  snd.unlock(); started = true; paused = false; $('pauseMenu').hidden = true; $('start').hidden = true; G.on = true; last = performance.now();
}
$('go').addEventListener('click', beginGame);
$('pauseGame').addEventListener('click', pauseGame);
$('resumeGame').addEventListener('click', resumeGame);
$('demoGear').addEventListener('click', () => sig.toggle());
sig.on(gear => { updatePause(); if (gear !== 'P') { pauseGame(); snd.halt(); } });
addEventListener('blur', () => { if (G.on) pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.on) pauseGame(); });
$('again').addEventListener('click', () => location.reload());
// 돌아갈 곳(11/12 감사 S02): from=diary 면 그 일기, 그 밖에는 지도 위 이 여행의 공룡 카드. 시작 · 멈춤 · 결과가 같은 주소를 쓴다
const BACK = backHref('dino', LOG_ID, qs.get('from'), '../');
const startBack = $('startBack');
if (startBack) {
  startBack.href = BACK;
  startBack.textContent = qs.get('from') === 'diary' ? '← 일기로' : '← 지도로';
}
$('leaveGame').href = BACK;
if ($('resBack')) $('resBack').href = BACK;
// 스킬 단추(손가락·마우스) · 시작 화면의 우리 차 고르기
SKILLS.forEach((s, i) => $('sk' + i).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); snd.unlock(); useSkill(i); }));
function pickCar(name) {   // 그림만 바뀐다(규칙은 같다). 고른 것은 기억해 둔다
  car.root.visible = false; car = name === 'family' ? cars.family : kenney; car.root.visible = true;
  try { localStorage.setItem('v2car', car === cars.family ? 'family' : KNAME); } catch { /* 저장 못 해도 진행 */ }
  document.querySelectorAll('#carPick button').forEach(b => b.classList.toggle('on', (b.dataset.car === 'family') === (car === cars.family)));
}
document.querySelectorAll('#carPick button').forEach(b => b.addEventListener('click', () => pickCar(b.dataset.car)));
pickCar(car === cars.family ? 'family' : 'kenney');
function pickFire(mode) {   // 쏘기 방식: 직접 톡 / 자동(규칙은 같다 — 자동은 작은 물풍선만, 큰 물풍선·스킬은 손으로)
  AUTO = mode === 'auto'; try { localStorage.setItem('v2fire', mode); } catch { /* 저장 못 해도 진행 */ }
  document.querySelectorAll('#firePick button').forEach(b => b.classList.toggle('on', b.dataset.fire === mode));
  $('help').innerHTML = AUTO ? '<b>WASD·끌기</b> 이동 · 쏘기는 <b>자동</b><br><b>길게 누르기</b> 큰 물풍선 · <b>PC 1–4</b> 기술' : '<b>WASD·끌기</b> 이동 · <b>클릭·톡</b> 쏘기<br><b>길게 누르기</b> 큰 물풍선 · <b>PC 1–4</b> 기술';
}
document.querySelectorAll('#firePick button').forEach(b => b.addEventListener('click', () => pickFire(b.dataset.fire)));
pickFire(AUTO ? 'auto' : 'tap');
if (qs.has('auto') || qs.has('bot')) beginGame();
// 확인용 손잡이: 시간 건너뛰기 · 상태 보기
window.__v2 = { G, sig, pause: pauseGame, resume: resumeGame, plan, lake, tunnels, rests, V, T_DRIVE, T_END, useSkill, pickCar,step(n = 60, d = 1 / 60) { for (let i = 0; i < n; i++) update(d); }, renderer, scene, sun, hemi, post, camera, stage, get mood() { return mood; },
  // 창이 가려져 화면이 멈췄을 때(캡처용): n 프레임을 직접 돌리고 그린다
  run(n = 60, d = 1 / 60) { for (let i = 0; i < n; i++) { update(d); render(d, d); } },
  // 조건이 될 때까지 규칙만 돌린다 · 카메라를 제자리에 붙여 한 장 그린다(장면 확인용)
  until(fn, maxSec = 60) { for (let i = 0; i < maxSec * 60 && !fn(G); i++) update(1 / 60); return +G.t.toFixed(1); },
  snap() { camFirst = true; bossK = G.boss ? 1 : 0; render(0, 1 / 60); render(0, 1 / 60); return +G.t.toFixed(1); },
  stat() { return { t: Math.round(G.t), hp: Math.round(G.hp), minHp: Math.round(G.minHp), heat: +G.heat.toFixed(1), heatMax: +G.heatMax.toFixed(1), respawns: G.respawns, dmg: Object.fromEntries(Object.entries(G.damageBy).map(([key, n]) => [key, Math.round(n)])), clingSec: +G.clingT.toFixed(1), caught: G.caught, grades: G.grades, skills: G.skills, blocks: G.blocks, shots: G.shots, hits: G.hits, score: G.score }; },
  // 한 판을 끝까지 돌리고 15초마다 체력을 적는다(자동 조작 실측용)
  sim(total = 186) { const hp = []; for (let s = 0; s < total; s += 10) { this.step(600); hp.push(Math.round(G.hp)); } return { every10s: hp.join(' '), ...this.stat() }; } };
requestAnimationFrame(loop);
