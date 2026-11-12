// UFO 놀이 "우리 차를 지켜라 · UFO 편" — 판 (2026-11-11 · r2, 코덱스 리뷰 · 개선안 반영)
// 우리 차가 실제로 달린 기록의 길을 달리고, 아이는 주인공 비행기 한 대로 우리 차 둘레를 날며 UFO 를 막는다.
// r2 에서 바뀐 것:
//   · 아군 편대를 뺐다(생성 · 공격 · 통계 · 그리기 · 안내 모두). 비행기는 한 대다.
//   · 별빛 방울은 비행기 앞으로 저절로 나간다. 쏘는 순간 앞쪽 약 14° 안의 한 대에만 살짝 방향을 맞추고, 날아가는 동안 따라가지 않는다.
//     그래서 아이가 정하는 것은 "어디에 있을지"다(줄 맞추기 · 비키기 · 방울 가로막기 · 차 뒤로 가기).
//   · 가만히 꾹 누르고 있다가 떼면(손가락 · 마우스 · Space 모두 같은 함수) 큰 방울 하나. 모으는 동안 작은 방울은 쉰다.
//   · 자동 조준 · 미조작 구조 사격 · 세 갈래 · 기술 두 개 · 세트 물결을 뺐다. 카드 줍기만 저절로 한다.
//   · 규칙은 고정 간격(1/60초)으로만 돈다. 그리기는 규칙 값을 읽기만 한다 → 화면을 그렸는지 · 몇 프레임인지와 상관없이 같은 기록 · 같은 입력이면 같은 판 · 같은 카드.
//   · 처음 보는 UFO 는 혼자 나오고, 다음부터 아는 UFO 와 섞인다. 동시에 막을 위험은 2개까지(넘으면 다음 등장을 미룬다).
//   · 카드 등급은 확률이 아니라 대응으로 정한다(foes.js). 막은 자리 가까운 동네에 색이 돌아온다(stage.bloom · 놀이 연출).
//   · 시험 판(?bot)은 조작 전략과 상관없이 사람 보관함에 쓰지 않는다(?save = 시험 보관함). 저장 실패는 숨기지 않는다.
//   · 짧은 판(약 1분, 정찰 · 돌진 · 끈적이 3종) / 긴 판(약 2분, 6종 + 큰 우주선 + 고래선)을 시작 화면에서 고른다(?len=short|long).
// 좌표: 우리 차 기준 x = 옆(+ 오른쪽), z = 앞(+), y = 높이. 브라우저 난수 함수를 쓰지 않는다.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Post2 } from '../../v2/src/post2.js';
import { U as KIT } from '../../v2/src/kit.js';
import { makeSky } from '../../src/gfx/sky.js';
import { moodTarget, mixMood, newMood } from '../../src/gfx/mood.js';
import { buildLevel } from '../../src/level.js';
import { snd } from './sfx.js';
import { arrivedAtEnd } from './journey.js';
import { makeFamilyEV, makePlane, CAR_PAINTS } from './vehicles.js';
import { buildHighway } from './stage.js';
import { KIND, makeUfo, makeFoes, starGeo } from './foes.js';
import { makeHud } from './hud.js';
import { makeBot, BOTS } from './bot.js';
import { cardHTML, saveRun, cityOf, cityCardHTML, WHY, UFO_SLOTS, gotCity, readDex, GRADE_KO } from './reward.js';
import { backHref } from '../../src/activities.js';   // 놀이 → 같은 여행으로 돌아가는 주소(11/12 감사 S02)
import { makeJuice } from '../../src/gfx/juice.js';
import { enableToonLighting, ToonPost } from '../../src/gfx/toon.js';
import { pickShield, pickTriple, GORD } from '../../src/cardcombo.js';

export const RULES = 'ufo-r2';
export function startGame({ log, gate, qs }) {
  const $ = id => document.getElementById(id);
  // 돌아갈 곳(11/12 감사 S02): from=diary 면 그 일기, 그 밖에는 지도 위 이 여행의 UFO 카드. 시작 · 멈춤 · 결과가 같은 주소를 쓴다
  const FROM_DIARY = qs.get('from') === 'diary', BACK = backHref('ufo', log.id, qs.get('from'), '../');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  // 시험 판: ?bot 이 붙으면 조작 전략(idle 포함)과 상관없이 시험이다. 저장은 ?save 일 때 시험 보관함에만
  // 저장 규칙(11/12 코드리뷰 4 · 공룡 놀이와 같게): 사람 보관함 · 도장은 첫 화면 · 일기에서 들어온 판(from=home|diary)만. 주소로 바로 연 판(개발 확인)은 아무것도 쓰지 않는다
  const FROM_OK = qs.get('from') === 'home' || qs.get('from') === 'diary';
  const TEST = qs.has('bot'), BOT = TEST && qs.get('bot') !== 'idle' ? (BOTS[qs.get('bot')] ?? BOTS.mid) : null, SAVE = TEST ? qs.has('save') : FROM_OK, STORE = TEST ? 'test' : 'user';
  const NOTE_OFF = TEST ? '시험 판이라' : '여행 카드 · 일기에서 연 판이 아니라';   // 저장하지 않은 까닭(결과 판 · 준비 판)
  // 놀이 결과 id(이 판 한 번): 저장을 다시 해도 같은 id 라 도감에 두 번 더하지 않는다. 벽시계는 판 규칙에 쓰지 않고 이 id 에만 쓴다
  const RESULT_ID = `${log.id}-${RULES}-${Date.now().toString(36)}`;
  // 판 길이: long = 보통 2분(기본) · full = 길게 3분 · short = 1분 확인용(주소 ?len=short 로만. 시작 화면에는 없다)
  const LENS = ['long', 'full']; let LEN = qs.get('len'); if (LEN !== 'short' && !LENS.includes(LEN)) { try { LEN = localStorage.getItem('ufo-len'); } catch { /* 저장소를 못 써도 진행 */ } } if (LEN !== 'short' && !LENS.includes(LEN)) LEN = 'long';
  const lv = buildLevel(log);
  // 길 배율: 보통 = 공룡 놀이와 같은 0.72(달리기 약 119초) · 길게 = 1(기록 그대로 약 165초) · 확인용 = 달리기 58초. 속도(초속 8.8m)는 같고 길 길이만 바뀐다
  const TF = LEN === 'full' ? 1 : LEN === 'long' ? 0.72 : 58 / lv.T_DRIVE, KS = 0.22, WS = KS * TF, V = lv.V * KS, T_DRIVE = lv.T_DRIVE * TF, T_END = T_DRIVE + (LEN === 'short' ? 9 : 15), Lm = V * T_END, RANGE = 16, FLY = 3.4, STEP = 1 / 60;
  // 출발은 곧은 길에서: 처음 S0 m 는 S0 지점의 방향으로 곧게 편다
  const S0 = LEN === 'short' ? 90 : 150, c0 = (() => { const c = lv.course.sample(S0 / WS); return { x: c.x, z: c.z, tx: c.tx, tz: c.tz }; })();
  const cs = s => (s >= S0 ? lv.course.sample(s / WS) : { x: c0.x - (c0.tx * (S0 - s)) / WS, z: c0.z - (c0.tz * (S0 - s)) / WS, tx: c0.tx, tz: c0.tz });
  const P = (s, u = 0, y = 0, out = new THREE.Vector3()) => { const c = cs(s); return out.set(c.x * WS - c.tz * u, y, c.z * WS + c.tx * u); };
  const head = s => { const c = cs(s); return Math.atan2(c.tx, c.tz); };
  // 기록 사건 → 무대: 터널 = 콘크리트 터널(UFO 가 못 들어온다) · 휴게소 = 쉼터(체력 +35) · 비 = 하늘 · 빛 · 빗줄기
  // 강 다리는 무대 연출이다(기록에 강이 있다는 뜻이 아니다): 터널 · 휴게소와 안 겹치는 가장 곧은(없으면 덜 굽은) 토막
  const tunnels = lv.tunnels.map(t => [t.s1 * WS, Math.max(t.s2 * WS, t.s1 * WS + 44)]), rests = lv.rests.map(r => r.s * WS);
  let bridge = null;
  if (lv.straight) {
    let spans = [[lv.straight.s1 * WS, lv.straight.s2 * WS]];
    for (const [a, b] of tunnels) spans = spans.flatMap(([x, y]) => (b < x || a > y ? [[x, y]] : [[x, a - 24], [b + 24, y]]));
    for (const r of rests) spans = spans.flatMap(([x, y]) => (r + 60 < x || r - 60 > y ? [[x, y]] : [[x, r - 60], [r + 60, y]]));
    spans = spans.filter(([x, y]) => y - x > 70 && x > S0).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
    if (spans[0]) bridge = [spans[0][0] + 8, Math.min(spans[0][1] - 8, spans[0][0] + 240)];
  }
  if (!bridge) {
    let best = null;
    for (let s = S0 + 30; s < V * T_DRIVE - 200; s += 5) {
      if (tunnels.some(([a, b]) => s + 130 > a - 24 && s < b + 24) || rests.some(r => s + 130 > r - 50 && s < r + 50)) continue;
      let turn = 0; for (let d = 0; d < 120; d += 10) turn += Math.abs(wrap(head(s + d + 10) - head(s + d)));
      if (!best || turn < best[1]) best = [s, turn];
    }
    if (best) bridge = [best[0] + 5, best[0] + 125];
  }
  const inTunnel = s => tunnels.some(([a, b]) => s > a && s < b);

  // ── 장면 ──
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  // 그림체 시안: ?look=toon = 3D 툰(빛 3단 · 윤곽선 · 그림자 색 · 종이 결). 재질 컴파일 전에 켠다
  const TOON = qs.get('look') === 'toon' && enableToonLighting(), post = TOON ? new ToonPost(renderer) : new Post2(renderer), scene = new THREE.Scene();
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

  // ── 무대 · 우리 차 · 주인공 비행기 ──
  const DEST = log.to.replace(/시청$/, ''), FROM = log.from.replace(/시청$/, '');
  const stage = buildHighway({ P, head, Lm, tunnels, rests, bridge, endS: V * T_DRIVE, seed: log.id, dest: DEST, km: log.totalKm, road: log.road });
  scene.add(stage.group);
  let PAINT = qs.get('car'); if (!PAINT) { try { PAINT = localStorage.getItem('ufo-car'); } catch { /* 저장소를 못 써도 진행 */ } } if (!CAR_PAINTS[PAINT]) PAINT = 'mint';
  const car = makeFamilyEV(PAINT); scene.add(car.root);
  const kidM = makePlane(); kidM.root.scale.setScalar(1.15); scene.add(kidM.root);
  const fx = makeJuice({ scene, camera }), V3 = () => new THREE.Vector3();   // 손맛 연출(그림 · 화면 글자만)
  // 고리 자리: 우리 차 기준(x, z, 높이)을 그릴 때마다 다시 셈한다 → 달리는 차 · 비행기와 함께 움직인다
  const SV = new THREE.Vector3(), RV = new THREE.Vector3(), L = (x, z, y) => () => loc(x, z, y, RV), KL = (dy = 0.6) => () => loc(G.kid.x, G.kid.z, FLY + dy, RV);
  // 미리 데우기: UFO 7종을 한 번씩 만들어 셰이더를 미리 컴파일한 뒤 치운다(첫 UFO 가 나올 때 끊기지 않게)
  { const warm = Object.keys(KIND).map(kd => { const m = makeUfo(kd); m.root.position.set(0, -60, 0); scene.add(m.root); return m; }); renderer.compile(scene, camera); warm.forEach(m => m.dispose()); }
  const flatRing = (a, b, color, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.renderOrder = 5; scene.add(m); return m; };
  const chargeRing = flatRing(1.2, 1.5, '#ffe14d', 0.9), carRing = flatRing(2.9, 3.15, '#ffd23f', 0.5), greetRing = flatRing(2.6, 3.2, '#9fe0ff', 0.7);
  // 쏘는 길: 비행기 앞 바닥의 옅은 띠(방울이 나가는 쪽). 겨눈 상대가 있으면 노랗게 그쪽을 가리킨다
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false, fog: false, side: THREE.DoubleSide })); lane.renderOrder = 4; scene.add(lane);
  // 그리기 묶음: 별빛 방울(별 + 둘레 빛) · 끈적이 방울 · 반짝이 · 떠 있는 카드 · 예고 원 · 공격 줄
  const pool = (geo, mat, n, color = false) => { const im = new THREE.InstancedMesh(geo, mat, n); im.count = 0; im.frustumCulled = false; if (color) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); scene.add(im); return im; };
  const starIM = pool(starGeo(0.34, 0.15, 0.12), new THREE.MeshBasicMaterial(), 140, true);
  const haloIM = pool(new THREE.SphereGeometry(0.5, 14, 10), new THREE.MeshBasicMaterial({ color: '#e8f8ff', transparent: true, opacity: 0.22, depthWrite: false }), 140);
  const slimeIM = pool(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshStandardMaterial({ color: '#5cff7a', emissive: '#36e05a', emissiveIntensity: 0.9, roughness: 0.3 }), 16); slimeIM.castShadow = true;
  const dropIM = pool(new THREE.SphereGeometry(0.13, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 420, true);
  const cardIM = pool(new RoundedBoxGeometry(0.95, 1.3, 0.08, 2, 0.06), new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.25 }), 16, true);
  const teleIM = pool(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, fog: false, side: THREE.DoubleSide }), 24, true); teleIM.renderOrder = 6;
  const fillIM = pool(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false, fog: false, side: THREE.DoubleSide }), 24, true); fillIM.renderOrder = 5;
  const stripIM = pool(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false, fog: false, side: THREE.DoubleSide }), 8, true); stripIM.renderOrder = 5;
  // 빗줄기(비 구간만): 카메라 둘레에 셈으로 정한 자리(난수 없음)
  const RAIN_N = 700, rainPos = new Float32Array(RAIN_N * 6), rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#d6e9ff', transparent: true, opacity: 0.42, depthWrite: false })); rainLines.frustumCulled = false; rainLines.visible = false; scene.add(rainLines);
  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E4 = new THREE.Euler(), S4 = new THREE.Vector3(), C4 = new THREE.Color(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  const COLORS = ['#ffe14d', '#ff8fb3', '#7cf0ff', '#9dff8a', '#ffb36b', '#c9a6ff'], SPARK = ['#fff4b8', '#ffe14d', '#ffffff', '#ffc2dd'];

  // 조정 값(?k=이름:값): rise · drop · mercy = 기세 · bump = 정찰선이 부딪힘 · latch = 집게 광선 시작 · drain = 끄는 동안(초당) · slime = 끈적이 방울 · dash = 돌진 · beam = 큰 우주선 광선 · zap = 찌릿 광선
  const T = { rise: 0.08, drop: 0.06, mercy: 0.55, bump: 5, latch: 6, drain: 4, slime: 8, dash: 10, beam: 14, zap: 10, bomb: 3 };
  const DMG = 1.2;   // 11/11 밤 대표: 피해 20% 더(모든 공격 공통)
  for (const kv of (qs.get('k') ?? '').split(',')) { const [key, val] = kv.split(':'); if (key in T && val !== undefined && !Number.isNaN(Number(val))) T[key] = Number(val); }

  // ── 판 상태 ──
  const G = { t: 0, count: 3.3, sm: 0, v: V, hp: 100, hpLag: 100, minHp: 100, score: 0, combo: 0, comboT: 0, inv: 0, respawns: 0, stop: 0, shake: 0, kick: 0, alarmT: 0, on: false, finished: false, arrived: false, bot: BOT,
    kid: { x: -3.5, z: -2.5, tx: -3.5, tz: -2.5, vx: 0, vz: 0, face: 0, roll: 0, pitch: 0, tail: 0, stun: 0, spin: 0, cd: 0.6 },
    hand: [], skills: 0, skillN: {}, star: 0, shieldT: 0, foes: [], muds: [], shots: [], cards: [], drops: [], waves: {}, waveN: 0, grades: {}, caught: {}, giant: null, boss: null, shock: null, lift: 0,
    shotN: 0, hits: 0, blocks: 0, bigN: 0, kidHits: 0, holding: false, holdSrc: null, hold: 0, charge: 0, full: false,
    planI: 0, friendI: 0, botSw: 0, botTgt: null, damageBy: {}, clingT: 0, stopT: -9, heat: 0, hurtT: -9, heatMax: -1, cardN: 0, bossDone: false, extraT: 0, extraN: 0, blooms: 0, smokeT: 0, smokeN: 0 };
  // ── UFO 가 나오는 순서 ── 배우는 순서(두 판 같다): 정찰(연습 · 그냥 건너간다) → 정찰(건너간 뒤 내려온다) → 돌진 혼자 → 끈적이 혼자 → 아는 것 둘씩.
  // 긴 판은 이어서 방패 혼자 → 집게 혼자 → 섞어서 → 큰 우주선. solo = 다른 위험이 없을 때까지 기다린다(최대 6초). 터널이 가까우면 터널 뒤로 미룬다
  const plan = [], friends = [], BOSS_T = Math.round(T_DRIVE - 28);
  const add = (t, kind, o = {}) => plan.push({ t, kind, side: 1, ...o });
  add(4.5, 'scout', { side: -1, n: 3, easy: true, lane: 15, solo: true });
  add(11, 'scout', { side: 1, n: 3, lane: 16.5 });
  add(18, 'dasher', { side: -1, easy: true, solo: true });
  add(29, 'bomber', { side: 1, easy: true, solo: true });
  add(38, 'scout', { side: 1, n: 3, lane: 16 }); add(39.5, 'dasher', { side: -1 });
  if (LEN === 'short') add(47, 'scout', { side: -1, n: 2, lane: 17 });
  else {
    add(47, 'bomber', { side: -1 }); add(48.5, 'scout', { side: 1, n: 2, lane: 17 });
    add(56, 'shield', { side: 1, easy: true, solo: true });
    add(66, 'tractor', { side: -1, easy: true, solo: true });
    add(75, 'scout', { side: -1, n: 3, lane: 16 }); add(76.5, 'shield', { side: 1 });
    add(82, 'dasher', { side: 1 }); add(83, 'bomber', { side: -1 });
    if (LEN === 'full') {   // 길게(3분): 큰 우주선 전까지 아는 UFO 를 둘씩 섞어 이어 간다
      add(93, 'scout', { side: 1, n: 3, lane: 16 }); add(94.5, 'tractor', { side: -1 });
      add(103, 'shield', { side: -1 }); add(104, 'scout', { side: 1, n: 2, lane: 17 });
      add(112, 'dasher', { side: 1 }); add(113.5, 'bomber', { side: -1 });
      add(121, 'scout', { side: -1, n: 3, lane: 15 }); add(122, 'shield', { side: 1 });
      add(129, 'tractor', { side: 1 });
    }
    add(BOSS_T, 'mother', { side: 0 });
    tunnels.forEach(([, b], i) => { const t = b / V + 0.4; if (t > 54 && t < BOSS_T - 4) add(t, 'scout', { side: i % 2 ? -1 : 1, n: 2, lane: 15 }); });   // 터널 출구 매복
    if (bridge) friends.push({ t: Math.max(2, bridge[0] / V - 1.5), kind: 'whale', side: 1 });
  }
  // 11/11 밤 대표 "적이 듬성듬성 · 너무 쉽다" → 등장 30% 더: 가장 긴 빈틈마다 이미 배운 UFO 를 한 무리씩 더 넣는다(두 번째 정찰 뒤부터 · 큰 우주선 뒤는 빼고)
  { const base = plan.filter(e => e.kind !== 'mother').length, extra = Math.round(base * 0.3), KNOWN = ['scout', 'bomber', 'dasher', 'shield', 'tractor'];
    for (let i = 0; i < extra; i++) {
      plan.sort((a, b) => a.t - b.t); let best = -1, gap = 0;
      for (let j = 0; j < plan.length - 1; j++) { const g = plan[j + 1].t - plan[j].t; if (plan[j].kind !== 'mother' && plan[j].t >= 11 && g > gap) { gap = g; best = j; } }
      if (best < 0 || gap < 3) break;
      const t = plan[best].t + gap / 2, taught = new Set(plan.filter(e => e.t < t - 3).map(e => e.kind)), kinds = KNOWN.filter(kk => taught.has(kk)), kind = kinds[i % kinds.length];
      plan.push({ t, kind, side: i % 2 ? 1 : -1, n: kind === 'scout' ? 3 : 1, lane: 16, extra: true });
    } }
  plan.sort((a, b) => a.t - b.t);
  const KINDS_IN = LEN === 'short' ? ['scout', 'dasher', 'bomber'] : Object.keys(KIND);

  // ── 화면 글자 · 체력 ──
  const loc = (x, z, y = 0, out = v0) => P(G.sm + z, x, y, out);
  const hud = makeHud({ camera, loc }), { pop, toast, big } = hud;
  const hitstop = s => { if (s < 0.08 && G.t - G.stopT < 0.3) return; G.stopT = G.t; G.stop = Math.max(G.stop, s); };
  const dmgK = () => (G.heat <= -0.5 ? T.mercy : G.heat < 0.5 ? (1 + T.mercy) / 2 : 1);   // 기세가 바닥이면(계속 맞는 중) 덜 아프게
  function hurt(n, label, why) {
    if (G.inv > 0 || G.finished) return;
    if (G.shieldT > 0) { shieldBlock(); return; }   // 방어막 기술: 피해를 막는다
    n = Math.max(1, Math.round(n * dmgK() * DMG));
    G.hp = Math.max(0, G.hp - n); G.heat -= n * T.drop; G.hurtT = G.t; G.damageBy[why] = (G.damageBy[why] ?? 0) + n; G.shake = Math.max(G.shake, 0.32 + n * 0.012); G.kick = 1; G.combo = 0; hitstop(0.08); snd.hurt();
    hud.hurtFlash(); hud.jolt(); pop(`${label} −${n}`, 'bad', 0, 0, 3.2); fx.punch(0.5); fx.ring(L(0, 0, 0.25), { col: '#ff5a5a', r: 5, life: 0.4, flat: true });
    if (G.hp <= 0) wipe();
  }
  function drain(n, why) { if (G.inv > 0 || G.finished) return; if (G.shieldT > 0) { shieldBlock(true); return; } n *= dmgK() * DMG; G.hp = Math.max(0, G.hp - n); G.heat -= n * T.drop; G.hurtT = G.t; G.damageBy[why] = (G.damageBy[why] ?? 0) + n; if (G.hp <= 0) wipe(); }
  // 비행기가 부딪히면: 짧게 빙글(조작 · 쏘기가 잠깐 멈추고 연속이 끊긴다). 체력 막대는 우리 차 하나뿐이다
  function stunKid(label) { const k = G.kid; if (k.stun > 0) return; k.stun = 0.5; G.combo = 0; G.kidHits++; snd.stun(); pop(label, 'bad', k.x, k.z, FLY + 2); G.shake = Math.max(G.shake, 0.25); cancelHold(); }
  function wipe() {   // 체력 0: 게임오버 없이 점수 −20%, 체력 60 으로 다시 출발. 둘레 UFO 는 물러난다
    G.respawns++; G.score = Math.floor(G.score * 0.8); G.hp = 60; G.inv = 3.2; G.heat = -1; G.muds.length = 0; snd.wipe(); big('괜찮아! 다시 출발', 1500); fx.flash('#ffffff', 0.35, 300);
    for (const f of G.foes) if (f.kind !== 'mother' && targetable(f)) { setS(f, 'flee'); f.line = null; f.lift = 0; f.m.setBeam(0); }
  }
  const bossUI = (on, name) => { $('bossBox').classList.toggle('on', on); if (name) $('bossName').textContent = name; };
  const drop = (kind, x, z, y, grade) => G.cards.push({ kind, x, z, y, age: 0, grade });
  // 막은 자리 가까운 동네에 색이 돌아온다(그쪽 옆 → 없으면 양쪽 더 넓게). 놀이 연출이다
  function bloom(f) {
    const s = G.sm + Math.max(0, f.z), n = stage.bloom(s, Math.sign(f.x) || 0, 75) || stage.bloom(s, 0, 150);
    G.blooms += n; if (n) burst(f.x, f.z, f.y, 14, 6, '#ffe58a');
  }
  // UFO 를 돌려보낸 순간(어지러워짐): 고리 둘 · 번쩍 · 시야 펀치 · 흔들림 · 잠깐 멈춤 · 반짝이. 큰 우주선은 훨씬 크게
  function ko(f) {
    const boss = f.kind === 'mother', p = loc(f.x, f.z, f.y + 0.4, V3());
    fx.ring(L(f.x, f.z, f.y + 0.4), { col: '#fff3a0', r: boss ? 10 : 3.4 + f.m.rad, life: boss ? 0.75 : 0.42 });
    fx.ring(L(f.x, f.z, 0.3), { col: '#ffffff', r: boss ? 14 : 5, life: boss ? 0.9 : 0.5, flat: true, a: 0.6 });
    fx.flash('#ffffff', boss ? 0.5 : 0.14, boss ? 360 : 130); fx.punch(boss ? 1.8 : 0.6);
    G.shake = Math.max(G.shake, boss ? 0.75 : 0.3); hitstop(boss ? 0.22 : 0.09); snd.ko();
    burst(f.x, f.z, f.y, boss ? 70 : 30, boss ? 15 : 9); burst(f.x, f.z, f.y + 0.5, boss ? 30 : 12, boss ? 8 : 5, '#fff3a0');
    if (boss) { const sp = fx.screenOf(p); if (sp) fx.confetti(sp.x, sp.y, 36, 220); fx.word('해냈다!', 'gold'); } else pop('펑!', 'good', f.x, f.z, f.y + 2.4);
  }
  // 연속 10 · 20 · 30 …: 큰 글자 · 비행기 둘레 무지개 고리
  function comboWow() {
    const n = G.combo, cols = ['#ffe14d', '#7cf0ff', '#ff8fb3', '#9dff8a'], k = G.kid;
    fx.word(`연속 ${n}!`, n >= 30 ? 'pink' : n >= 20 ? 'sky' : 'gold', null, 800); snd.combo(n);
    for (let i = 0; i < 3; i++) fx.ring(KL(0.5), { col: cols[(n / 10 + i) % 4], r: 2.2 + i * 1.3, life: 0.35 + i * 0.12 });
  }
  const tele = [];   // 이번 틱의 예고: [x, z, 반지름, 진행 0~1(−1 = 테만), 색]
  const { spawn, hitFoe, foeStep, gone, targetable, danger, setS, blobBlocked, blobLanded } = makeFoes({ G, T, V, T_DRIVE, FLY, scene, snd, hud, hurt, drain, hitstop, drop, tele, inTunnel, bossUI, stunKid, bloom, ko });
  // 지금 막아야 할 위험 수: 정찰선 한 무리 = 1 · 그 밖 한 대 = 1(터널에서 숨어 있는 것도 센다 — 나오면 돌아온다)
  function threats() { let n = 0; const waves = new Set(); for (const f of G.foes) { if (f.dead || gone(f) || f.state === 'flee') continue; if (f.kind === 'scout') waves.add(f.wave); else n++; } return n + waves.size; }
  const tunnelSoon = sec => tunnels.some(([a, b]) => b > G.sm - 4 && a < G.sm + V * sec);

  // ── 별빛 방울: 비행기 앞으로 ──
  const SHOT_V = 34, BIG_V = 26, GAP = 0.2, CONE = Math.tan(0.245);
  // 쏘는 순간 한 번만 겨눈다: 앞쪽 약 14° 안 · 사거리 안에서 가장 가운데에 가까운 한 대(또는 끈적이 방울)
  function aimAt(k) {
    let best = null, bs = 1e9;
    const consider = (o, rad) => { const dz = o.z - k.z, dx = o.x - k.x; if (dz <= 0.4 || dz > RANGE + rad) return; if (Math.abs(dx) - rad * 0.6 > dz * CONE) return; const sc = Math.abs(dx) / dz + dz * 0.004; if (sc < bs) { bs = sc; best = o; } };
    for (const f of G.foes) if (targetable(f)) consider(f, f.m.rad);
    for (const m of G.muds) if (!m.dead) consider(m, 0.9);
    return best;
  }
  const canFire = () => G.on && G.count <= 0 && G.t < T_DRIVE && G.kid.stun <= 0 && !G.finished;
  function fire(big2) {
    const k = G.kid, t = aimAt(k), sp = big2 ? BIG_V : SHOT_V, y0 = FLY + 0.9; let dx = 0, dz = 1, vy = 0;
    if (t) { const ex = t.x - k.x, ez = t.z - k.z, L = Math.hypot(ex, ez) || 1; dx = ex / L; dz = ez / L; vy = clamp(((t.y ?? 2) - y0) / (L / sp), -14, 14); }
    const n = !big2 && G.star > 0 ? 3 : 1;   // 세 갈래 기술: 겨눈 방향 ±11°
    for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.2, cx = dx * Math.cos(a) + dz * Math.sin(a), cz = dz * Math.cos(a) - dx * Math.sin(a); G.shots.push({ x: k.x + cx * 0.9, z: k.z + cz * 0.9, y: y0, dx: cx, dz: cz, vy, sp, left: RANGE + 1.5, big: big2, col: (G.shotN + i) % 6 }); }
    G.shotN++; if (big2) { G.bigN++; snd.big(); fx.punch(0.35); G.shake = Math.max(G.shake, 0.14); fx.ring(KL(0.9), { col: '#ffe14d', r: 2.6, life: 0.3 }); } else if (G.shotN % 2 === 0) snd.pip();
  }
  function blockBlob(m) { G.blocks++; G.score += 40; snd.block(); pop('막았다! +40', 'good', m.x, m.z, m.y + 0.6); burst(m.x, m.z, m.y, 14, 6, '#7dff8f'); fx.ring(L(m.x, m.z, m.y), { col: '#7dff8f', r: 2.4, life: 0.32 }); G.shake = Math.max(G.shake, 0.1); blobBlocked(m); }
  function splash(x, z, y, skip) {
    burst(x, z, y, 30, 9); snd.boom(); G.shake = Math.max(G.shake, 0.24); fx.ring(L(x, z, y), { col: '#ffe14d', r: 4.2, life: 0.4 }); fx.ring(L(x, z, 0.3), { col: '#fff3a0', r: 5.5, life: 0.5, flat: true, a: 0.5 });
    for (const f of G.foes) if (f !== skip && targetable(f)) { const ex = f.x - x, ez = f.z - z, L = Math.hypot(ex, ez); if (L < 3.2 + f.m.rad * 0.6) hitFoe(f, 2, true, { x: ex / (L || 1), z: ez / (L || 1) }); }
    for (const m of G.muds) if (!m.dead && Math.hypot(m.x - x, m.z - z) < 3.6) { m.dead = true; blockBlob(m); }
  }
  function shotStep(dt) {
    for (const b of G.shots) {
      const d = b.sp * dt; b.x += b.dx * d; b.z += b.dz * d; b.y += b.vy * dt; b.left -= d;
      for (const m of G.muds) if (!m.dead && Math.hypot(m.x - b.x, m.z - b.z) < (b.big ? 1.9 : 1.15) && Math.abs(m.y - b.y) < 2.2) { m.dead = true; blockBlob(m); b.done = true; break; }
      if (!b.done) for (const f of G.foes) {
        if (!targetable(f)) continue;
        if (Math.hypot(f.x - b.x, f.z - b.z) < f.m.rad * 0.85 + (b.big ? 0.7 : 0.3) && Math.abs(f.y - b.y) < f.m.height * 0.6 + 1.7) {
          const r = hitFoe(f, b.big ? 3 : 1, b.big, { x: b.dx, z: b.dz });
          if (!r) continue;
          b.done = true;
          if (r === 'hit') {   // 맞힐 때마다: 작은 고리 · 아주 작은 흔들림(계속 맞혀도 어지럽지 않게) · 연속 10마다 큰 글자
            snd.splat(G.combo); burst(b.x, b.z, b.y, b.big ? 26 : 9, b.big ? 8 : 5); fx.ring(L(b.x, b.z, b.y), { col: b.big ? '#ffe14d' : COLORS[b.col % 6], r: b.big ? 3 : 1.4, life: 0.24 }); G.shake = Math.max(G.shake, b.big ? 0.2 : 0.07);
            if (G.combo >= 10 && G.combo % 10 === 0) comboWow();
          } else { snd.miss(); burst(b.x, b.z, b.y, 5, 3, '#bff8ff'); fx.ring(L(b.x, b.z, b.y), { col: '#bff8ff', r: 1, life: 0.18, a: 0.6 }); }
          if (b.big) splash(b.x, b.z, b.y, f);
          break;
        }
      }
      if (!b.done && b.left <= 0) { b.done = true; if (b.big) splash(b.x, b.z, b.y, null); }
    }
    G.shots = G.shots.filter(b => !b.done);
  }
  function burst(x, z, y, n, sp, col) {   // 반짝이: 퍼지는 방향은 고정 수열. 달리는 방향으로 같이 흘러간다(그림용)
    const base = loc(x, z, Math.max(0.3, y), v1), h = head(G.sm + z), fx = Math.sin(h) * G.v * 0.92, fz = Math.cos(h) * G.v * 0.92;
    for (let i = 0; i < n && G.drops.length < 400; i++) { const a = (i / n) * Math.PI * 2 + n, kk = 0.5 + ((i * 7) % 5) * 0.16; G.drops.push({ p: base.clone(), vx: fx + Math.cos(a) * sp * kk, vy: 2.5 + (i % 4) * 1.4, vz: fz + Math.sin(a) * sp * kk, life: 0.55 + (i % 3) * 0.1, col: col ?? SPARK[i % 4] }); }
  }
  // 카드: 떠 있다가 다가가면(또는 2.4초 뒤) 저절로 모인다. 새 카드는 한 장만 잠깐 보여 준다(모은 판은 결과 화면에)
  let cardTimer = 0, shownN = 0;   // shownN = 화면 카드 수(날아간 카드가 닿을 때 오른다)
  function collect(c) {
    const K = KIND[c.kind]; c.id = G.cardN++; G.hand.push(c);
    G.grades[c.kind + c.grade] = (G.grades[c.kind + c.grade] ?? 0) + 1; G.caught[c.kind] = (G.caught[c.kind] ?? 0) + 1;
    G.score += Math.round(K.pts * (c.grade === 'A' ? 2 : c.grade === 'B' ? 1.5 : 1));
    const why = c.grade === 'A' ? K.A : c.grade === 'B' ? K.B : '집으로 돌려보냈어요', el = $('newCard');
    el.innerHTML = `<div class="hc k-${c.kind} g-${c.grade}" style="background:${K.col}">${cardHTML(KIND, c.kind, c.grade)}</div><p><b>${K.name} · ${GRADE_KO[c.grade] ?? c.grade}</b>${why}</p>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(cardTimer); cardTimer = setTimeout(() => el.classList.remove('on'), 2400);
    // 카드가 잡은 자리에서 오른쪽 위 카드 수로 날아간다. 등급마다 소리 · 고리 · 반짝임이 다르다(A = 금색 번쩍 + 색종이)
    const n = G.cardN, col = c.grade === 'A' ? '#ffe14d' : c.grade === 'B' ? '#a6ecff' : '#ffffff';
    fx.ring(KL(0.6), { col, r: c.grade === 'A' ? 3.6 : c.grade === 'B' ? 2.8 : 2, life: c.grade === 'A' ? 0.5 : 0.36 });
    if (c.grade === 'A') { snd.cardA(); fx.flash('#ffe14d', 0.12, 260); } else if (c.grade === 'B') snd.cardB(); else snd.card();
    // 손패(앞에 모이는 홀로 카드): 닿을 때까지 자리는 비워 둔다. 쓸 수 있는 카드는 12장까지(넘으면 가장 낮은 등급 · 오래된 카드를 내려놓는다)
    const hel = document.createElement('div'); hel.className = `hc k-${c.kind} g-${c.grade}`; hel.dataset.id = c.id; hel.style.background = K.col; hel.innerHTML = cardHTML(KIND, c.kind, c.grade); hel.style.visibility = 'hidden';
    $('hand').appendChild(hel);
    const liveH = G.hand.filter(x => !x.used); if (liveH.length > 12) { const d = liveH.filter(x => x !== c).sort((a, b) => GORD[a.grade] - GORD[b.grade] || a.id - b.id)[0]; d.used = true; $('hand').querySelector(`[data-id="${d.id}"]`)?.remove(); }
    fanHand();
    fx.flyCard({ from: loc(c.x, c.z, c.y, V3()), to: hel, grade: c.grade, html: `<div class="hc k-${c.kind} g-${c.grade}" style="background:${K.col}">${cardHTML(KIND, c.kind, c.grade)}</div>`,
      onLand: at => { hel.style.visibility = ''; hel.animate([{ scale: '1.3' }, { scale: '1' }], { duration: 260, easing: 'ease-out' }); shownN = Math.max(shownN, n); $('cardN').textContent = `카드 ${shownN}`; if (c.grade === 'A' && at) fx.confetti(at.x, at.y, 16, 110); } });
  }

  // 손패 부채꼴: 장수가 많아지면 더 겹친다
  function fanHand() { const a = [...$('hand').children], n = a.length, m = n > 7 ? -0.65 - (n - 7) * 0.32 : -0.65; a.forEach((e, i) => { e.style.transform = `rotate(${(i - (n - 1) / 2) * Math.min(5, 36 / Math.max(1, n))}deg)`; e.style.margin = `0 ${m}rem`; }); }

  // ── 기술: 손패의 카드를 조합해 쓴다(공룡 놀이와 같은 네 가지) ──
  // 1 = 정찰선 3장 → 차 체력 +30 · 2 = 정찰선 5장 → 둘레 UFO 모두에게 별똥별 소나기 · 3 = 서로 다른 종 1장씩 3장 → 3초 방어막 · 4 = 같은 등급 3장 → 5초 세 갈래
  const SKILLS = [{ key: 'heal', need: 3 }, { key: 'bomb', need: 5 }, { key: 'shield', need: 3 }, { key: 'tri', need: 3 }], KEEP = 'scout';
  function skillPick(s) {
    if (s.key === 'shield') return pickShield(G.hand, KEEP);
    if (s.key === 'tri') return pickTriple(G.hand, KEEP);
    const have = G.hand.filter(c => c.kind === KEEP && !c.used).sort((a, b) => GORD[a.grade] - GORD[b.grade] || a.id - b.id);
    return { have: Math.min(have.length, s.need), need: s.need, cards: have.length >= s.need ? have.slice(0, s.need) : null };
  }
  const SK_MISS = { heal: n => `정찰선 카드 3장이 있어야 해요 (지금 ${n}장)`, bomb: n => `정찰선 카드 5장이 있어야 해요 (지금 ${n}장)`, shield: n => `서로 다른 UFO 카드 3종이 있어야 해요 (지금 ${n}종)`, tri: n => `같은 등급 카드 3장이 있어야 해요 (지금 ${n}장)` };
  const bumpSk = i => $('sk' + i)?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-.5rem)' }, { transform: 'translateX(.4rem)' }, { transform: 'translateX(0)' }], { duration: 260 });
  function useSkill(i) {
    const s = SKILLS[i]; if (!s || !G.on || G.finished || G.count > 0 || G.t >= T_DRIVE) return false;
    const pk = skillPick(s);
    if (!pk.cards) { if (!G.bot) { snd.miss(); toast(SK_MISS[s.key](pk.have), 1600); bumpSk(i); } return false; }
    if (s.key === 'heal' && G.hp >= 100) { if (!G.bot) toast('우리 차 체력이 가득해요', 1400); return false; }
    // 쓴 카드는 손패에서 기술 단추로 날아가 사라진다
    const btn = $('sk' + i);
    for (const c of pk.cards) { c.used = true; const el = $('hand').querySelector(`[data-id="${c.id}"]`); if (el) { const r = el.getBoundingClientRect(); el.style.visibility = ''; el.style.transform = ''; el.style.margin = ''; fx.flyCard({ from: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, to: btn, grade: c.grade, html: el.outerHTML }); el.remove(); } }
    fanHand(); G.skills++; G.skillN[s.key] = (G.skillN[s.key] ?? 0) + 1; fx.bump(btn, 1.15);
    if (s.key === 'heal') { const n = Math.min(30, 100 - G.hp); G.hp += n; snd.heal(); big('차 고치기!', 900); pop(`+${Math.round(n)}`, 'good', 0, 0, 3.4); burst(0, 0, 1.6, 26, 6, '#8ff0aa'); fx.ring(L(0, 0, 0.3), { col: '#8ff0aa', r: 6, life: 0.5, flat: true }); }
    else if (s.key === 'bomb') {
      snd.boom(); snd.set(); G.shake = 0.55; hitstop(0.12); big('별똥별 소나기!', 1000); fx.flash('#fff3a0', 0.3, 260); fx.punch(1.2); let n = 0;
      for (const f of G.foes) if (targetable(f) && Math.hypot(f.x, f.z) < 26) { burst(f.x, f.z, f.y, 18, 7); fx.ring(L(f.x, f.z, f.y), { col: '#ffe14d', r: 4, life: 0.4 }); hitFoe(f, T.bomb, true, { x: 0, z: 1 }); n++; }
      G.muds.forEach(m => { if (!m.dead) { m.dead = true; burst(m.x, m.z, m.y, 8, 4, '#7dff8f'); } });
      if (!n) pop('UFO 가 없어요', 'bad', 0, 0, 3);
    } else if (s.key === 'shield') { G.shieldT = 3; snd.shield(); big('방어막!', 900); fx.flash('#7fe6ff', 0.22, 240); fx.punch(0.6); fx.ring(L(0, 0, 0.3), { col: '#7fe6ff', r: 7, life: 0.5, flat: true }); }
    else { G.star = 5; snd.set(); big('세 갈래!', 900); for (let j = 0; j < 3; j++) fx.ring(KL(0.6), { col: COLORS[j * 2], r: 2 + j * 1.2, life: 0.35 + j * 0.1 }); }
    return true;
  }
  let shieldPopT = -9;
  function shieldBlock(quiet) { fx.shieldHit(); if (quiet || G.t - shieldPopT < 0.5) return; shieldPopT = G.t; snd.block(); pop('방어막이 막았다!', 'good', 0, 0, 3.4); fx.ring(L(0, 0, 1.4), { col: '#7fe6ff', r: 4.5, life: 0.35 }); }
  // 자동 조작(시험용): 체력 40 밑 → 고치기 · 위험한 공격이 오면 방어막 · 세 갈래는 되면 바로 · UFO 셋 이상이면 소나기. 4초에 한 번까지
  function botSkills(dt) {
    G.botSk = (G.botSk ?? 0) - dt; if (G.botSk > 0) return;
    const hot = G.muds.some(m => m.age / m.T > 0.45) || G.foes.some(f => targetable(f) && ['dash', 'cling', 'zap', 'beam', 'windup'].includes(f.state) && Math.hypot(f.x, f.z) < 18);
    if ((G.hp < 40 && useSkill(0)) || (hot && G.hp < 90 && useSkill(2)) || (G.star <= 0 && threats() >= 1 && useSkill(3)) || (threats() >= 3 && useSkill(1))) G.botSk = 4;
  }

  // ── 주인공 비행기: 우리 차 둘레를 사방으로(하늘이라 차에 막히지 않는다) ──
  // 날 수 있는 옆 폭(11/11 대표 시험: 옆 끝까지 가면 다리 아치 · 터널 벽 · 가로등을 뚫었다). 날개 끝(±2.3m)이 길 안(±9.6m)에 남게 6.8m.
  // 터널은 입구 10m 앞부터 5.4m 안쪽으로 모인다(안쪽 벽은 ±9.9m, 4.6m 높이부터 둥글게 좁아진다)
  const keys = new Set(), KEY_V = 11, XW = 6.8, TW = 5.4;
  function kidStep(dt) {
    const k = G.kid;
    // 빙글(부딪힘) 동안에도 조금은 움직인다: 조작이 통째로 끊기지 않게
    const stun = k.stun > 0, ctl = stun ? 0.4 : 1; if (stun) { k.stun -= dt; k.spin += dt * 14; } else k.spin = 0;
    const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), kz = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    if (kx || kz) {
      const n = Math.hypot(kx, kz); k.tx += (kx / n) * KEY_V * ctl * dt; k.tz += (kz / n) * KEY_V * ctl * dt;
      const lx = k.tx - k.x, lz = k.tz - k.z, ld = Math.hypot(lx, lz); if (ld > 2.2) { k.tx = k.x + (lx / ld) * 2.2; k.tz = k.z + (lz / ld) * 2.2; }
    }
    const e = Math.hypot(k.tx / XW, (k.tz - 1.5) / 13); if (e > 1) { k.tx /= e; k.tz = 1.5 + (k.tz - 1.5) / e; }   // 호위 구역(타원)
    const tun = inTunnel(G.sm + k.z + 10) || inTunnel(G.sm + k.z - 4); if (tun) k.tx = clamp(k.tx, -TW, TW);   // 터널: 입구 앞부터 벽 안쪽
    // 빠르게 반응하고 부드럽게 선다
    let dx = (k.tx - k.x) * 6 * ctl, dz = (k.tz - k.z) * 6 * ctl; const sp = Math.hypot(dx, dz); if (sp > 20) { dx *= 20 / sp; dz *= 20 / sp; }
    k.vx += (dx - k.vx) * Math.min(1, dt * 12); k.vz += (dz - k.vz) * Math.min(1, dt * 12); k.x += k.vx * dt; k.z += k.vz * dt;
    const lim = tun ? TW + 0.3 : XW + 0.5; if (Math.abs(k.x) > lim) { k.x += (Math.sign(k.x) * lim - k.x) * Math.min(1, dt * 10); if (k.vx * k.x > 0) k.vx *= 0.5; }   // 밀려나도(빙글) 벽 쪽으로 넘어가지 않게
    // 자세(그림용 값 · 충돌 · 조준에는 쓰지 않는다): 옆으로 움직이면 날개가 기울고, 멈추면 수평으로. 앞뒤로 움직이면 기수가 살짝. 꼬리(방향타)는 조금 늦게 따라온다
    k.roll += (clamp(k.vx * 0.055, -0.62, 0.62) - k.roll) * Math.min(1, dt * 7);
    k.pitch += (clamp(k.vz * 0.018, -0.2, 0.2) - k.pitch) * Math.min(1, dt * 6);
    k.face += (clamp(Math.atan2(k.vx * 0.45, G.v + 6), -0.4, 0.4) - k.face) * Math.min(1, dt * 6);
    k.tail += (k.face - k.tail) * Math.min(1, dt * 3.5);
  }
  // 꾹 누르기(손가락 · 마우스 · Space · 자동 조작 모두 같은 함수): 0.25초 넘게 누르고 있으면 모이기 시작해 0.8초 뒤 가득. 떼었을 때 가득이면 큰 방울
  function press(src) { if (G.holding || !G.on) return; G.holding = true; G.holdSrc = src; G.hold = 0; G.charge = 0; G.full = false; }
  function release(src) { if (!G.holding || (src && G.holdSrc !== src)) return; const full = G.charge >= 1; cancelHold(); if (full && canFire()) fire(true); }
  function cancelHold() { G.holding = false; G.holdSrc = null; G.hold = 0; G.charge = 0; G.full = false; }
  function holdTick(dt) { if (!G.holding) return; G.hold += dt; G.charge = clamp((G.hold - 0.25) / 0.8, 0, 1); if (G.charge >= 1 && !G.full) { G.full = true; snd.charged(); fx.ring(KL(0.6), { col: '#ffe14d', r: 2.2, life: 0.3 }); } }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pointerLocal(e) {   // 화면 좌표 → 비행 높이 아래 판 → 우리 차 기준 (x, z)
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.02) return null;
    const tt = (0.8 + FLY * 0.5 - o.y) / d.y, wx = o.x + d.x * tt, wz = o.z + d.z * tt;
    let z = 0; for (let i = 0; i < 3; i++) { const c = cs(G.sm + z), p = P(G.sm + z, 0, 0, v1); z += (wx - p.x) * c.tx + (wz - p.z) * c.tz; }
    const c = cs(G.sm + z), p = P(G.sm + z, 0, 0, v1); return { x: (wx - p.x) * -c.tz + (wz - p.z) * c.tx, z };
  }
  // 손가락 · 마우스: 누른 자리로 날아가고 끌면 따라온다(처음 댄 손가락 하나만). 14px 넘게 움직이면 꾹 누르기를 처음부터 다시 센다
  let ptr = null;
  canvas.addEventListener('pointerdown', e => {
    if (!G.on || ptr) return; snd.unlock(); try { canvas.setPointerCapture(e.pointerId); } catch { /* 잡지 못해도 진행 */ }
    ptr = { id: e.pointerId, ax: e.clientX, ay: e.clientY }; const l = pointerLocal(e); if (l) { G.kid.tx = l.x; G.kid.tz = l.z; } press('ptr');
  });
  canvas.addEventListener('pointermove', e => {
    if (!ptr || e.pointerId !== ptr.id || !G.on) return; const l = pointerLocal(e); if (l) { G.kid.tx = l.x; G.kid.tz = l.z; }
    if (Math.hypot(e.clientX - ptr.ax, e.clientY - ptr.ay) > 14) { ptr.ax = e.clientX; ptr.ay = e.clientY; if (G.holdSrc === 'ptr') { G.hold = 0; G.charge = 0; G.full = false; } }
  });
  canvas.addEventListener('pointerup', e => { if (ptr && e.pointerId === ptr.id) { ptr = null; release('ptr'); } });
  canvas.addEventListener('pointercancel', e => { if (ptr && e.pointerId === ptr.id) { ptr = null; cancelHold(); } });
  addEventListener('keydown', e => {
    if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) { if (paused) resumeGame(); else pauseGame(); } return; }
    if (!G.on) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code); snd.unlock();
    if (!e.repeat) { const si = { Digit1: 0, KeyQ: 0, Digit2: 1, KeyE: 1, Digit3: 2, KeyR: 2, Digit4: 3, KeyF: 3 }[e.code]; if (si !== undefined) useSkill(si); }
    if (e.code === 'Space' && !e.repeat) press('key');
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space') release('key'); });
  SKILLS.forEach((s, i) => $('sk' + i).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); snd.unlock(); useSkill(i); }));
  const botStep = makeBot({ G, RANGE, danger, targetable, press: () => press('bot'), release: () => release('bot') });

  // ── 한 틱(규칙). raw = 멈춤(hitstop)으로 느려지지 않은 시간: 비행기 조작 · 꾹 누르기 · 쏘기 간격은 늘 제 속도 ──
  function update(dt, raw) {
    if (G.finished) return;
    if (G.count > 0) { if (!G.bot) kidStep(raw); const b = Math.ceil(G.count); G.count -= dt; const n = Math.max(0, Math.ceil(G.count)); if (n !== b) { snd.count(n); big(n ? String(n) : '출발!', n ? 0 : 800); if (!n) snd.horn(); } return; }
    G.t = Math.min(T_END, G.t + dt); G.v = G.t < T_DRIVE ? V : V * Math.max(0, 1 - (G.t - T_DRIVE) / 7); G.sm += G.v * dt;
    G.heat = clamp(G.heat + (G.t - G.hurtT > 3 ? T.rise * dt : 0), -1, G.hp < 25 ? -1 : G.hp < 45 ? 0 : 2);
    G.inv = Math.max(0, G.inv - dt); G.star = Math.max(0, G.star - dt); G.shieldT = Math.max(0, G.shieldT - dt); G.comboT -= dt; if (G.comboT <= 0 && G.combo > 0) { G.combo--; G.comboT = 0.3; }
    // 다음 UFO(순서대로 하나씩 본다 · 바쁘거나 터널이 가까우면 미룬다)
    { const e = plan[G.planI];
      if (e && e.t <= G.t) {
        if (G.t >= T_DRIVE - 6) G.planI = plan.length;
        else { e.wait = e.wait ?? 0; const busy = e.solo ? threats() > 0 : e.kind === 'mother' ? threats() > 1 : threats() >= 3;
          // 처음 나오는 UFO(solo)는 배울 시간(7초) 안에 터널이 끼면 터널 뒤로 · 나머지는 바로 앞(2.5초)만 피한다
          if ((busy && e.wait < 6) || tunnelSoon(e.solo ? 7 : 2.5)) { e.t = G.t + 0.5; e.wait += 0.5; } else { spawn(e); G.planI++; } } } }
    { const e = friends[G.friendI]; if (e && e.t <= G.t) { if (tunnelSoon(5)) e.t = G.t + 0.5; else { spawn(e); G.friendI++; } } }
    // 큰 우주선을 일찍 돌려보내면 도착 전까지 아는 UFO 가 하나씩 이어진다
    if (G.bossDone && G.t > G.extraT && G.t < T_DRIVE - 12 && threats() < 2 && !tunnelSoon(7)) { G.extraT = G.t + 6.5; const kk = ['scout', 'bomber', 'dasher', 'shield', 'tractor'][G.extraN % 5]; spawn({ kind: kk, side: G.extraN % 2 ? 1 : -1, n: kk === 'scout' ? 3 : 1, lane: 16 }); G.extraN++; }
    if (G.t >= T_DRIVE && !G.arrived) {
      G.arrived = true; big('도착!', 1600); snd.win(); for (const f of G.foes) if (targetable(f) && f.kind !== 'mother') { setS(f, 'flee'); f.line = null; f.lift = 0; } G.muds.length = 0; G.shots.length = 0; cancelHold();
      G.blooms += stage.bloom(V * T_DRIVE + 40, 0, 320); fx.confetti(innerWidth / 2, innerHeight * 0.32, 40, 260);
    }
    // 쉼터(휴게소 기록): 지나가면 체력 회복
    for (const s of rests) if (!G['rest' + s] && G.sm > s) { G['rest' + s] = true; G.hp = Math.min(100, G.hp + 35); snd.heal(); toast('휴게소에서 한숨 돌렸어요! 체력 +35', 2400); pop('+35', 'good', 0, 0, 3.2); }
    if (G.bot) { botStep(dt); botSkills(dt); }
    kidStep(raw); holdTick(raw);
    G.kid.cd -= raw; if (canFire() && G.charge <= 0 && G.kid.cd <= 0) { fire(false); G.kid.cd = GAP; }
    tele.length = 0;
    for (const f of G.foes) foeStep(f, dt);
    for (const f of G.foes) if (f.dead) { f.m.dispose(); if (f === G.boss) { G.boss = null; bossUI(false); } }
    G.foes = G.foes.filter(f => !f.dead);
    G.lift = Math.max(0, ...G.foes.filter(f => f.kind === 'tractor').map(f => f.lift || 0));
    // 큰 우주선의 전파 고리: 앞에서 퍼진다. 우리 차 앞쪽에 있으면 빙글
    if (G.shock) { const sh = G.shock, k = G.kid; sh.r += 17 * dt; tele.push([sh.x, sh.z, sh.r, -1, '#ffb23c']); if (!sh.hit && Math.abs(Math.hypot(k.x - sh.x, k.z - sh.z) - sh.r) < 1.3 && k.z > -0.5) { sh.hit = true; stunKid('빙글!'); } if (sh.r > 26) G.shock = null; }
    // 친구 고래선: 천천히 앞질러 간다. 그림자 위를 1.6초 함께 날면 카드 한 장
    if (G.giant) {
      const g = G.giant; g.z -= (G.v - g.v) * dt; g.m.update(dt);
      // 터널 앞뒤에서는 산 위로 올라가 있다가 나오면 내려온다(터널 벽 · 천장을 뚫지 않게). 올라가 있는 동안은 함께 날기가 차지 않는다
      const gt = inTunnel(G.sm + g.z + 16) || inTunnel(G.sm + g.z - 16); g.hy = (g.hy ?? 0) + ((gt ? 16 : 0) - (g.hy ?? 0)) * Math.min(1, dt * 1.6);
      if (!g.gave) { const near = !gt && g.hy < 2 && Math.hypot(G.kid.x - g.x, G.kid.z - g.z) < 3.4; g.meter = clamp(g.meter + (near ? dt : -dt * 0.3), 0, 1.6); if (g.meter >= 1.6) { g.gave = true; snd.set(); drop('whale', g.x, g.z, g.y - 3, 'B'); toast('구름 고래선이 카드를 줬어요!', 2200); bloom(g); } }
      if (g.z < -95) { g.m.dispose(); G.giant = null; }
    }
    shotStep(dt);
    // 끈적이 방울: 정해진 곡선으로 차 옆구리로 온다. 쏴서 터뜨리거나 비행기로 가로막는다
    for (const m of G.muds) {
      if (m.dead) continue; m.age += dt; const u = Math.min(1, m.age / m.T);
      m.x = lerp(m.x0, m.tx, u); m.z = lerp(m.z0, m.tz, u); m.y = lerp(m.y0, 1.3, u) + Math.sin(u * Math.PI) * 1.6;
      tele.push([m.tx, m.tz, 1.5, u, '#5fe36a']);
      if (inTunnel(G.sm + 4)) { m.dead = true; burst(m.x, m.z, m.y, 6, 3, '#7dff8f'); continue; }   // 터널 입구에 닿으면 흩어진다(맞은 것도 막은 것도 아니다)
      if (u > 0.15 && G.kid.stun <= 0 && Math.hypot(G.kid.x - m.x, G.kid.z - m.z) < 1.7 && Math.abs(FLY - m.y) < 2) { m.dead = true; blockBlob(m); }
      else if (u >= 1) { m.dead = true; blobLanded(m); hurt(T.slime, '철퍽!', 'slime'); snd.mud(); hud.splat(G.shotN, G.blocks); }
    }
    G.muds = G.muds.filter(m => !m.dead);
    for (const c of G.cards) { c.age += dt; const k = G.kid, d = Math.hypot(k.x - c.x, k.z - c.z); if (d < 6 || c.age > 2.4) { const sp = Math.min(1, dt * (5 + c.age * 3)); c.x += (k.x - c.x) * sp; c.z += (k.z - c.z) * sp; c.y += (1.8 + FLY - c.y) * sp; } else c.y += (2.6 + Math.sin(G.t * 4) * 0.2 - c.y) * Math.min(1, dt * 4); if (d < 1.1) { c.got = true; collect(c); } }
    G.cards = G.cards.filter(c => !c.got);
    stage.update(G.sm, dt);
    G.minHp = Math.min(G.minHp, G.hp); G.heatMax = Math.max(G.heatMax, G.heat);
    if (G.hp < 35 && G.hp > 0) { G.alarmT -= dt; if (G.alarmT <= 0) { G.alarmT = 1.0; snd.alarm(); } }
    if (G.t >= T_END && !G.finished) finish();
  }
  function tick() { let dt = STEP; if (G.stop > 0) { G.stop -= STEP; dt = STEP * 0.3; } update(dt, STEP); }   // 맞는 순간 아주 잠깐 느려진다(타격감)

  // ── 한 프레임(그리기: 규칙 값을 읽기만 한다) ──
  let mood = null; const moodT = newMood(), camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let skSig = '', camFirst = true, bossK = 0, tnK = 0, liftY = 0, helpTxt = '';
  const compose = (im, i, p, rx, ry, rz, sx, sy, sz) => im.setMatrixAt(i, M4.compose(p, Q4.setFromEuler(E4.set(rx, ry, rz, 'YXZ')), S4.set(sx, sy ?? sx, sz ?? sx)));
  const TIP = [new THREE.Vector3(2.0, -0.05, 0.05), new THREE.Vector3(-2.0, -0.05, 0.05)];
  function render(raw) {
    const vis = G.on ? raw : 0, t = G.t, sm = G.sm, k = G.kid, wall = performance.now() / 1000;
    G.kick = Math.max(0, G.kick - vis * 3); G.shake = Math.max(0, G.shake - vis);
    // 우리 차: 맞으면 덜컹. 집게선이 끌면 지붕 짐함이 떠오른다
    car.root.position.copy(P(sm, 0, 0.02 + Math.abs(Math.sin(t * 22)) * 0.006, v0)); car.root.rotation.set(0, head(sm), Math.sin(t * 40) * 0.08 * G.kick, 'YXZ'); car.roll(G.v * vis);
    liftY += (G.lift - liftY) * Math.min(1, raw * 6); car.box.position.y = car.BOX_Y + liftY + (G.lift > 0 ? Math.sin(wall * 18) * 0.03 : 0); car.box.rotation.z = G.lift > 0 ? Math.sin(wall * 9) * 0.08 : 0;
    carRing.position.copy(v0).setY(0.12); carRing.material.opacity = G.inv > 0 ? 0.9 : 0.3 + (G.hp < 35 ? Math.abs(Math.sin(t * 8)) * 0.5 : 0); carRing.material.color.set(G.inv > 0 ? '#8ff0aa' : G.hp < 35 ? '#ff3b30' : '#ffd23f');
    if (G.on && G.hp < 55 && !G.finished) { G.smokeT -= raw; if (G.smokeT <= 0 && G.drops.length < 400) { G.smokeT = G.hp < 30 ? 0.08 : 0.16; const h = head(sm); G.drops.push({ p: loc((G.smokeN++ % 3 - 1) * 0.3, 1.9, 1.25, v1).clone(), vx: Math.sin(h) * G.v * 0.8, vy: 1.6, vz: Math.cos(h) * G.v * 0.8, life: 0.9, col: '#eef3f6', g: -1.2, s: 2.4 }); } }
    // 주인공 비행기: 자세(기울기 · 기수 · 방향타)는 규칙 시계로 돈 값을 읽는다. 빠르게 움직이면 날개 끝에 짧은 바람 줄
    kidM.root.position.copy(loc(k.x, k.z, FLY + Math.sin(wall * 2.4) * 0.16, v0)); kidM.root.rotation.set(k.pitch, head(sm + k.z) - k.face + k.spin, k.roll, 'YXZ');
    const kSpd = Math.hypot(k.vx, k.vz); kidM.update(wall, { rudder: clamp((k.face - k.tail) * 2.5, -0.5, 0.5), speed: kSpd });
    if (vis > 0 && kSpd > 4 && G.drops.length < 380) { kidM.root.updateMatrixWorld(); for (const tp of TIP) G.drops.push({ p: tp.clone().applyMatrix4(kidM.root.matrixWorld), vx: 0, vy: 0, vz: 0, life: 0.32, col: '#ffffff', g: 0, s: 0.45 }); }
    chargeRing.visible = G.charge > 0.03; if (chargeRing.visible) { chargeRing.position.copy(loc(k.x, k.z, 0.14, v1)); chargeRing.scale.setScalar(0.6 + G.charge * 1.5); chargeRing.material.color.set(G.charge >= 1 ? '#ffd23f' : '#ffe9a0'); }
    // 쏘는 길
    lane.visible = G.on && canFire();
    if (lane.visible) { const tg = aimAt(k), ang = tg ? Math.atan2(tg.x - k.x, tg.z - k.z) : 0; lane.position.copy(loc(k.x, k.z, 0.12, v1)); lane.rotation.set(0, head(sm + k.z) - ang, 0); lane.scale.set(1.5, 1, RANGE); lane.material.color.set(tg ? '#ffe14d' : '#ffffff'); lane.material.opacity = tg ? 0.2 : 0.1; }
    // UFO: 움직이는 쪽으로 기울고, 예고 중에는 떨고, 어지러우면 흔들린다
    for (const f of G.foes) {
      f.fs = f.fs === undefined || gone(f) || f.state === 'tumble' ? f.face : f.fs + wrap(f.face - f.fs) * Math.min(1, raw * 9);
      const r = f.m.root; r.position.copy(loc(f.x, f.z, f.y, v0));
      const dz = gone(f) ? Math.sin(wall * 14) * 0.3 : 0, roll = clamp(-f.vx * 0.05, -0.4, 0.4);
      r.rotation.set(f.kind === 'shield' ? 0 : clamp(f.vz * 0.03, -0.3, 0.3), head(sm + f.z) - f.fs, roll + dz, 'YXZ');
      const pk = f.stag / 0.2, sh = f.state === 'aim' || f.state === 'windup' ? 1 + Math.sin(f.st * 40) * 0.05 : 1; r.scale.setScalar(sh * (1 + pk * 0.1));
    }
    greetRing.visible = !!G.giant && !G.giant.gave && G.giant.z < 40 && (G.giant.hy ?? 0) < 2;
    if (G.giant) { const g = G.giant; g.m.root.position.copy(loc(g.x, g.z, g.y + (g.hy ?? 0) + Math.sin(wall * 0.8) * 0.6, v0)); g.m.root.rotation.set(0, head(sm + g.z), Math.sin(wall * 0.6) * 0.05, 'YXZ'); if (greetRing.visible) { greetRing.position.copy(loc(g.x, g.z, 0.15, v1)); greetRing.scale.setScalar(1 + g.meter * 0.25); greetRing.material.opacity = 0.35 + g.meter * 0.35; } }
    // 예고 원(테 + 차오르는 속) · 공격 줄
    let ti = 0, fi = 0; for (const [x, z, r, u, col] of tele) { if (ti >= 24) break; loc(x, z, 0.14, v0); compose(teleIM, ti, v0, 0, 0, 0, r); teleIM.setColorAt(ti++, C4.set(col)); if (u >= 0 && fi < 24) { v0.y = 0.13; compose(fillIM, fi, v0, 0, 0, 0, r * Math.min(1, u)); fillIM.setColorAt(fi++, C4.set(col)); } }
    teleIM.count = ti; fillIM.count = fi; teleIM.instanceMatrix.needsUpdate = fillIM.instanceMatrix.needsUpdate = true; if (ti) teleIM.instanceColor.needsUpdate = true; if (fi) fillIM.instanceColor.needsUpdate = true;
    let si = 0; for (const f of G.foes) if (f.line && si < 8) { const [x, z, x2, z2] = f.line, len = Math.hypot(x2 - x, z2 - z); if (len < 0.1) continue; loc((x + x2) / 2, (z + z2) / 2, 0.13, v0); compose(stripIM, si, v0, 0, head(sm + z) - Math.atan2(x2 - x, z2 - z), 0, f.kind === 'dasher' ? 1.6 : 0.7, 1, len); stripIM.setColorAt(si++, C4.set(f.lineCol ?? '#ff3b30')); }
    stripIM.count = si; stripIM.instanceMatrix.needsUpdate = true; if (si) stripIM.instanceColor.needsUpdate = true; stripIM.material.opacity = 0.3 + Math.abs(Math.sin(wall * 12)) * 0.3;
    // 별빛 방울 · 끈적이 방울 · 카드 · 반짝이
    let bi = 0; for (const b of G.shots) { if (bi >= 140) break; loc(b.x, b.z, b.y, v0); const s = b.big ? 1.9 : 0.9; compose(starIM, bi, v0, 0, wall * 7 + bi, 0, s); starIM.setColorAt(bi, C4.set(b.big ? '#ffe14d' : COLORS[b.col % 6])); compose(haloIM, bi++, v0, 0, 0, 0, s); }
    starIM.count = haloIM.count = bi; starIM.instanceMatrix.needsUpdate = haloIM.instanceMatrix.needsUpdate = true; if (bi) starIM.instanceColor.needsUpdate = true;
    G.muds.forEach((m, i) => { if (i < 16) compose(slimeIM, i, loc(m.x, m.z, m.y, v0), wall * 5, wall * 3, 0, 1, 0.8 + Math.sin(wall * 20 + i) * 0.1, 1); }); slimeIM.count = Math.min(16, G.muds.length); slimeIM.instanceMatrix.needsUpdate = true;
    let ci = 0; for (const c of G.cards) if (ci < 16) { compose(cardIM, ci, loc(c.x, c.z, c.y, v0), 0, wall * 5 + ci, 0.15, 1); cardIM.setColorAt(ci++, C4.set(KIND[c.kind].col)); } cardIM.count = ci; cardIM.instanceMatrix.needsUpdate = true; if (ci) cardIM.instanceColor.needsUpdate = true;
    let di = 0; for (const d of G.drops) { d.life -= vis; d.p.x += d.vx * vis; d.p.y += d.vy * vis; d.p.z += d.vz * vis; d.vy -= (d.g ?? 16) * vis; if (d.life > 0 && di < 420) { compose(dropIM, di, d.p, 0, 0, 0, (0.6 + d.life) * (d.s ?? 1)); dropIM.setColorAt(di++, C4.set(d.col)); } } if (vis > 0) G.drops = G.drops.filter(d => d.life > 0);
    dropIM.count = di; dropIM.instanceMatrix.needsUpdate = true; if (di) dropIM.instanceColor.needsUpdate = true;
    // 카메라: 우리 차 뒤 위에서 비행기를 반쯤 따라간다(수평선은 기울이지 않는다). 큰 우주선이 앞에 있으면 낮추고 앞을 더 본다. 터널에서는 천장 밑으로
    const bossOn = G.boss && !G.boss.hide && G.boss.state !== 'leave' && G.boss.state !== 'enter' ? 1 : 0;
    bossK += (bossOn - bossK) * Math.min(1, raw * 1.6); tnK += ((inTunnel(sm - 12) || inTunnel(sm + 4) ? 1 : 0) - tnK) * Math.min(1, raw * 3);
    const fk = 1 - bossK * 0.5, an = sm + k.z * 0.5 * fk;
    const p = P(an - lerp(15.5, 17, bossK), lerp(1.0, 0.6, bossK) + k.x * 0.35 * fk, lerp(12.8, 9.4, bossK) - tnK * 5.4, v0), l = P(an + lerp(6.5, 15, bossK), k.x * 0.2 * fk, lerp(1.2, 5.4, bossK), v1);
    if (camFirst) { camPos.copy(p); camLook.copy(l); camFirst = false; } const a = 1 - Math.exp(-raw * 5); camPos.lerp(p, a); camLook.lerp(l, a);
    fx.shield(P(sm, 0, 0.02, SV), head(sm), Math.min(1, G.shieldT * 4) * (G.shieldT < 0.7 ? 0.55 + 0.45 * Math.sin(wall * 30) : 1), raw);   // 방어막(끝나기 0.7초 전부터 깜박)
    camera.position.copy(camPos); fx.applyCamera(camera, G.shake, raw, camLook); fx.update(vis);   // 흔들림 · 기울기 · 시야 펀치 · 고리
    // 하늘 · 빛: 기록 시각에 따라 흐른다. 터널 안은 어둡다. 비 구간은 빗줄기
    const sLv = sm / WS, rain = lv.rains.some(r => sLv >= r.s1 && sLv <= r.s2), tg = moodTarget(lv, t / TF, sLv, rain, moodT);
    mood = mood ? mixMood(mood, tg, 1 - Math.exp(-raw * 1.6)) : mixMood(newMood(), tg, 1);
    const hz = sky.apply(mood); scene.fog.color.copy(hz); scene.background = hz; post.gradeWith(mood); post.final.uniforms.uExposure.value = Math.max(mood.exposure, 0.98);   // 11/11 밤 대표 "화면이 어둡다, 야간에 달리는 것 같다": 밤 기록이어도 아이 눈에 잘 보이는 밝기 아래로는 내려가지 않는다(밤 색은 그대로)
    sky.update(camera, t); KIT.night.value = mood.night ?? 0;   // 11/12 A4: 위 주석 끝에 묻혀 돌지 않던 하늘 갱신(하늘 위치 · 시간)과 도시 창 · 등불의 밤 값을 실행문으로 되살렸다
    P(sm, 0, 0, v0); sun.target.position.copy(v0); sun.position.copy(v0).addScaledVector(sky.u.uSunDir.value, 190); sun.intensity = mood.sunI; sun.color.setRGB(mood.sun.x, (0.896 * mood.sun.y) / 0.93, (0.716 * mood.sun.z) / 0.78); hemi.intensity = Math.max(mood.hemiI, 0.85) * (TOON ? 1.3 : 1); hemi.color.copy(mood.hemi); scene.environmentIntensity = Math.max(mood.env, 0.4) * (TOON ? 0.6 : 1);
    rainLines.visible = rain && tnK < 0.5;
    if (rainLines.visible) { for (let i = 0; i < RAIN_N; i++) { const x = camera.position.x + (((i * 73) % 97) / 97 - 0.5) * 70, z = camera.position.z + (((i * 37) % 89) / 89 - 0.5) * 70, f0 = (((i * 53) % 101) / 101) * 34 - wall * 26, y = camera.position.y - 22 + (((f0 % 34) + 34) % 34); rainPos.set([x, y, z, x + 0.15, y - 1.1, z], i * 6); } rainGeo.attributes.position.needsUpdate = true; }
    post.render(scene, camera, t, { focus: camera.position.distanceTo(P(sm, 0, 1, v1)), blur: 0.45 });
    // 화면 글자: 체력 · 남은 시간 · 점수 · 단계별 안내 한 줄
    G.hpLag += (G.hp - G.hpLag) * Math.min(1, raw * 2.2);
    $('hpBar').style.width = `${G.hp}%`; $('hpLag').style.width = `${Math.max(G.hp, G.hpLag)}%`; $('hpNum').textContent = Math.ceil(G.hp); $('hpBox').classList.toggle('low', G.hp < 35);
    $('clingN').textContent = G.lift > 0 ? '집게선이 지붕 짐을 끌어올려요!' : G.inv > 0 ? '잠깐 안전해요' : '';
    const rem = Math.max(0, T_END - t); $('clock').textContent = `${Math.floor(rem / 60)}:${String(Math.floor(rem % 60)).padStart(2, '0')}`; $('progBar').style.width = `${Math.min(1, t / T_DRIVE) * 100}%`;
    $('score').textContent = G.score.toLocaleString(); $('combo').textContent = G.combo >= 3 ? `연속 ${G.combo}` : G.star > 0 ? '세 갈래!' : G.shieldT > 0 ? '방어막!' : '';
    // 기술 단추: 손패가 바뀔 때만 다시 센다
    const sig = `${G.hand.length}:${G.skills}`; if (sig !== skSig) { skSig = sig; SKILLS.forEach((s, i) => { const pk = skillPick(s), el = $('sk' + i); el.classList.toggle('ready', !!pk.cards); el.querySelector('u').textContent = `${pk.have}/${pk.need}`; }); }
    const help = !G.on || G.finished ? '' : t < 9 ? '끌어서(WASD) 날아요 · 방울은 저절로 앞으로 나가요' : t > 13 && t < 21 ? '가만히 꾹(Space) 누르다 떼면 큰 방울!' : '';
    if (help !== helpTxt) { helpTxt = help; $('help').textContent = help; $('help').classList.toggle('off', !help); }
    if (G.boss) $('bossBar').style.width = `${Math.max(0, G.boss.hp / G.boss.max) * 100}%`;
  }

  // ── 끝: 결과 · 보관 ──
  const cityOK = !!cityOf(log) && arrivedAtEnd(log);
  let saved = null;
  // 놀이 도장(11/12): 일기에서 들어온 판이면 놀이 횟수에 더한다. "다시 저장"이 도장을 또 찍지 않게, 이미 찍혔으면 앞 결과를 그대로 쓴다(11/12 코드리뷰)
  // 첫 화면 UFO 카드(11/12): 이 판에서 받은 카드 중 가장 높은 등급(같으면 점수가 큰 종류) 한 장을 그 여정에 남긴다
  function bestUfo() {
    let best = null;
    for (const [key, n] of Object.entries(G.grades)) {
      const kind = key.slice(0, -1), grade = key.slice(-1), r = { A: 3, B: 2, C: 1 }[grade];
      if (!n || !r || !KIND[kind]) continue;
      const s = r * 1e5 + KIND[kind].pts;
      if (!best || s > best.s) best = { kind, grade, s };
    }
    return best && { kind: best.kind, grade: best.grade };
  }
  // 11/12 A2: 구성(도장 · 도시 카드 · 도감)마다 결과를 남기고, 다시 저장하면 실패한 구성만 다시 한다(reward.js 의 saveRun). 성공한 구성은 다시 부르지 않는다
  function doSave() {
    return saveRun(saved, { log, grades: G.grades, resultId: RESULT_ID, store: STORE, stamp: !TEST && FROM_OK ? { ufo: bestUfo() } : null, city: cityOK });
  }
  let firstDex = null;   // 저장 전 도감(처음 모은 칸을 세는 데만 쓴다. 저장 · 지급에는 쓰지 않는다)
  function finish() {
    G.finished = true; G.on = false; $('pauseGame').hidden = true; cancelHold(); keys.clear(); ptr = null;
    firstDex = SAVE ? readDex(STORE) : null;
    saved = SAVE ? doSave() : null;
    paintResult();
    setTimeout(() => { $('result').hidden = false; }, 1400);
  }
  function paintResult() {
    $('resTitle').textContent = G.respawns === 0 && G.hp >= 60 ? '우리 차를 완벽하게 지켰어요' : G.respawns <= 1 ? '우리 차를 잘 지켰어요' : '우리 차와 끝까지 함께 왔어요';
    $('resLine').textContent = `${FROM} → ${DEST} · 점수 ${G.score.toLocaleString()}`;
    // 상위 카드: 대상(도시 카드가 있는 도착지에 도착한 기록)일 때만 판을 보인다. 대상이 아니라는 안내는 준비판에서 먼저 한다(11/12 감사 S03)
    const base = cityOf(log);
    let city = '';
    if (base && arrivedAtEnd(log)) {
      const r = saved?.city, c = r?.card ?? { ...base, grade: 'S', n: 0 };
      const state = !SAVE ? 'test' : !r.ok ? 'fail' : r.dup ? 'have' : 'new';
      const note = state === 'test' ? `${NOTE_OFF} 보관함에 넣지 않았어요` : state === 'fail' ? `보관하지 못했어요 — ${WHY[r.why] ?? '알 수 없는 문제'} · 아래 「다시 저장」` : state === 'have' ? '이 여행의 카드는 이미 보관함에 있어요' : TEST ? '시험 보관함에 넣었어요' : '보관함에 넣었어요';
      city = cityCardHTML(c, log, note, state);
    }
    $('resCity').innerHTML = city;
    // 도감: 이번 판에 나온 UFO 의 받을 수 있는 칸(A 홀로 · B 포일 · C 일반). 모은 칸은 그림과 장수, 못 모은 칸은 흐리게
    // 11/12 D3: 칸 수 · 셈은 reward.js 의 UFO_SLOTS(실제로 받을 수 있는 19칸)만 쓴다 → 구름 고래선은 B 한 칸
    const slots = UFO_SLOTS.filter(([kind]) => KINDS_IN.includes(kind) && KIND[kind]);
    let filled = 0;
    $('resCards').innerHTML = [...new Set(slots.map(([kind]) => kind))].map(kind => `<div class="col"><small>${KIND[kind].short}</small>${slots.filter(([k]) => k === kind).map(([, g]) => { const n = G.grades[kind + g] ?? 0; if (n) filled++; return `<div class="hc k-${kind} g-${g}${n ? '' : ' none'}" style="background:${KIND[kind].col}">${cardHTML(KIND, kind, g)}${n ? `<span>×${n}</span>` : ''}</div>`; }).join('')}</div>`).join('');
    // 11/12 감사: 한 문장에 이어 붙이지 않고 줄을 나눈다 — ① 놀이 결과 ② 이 여행에 남은 것 ③ 저장 상태(실패는 따로 표시) ④ 알림. 집 · 나무 채색 개수(검증 통계)는 결과판에서 뺐다(__ufo.stage.bloomStat 로 본다)
    const d = saved?.dex, st = saved?.stamp, lines = [];
    const fresh = firstDex && d?.ok && !d.dup ? slots.filter(([k, g]) => (G.grades[k + g] ?? 0) > 0 && !(Number(firstDex[k + g]) > 0)).length : 0;
    lines.push(['', `UFO 카드 ${G.cardN}장 · 이번 판 도감 ${filled}/${slots.length}칸${fresh ? ` · 처음 모은 칸 ${fresh}` : ''}`]);
    if (st?.ok) lines.push(['', st.ufo && KIND[st.ufo.kind] ? `이 여행에 놀이 도장을 남겼어요 · 대표 카드 ${KIND[st.ufo.kind].short} ${GRADE_KO[st.ufo.grade] ?? ''}` : '이 여행에 놀이 도장을 남겼어요']);
    if (!SAVE) lines.push(['sub', `${NOTE_OFF} 도장 · 도감 · 상위 카드를 저장하지 않았어요`]);
    else {
      lines.push(d.ok ? ['sub', d.dup ? '이 결과는 이미 도감에 들어 있어요' : `${TEST ? '시험 ' : ''}도감에 저장했어요`] : ['fail', `도감에 넣지 못했어요 — ${WHY[d.why] ?? '알 수 없는 문제'}`]);
      if (st && !st.ok) lines.push(['fail', `놀이 도장을 찍지 못했어요 — ${WHY[st.why] ?? '알 수 없는 문제'}`]);   // 11/12 A2: 도장 실패도 알리고 다시 저장에 넣는다
    }
    if (window.__ufoNewJourney) lines.push(['sub', '새 여행 기록이 도착했어요 · 다음에 놀 수 있어요']);
    $('resStat').innerHTML = lines.map(([k, s]) => `<span class="say${k ? ' ' + k : ''}">${s}</span>`).join('');
    $('retrySave').hidden = !(SAVE && saved && [saved.city, saved.dex, saved.stamp].some(r => r && !r.ok));
  }
  $('retrySave').addEventListener('click', () => { if (!gate.open) return; saved = doSave(); paintResult(); });   // 주행 중(P 가 아닐 때)에는 다시 저장도 막는다(11/12 코드리뷰 낮음)

  // ── 고정 간격 반복 · 멈춤 · 화면 잠금 ──
  let paused = false, started = false, raf = 0, last = 0, acc = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const raw = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    if (G.on) { acc += raw; let n = 0; while (acc >= STEP && n < 6) { acc -= STEP; n++; tick(); } if (n >= 6) acc = 0; }
    render(raw);
  }
  const startLoop = () => { if (!raf) { last = performance.now(); acc = 0; raf = requestAnimationFrame(frame); } };
  const stopLoop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  function clearControls() { keys.clear(); ptr = null; cancelHold(); G.kid.tx = G.kid.x; G.kid.tz = G.kid.z; G.kid.vx = 0; G.kid.vz = 0; }
  function updatePause() {
    const open = gate.open;
    $('go').disabled = !open; $('resumeGame').disabled = !open;
    $('resumeGame').textContent = started ? '이어서 하기' : '시작 화면으로';
    $('pauseTitle').textContent = open ? '일시정지' : gate.state === 'restricted' ? '주행 중' : '차 상태 확인 중';   // 확인 전을 주행 중이라 단정하지 않는다(잠금은 그대로)
    $('pauseHint').textContent = open ? '놀이를 끝내기 전에 나가면 이번 카드는 저장되지 않아요.' : gate.state === 'restricted' ? '차를 세운 뒤에 이어서 할 수 있어요.' : '차 상태가 확인되면 이어서 할 수 있어요.';
    $('pauseHint').hidden = open && !started;
    $('demoBox').hidden = gate.native;
    if (!gate.native) $('demoGear').textContent = `${gate.demoGear === 'D' ? '주행 중 (D)' : '주차 중 (P)'} · 바꾸기`;
  }
  function pauseGame() { if (G.finished || !started) return; G.on = false; paused = true; clearControls(); updatePause(); $('pauseMenu').hidden = false; $('resumeGame').focus(); }
  function resumeGame() { if (!gate.open || G.finished) return; paused = false; $('pauseMenu').hidden = true; G.on = started; last = performance.now(); acc = 0; (started ? $('pauseGame') : $('go')).focus(); }
  function beginGame() { if (!gate.open) return; snd.unlock(); started = true; paused = false; $('pauseMenu').hidden = true; $('start').hidden = true; G.on = true; last = performance.now(); acc = 0; }
  // 화면 잠금: 잠기는 즉시 입력 · 소리 · 그리기 · 규칙을 멈춘다(저장을 기다리지 않는다). 풀려도 저절로 이어 하지 않는다(멈춤 화면에서 직접 누른다)
  gate.on(st => {
    if (st === 'allowed') { snd.allow(); startLoop(); updatePause(); if (started && !G.finished) { paused = true; $('pauseMenu').hidden = false; } }
    else { if (started && !G.finished) paused = true; G.on = false; clearControls(); snd.halt(); stopLoop(); updatePause(); }
  });
  $('go').addEventListener('click', beginGame);
  $('pauseGame').addEventListener('click', pauseGame);
  $('resumeGame').addEventListener('click', resumeGame);
  $('demoGear').addEventListener('click', () => gate.demoToggle());
  addEventListener('blur', () => { if (G.on) pauseGame(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.on) pauseGame(); });
  $('again').addEventListener('click', () => location.reload());
  $('fromTo').textContent = `${FROM} → ${DEST}`;
  $('startSub').textContent = `${log.date} · ${FROM} → ${DEST} · ${Math.round(log.totalKm)}km${log.synthetic ? ' · 시연용 기록' : ''}`;
  $('tag').hidden = !log.synthetic;
  // 11/12 감사 S02: 결과판의 주 단추는 보상 · 저장과 관계없이 항상 「이 여행으로 돌아가기」. 시작판 글자는 실제 목적지대로(일기 / 지도)
  $('startBack').href = BACK; $('startBack').textContent = FROM_DIARY ? '← 일기로' : '← 지도로'; $('leaveGame').href = BACK;
  if ($('resBack')) $('resBack').href = BACK;
  // 11/12 감사 S03: 준비판의 보상 약속을 실제 상태로(지급 규칙은 그대로 — grantCity 와 같은 판정을 읽기만 한다)
  if ($('rewardTxt')) {
    const c = cityOf(log), got = cityOK && SAVE ? gotCity(log, STORE) : false;
    $('rewardTxt').textContent = !SAVE ? (TEST ? '시험 판 · 카드를 저장하지 않아요' : '여행 카드 · 일기에서 연 판이 아니라 카드를 저장하지 않아요') : !cityOK ? 'UFO 카드를 모아 이 여행에 남겨요' : got === true ? `${c.name} 상위 카드는 이미 받았어요 · UFO 카드를 모아요` : `완주하면 ${c.name} 상위 카드를 받아요`;
  }
  function pickCar(name) { PAINT = CAR_PAINTS[name] ? name : 'mint'; car.setPaint(PAINT); try { localStorage.setItem('ufo-car', PAINT); } catch { /* 저장 못 해도 진행 */ } document.querySelectorAll('#carPick button').forEach(b => b.classList.toggle('on', b.dataset.car === PAINT)); }
  document.querySelectorAll('#carPick button').forEach(b => b.addEventListener('click', () => pickCar(b.dataset.car)));
  document.querySelectorAll('#carPick button').forEach(b => b.classList.toggle('on', b.dataset.car === PAINT));
  // 판 길이: 고르면 그 길이로 다시 연다(길 배율이 처음에 정해지기 때문)
  document.querySelectorAll('#lenPick button').forEach(b => {
    b.classList.toggle('on', b.dataset.len === LEN);
    b.addEventListener('click', () => { if (b.dataset.len === LEN) return; try { localStorage.setItem('ufo-len', b.dataset.len); } catch { /* 저장 못 해도 진행 */ } const u = new URL(location.href); u.searchParams.set('len', b.dataset.len); location.href = u.href; });
  });
  updatePause();
  if (gate.open) startLoop(); else snd.halt();
  if ((qs.has('auto') || TEST) && gate.open) beginGame();
  // 확인용 손잡이: 틱 = 실제 놀이와 같은 고정 간격 규칙. step 은 그리지 않고, run 은 그리면서 돈다 → 두 결과가 같아야 한다
  window.__ufo = { G, plan, tunnels, rests, bridge, V, T_DRIVE, T_END, LEN, RULES, RESULT_ID, TEST, spawn, P, renderer, scene, camera, stage, gate, get mood() { return mood; },
    pause: pauseGame, resume: resumeGame, press, release,
    step(n = 60) { for (let i = 0; i < n; i++) tick(); },
    run(n = 60) { for (let i = 0; i < n; i++) { tick(); render(STEP); } },
    until(fn, maxSec = 60) { for (let i = 0; i < maxSec * 60 && !fn(G); i++) tick(); return +G.t.toFixed(1); },
    snap() { camFirst = true; render(1 / 60); render(1 / 60); return +G.t.toFixed(1); },
    stat() { return { log: log.id, len: LEN, skills: G.skillN, t: Math.round(G.t), hp: Math.round(G.hp), minHp: Math.round(G.minHp), respawns: G.respawns, dmg: Object.fromEntries(Object.entries(G.damageBy).map(([key, n]) => [key, Math.round(n)])), clingSec: +G.clingT.toFixed(1), caught: G.caught, grades: G.grades, blocks: G.blocks, shots: G.shotN, hits: G.hits, big: G.bigN, kidHits: G.kidHits, blooms: G.blooms, score: G.score, finished: G.finished, saved }; },
    sim(total = Math.ceil(T_END) + 6) { const hp = []; for (let s = 0; s < total; s += 10) { this.step(600); hp.push(Math.round(G.hp)); } return { every10s: hp.join(' '), ...this.stat() }; } };
}
