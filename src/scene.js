// three.js 장면: 지형·장소·고리·상대·장애물·비행기. 게임 상태를 그리기만 하고 규칙은 모른다.
import * as THREE from 'three';
import { BASE, rngFrom } from './level.js';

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

// 길 가까이는 평평한 들, 멀어질수록 산이 높아진다.
export function groundH(px, pz, au) {
  au = Math.min(au, distToCourse(px, pz));
  if (au < 6) return 0.05;
  const m = smooth01(30, 150, au);
  const n = 0.55 + 0.45 * Math.sin(px * 0.012 + Math.sin(pz * 0.007) * 2) * Math.cos(pz * 0.0105 + px * 0.004);
  const ridge = Math.abs(Math.sin(px * 0.021 + pz * 0.017));
  return m * (n * 70 + ridge * 22) + 0.5 * Math.sin(px * 0.05) * Math.sin(pz * 0.05);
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

function makePlane(c, ghost) {
  const g = new THREE.Group();
  const ghostMat = new THREE.MeshBasicMaterial({ color: c.ghost, transparent: true, opacity: 0.42, depthWrite: false });
  const M = color => (ghost ? ghostMat : lam(color));
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 3.2, 12), M(c.plane)); body.rotation.x = Math.PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.4, 14), M('#3d4148')); nose.rotation.x = Math.PI / 2; nose.position.z = 1.7; g.add(nose);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.06), M('#6b4a2e')); prop.position.z = 1.95; g.add(prop);
  const top = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.12, 1.1), M(c.wing)); top.position.set(0, 0.75, 0.35); g.add(top);
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.12, 1.1), M(c.wing)); bottom.position.set(0, -0.3, 0.35); g.add(bottom);
  for (const x of [-2.2, 2.2]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6), M('#6b4a2e')); s.position.set(x, 0.22, 0.35); g.add(s); }
  const hstab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.6), M(c.wing)); hstab.position.set(0, 0.1, -1.45); g.add(hstab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.6), M(c.plane)); fin.position.set(0, 0.45, -1.45); g.add(fin);
  const head = new THREE.Mesh(SPH, M('#f2c9a0')); head.scale.setScalar(0.3); head.position.set(0, 0.6, -0.2); g.add(head);
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.8), M('#e0525a')); scarf.position.set(0.15, 0.42, -0.65); g.add(scarf);
  for (const x of [-0.6, 0.6]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), M('#3d4148')); w.rotation.z = Math.PI / 2; w.position.set(x, -0.75, 0.6); g.add(w); }
  return { g, prop };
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
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1400);
    this.scene.fog = new THREE.Fog('#a8d8f0', 200, 700);
    this.scene.add(new THREE.HemisphereLight('#fff4dc', '#5d7a4a', 1.7));
    this.sun = new THREE.DirectionalLight('#ffffff', 1.7);
    this.sun.position.set(-80, 140, -60);
    this.scene.add(this.sun);
    this.sky = { day: new THREE.Color('#a8d8f0'), dusk: new THREE.Color('#f4b98c'), rain: new THREE.Color('#8d9aa8'), now: new THREE.Color() };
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
    return out.set(c.x - c.tz * x, BASE + y, c.z + c.tx * x);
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
    const rng = rngFrom('scene-' + lv.log.id);
    this.buildTerrain();
    this.buildTrees(rng);
    this.buildPlaces();
    this.buildRings();
    this.buildEnemies();
    this.buildObstacles();
    this.buildActors();
    this.buildRain();
  }

  buildTerrain() {
    const lv = this.lv;
    const U = [-230, -175, -132, -100, -76, -58, -44, -33, -24, -16, -10, -6, -3.5, 0, 3.5, 6, 10, 16, 24, 33, 44, 58, 76, 100, 132, 175, 230];
    const STEP = 10, rows = Math.ceil((lv.L + 500) / STEP) + 1, cols = U.length;
    const pos = new Float32Array(rows * cols * 3), col = new Float32Array(rows * cols * 3), idx = [];
    const c = new THREE.Color();
    const fields = ['#9cc46a', '#cdd97c', '#7fb35d', '#e0c977'].map(h => new THREE.Color(h));
    const low = new THREE.Color('#3f7d43'), mid = new THREE.Color('#5f9a50'), high = new THREE.Color('#b9c49c');
    const road = new THREE.Color('#585d66'), shoulder = new THREE.Color('#d8cdb0');
    for (let i = 0; i < rows; i++) {
      const s = -200 + i * STEP, k = lv.course.sample(s);
      for (let j = 0; j < cols; j++) {
        const u = U[j], px = k.x - k.tz * u, pz = k.z + k.tx * u, au = Math.min(Math.abs(u), distToCourse(px, pz)), y = groundH(px, pz, au);
        const o = (i * cols + j) * 3;
        pos[o] = px; pos[o + 1] = y; pos[o + 2] = pz;
        if (au < 4) c.copy(road);
        else if (au < 7) c.copy(shoulder);
        else if (y < 4) c.copy(fields[(Math.floor(px / 46) + Math.floor(pz / 46) * 3) & 3]);
        else { const t = Math.min(1, y / 90); if (t < 0.5) c.copy(low).lerp(mid, t * 2); else c.copy(mid).lerp(high, (t - 0.5) * 2); }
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
    this.root.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    // 지형 띠 바깥을 메우는 바닥
    const mid0 = lv.course.sample(lv.L / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), lam('#7fae5c'));
    floor.rotation.x = -Math.PI / 2; floor.position.set(mid0.x, -1.5, mid0.z);
    this.root.add(floor);
    // 차선 가운데 점선
    const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.05, 3), new THREE.MeshBasicMaterial({ color: '#f4f1e6' }), Math.ceil(lv.L / 12));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < dash.count; i++) {
      const s = i * 12, k = lv.course.sample(s);
      q.setFromEuler(e.set(0, Math.atan2(k.tx, k.tz), 0));
      dash.setMatrixAt(i, m.compose(p.set(k.x, 0.12, k.z), q, one));
    }
    this.root.add(dash);
  }

  buildTrees(rng) {
    const lv = this.lv, N = 1800;
    const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(2.4, 6, 7), new THREE.MeshLambertMaterial(), N);
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 2, 5), lam('#7a5a3a'), N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), color = new THREE.Color();
    const greens = ['#3f7f45', '#4f9a4f', '#2f6b3f', '#5fa85a'];
    let n = 0;
    while (n < N) {
      const s = rng() * (lv.L + 300) - 100, side = rng() < 0.5 ? -1 : 1, u0 = side * (14 + Math.pow(rng(), 1.4) * 190);
      const count = 3 + Math.floor(rng() * 7);
      for (let k = 0; k < count && n < N; k++) {
        const ss = s + (rng() - 0.5) * 30, u = u0 + (rng() - 0.5) * 20;
        if (Math.abs(u) < 11) continue;
        const c = lv.course.sample(ss), px = c.x - c.tz * u, pz = c.z + c.tx * u, gy = groundH(px, pz, Math.abs(u));
        const size = 0.7 + rng() * 0.9, sy = size * (0.8 + rng() * 0.5);
        crown.setMatrixAt(n, m.compose(p.set(px, gy + 2 * size + 3 * sy, pz), q, sc.set(size, sy, size)));
        crown.setColorAt(n, color.set(greens[Math.floor(rng() * greens.length)]));
        trunk.setMatrixAt(n, m.compose(p.set(px, gy + size, pz), q, sc.set(size, size, size)));
        n++;
      }
    }
    this.root.add(crown, trunk);
  }

  buildPlaces() {
    const lv = this.lv, R = this.root;
    R.add(this.ground(label('서울 출발', { w: 20 }), 40, -16, 16));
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
    for (const r of lv.rests) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(30, 0.2, 44), lam('#b9bcc0')));
      const bld = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 10), lam('#f1e3c6')); bld.position.set(-6, 3, 0); g.add(bld);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(11, 3.5, 4), lam('#c8574a')); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.7); roof.position.set(-6, 7.7, 0); g.add(roof);
      ['#e04f4f', '#3c78c8', '#f2f2f2', '#2b2b2b', '#f2b51c', '#3c78c8'].forEach((col, i) => { const car = makeCar(col); car.scale.setScalar(0.8); car.position.set(8, 0, -15 + i * 6); g.add(car); });
      R.add(this.ground(g, r.s, 24, 0));
      R.add(this.ground(label('휴게소'), r.s, 24, 14));
    }
    // 착륙할 충전소: 가운데 노란 점이 목표
    const pad = new THREE.Group();
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.5, 40), lam('#f5f2ea')); disk.position.y = 0.25; pad.add(disk);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6, 0.5, 8, 40), lam('#e8834e')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.6; pad.add(ring);
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.6, 24), lam('#f2b51c')); dot.position.y = 0.5; pad.add(dot);
    R.add(this.ground(pad, lv.L, 0, 0));
    const station = new THREE.Group();
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 14), lam('#ffffff')); canopy.position.y = 6; station.add(canopy);
    for (const [x, z] of [[-5, -6], [5, -6], [-5, 6], [5, 6]]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6, 8), lam('#9aa3ab')); post.position.set(x, 3, z); station.add(post); }
    const charger = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.6, 0.8), lam('#2f9e6a')); charger.position.set(3.2, 1.3, 0); station.add(charger);
    station.add(makeCar('#2f6fb0'));
    R.add(this.ground(station, lv.L, 18, 0));
    R.add(this.ground(label('충전소 · 아빠 차 충전 중', { w: 26 }), lv.L, 18, 13));
    R.add(this.ground(label('대전', { w: 14 }), lv.L + 60, 0, 20));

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
    this.brontos = lv.brontos.map(b => {
      const { g, neck } = makeBronto(this.skin.colors.bronto);
      this.ground(g, b.s, b.u, 0);
      g.rotation.y += b.u > 0 ? Math.PI / 2 : -Math.PI / 2;
      R.add(g);
      return { neck, off: b.off };
    });
  }

  buildRings() {
    const geo = new THREE.TorusGeometry(2.2, 0.26, 10, 32);
    this.ringMat = {
      plain: new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#6f9fc8', emissiveIntensity: 0.45 }),
      gold: new THREE.MeshLambertMaterial({ color: '#f6c445', emissive: '#b07a00', emissiveIntensity: 0.6 }),
      miss: new THREE.MeshBasicMaterial({ color: '#9aa1a8', transparent: true, opacity: 0.3 }),
    };
    this.rings = this.lv.rings.map(r => {
      const m = new THREE.Mesh(geo, r.gold ? this.ringMat.gold : this.ringMat.plain);
      m.position.copy(this.at(r.s, r.x, r.y));
      m.lookAt(this.at(r.s + 1, r.x, r.y));
      const base = r.gold ? 1.15 : 1;
      m.scale.setScalar(base); m.visible = false;
      this.root.add(m);
      return { r, m, base, popT: null };
    });
  }

  buildEnemies() {
    this.enemies = this.lv.enemies.map(e => {
      const v = makePtero(this.skin.colors);
      v.g.visible = false;
      this.root.add(v.g);
      return { e, ...v };
    });
  }

  buildObstacles() {
    const cloudMat = lam('#7b8594');
    this.obstacles = this.lv.obstacles.map(o => {
      let g;
      if (o.kind === 'cloud') { g = makeCloud(cloudMat); g.position.copy(this.at(o.s, o.x, o.y)); }
      else { g = makeTower(BASE + o.top); const p = this.at(o.s, o.x, 0); g.position.set(p.x, 0, p.z); }
      g.visible = false;
      this.root.add(g);
      return { o, g };
    });
  }

  buildActors() {
    const c = this.skin.colors;
    this.player = makePlane(c, false);
    this.ghost = makePlane(c, true);
    const tag = label('아빠', { w: 6 }); tag.position.set(0, 2.4, 0); this.ghost.g.add(tag);
    this.root.add(this.player.g, this.ghost.g);
    this.balloonMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.38, 12, 10),
      new THREE.MeshLambertMaterial({ color: c.balloon, emissive: '#2c6f8f', emissiveIntensity: 0.3, transparent: true, opacity: 0.85 }), 200);
    this.balloonMesh.count = 0;
    this.balloonMesh.frustumCulled = false;
    this.root.add(this.balloonMesh);
  }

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

    // 플레이어와 아빠 고스트
    const pl = this.player;
    pl.g.position.copy(this.at(s, game.x, game.y, v0));
    pl.g.lookAt(this.at(s + 6, game.x + game.vx * 0.05, game.y, v1));
    pl.g.rotateZ(THREE.MathUtils.clamp(game.vx * 0.05, -0.6, 0.6));
    pl.prop.rotation.z += dt * 40;
    pl.g.visible = !(game.inv > 0 && Math.floor(t * 12) % 2 === 0);
    const landing = t >= lv.T_FLY, gs = Math.min(s + 30, lv.L - 4);
    const k = landing ? Math.min(1, (t - lv.T_FLY) / (lv.T_END - lv.T_FLY)) : 0;
    const gx = lv.g(gs) * (1 - k), gy = lv.h(gs) + (-19.5 - lv.h(gs)) * k * k;
    this.ghost.g.position.copy(this.at(gs, gx, gy, v0));
    this.ghost.g.lookAt(this.at(gs + 6, gx, gy, v1));
    this.ghost.prop.rotation.z += dt * 40;

    // 카메라: 진행 방향이 늘 화면 위
    const camT = this.at(s - 24, game.x * 0.6, game.y + 8.5, v2), look = this.at(s + 34, game.x * 0.35, game.y + 0.5, v3);
    if (this.first) { this.camPos.copy(camT); this.camLook.copy(look); this.first = false; }
    const a = 1 - Math.exp(-dt * 5);
    this.camPos.lerp(camT, a); this.camLook.lerp(look, a);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) { this.shake -= dt; this.camera.position.x += (Math.random() - 0.5) * 0.8; this.camera.position.y += (Math.random() - 0.5) * 0.8; }
    this.camera.lookAt(this.camLook);

    // 고리
    for (const v of this.rings) {
      const r = v.r;
      v.m.visible = near(r.s) || (v.popT !== null && t - v.popT < 0.3);
      if (r.state === 1 && v.popT === null) v.popT = t;
      if (r.state === 2) v.m.material = this.ringMat.miss;
      if (v.popT !== null) { const p = (t - v.popT) / 0.3; v.m.scale.setScalar(v.base * (1 + p * 1.5)); if (p >= 1) v.m.visible = false; }
      else if (r.gold) v.m.rotateZ(dt * 1.5);
    }

    // 아기 익룡
    const c = this.skin.colors;
    for (const v of this.enemies) {
      const e = v.e;
      if (!(e.s > s - 40 && e.s < s + 330) || e.cx === undefined) { v.g.visible = false; continue; }
      if (e.state === 'friend') {
        const d = t - e.ft;
        if (d > 2.8) { v.g.visible = false; continue; }
        if (!v.heart) {
          v.bodyMat.color.set(c.enemyFriend); v.wingMat.color.set(c.enemyFriendWing); v.brows.forEach(b => { b.visible = false; });
          v.heart = label('♥', { w: 4, color: '#e0525a', bg: 'rgba(255,255,255,0)' }); v.heart.position.set(0, 2, 1); v.g.add(v.heart);
        }
        v.g.position.copy(this.at(e.s + d * lv.V * 0.9, e.cx + e.side * d * 4, e.cy + d * 5, v0));
        v.g.lookAt(this.at(e.s + d * lv.V * 0.9 + 6, e.cx + e.side * d * 4, e.cy + d * 5 + 1, v1));
      } else {
        v.g.position.copy(this.at(e.s, e.cx, e.cy, v0));
        v.g.lookAt(this.at(e.s - 6, e.cx, e.cy, v1));
      }
      v.bodyMat.emissiveIntensity = e.flash && t - e.flash < 0.12 ? 0.8 : 0;
      v.wings[0].rotation.z = Math.sin(t * 10 + e.off) * 0.5;
      v.wings[1].rotation.z = -Math.sin(t * 10 + e.off) * 0.5;
      v.g.visible = true;
    }

    for (const v of this.obstacles) v.g.visible = near(v.o.s);

    // 물풍선
    const bm = this.balloonMesh, m = this.tmpM ??= new THREE.Matrix4();
    bm.count = Math.min(game.balloons.length, 200);
    for (let i = 0; i < bm.count; i++) { const b = game.balloons[i]; bm.setMatrixAt(i, m.makeTranslation(this.at(b.s, b.x, b.y, v0))); }
    bm.instanceMatrix.needsUpdate = true;

    this.flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 6 + i) * 0.5; });
    for (const b of this.brontos) b.neck.rotation.z = Math.sin(t * 1.2 + b.off) * 0.25;

    // 하늘: 낮 → 노을, 비 구간은 흐리게
    const sky = this.sky.now.copy(this.sky.day).lerp(this.sky.dusk, Math.pow(t / lv.T_END, 1.6));
    if (game.rain) sky.lerp(this.sky.rain, 0.65);
    this.scene.background = sky;
    this.scene.fog.color.copy(sky);
    this.sun.intensity = game.rain ? 0.9 : 1.7;
    this.rain.visible = game.rain;
    if (game.rain) this.rain.position.set(this.camera.position.x, this.camera.position.y - 30 - ((t * 60) % 35), this.camera.position.z);

    this.renderer.render(this.scene, this.camera);
  }
}
