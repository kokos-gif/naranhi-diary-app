// 장난감 모형 키트 — 대표의 이전 시제품 "동물 기차"(assets/동물기차/train3d.html)의 절차 모델링을 옮겨 온 것.
// P(모양, …)로 기본 도형을 쌓으면 flush()가 같은 모양·재질끼리 InstancedMesh 하나로 묶는다(색은 인스턴스마다).
// 그래서 건물 수백 채를 놓아도 그리기 호출은 모양×재질 수(수십 번)에 머문다.
// 움직이는 것(버스·헬기·기차)은 group()으로 따로 묶어 Group 하나로 받는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const PI = Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
export const GOLD = '#ffc94a', RED = '#e94b3c', NAVY = '#2b3150';

function prismGeo() {
  const A = [-.5, 0, -.5], B = [-.5, 0, .5], C = [-.5, 1, 0], A2 = [.5, 0, -.5], B2 = [.5, 0, .5], C2 = [.5, 1, 0];
  const tri = [A, B, C, A2, C2, B2, B, B2, C2, B, C2, C, A, C, C2, A, C2, A2, A, A2, B2, A, B2, B].flat();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.computeVertexNormals(); return g;
}
const G = {
  box: new RoundedBoxGeometry(1, 1, 1, 2, .07),
  rbox: new RoundedBoxGeometry(1, 1, 1, 3, .22),
  sbox: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(.5, .5, 1, 16),
  cyl8: new THREE.CylinderGeometry(.5, .5, 1, 8),
  cylT: new THREE.CylinderGeometry(.5, .32, 1, 16),
  sph: new THREE.SphereGeometry(.5, 16, 11),
  sph8: new THREE.SphereGeometry(.5, 9, 6),
  sphM: new THREE.SphereGeometry(.5, 12, 8),
  cone: new THREE.ConeGeometry(.5, 1, 20),
  cone8: new THREE.ConeGeometry(.5, 1, 8),
  dod: new THREE.DodecahedronGeometry(.5, 0),
  tor: new THREE.TorusGeometry(.5, .12, 8, 28),
  prism: prismGeo(),
};
// 재질 종류: p 보통 · s 매끈 · m 금속 · g 유리 · f 바닥(그림자 안 던짐) · l 불빛 · w 물 · v 투명 유리
const MATS = {
  p: () => new THREE.MeshStandardMaterial({ roughness: .55, metalness: 0 }),
  s: () => new THREE.MeshStandardMaterial({ roughness: .28, metalness: .02 }),
  m: () => new THREE.MeshStandardMaterial({ roughness: .3, metalness: .65 }),
  g: () => new THREE.MeshStandardMaterial({ roughness: .08, metalness: .25 }),
  f: () => new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 }),
  l: () => new THREE.MeshStandardMaterial({ roughness: .4, emissive: '#ffcf6b', emissiveIntensity: .7 }),
  w: () => new THREE.MeshStandardMaterial({ roughness: .12, metalness: .15, transparent: true, opacity: .9 }),
  v: () => new THREE.MeshStandardMaterial({ roughness: .05, metalness: .1, transparent: true, opacity: .32, depthWrite: false }),
};
const baseMat = {}; for (const k in MATS) baseMat[k] = MATS[k]();
const matCache = new Map();
function matC(color, kind) { const key = kind + color; let m = matCache.get(key); if (!m) { m = MATS[kind](); m.color.set(color); matCache.set(key, m); } return m; }

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function signTex(text, bg, fg = '#fff', w = 512, h = 128, fs = 70) {
  return canvasTex(w, h, (c) => { c.fillStyle = bg; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 26); c.fill(); c.font = `bold ${fs}px "Malgun Gothic", sans-serif`; c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 4); });
}
export function bubbleTex(emoji, ring = '#ffc21f') {
  return canvasTex(256, 256, (x) => {
    x.fillStyle = 'rgba(20,30,60,.2)'; x.beginPath(); x.arc(132, 116, 100, 0, PI * 2); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 110, 100, 0, PI * 2); x.moveTo(98, 200); x.lineTo(128, 250); x.lineTo(158, 200); x.fill();
    x.lineWidth = 10; x.strokeStyle = ring; x.beginPath(); x.arc(128, 110, 95, 0, PI * 2); x.stroke();
    x.font = '120px "Segoe UI Emoji","Apple Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(emoji, 128, 118);
  });
}

// rand: 0~1 난수 함수. 같은 기록이면 같은 마을이 나오도록 게임의 시드 난수를 넘긴다.
// lowPoly: 나무·덤불 잎을 거친 구로 그린다(수천 그루를 깔 때 삼각형 수를 줄임).
export function makeKit(rand = Math.random, { lowPoly = false } = {}) {
  const CROWN = lowPoly ? 'sph8' : 'sphM';
  const R = rand, rr = (a, b) => a + R() * (b - a), pick = (a) => a[Math.floor(R() * a.length)];
  const BATCH = new Map(), EXTRA = [];
  let BASE = new THREE.Matrix4(), SINK = null;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

  // P(모양, x,y,z, 가로,높이,세로, 색, y회전, 재질, x기울기, z기울기)
  function P(kind, x, y, z, sx, sy, sz, color, ry = 0, mat = 'p', rx = 0, rz = 0) {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s).premultiply(BASE);
    if (SINK) {
      const mesh = new THREE.Mesh(G[kind], matC(color, mat));
      _m.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.castShadow = mat !== 'f' && mat !== 'w'; mesh.receiveShadow = true; SINK.add(mesh); return;
    }
    const key = kind + '|' + mat; let b = BATCH.get(key);
    if (!b) BATCH.set(key, b = { kind, mat, ms: [], cs: [] });
    b.ms.push(_m.clone()); b.cs.push(new THREE.Color(color));
  }
  function frame(x, y, z, ry, fn, s = 1) {
    const old = BASE.clone();
    BASE.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)));
    fn(); BASE.copy(old);
  }
  // 움직이는 것: 원점 기준으로 만들어 Group 하나로 돌려준다
  function group(fn) { const g = new THREE.Group(), os = SINK, ob = BASE.clone(); SINK = g; BASE.identity(); fn(); SINK = os; BASE.copy(ob); return g; }
  // 글자판 같은 평면(현재 BASE 위치)
  function plane(tex, x, y, z, w, h, ry = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .6, side: THREE.DoubleSide, transparent: true }));
    _e.set(0, ry, 0); _q.setFromEuler(_e); _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(1, 1, 1)).premultiply(BASE);
    _m.decompose(m.position, m.quaternion, m.scale); (SINK ? SINK.add(m) : EXTRA.push(m));
  }
  // 쌓아 둔 정적 도형을 InstancedMesh로 묶어 parent에 붙인다. 붙인 메시 수를 돌려준다.
  function flush(parent) {
    let n = 0;
    for (const b of BATCH.values()) {
      const mesh = new THREE.InstancedMesh(G[b.kind], baseMat[b.mat], b.ms.length);
      b.ms.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, b.cs[i]); });
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = b.mat !== 'f' && b.mat !== 'w'; mesh.receiveShadow = true;
      mesh.computeBoundingSphere(); parent.add(mesh); n++;
    }
    for (const m of EXTRA) parent.add(m);
    BATCH.clear(); EXTRA.length = 0;
    return n;
  }

  // ---------- 나무·꽃·울타리·바위 ----------
  const GREENS = ['#4caf50', '#5cb85c', '#6cc35a', '#3e9b4f', '#7bcf5f'];
  function treeRound(x, z, s = 1, col = pick(GREENS), fruit = null) {
    frame(x, 0, z, rr(0, 6), () => {
      P('cyl', 0, .8, 0, .34, 1.6, .34, '#8b5a36');
      P(CROWN, 0, 2.1, 0, 2, 1.7, 2, col); P(CROWN, .55, 2.6, .25, 1.25, 1.1, 1.25, col); P(CROWN, -.6, 1.85, -.35, 1.2, 1.05, 1.2, col); P(CROWN, -.2, 2.9, -.1, 1.1, 1, 1.1, col);
      P(CROWN, .3, 2.75, .55, .7, .6, .7, '#9be07f');
      if (fruit) for (let k = 0; k < 6; k++) { const a = k * 1.1; P(CROWN, Math.cos(a) * .9, 2.0 + (k % 3) * .35, Math.sin(a) * .9, .22, .22, .22, fruit); }
    }, s);
  }
  function treePine(x, z, s = 1, col = '#2f7d4f', snow = false) {
    frame(x, 0, z, rr(0, 6), () => {
      P('cyl', 0, .5, 0, .3, 1, .3, '#7a4e30');
      for (let i = 0; i < 3; i++) { const w = 2.4 - i * .6; P('cone8', 0, 1.6 + i * 1, 0, w, 1.7, w, i % 2 ? col : '#36905a'); if (snow) P('cone8', 0, 2.05 + i * 1, 0, w * .5, .8, w * .5, '#fff'); }
    }, s);
  }
  function bush(x, z, s = 1, col = pick(GREENS)) { frame(x, 0, z, rr(0, 6), () => { P(CROWN, 0, .45, 0, 1.3, 1, 1.2, col); P(CROWN, .5, .35, .2, .9, .75, .9, col); P(CROWN, -.45, .35, -.1, .85, .7, .85, col); P(CROWN, .1, .75, .1, .4, .3, .4, '#9be07f'); }, s); }
  function rock(x, z, s = 1, col = '#9aa0aa') { P('dod', x, s * .3, z, s, s * .7, s * .9, col, rr(0, 6)); }
  function flowerBed(x0, z0, w, d, cols, gap = .7, rows = true) {
    P('box', x0 + w / 2, .03, z0 + d / 2, w + .6, .06, d + .6, '#6fb84f', 0, 'f');
    let r = 0;
    for (let z = z0; z <= z0 + d; z += gap, r++) for (let x = x0; x <= x0 + w; x += gap) {
      const c = rows ? cols[r % cols.length] : pick(cols);
      P('cyl8', x, .18, z, .05, .3, .05, '#3f9a45', 0, 'f'); P('sph8', x, .38, z, .3, .26, .3, c);
    }
  }
  function fence(x1, z1, x2, z2, col = '#fff') {
    const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 1.4)), ry = Math.atan2(-(z2 - z1), x2 - x1);
    for (let i = 0; i <= n; i++) { const t = i / n; P('box', lerp(x1, x2, t), .45, lerp(z1, z2, t), .16, .9, .16, col); }
    P('box', (x1 + x2) / 2, .64, (z1 + z2) / 2, L, .1, .08, col, ry); P('box', (x1 + x2) / 2, .32, (z1 + z2) / 2, L, .1, .08, col, ry);
  }
  function fenceRect(x1, z1, x2, z2, col = '#fff') { fence(x1, z1, x2, z1, col); fence(x1, z2, x2, z2, col); fence(x1, z1, x1, z2, col); fence(x2, z1, x2, z2, col); }
  function lampPost(x, z, h = 3) { P('cyl', x, h / 2, z, .14, h, .14, '#4a5368'); P('sph', x, h + .15, z, .42, .42, .42, '#fff3c4', 0, 'l'); P('cyl', x, h + .4, z, .5, .1, .5, '#4a5368'); }
  function bench(x, z, ry = 0) { frame(x, 0, z, ry, () => { P('box', 0, .45, 0, 1.4, .08, .45, '#b07a4a'); P('box', 0, .78, -.2, 1.4, .36, .06, '#b07a4a'); P('box', -.6, .22, 0, .08, .44, .4, '#4a5368'); P('box', .6, .22, 0, .08, .44, .4, '#4a5368'); }); }
  function water(x, z, w, d, round = true) { P(round ? 'cyl' : 'box', x, .03, z, w + 1.4, .05, d + 1.4, '#e8d9a6', 0, 'f'); P(round ? 'cyl' : 'box', x, .07, z, w, .06, d, '#4cb3ea', 0, 'w'); }
  function windowP(x, y, z, w, h, ry = 0, fr = '#fff', lit = false) { frame(x, y, z, ry, () => { P('box', 0, 0, 0, w + .14, h + .14, .08, fr); P('sbox', 0, 0, .03, w, h, .06, lit ? '#ffe9a6' : '#9fd8ff', 0, lit ? 'l' : 'g'); P('sbox', 0, 0, .065, .06, h, .02, fr); }); }

  // ---------- 동물 (원점: 발 가운데, 앞쪽 +x) ----------
  const ANI = {
    bear: ['#a86b3e', '#d9a878', '#b07444'], rabbit: ['#f7f3f7', '#ffffff', '#fdfbfd'], lion: ['#f4b54a', '#ffe0a3', '#ffd376'],
    pig: ['#ffb3c1', '#ffc9d3', '#ffb8c5'], cow: ['#fbfbfb', '#fbfbfb', '#fbfbfb'], sheep: ['#ffffff', '#ffffff', '#4a4452'],
    chick: ['#ffe14d', '#fff0a0', '#ffe14d'], dog: ['#e6b77e', '#f5dcb8', '#e9bc84'], cat: ['#f2a35b', '#fde3c8', '#f4a861'],
    duck: ['#ffffff', '#ffffff', '#ffffff'], hen: ['#fffaf0', '#fffaf0', '#fffaf0'], deer: ['#b9804a', '#f2dcc0', '#c28a52'],
  };
  function face(hx, hy, hr, eyeCol = '#231c1a', cheek = true) {
    for (const s of [1, -1]) {
      P('sph', hx + hr * .78, hy + hr * .12, s * hr * .4, hr * .28, hr * .34, hr * .28, eyeCol);
      P('sph', hx + hr * .9, hy + hr * .25, s * hr * .33, hr * .1, hr * .1, hr * .1, '#fff');
      if (cheek) P('sph', hx + hr * .72, hy - hr * .24, s * hr * .62, hr * .12, hr * .16, hr * .22, '#ff8fa0');
    }
  }
  function horse(col = '#9b6236') {
    for (const [lx, lz] of [[.4, .18], [.4, -.18], [-.4, .18], [-.4, -.18]]) { P('cyl', lx, .4, lz, .16, .8, .16, col); P('cyl', lx, .06, lz, .19, .12, .19, '#3b2a20'); }
    P('sph', 0, 1.0, 0, 1.25, .65, .55, col);
    P('cyl', .55, 1.35, 0, .32, .7, .3, col, 0, 'p', 0, -.6);
    P('sph', .82, 1.62, 0, .55, .36, .34, col); P('sph', 1.02, 1.55, 0, .3, .26, .3, '#d9b38a');
    for (const s of [1, -1]) { P('sph', .86, 1.7, s * .13, .08, .1, .08, '#231c1a'); P('cone', .72, 1.86, s * .09, .08, .16, .06, col); }
    for (let k = 0; k < 4; k++) P('box', .38 + k * .12, 1.55 + k * .08, 0, .16, .2, .1, '#3b2a20', 0, 'p', 0, -.6);
    P('cyl', -.66, .9, 0, .1, .6, .1, '#3b2a20', 0, 'p', 0, .5);
    P('box', 0, 1.33, 0, .5, .08, .58, '#c0392b');
  }
  function animal(type, sit = false) {
    if (type === 'horse') return horse();
    const [body, belly, head] = ANI[type], small = type === 'chick' || type === 'duck' || type === 'hen';
    const by = sit ? .34 : .5, hr = small ? .24 : .3;
    if (!sit) {
      if (small) for (const s of [1, -1]) { P('cyl', 0, .1, s * .1, .05, .2, .05, '#ff9f2e'); P('box', .06, .02, s * .1, .16, .04, .1, '#ff9f2e'); }
      else for (const [lx, lz] of [[.2, .15], [.2, -.15], [-.2, .15], [-.2, -.15]]) P('cyl', lx, .14, lz, .15, .3, .15, type === 'cow' || type === 'sheep' ? '#4a4452' : body);
    }
    if (type === 'sheep') { for (const [x, y, z, r] of [[0, by, 0, .66], [.2, by + .08, .13, .42], [.2, by + .08, -.13, .42], [-.22, by + .06, .14, .42], [-.22, by + .06, -.14, .42], [0, by + .2, 0, .46], [-.32, by - .02, 0, .36]]) P('sph', x, y, z, r, r * .9, r, '#fff'); }
    else if (small) { P('sph', 0, by - .14, 0, .52, .44, .42, body); }
    else { P('sph', 0, by, 0, .68, .55, .52, body); P('sph', .17, by - .03, 0, .4, .38, .36, belly); }
    const hx = small ? .17 : (sit ? .1 : .3), hy = small ? by + .14 : by + .42;
    if (type === 'lion') { P('sph', hx - .06, hy, 0, .84, .82, .82, '#e5822a'); for (let k = 0; k < 8; k++) { const a = k * PI / 4; P('sph', hx - .1, hy + Math.sin(a) * .38, Math.cos(a) * .38, .3, .3, .3, k % 2 ? '#e5822a' : '#f09a35'); } }
    P('sph', hx, hy, 0, hr * 2, hr * 1.9, hr * 2, head);
    if (type === 'sheep') { for (const s of [1, -1]) { P('sph', hx + .22, hy + .04, s * .12, .13, .15, .13, '#fff'); P('sph', hx + .27, hy + .04, s * .12, .07, .09, .07, '#231c1a'); P('sph', hx - .02, hy + .04, s * .3, .22, .08, .1, head); } P('sph', hx - .02, hy + .25, 0, .34, .2, .34, '#fff'); }
    else face(hx, hy, hr);
    const H = (k, x, y, z, a, b, c, col, ry, mat, rx, rz) => P(k, hx + x, hy + y, z, a, b, c, col, ry, mat, rx, rz);
    switch (type) {
      case 'bear': for (const s of [1, -1]) { H('sph', -.04, .25, s * .2, .2, .2, .14, body); H('sph', -.01, .25, s * .2, .11, .11, .09, '#e7b58c'); } H('sph', .24, -.09, 0, .22, .16, .2, '#f1d3ad'); H('sph', .34, -.05, 0, .1, .07, .1, '#3b2419'); break;
      case 'rabbit': for (const s of [1, -1]) { H('sph', -.06, .42, s * .11, .14, .56, .1, head, 0, 'p', s * .15); H('sph', -.03, .42, s * .11, .07, .42, .06, '#ffb3c7', 0, 'p', s * .15); } H('sph', .29, -.04, 0, .07, .05, .08, '#ff8aa6'); H('box', .27, -.12, 0, .03, .05, .06, '#fff'); if (!sit) P('sph', -.36, by + .05, 0, .2, .2, .2, '#fff'); break;
      case 'lion': for (const s of [1, -1]) { H('sph', -.05, .26, s * .2, .14, .14, .1, '#ffcf6b'); H('sph', .24, -.08, s * .06, .15, .14, .15, '#fff4dc'); } H('sph', .31, -.03, 0, .1, .07, .1, '#9b4a2e'); break;
      case 'pig': H('cyl', .3, -.05, 0, .2, .1, .2, '#ff8fa6', 0, 'p', 0, PI / 2); for (const s of [1, -1]) { H('sph', .355, -.05, s * .04, .04, .06, .04, '#c9566e'); H('cone', 0, .26, s * .16, .16, .18, .1, body, 0, 'p', s * .3, -.5); } P('tor', -.36, by + .05, 0, .12, .12, .12, '#ff8fa6', PI / 2); break;
      case 'cow': P('sph', -.05, by + .12, .21, .3, .25, .12, '#3b3b44'); P('sph', -.2, by - .02, -.22, .26, .22, .1, '#3b3b44'); P('sph', .15, by + .15, -.19, .2, .16, .1, '#3b3b44'); H('sph', -.1, .15, .08, .2, .16, .2, '#3b3b44');
        H('sph', .24, -.1, 0, .26, .2, .32, '#ffc1cc'); for (const s of [1, -1]) { H('sph', .36, -.08, s * .06, .04, .05, .04, '#c9566e'); H('cone', -.04, .3, s * .14, .07, .16, .07, '#f3e2b8'); H('sph', -.02, .08, s * .32, .2, .08, .12, head); } H('sph', .05, -.3, 0, .12, .12, .12, GOLD, 0, 'm'); break;
      case 'chick': H('cone', .25, -.03, 0, .1, .14, .1, '#ff9f2e', 0, 'p', 0, -PI / 2); for (const s of [1, -1]) P('sph', 0, by - .14, s * .22, .26, .18, .1, '#f5cf30'); H('sph', -.04, .25, 0, .06, .12, .04, body); break;
      case 'hen': H('cone', .25, -.03, 0, .1, .14, .1, '#ff9f2e', 0, 'p', 0, -PI / 2); for (let k = 0; k < 3; k++) H('sph', -.06 + k * .08, .24 + (k % 2) * .03, 0, .1, .12, .06, RED); H('sph', .2, -.13, 0, .06, .1, .05, RED); for (const s of [1, -1]) P('sph', -.02, by - .12, s * .22, .3, .2, .1, '#f2ead8'); P('sph', -.28, by - .02, 0, .2, .3, .1, '#f2ead8'); break;
      case 'duck': H('box', .26, -.06, 0, .2, .06, .14, '#ff9f2e'); for (const s of [1, -1]) P('sph', -.02, by - .12, s * .22, .3, .18, .1, '#f2f2f2'); P('cone', -.28, by - .02, 0, .14, .2, .1, '#fff', 0, 'p', 0, .9); break;
      case 'dog': for (const s of [1, -1]) H('sph', -.04, -.02, s * .3, .12, .3, .1, '#9b6a3a', 0, 'p', s * .2); H('sph', .24, -.09, 0, .24, .17, .22, belly); H('sph', .35, -.04, 0, .09, .07, .09, '#222'); H('sph', .3, -.17, 0, .07, .03, .06, '#ff6f8a'); if (!sit) P('cyl', -.38, by + .18, 0, .08, .32, .08, body, 0, 'p', 0, .6); P('tor', hx - .06, hy - .26, 0, .42, .42, .5, RED, 0, 'p', PI / 2); break;
      case 'cat': for (const s of [1, -1]) { H('cone', -.04, .27, s * .15, .17, .2, .12, head); H('cone', .0, .26, s * .15, .08, .12, .05, '#ffb3c7'); H('sph', .24, -.09, s * .05, .12, .1, .12, '#fff'); } H('sph', .3, -.03, 0, .05, .04, .06, '#ff8aa6'); for (let k = 0; k < 3; k++) H('box', -.14 + k * .1, .27, 0, .04, .03, .24, '#d9822b'); if (!sit) for (let k = 0; k < 4; k++) P('sph', -.36 - k * .05, by + .1 + k * .12, 0, .12, .12, .12, body); break;
      case 'deer': for (const s of [1, -1]) { H('sph', -.04, .2, s * .26, .2, .1, .12, head); H('cyl', -.06, .38, s * .1, .04, .3, .04, '#7a573a', 0, 'p', s * .3); H('cyl', -.06, .48, s * .18, .03, .16, .03, '#7a573a', 0, 'p', s * 1); } H('sph', .25, -.1, 0, .2, .15, .2, belly); H('sph', .34, -.06, 0, .08, .07, .08, '#222'); for (let k = 0; k < 4; k++) P('sph', -.15 + k * .1, by + .2, (k % 2 - .5) * .3, .08, .06, .08, '#fff'); break;
    }
  }
  const animalAt = (type, x, z, ry, s = 1) => frame(x, 0, z, ry, () => animal(type), s);

  // ---------- 건물 (앞쪽 +z) ----------
  function cottage(wall, roof, w = 3.2, d = 2.6, door = '#8a5a3a') {
    P('box', 0, 1.1, 0, w, 2.2, d, wall);
    P('prism', 0, 2.15, 0, w + .5, 1.45, d + .55, roof);
    P('box', -w * .28, 2.9, -.3, .38, 1.1, .38, '#b5553f'); P('box', -w * .28, 3.48, -.3, .48, .12, .48, '#8e3f2e');
    P('box', w * .2, .62, d / 2 + .02, .7, 1.24, .1, door); P('sph', w * .2 + .22, .62, d / 2 + .1, .08, .08, .08, GOLD, 0, 'm');
    windowP(-w * .22, 1.3, d / 2 + .02, .72, .62);
    P('box', -w * .22, .9, d / 2 + .14, .95, .16, .24, '#b0603a'); for (let k = 0; k < 4; k++) P('sph8', -w * .22 - .33 + k * .22, 1.04, d / 2 + .16, .18, .18, .18, ['#ff5d73', '#ffd23f', '#ff8fb3', '#b18cff'][k]);
    for (const s of [1, -1]) windowP(s * (w / 2 + .02), 1.3, 0, .62, .55, s * PI / 2);
  }
  function cityTower(w, d, h, col, roofCol) {
    P('box', 0, h / 2, 0, w, h, d, col);
    const fl = Math.floor((h - 1.6) / 1.15), cx = Math.max(1, Math.floor((w - .5) / .95)), cz = Math.max(1, Math.floor((d - .5) / .95));
    for (let f = 0; f < fl; f++) {
      const y = 1.9 + f * 1.15;
      for (let i = 0; i < cx; i++) { const x = -(cx - 1) * .95 / 2 + i * .95; for (const s of [1, -1]) { const lit = R() < .3; P('sbox', x, y, s * (d / 2 + .02), .58, .72, .05, lit ? '#ffe9a6' : '#8fcaf0', 0, lit ? 'l' : 'g'); } }
      for (let i = 0; i < cz; i++) { const z = -(cz - 1) * .95 / 2 + i * .95; for (const s of [1, -1]) { const lit = R() < .3; P('sbox', s * (w / 2 + .02), y, z, .05, .72, .58, lit ? '#ffe9a6' : '#8fcaf0', 0, lit ? 'l' : 'g'); } }
    }
    P('box', 0, .7, 0, w + .12, 1.4, d + .12, roofCol);
    for (const s of [1, -1]) windowP(0, .75, s * (d / 2 + .08), w * .55, .9, s > 0 ? 0 : PI, '#fff', true);
    P('box', 0, h + .12, 0, w + .25, .24, d + .25, roofCol);
    if (R() < .5) P('box', w * .2, h + .55, d * .15, w * .3, .7, d * .3, '#d9dde4');
    if (R() < .5) { P('cyl', -w * .22, h + .7, -d * .2, .9, 1.1, .9, '#c9a26a'); P('cone8', -w * .22, h + 1.5, -d * .2, 1.0, .5, 1.0, '#8a5a3a'); }
    if (R() < .4) { P('cyl', w * .3, h + 1.4, -d * .3, .06, 2.6, .06, '#ccc', 0, 'm'); P('sph', w * .3, h + 2.75, -d * .3, .18, .18, .18, '#ff4d5e', 0, 'l'); }
  }
  function shop(w, d, h, col, awn) {
    P('box', 0, h / 2, 0, w, h, d, col); P('box', 0, h + .1, 0, w + .2, .2, d + .2, '#e8e8ee');
    windowP(-w * .2, 1.0, d / 2 + .02, w * .45, 1.2, 0, '#fff', true);
    P('box', w * .3, .75, d / 2 + .03, .7, 1.5, .08, '#7a573a');
    for (let k = 0; k < Math.round(w / .5); k++) P('box', -w / 2 + .25 + k * .5, 2.05, d / 2 + .45, .5, .1, 1, k % 2 ? '#fff' : awn, 0, 'p', .35);
  }
  function apartment(w, d, fl, accent, num) {
    const H = fl * 1.05 + .6;
    P('box', 0, H / 2, 0, w, H, d, '#f6f6f2');
    for (let f = 0; f < fl; f++) {
      const y = 1.0 + f * 1.05;
      P('box', 0, y - .42, d / 2 + .22, w - .3, .12, .5, '#e3e5ea');
      for (let i = 0; i < Math.floor(w / 1.6); i++) { const x = -w / 2 + .8 + i * 1.6, lit = R() < .25; P('sbox', x, y, d / 2 + .02, 1.1, .62, .05, lit ? '#ffe9a6' : '#a9d6f2', 0, lit ? 'l' : 'g'); }
      if (f % 2 === 0) for (const sd of [1, -1]) P('sbox', sd * (w / 2 + .02), y, 0, .05, .6, d * .5, '#a9d6f2', 0, 'g');
    }
    P('box', 0, H / 2, -d / 2 - .02, w * .9, H - 1, .05, '#eceef2');
    for (const sd of [1, -1]) P('box', sd * (w / 2 - .5), H / 2, d / 2 + .04, .5, H, .1, accent);
    P('box', 0, H + .5, 0, w * .5, 1.0, d * .7, accent); P('box', 0, H + .06, 0, w + .1, .12, d + .1, '#d5d8df');
    if (num) plane(signTex(num, accent, '#fff', 256, 128, 72), 0, H - 1.2, d / 2 + .08, 2.6, 1.3);
  }

  // ---------- 탈것 (앞쪽 +x) ----------
  const CAR_COLS = [RED, '#2a93d5', '#ffd23f', '#ffffff', '#2dbb52', '#ff9f2e', '#8a5cd0', '#3b414e', '#c9ced8'];
  function smallCar(col = pick(CAR_COLS)) { P('rbox', 0, .45, 0, 2, .5, 1.05, col, 0, 's'); P('rbox', -.15, .82, 0, 1.15, .45, .95, col, 0, 's'); P('sbox', -.15, .84, 0, 1.0, .3, 1.0, '#9fd8ff', 0, 'g'); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) P('cyl', a * .6, .22, b * .48, .44, .18, .44, '#2b2b2b', 0, 'p', PI / 2); }
  function parking(cx, cz, w, rows = 2, ry = 0) {
    frame(cx, 0, cz, ry, () => {
      P('box', 0, .03, 0, w, .02, rows * 5, '#8e949f', 0, 'f');
      for (let r = 0; r < rows; r++) for (let x = -w / 2 + 1.4; x < w / 2 - 1; x += 2.6) {
        const z = -rows * 2.5 + 2.5 + r * 5; P('box', x - 1.3, .045, z, .1, .01, 4, '#ffffff', 0, 'f');
        if (R() < .78) frame(x, 0, z, PI / 2 + (r % 2 ? PI : 0), () => smallCar(), .9);
      }
    });
  }
  function airliner(tail = '#2a6fdb', belly = '#2a6fdb', gear = true) {
    const W = '#f7f8fb', y = 2.2, L = 12, D = 1.8;
    P('cyl', 0, y, 0, D, L, D, W, 0, 's', 0, PI / 2);
    P('sph', L / 2, y - .05, 0, 2.6, D * .98, D * .98, W, 0, 's');
    P('cone', -L / 2 - .9, y + .2, 0, D * .98, 1.9, D * .98, W, 0, 's', 0, PI / 2);
    P('box', .2, y - .45, 0, L * .92, .26, D * 1.0, belly, 0, 's');
    P('box', L / 2 + .55, y + .38, 0, .5, .3, 1.0, '#2b3150', 0, 'p', 0, -.7);
    for (let k = 0; k < 13; k++) for (const sd of [1, -1]) P('sph', 4.4 - k * .75, y + .28, sd * D * .49, .26, .3, .08, '#2b3150');
    for (const sd of [1, -1]) {
      P('box', -.4, y - .55, sd * 3.6, 2.4, .2, 6.4, W, sd * -.42, 's');
      P('box', -2.1, y - .5, sd * 6.5, .9, .5, .2, tail, sd * -.42, 's');
      P('cyl', .9, y - 1.05, sd * 2.9, .95, 1.9, .95, '#dfe3ea', 0, 's', 0, PI / 2); P('cyl', 1.86, y - 1.05, sd * 2.9, .7, .04, .7, '#3b414e', 0, 'p', 0, PI / 2);
      P('box', -L / 2 - .6, y + .5, sd * 1.9, 1.3, .14, 3.2, W, sd * -.4, 's');
    }
    P('box', -L / 2 - .3, y + 2.0, 0, 2.6, 3.0, .24, tail, 0, 's', 0, .55);
    P('sph', -L / 2 - .1, y + 1.7, 0, .7, .7, .3, '#ffffff');
    if (gear) { P('cyl', L / 2 - 1.4, y / 2 - .2, 0, .14, y - .7, .14, '#5b6275'); P('cyl', L / 2 - 1.4, .28, 0, .5, .3, .5, '#2b2b2b', 0, 'p', PI / 2); for (const sd of [1, -1]) { P('cyl', -.8, y / 2 - .3, sd * 1.3, .2, y - .9, .2, '#5b6275'); P('cyl', -.8, .34, sd * 1.3, .66, .5, .66, '#2b2b2b', 0, 'p', PI / 2); } }
  }
  function helipad(x, y, z) {
    P('cyl', x, y + .05, z, 11.6, .1, 11.6, '#3b4150');
    P('cyl', x, y + .11, z, 10.4, .02, 10.4, '#ffffff', 0, 'f'); P('cyl', x, y + .12, z, 9.6, .02, 9.6, '#3b4150', 0, 'f');
    for (const [dx, w, d] of [[-1.5, .7, 4.4], [1.5, .7, 4.4], [0, 2.4, .7]]) P('box', x + dx, y + .14, z, w, .02, d, '#ffd23f', 0, 'f');
    for (let k = 0; k < 8; k++) { const a = k * PI / 4; P('sph', x + Math.cos(a) * 5.5, y + .16, z + Math.sin(a) * 5.5, .4, .3, .4, k % 2 ? '#3dff7a' : '#fff3c4', 0, 'l'); }
  }
  function heliBody(col = '#ffd23f', col2 = '#2a93d5') {
    P('rbox', -.3, .85, 0, 4.6, 1.1, 2.6, col, 0, 's'); P('sph', 1.9, .9, 0, 1.8, 1.1, 2.5, col, 0, 's');
    P('box', -.3, .95, 0, 4.66, .26, 2.66, col2, 0, 's');
    P('sph', .3, 1.5, 0, 4.6, 2.8, 2.7, '#cfefff', 0, 'v');
    P('rbox', -1.3, 2.75, 0, 2.6, .9, 1.6, col, 0, 's'); P('cyl', -.6, 3.4, 0, .36, .8, .36, '#5b6275', 0, 'm');
    P('cyl', -4.5, 1.6, 0, .5, 4.6, .5, col, 0, 's', 0, PI / 2); P('cyl', -4.5, 1.6, 0, .54, .5, .54, col2, 0, 's', 0, PI / 2);
    P('box', -6.6, 2.2, 0, 1.1, 1.6, .16, col2, 0, 's', 0, .3); P('box', -6.2, 1.6, 0, .8, .12, 2, col2, 0, 's');
    for (const sd of [1, -1]) {
      P('cyl', 0, .12, sd * 1.3, .2, 4.6, .2, '#5b6275', 0, 'm', 0, PI / 2); P('sph', 2.3, .2, sd * 1.3, .26, .26, .26, '#5b6275', 0, 'm');
      for (const x of [-1, 1.1]) P('cyl', x, .32, sd * 1.22, .14, .5, .14, '#5b6275', 0, 'm');
    }
    for (const sd of [1, -1]) P('sph', 2.6, .7, sd * .8, .3, .3, .1, '#fff3c4', 0, 'l');
    frame(1.1, .92, 0, 0, () => animal('bear', true), .72);
    frame(1.12, 2.0, 0, 0, () => { P('sph', 0, 0, 0, .5, .24, .5, col2); P('box', .26, -.06, 0, .3, .05, .4, col2); }, .72);
    // 주 날개(멈춘 모양)
    for (const a of [0, PI / 2]) P('box', -.6, 3.85, 0, 9, .06, .3, '#5b6275', a, 'm');
  }
  function busBody() {   // 2층 버스 (앞쪽 +x, 오른쪽 +z 에 문)
    const RD = '#d8262f', DK = '#9e1a22', CR = '#f6ecd2', GL = '#bfe6ff';
    P('rbox', -.45, 1.25, 0, 7.1, 1.6, 2.5, RD, 0, 's');
    P('box', 3.55, .82, 0, .9, .74, 2.5, RD, 0, 's');
    P('box', 3.55, 1.62, 0, .9, .86, 2.44, '#cfefff', 0, 'v');
    for (const sd of [1, -1]) P('box', 3.97, 1.62, sd * 1.18, .1, .86, .14, RD, 0, 's');
    P('box', 0, 2.12, 0, 8.04, .16, 2.54, CR, 0, 's');
    P('box', 0, 2.48, 0, 8, .6, 2.5, RD, 0, 's');
    P('box', 0, 3.2, 0, 7.9, .84, 2.44, '#cfefff', 0, 'v');
    for (const x of [-3.6, -2.3, -1, .3, 1.6]) for (const sd of [1, -1]) P('box', x, 3.2, sd * 1.2, .2, .84, .1, RD, 0, 's');
    for (const sd of [1, -1]) P('box', 3.9, 3.2, sd * 1.17, .2, .84, .16, RD, 0, 's');
    P('box', 3.96, 3.2, 0, .1, .84, .14, RD, 0, 's'); P('box', -3.96, 3.2, 0, .1, .84, 2.5, RD, 0, 's');
    P('rbox', 0, 3.78, 0, 8, .36, 2.5, RD, 0, 's');
    for (const x of [-3.1, -1.9, -.7, .5, 1.7]) for (const sd of [1, -1]) P('sbox', x, 1.55, sd * 1.255, 1, .62, .03, GL, 0, 'g');
    P('box', 2.55, 1.15, 1.26, .9, 1.3, .05, '#3b414e');
    P('sbox', -4.02, 3.22, 0, .03, .52, 1.9, GL, 0, 'g'); P('sbox', -4.02, 1.65, 0, .03, .5, 1.6, GL, 0, 'g'); P('box', -4.04, .82, 0, .05, .24, .74, '#ffd23f');
    P('box', 3.99, 2.42, 0, .06, .3, 1.6, '#1d1d24'); P('box', 4.02, 2.42, 0, .03, .18, 1.2, '#ffd23f', 0, 'l');
    for (const sd of [1, -1]) { P('sph', 4.02, .82, sd * .88, .3, .3, .3, '#fff8c0', 0, 'l'); P('sph', -4.02, .9, sd * .95, .22, .22, .22, '#ff4d4d', 0, 'l'); }
    P('box', 4.05, .7, 0, .05, .3, 1, '#c0c6d0', 0, 'm');
    for (const x of [4.05, -4.05]) P('box', x, .5, 0, .16, .16, 2.4, '#2b2b2b');
    for (const x of [2.55, -2.45]) for (const sd of [1, -1]) { P('box', x, 1.08, sd * 1.21, 1.4, .18, .12, DK); P('cyl', x, .45, sd * 1.15, .9, .3, .9, '#2b2b2b', 0, 'p', PI / 2); }
    for (const x of [-3, -1.8, -.6, .6, 1.8]) for (const sd of [1, -1]) P('box', x, 2.62, sd * .62, .5, .5, .8, '#2a4fa8');
    frame(3.1, .52, -.55, 0, () => animal('bear', true), .58);
    P('tor', 3.55, 1.38, -.55, .5, .5, .5, '#333', PI / 2, 'p', 0, .5);
    frame(-1.8, 2.3, .62, 0, () => animal('rabbit', true), .5); frame(-.6, 2.3, -.62, 0, () => animal('cat', true), .5);
  }
  // 디젤 기관차(통일호 색) — 바퀴는 원기둥으로 단순화
  function dieselLoco() {
    const BL = '#2457b0', WH = '#f2f4f7', NV = '#1b2440', RF = '#9aa3b2', DK = '#2f3542';
    P('box', 0, .56, 0, 3.9, .16, 1.1, NV, 0, 's'); P('rbox', 0, .34, 0, 1.3, .3, .8, '#3b414e', 0, 's');
    P('box', -.51, .83, 0, 2.74, .38, .8, BL, 0, 's'); P('box', -.51, 1.22, 0, 2.74, .4, .8, WH, 0, 's'); P('box', -.51, 1.02, 0, 2.76, .04, .82, NV);
    P('box', -.51, 1.44, 0, 2.7, .06, .74, RF, 0, 's');
    for (const sd of [1, -1]) {
      for (let k = 0; k < 6; k++) P('box', -1.62 + k * .43, 1.22, sd * .405, .28, .24, .02, '#c9ced8');
      for (let k = 0; k < 4; k++) P('box', -1.5 + k * .62, .83, sd * .405, .3, .3, .02, '#1d3f80');
    }
    for (const x of [-1.55, -1.08]) { P('cyl', x, 1.48, 0, .5, .06, .5, '#3b414e'); P('cyl', x, 1.5, 0, .36, .05, .36, '#6b7280'); }
    P('box', .2, 1.52, 0, .3, .12, .18, '#3b414e');
    P('box', 1.18, .86, 0, .64, .44, 1.08, BL, 0, 's'); P('box', 1.18, 1.43, 0, .64, .7, 1.08, WH, 0, 's'); P('box', 1.18, 1.08, 0, .66, .04, 1.1, NV);
    P('box', 1.18, 1.82, 0, .76, .1, 1.14, RF, 0, 's');
    for (const sd of [1, -1]) { P('box', 1.2, 1.5, sd * .545, .42, .38, .02, NV); P('sbox', 1.2, 1.5, sd * .55, .36, .32, .02, '#9fd8ff', 0, 'g'); }
    for (const sd of [1, -1]) { P('box', 1.505, 1.52, sd * .24, .02, .36, .42, NV); P('sbox', 1.51, 1.52, sd * .24, .02, .3, .36, '#9fd8ff', 0, 'g'); }
    P('box', 1.71, .86, 0, .42, .44, .8, BL, 0, 's'); P('box', 1.71, 1.16, 0, .42, .16, .8, WH, 0, 's');
    for (const sd of [1, -1]) P('cyl', 1.93, 1.14, sd * .24, .17, .04, .17, '#fffbe0', 0, 'l', 0, PI / 2);
    P('box', 2.0, .4, 0, .14, .3, 1.0, DK, 0, 's', 0, -.35);
    for (const sd of [1, -1]) { for (let x = -1.8; x <= .8; x += .52) P('cyl', x, .82, sd * .52, .03, .36, .03, '#ffd23f'); P('box', -.5, 1.0, sd * .52, 2.66, .03, .03, '#ffd23f'); }
    for (const xt of [-1.2, 1.2]) for (const sd of [1, -1]) { P('box', xt, .3, sd * .47, 1.15, .2, .06, DK); for (const dx of [-.4, 0, .4]) P('cyl', xt + dx, .18, sd * .47, .36, .08, .36, '#4a5160', 0, 'p', PI / 2); }
  }
  function dieselCar(crew = 'rabbit') {
    const BL = '#2457b0', WH = '#f2f4f7', NV = '#1b2440', RF = '#9aa3b2', DK = '#2f3542';
    P('box', 0, .5, 0, 3.1, .14, .96, NV, 0, 's'); P('box', 0, .6, 0, 3.36, .06, 1.04, '#6b5a48');
    for (const sd of [1, -1]) {
      P('box', 0, .8, sd * .51, 3.36, .4, .06, BL, 0, 's'); P('box', 0, .72, sd * .52, 3.36, .04, .05, WH);
      P('box', 0, 1.46, sd * .51, 3.36, .2, .06, WH, 0, 's');
      for (const [cx, w] of [[-1.55, .26], [-1.0, .16], [-.5, .16], [0, .16], [.5, .16], [1.0, .16], [1.55, .26]]) P('box', cx, 1.18, sd * .51, w, .36, .06, WH, 0, 's');
      for (const x of [-1.25, -.75, -.25, .25, .75, 1.25]) P('box', x, .74, sd * .26, .26, .22, .36, '#3d7a6a');
    }
    for (const x of [1.65, -1.65]) { P('box', x, .8, 0, .06, .4, 1.08, BL, 0, 's'); P('box', x, 1.32, 0, .06, .64, 1.08, WH, 0, 's'); }
    P('cyl', 0, 1.58, 0, .3, 3.4, 1.12, RF, 0, 's', 0, PI / 2);
    for (const xb of [-1.1, 1.1]) for (const sd of [1, -1]) { P('box', xb, .3, sd * .47, .72, .14, .06, DK); for (const dx of [-.26, .26]) P('cyl', xb + dx, .17, sd * .47, .34, .08, .34, '#4a5160', 0, 'p', PI / 2); }
    frame(-.75, .62, 0, 0, () => animal(crew, true), .7);
  }

  return {
    P, frame, group, plane, flush, R, rr, pick, GREENS, CAR_COLS,
    treeRound, treePine, bush, rock, flowerBed, fence, fenceRect, lampPost, bench, water, windowP,
    animal, animalAt, cottage, cityTower, shop, apartment, smallCar, parking, airliner, helipad, heliBody, busBody, dieselLoco, dieselCar,
  };
}
