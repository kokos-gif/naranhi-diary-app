// 공룡: Quaternius 리깅 모델(CC0, assets/models/dino)을 게임 규약 make(kind) → { root, pose(mode, t) } 로 감싼다.
// 11/02 대표 결정: 절차 장난감 공룡(dinos.js)이 유아틱해 리깅 모델로 되돌림. 거품·트레일러·익룡·아이 비행기는 아직 dinos.js.
// 룩: 카드 그림(수채화)과 결이 맞게 3단 툰 셰이딩 + 어두운 외곽선(뒤집은 껍질). 뼈대·동작은 모델 것 그대로.
// 규약: 앞 = +z, 바닥 = y 0, 높이 = h(m). pose 모드 → 모델 동작: idle→Idle · run→Run · caught→Jump(거품 안 버둥) · tail→Attack(꼬리·목 휩쓸기).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { model } from './models.js';
import { make as toyMake, KINDS as TOY_KINDS } from './dinos.js';

// 종류 → 모델 파일 · 높이 · 몸 색(카드 그림의 색을 따른다: 꼬마 주황 · 랩터 산호 · 큰 랩터 보라 · 브론토 풀빛 · 트리케라 황토 · 스테고 하늘)
export const DINO = {
  'raptor-small': { file: 'Velociraptor', h: 1.7, tint: '#ffb04a', dark: '#c9711f' },
  'raptor':       { file: 'Velociraptor', h: 2.2, tint: '#ef7a5a', dark: '#b84a33' },
  'raptor-big':   { file: 'Velociraptor', h: 3.0, tint: '#8f6ad8', dark: '#5d3fa6' },
  'bronto':       { file: 'Apatosaurus',  h: 7.0, tint: '#7cb86b', dark: '#4e8a43' },
  'trike':        { file: 'Triceratops',  h: 3.6, tint: '#e2a44a', dark: '#a86f22' },
  'stego':        { file: 'Stegosaurus',  h: 3.8, tint: '#5aa6d8', dark: '#2f6f9e' },
  'para':         { file: 'Parasaurolophus', h: 3.2, tint: '#9bc46a', dark: '#5f8a3a' },   // 풍경(멀리 들판) 전용
};
const CLIP = { idle: 'idle', run: 'run', caught: 'jump', tail: 'attack', fly: 'run', walk: 'walk' };
// 동작 속도: 달리기는 조금 빠르게(돌진감), 거품 안 버둥은 빠르게, 풍경 걷기는 느리게
const SPEED = { idle: 1, run: 1.25, caught: 1.6, tail: 1.1, fly: 1, walk: 0.8 };

// 3단 툰 그라데이션(어둠 · 중간 · 밝음). 전역 하나
let gradient = null;
function toonGradient() {
  if (gradient) return gradient;
  const data = new Uint8Array([80, 140, 205, 255]);   // 4단: 그늘·중간·밝음·하이라이트
  gradient = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}
// 외곽선 재질: 뒤집은 껍질을 법선 방향으로 밀어낸다(스킨드 메시도 같은 뼈대를 따라간다)
function outlineMaterial(width) {
  const m = new THREE.MeshBasicMaterial({ color: '#2a2434', side: THREE.BackSide, fog: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uOut = { value: width };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\ntransformed += normalize(objectNormal) * uOut;\n#else\ntransformed += normalize(normal) * uOut;\n#endif');
  };
  return m;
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
  // 재질: 원본의 명암 단계는 살리고 대표색을 입힌 뒤 툰 재질로 바꾼다. 눈·발톱처럼 아주 어두운 곳은 그대로 어둡게
  const base = new THREE.Color(spec.tint), dark = new THREE.Color(spec.dark), cache = new Map(), outline = outlineMaterial(0.035 / k * Math.sqrt(spec.h / 2.2));   // 세계 기준 약 3.5cm(큰 공룡은 조금 더 굵게)
  const meshes = []; src.traverse(o => { if (o.isMesh) meshes.push(o); });   // 순회 중에 자식을 더하면 무한 반복 → 먼저 모은다
  for (const o of meshes) {
    o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
    o.material = cache.get(o.material) ?? (() => {
      const m0 = o.material, lum = m0.color.r * 0.3 + m0.color.g * 0.59 + m0.color.b * 0.11;
      const m = new THREE.MeshToonMaterial({ gradientMap: toonGradient() });
      if (lum < 0.03) m.color.set('#1e1a22');                       // 눈·발톱
      else if (lum < 0.18) m.color.copy(dark);                       // 어두운 무늬(등·줄무늬)
      else m.color.copy(base).multiplyScalar(Math.min(1.2, 0.8 + lum * 1.2));   // 몸·배
      cache.set(m0, m);
      return m;
    })();
    // 외곽선 껍질: 같은 기하·같은 뼈대
    if (o.isSkinnedMesh) {
      const sh = new THREE.SkinnedMesh(o.geometry, outline);
      sh.bind(o.skeleton, o.bindMatrix);
      sh.frustumCulled = false; sh.castShadow = false; sh.receiveShadow = false; sh.renderOrder = -1;
      o.add(sh);
    }
  }
  const root = new THREE.Group();
  root.add(src);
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
