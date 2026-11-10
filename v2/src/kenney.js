// 기존 차 자산 불러오기 (v2, 2026-11-10): 저장소에 이미 있는 Kenney Car Kit(CC0) GLB 25종.
// 모델마다 바닥을 y=0, 가운데를 원점에 맞추고, 긴 쪽이 z(앞뒤)가 되게 돌려 돌려준다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 가족 차 후보 → 일하는 차 → 경주차 → 아이 카트 순
export const NAMES = ['sedan', 'sedan-sports', 'hatchback-sports', 'suv', 'suv-luxury', 'van', 'taxi', 'police', 'delivery', 'delivery-flat', 'truck', 'truck-flat',
  'ambulance', 'firetruck', 'garbage-truck', 'tractor', 'tractor-shovel', 'tractor-police', 'race', 'race-future', 'kart-oobi', 'kart-oodi', 'kart-ooli', 'kart-oopi', 'kart-oozi'];
export const LABEL = { sedan: '세단', 'sedan-sports': '스포츠 세단', 'hatchback-sports': '해치백', suv: 'SUV', 'suv-luxury': '고급 SUV', van: '밴', taxi: '택시', police: '경찰차', delivery: '배달 트럭', 'delivery-flat': '배달 트럭(납작)',
  truck: '트럭', 'truck-flat': '트럭(납작)', ambulance: '구급차', firetruck: '소방차', 'garbage-truck': '청소차', tractor: '트랙터', 'tractor-shovel': '삽 트랙터', 'tractor-police': '경찰 트랙터',
  race: '경주차', 'race-future': '미래 경주차', 'kart-oobi': '카트 1', 'kart-oodi': '카트 2', 'kart-ooli': '카트 3', 'kart-oopi': '카트 4', 'kart-oozi': '카트 5' };

const BASE = new URL('../../assets/raw/x/kenney_car-kit/Models/GLB format/', import.meta.url).href;
const TEX = new URL('../../assets/models/car/Textures/colormap.png', import.meta.url).href;
const mgr = new THREE.LoadingManager();
mgr.setURLModifier(u => (/colormap\.png$/i.test(u) ? TEX : u));   // 모델이 가리키는 공용 색 지도는 저장소의 한 장을 쓴다
const loader = new GLTFLoader(mgr);

// 반환: { root(Group), size(Vector3: 폭·높이·길이, 모델 단위) }
export async function loadCar(name) {
  const gltf = await loader.loadAsync(BASE + encodeURIComponent(name) + '.glb');
  const m = gltf.scene, box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  m.position.set(-c.x, -box.min.y, -c.z);
  const root = new THREE.Group(); root.add(m);
  if (size.x > size.z) { root.rotation.y = Math.PI / 2; [size.x, size.z] = [size.z, size.x]; }
  m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material?.map) o.material.map.anisotropy = 4; } });
  return { root, size, name };
}
