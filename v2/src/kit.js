// 도시 키트 (v2, 2026-11-10): 건물·가로 소품·고가·기차·트램을 전부 코드로 만든다(내려받는 3D 자산 없음).
// 한 모델 = 병합한 지오메트리 하나. 정점마다 색(color)과 부위 번호(aPart)를 갖고, 같은 모델을 InstancedMesh 로 수십 개 놓는다.
// 부위: 0 = 고정색 · 1 = 벽(인스턴스 색 iWall) · 2 = 지붕(iRoof) · 3 = 포인트(iAccent) · 4 = 창 유리(밤에 불이 켜진다) · 5 = 등불(늘 빛난다)
// 색칠: 인스턴스 값 iPaint 0→1 에 따라 흰 점토 모형이 아래에서 위로 색이 차오른다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// 울퉁불퉁한 덩어리(나무 잎·덤불): 공을 그대로 쓰지 않고 표면을 물결로 밀어 손으로 빚은 듯하게, 면은 매끈하게
const lump = (r, seed) => {
  const g = mergeVertices(new THREE.IcosahedronGeometry(r, 3)), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
    const k = 1 + 0.12 * Math.sin((x / r) * 3.9 + seed) * Math.cos((y / r) * 3.1 + seed * 1.7) + 0.08 * Math.sin((z / r) * 5.3 + seed * 0.7) + 0.05 * Math.sin((x + y) / r * 7.0 + seed * 2.3);
    a.setXYZ(i, x * k, y * k * 0.9, z * k);
  }
  g.computeVertexNormals();
  return g;
};

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V1 = new THREE.Vector3(), S1 = new THREE.Vector3(), C1 = new THREE.Color();

export class Parts {
  constructor() { this.g = []; }
  // geo 를 자리(pos)·회전(rot)·크기(scl)로 옮겨 색과 부위 번호를 입혀 모은다
  add(geo, color, part = 0, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(M.compose(V1.set(...pos), Q.setFromEuler(E.set(...rot)), S1.set(...scl)));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), pid = new Float32Array(n).fill(part);
    C1.set(color);
    for (let i = 0; i < n; i++) { col[i * 3] = C1.r; col[i * 3 + 1] = C1.g; col[i * 3 + 2] = C1.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(pid, 1));
    this.g.push(g);
    return this;
  }
  // 상자: y 는 바닥 높이. r > 0 이면 모서리를 둥글린다
  bx(w, h, d, x, y, z, color, part = 0, r = 0, rot) {
    const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.005, h / 2 - 0.005, d / 2 - 0.005)) : new THREE.BoxGeometry(w, h, d);
    return this.add(geo, color, part, [x, y + h / 2, z], rot);
  }
  // 기둥: y 는 바닥 높이
  cyl(rt, rb, h, x, y, z, color, part = 0, seg = 12, rot) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, part, [x, y + h / 2, z], rot); }
  ball(r, x, y, z, color, part = 0, detail = 1, scl) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, part, [x, y, z], [0, 0, 0], scl); }
  build() { const g = mergeGeometries(this.g); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
}

// 도시 재질 하나를 모든 인스턴스가 같이 쓴다. U.night(0~1)로 창·등불 밝기를 바꾼다
export const U = { night: { value: 0 }, clay: { value: new THREE.Color('#e6e1d6') } };
export function cityMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = U.night; sh.uniforms.uClay = U.clay;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPart;
attribute vec3 iWall;
attribute vec3 iRoof;
attribute vec3 iAccent;
attribute float iPaint;
attribute float iH;
uniform vec3 uClay;
uniform float uNight;
varying vec3 vEm;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
{
  vec3 base = color;
  if (aPart > 0.5 && aPart < 1.5) base = iWall;
  else if (aPart > 1.5 && aPart < 2.5) base = iRoof;
  else if (aPart > 2.5 && aPart < 3.5) base = iAccent;
  float isWin = step(3.5, aPart) * step(aPart, 4.5), isGlow = step(4.5, aPart);
  // 색칠: 아래에서 위로 차오른다
  float k = smoothstep(-0.05, 0.05, iPaint * 1.2 - 0.1 - position.y / max(iH, 0.1));
  vColor = mix(uClay * (1.0 - 0.14 * isWin), base, k);
  // 땅에 가까울수록 살짝 어둡게(바닥 그늘·때) — 단색 면이 밋밋한 도형처럼 보이지 않게
  vColor *= mix(0.8, 1.04, smoothstep(0.0, 0.4, position.y / max(iH, 0.1)));
  // 창마다 불이 켜질지(자리로 정한다) — 밤에만
  vec3 wp = (instanceMatrix * vec4(position, 1.0)).xyz;
  float lit = step(0.42, fract(sin(dot(floor(wp.xz * 0.9) + floor(wp.y * 0.6), vec2(12.9898, 78.233))) * 43758.5453));
  vEm = isGlow * vec3(1.0, 0.82, 0.52) * (0.35 + 3.2 * uNight) + isWin * k * lit * vec3(1.0, 0.78, 0.44) * 2.2 * uNight;
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEm;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEm;');
  };
  return m;
}

// 같은 모델을 여러 자리에. items: [{ x, y, z, ry, s, wall, roof, accent, paint }]
export function instanced(geo, items, mat, h) {
  const n = items.length, im = new THREE.InstancedMesh(geo, mat, n);
  const wall = new Float32Array(n * 3), roof = new Float32Array(n * 3), acc = new Float32Array(n * 3), paint = new Float32Array(n), hh = new Float32Array(n).fill(h ?? geo.boundingBox.max.y);
  items.forEach((it, i) => {
    im.setMatrixAt(i, M.compose(V1.set(it.x, it.y ?? 0, it.z), Q.setFromEuler(E.set(0, it.ry ?? 0, 0)), S1.setScalar(it.s ?? 1)));
    C1.set(it.wall ?? '#ffffff').toArray(wall, i * 3); C1.set(it.roof ?? '#6b6fa8').toArray(roof, i * 3); C1.set(it.accent ?? '#ef476f').toArray(acc, i * 3);
    paint[i] = it.paint ?? 1;
  });
  geo.setAttribute('iWall', new THREE.InstancedBufferAttribute(wall, 3));
  geo.setAttribute('iRoof', new THREE.InstancedBufferAttribute(roof, 3));
  geo.setAttribute('iAccent', new THREE.InstancedBufferAttribute(acc, 3));
  geo.setAttribute('iPaint', new THREE.InstancedBufferAttribute(paint, 1));
  geo.setAttribute('iH', new THREE.InstancedBufferAttribute(hh, 1));
  im.castShadow = im.receiveShadow = true;
  im.frustumCulled = false;
  im.userData.items = items;
  return im;
}
export function setPaint(im, fn) {
  const a = im.geometry.attributes.iPaint, items = im.userData.items;
  for (let i = 0; i < items.length; i++) a.array[i] = fn(items[i], i);
  a.needsUpdate = true;
}

const TRIM = '#fff6e4', GLASS = '#86aed2', STONE = '#b9b2a6', IRON = '#39445a', WOOD = '#8a5a3c', LEAF = '#5fb46a';

// 건물: 앞면이 +z, 원점 = 앞면 바닥 가운데, 몸통은 z 0 ~ -d. 층수·지붕·1층 가게·창 꾸밈(style 0 덧문 · 1 꽃 상자 · 2 발코니)
export function building({ w = 9, floors = 4, d = 10, roof = 'flat', shop = true, style = 0 }) {
  const P = new Parts(), FH = 3.1, G = shop ? 3.9 : 3.3, H = G + (floors - 1) * FH;
  P.bx(w, H, d, 0, 0, -d / 2, '#ffffff', 1, 0.22);                            // 벽(모서리를 둥글린다)
  P.bx(w + 0.24, 0.6, d + 0.1, 0, 0, -d / 2 + 0.1, STONE);                    // 주춧돌
  P.bx(w + 0.3, 0.28, 0.5, 0, G - 0.14, 0.05, TRIM);                          // 1층 위 띠
  P.bx(w + 0.5, 0.42, d + 0.5, 0, H - 0.12, -d / 2, TRIM);                    // 처마
  P.bx(0.34, H, 0.34, -w / 2 + 0.08, 0, 0.02, TRIM); P.bx(0.34, H, 0.34, w / 2 - 0.08, 0, 0.02, TRIM);   // 모서리 기둥
  const cols = Math.max(2, Math.round(w / 2.3)), cw = w / cols;
  for (let f = 1; f < floors; f++) for (let c = 0; c < cols; c++) {
    const x = -w / 2 + cw * (c + 0.5), y = G + (f - 1) * FH + 0.78;
    P.bx(1.26, 1.86, 0.16, x, y - 0.1, 0.04, TRIM);                           // 창틀
    P.bx(0.98, 1.56, 0.2, x, y + 0.05, 0.05, GLASS, 4);                       // 유리
    P.bx(0.06, 1.56, 0.22, x, y + 0.05, 0.05, TRIM); P.bx(0.98, 0.06, 0.22, x, y + 0.8, 0.05, TRIM);   // 창살
    P.bx(1.46, 0.14, 0.34, x, y - 0.22, 0.12, TRIM);                          // 창턱
    if (style === 0) { P.bx(0.3, 1.6, 0.08, x - 0.8, y + 0.02, 0.08, '#fff', 3); P.bx(0.3, 1.6, 0.08, x + 0.8, y + 0.02, 0.08, '#fff', 3); }
    if (style === 1 && f < 3) {
      P.bx(1.3, 0.3, 0.42, x, y - 0.46, 0.3, '#fff', 3, 0.06);
      ['#ff7fa8', '#ffd166', '#ff7fa8'].forEach((cl, i) => P.ball(0.2, x - 0.38 + i * 0.38, y - 0.08, 0.34, cl, 0, 0));
      P.ball(0.24, x - 0.19, y - 0.14, 0.36, LEAF, 0, 0); P.ball(0.24, x + 0.19, y - 0.14, 0.36, LEAF, 0, 0);
    }
    if (style === 2 && c % 2 === 0 && f % 2 === 1) {
      P.bx(cw * 0.86, 0.14, 0.9, x, y - 0.3, 0.5, STONE);
      for (let i = 0; i < 5; i++) P.bx(0.06, 0.8, 0.06, x - cw * 0.4 + i * cw * 0.2, y - 0.16, 0.9, IRON);
      P.bx(cw * 0.86, 0.07, 0.07, x, y + 0.62, 0.9, IRON);
    }
  }
  if (shop) {
    P.bx(w * 0.6, 2.3, 0.2, -w * 0.13, 0.78, 0.06, GLASS, 4);                // 진열창
    P.bx(w * 0.6 + 0.3, 0.2, 0.34, -w * 0.13, 0.62, 0.1, TRIM);
    P.bx(0.08, 2.3, 0.24, -w * 0.13, 0.78, 0.06, TRIM);
    P.bx(1.36, 2.7, 0.2, w * 0.33, 0.5, 0.05, '#fff', 3, 0.06);              // 문
    P.bx(0.9, 1.1, 0.24, w * 0.33, 1.85, 0.06, GLASS, 4);
    P.ball(0.07, w * 0.33 + 0.48, 1.6, 0.2, '#ffd166', 0, 0);
    // 줄무늬 차양
    const n = Math.max(5, Math.round(w / 1.15)), aw = (w - 0.3) / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.15 + aw * (i + 0.5);
      P.add(new THREE.BoxGeometry(aw, 0.1, 2.0), '#ffffff', i % 2 ? 0 : 3, [x, G - 0.62, 0.98], [0.36, 0, 0]);
      P.bx(aw, 0.3, 0.06, x, G - 1.24, 1.9, '#ffffff', i % 2 ? 0 : 3);   // 차양 끝 드림
    }
    // 돌출 간판: 글자 대신 둥근 기호
    P.bx(0.1, 0.1, 1.1, w / 2 - 0.7, G + 1.1, 0.55, IRON);
    P.add(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 20), '#fff', 3, [w / 2 - 0.7, G + 0.5, 0.95], [0, 0, Math.PI / 2]);
    P.add(new THREE.CylinderGeometry(0.34, 0.34, 0.18, 16), TRIM, 0, [w / 2 - 0.7, G + 0.5, 0.95], [0, 0, Math.PI / 2]);
  } else {
    P.bx(1.5, 0.22, 1.0, 0, 0.0, 0.5, STONE); P.bx(1.2, 0.2, 0.6, 0, 0.22, 0.3, STONE);     // 계단
    P.bx(1.3, 2.5, 0.2, 0, 0.42, 0.05, '#fff', 3, 0.06);
    P.add(new THREE.CylinderGeometry(0.65, 0.65, 0.2, 14, 1, false, 0, Math.PI), GLASS, 4, [0, 2.92, 0.05], [Math.PI / 2, 0, Math.PI / 2]);
    for (const sx of [-1, 1]) { const x = sx * w * 0.32; P.bx(1.26, 1.8, 0.16, x, 0.9, 0.04, TRIM); P.bx(0.98, 1.5, 0.2, x, 1.05, 0.05, GLASS, 4); P.bx(1.46, 0.14, 0.34, x, 0.82, 0.12, TRIM); }
  }
  let top = H + 0.3;
  if (roof === 'gable') {
    const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.35, 0); s.lineTo(w / 2 + 0.35, 0); s.lineTo(0, 2.9); s.closePath();
    P.add(new THREE.ExtrudeGeometry(s, { depth: d + 0.5, bevelEnabled: false }), '#fff', 2, [0, H + 0.3, -d - 0.25]);
    P.bx(0.9, 2.2, 0.9, w * 0.26, H + 0.9, -d * 0.35, '#c98b6b'); P.bx(1.1, 0.2, 1.1, w * 0.26, H + 3.1, -d * 0.35, STONE);
    P.add(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 14), GLASS, 4, [0, H + 1.5, 0.22], [Math.PI / 2, 0, 0]);
    top = H + 3.2;
  } else if (roof === 'mansard') {
    P.add(new THREE.CylinderGeometry(0.5 * Math.SQRT2 * 0.74, 0.5 * Math.SQRT2, 1, 4, 1), '#fff', 2, [0, H + 0.3 + 1.25, -d / 2], [0, Math.PI / 4, 0], [w + 0.3, 2.5, d + 0.3]);
    const dn = Math.max(2, Math.round(w / 3.4));
    for (let i = 0; i < dn; i++) { const x = -w / 2 + (w / dn) * (i + 0.5); P.bx(1.3, 1.5, 1.2, x, H + 0.5, -0.5, TRIM); P.bx(0.9, 1.0, 0.2, x, H + 0.75, 0.06, GLASS, 4); P.bx(1.5, 0.16, 1.4, x, H + 2.0, -0.5, '#fff', 2); }
    P.bx(w * 0.74, 0.16, d * 0.74, 0, H + 2.8, -d / 2, STONE);
    top = H + 3.0;
  } else {
    for (const [pw, pd, px, pz] of [[w, 0.3, 0, -0.15], [w, 0.3, 0, -d + 0.15], [0.3, d, -w / 2 + 0.15, -d / 2], [0.3, d, w / 2 - 0.15, -d / 2]]) P.bx(pw, 0.8, pd, px, H + 0.3, pz, TRIM);
    P.cyl(0.9, 0.9, 1.5, -w * 0.2, H + 0.9, -d * 0.6, WOOD, 0, 12); P.add(new THREE.ConeGeometry(1.05, 0.7, 12), STONE, 0, [-w * 0.2, H + 2.75, -d * 0.6]);
    for (let i = 0; i < 4; i++) P.cyl(0.05, 0.05, 0.6, -w * 0.2 + Math.cos(i * 1.57) * 0.7, H + 0.3, -d * 0.6 + Math.sin(i * 1.57) * 0.7, IRON, 0, 6);
    P.bx(1.3, 0.8, 0.9, w * 0.24, H + 0.3, -d * 0.3, '#cfd6de', 0, 0.08); P.bx(0.8, 1.6, 0.8, w * 0.2, H + 0.3, -d * 0.75, '#c98b6b');
    top = H + 3.1;
  }
  return { geo: P.build(), h: top, w, d };
}

// 시계탑: 광장의 상징 건물
export function clockTower() {
  const P = new Parts(), w = 6, H = 20;
  P.bx(w + 1.6, 3.4, w + 1.6, 0, 0, 0, STONE); P.bx(w, H, w, 0, 3.4, 0, '#fff', 1);
  for (let i = 0; i < 5; i++) for (const [x, z, ry] of [[0, w / 2, 0], [0, -w / 2, 0], [w / 2, 0, 1], [-w / 2, 0, 1]]) {
    P.bx(ry ? 0.2 : 1.1, 1.8, ry ? 1.1 : 0.2, x, 5 + i * 3.2, z, GLASS, 4);
  }
  P.bx(w + 0.8, 0.5, w + 0.8, 0, H + 3.2, 0, TRIM); P.bx(w + 0.4, 5, w + 0.4, 0, H + 3.7, 0, '#fff', 1);
  for (const [x, z, rx, rz] of [[0, w / 2 + 0.22, Math.PI / 2, 0], [0, -w / 2 - 0.22, Math.PI / 2, 0], [w / 2 + 0.22, 0, 0, Math.PI / 2], [-w / 2 - 0.22, 0, 0, Math.PI / 2]]) {
    P.add(new THREE.CylinderGeometry(2.1, 2.1, 0.2, 28), TRIM, 5, [x, H + 6.2, z], [rx, 0, rz]);
    P.add(new THREE.TorusGeometry(2.1, 0.16, 8, 28), '#fff', 3, [x, H + 6.2, z], [0, rz ? Math.PI / 2 : 0, 0]);
  }
  P.bx(w + 1.2, 0.5, w + 1.2, 0, H + 8.7, 0, TRIM);
  P.add(new THREE.ConeGeometry((w + 1) * 0.72, 7, 4), '#fff', 2, [0, H + 12.7, 0], [0, Math.PI / 4, 0]);
  P.cyl(0.08, 0.08, 2.4, 0, H + 16, 0, IRON, 0, 6); P.ball(0.35, 0, H + 18.5, 0, '#ffd166', 5, 1);
  return { geo: P.build(), h: H + 19 };
}

// ── 가로 소품 ──
export function lamp() {
  const P = new Parts();
  P.cyl(0.2, 0.28, 0.6, 0, 0, 0, IRON); P.cyl(0.07, 0.09, 4.6, 0, 0.6, 0, IRON, 0, 8); P.cyl(0.14, 0.07, 0.2, 0, 5.2, 0, IRON, 0, 8);
  P.bx(0.9, 0.08, 0.08, 0, 5.3, 0, IRON);
  for (const sx of [-1, 1]) { P.cyl(0.2, 0.14, 0.5, sx * 0.45, 4.78, 0, '#fff5d6', 5, 8); P.add(new THREE.ConeGeometry(0.3, 0.26, 8), IRON, 0, [sx * 0.45, 5.4, 0]); }
  return { geo: P.build(), h: 5.6 };
}
export function tree(kind = 0) {
  const P = new Parts(), th = kind === 2 ? 2.2 : 3.0;
  P.cyl(0.16, 0.24, th, 0, 0, 0, WOOD, 0, 8);
  P.bx(1.5, 0.12, 1.5, 0, 0.0, 0, IRON);   // 나무 밑 철판
  const blobs = kind === 0 ? [[0, 0, 0, 1.5], [0.9, -0.3, 0.3, 1.0], [-0.8, -0.2, -0.4, 1.1], [0.2, 0.8, -0.3, 1.0], [-0.3, 0.3, 0.8, 0.9]]
    : kind === 1 ? [[0, 0, 0, 1.25], [0, 1.2, 0, 1.0], [0, 2.2, 0, 0.7], [0.5, 0.5, 0.4, 0.8]] : [[0, 0, 0, 1.2], [0.8, 0.1, 0, 0.8], [-0.7, 0.2, 0.2, 0.85]];
  blobs.forEach(([x, y, z, r], i) => P.add(lump(r, kind * 3.1 + i * 1.9), '#fff', 3, [x, th + 0.9 + y, z]));
  return { geo: P.build(), h: th + 3.6 };
}
export function bench() {
  const P = new Parts();
  for (let i = 0; i < 3; i++) P.bx(1.9, 0.07, 0.16, 0, 0.5, -0.2 + i * 0.2, WOOD, 0, 0.02);
  for (let i = 0; i < 2; i++) P.bx(1.9, 0.16, 0.06, 0, 0.72 + i * 0.24, -0.34, WOOD, 0, 0.02);
  for (const sx of [-1, 1]) { P.bx(0.08, 0.5, 0.5, sx * 0.8, 0, -0.05, IRON); P.bx(0.08, 0.7, 0.08, sx * 0.8, 0.5, -0.34, IRON); }
  return { geo: P.build(), h: 1.2 };
}
export function planter() {
  const P = new Parts();
  P.bx(1.5, 0.6, 0.8, 0, 0, 0, '#fff', 3, 0.1);
  for (let i = 0; i < 5; i++) P.ball(0.3, -0.5 + i * 0.25, 0.75 + (i % 2) * 0.08, (i % 2 ? 0.12 : -0.12), LEAF, 0, 0);
  ['#ff7fa8', '#ffd166', '#ffffff', '#ff7fa8'].forEach((c, i) => P.ball(0.14, -0.45 + i * 0.3, 1.0, i % 2 ? -0.15 : 0.18, c, 0, 0));
  return { geo: P.build(), h: 1.2 };
}
export function bollard() { const P = new Parts(); P.cyl(0.12, 0.14, 0.8, 0, 0, 0, IRON, 0, 8); P.ball(0.15, 0, 0.85, 0, '#fff5d6', 5, 0); return { geo: P.build(), h: 1 }; }
export function trafficLight() {
  const P = new Parts();
  P.cyl(0.09, 0.12, 4.2, 0, 0, 0, IRON, 0, 8); P.bx(0.5, 1.3, 0.4, 0, 3.4, 0.2, '#2b3040', 0, 0.08);
  ['#ff5a4e', '#ffd166', '#5fe08a'].forEach((c, i) => P.add(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 12), c, i === 2 ? 5 : 0, [0, 4.4 - i * 0.4, 0.42], [Math.PI / 2, 0, 0]));
  return { geo: P.build(), h: 4.8 };
}
export function mailbox() { const P = new Parts(); P.cyl(0.1, 0.1, 0.6, 0, 0, 0, IRON, 0, 8); P.bx(0.6, 0.8, 0.5, 0, 0.6, 0, '#fff', 3, 0.14); P.bx(0.4, 0.05, 0.52, 0, 1.12, 0, IRON); return { geo: P.build(), h: 1.5 }; }
export function hydrant() { const P = new Parts(); P.cyl(0.16, 0.2, 0.6, 0, 0, 0, '#e5484d', 0, 10); P.ball(0.18, 0, 0.66, 0, '#e5484d', 0, 1); P.cyl(0.07, 0.07, 0.5, 0, 0.36, 0, '#e5484d', 0, 8, [0, 0, Math.PI / 2]); return { geo: P.build(), h: 0.9 }; }
export function umbrella() {
  const P = new Parts();
  P.cyl(0.04, 0.04, 2.4, 0, 0, 0, IRON, 0, 6);
  for (let i = 0; i < 8; i++) P.add(new THREE.ConeGeometry(1.5, 0.6, 8, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), i % 2 ? '#ffffff' : '#fff', i % 2 ? 0 : 3, [0, 2.5, 0]);
  P.cyl(0.5, 0.5, 0.06, 0, 0.74, 0, TRIM, 0, 14); P.cyl(0.05, 0.05, 0.74, 0, 0, 0, IRON, 0, 6);
  for (const [x, z] of [[0.85, 0], [-0.85, 0]]) { P.bx(0.42, 0.06, 0.42, x, 0.44, z, WOOD); P.bx(0.06, 0.44, 0.06, x, 0, z, IRON); P.bx(0.42, 0.5, 0.06, x + Math.sign(x) * 0.18, 0.5, z, WOOD, 0, 0, [0, Math.PI / 2, 0]); }
  return { geo: P.build(), h: 2.9 };
}
export function busStop() {
  const P = new Parts();
  for (const sx of [-1, 1]) P.bx(0.1, 2.5, 0.1, sx * 1.6, 0, 0, IRON);
  P.bx(3.6, 0.12, 1.5, 0, 2.5, 0.4, '#fff', 3, 0.05); P.bx(3.2, 1.8, 0.06, 0, 0.5, -0.05, GLASS, 4); P.bx(2.4, 0.08, 0.4, 0, 0.5, 0.25, WOOD);
  P.cyl(0.05, 0.05, 2.9, 2.3, 0, 0.3, IRON, 0, 6); P.add(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 16), '#fff', 3, [2.3, 3.0, 0.3], [Math.PI / 2, 0, 0]);
  return { geo: P.build(), h: 3.4 };
}
export function fountain() {
  const P = new Parts();
  P.cyl(4.2, 4.4, 0.7, 0, 0, 0, STONE, 0, 24); P.cyl(3.8, 3.8, 0.1, 0, 0.66, 0, '#7fd0ee', 0, 24);
  P.cyl(0.5, 0.7, 2.0, 0, 0.7, 0, STONE, 0, 12); P.cyl(1.7, 0.4, 0.4, 0, 2.7, 0, STONE, 0, 16); P.cyl(1.5, 1.5, 0.08, 0, 3.06, 0, '#7fd0ee', 0, 16);
  P.cyl(0.2, 0.3, 1.0, 0, 3.1, 0, STONE, 0, 10); P.ball(0.4, 0, 4.4, 0, '#bfe9fb', 0, 1);
  return { geo: P.build(), h: 4.8 };
}

// ── 고가 철교(길을 가로지른다) · 기차 · 트램 ──
// 길이 len(x 방향), 길 폭만큼 가운데 아치가 뚫린다. 상판 윗면 높이 = deckY
export function viaduct(len = 120, deckY = 8.6, span = 21) {
  const P = new Parts(), n = Math.round(len / span), x0 = -n * span / 2, ST = '#cfc4b2', ST2 = '#a89c8a';
  for (let i = 0; i <= n; i++) { const x = x0 + i * span; P.bx(3.2, deckY - 1.2, 5.4, x, 0, 0, ST, 0, 0.12); P.bx(3.8, 0.7, 6.0, x, 0, 0, ST2); P.bx(3.6, 0.5, 5.8, x, deckY - 3.4, 0, ST2); }
  P.bx(len + 4, 1.3, 6.2, 0, deckY - 1.3, 0, ST, 0, 0.1);
  for (let i = 0; i < n; i++) {   // 아치: 반원 고리
    const x = x0 + (i + 0.5) * span, r = (span - 3.2) / 2;
    for (const z of [2.4, -2.4]) P.add(new THREE.TorusGeometry(r, 0.55, 8, 20, Math.PI), ST2, 0, [x, 3.3, z], [0, 0, 0], [1, (deckY - 4.6) / r, 1]);
  }
  for (const sz of [-1, 1]) { P.bx(len + 4, 0.14, 0.14, 0, deckY + 1.0, sz * 2.9, IRON); for (let x = -len / 2; x <= len / 2; x += 2.4) P.bx(0.1, 1.0, 0.1, x, deckY, sz * 2.9, IRON); }
  for (const sz of [-0.75, 0.75]) P.bx(len + 4, 0.12, 0.14, 0, deckY, sz, '#8b8f9c');
  for (let x = -len / 2; x <= len / 2; x += 1.6) P.bx(0.3, 0.08, 2.4, x, deckY - 0.04, 0, WOOD);
  return { geo: P.build(), h: deckY + 1.2 };
}
// 기차: 앞이 +x. 기관차 + 객차 3량
export function train() {
  const P = new Parts(), wheel = (x, r = 0.5) => { for (const sz of [-1, 1]) { P.add(new THREE.CylinderGeometry(r, r, 0.18, 16), '#2b3040', 0, [x, r, sz * 0.85], [Math.PI / 2, 0, 0]); P.add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.2, 12), '#ffd166', 0, [x, r, sz * 0.86], [Math.PI / 2, 0, 0]); } };
  // 기관차
  P.bx(5.4, 0.4, 2.0, 0, 0.9, 0, '#2b3040', 0, 0.08);
  P.add(new THREE.CylinderGeometry(0.95, 0.95, 3.4, 18), '#fff', 3, [0.9, 2.2, 0], [0, 0, Math.PI / 2]);
  P.add(new THREE.CylinderGeometry(0.98, 0.98, 0.2, 18), '#ffd166', 0, [2.6, 2.2, 0], [0, 0, Math.PI / 2]);
  P.bx(1.9, 2.4, 2.1, -1.8, 1.3, 0, '#fff', 1, 0.14); P.bx(2.3, 0.2, 2.4, -1.8, 3.7, 0, '#fff', 2, 0.08); P.bx(0.2, 0.9, 1.4, -0.9, 2.5, 0, GLASS, 4);
  for (const sz of [-1, 1]) P.bx(1.0, 0.9, 0.1, -1.8, 2.5, sz * 1.06, GLASS, 4);
  P.cyl(0.26, 0.34, 1.1, 1.9, 3.1, 0, '#2b3040', 0, 12); P.cyl(0.42, 0.26, 0.3, 1.9, 4.2, 0, '#2b3040', 0, 12);
  P.cyl(0.3, 0.3, 0.5, 0.6, 3.1, 0, '#ffd166', 0, 12); P.ball(0.3, 2.75, 2.2, 0, '#fff5d6', 5, 1);
  P.add(new THREE.ConeGeometry(1.0, 1.0, 4), '#e5484d', 0, [3.0, 0.9, 0], [0, Math.PI / 4, -Math.PI / 2], [1, 1, 1.2]);
  for (const x of [1.9, 0.6, -0.7]) wheel(x, 0.55); wheel(-2.0, 0.45);
  // 객차
  ['#ff7fa8', '#7fd6e8', '#ffd166'].forEach((c, i) => {
    const cx = -6.6 - i * 6.2;
    P.bx(5.6, 0.36, 2.0, cx, 0.9, 0, '#2b3040', 0, 0.08); P.bx(5.4, 2.3, 2.1, cx, 1.26, 0, c, 0, 0.2); P.bx(5.7, 0.26, 2.3, cx, 3.5, 0, TRIM, 0, 0.1);
    for (const sz of [-1, 1]) for (let k = 0; k < 4; k++) P.bx(0.9, 0.9, 0.1, cx - 1.9 + k * 1.27, 2.2, sz * 1.06, GLASS, 4);
    P.bx(0.5, 0.2, 0.3, cx + 3.0, 1.1, 0, '#2b3040'); wheel(cx - 1.8, 0.45); wheel(cx + 1.8, 0.45);
  });
  return { geo: P.build(), h: 4.6 };
}
// 트램: 앞이 +z
export function tram() {
  const P = new Parts();
  P.bx(2.5, 0.5, 11, 0, 0.35, 0, '#2b3040', 0, 0.1); P.bx(2.6, 1.3, 11.2, 0, 0.8, 0, '#fff', 3, 0.3); P.bx(2.56, 1.3, 11.0, 0, 2.05, 0, TRIM, 0, 0.2); P.bx(2.7, 0.3, 11.4, 0, 3.3, 0, '#fff', 3, 0.12);
  for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) P.bx(0.1, 0.95, 1.3, sx * 1.3, 2.2, -4.2 + k * 1.68, GLASS, 4);
  for (const sz of [-1, 1]) { P.bx(1.9, 1.0, 0.1, 0, 2.15, sz * 5.56, GLASS, 4); P.ball(0.22, -0.8, 1.3, sz * 5.62, '#fff5d6', 5, 0); P.ball(0.22, 0.8, 1.3, sz * 5.62, '#fff5d6', 5, 0); }
  P.bx(0.08, 1.4, 0.08, 0, 3.6, 0, IRON); P.bx(1.6, 0.06, 0.06, 0, 5.0, 0, IRON); P.bx(0.06, 0.06, 2.0, 0, 4.3, 0.9, IRON, 0, 0, [0.6, 0, 0]);
  return { geo: P.build(), h: 5.1 };
}
