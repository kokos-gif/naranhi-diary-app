// 게임 소품: 가족 차(절차 모델·클리어코트 도장) · 물풍선(꼭지 달린 물방울 모양, 출렁이는 셰이더) · 과녁 · 날아갈 길 점선 ·
// 물결 고리 · 고속도로 표지판. 실차 디자인·로고는 쓰지 않는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { patch } from './matlib.js';

const rbox = (w, h, d, r = 0.12, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, r);
const mesh = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

// ---------- 가족 차: 패밀리 SUV(지붕 짐함 = 가족 여행). 앞 = +z, 바닥 = y 0, 길이 약 4.8m ----------
export function makeFamilyCar(color = '#ff5a4e') {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#1d2b44', roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 });
  const trim = new THREE.MeshStandardMaterial({ color: '#2a2f38', roughness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: 0.18, metalness: 1 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.9 });
  const head = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d6', emissiveIntensity: 2.2 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: '#6b1d1d', emissive: '#ff2a1a', emissiveIntensity: 0.25 });
  const box = new THREE.MeshPhysicalMaterial({ color: '#2b3150', roughness: 0.35, clearcoat: 0.6 });

  mesh(rbox(2.0, 0.95, 4.7, 0.3, 4), paint, 0, 0.82, 0, g);                 // 아래 몸통
  mesh(rbox(1.86, 0.36, 1.25, 0.18, 4), paint, 0, 1.28, 1.55, g);            // 보닛 둔덕
  mesh(rbox(1.8, 0.78, 2.95, 0.22, 4), glass, 0, 1.62, -0.35, g);            // 유리 실내
  mesh(rbox(1.84, 0.14, 2.75, 0.07, 3), paint, 0, 2.03, -0.4, g);            // 지붕
  for (const z of [0.95, -0.15, -1.7]) for (const x of [-0.9, 0.9]) mesh(rbox(0.08, 0.74, 0.16, 0.03, 2), paint, x, 1.62, z, g);   // 기둥
  for (const x of [-0.7, 0.7]) mesh(rbox(0.07, 0.07, 2.4, 0.03, 2), chrome, x, 2.14, -0.4, g);   // 루프랙
  mesh(rbox(1.25, 0.42, 1.9, 0.18, 4), box, 0, 2.38, -0.5, g);               // 지붕 짐함
  mesh(rbox(2.06, 0.32, 0.4, 0.12, 3), trim, 0, 0.52, 2.3, g);               // 앞 범퍼
  mesh(rbox(2.06, 0.32, 0.4, 0.12, 3), trim, 0, 0.52, -2.3, g);              // 뒤 범퍼
  mesh(rbox(1.2, 0.28, 0.08, 0.04, 2), trim, 0, 0.98, 2.36, g);              // 그릴
  for (const s of [-1, 1]) {
    mesh(rbox(0.46, 0.16, 0.1, 0.05, 2), head, s * 0.68, 1.08, 2.33, g);      // 전조등
    mesh(rbox(0.44, 0.2, 0.08, 0.05, 2), brakeMat, s * 0.7, 1.12, -2.36, g);   // 브레이크등
    mesh(rbox(0.12, 0.16, 0.26, 0.05, 2), paint, s * 1.06, 1.42, 0.95, g);    // 사이드미러
    mesh(rbox(0.04, 0.05, 1.6, 0.02, 2), chrome, s * 1.01, 1.12, 0.15, g);    // 옆 장식 띠
  }
  mesh(rbox(0.6, 0.18, 0.04, 0.03, 2), new THREE.MeshStandardMaterial({ color: '#f4f6f9', roughness: 0.5 }), 0, 0.72, -2.52, g);  // 번호판(글자 없음)
  const wheels = [];
  const tire = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 28), rim = new THREE.CylinderGeometry(0.29, 0.29, 0.36, 20), hub = new THREE.CylinderGeometry(0.08, 0.08, 0.38, 10);
  for (const [x, z] of [[-0.98, 1.5], [0.98, 1.5], [-0.98, -1.45], [0.98, -1.45]]) {
    const w = new THREE.Group(); w.position.set(x, 0.46, z); g.add(w);
    for (const [geo, mat] of [[tire, rubber], [rim, chrome], [hub, trim]]) { const m = mesh(geo, mat, 0, 0, 0, w); m.rotation.z = Math.PI / 2; }
    for (let k = 0; k < 5; k++) { const sp = mesh(rbox(0.05, 0.5, 0.07, 0.02, 1), trim, 0, 0, 0, w); sp.position.x = Math.sign(x) * 0.17; sp.rotation.x = (k / 5) * Math.PI * 2; }
    wheels.push(w);
  }
  return { g, brakeMat, wheels };
}

// ---------- 물풍선: 둥근 몸 + 좁아지는 목 + 묶은 꼭지(-y 쪽). 반지름 약 0.85 ----------
export function balloonGeometry() {
  const P = [[0, 1.0], [0.34, 0.95], [0.62, 0.8], [0.8, 0.55], [0.87, 0.24], [0.85, -0.06], [0.74, -0.36], [0.55, -0.62], [0.32, -0.82], [0.14, -0.93],
    [0.085, -0.99], [0.12, -1.03], [0.155, -1.08], [0.15, -1.14], [0.1, -1.18], [0.0, -1.2]];
  const g = new THREE.LatheGeometry(P.reverse().map(([x, y]) => new THREE.Vector2(x, y)), 28);
  g.computeVertexNormals();
  return g;
}

// 고무 질감(잔주름·반질) + 물이 들어 출렁이는 표면: 꼭지 쪽은 단단하고 몸통만 흔들린다
export function balloonMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.6, sheenColor: '#d8f2ff', transparent: true, opacity: 0.9 });
  return patch(m, {
    key: 'escort-balloon',
    vMain: `{
      float ph = 0.0;
      #ifdef USE_INSTANCING
        ph = dot(instanceMatrix[3].xyz, vec3(0.37, 0.11, 0.53));
      #endif
      float body = smoothstep(-0.95, -0.2, position.y);
      float w = sin(uTime * 17.0 + ph + position.y * 3.2) * 0.075 + sin(uTime * 10.0 + ph * 1.7 + position.x * 4.0) * 0.05 + sin(uTime * 23.0 + position.z * 5.0 + ph) * 0.025;
      transformed += normal * w * body;
    }`,
    fRough: 'roughnessFactor = mix(0.16, 0.4, vnoise2(vObj.xy * 18.0 + vObj.z * 7.0));',
    fEmissive: 'totalEmissiveRadiance += diffuseColor.rgb * 0.08;',
  });
}

// ---------- 과녁: 다음 물풍선이 떨어질 자리. 땅에 눕힌 고리 + 눈금 4개 + 가운데 점 ----------
export function makeReticle() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const dark = new THREE.MeshBasicMaterial({ color: '#23304a', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.15, 48), mat);
  const shadow = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.35, 48), dark);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.35, 24), mat);
  const ticks = new THREE.Group();
  for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.9), mat); const a = (k / 4) * Math.PI * 2; t.position.set(Math.cos(a) * 2.7, Math.sin(a) * 2.7, 0); t.rotation.z = a + Math.PI / 2; ticks.add(t); }
  for (const o of [shadow, ring, dot, ticks]) { o.rotation.x = -Math.PI / 2; o.renderOrder = 5; g.add(o); }
  shadow.position.y = -0.01;
  // 겨눈 공룡 머리 위 화살표
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 4), new THREE.MeshBasicMaterial({ color: '#ff5a4e', fog: false }));
  arrow.rotation.x = Math.PI; arrow.visible = false;
  return { g, ring, ticks, mat, arrow };
}

// ---------- 물결 고리(풍선이 터진 자리) · 물방울: 더하기 섞기라 색을 검게 하면 사라진다 ----------
export function makeRipples(n = 40) {
  const im = new THREE.InstancedMesh(new THREE.RingGeometry(0.8, 1.0, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), n);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  im.count = 0; im.frustumCulled = false; im.renderOrder = 4;
  return im;
}
export function makeDrops(n = 260) {
  const g = new THREE.SphereGeometry(0.16, 8, 6); g.scale(1, 1.6, 1);
  const im = new THREE.InstancedMesh(g, new THREE.MeshPhysicalMaterial({ color: '#bfe9ff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85, emissive: '#3fa9e0', emissiveIntensity: 0.35 }), n);
  im.count = 0; im.frustumCulled = false;
  return im;
}

// ---------- 고속도로 표지판(초록 문형식): 노선 번호 방패 + 가는 곳 + 남은 거리(기록에서) ----------
export function signTexture(road, dest, km) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 300;
  const x = c.getContext('2d');
  x.fillStyle = '#0f7a4a'; x.beginPath(); x.roundRect(4, 4, 1016, 292, 26); x.fill();
  x.strokeStyle = '#ffffff'; x.lineWidth = 8; x.beginPath(); x.roundRect(16, 16, 992, 268, 18); x.stroke();
  // 노선 방패(1번)
  x.fillStyle = '#1f5fbf'; x.beginPath(); x.moveTo(70, 60); x.lineTo(190, 60); x.lineTo(190, 150); x.quadraticCurveTo(130, 210, 70, 150); x.closePath(); x.fill();
  x.fillStyle = '#e94b3c'; x.fillRect(70, 60, 120, 24);
  x.fillStyle = '#fff'; x.font = 'bold 76px "Malgun Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1', 130, 130);
  x.font = 'bold 44px "Malgun Gothic", sans-serif'; x.fillText(road, 130, 245);
  x.textAlign = 'left'; x.font = 'bold 124px "Malgun Gothic", sans-serif'; x.fillText(dest, 280, 120);
  x.font = 'bold 84px "Malgun Gothic", sans-serif'; x.fillText(`${km}km`, 290, 230);
  // 위 화살표
  x.beginPath(); x.moveTo(920, 60); x.lineTo(985, 140); x.lineTo(945, 140); x.lineTo(945, 245); x.lineTo(895, 245); x.lineTo(895, 140); x.lineTo(855, 140); x.closePath(); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function makeGantry(tex) {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#b9c2cf', roughness: 0.35, metalness: 0.8 });
  for (const x of [-9.6, 9.6]) mesh(new THREE.CylinderGeometry(0.28, 0.34, 9.2, 14), steel, x, 4.6, 0, g);
  mesh(rbox(19.6, 0.5, 0.5, 0.1, 2), steel, 0, 8.9, 0, g);
  mesh(rbox(19.6, 0.3, 0.3, 0.08, 2), steel, 0, 8.1, -0.2, g);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.93), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 }));
  board.position.set(0, 8.4, -0.45); board.rotation.y = Math.PI; g.add(board);
  const back = mesh(rbox(10.1, 3.0, 0.12, 0.04, 2), steel, 0, 8.4, -0.3, g); back.castShadow = false;
  return g;
}
