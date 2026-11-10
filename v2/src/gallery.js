// 차 고르기 화면 (v2, 2026-11-10): 저장소에 있는 차 자산 25종을 한 바닥에 늘어놓고 돌려 본다.
// 이름표를 누르면 그 차로 다가가고, "도시에 넣어 보기"로 룩 기준 장면에 바로 넣는다(index.html?hero=이름).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Post2 } from './post2.js';
import { NAMES, LABEL, loadCar } from './kenney.js';

const canvas = document.getElementById('view'), $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
const post = new Post2(renderer); post.grade('day');
const scene = new THREE.Scene(); scene.background = new THREE.Color('#dfe6ee');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(40, 1, 0.2, 400);
scene.add(new THREE.HemisphereLight('#ffffff', '#b9c2cf', 1.1));
const sun = new THREE.DirectionalLight('#fff6e6', 2.4); sun.position.set(-30, 60, -24); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun);
const floor = new THREE.Mesh(new THREE.CircleGeometry(120, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.95 })); floor.receiveShadow = true; scene.add(floor);

// 5열로 늘어놓는다. 크기는 세단 길이를 4.6m 로 맞춘 한 가지 배율(차끼리의 크기 차이는 그대로)
const COLS = 5, DX = 6.2, DZ = 8.2, cars = [];
const slot = i => new THREE.Vector3((i % COLS - (COLS - 1) / 2) * DX, 0, (Math.floor(i / COLS) - (Math.ceil(NAMES.length / COLS) - 1) / 2) * DZ);
const loaded = await Promise.all(NAMES.map(n => loadCar(n).catch(e => { console.error('차 모델을 불러오지 못했습니다', n, e); return null; })));
const K = 4.6 / (loaded[0]?.size.z || 2.5);
loaded.forEach((c, i) => {
  if (!c) return;
  c.root.scale.setScalar(K); c.root.position.copy(slot(i)); c.root.rotation.y += -0.6; scene.add(c.root);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.06, 40), new THREE.MeshStandardMaterial({ color: i < 6 ? '#ffe9a8' : '#ffffff', roughness: 0.9 })); pad.position.copy(slot(i)).setY(0.03); pad.receiveShadow = true; scene.add(pad);
  const el = document.createElement('div'); el.className = 'lb'; el.innerHTML = `<i>${i + 1}</i>${LABEL[c.name] ?? c.name}`; el.addEventListener('click', () => focus(i)); $('labels').appendChild(el);
  cars.push({ ...c, i, el, len: c.size.z * K, wid: c.size.x * K, hgt: c.size.y * K });
});

// 카메라: 끌어서 돌리기 · 휠로 거리. sel = 가까이 보는 차(없으면 전체)
const O = { yaw: 0.3, pitch: 0.7, dist: 44, tgt: new THREE.Vector3(0, 0, 0) }, want = { dist: 44, tgt: new THREE.Vector3() };
let sel = -1, drag = null;
function focus(i) {
  sel = i; const c = cars.find(x => x.i === i);
  cars.forEach(x => x.el.classList.toggle('on', x.i === i));
  $('bar').classList.toggle('on', !!c);
  if (!c) { want.dist = 44; want.tgt.set(0, 0, 0); O.pitch = 0.7; return; }
  want.dist = 9.5; want.tgt.copy(slot(i)).setY(c.hgt * 0.45); O.pitch = 0.2;
  $('name').textContent = `${i + 1}. ${LABEL[c.name] ?? c.name}`; $('dim').textContent = `길이 ${c.len.toFixed(1)}m · 높이 ${c.hgt.toFixed(1)}m`;
  $('asHero').href = `./index.html?hero=${c.name}&k=${K.toFixed(3)}&cam=orbit&time=day`; $('asKid').href = `./index.html?kid=${c.name}&cam=orbit&time=day`;
}
const step = d => { const list = cars.map(c => c.i), k = list.indexOf(sel); focus(list[(k + d + list.length) % list.length]); };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('back').onclick = () => focus(-1);
addEventListener('keydown', e => { if (e.code === 'Escape') focus(-1); else if (e.code === 'ArrowRight' && sel >= 0) step(1); else if (e.code === 'ArrowLeft' && sel >= 0) step(-1); });
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!drag) return; O.yaw -= (e.clientX - drag[0]) * 0.006; O.pitch = Math.min(1.45, Math.max(0.03, O.pitch + (e.clientY - drag[1]) * 0.005)); drag = [e.clientX, e.clientY]; });
addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); want.dist = Math.min(90, Math.max(4, want.dist * (1 + e.deltaY * 0.001))); }, { passive: false });

function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, 1080 / h)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const b = renderer.getDrawingBufferSize(new THREE.Vector2()); post.setSize(b.x, b.y);
}
addEventListener('resize', resize); resize();
const p = new THREE.Vector3();
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000), a = 1 - Math.exp(-dt * 6); last = now;
  O.dist += (want.dist - O.dist) * a; O.tgt.lerp(want.tgt, a);
  const cp = Math.cos(O.pitch);
  camera.position.set(O.tgt.x + Math.sin(O.yaw) * cp * O.dist, O.tgt.y + Math.sin(O.pitch) * O.dist, O.tgt.z + Math.cos(O.yaw) * cp * O.dist); camera.lookAt(O.tgt);
  post.render(scene, camera, now / 1000, { focus: O.dist, blur: sel >= 0 ? 0.45 : 0 });
  // 이름표: 차 위 자리를 화면 좌표로
  const W = canvas.clientWidth, H = canvas.clientHeight;
  for (const c of cars) {
    p.copy(slot(c.i)).setY(c.hgt + 0.9).project(camera);
    const show = p.z < 1 && (sel < 0 || sel === c.i);
    c.el.style.display = show ? '' : 'none';
    if (show) { c.el.style.left = `${(p.x * 0.5 + 0.5) * W}px`; c.el.style.top = `${(-p.y * 0.5 + 0.5) * H - 30}px`; }
  }
}
window.__gal = { cars, focus, O };
requestAnimationFrame(loop);
