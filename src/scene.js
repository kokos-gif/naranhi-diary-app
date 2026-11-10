// three.js 장면: 지형·장소·고리·상대·장애물·아이 차·우리 차. 게임 상태를 그리기만 하고 규칙은 모른다.
// 그래픽 교체(툰·그림자·후처리)는 2단계에서 한다. 지금은 임시 모양이다.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { place } from './models.js';
import { make } from './creatures.js';   // Quaternius 공룡 + 장난감 키트(거품·트레일러·익룡·비행기)
import { buildRoadside } from './roadside.js';   // 11/02: 실제 고속도로 문법(장난감 마을 toyscene.js 는 보관)
import { rngFrom } from './level.js';
import { G as GFX, patch } from './gfx/matlib.js';
import { Post } from './gfx/post.js';
import { makeSky } from './gfx/sky.js';
import { moodTarget, mixMood, newMood } from './gfx/mood.js';   // 11/10: 기록 시각에 따라 흐르는 빛
import { makeMotes } from './gfx/life.js';                      // 11/10: 꽃가루 · 반딧불
import { buildGrass } from './gfx/grass.js';
import { makeFamilyCar, balloonGeometry, balloonMaterial, makeReticle, makeRipples, makeDrops, signTexture, makeGantry } from './gfx/props.js';

// 품질: 기본 high(후처리·풀·하늘·반사), ?q=low 는 예전처럼 화면에 바로 그린다(차량 AP 대비)
const QUALITY = new URLSearchParams(location.search).get('q') === 'low' ? 'low' : 'high';
// 보스 크기(10/31: 더 커야 함) — 모델 배율
const BOSS_SCALE = { bronto: 1.35, trike: 2.1, stego: 2.0 };
// 시야(휠·두 손가락·버튼): 0 = 낮게 뒤따라감 · 1 = 높이 내려다봄
const VIEW_KEY = 'escort-view-2';   // 11/10 슈팅 개편: 기본 시야를 당겼다(0.5 → 0.22). 예전에 저장된 값은 쓰지 않는다

const SPH = new THREE.SphereGeometry(1, 16, 12);
const CONE = new THREE.ConeGeometry(1, 1, 10);
const lam = color => new THREE.MeshLambertMaterial({ color });
const smooth01 = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// 코스 중심선까지의 실제 거리. 코스가 굽은 곳에서 다른 구간의 산이 길을 덮지 않게 한다.
let distToCourse = () => 1e9;
function makeField(course, L) {
  const C = 40, cells = new Map(), key = (i, j) => i * 100003 + j;
  for (let s = -200; s <= L + 400; s += 8) {
    const c = course.sample(s), k = key(Math.floor(c.x / C), Math.floor(c.z / C));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(c.x, c.z);
  }
  return (px, pz) => {
    const ci = Math.floor(px / C), cj = Math.floor(pz / C);
    let best = 1e12;
    for (let di = -4; di <= 4; di++) for (let dj = -4; dj <= 4; dj++) {
      const a = cells.get(key(ci + di, cj + dj));
      if (a) for (let n = 0; n < a.length; n += 2) { const d = (a[n] - px) ** 2 + (a[n + 1] - pz) ** 2; if (d < best) best = d; }
    }
    return Math.sqrt(best);
  };
}

// 장난감 마을 지형: 길 양쪽 70m는 평평한 들(도시·목장·숲이 앉는 자리), 그 밖은 둥글고 낮은 언덕.
// 날카로운 능선 항은 뺐다(면이 각져 보이고 건물·나무가 비탈에서 떴다).

// 카메라 내려다보는 각 15°(tan). 세로 화각 42° 이므로 지평선이 화면 위에서 약 1/6 자리에 온다
const HORIZON_TAN = 0.268;

// 아이 카트의 운전자: GLB 의 'character' 메시(흰 구 머리)를 숨기고 카드 그림의 아이(파란 헬멧·노란 옷·살색 얼굴)를 같은 자리에 세운다
function dressDriver(kid) {
  const ch = kid.getObjectByName('character');
  if (!ch) return;
  kid.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ch), c = box.getCenter(new THREE.Vector3()), h = box.max.y - box.min.y;
  ch.visible = false;
  const M = (col, extra = {}) => new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.55, clearcoat: 0.4, ...extra });
  const g = new THREE.Group(); g.position.set(c.x, box.min.y, c.z);
  const u = h / 1.0;   // 캐릭터 키를 1 로 보고 비율로
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17 * u, 0.22 * u, 6, 14), M('#ffc233')); body.position.y = 0.3 * u; g.add(body);
  const arms = new THREE.Mesh(new THREE.CapsuleGeometry(0.06 * u, 0.3 * u, 4, 10), M('#ffc233')); arms.rotation.z = Math.PI / 2; arms.position.set(0, 0.36 * u, 0.1 * u); g.add(arms);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2 * u, 20, 14), M('#f6c9a0', { roughness: 0.7, clearcoat: 0.1 })); head.position.y = 0.66 * u; g.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.235 * u, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), M('#2f8cff', { roughness: 0.25, clearcoat: 1 })); helmet.position.y = 0.66 * u; g.add(helmet);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.236 * u, 0.025 * u, 8, 28, Math.PI), new THREE.MeshBasicMaterial({ color: '#ffffff' })); stripe.rotation.y = Math.PI / 2; stripe.rotation.z = 0; stripe.position.y = 0.66 * u; g.add(stripe);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.245 * u, 0.245 * u, 0.04 * u, 24), M('#1f6fd6', { roughness: 0.3, clearcoat: 1 })); brim.position.y = 0.6 * u; g.add(brim);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03 * u, 10, 8), new THREE.MeshBasicMaterial({ color: '#23304a' })); eye.position.set(s * 0.075 * u, 0.655 * u, 0.185 * u); g.add(eye);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.035 * u, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff9c8a', transparent: true, opacity: 0.7 })); cheek.position.set(s * 0.12 * u, 0.6 * u, 0.15 * u); cheek.scale.set(1, 0.6, 0.5); g.add(cheek);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  kid.add(g);
}

export function groundH(px, pz, au) {
  au = Math.min(au, distToCourse(px, pz));
  if (au < 70) return 0.05;
  const m = smooth01(70, 210, au);
  const n = 0.5 + 0.5 * Math.sin(px * 0.009 + Math.sin(pz * 0.006) * 2) * Math.cos(pz * 0.008 + px * 0.003);
  return 0.05 + m * n * 38;
}

function label(text, { w = 14, color = '#1f2a33', bg = 'rgba(246,243,234,.95)' } = {}) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 192;
  const x = c.getContext('2d');
  x.font = 'bold 84px "Malgun Gothic", sans-serif';
  const tw = Math.min(980, x.measureText(text).width);
  x.fillStyle = bg; x.beginPath(); x.roundRect((1024 - tw) / 2 - 36, 26, tw + 72, 140, 70); x.fill();
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 512, 98);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, fog: false }));
  sp.scale.set(w, w * 0.1875, 1);
  return sp;
}

// 임시 차: 아이 호위차(작고 둥근 색)와 우리 차(패밀리 SUV 실루엣). 실차 디자인은 쓰지 않는다.
function makeKidCar(color) {
  const g = makeCar(color);
  g.scale.set(0.8, 0.8, 0.7);
  const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 1.4, 10), lam('#4aa3df')); cannon.rotation.x = Math.PI / 2; cannon.position.set(0, 2.5, 0.6); g.add(cannon);
  return g;
}
function makeDadCar(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 4.8), lam(color)); body.position.y = 1.15; g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 3.2), lam('#cfe3f1')); cabin.position.set(0, 2.3, -0.3); g.add(cabin);
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.15, 2.4), lam('#3d4148')); rack.position.set(0, 2.9, -0.3); g.add(rack);
  const wg = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 16), wm = lam('#2b2f33');
  for (const [x, z] of [[-1.2, 1.6], [1.2, 1.6], [-1.2, -1.6], [1.2, -1.6]]) { const w = new THREE.Mesh(wg, wm); w.rotation.z = Math.PI / 2; w.position.set(x, 0.55, z); g.add(w); }
  const brakeMat = new THREE.MeshBasicMaterial({ color: '#6b1d1d' });
  for (const x of [-0.85, 0.85]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.1), brakeMat); b.position.set(x, 1.4, -2.42); g.add(b); }
  return { g, brakeMat };
}

function makePtero(c) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: c.enemyAngry, emissive: '#ffffff', emissiveIntensity: 0 });
  const wingMat = new THREE.MeshLambertMaterial({ color: c.enemyWing, side: THREE.DoubleSide });
  const body = new THREE.Mesh(SPH, bodyMat); body.scale.set(0.8, 0.7, 1.3); g.add(body);
  const head = new THREE.Mesh(SPH, bodyMat); head.scale.setScalar(0.62); head.position.set(0, 0.45, 1.2); g.add(head);
  const beak = new THREE.Mesh(CONE, lam('#f2c14e')); beak.scale.set(0.22, 1.1, 0.22); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.35, 2.05); g.add(beak);
  const crest = new THREE.Mesh(CONE, bodyMat); crest.scale.set(0.25, 1.2, 0.25); crest.rotation.x = -Math.PI / 2 - 0.5; crest.position.set(0, 0.85, 0.6); g.add(crest);
  const brows = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(SPH, lam('#ffffff')); eye.scale.setScalar(0.18); eye.position.set(0.28 * s, 0.6, 1.62); g.add(eye);
    const pupil = new THREE.Mesh(SPH, lam('#1f2a33')); pupil.scale.setScalar(0.09); pupil.position.set(0.3 * s, 0.6, 1.78); g.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.07), lam('#3a2420')); brow.position.set(0.28 * s, 0.84, 1.66); brow.rotation.z = 0.5 * s; g.add(brow); brows.push(brow);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(0.6 * s, 0.15, 0.1);
    const w = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 1.3), wingMat); w.position.x = 1.4 * s;
    pivot.add(w); g.add(pivot); wings.push(pivot);
  }
  return { g, bodyMat, wingMat, brows, wings, heart: null };
}

function makeBronto(color) {
  const g = new THREE.Group(), m = lam(color), dark = lam('#6a9f84');
  const body = new THREE.Mesh(SPH, m); body.scale.set(2.4, 2, 3.6); body.position.y = 4; g.add(body);
  for (const [x, z] of [[-1.3, 1.8], [1.3, 1.8], [-1.3, -1.8], [1.3, -1.8]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 3, 10), m); leg.position.set(x, 1.5, z); g.add(leg); }
  for (const z of [-1.5, 0, 1.5]) { const spot = new THREE.Mesh(SPH, dark); spot.scale.set(0.5, 0.3, 0.5); spot.position.set(0, 5.95, z); g.add(spot); }
  const neck = new THREE.Group(); neck.position.set(0, 5, 2.6); neck.rotation.x = 0.35; g.add(neck);
  const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 6, 10), m); nk.position.y = 3; neck.add(nk);
  const head = new THREE.Mesh(SPH, m); head.scale.set(1, 0.85, 1.3); head.position.set(0, 6.3, 0.5); neck.add(head);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(SPH, lam('#ffffff')); eye.scale.setScalar(0.25); eye.position.set(0.55 * s, 6.6, 0.9); neck.add(eye);
    const pupil = new THREE.Mesh(SPH, lam('#1f2a33')); pupil.scale.setScalar(0.12); pupil.position.set(0.62 * s, 6.6, 1.06); neck.add(pupil);
  }
  const tail = new THREE.Mesh(CONE, m); tail.scale.set(1.2, 5, 1.2); tail.rotation.x = -Math.PI / 2 - 0.25; tail.position.set(0, 3.6, -5.5); g.add(tail);
  return { g, neck };
}

function makeCar(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 4.4), lam(color)); body.position.y = 0.85; g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.8, 2.3), lam('#cfe3f1')); cabin.position.set(0, 1.7, -0.2); g.add(cabin);
  const wg = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 16), wm = lam('#2b2f33');
  // 바퀴 축은 차의 좌우 방향(x). 차축을 중심으로 구른다.
  for (const [x, z] of [[-1.1, 1.4], [1.1, 1.4], [-1.1, -1.4], [1.1, -1.4]]) { const w = new THREE.Mesh(wg, wm); w.rotation.z = Math.PI / 2; w.position.set(x, 0.45, z); g.add(w); }
  return g;
}

function makeCloud(mat) {
  const g = new THREE.Group();
  for (const [x, y, z, r] of [[0, 0, 0, 1.8], [1.5, 0.3, 0.2, 1.3], [-1.5, 0.2, -0.1, 1.4], [0.6, 0.9, -0.4, 1.1], [-0.5, -0.6, 0.5, 1.2]]) {
    const m = new THREE.Mesh(SPH, mat); m.scale.set(r, r * 0.85, r); m.position.set(x, y, z); g.add(m);
  }
  return g;
}

function makeTower(height) {
  const g = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: '#c4513f', wireframe: true });
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.9, height, 4, 6, true), red); frame.position.y = height / 2; g.add(frame);
  for (const y of [height - 1, height - 3]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 0.3), lam('#c4513f')); arm.position.y = y; g.add(arm); }
  const lamp = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: '#ff6b5a' })); lamp.scale.setScalar(0.5); lamp.position.y = height + 0.3; g.add(lamp);
  return g;
}

export class Stage {
  // 적응형 저품질(지침 3-3): 렌더 픽셀 비율만 1.0 으로. 후처리 체인은 유지(끄면 톤매핑·AA 가 같이 빠져 그림이 바뀐다)
  degrade() {
    if (this.degraded) return; this.degraded = true;
    this.renderer.setPixelRatio(1);
    this.resize();
  }

  constructor(canvas, skin) {
    this.skin = skin;
    this.quality = QUALITY;
    const high = QUALITY === 'high';
    // high: MSAA·톤매핑은 후처리 타깃이 맡는다(rnd2nd 파이프라인)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !high, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 1.5 : 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = high ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.post = high ? new Post(this.renderer) : null;
    this.scene = new THREE.Scene();
    // 반사광: 방 환경맵을 약하게(도장·물풍선·유리에 하이라이트)
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 2600);
    this.scene.fog = new THREE.Fog('#dcefff', 240, 1100);
    this.skyDome = makeSky();
    this.scene.add(this.skyDome.mesh);
    this.hemi = new THREE.HemisphereLight('#e4f3ff', '#7fae62', 1.0);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff3dc', 2.5);
    this.sun.position.set(-80, 140, -60);
    // 그림자: 아이 차 주변만 받는다(해가 아이 차를 따라간다)
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(high ? 4096 : 2048, high ? 4096 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 500 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.view = (() => { try { const v = parseFloat(localStorage.getItem(VIEW_KEY)); return Number.isFinite(v) ? v : 0.22; } catch { return 0.22; } })();   // 기본 시야 0.3→0.5(11/09: 한 단계 멀리서 우리 차와 공룡이 같이 보이게)
    this.sky = { day: new THREE.Color('#a8dcfb'), dusk: new THREE.Color('#f6c49a'), night: new THREE.Color('#26325a'), rain: new THREE.Color('#a9b6c4'), now: new THREE.Color() };
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3();
    this.v = [0, 1, 2, 3].map(() => new THREE.Vector3());
    this.shake = 0;
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const c = this.renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.post) { const b = this.renderer.getDrawingBufferSize(this.tmpBuf ??= new THREE.Vector2()); this.post.setSize(b.x, b.y); }
  }

  // 시야 조절: d > 0 이면 높이(멀리), d < 0 이면 낮게(가까이). 이 기기에 기억한다
  zoom(d) {
    this.view = Math.min(1, Math.max(0, this.view + d));
    try { localStorage.setItem(VIEW_KEY, String(this.view)); } catch { /* 저장이 막혀도 이번 판 동안은 쓴다 */ }
  }

  // 코스 좌표(s, x, y) → 세계 좌표
  at(s, x, y, out = new THREE.Vector3()) {
    const c = this.lv.course.sample(s);
    return out.set(c.x - c.tz * x, y, c.z + c.tx * x);
  }

  // 땅 위에 놓고 코스 방향으로 돌린다
  ground(obj, s, u, lift = 0) {
    const c = this.lv.course.sample(s), px = c.x - c.tz * u, pz = c.z + c.tx * u;
    obj.position.set(px, groundH(px, pz, Math.abs(u)) + lift, pz);
    obj.rotation.y = Math.atan2(c.tx, c.tz);
    return obj;
  }

  load(lv) {
    if (this.root) this.scene.remove(this.root);
    this.lv = lv;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.first = true;
    distToCourse = makeField(lv.course, lv.L);
    this.buildTerrain();
    this.toys = buildRoadside(this, groundH, distToCourse);   // 가드레일·방음벽·숲 띠·논밭·비닐하우스·먼 아파트(장난감 키트 모양)
    if (this.quality === 'high') {
      // 풀밭·들꽃: 길 밖(곡선에서 다른 구간 길도 피함)·키트 자리·휴게소 주차장 밖
      const keep = (s, u) => { const c = lv.course.sample(s), px = c.x - c.tz * u, pz = c.z + c.tx * u; return distToCourse(px, pz) > 8.7 && !this.toys.blocked(s, u) && !lv.rests.some(r => Math.abs(r.s - s) < 40 && u > 8 && u < 46); };
      this.grass = buildGrass(this, groundH, keep, rngFrom('grass-' + lv.log.id), { night: lv.daypart === 'night' });
      this.root.add(this.grass);
    } else this.grass = null;
    this.buildSigns();
    this.buildDecor();
    this.moodSnap = true;   // 새 판의 첫 프레임은 빛을 섞지 않고 바로 맞춘다
    this.buildPlaces();
    this.buildRings();
    this.buildEnemies();
    this.buildObstacles();
    this.buildActors();
    if (lv.mode === 'follow') this.buildTrail();
    this.buildRain();
    this.motes = makeMotes(rngFrom('motes-' + lv.log.id));
    this.root.add(this.motes.points);
  }

  // 길 따라가기: 우리 차가 남긴 빛나는 바퀴 자국(기록 궤적 위 우리 차 차선)
  buildTrail() {
    const lv = this.lv, n = Math.ceil(lv.L / 3);
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.06, 2), new THREE.MeshBasicMaterial({ color: '#ffd45a', transparent: true, opacity: 0.85 }), n * 2);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const s = i * 3, k = lv.course.sample(s);
      q.setFromEuler(e.set(0, Math.atan2(k.tx, k.tz), 0));
      for (const w of [-0.9, 0.9]) mesh.setMatrixAt(i * 2 + (w > 0 ? 1 : 0), m.compose(this.at(s, lv.dad(s) + w, 0.1, p), q, one));
    }
    this.root.add(mesh);
  }

  // 고속도로 문형 표지판: 900m마다. 노선 이름·가는 곳·남은 거리는 기록에서 온다
  buildSigns() {
    const lv = this.lv, log = lv.log, dest = (log.to || '').replace('시청', ''), road = log.road || '고속도로';
    for (let s = 420; s < lv.V * lv.T_DRIVE - 200; s += 900) {
      const km = Math.max(1, Math.round((1 - s / lv.L) * (log.endDist / 1000)));
      this.root.add(this.ground(makeGantry(signTexture(road, dest, km)), s, 0, 0));
    }
  }

  // 풍경 속 공룡(놀이와 무관): 먼 들판에서 풀 뜯는 무리, 하늘을 도는 익룡 떼. 모델은 6마리만 만들어 돌려 쓴다
  buildDecor() {
    const kinds = ['bronto', 'para', 'para', 'bronto', 'para', 'trike'];
    this.herd = kinds.map(k => { const d = make(k); d.root.scale.setScalar(k === 'bronto' ? 1.3 : 1.6); d.root.visible = false; this.root.add(d.root); return d; });
    this.flock = this.vehicle === 'plane' ? [] : [0, 1, 2, 3, 4].map(i => { const d = make(i % 2 ? 'ptero' : 'ptero-big'); d.root.scale.multiplyScalar(1.6); this.root.add(d.root); return d; });
  }

  buildTerrain() {
    const lv = this.lv;
    const U = [-230, -175, -132, -100, -76, -58, -44, -33, -24, -16, -12, -9, -6, -3, 0, 3, 6, 9, 12, 16, 24, 33, 44, 58, 76, 100, 132, 175, 230];
    const STEP = 10, rows = Math.ceil((lv.L + 500) / STEP) + 1, cols = U.length;
    const pos = new Float32Array(rows * cols * 3), col = new Float32Array(rows * cols * 3), uu = new Float32Array(rows * cols), idx = [];
    const c = new THREE.Color();
    // 기차게임 톤: 밝은 잔디·연한 밭 조각·하늘빛 도는 회색 도로
    const fields = ['#9bd873', '#b5e07f', '#8fd16a', '#cfe08c'].map(h => new THREE.Color(h));
    const low = new THREE.Color('#8fd16a'), mid = new THREE.Color('#7cc463'), high = new THREE.Color('#a9d98a');
    const road = new THREE.Color('#6a7180'), shoulder = new THREE.Color('#ecdfb8');
    for (let i = 0; i < rows; i++) {
      const s = -200 + i * STEP, k = lv.course.sample(s);
      for (let j = 0; j < cols; j++) {
        const u = U[j], px = k.x - k.tz * u, pz = k.z + k.tx * u, au = Math.min(Math.abs(u), distToCourse(px, pz)), y = groundH(px, pz, au);
        const o = (i * cols + j) * 3;
        pos[o] = px; pos[o + 1] = y; pos[o + 2] = pz; uu[i * cols + j] = u;
        // 도로·갓길은 셰이더가 그린다(아스팔트·차선). 정점 색은 들판 색
        if (au < 10 && this.quality === 'low') c.copy(au < 6.5 ? road : shoulder);
        else if (y < 2) c.copy(fields[(Math.floor(px / 80) + Math.floor(pz / 80) * 3) & 3]);
        else { const t = Math.min(1, y / 40); if (t < 0.5) c.copy(low).lerp(mid, t * 2); else c.copy(mid).lerp(high, (t - 0.5) * 2); }
        col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      }
    }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j, b = a + cols;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aU', new THREE.BufferAttribute(uu, 1));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const tMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    if (this.quality === 'high') patch(tMat, {
      key: 'escort-terrain',
      vPars: 'attribute float aU; varying float vU;',
      vMain: 'vU = aU;',
      fPars: 'varying float vU;',
      // 들판: 월드 노이즈로 얼룩·잔무늬 / 도로: 아스팔트 알갱이·땜질 자국·바퀴 자국 + 가장자리 실선(왼쪽 노랑·오른쪽 흰색) + 자갈 갓길
      // 정점 색(color_fragment)이 map 뒤에 곱해지므로 거칠기 자리(그 뒤)에서 색을 정한다
      fRough: `{
        vec2 wp = vWorld.xz;
        float au = abs(vU);
        vec3 g = diffuseColor.rgb * (0.82 + 0.3 * fbm2(wp * 0.035, 4)) * (0.94 + 0.12 * vnoise2(wp * 0.7));
        g = mix(g, g * vec3(1.08, 1.04, 0.8), smoothstep(0.55, 0.8, fbm2(wp * 0.012 + 3.0, 3)) * 0.6);
        float grain = vnoise2(wp * 4.0) * 0.5 + vnoise2(wp * 13.0) * 0.5;
        vec3 asph = mix(vec3(0.15, 0.16, 0.18), vec3(0.25, 0.26, 0.28), grain);
        asph *= 0.88 + 0.22 * smoothstep(0.3, 0.7, fbm2(wp * 0.06, 3));
        float lp = mod(vU + 5.25, 3.5) - 1.75;
        asph *= 1.0 - 0.1 * smoothstep(0.35, 0.0, abs(abs(lp) - 0.9));
        float edge = smoothstep(0.13, 0.06, abs(au - 6.3));
        asph = mix(asph, vU < 0.0 ? vec3(0.95, 0.72, 0.12) : vec3(0.93), edge);
        vec3 gravel = mix(vec3(0.52, 0.5, 0.46), vec3(0.7, 0.67, 0.6), vnoise2(wp * 9.0));
        vec3 c = mix(asph, gravel, smoothstep(7.0, 7.2, au));
        c = mix(c, g, smoothstep(8.3, 9.2, au));
        diffuseColor.rgb = c;
        roughnessFactor = au < 7.2 ? 0.78 : 0.95;
      }`,
    });
    const terrain = new THREE.Mesh(geo, tMat);
    terrain.receiveShadow = true;
    this.root.add(terrain);
    // 지형 띠 바깥을 메우는 바닥
    const mid0 = lv.course.sample(lv.L / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: '#8fd16a', roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(mid0.x, -1.5, mid0.z);
    this.root.add(floor);
    // 3차선 경계 점선
    const per = Math.ceil(lv.L / 12);
    const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.05, 3), new THREE.MeshBasicMaterial({ color: '#f4f1e6' }), per * 2);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < per; i++) {
      const s = i * 12, k = lv.course.sample(s);
      q.setFromEuler(e.set(0, Math.atan2(k.tx, k.tz), 0));
      [-lv.LANE / 2, lv.LANE / 2].forEach((u, j) => dash.setMatrixAt(i * 2 + j, m.compose(this.at(s, u, 0.12, p), q, one)));
    }
    this.root.add(dash);
  }

  buildPlaces() {
    const lv = this.lv, R = this.root;
    R.add(this.ground(label(`${lv.log.from} 출발`, { w: 20 }), 40, -16, 16));
    this.mounds = [];
    for (const t of lv.tunnels) {
      const len = t.s2 - t.s1;
      // 터널 산: 아이 차가 안에 있으면 반투명해진다(위에서 보는 카메라가 산 위만 보던 것 고침)
      const mound = new THREE.Mesh(SPH, new THREE.MeshLambertMaterial({ color: '#5c9a52', transparent: true, opacity: 1 })); mound.scale.set(30, 13, len / 2 + 6);
      this.mounds.push({ m: mound, s1: t.s1 - 40, s2: t.s2 + 30 });
      R.add(this.ground(mound, (t.s1 + t.s2) / 2, 0, -2));
      for (const s of [t.s1, t.s2]) {
        const portal = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 2), new THREE.MeshLambertMaterial({ color: '#9a9ea3', transparent: true, opacity: 1 })); frame.position.y = 4.5;
        const hole = new THREE.Mesh(new THREE.BoxGeometry(9.5, 6.2, 2.4), new THREE.MeshBasicMaterial({ color: '#1d2126', transparent: true, opacity: 1 })); hole.position.y = 3.1;
        portal.add(frame, hole);
        // 포털도 산처럼 아이 차가 터널 구간 안이면 투명해진다(11/09: 카메라가 포털을 지날 때 화면 아래 절반이 단색 상자로 덮이던 것 고침)
        this.mounds.push({ m: frame, s1: t.s1 - 40, s2: t.s2 + 30, lo: 0.18 }, { m: hole, s1: t.s1 - 40, s2: t.s2 + 30, lo: 0.08 });
        R.add(this.ground(portal, s, 0, 0));
      }
      R.add(this.ground(label('터널'), t.s1, -16, 17));
    }
    // 휴게소: 건물 몇 채와 주차된 차(기록의 휴게소 정차 지점)
    for (const r of lv.rests) {
      const g = new THREE.Group();
      const lot = new THREE.Mesh(new THREE.BoxGeometry(34, 0.2, 52), lam('#9ea3a8')); lot.receiveShadow = true; g.add(lot);
      ['sedan', 'van', 'taxi', 'truck', 'delivery', 'sedan', 'van'].forEach((name, i) => { const car = place(name, { length: 4.4 }); car.position.set(8, 0.1, -20 + i * 6.5); car.rotation.y = Math.PI / 2; g.add(car); });
      R.add(this.ground(g, r.s, 26, 0));
      R.add(this.ground(label('휴게소'), r.s, 26, 16));
    }
    // 휴게소 건물·마을 집은 toyscene.js(장난감 키트)가 놓는다
    // 도착 주차: 주차선 가운데가 목표. 정차 종류(충전·주유·주차)는 기록에서 온다.
    const pad = new THREE.Group();
    const lot = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 10), lam('#5d636b')); lot.position.y = 0.1; pad.add(lot);
    for (const x of [-3, 3]) { const line = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 8), lam('#f4f1e6')); line.position.set(x, 0.15, 0); pad.add(line); }
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.3, 24), lam('#f2b51c')); dot.position.y = 0.2; pad.add(dot);
    R.add(this.ground(pad, lv.L, 0, 0));
    const station = new THREE.Group();
    const kind = lv.end.kind;
    if (kind !== 'park') {
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 14), lam('#ffffff')); canopy.position.y = 6; station.add(canopy);
      for (const [x, z] of [[-5, -6], [5, -6], [-5, 6], [5, 6]]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6, 8), lam('#9aa3ab')); post.position.set(x, 3, z); station.add(post); }
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.6, 0.8), lam(kind === 'charge' ? '#2f9e6a' : '#d9534f')); pump.position.set(3.2, 1.3, 0); station.add(pump);
    }
    R.add(this.ground(station, lv.L, 14, 0));
    const endText = { charge: '충전소 · 우리 차 충전 중', fuel: '주유소 · 우리 차 주유 중', park: '도착 주차장' }[kind];
    R.add(this.ground(label(endText, { w: 26 }), lv.L, 14, 13));
    R.add(this.ground(label(lv.log.to, { w: 14 }), lv.L + 60, 0, 20));

    this.flags = [];
    for (const mk of lv.marks) {
      if (mk.kind === 'window_open') {
        [-13, -9, 9, 13].forEach((u, i) => {
          const pole = new THREE.Group();
          const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7, 6), lam('#eeeeee')); stick.position.y = 3.5;
          const pivot = new THREE.Group(); pivot.position.y = 6;
          // 삼각 페넌트(11/09): 네모 판이 멀리서 간판 상자처럼 보이던 것. 끝이 뾰족한 깃발 모양 + 흰 띠
          const pen = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.9, 0), new THREE.Vector3(0, -0.9, 0), new THREE.Vector3(3.2, 0, 0)]); pen.computeVertexNormals();
          const flag = new THREE.Mesh(pen, new THREE.MeshLambertMaterial({ color: ['#e8834e', '#f2b51c', '#4aa3df', '#e0525a'][i], side: THREE.DoubleSide })); flag.position.x = 0.05;
          const band = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.8), new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide })); band.position.x = 0.3; flag.add(band);
          pivot.add(flag); pole.add(stick, pivot);
          R.add(this.ground(pole, mk.s + i * 8, u, 0));
          this.flags.push(pivot);
        });
      } else {
        for (let u = -20; u <= 20; u += 6.5) { const puff = new THREE.Mesh(SPH, lam('#ffffff')); puff.scale.set(4, 1.6, 3); R.add(this.ground(puff, mk.s, u, 12)); }
      }
    }
    // 보스: 기록 사건 자리 길가에서 기다린다(three.js 장난감 공룡, dinos.js). 패턴은 game.js.
    const BOSS = { bronto: ['브론토', 7], trike: ['트리케라', 3.6], stego: ['스테고', 3.8] };
    this.brontos = lv.bosses.map((b, i) => {
      const [name, h] = BOSS[b.kind], d = make(b.kind), u = i % 2 ? 22 : -22, k = BOSS_SCALE[b.kind];
      d.root.scale.setScalar(k);
      this.ground(d.root, b.s, u, 0);
      d.root.rotation.y += u > 0 ? -Math.PI / 2 : Math.PI / 2;
      R.add(d.root);
      const tag = this.ground(label(`${name} · ${b.why}`, { w: 24 }), b.s, u, h * k + 4);
      R.add(tag);
      return { d, s: b.s, b, tag };
    });
  }

  buildRings() {
    const geo = new THREE.TorusGeometry(1.6, 0.22, 10, 32);
    this.ringMat = {
      plain: new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#6f9fc8', emissiveIntensity: 0.45 }),
      gold: new THREE.MeshLambertMaterial({ color: '#f6c445', emissive: '#b07a00', emissiveIntensity: 0.6 }),
      miss: new THREE.MeshBasicMaterial({ color: '#9aa1a8', transparent: true, opacity: 0.3 }),
    };
    const ry = r => (this.vehicle === 'plane' ? 9.6 : r.y);   // 비행기 판은 하늘 고리
    this.rings = this.lv.rings.map(r => {
      const m = new THREE.Mesh(geo, r.gold ? this.ringMat.gold : this.ringMat.plain);
      m.position.copy(this.at(r.s, r.x, ry(r)));
      m.lookAt(this.at(r.s + 1, r.x, ry(r)));
      const base = r.gold ? 1.15 : 1;
      m.scale.setScalar(base); m.visible = false;
      this.root.add(m);
      return { r, m, base, popT: null };
    });
  }

  // 공룡 떼: 모델은 화면 가까이 올 때 처음 만든다(판 전체 70여 마리를 미리 만들지 않는다)
  buildEnemies() {
    this.enemies = this.lv.enemies.map(e => ({ e, d: null, bub: null, done: false }));
  }

  buildObstacles() {
    const coneMat = lam('#f07f2e'), puddleMat = new THREE.MeshBasicMaterial({ color: '#6fa8d6', transparent: true, opacity: 0.75 });
    this.obstacles = this.lv.obstacles.map(o => {
      let g;
      if (o.kind === 'puddle') { g = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.05, 20), puddleMat); g.scale.z = 1.6; }
      else g = place('cone', { height: 1.3 });
      g.position.copy(this.at(o.s, o.x, o.kind === 'puddle' ? 0.1 : 0.02));
      g.visible = false;
      this.root.add(g);
      return { o, g };
    });
  }

  buildActors() {
    const c = this.skin.colors;
    // 아이 탈것: 자동차 = 카트(물풍선 대포를 얹음) · 비행기 = 장난감 프로펠러기(dinos.js). 우리 차 = SUV.
    let kid;
    if (this.vehicle === 'plane') { this.kidPlane = make('kid-plane'); kid = new THREE.Group(); this.kidPlane.root.scale.setScalar(1.4); kid.add(this.kidPlane.root); }
    else {
      kid = place('kart-oobi', { length: 3.4 });
      dressDriver(kid);   // 11/09 레드팀 S4: 모델의 흰 공 머리 대신 카드 속 아이(파란 헬멧·노란 옷)
      // 물풍선 바구니 + 발사 대롱: 알록달록한 풍선이 담겨 있다
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.55, 20, 1, true), new THREE.MeshPhysicalMaterial({ color: '#4aa3df', roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide }));
      tank.position.set(0, 1.05, -1.15); kid.add(tank);
      ['#ff6b6b', '#ffd23f', '#5ec8ff', '#7cf08a', '#ff8fb3'].forEach((c, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, clearcoat: 1 })); const a = i * 1.26; b.position.set(Math.cos(a) * 0.28, 1.3 + (i % 2) * 0.08, -1.15 + Math.sin(a) * 0.28); b.scale.y = 1.15; kid.add(b); });
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.3, 16), new THREE.MeshPhysicalMaterial({ color: '#ffd23f', roughness: 0.3, clearcoat: 1 })); cannon.rotation.x = Math.PI / 2 - 0.35; cannon.position.set(0.75, 1.25, 0.2); kid.add(cannon);
    }
    kid.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.player = { g: kid };
    // 우리 차가 끄는 공룡 트레일러(잡은 공룡이 여기 탄다). 낮은 짐칸이라 우리 차를 가리지 않는다
    this.trailer = make('trailer'); this.trailer.root.scale.setScalar(1.0);
    this.minis = []; this.miniSlots = [[-0.55, -0.9], [0.55, -0.9], [-0.55, 0.1], [0.55, 0.1], [-0.55, 1.0], [0.55, 1.0]];
    this.root.add(this.trailer.root);
    this.caughtShown = -1;
    // 우리 차: 절차 모델(클리어코트 도장·지붕 짐함·전조등). 아이 차보다 훨씬 크게(10/31)
    const fam = makeFamilyCar(this.skin.colors.dad ?? '#ff5a4e');
    fam.g.scale.setScalar(1.3);
    this.dadCar = { g: fam.g, brakeMat: fam.brakeMat, wheels: fam.wheels };
    const tag = label('♥ 우리 차', { w: 8, color: '#e0525a' }); tag.position.set(0, 4.3, 0); this.dadCar.g.add(tag);
    // 우리 차 발밑 빛 원: 어디 있는지 늘 보이게
    this.dadGlow = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.0, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
    this.dadGlow.position.y = 0.12; this.dadCar.g.add(this.dadGlow);
    // 밤 전조등(11/09 지침 1-4): 빛줄기 원뿔 2개(additive) + 전구 2개(블룸이 받게) + 스포트라이트 1개. daypart 가 night 일 때만 켠다
    this.headlights = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(2.6, 26, 18, 1, true).translate(0, -13, 0).rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff7d6', fog: false });
    for (const sx of [-0.62, 0.62]) {
      const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.set(sx, 0.75, 1.9); beam.rotation.x = 0.045; this.headlights.add(beam);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bulbMat); bulb.position.set(sx, 0.75, 1.95); this.headlights.add(bulb);
    }
    const spot = new THREE.SpotLight('#fff0b8', 28, 42, 0.55, 0.65, 1.2); spot.position.set(0, 1.0, 1.8); spot.target.position.set(0, -0.4, 30); this.headlights.add(spot, spot.target);
    this.headlights.visible = false;
    this.dadCar.g.add(this.headlights);
    this.root.add(this.player.g, this.dadCar.g);
    // 물풍선: 꼭지 달린 물방울 모양 + 출렁이는 고무 표면(gfx/props.js)
    this.balloonMesh = new THREE.InstancedMesh(balloonGeometry(), balloonMaterial(), 200);
    this.balloonMesh.count = 0;
    this.balloonMesh.frustumCulled = false;
    this.balloonMesh.castShadow = true;
    this.root.add(this.balloonMesh);
    this.bPrev = new WeakMap();
    // 풍선 그림자(나는 동안 땅 위 자리) · 과녁 · 날아갈 길 점선 · 물결 고리 · 물방울
    this.bShadow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.75, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false }), 200);
    this.bShadow.count = 0; this.bShadow.frustumCulled = false; this.root.add(this.bShadow);
    this.reticle = makeReticle(); this.root.add(this.reticle.g, this.reticle.arrow);
    this.arc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff6c8', fog: false }), 16);
    this.arc.frustumCulled = false; this.root.add(this.arc);
    this.ripples = makeRipples(); this.root.add(this.ripples); this.rip = [];
    this.drops = makeDrops(); this.root.add(this.drops); this.dropL = [];
    this.tmpQI = new THREE.Quaternion();
    // 물튀김 파티클(P0-2): 맞을 때마다 12개, 0.5초. 무지개 풍선 색도 인스턴스 색으로 쓴다.
    this.balloonMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(200 * 3), 3);
    this.parts = [];
    this.partMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 6, 5), new THREE.MeshBasicMaterial({ color: '#9fdcff' }), 240);
    this.partMesh.count = 0; this.partMesh.frustumCulled = false;
    this.root.add(this.partMesh);
    // 브론토 휩쓸기 예고: 빨간 차선 띠
    this.laneWarn = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 40), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.4 }));
    this.laneWarn.visible = false;
    this.root.add(this.laneWarn);
    // 아이 차 "괜찮아" 하트(P0-3)
    this.cheerTag = label('♥ 괜찮아', { w: 7, color: '#e0525a' }); this.cheerTag.position.set(0, 3.6, 0); this.cheerTag.visible = false;
    kid.add(this.cheerTag);
    // 모으기 표시(11/10): 꾹 누르는 동안 발밑 고리가 커지고 대롱 끝 물풍선이 부푼다. 다 모이면 노랗게 떤다
    this.chargeRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5ec8ff', transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    this.chargeRing.position.y = 0.15; this.chargeRing.visible = false;
    this.chargeBall = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), new THREE.MeshPhysicalMaterial({ color: '#5ec8ff', roughness: 0.2, clearcoat: 1, transparent: true, opacity: 0.92 }));
    this.chargeBall.position.set(0.75, 2.0, 0.9); this.chargeBall.visible = false;
    kid.add(this.chargeRing, this.chargeBall);
    Object.assign(this, { surpriseT: -9, cheerT: -9, wheelie: 0, bump: 0, clock: 0 });
  }

  // 화면 좌표(픽셀): 점수 팝업용
  project(s, x, y) {
    const p = this.at(s, x, y, this.tmpP ??= new THREE.Vector3()).project(this.camera);
    if (p.z > 1) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: (p.x * 0.5 + 0.5) * r.width, y: (-p.y * 0.5 + 0.5) * r.height };
  }
  // 물튀김: 퍼지는 방향은 고정 수열(그림만, 판 결과와 무관)
  // vs0 = 맞은 상대가 달리는 속도(m/s). 달리는 공룡에 맞은 물은 같이 앞으로 간다(11/10: 물결이 뒤에 남아 아이 차 밑에 깔리던 것)
  splash(s, x, y = 2, _k, vs0 = 0) {
    // 물방울 16개가 왕관처럼 튀고, 땅(또는 맞은 자리)에 물결 고리 두 겹이 퍼진다
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, k = 0.6 + ((i * 7) % 5) * 0.15;
      this.dropL.push({ s, x, y, vs: Math.cos(a) * 7 * k + vs0, vx: Math.sin(a) * 7 * k, vy: 5 + (i % 3) * 2.2, life: 0.7, max: 0.7 });
    }
    this.rip.push({ s, x, y: Math.max(0.15, y - 0.5), age: 0, life: 0.8, k: 4.5, vs: vs0 }, { s, x, y: Math.max(0.15, y - 0.5), age: -0.12, life: 0.7, k: 3, vs: vs0 });
  }
  // 물벼락(11/10): 큰 물풍선이 터진 자리. 물방울 40개 + 반경만큼 퍼지는 물결 두 겹 + 화면 흔들림
  boom(s, x, r) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, k = 0.5 + ((i * 7) % 6) * 0.14;
      this.dropL.push({ s, x, y: 1.2, vs: Math.cos(a) * r * 2.4 * k + this.lv.V, vx: Math.sin(a) * r * 2.4 * k, vy: 6 + (i % 4) * 2.4, life: 0.8, max: 0.8 });
    }
    this.rip.push({ s, x, y: 0.2, age: 0, life: 0.7, k: r * 1.5, vs: this.lv.V }, { s, x, y: 0.2, age: -0.1, life: 0.8, k: r * 1.1, vs: this.lv.V });
    this.shake = Math.max(this.shake, 0.1);
  }
  dust(e) { for (let i = 0; i < 6; i++) this.parts.push({ s: e.s + i - 3, x: e.cx, y: 0.3, vs: 0, vx: -e.side * (1 + i * 0.3), vy: 2 + (i % 2), life: 0.6, dust: true }); }
  dadSurprise() { this.surpriseT = this.clock; this.shake = 0.2; }
  // 트레일러 우리에 잡은 공룡 미니어처를 태운다(6칸까지, 그 뒤는 머리 위 숫자만)
  addMini(kind) {
    if (this.minis.length >= this.miniSlots.length) return;
    const m = make(`${this.vehicle === 'plane' ? 'ptero' : 'raptor'}${kind === 'mid' ? '' : '-' + kind}`), [x, z] = this.miniSlots[this.minis.length];
    m.root.scale.setScalar(this.vehicle === 'plane' ? 0.3 : 0.38); m.root.position.set(x, 1.0, z);
    this.trailer.root.add(m.root); this.minis.push(m);
  }
  cheer() { this.cheerT = this.clock; }

  buildRain() {
    const N = 900, pos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 140, y = Math.random() * 70, z = (Math.random() - 0.5) * 140;
      pos.set([x, y, z, x - 0.3, y - 2.2, z], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#d8e8f6', transparent: true, opacity: 0.6 }));
    this.rain.frustumCulled = false; this.rain.visible = false;
    this.root.add(this.rain);
  }

  render(game, dt) {
    const lv = this.lv, t = game.t, s = game.s, [v0, v1, v2, v3] = this.v;
    const near = os => os > s - 12 && os < s + 330;

    // 아이 차와 우리 차. 우리 차는 기록 궤적 위 차선(lv.dad)을 일정 속도로 앞서 간다.
    const pl = this.player, plane = this.vehicle === 'plane', ky = plane ? game.y : 0.05, ks = game.ks ?? s;
    this.clock += dt;
    GFX.uTime.value = this.clock;
    pl.g.position.copy(this.at(ks, game.x, ky, v0));
    pl.g.lookAt(this.at(ks + 6, game.x + game.vx * 0.05, ky, v1));
    // 앞뒤로 움직일 때 살짝 숙이고 젖힌다
    pl.g.rotateX(-Math.max(-0.12, Math.min(0.12, (game.vz ?? 0) * 0.01)));
    if (plane) { pl.g.rotateZ(-game.vx * 0.03); this.kidPlane.pose('fly', this.clock); }
    // 출발 3초: 앞바퀴 들썩
    if (this.wheelie > 0) { this.wheelie -= dt; pl.g.rotateX(-Math.sin((0.5 - this.wheelie) * Math.PI * 2) * 0.25); }
    pl.g.visible = !(game.inv > 0 && Math.floor(t * 12) % 2 === 0);
    const ch = game.charge ?? 0, full = ch >= 1;
    this.chargeRing.visible = this.chargeBall.visible = ch > 0.02;
    if (ch > 0.02) {
      this.chargeRing.scale.setScalar(0.6 + ch * 1.6);
      this.chargeRing.material.color.set(full ? '#ffd23f' : '#5ec8ff');
      this.chargeRing.material.opacity = 0.5 + 0.4 * Math.abs(Math.sin(this.clock * (full ? 14 : 6)));
      this.chargeBall.material.color.set(full ? '#ffd23f' : '#5ec8ff');
      this.chargeBall.scale.setScalar(0.5 + ch * 1.4 + (full ? Math.sin(this.clock * 30) * 0.06 : 0));
    }
    this.cheerTag.visible = this.clock - this.cheerT < 0.9;
    // 주차 단계(165→180초): 순간이동 대신 앞서가던 간격(DAD_AHEAD)을 서서히 줄이며 갓길(x=4)로 붙어 L-2 에 선다(코드리뷰 11/08 #2). 단조 증가라 뒤로 가지 않는다
    const parking = t >= lv.T_DRIVE, k = parking ? Math.min(1, (t - lv.T_DRIVE) / (lv.T_END - lv.T_DRIVE)) : 0, ke = k * k * (3 - 2 * k);
    const ds = Math.min(lv.L - 2, s + lv.DAD_AHEAD * (1 - ke));
    const dx = lv.dad(ds) * (1 - ke) + 4 * ke, dx6 = lv.dad(Math.min(ds + 6, lv.L)) * (1 - ke) + 4 * ke;
    this.dadCar.g.position.copy(this.at(ds, dx, 0.05, v0));
    this.dadCar.g.lookAt(this.at(ds + 6, dx6, 0.05, v1));
    // 우리 차 놀람(P0-1): 브레이크등 0.6초 + 차체 스쿼시
    const sp = this.clock - this.surpriseT, surprised = sp < 0.6;
    this.dadCar.g.scale.set(1, surprised ? 1 - 0.18 * Math.sin((sp / 0.6) * Math.PI) : 1, 1);
    // 우리 차 브레이크등: 급제동 기록 지점(연출만, 점수와 무관)
    const braking = lv.marks.some(mk => mk.kind === 'hard_brake' && Math.abs(mk.s - ds) < 25) || parking || surprised;
    this.dadCar.brakeMat.color.set(braking ? '#ff3b30' : '#6b1d1d');
    this.dadCar.brakeMat.emissiveIntensity = braking ? 3 : 0.25;
    for (const w of this.dadCar.wheels) w.rotation.x += (parking ? 0 : lv.V) * dt / 0.6;
    this.dadGlow.material.opacity = 0.35 + Math.sin(this.clock * 4) * 0.15;
    // 트레일러: 우리 차 뒤를 따라온다. 잡은 공룡 수를 머리 위에 띄운다
    const ts = ds - 7.4, tx = parking ? dx : lv.dad(ts);
    this.trailer.root.position.copy(this.at(ts, tx, 0.05, v0));
    this.trailer.root.lookAt(this.at(ds, dx, 0.05, v1));
    this.trailerAt = (this.trailerAt ??= new THREE.Vector3()).copy(this.trailer.root.position).add(this.tmpUp ??= new THREE.Vector3(0, 2.2, 0));
    if (this.caughtShown !== game.caught && game.caught > 0) {
      this.caughtShown = game.caught;
      if (this.caughtTag) this.trailer.root.remove(this.caughtTag);
      this.caughtTag = label(`🦖 ${game.caught}`, { w: 5 }); this.caughtTag.position.set(0, 2.9, 0); this.trailer.root.add(this.caughtTag);
    }
    this.minis.forEach((m, i) => m.pose('idle', this.clock + i));

    // 카메라: 시야 값(0 낮게 뒤따라감 ~ 1 높이 내려다봄)을 휠·두 손가락·버튼으로 바꾼다(10/31: 탑뷰라 답답함)
    // 11/09 레드팀 S5: 카메라를 조금 낮추고(up 24→16) 뒤로 빼서(back 20→24) 지평선이 늘 화면 위 15° 자리(약 1/6)에 오게. 하늘 셰이더·구름·밤 별이 찍힌다. 아이 차는 화면 아래 1/4 그대로
    const vv = this.view, back = 14 + vv * 24, up = 6 + vv * 16, ahead = 30 - vv * 8, anchor = s + (game.z ?? 0) * 0.55;
    const camT = this.at(anchor - back, game.x * (0.4 - vv * 0.15), up + (plane ? game.y * 0.7 : 0), v2), look = this.at(anchor + ahead, game.x * 0.2, (plane ? game.y * 0.5 : 0) + up - (back + ahead) * HORIZON_TAN, v3);
    if (this.first) { this.camPos.copy(camT); this.camLook.copy(look); this.first = false; }
    const a = 1 - Math.exp(-dt * 5);
    this.camPos.lerp(camT, a); this.camLook.lerp(look, a);
    this.camera.position.copy(this.camPos);
    if (this.bump > 0) { this.bump -= dt; this.camera.position.y += Math.sin(this.bump * 40) * 0.12; }
    if (this.shake > 0) { this.shake -= dt; this.camera.position.x += (Math.random() - 0.5) * 0.8; this.camera.position.y += (Math.random() - 0.5) * 0.8; }
    this.camera.lookAt(this.camLook);

    // 고리
    for (const v of this.rings) {
      const r = v.r;
      // 아이 차를 지난 고리는 카메라를 가리므로 바로 숨긴다
      // 아이 차 코앞(1.5m)부터는 숨긴다. 통과 연출은 커지는 대신 오므라들며 사라진다(11/09: 1.5배로 커지던 고리가 카메라 앞에서 화면 절반을 덮던 것 고침)
      v.m.visible = (r.s > s + 1.5 && r.s < s + 330) || (v.popT !== null && t - v.popT < 0.25);
      if (r.state === 1 && v.popT === null) v.popT = t;
      if (r.state === 2) v.m.material = this.ringMat.miss;
      if (v.popT !== null) { const p = (t - v.popT) / 0.25; v.m.scale.setScalar(v.base * Math.max(0.05, 1 - p)); if (p >= 1) v.m.visible = false; }
      else if (r.gold) v.m.rotateZ(dt * 1.5);
    }

    // 공룡: 풀숲에서 기다림 → 예고(제자리 들썩) → 우리 차로 달려듦(달리는 쪽을 본다) →
    // 물풍선 맞을 때마다 거품이 차오름 → 다 차면 거품에 갇혀 떠올라 트레일러로 날아감
    const dadX = lv.dad(ds), clk = this.clock, foe = plane ? 'ptero' : 'raptor';
    this.camera.updateMatrixWorld();
    const camRight = (this.tmpRight ??= new THREE.Vector3()).setFromMatrixColumn(this.camera.matrixWorld, 0);
    for (const v of this.enemies) {
      const e = v.e;
      if (v.hp) v.hp.bg.visible = v.hp.fill.visible = false;
      const show = !v.done && e.cx !== undefined && e.s > s - 40 && e.s < s + 330;
      if (!show) { if (v.d) v.d.root.visible = false; if (v.bub) v.bub.root.visible = false; continue; }
      if (!v.d) {
        v.d = make(e.kind === 'mid' ? foe : `${foe}-${e.kind}`); this.root.add(v.d.root);
        // 예고 "!" 말풍선(11/09): 양옆 화살표만으로는 어느 공룡이 오는지 안 보였다. 스프라이트 하나를 복제해 머리 위에 단다
        v.mark = (this.warnMark ??= label('!', { w: 3.2, color: '#ffffff', bg: 'rgba(255,77,61,.96)' })).clone();
        v.mark.position.set(0, 2.7, 0); v.mark.visible = false; v.d.root.add(v.mark);
      }
      const R = v.d.root, y = e.y ?? 0, sc = plane ? 1.3 : 1.4;   // 11/09: 랩터 1.1→1.4(우리 차 앞 싸움이 화면 위쪽에 작게만 보이던 것)
      R.visible = true;
      if (v.mark) { v.mark.visible = e.state === 'warn'; if (v.mark.visible) v.mark.position.y = 2.7 + Math.abs(Math.sin(t * 10)) * 0.5; }
      let bubK = 0;
      if (e.state === 'caught') {
        const d = t - e.ct;
        if (d > 1.25) { v.done = true; R.visible = false; if (v.bub) v.bub.root.visible = false; this.addMini(e.kind); continue; }
        // 0~0.45초: 거품이 다 차고 떠오름 · 0.45~1.25초: 포물선을 그리며 트레일러로
        const up = this.at(e.s, e.cx, y + 1 + Math.min(d, 0.45) * 6, v0);
        if (d > 0.45) { const k = (d - 0.45) / 0.8; up.lerp(this.trailerAt, k); up.y += Math.sin(k * Math.PI) * 6; }
        R.position.copy(up); R.rotation.y += dt * 4;
        R.scale.setScalar(sc * (d > 0.45 ? 1 - ((d - 0.45) / 0.8) * 0.6 : 1));
        v.d.pose('caught', clk);
        bubK = 1.15 * R.scale.x / sc;
      } else if (e.state === 'fled') {
        const d = t - e.ft;
        if (d > 1.5) { R.visible = false; if (v.bub) v.bub.root.visible = false; continue; }
        const ox = e.cx + Math.sign(e.cx - dadX || e.side) * d * 12;
        R.position.copy(this.at(e.s, ox, y, v0));
        R.lookAt(this.at(e.s, ox + Math.sign(ox - dadX || 1) * 6, y, v1));
        R.scale.setScalar(sc);
        v.d.pose(plane ? 'fly' : 'run', clk);
      } else if (e.state === 'charge') {
        // 11/10 슈팅 개편: 우리 차를 뒤쫓아 같은 방향으로 달린다(앞 + 옆으로 흔드는 쪽을 본다)
        R.position.copy(this.at(e.s, e.cx, y, v0));
        R.lookAt(this.at(e.s + 8, e.cx + (e.vx ?? 0) * 0.6, y, v1));
        R.scale.setScalar(sc);
        v.d.pose(plane ? 'fly' : 'run', clk);
        bubK = e.hit ? 0.55 + (e.hit / e.hp) * 0.4 : 0;
      } else {
        // 기다림·예고: 길 쪽을 보고 선다. 예고 중엔 제자리에서 들썩인다
        const hop = e.state === 'warn' ? Math.abs(Math.sin(t * 14)) * 0.45 : 0;
        R.position.copy(this.at(e.s, e.cx, y + hop, v0));
        R.lookAt(this.at(e.s, 0, y + hop, v1));
        R.scale.setScalar(sc);
        v.d.pose(plane ? 'fly' : e.state === 'warn' ? 'run' : 'idle', clk + e.off);
      }
      // 맞은 순간 스쿼시(0.3초)
      const f = e.flash ? (t - e.flash) / 0.3 : 1;
      if (f < 1 && e.state !== 'caught') R.scale.y *= f < 0.4 ? 0.6 + f * 1.5 : 1.2 - (f - 0.4) * 0.33;
      if (bubK > 0) {
        if (!v.bub) { v.bub = make('bubble'); this.root.add(v.bub.root); }
        v.bub.root.visible = true;
        v.bub.root.position.copy(R.position); v.bub.root.position.y += 1.1 * R.scale.x;
        v.bub.root.scale.setScalar(bubK * 1.25 * (e.kind === 'big' ? 1.35 : e.kind === 'small' ? 0.8 : 1));
        v.bub.pose('idle', clk);
      } else if (v.bub) v.bub.root.visible = false;
      // 체력 막대(11/10 슈팅 개편): 쫓아오는 동안 머리 위에. 초록 → 노랑 → 빨강
      if (e.state === 'charge') {
        if (!v.hp) {
          const bg = new THREE.Sprite(this.hpBgMat ??= new THREE.SpriteMaterial({ color: '#16203a', transparent: true, opacity: 0.85, depthTest: false, fog: false }));
          const fill = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#7cf08a', depthTest: false, fog: false }));
          fill.center.set(0, 0.5); bg.renderOrder = 20; fill.renderOrder = 21;
          this.root.add(bg, fill); v.hp = { bg, fill };
        }
        const W = e.kind === 'big' ? 4.2 : e.kind === 'small' ? 2.0 : 2.8, left = 1 - (e.hit ?? 0) / e.hp;
        const top = v0.copy(R.position); top.y += e.kind === 'big' ? 5.0 : e.kind === 'small' ? 2.9 : 3.6;
        v.hp.bg.visible = v.hp.fill.visible = true;
        v.hp.bg.position.copy(top); v.hp.bg.scale.set(W + 0.24, 0.7, 1);
        v.hp.fill.position.copy(top).addScaledVector(camRight, -W / 2); v.hp.fill.scale.set(Math.max(0.001, W * left), 0.46, 1);
        v.hp.fill.material.color.set(left > 0.5 ? '#7cf08a' : left > 0.25 ? '#ffd23f' : '#ff5a4e');
      }
    }

    // 보스: 길가에서 기다림 → 패턴 중엔 우리 차 앞에서 움직임 → 잡으면 거품에 갇혀 트레일러 위에 떠서 따라온다
    const B = game.boss;
    this.laneWarn.visible = false;
    for (const v of this.brontos) {
      const b = v.b, mine = B && B.b === b, beaten = game.bossesBeaten.includes(b.kind), R = v.d.root;
      v.tag.visible = !mine && !b.done;
      if (mine) {
        R.visible = true;
        // 우리 차와 같이 앞으로 달리므로 앞(진행 방향)을 본다(10/31: 트리케라가 뒤로 뛰던 것 고침)
        this.ground(R, B.s, B.cx, 0);
        const f = B.flash ? (t - B.flash) / 0.3 : 1, k = BOSS_SCALE[B.kind];
        R.scale.setScalar(k * (f < 1 ? 1 + Math.sin(f * Math.PI) * 0.08 : 1));
        v.d.pose((B.kind === 'stego' && B.tail) || (B.kind === 'bronto' && B.sweep) ? 'tail' : 'run', clk);
        if (B.kind === 'bronto' && (B.warnLane || B.sweep)) {
          this.laneWarn.visible = true;
          this.ground(this.laneWarn, B.s - 22, B.lane * lv.LANE, 0.08);
          this.laneWarn.material.opacity = B.sweep ? 0.75 : 0.25 + Math.abs(Math.sin(t * 10)) * 0.3;
        }
        // 트리케라 돌진 예고(11/10): 트리케라 앞에서 우리 차까지 빨간 띠
        if (B.kind === 'trike' && (B.warnLane || B.sweep)) {
          this.laneWarn.visible = true;
          this.ground(this.laneWarn, B.s + 12, B.cx, 0.08);
          this.laneWarn.material.opacity = B.sweep ? 0.75 : 0.25 + Math.abs(Math.sin(t * 10)) * 0.3;
        }
      } else if (b.done) {
        R.visible = beaten && !parking;
        if (beaten) {
          const i = game.bossFriends.indexOf(b.kind);
          if (!v.bub) { v.bub = make('bubble'); this.root.add(v.bub.root); }
          R.position.copy(this.trailerAt); R.position.y += 4 + i * 3.2 + Math.sin(clk * 2 + i) * 0.3; R.scale.setScalar(0.22 * BOSS_SCALE[b.kind]);
          R.rotation.y += dt;
          v.bub.root.position.copy(R.position); v.bub.root.position.y += 1.1; v.bub.root.scale.setScalar(1.5); v.bub.pose('idle', clk);
          v.d.pose('caught', clk);
        }
        if (v.bub) v.bub.root.visible = beaten && !parking;
      } else v.d.pose('idle', clk);
    }

    // 물튀김·먼지 파티클
    const pm = this.partMesh, pM = this.tmpM2 ??= new THREE.Matrix4();
    this.parts = this.parts.filter(p => (p.life -= dt) > 0);
    pm.count = Math.min(this.parts.length, 240);
    for (let i = 0; i < pm.count; i++) {
      const p = this.parts[i];
      p.s += p.vs * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 18 * dt;
      pM.makeTranslation(this.at(p.s, p.x, Math.max(0.1, p.y), v0));
      pm.setMatrixAt(i, pM);
    }
    pm.instanceMatrix.needsUpdate = true;
    this.toys.update(s, dt);
    for (const md of this.mounds) { const inside = ks > md.s1 && ks < md.s2, o = md.m.material; o.opacity += ((inside ? (md.lo ?? 0.22) : 1) - o.opacity) * Math.min(1, dt * 6); o.depthWrite = o.opacity > 0.95; }
    this.grass?.userData.near(s);

    for (const v of this.obstacles) v.g.visible = !plane && near(v.o.s);

    // 물풍선: 꼭지가 뒤로 가게 날아가는 쪽을 보고, 출렁이며 포물선으로 난다. 콤보 5부터 크게·10부터 무지개(신규 ⑤)
    const bm = this.balloonMesh, m = this.tmpM ??= new THREE.Matrix4(), sh = this.bShadow;
    bm.count = sh.count = Math.min(game.balloons.length, 200);
    const RAINBOW = this.rainbow ??= ['#ff6b6b', '#ffd23f', '#5eff8a', '#5ee8ff', '#9b6bff'].map(c => new THREE.Color(c));
    const plainC = this.plainC ??= new THREE.Color(this.skin.colors.balloon), sc = this.tmpS ??= new THREE.Vector3(), q0 = this.tmpQ ??= new THREE.Quaternion();
    const UP = this.tmpUpV ??= new THREE.Vector3(0, 1, 0), dir = this.tmpDir ??= new THREE.Vector3(), one = this.tmpOne ??= new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < bm.count; i++) {
      const b = game.balloons[i], k = (b.size ?? 1) * 0.72, age = b.age ?? 0;   // 11/10: 큰 물풍선은 모은 만큼 크다
      const p = this.at(b.s, b.x, b.y, v0), prev = this.bPrev.get(b);
      if (prev) { dir.subVectors(p, prev); if (dir.lengthSq() > 1e-6) q0.setFromUnitVectors(UP, dir.normalize()); }
      else q0.setFromUnitVectors(UP, this.at(b.s + 1, b.x, b.y, v1).sub(p).normalize());
      this.bPrev.set(b, prev ? prev.copy(p) : p.clone());
      // 던진 순간 납작 → 늘어남 → 출렁(물이 든 고무)
      const squash = Math.exp(-age * 7) * Math.sin(age * 30) * 0.35, wob = Math.sin(age * 19 + i) * 0.08;
      bm.setMatrixAt(i, m.compose(p, q0, sc.set(k * (1 - squash * 0.5 - wob * 0.5), k * (1 + squash + wob), k * (1 - squash * 0.5 - wob * 0.5))));
      bm.setColorAt(i, b.rainbow ? RAINBOW[(i + Math.floor(t * 8)) % 5] : b.back ? RAINBOW[0] : plainC);
      const gy = plane ? 0.1 : 0.14, hgt = Math.max(0, b.y - gy), ks2 = Math.max(0.35, 1 - hgt * 0.08);
      sh.setMatrixAt(i, m.compose(this.at(b.s, b.x, gy, v1), this.tmpQI ??= new THREE.Quaternion(), sc.set(ks2, 1, ks2)));
    }
    bm.instanceMatrix.needsUpdate = true;
    if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
    sh.instanceMatrix.needsUpdate = true;

    // 과녁(10/31: 어디로 던지는지 보이게): 다음 풍선이 떨어질 자리 + 날아갈 길 점선. 공룡을 겨누면 노란색·머리 위 화살표
    const R2 = this.reticle, showAim = lv.mode === 'dino' && !parking && game.t > 0;
    R2.g.visible = this.arc.visible = showAim;
    R2.arrow.visible = false;
    if (showAim) {
      const ap = game.aimPoint(), yy = plane ? ap.y + 0.2 : 0.18;
      this.ground(R2.g, ap.s, ap.x, 0); R2.g.position.y = plane ? ap.y + 0.2 : R2.g.position.y + 0.12;
      R2.mat.color.set(ap.locked ? (ap.boss ? '#ff5a4e' : '#ffd23f') : '#ffffff');
      R2.mat.opacity = ap.locked ? 0.95 : 0.55;
      const pulse = ap.locked ? 1 + Math.sin(this.clock * 10) * 0.08 : 0.85;
      R2.g.scale.setScalar(pulse * (ap.boss ? 1.8 : 1));
      R2.ticks.rotation.z = this.clock * (ap.locked ? 2.5 : 0.8);
      if (ap.locked && !ap.boss) {
        const tg = game.target();
        if (tg) { R2.arrow.visible = true; R2.arrow.position.copy(this.at(tg.s, tg.cx, (tg.y ?? 0) + 4.6 + Math.abs(Math.sin(this.clock * 6)) * 0.6, v1)); R2.arrow.rotation.y = this.clock * 3; }
      }
      // 점선: 아이 탈것 → 과녁, 풍선과 같은 포물선. 점이 앞으로 흘러간다
      const s0 = ks + 1.5, x0 = game.x, y0 = (game.y ?? 0) + 1.6, flow = (this.clock * 1.5) % 1;
      for (let i = 0; i < 16; i++) {
        const k = (i + flow) / 16;
        const pp = this.at(s0 + (ap.s - s0) * k, x0 + (ap.x - x0) * k, y0 + (yy + 1.2 - y0) * k + Math.sin(k * Math.PI) * 1.0, v1);   // 11/10: 곧게 쏘는 낮은 줄
        const kk = (ap.locked ? 1 : 0.7) * (1 - k * 0.4);
        this.arc.setMatrixAt(i, m.compose(pp, this.tmpQI, sc.set(kk, kk, kk)));
      }
      this.arc.instanceMatrix.needsUpdate = true;
    }

    // 물방울·물결 고리
    const dm = this.drops;
    this.dropL = this.dropL.filter(p => (p.life -= dt) > 0);
    dm.count = Math.min(this.dropL.length, 260);
    for (let i = 0; i < dm.count; i++) {
      const p = this.dropL[i];
      p.s += p.vs * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 22 * dt;
      const pos = this.at(p.s, p.x, Math.max(0.1, p.y), v0), k = 0.5 + 0.8 * (p.life / p.max);
      dir.set(p.vs, p.vy, p.vx).normalize();
      dm.setMatrixAt(i, m.compose(pos, q0.setFromUnitVectors(UP, dir), sc.set(k, k * 1.4, k)));
    }
    dm.instanceMatrix.needsUpdate = true;
    const rm = this.ripples, cc = this.tmpC ??= new THREE.Color();
    this.rip = this.rip.filter(r => (r.age += dt) < r.life);
    rm.count = Math.min(this.rip.length, 40);
    for (let i = 0; i < rm.count; i++) {
      const r = this.rip[i], f = Math.max(0, r.age / r.life), k = 0.5 + f * r.k;
      r.s += (r.vs ?? 0) * dt;
      rm.setMatrixAt(i, m.compose(this.at(r.s, r.x, r.y, v0), this.tmpQI, sc.set(k, 1, k)));
      rm.setColorAt(i, cc.setRGB(0.7, 0.9, 1).multiplyScalar(r.age < 0 ? 0 : (1 - f) * 0.9));
    }
    rm.instanceMatrix.needsUpdate = true;
    if (rm.instanceColor) rm.instanceColor.needsUpdate = true;

    // 풍경 공룡: 380m마다 한 자리, 길에서 95~150m 들판. 가까운 자리만 모델을 옮겨 놓고 천천히 걷는다
    this.herd.forEach((d, i) => {
      const j0 = Math.floor((s - 200) / 380), j = j0 + ((i - j0) % 6 + 6) % 6, sj = 200 + j * 380 + this.clock * 1.2;
      const u = (j % 2 ? 1 : -1) * (95 + ((j * 53) % 55));
      d.root.visible = sj > s - 150 && sj < s + 700;
      if (!d.root.visible) return;
      this.ground(d.root, sj, u, 0);
      d.pose(i % 3 ? 'walk' : 'idle', clk + i);
    });
    this.flock.forEach((d, i) => {
      const a = this.clock * 0.35 + (i / 5) * Math.PI * 2;
      d.root.position.copy(this.at(s + 140 + Math.cos(a) * 30, -45 + Math.sin(a) * 30, 34 + i * 3 + Math.sin(this.clock + i) * 2, v0));
      d.root.lookAt(this.at(s + 140 + Math.cos(a + 0.2) * 30, -45 + Math.sin(a + 0.2) * 30, 34 + i * 3, v1));
      d.pose('fly', clk * 0.6 + i);
    });

    this.flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 6 + i) * 0.5; });

    // 하늘·빛(11/10, gfx/mood.js): 기록 시각에 따라 흐른다. 터널을 지나면 빛의 장이 바뀌고, 비·터널 안도 부드럽게 섞인다. 안개 = 지평선 색
    const moodTg = moodTarget(lv, t, s, game.rain, this.moodT ??= newMood());
    const mood = mixMood(this.mood ??= newMood(), moodTg, this.moodSnap ? 1 : 1 - Math.exp(-dt * 1.6));
    this.moodSnap = false;
    const horizon = this.skyDome.apply(mood);
    this.scene.fog.color.copy(horizon);
    this.scene.background = horizon;
    this.post?.gradeWith(mood);
    this.skyDome.update(this.camera, this.clock);
    this.motes?.update(this.camera, this.clock, mood.night, game.rain, this.renderer.domElement.height, dt);
    // 해(그림자)는 아이 차를 따라가고, 하늘의 해 방향과 맞춘다
    this.sun.target.position.copy(pl.g.position);
    this.sun.position.copy(pl.g.position).addScaledVector(this.skyDome.u.uSunDir.value, 180);
    // 기차게임 톤: 낮은 해 2.5·하늘빛 1.25. 밤도 그림책 밤처럼 푸르고 밝게(어둡게 깔지 않는다)
    // 밤은 그림책 밤: 푸른 달빛 + 가로등·전조등이 빛난다(환경 반사도 줄인다)
    if (this.headlights) this.headlights.visible = mood.night > 0.4;
    this.sun.intensity = mood.sunI;
    // 해 빛깔: 낮 값(#fff3dc)을 기준으로 그 시각의 해 색만큼 물든다(노을은 주황, 밤은 푸른 달빛)
    this.sun.color.setRGB(mood.sun.x, 0.896 * mood.sun.y / 0.93, 0.716 * mood.sun.z / 0.78);
    this.hemi.intensity = mood.hemiI;
    this.scene.environmentIntensity = mood.env;
    this.hemi.color.copy(mood.hemi);
    this.rain.visible = game.rain;
    if (game.rain) this.rain.position.set(this.camera.position.x, this.camera.position.y - 30 - ((t * 60) % 35), this.camera.position.z);

    if (this.post) this.post.render(this.scene, this.camera, this.clock);
    else this.renderer.render(this.scene, this.camera);
  }
}
