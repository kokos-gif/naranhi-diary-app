// 공룡: Quaternius 리깅 모델(CC0, assets/models/dino)을 게임 규약 make(kind) → { root, pose(mode, t) } 로 감싼다.
// 11/02 대표 결정: 절차 장난감 공룡(dinos.js)이 유아틱해 리깅 모델로 되돌림. 거품·트레일러·익룡·아이 비행기는 아직 dinos.js.
// 11/09 룩 개선(대표 "공룡이 이 정도 퀄리티는 나와야"): 툰·외곽선을 버리고
//   ① 피부 무늬 셰이더(바인드 포즈 좌표 기반 점·줄무늬·배 색·얼룩 — 모델에 UV·정점색이 없어서)
//   ② 매끈한 법선(mergeVertices, 각진 로우폴리 → 둥근 몸)
//   ③ 큰 눈(흰자·눈동자·반짝임·눈꺼풀)을 Head 뼈에 절차로 붙임
//   ④ 부드러운 음영은 환경맵(scene.environment)이 맡는다. 뼈대·동작은 모델 것 그대로.
// 규약: 앞 = +z, 바닥 = y 0, 높이 = h(m). pose 모드 → 모델 동작: idle→Idle · run→Run · caught→Jump(거품 안 버둥) · tail→Attack(꼬리·목 휩쓸기).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { model } from './models.js';
import { make as toyMake, KINDS as TOY_KINDS } from './dinos.js';

// 종류 → 모델 파일 · 높이 · 색표(카드 그림의 색을 따른다: 꼬마 주황 · 랩터 산호 · 큰 랩터 보라 · 브론토 풀빛 · 트리케라 황토 · 스테고 하늘)
//   tint 몸 · dark 무늬 · belly 배 · accent 장식(볏·골판·뿔) · pattern 무늬 종류(spots 점 · stripes 줄 · plain 없음) · freq 무늬 굵기(m당 반복)
//   eye: 눈 위치 보정 [좌우, 위아래, 앞뒤, 크기] — Head 뼈 정점 상자 기준 비율
//   parts: 모델 재질 이름 → 역할(skin 피부 · belly 배 · accent 장식 · claw 발톱 · horn 뿔)
export const DINO = {
  'raptor-small': { file: 'Velociraptor', h: 1.7, tint: '#ffb04a', dark: '#d9772a', belly: '#ffeccb', accent: '#ff9a3c', pattern: 'stripes', freq: 1.6 },
  'raptor':       { file: 'Velociraptor', h: 2.2, tint: '#ef7a5a', dark: '#b84a33', belly: '#ffd9c2', accent: '#f0a04a', pattern: 'stripes', freq: 1.3 },
  'raptor-big':   { file: 'Velociraptor', h: 3.0, tint: '#8f6ad8', dark: '#5d3fa6', belly: '#e6d8ff', accent: '#ffcf5a', pattern: 'stripes', freq: 1.0 },
  'bronto':       { file: 'Apatosaurus',  h: 7.0, tint: '#7cb86b', dark: '#4e8a43', belly: '#e9f3c8', accent: '#f2e39a', pattern: 'spots', freq: 0.55 },
  'trike':        { file: 'Triceratops',  h: 3.6, tint: '#e2a44a', dark: '#a86f22', belly: '#f8e6bf', accent: '#ff8f3c', pattern: 'spots', freq: 0.9 },
  'stego':        { file: 'Stegosaurus',  h: 3.8, tint: '#5aa6d8', dark: '#2f6f9e', belly: '#dff0fb', accent: '#ff9a3c', pattern: 'spots', freq: 0.8, eye: [0.42, 0.18, -0.04, 0.26] },
  'para':         { file: 'Parasaurolophus', h: 3.2, tint: '#9bc46a', dark: '#5f8a3a', belly: '#eef7cf', accent: '#ff8f5a', pattern: 'stripes', freq: 1.1 },   // 풍경(멀리 들판) 전용
};
// 재질 이름 → 역할. 모델마다 다른 자리는 kind 별 PARTS 로 덮는다
const ROLE = { Black: 'claw', LightBrown: 'belly', LightGreen: 'belly', LightYellow: 'belly', Red: 'accent', Material: 'belly' };
const PARTS = {
  trike: { Brown: 'horn' },                            // 뿔(크림색). LightBrown 은 배
  stego: { Brown: 'accent', LightBrown: 'belly' },    // 골판 · 배
};
const CLIP = { idle: 'idle', run: 'run', caught: 'jump', tail: 'attack', fly: 'run', walk: 'walk' };
// 동작 속도: 달리기는 조금 빠르게(돌진감), 거품 안 버둥은 빠르게, 풍경 걷기는 느리게
const SPEED = { idle: 1, run: 1.25, caught: 1.6, tail: 1.1, fly: 1, walk: 0.8 };
const PATTERN = { plain: 0, spots: 1, stripes: 2 };

// ─── 피부 재질: Standard 재질에 무늬 셰이더를 끼운다 ───
// 바인드 포즈 좌표(position·normal, 스키닝 전)를 넘겨 무늬가 피부에 붙어 움직인다
const SKIN_VERT_DECL = 'varying vec3 vSkinP; varying vec3 vSkinN; uniform float uUnit;';
const SKIN_VERT = '\n vSkinP = position * uUnit; vSkinN = normalize(normal);';
const SKIN_FRAG_DECL = /* glsl */`
varying vec3 vSkinP; varying vec3 vSkinN;
uniform vec3 uBase, uDark, uBelly; uniform float uFreq, uKind, uRole;
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec3 skinColor() {
  vec3 p = vSkinP * uFreq;
  float n = vnoise(p * 1.3) * 0.6 + vnoise(p * 2.9) * 0.3 + vnoise(p * 6.1) * 0.1;
  // 배: 아래를 보는 면은 밝은 배 색(가슴·턱밑까지 부드럽게)
  float belly = smoothstep(0.15, -0.55, vSkinN.y);
  vec3 col = mix(uBase, uBelly, belly);
  if (uRole > 0.5) { col = mix(uBase, uBelly, 0.35 + 0.65 * belly); }
  // 무늬: 등·옆구리에만. 점은 노이즈 섬, 줄은 몸 길이 방향(z)을 가로지르는 띠(노이즈로 구불구불)
  // 점: 셀마다 점 하나(워리 노이즈) — 둥근 물방울 점이 고르게 흩어진다. 크기는 셀마다 조금씩 다르게
  vec3 q = p * 2.4; vec3 qi = floor(q), qf = fract(q); float d = 9.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z); vec3 cell = qi + o;
    vec3 c = o + vec3(hash3(cell), hash3(cell + 11.0), hash3(cell + 23.0)) * 0.7 + 0.15;
    d = min(d, length(qf - c) / (0.30 + 0.18 * hash3(cell + 41.0)));
  }
  float spot = 1.0 - smoothstep(0.85, 1.0, d);
  float stripe = smoothstep(0.62, 0.72, 0.5 + 0.5 * sin(vSkinP.z * uFreq * 5.5 + (n - 0.5) * 6.0 + vSkinP.y * uFreq * 1.5));
  float pat = uKind > 1.5 ? stripe : (uKind > 0.5 ? spot : 0.0);
  pat *= (1.0 - belly) * smoothstep(-0.35, 0.1, vSkinN.y + 0.2);
  if (uRole > 0.5) pat = 0.0;
  col = mix(col, uDark, pat * 0.85);
  // 얼룩: 살짝 밝고 어두운 얼룩으로 단색 느낌을 깬다 · 아래쪽은 조금 어둡게(가짜 차폐)
  col *= 0.90 + 0.20 * n;
  col *= 0.86 + 0.14 * smoothstep(-0.8, 0.6, vSkinN.y);
  return col;
}`;
const SKIN_FRAG = '\n diffuseColor.rgb *= skinColor();';
function skinMaterial(spec, role, unit) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: role === 'claw' ? 0.45 : 0.62, metalness: 0 });
  if (role === 'claw') { m.color.set('#2b2430'); return m; }
  if (role === 'horn') { m.color.set('#f3e6c8'); m.roughness = 0.5; return m; }
  if (role === 'accent') { m.color.set(spec.accent); m.roughness = 0.55; return m; }
  const u = {
    uBase: { value: new THREE.Color(spec.tint) }, uDark: { value: new THREE.Color(spec.dark) }, uBelly: { value: new THREE.Color(spec.belly) },
    uFreq: { value: spec.freq }, uKind: { value: PATTERN[spec.pattern] ?? 0 }, uRole: { value: role === 'belly' ? 1 : 0 }, uUnit: { value: unit },
  };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_VERT_DECL).replace('#include <begin_vertex>', '#include <begin_vertex>' + SKIN_VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + SKIN_FRAG_DECL).replace('#include <color_fragment>', '#include <color_fragment>' + SKIN_FRAG);
  };
  m.customProgramCacheKey = () => 'skin';
  return m;
}

// ─── 눈: Head 뼈에 붙는 흰자·눈동자·반짝임·눈꺼풀 ───
const EYE_G = { ball: new THREE.SphereGeometry(1, 24, 18), lid: new THREE.SphereGeometry(1.06, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42) };
const EYE_M = {
  white: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 }),
  pupil: new THREE.MeshStandardMaterial({ color: '#241c2a', roughness: 0.2 }),
  iris: new THREE.MeshStandardMaterial({ color: '#5a3a1e', roughness: 0.3 }),
  shine: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
};
const smoothed = new WeakMap();   // 기하 → 매끈한 법선 판(모델 원본은 그대로 두고 복제본만 바꾼다)
function smoothGeometry(geo) {
  if (!smoothed.has(geo)) {
    // 법선이 다르면 같은 자리 정점도 안 합쳐지므로 법선을 지우고 합친 뒤 다시 계산한다
    const c = geo.clone(); c.deleteAttribute('normal');
    const g = mergeVertices(c, 1e-3); g.computeVertexNormals();
    smoothed.set(geo, g);
  }
  return smoothed.get(geo);
}
// Head 뼈에 가장 많이 묶인 정점의 상자 — 세계 좌표. 스킨드 메시는 자기 matrixWorld 가 아니라 뼈대(bindMatrix)로 그려지므로
// applyBoneTransform 으로 실제 그려지는 자리를 구한다(메시 노드의 배율이 뼈대와 달라 matrixWorld 만 곱하면 2~3배 어긋난다)
function headBoxWorld(mesh, headIndex) {
  const geo = mesh.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    if (best !== headIndex) continue;
    v.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, v); mesh.localToWorld(v);
    box.expandByPoint(v);
  }
  return box;
}
function addEyes(body, spec) {
  const head = body.skeleton.bones.find(b => b.name === 'Head'); if (!head) return;
  body.updateWorldMatrix(true, false); head.updateWorldMatrix(true, false); body.skeleton.update();
  const box = headBoxWorld(body, body.skeleton.bones.indexOf(head)); if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const [ex, ey, ez, er] = spec.eye ?? [0.42, 0.16, -0.06, 0.2];
  const r = s.y * er;   // 세계 m
  const boneScale = head.getWorldScale(new THREE.Vector3()).x || 1;
  const lidMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.tint).multiplyScalar(0.92), roughness: 0.6 });
  for (const side of [1, -1]) {
    const pWorld = new THREE.Vector3(c.x + side * s.x * ex, c.y + s.y * ey, c.z + s.z * ez);
    const g = new THREE.Group(); g.position.copy(head.worldToLocal(pWorld.clone()));
    g.scale.setScalar(1 / boneScale);   // 아래 자식 크기는 m 단위
    head.add(g); g.updateWorldMatrix(true, false);
    // 눈이 바라보는 쪽: 옆·조금 위·앞
    g.lookAt(new THREE.Vector3(side * 0.78, 0.18, 0.6).normalize().multiplyScalar(r * 4).add(pWorld));
    const ball = new THREE.Mesh(EYE_G.ball, EYE_M.white); ball.scale.setScalar(r); g.add(ball);
    const iris = new THREE.Mesh(EYE_G.ball, EYE_M.iris); iris.scale.setScalar(r * 0.62); iris.position.z = r * 0.46; g.add(iris);
    const pupil = new THREE.Mesh(EYE_G.ball, EYE_M.pupil); pupil.scale.setScalar(r * 0.42); pupil.position.z = r * 0.66; g.add(pupil);
    const shine = new THREE.Mesh(EYE_G.ball, EYE_M.shine); shine.scale.setScalar(r * 0.16); shine.position.set(-side * r * 0.22, r * 0.3, r * 0.98); g.add(shine);
    const lid = new THREE.Mesh(EYE_G.lid, lidMat); lid.scale.setScalar(r); lid.rotation.x = -Math.PI * 0.42; g.add(lid);   // 윗눈꺼풀: 위에서 앞으로 덮는 뚜껑
    for (const m of [ball, iris, pupil, lid]) { m.castShadow = false; m.receiveShadow = false; }
  }
}

function creature(kind) {
  const spec = DINO[kind], g = model(spec.file);
  if (!g) return null;
  const src = cloneSkinned(g.scene);
  // 크기: 모델 전체 높이를 h(m)에 맞추고 바닥 가운데를 원점에
  const box = new THREE.Box3().setFromObject(g.scene), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const k = spec.h / size.y;
  src.position.set(-center.x * k, -box.min.y * k, -center.z * k);
  src.scale.setScalar(k);
  const root = new THREE.Group();
  root.add(src);
  root.updateMatrixWorld(true);
  const cache = new Map(), parts = PARTS[kind] ?? {};
  const meshes = []; src.traverse(o => { if (o.isMesh) meshes.push(o); });   // 순회 중에 자식을 더하면 무한 반복 → 먼저 모은다
  // 무늬 좌표를 m 단위로: 메시 좌표의 전체 높이가 h(m)가 되는 배율(메시 노드 배율은 뼈대와 달라 쓰지 않는다)
  const local = new THREE.Box3(); for (const o of meshes) { o.geometry.computeBoundingBox(); local.union(o.geometry.boundingBox); }
  const unit = spec.h / local.getSize(new THREE.Vector3()).y;
  let body = null, bodyTris = 0;
  for (const o of meshes) {
    o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
    const name = o.material.name, role = parts[name] ?? ROLE[name] ?? 'skin';
    const m0 = o.material;
    o.material = cache.get(m0) ?? (() => { const m = skinMaterial(spec, role, unit); cache.set(m0, m); return m; })();
    if (o.isSkinnedMesh) {
      const sg = smoothGeometry(o.geometry);
      o.geometry = sg;
      const n = sg.index ? sg.index.count : sg.attributes.position.count;
      if (role === 'skin' && n > bodyTris) { bodyTris = n; body = o; }
    }
  }
  if (body) addEyes(body, spec);
  const mixer = new THREE.AnimationMixer(src);
  const clips = Object.fromEntries(g.animations.map(c => [c.name.split('_').pop().toLowerCase(), c]));
  let current = null, mode = null, last = null;
  const play = m => {
    const clip = clips[CLIP[m]] || clips.idle || g.animations[0];
    if (!clip) return;
    const next = mixer.clipAction(clip);
    next.enabled = true; next.setEffectiveTimeScale(SPEED[m] ?? 1); next.setEffectiveWeight(1);
    if (current && current.getClip() !== clip) { next.reset().play(); current.crossFadeTo(next, 0.18, false); }
    else if (!current) next.reset().play();
    current = next; mode = m;
  };
  return {
    root, mixer, kind,
    // t 는 장면 시계(초). 모드가 바뀌면 동작을 섞고, 시계 차이만큼 뼈대를 전진시킨다
    pose(m, t) {
      if (m !== mode) play(m);
      if (last == null) last = t;
      const dt = Math.max(0, Math.min(0.1, t - last)); last = t;
      if (dt > 0) mixer.update(dt);
    },
  };
}

export const KINDS = { ...TOY_KINDS, ...Object.fromEntries(Object.entries(DINO).map(([k, v]) => [k, { name: TOY_KINDS[k]?.name ?? k, h: v.h }])) };
// 모델이 아직 안 불려 왔으면(공방 등) 장난감 공룡으로 대신한다
export function make(kind) {
  if (DINO[kind]) return creature(kind) ?? toyMake(kind);
  return toyMake(kind);
}
