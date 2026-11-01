// 에셋 모델: glTF 불러오기·크기 맞추기·인스턴싱·애니메이션 복제. 모두 로컬 파일(CC0, assets/출처.md).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const BASE = './assets/models/';
// Kenney는 차만 쓴다(10/30 대표 결정). 숲·건물은 three.js 장난감 키트(toykit.js)로 그린다.
// assets/models/nature·city 파일은 지우지 않고 그대로 둔다(불러오지만 않음).
export const LIST = {
  car: ['suv', 'sedan', 'van', 'taxi', 'truck', 'delivery', 'kart-oobi', 'cone'],
  // 공룡: 11/02 대표 결정으로 Quaternius 리깅 모델(CC0)로 되돌렸다. 감싸는 쪽은 creatures.js(툰 재질·외곽선·동작 매핑).
  dino: ['Velociraptor', 'Apatosaurus', 'Triceratops', 'Stegosaurus', 'Parasaurolophus'],
};

const store = {};
let ready = null;
export const model = name => store[name];   // 불러온 glTF 원본(creatures.js가 뼈대째 복제한다)

export function loadModels() {
  ready ??= (async () => {
    const loader = new GLTFLoader();
    const jobs = Object.entries(LIST).flatMap(([dir, names]) => names.map(async name => {
      const g = await loader.loadAsync(`${BASE}${dir}/${name}.glb`);
      g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      store[name] = g;
    }));
    await Promise.all(jobs);
    return store;
  })();
  return ready;
}

// 모델의 바닥 가운데를 원점에 두고, 지정한 축 길이(height 또는 length)에 맞춘 배율
function fit(obj, { height, length }) {
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
  const k = height ? height / size.y : length / Math.max(size.x, size.z);
  return { k, center: box.getCenter(new THREE.Vector3()), min: box.min };
}

// 정적 모델 한 개(차·건물 등). 바닥이 y=0, 가운데가 원점.
export function place(name, size) {
  const src = store[name].scene, { k, center, min } = fit(src, size);
  const inner = src.clone(true);
  inner.position.set(-center.x * k, -min.y * k, -center.z * k);
  inner.scale.setScalar(k);
  const g = new THREE.Group();
  g.add(inner);
  return g;
}

// 같은 모델을 많이 깔 때: 모델 속 메시마다 InstancedMesh 하나. 변환은 모델 안 위치까지 미리 굽는다.
export function instanced(name, count, size) {
  const src = store[name].scene, { k, center, min } = fit(src, size);
  src.updateMatrixWorld(true);
  const pre = new THREE.Matrix4().makeScale(k, k, k).premultiply(new THREE.Matrix4().makeTranslation(-center.x * k, -min.y * k, -center.z * k));
  const parts = [];
  src.traverse(o => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(pre, o.matrixWorld));
    const im = new THREE.InstancedMesh(geo, o.material, count);
    im.castShadow = true; im.receiveShadow = true;
    im.count = 0;
    parts.push(im);
  });
  const group = new THREE.Group();
  parts.forEach(p => group.add(p));
  return {
    group,
    add(matrix) { for (const p of parts) { p.setMatrixAt(p.count, matrix); p.count++; } },
    done() { for (const p of parts) { p.instanceMatrix.needsUpdate = true; p.computeBoundingSphere(); } },
  };
}

// 움직이는 공룡: 뼈대째 복제하고 동작(걷기·달리기·공격·죽음)을 고를 수 있게 한다
export function creature(name, size, tint) {
  const g = store[name], src = cloneSkinned(g.scene), { k, center, min } = fit(g.scene, size);
  // 원본 색은 어두운 갈색 계열이다. 무늬의 명암은 두고 밝은 대표색을 입힌다(눈처럼 아주 어두운 곳은 그대로).
  if (tint) {
    const base = new THREE.Color(tint), cache = new Map();
    src.traverse(o => {
      if (!o.isMesh) return;
      o.material = cache.get(o.material) ?? (() => {
        const m = o.material.clone(), lum = m.color.r * 0.3 + m.color.g * 0.59 + m.color.b * 0.11;
        if (lum > 0.03) m.color.copy(base).multiplyScalar(Math.min(1.25, 0.55 + lum * 3));
        cache.set(o.material, m);
        return m;
      })();
    });
  }
  src.position.set(-center.x * k, -min.y * k, -center.z * k);
  src.scale.setScalar(k);
  const root = new THREE.Group();
  root.add(src);
  const mixer = new THREE.AnimationMixer(src);
  const clips = Object.fromEntries(g.animations.map(c => [c.name.split('_').pop().toLowerCase(), c]));
  let current = null;
  return {
    root, mixer,
    play(kind, fade = 0.2) {
      const clip = clips[kind] || clips.run || g.animations[0];
      if (!clip || current?.getClip() === clip) return;
      const next = mixer.clipAction(clip);
      next.reset().play();
      if (current) current.crossFadeTo(next, fade, false);
      current = next;
    },
  };
}
