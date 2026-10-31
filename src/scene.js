// three.js 장면: 지형·장소·고리·상대·장애물·아이 차·가족 차. 게임 상태를 그리기만 하고 규칙은 모른다.
// 그래픽 교체(툰·그림자·후처리)는 2단계에서 한다. 지금은 임시 모양이다.
import * as THREE from 'three';
import { place } from './models.js';
import { make } from './dinos.js';
import { buildToys } from './toyscene.js';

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

// 임시 차: 아이 호위차(작고 둥근 색)와 가족 차(패밀리 SUV 실루엣). 실차 디자인은 쓰지 않는다.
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
  constructor(canvas, skin) {
    this.skin = skin;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.scene = new THREE.Scene();
    // 높은 3/4 시점(기차게임식 디오라마): 좁은 화각으로 내려다본다
    this.camera = new THREE.PerspectiveCamera(38, 1, 1, 1600);
    this.scene.fog = new THREE.Fog('#dcefff', 260, 900);
    this.hemi = new THREE.HemisphereLight('#e4f3ff', '#7fae62', 1.25);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff3dc', 2.5);
    this.sun.position.set(-80, 140, -60);
    // 그림자: 아이 차 주변 120m만 받는다(해가 아이 차를 따라간다)
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun, this.sun.target);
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
    this.toys = buildToys(this, groundH, distToCourse);   // 숲·마을·도시·목장·철길·울타리(장난감 키트)
    this.buildPlaces();
    this.buildRings();
    this.buildEnemies();
    this.buildObstacles();
    this.buildActors();
    if (lv.mode === 'follow') this.buildTrail();
    this.buildRain();
  }

  // 길 따라가기: 가족 차가 남긴 빛나는 바퀴 자국(기록 궤적 위 가족 차 차선)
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

  buildTerrain() {
    const lv = this.lv;
    const U = [-230, -175, -132, -100, -76, -58, -44, -33, -24, -16, -12, -9, -6, -3, 0, 3, 6, 9, 12, 16, 24, 33, 44, 58, 76, 100, 132, 175, 230];
    const STEP = 10, rows = Math.ceil((lv.L + 500) / STEP) + 1, cols = U.length;
    const pos = new Float32Array(rows * cols * 3), col = new Float32Array(rows * cols * 3), idx = [];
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
        pos[o] = px; pos[o + 1] = y; pos[o + 2] = pz;
        if (au < 6.5) c.copy(road);
        else if (au < 10) c.copy(shoulder);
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
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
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
    for (const t of lv.tunnels) {
      const len = t.s2 - t.s1;
      const mound = new THREE.Mesh(SPH, lam('#5c9a52')); mound.scale.set(30, 13, len / 2 + 6);
      R.add(this.ground(mound, (t.s1 + t.s2) / 2, 0, -2));
      for (const s of [t.s1, t.s2]) {
        const portal = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 2), lam('#9a9ea3')); frame.position.y = 4.5;
        const hole = new THREE.Mesh(new THREE.BoxGeometry(9.5, 6.2, 2.4), new THREE.MeshBasicMaterial({ color: '#1d2126' })); hole.position.y = 3.1;
        portal.add(frame, hole);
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
    const endText = { charge: '충전소 · 가족 차 충전 중', fuel: '주유소 · 가족 차 주유 중', park: '도착 주차장' }[kind];
    R.add(this.ground(label(endText, { w: 26 }), lv.L, 14, 13));
    R.add(this.ground(label(lv.log.to, { w: 14 }), lv.L + 60, 0, 20));

    this.flags = [];
    for (const mk of lv.marks) {
      if (mk.kind === 'window_open') {
        [-13, -9, 9, 13].forEach((u, i) => {
          const pole = new THREE.Group();
          const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7, 6), lam('#eeeeee')); stick.position.y = 3.5;
          const pivot = new THREE.Group(); pivot.position.y = 6;
          const flag = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8), new THREE.MeshLambertMaterial({ color: ['#e8834e', '#f2b51c', '#4aa3df', '#e0525a'][i], side: THREE.DoubleSide })); flag.position.x = 1.5;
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
      const [name, h] = BOSS[b.kind], d = make(b.kind), u = i % 2 ? 18 : -18;
      this.ground(d.root, b.s, u, 0);
      d.root.rotation.y += u > 0 ? -Math.PI / 2 : Math.PI / 2;
      R.add(d.root);
      const tag = this.ground(label(`${name} · ${b.why}`, { w: 20 }), b.s, u, h + 4);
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
    // 아이 탈것: 자동차 = 카트(물풍선 대포를 얹음) · 비행기 = 장난감 프로펠러기(dinos.js). 가족 차 = SUV.
    let kid;
    if (this.vehicle === 'plane') { this.kidPlane = make('kid-plane'); kid = new THREE.Group(); this.kidPlane.root.scale.setScalar(1.4); kid.add(this.kidPlane.root); }
    else {
      kid = place('kart-oobi', { length: 3 });
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.2, 10), lam('#4aa3df')); cannon.rotation.x = Math.PI / 2; cannon.position.set(0, 1.5, 0.3); kid.add(cannon);
    }
    this.player = { g: kid };
    // 가족 차가 끄는 공룡 트레일러(잡은 공룡이 여기 탄다)
    this.trailer = make('trailer'); this.trailer.root.scale.setScalar(1.1);
    this.minis = []; this.miniSlots = [[-0.55, -0.9], [0.55, -0.9], [-0.55, 0.1], [0.55, 0.1], [-0.55, 1.0], [0.55, 1.0]];
    this.root.add(this.trailer.root);
    this.caughtTag = label('0', { w: 4 }); this.caughtTag.position.set(0, 3.7, 0); this.trailer.root.add(this.caughtTag); this.caughtShown = -1;
    const dad = place('suv', { length: 4.8 }), brakeMat = new THREE.MeshBasicMaterial({ color: '#6b1d1d' });
    for (const x of [-0.75, 0.75]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.08), brakeMat); b.position.set(x, 1.15, -2.45); dad.add(b); }
    this.dadCar = { g: dad, brakeMat };
    const tag = label('가족 차', { w: 7 }); tag.position.set(0, 4.6, 0); this.dadCar.g.add(tag);
    this.root.add(this.player.g, this.dadCar.g);
    // 물풍선: 말랑한 큰 공(날아가며 출렁인다)
    this.balloonMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 20, 14),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, metalness: 0.05, emissive: '#2c6f8f', emissiveIntensity: 0.15, transparent: true, opacity: 0.9 }), 200);
    this.balloonMesh.count = 0;
    this.balloonMesh.frustumCulled = false;
    this.root.add(this.balloonMesh);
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
  splash(s, x, y = 2) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, k = 0.6 + ((i * 7) % 5) * 0.15;
      this.parts.push({ s, x, y, vs: Math.cos(a) * 6 * k, vx: Math.sin(a) * 6 * k, vy: 4 + (i % 3) * 2, life: 0.5 });
    }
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

    // 아이 차와 가족 차. 가족 차는 기록 궤적 위 차선(lv.dad)을 일정 속도로 앞서 간다.
    const pl = this.player, plane = this.vehicle === 'plane', ky = plane ? game.y : 0.05;
    this.clock += dt;
    pl.g.position.copy(this.at(s, game.x, ky, v0));
    pl.g.lookAt(this.at(s + 6, game.x + game.vx * 0.05, ky, v1));
    if (plane) { pl.g.rotateZ(-game.vx * 0.03); this.kidPlane.pose('fly', this.clock); }
    // 출발 3초: 앞바퀴 들썩
    if (this.wheelie > 0) { this.wheelie -= dt; pl.g.rotateX(-Math.sin((0.5 - this.wheelie) * Math.PI * 2) * 0.25); }
    pl.g.visible = !(game.inv > 0 && Math.floor(t * 12) % 2 === 0);
    this.cheerTag.visible = this.clock - this.cheerT < 0.9;
    const parking = t >= lv.T_DRIVE, ds = parking ? lv.L - 2 : Math.min(s + lv.DAD_AHEAD, lv.L - 2);
    const dx = parking ? 4 : lv.dad(ds);
    this.dadCar.g.position.copy(this.at(ds, dx, 0.05, v0));
    this.dadCar.g.lookAt(this.at(ds + 6, parking ? dx : lv.dad(ds + 6), 0.05, v1));
    // 가족 차 놀람(P0-1): 브레이크등 0.6초 + 차체 스쿼시
    const sp = this.clock - this.surpriseT, surprised = sp < 0.6;
    this.dadCar.g.scale.set(1, surprised ? 1 - 0.18 * Math.sin((sp / 0.6) * Math.PI) : 1, 1);
    // 가족 차 브레이크등: 급제동 기록 지점(연출만, 점수와 무관)
    const braking = lv.marks.some(mk => mk.kind === 'hard_brake' && Math.abs(mk.s - ds) < 25) || parking || surprised;
    this.dadCar.brakeMat.color.set(braking ? '#ff3b30' : '#6b1d1d');
    // 트레일러: 가족 차 6m 뒤를 따라온다. 잡은 공룡 수를 머리 위에 띄운다
    const ts = ds - 6.2, tx = parking ? dx : lv.dad(ts);
    this.trailer.root.position.copy(this.at(ts, tx, 0.05, v0));
    this.trailer.root.lookAt(this.at(ds, dx, 0.05, v1));
    this.trailerAt = (this.trailerAt ??= new THREE.Vector3()).copy(this.trailer.root.position).add(this.tmpUp ??= new THREE.Vector3(0, 2.2, 0));
    if (this.caughtShown !== game.caught) {
      this.caughtShown = game.caught;
      this.trailer.root.remove(this.caughtTag);
      this.caughtTag = label(`🦖 ${game.caught}`, { w: 5 }); this.caughtTag.position.set(0, 3.9, 0); this.trailer.root.add(this.caughtTag);
    }
    this.minis.forEach((m, i) => m.pose('idle', this.clock + i));

    // 높은 3/4 시점: 아이 탈것 뒤 24m·위 24m에서 앞 14m를 내려다본다(가족 차·좌우 공룡이 한 화면)
    const camT = this.at(s - 30, game.x * 0.25, 25 + (plane ? game.y * 0.6 : 0), v2), look = this.at(s + 24, game.x * 0.2, plane ? game.y * 0.4 : 0, v3);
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
      v.m.visible = (r.s > s - 1 && r.s < s + 330) || (v.popT !== null && t - v.popT < 0.3);
      if (r.state === 1 && v.popT === null) v.popT = t;
      if (r.state === 2) v.m.material = this.ringMat.miss;
      if (v.popT !== null) { const p = (t - v.popT) / 0.3; v.m.scale.setScalar(v.base * (1 + p * 1.5)); if (p >= 1) v.m.visible = false; }
      else if (r.gold) v.m.rotateZ(dt * 1.5);
    }

    // 공룡: 풀숲에서 기다림 → 예고(제자리 들썩) → 가족 차로 달려듦(달리는 쪽을 본다) →
    // 물풍선 맞을 때마다 거품이 차오름 → 다 차면 거품에 갇혀 떠올라 트레일러로 날아감
    const dadX = lv.dad(ds), clk = this.clock, foe = plane ? 'ptero' : 'raptor';
    for (const v of this.enemies) {
      const e = v.e;
      const show = !v.done && e.cx !== undefined && e.s > s - 40 && e.s < s + 330;
      if (!show) { if (v.d) v.d.root.visible = false; if (v.bub) v.bub.root.visible = false; continue; }
      if (!v.d) { v.d = make(e.kind === 'mid' ? foe : `${foe}-${e.kind}`); this.root.add(v.d.root); }
      const R = v.d.root, y = e.y ?? 0, sc = plane ? 1.3 : 1.1;
      R.visible = true;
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
        // 달리는 방향(길을 거슬러 가족 차 쪽 + 옆으로)을 본다 — 뒤로 걷지 않는다
        R.position.copy(this.at(e.s, e.cx, y, v0));
        R.lookAt(this.at(e.s - (e.run ?? 6), e.cx + (e.vx ?? 0), y, v1));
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
    }

    // 보스: 길가에서 기다림 → 패턴 중엔 가족 차 앞에서 움직임 → 잡으면 거품에 갇혀 트레일러 위에 떠서 따라온다
    const B = game.boss;
    this.laneWarn.visible = false;
    for (const v of this.brontos) {
      const b = v.b, mine = B && B.b === b, beaten = game.bossesBeaten.includes(b.kind), R = v.d.root;
      v.tag.visible = !mine && !b.done;
      if (mine) {
        R.visible = true;
        this.ground(R, B.s, B.cx, 0);
        R.rotation.y += Math.PI;
        const f = B.flash ? (t - B.flash) / 0.3 : 1;
        R.scale.setScalar(f < 1 ? 1 + Math.sin(f * Math.PI) * 0.08 : 1);
        v.d.pose(B.kind === 'stego' && B.tail ? 'tail' : B.sweep ? 'run' : 'idle', clk);
        if (B.kind === 'bronto' && (B.warnLane || B.sweep)) {
          this.laneWarn.visible = true;
          this.ground(this.laneWarn, B.s - 22, B.lane * lv.LANE, 0.08);
          this.laneWarn.material.opacity = B.sweep ? 0.75 : 0.25 + Math.abs(Math.sin(t * 10)) * 0.3;
        }
      } else if (b.done) {
        R.visible = beaten && !parking;
        if (beaten) {
          const i = game.bossFriends.indexOf(b.kind);
          if (!v.bub) { v.bub = make('bubble'); this.root.add(v.bub.root); }
          R.position.copy(this.trailerAt); R.position.y += 4 + i * 3.2 + Math.sin(clk * 2 + i) * 0.3; R.scale.setScalar(0.3);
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

    for (const v of this.obstacles) v.g.visible = !plane && near(v.o.s);

    // 물풍선: 말랑하게 출렁이며 포물선으로 난다. 콤보 5부터 크게·10부터 무지개(신규 ⑤)
    const bm = this.balloonMesh, m = this.tmpM ??= new THREE.Matrix4();
    bm.count = Math.min(game.balloons.length, 200);
    const RAINBOW = this.rainbow ??= ['#ff6b6b', '#ffd23f', '#5eff8a', '#5ee8ff', '#9b6bff'].map(c => new THREE.Color(c));
    const plainC = this.plainC ??= new THREE.Color(this.skin.colors.balloon), sc = this.tmpS ??= new THREE.Vector3(), q0 = this.tmpQ ??= new THREE.Quaternion();
    for (let i = 0; i < bm.count; i++) {
      const b = game.balloons[i], k = b.tier ? 1 + b.tier * 0.35 : 1, wob = Math.sin((b.age ?? 0) * 22 + i) * 0.14;
      bm.setMatrixAt(i, m.compose(this.at(b.s, b.x, b.y, v0), q0, sc.set(k * (1 - wob * 0.5), k * (1 + wob), k * (1 - wob * 0.5))));
      bm.setColorAt(i, b.tier === 2 ? RAINBOW[(i + Math.floor(t * 8)) % 5] : b.back ? RAINBOW[0] : plainC);
    }
    bm.instanceMatrix.needsUpdate = true;
    bm.instanceColor.needsUpdate = true;

    this.flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 6 + i) * 0.5; });
    // 해(그림자)는 아이 차를 따라간다
    this.sun.target.position.copy(pl.g.position);
    this.sun.position.copy(pl.g.position).add(this.sunOff ??= new THREE.Vector3(-60, 120, -40));

    // 하늘: 기록 출발 시각의 시간대(낮·노을·밤), 비 구간은 흐리게
    const base = { day: this.sky.day, dusk: this.sky.dusk, night: this.sky.night }[lv.daypart];
    const sky = this.sky.now.copy(base);
    if (lv.daypart === 'day') sky.lerp(this.sky.dusk, Math.pow(t / lv.T_END, 1.6) * 0.25);
    if (game.rain) sky.lerp(this.sky.rain, lv.daypart === 'night' ? 0.2 : 0.5);
    this.scene.background = sky;
    this.scene.fog.color.copy(sky);
    // 기차게임 톤: 낮은 해 2.5·하늘빛 1.25. 밤도 그림책 밤처럼 푸르고 밝게(어둡게 깔지 않는다)
    this.sun.intensity = (lv.daypart === 'night' ? 0.7 : lv.daypart === 'dusk' ? 2.0 : 2.5) * (game.rain ? 0.6 : 1);
    this.hemi.intensity = lv.daypart === 'night' ? 0.85 : 1.25;
    this.hemi.color.set(lv.daypart === 'night' ? '#9fb4ff' : lv.daypart === 'dusk' ? '#ffe2c4' : '#e4f3ff');
    this.rain.visible = game.rain;
    if (game.rain) this.rain.position.set(this.camera.position.x, this.camera.position.y - 30 - ((t * 60) % 35), this.camera.position.z);

    this.renderer.render(this.scene, this.camera);
  }
}
