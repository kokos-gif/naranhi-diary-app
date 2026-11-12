// v2 자산 불러오기 (2026-11-10): 저장소에 이미 있는 것만 쓴다 — 공룡 6종(Quaternius, 동작 포함) · 자연 키트 329(Kenney) · 차 25(Kenney). 전부 CC0.
// 외곽선·덧씌운 무늬 재질은 쓰지 않는다(모델 재질에 단색만 준다 — 모델 파일에는 색이 없다).
// 공룡 동작 보정(11/10 2차): ① 달리기·걷기 속도를 동작에서 직접 잰다(발이 땅에 닿아 있는 동안 뒤로 밀리는 속도 = 미끄러지지 않는 이동 속도)
//   ② 동작을 다리(아래)와 몸통·머리(위)로 나눠, 달리면서 무는 동작을 겹친다(달리는 중에 선 자세로 미끄러지지 않게) ③ 발 박자는 0.55~1.6배 안에서만 바꾼다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const R = p => new URL('../../assets/' + p, import.meta.url).href;
const TEX = R('models/car/Textures/colormap.png');
const mgr = new THREE.LoadingManager();
mgr.setURLModifier(u => (/colormap\.png$/i.test(u) ? TEX : u));
const loader = new GLTFLoader(mgr), cache = new Map(), ready = new Map();
const load = url => { if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then(g => { ready.set(url, g); return g; })); return cache.get(url); };
const NAT = n => R(`raw/x/kenney_nature-kit/Models/GLTF format/${n}.glb`), CAR = n => R(`raw/x/kenney_car-kit/Models/GLB format/${n}.glb`), DIN = n => R(`models/dino/${n}.glb`);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// 자연 키트의 잎·풀 기본색은 청록에 가깝다 → 쥬라기 숲에 맞게 초록으로(재질 이름으로 고른다. 모양은 그대로)
const LEAF = { leafsGreen: '#58b54c', leafsDark: '#3d9146', leafsFall: '#d9a03c', grass: '#72c152' };
const matte = m => { if (m && 'metalness' in m) { m.metalness = 0; m.roughness = Math.max(m.roughness ?? 0.8, 0.8); if (LEAF[m.name]) m.color.set(LEAF[m.name]); } };

// ── 자연 모델: 같은 모델을 여러 자리에(프리미티브마다 InstancedMesh). items: [{ x, y, z, ry, s, sy }] ──
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
export async function natureInstanced(name, items, { shadow = true } = {}) {
  const g = await load(NAT(name)), group = new THREE.Group();
  g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    matte(o.material);
    const im = new THREE.InstancedMesh(o.geometry, o.material, items.length);
    items.forEach((it, i) => { M.compose(V.set(it.x, it.y ?? 0, it.z), Q.setFromEuler(E.set(0, it.ry ?? 0, 0)), S.set(it.s ?? 1, it.sy ?? it.s ?? 1, it.s ?? 1)).multiply(o.matrixWorld); im.setMatrixAt(i, M); });
    im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false;
    group.add(im);
  });
  return group;
}

// ── 공룡 ── [파일, 키(m), 몸 반지름(m)]. 달리기·걷기 속도는 표에 적지 않고 동작에서 잰다(prepare)
export const DINO = {
  raptor: ['Velociraptor', 2.3, 1.3], para: ['Parasaurolophus', 3.4, 1.6], trike: ['Triceratops', 3.3, 2.3],
  stego: ['Stegosaurus', 3.6, 2.4], trex: ['Trex', 6.4, 3.3], apato: ['Apatosaurus', 9.5, 5.0],
};
// 피부색: 공룡 모델의 재질은 이름만 있고 색이 전부 흰색이다 → 재질 이름마다 색을 준다(카드 그림의 색. 무늬·외곽선 없이 단색)
// 11/11: 새 스티커풍 카드 그림(assets/cards/v2)의 색에 맞췄다. 떨어지는 카드 색(play.js KIND.col)과 손패 바탕색도 같은 값이다.
const SKIN = {
  raptor: { Brown: '#f0582e', LightBrown: '#ffe2b8', Black: '#3a1a2e' },
  alpha: { Brown: '#8f6ad8', LightBrown: '#e6d8ff', Black: '#2e2438' },                                   // 우두머리 랩터(보라)
  para: { Green: '#a6cc2f', LightGreen: '#f6f0c2', LightYellow: '#f6e7a8', Red: '#ff7a1f' },
  trike: { Purple: '#f58a1f', LightBrown: '#fde9b8', Brown: '#fff3d6' },
  trex: { Green: '#d9263a', LightGreen: '#fbe3b5', LightYellow: '#fff6d8', Red: '#8f1530', Black: '#2e1a2a' },
  apato: { Brown: '#8cc23f', Material: '#f3f0c0' },
  stego: { DarkBrown: '#a97be0', LightBrown: '#f6e8d0', Brown: '#ff9a4a' },
};
const info = new Map();   // 파일 → { 크기 · 중심 · 바닥 · 나눈 동작 · 잰 속도(모델 단위/초) · 네 발인지 }
function prepare(url) {
  if (info.has(url)) return;
  const g = ready.get(url); g.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g.scene), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const clips = Object.fromEntries(g.animations.map(cl => [cl.name.split('_').pop().toLowerCase(), cl]));
  // 발 박자 재기: 한 주기를 60등분해 발 뼈의 높이·앞뒤 자리를 본다. 발이 가장 낮을 때(땅에 닿음) 뒤로 가는 속도의 평균 = 그 동작의 이동 속도
  const feet = []; g.scene.traverse(o => { if (o.isBone && /Foot/.test(o.name)) feet.push(o); });
  const mixer = new THREE.AnimationMixer(g.scene), N = 60, p = new THREE.Vector3(), sp = {}; let quad = false;
  for (const n of ['run', 'walk']) {
    const cl = clips[n]; if (!cl || !feet.length) continue;
    const a = mixer.clipAction(cl); a.play();
    const tr = feet.map(() => []);
    for (let i = 0; i <= N; i++) { mixer.setTime((cl.duration * i / N) * 0.9999); g.scene.updateMatrixWorld(true); feet.forEach((b, j) => { b.getWorldPosition(p); tr[j].push([p.y, p.z]); }); }
    a.stop();
    const st = tr.map(q => {
      let y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [y, z] of q) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      let s = 0, m = 0; for (let i = 0; i < N; i++) { const v = (q[i + 1][1] - q[i][1]) / (cl.duration / N); if (q[i][0] < y0 + (y1 - y0) * 0.12 + 1e-5 && v < 0) { s -= v; m++; } }
      return { dz: z1 - z0, v: m ? s / m : 0 };
    });
    const top = Math.max(...st.map(s => s.dz)), drive = st.filter(s => s.dz > top * 0.5 && s.v > 0);
    sp[n] = drive.length ? drive.reduce((x, s) => x + s.v, 0) / drive.length : 0;
    if (n === 'run') quad = st.filter(s => s.dz > top * 0.5).length > 2;
  }
  mixer.stopAllAction(); mixer.uncacheRoot(g.scene); g.scene.updateMatrixWorld(true);
  // 위(몸통·머리·앞발) / 아래(다리·꼬리·몸 높이)로 나눈다. 네 발 공룡은 앞다리도 달리기에 쓰니 목·머리만 위
  const UP = quad ? /^(Neck|Head)/ : /^(Torso|Shoulders|Neck|Head|Front)/, parts = {};
  for (const [n, cl] of Object.entries(clips)) {
    parts[n + '.low'] = new THREE.AnimationClip(cl.name + '.low', cl.duration, cl.tracks.filter(t => !UP.test(t.name)));
    parts[n + '.up'] = new THREE.AnimationClip(cl.name + '.up', cl.duration, cl.tracks.filter(t => UP.test(t.name)));
  }
  info.set(url, { size, c, minY: box.min.y, clips, parts, run: sp.run || size.y * 2.9, walk: sp.walk || size.y * 0.8, quad });
}
export const preloadDinos = kinds => Promise.all(kinds.map(k => load(DIN(DINO[k][0])))).then(() => kinds.forEach(k => prepare(DIN(DINO[k][0]))));
// preloadDinos 뒤에 부른다(바로 만들어진다). scale = 키 배율(초거대 공룡은 2.5)
export function makeDino(kind, scale = 1, skin = kind) {
  const [file, h, rad] = DINO[kind], url = DIN(file), I = info.get(url), src = cloneSkinned(ready.get(url).scene), k = (h * scale) / I.size.y;
  src.position.set(-I.c.x * k, -I.minY * k, -I.c.z * k); src.scale.setScalar(k);
  const root = new THREE.Group(), mats = []; root.add(src);
  src.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); matte(o.material); const c = SKIN[skin]?.[o.material.name]; if (c) o.material.color.set(c); o.castShadow = true; o.frustumCulled = false; mats.push(o.material); } });
  // 나눈 동작을 전부 틀어 두고 무게(0~1)만 바꾼다 → 달리기와 달리기+물기를 오가도 다리 박자가 끊기지 않는다
  const mixer = new THREE.AnimationMixer(src), acts = {}, cur = { '.low': '', '.up': '' };
  for (const [key, clip] of Object.entries(I.parts)) { const a = mixer.clipAction(clip); a.setEffectiveWeight(0); a.play(); acts[key] = { a, w: 0, tg: 0 }; }
  const set = (part, name, speed, once) => {
    if (!I.clips[name]) name = 'idle';
    const key = name + part, o = acts[key];
    if (cur[part] !== key || once) {
      if (cur[part] && cur[part] !== key) acts[cur[part]].tg = 0;
      const loop = once ? THREE.LoopOnce : THREE.LoopRepeat, loco = name === 'run' || name === 'walk';
      if (once || o.a.paused || o.a.loop !== loop || (!loco && o.w < 0.05)) { o.a.reset(); o.a.setLoop(loop, Infinity); o.a.clampWhenFinished = !!once; }
      if (!cur[part]) { o.w = 1; o.a.setEffectiveWeight(1); }
      cur[part] = key; o.tg = 1;
    }
    o.a.timeScale = speed;
  };
  let flashK = 0;
  return {
    root, kind, height: h * scale, rad: rad * scale, runV: I.run * k, walkV: I.walk * k,
    // 온몸 동작. name: idle · walk · run · attack · jump · death. speed = 빠르기, once = 한 번만
    play(name, { speed = 1, once = false } = {}) { set('.low', name, speed, once); set('.up', name, speed, once); },
    // 달리기·걷기: 실제 이동 속도(m/s)에 발 박자를 맞춘다. upper 를 주면 다리는 달리고 몸통·머리만 그 동작(달리면서 물기)
    move(speed, upper = null, upSpeed = 1) {
      const name = speed < 0.4 ? 'idle' : speed > this.walkV * 1.7 ? 'run' : 'walk';
      const ts = name === 'idle' ? 1 : name === 'run' ? clamp(speed / this.runV, 0.55, 1.6) : clamp(speed / this.walkV, 0.4, 1.7);
      set('.low', name, ts, false);
      if (upper) set('.up', upper, upSpeed, false);
      else { const sync = cur['.up'] !== name + '.up'; set('.up', name, ts, false); if (sync) acts[name + '.up'].a.time = acts[name + '.low'].a.time; }
    },
    flash(k = 1) { flashK = k; },
    update(dt) {
      const kf = Math.min(1, dt * 7);
      for (const key in acts) { const o = acts[key]; if (o.w !== o.tg) { o.w += (o.tg - o.w) * kf; if (Math.abs(o.tg - o.w) < 0.02) o.w = o.tg; o.a.setEffectiveWeight(o.w); } }
      mixer.update(dt);
      if (flashK > 0) { flashK = Math.max(0, flashK - dt * 7); for (const m of mats) m.emissive?.setScalar(flashK * 0.9); }
    },
    dispose() { root.removeFromParent(); mixer.stopAllAction(); mixer.uncacheRoot(src); },
  };
}

// ── 차(우리 차 · 아이 카트): 길이를 length(m)로 맞추고 바닥을 y=0 에. 바퀴는 따로 굴린다 ──
export async function makeKenneyCar(name, length) {
  const g = await load(CAR(name)), m = g.scene.clone(true), box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), k = length / size.z;
  m.position.set(-c.x * k, -box.min.y * k, -c.z * k); m.scale.setScalar(k);
  const root = new THREE.Group(), wheels = []; root.add(m);
  m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; matte(o.material); } if (/^wheel/.test(o.name) && !o.name.endsWith('back') ) wheels.push(o); });
  const wr = (size.y * k) * 0.2;
  return { root, body: m, size: size.multiplyScalar(k), roll(dist) { for (const w of wheels) w.rotation.x += dist / wr; } };
}
