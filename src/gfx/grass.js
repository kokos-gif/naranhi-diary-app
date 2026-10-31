// 길가 풀밭과 들꽃(rnd2nd vegetation.js 방식을 낮 들판으로): 실제 풀잎 지오메트리 묶음 + 바람 물결 + 끝이 빛을 받아 밝음 + 거리에서 줄어듦.
// 도로를 따라 100m 덩어리로 나눠 덩어리마다 InstancedMesh 하나(화면 밖 덩어리는 그리지 않는다). 같은 기록이면 같은 자리.
import * as THREE from 'three';
import { makeMaterial, applyShadowMaterial } from './matlib.js';

const CHUNK = 100;

function grassClump(rnd, blades, height, spread) {
  const pos = [], nrm = [], uv = [], idx = [], bl = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (let b = 0; b < blades; b++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * spread, ox = Math.cos(a) * r, oz = Math.sin(a) * r;
    const h = height * (0.55 + rnd() * 0.6), w = 0.05 + rnd() * 0.04, face = rnd() * Math.PI * 2, lean = 0.1 + rnd() * 0.45;
    const leanDir = V(Math.cos(a), 0, Math.sin(a)), side = V(Math.cos(face), 0, Math.sin(face)), seg = 4, base = pos.length / 3, phase = rnd();
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, bend = lean * t * t * h, cx = ox + leanDir.x * bend, cz = oz + leanDir.z * bend, y = h * t * (1 - 0.15 * lean * t), ww = w * (1 - t * 0.92);
      for (const sd of [-1, 1]) {
        pos.push(cx + side.x * ww * sd, y, cz + side.z * ww * sd);
        const n = V(leanDir.x * 0.35 + side.z * 0.2 * sd, 1, leanDir.z * 0.35 - side.x * 0.2 * sd).normalize();
        nrm.push(n.x, n.y, n.z); uv.push(sd * 0.5 + 0.5, t); bl.push(phase);
      }
    }
    for (let s = 0; s < seg; s++) { const a0 = base + s * 2; idx.push(a0, a0 + 1, a0 + 3, a0, a0 + 3, a0 + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aBlade', new THREE.Float32BufferAttribute(bl, 1));
  g.setIndex(idx);
  return g;
}

// 들꽃 한 송이: 줄기 + 꽃잎 5장(살짝 오목) + 노란 가운데. uv.y = 높이 비율(바람 가중치), uv.x 0 = 줄기·가운데, 1 = 꽃잎
function flowerGeo() {
  const pos = [], nrm = [], uv = [], idx = [];
  const H = 1.0, add = (x, y, z, nx, ny, nz, u, v) => { pos.push(x, y, z); nrm.push(nx, ny, nz); uv.push(u, v); return pos.length / 3 - 1; };
  for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {         // 줄기: 가는 삼각 기둥
    const r = 0.03, A = (k, y) => [Math.cos(k * 2.1) * r, y, Math.sin(k * 2.1) * r];
    const p = [A(a, 0), A(b, 0), A(b, H), A(a, H)].map(([x, y, z], i) => add(x, y, z, x / r, 0, z / r, 0, i > 1 ? 1 : 0));
    idx.push(p[0], p[1], p[2], p[0], p[2], p[3]);
  }
  for (let k = 0; k < 5; k++) {                              // 꽃잎: 부채꼴, 끝이 살짝 올라감
    const a = (k / 5) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), px = -s, pz = c;
    const o = add(0, H, 0, 0, 1, 0, 1, 1);
    const l = add(c * 0.18 + px * 0.13, H + 0.03, s * 0.18 + pz * 0.13, 0, 1, 0, 1, 1);
    const t = add(c * 0.34, H + 0.08, s * 0.34, 0, 1, 0, 1, 1);
    const rr = add(c * 0.18 - px * 0.13, H + 0.03, s * 0.18 - pz * 0.13, 0, 1, 0, 1, 1);
    idx.push(o, l, t, o, t, rr, o, t, l, o, rr, t);
  }
  const ring = [];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ring.push(add(Math.cos(a) * 0.08, H + 0.06, Math.sin(a) * 0.08, 0, 1, 0, 0, 1)); }
  const top = add(0, H + 0.1, 0, 0, 1, 0, 0, 1);
  for (let k = 0; k < 8; k++) idx.push(top, ring[(k + 1) % 8], ring[k]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// 바람(rnd2nd 풀 셰이더): 들판을 지나가는 물결 + 잎마다 떨림 + 멀어지면 땅으로 줄어듦
const WIND = /* glsl */`
  vec3 org = instanceOrigin();
  float h = uv.y;
  float wave = sin(dot(org.xz, uWind.xy) * 0.25 - uTime * 1.6) * 0.5 + 0.5;
  float sway = (0.2 + 0.55 * wave * windGust(org)) * uWind.z;
  float flick = sin(uTime * 5.3 + org.x * 3.1 + org.z) * 0.07;
  wPos.xyz += vec3(uWind.x, 0.0, uWind.y) * (sway + flick) * h * h * 0.6;
  float d = distance(cameraPosition, org);
  vFade = 1.0 - smoothstep(FADE0, FADE1, d);
  wPos.y = mix(org.y - 0.05, wPos.y, vFade);
`;

function grassMaterial(night) {
  return makeMaterial({ roughness: 0.75, metalness: 0, side: THREE.DoubleSide }, {
    key: 'escort-grass',
    defines: { FADE0: '70.0', FADE1: '110.0' },
    vPars: 'attribute float aBlade; attribute vec4 aInst; varying float vH; varying float vTone; varying float vFade;',
    vMain: 'vH = uv.y; vTone = aInst.x;',
    vDisplace: WIND,
    fPars: 'varying float vH; varying float vTone; varying float vFade; uniform float uNightK;',
    uniforms: { uNightK: { value: night ? 1 : 0 } },
    // 밝은 그림책 들판: 뿌리 짙은 초록 → 끝 연두, 덩어리마다 노란 기·푸른 기
    fMap: `{
      vec3 root = vec3(0.06, 0.2, 0.05);
      vec3 mid = mix(vec3(0.2, 0.5, 0.1), vec3(0.28, 0.55, 0.12), vTone);
      vec3 tip = mix(vec3(0.55, 0.85, 0.25), vec3(0.78, 0.86, 0.3), vTone);
      vec3 c = mix(root, mid, smoothstep(0.0, 0.45, vH));
      c = mix(c, tip, smoothstep(0.5, 1.0, vH));
      diffuseColor.rgb = c * mix(1.0, 0.8, uNightK);
    }`,
    fLight: 'reflectedLight.indirectDiffuse *= mix(0.45, 1.0, vH); reflectedLight.directSpecular *= 0.3;',
  });
}

function flowerMaterial() {
  return makeMaterial({ roughness: 0.6, metalness: 0, side: THREE.DoubleSide }, {
    key: 'escort-flower',
    defines: { FADE0: '60.0', FADE1: '95.0' },
    vPars: 'varying float vPetal; varying float vFade;',
    vMain: 'vPetal = uv.x;',
    vDisplace: WIND,
    fPars: 'varying float vPetal; varying float vFade;',
    // 꽃잎 = 인스턴스 색, 줄기·가운데 = 초록/노랑. 인스턴스 색(color_fragment)이 map 뒤에 곱해지므로 거칠기 자리에서 정한다
    fRough: `{
      vec3 petal = diffuseColor.rgb;
      vec3 stem = vObj.y > 0.98 ? vec3(1.0, 0.82, 0.2) : vec3(0.18, 0.5, 0.15);
      diffuseColor.rgb = mix(stem, petal, step(0.5, vPetal));
      roughnessFactor = 0.6;
    }`,
    fEmissive: 'totalEmissiveRadiance += diffuseColor.rgb * 0.12 * step(0.5, vPetal);',
  });
}

const PETALS = ['#ff5d73', '#ffd23f', '#ff8fb3', '#b18cff', '#ffffff', '#ff9f43', '#5ec8ff'].map(c => new THREE.Color(c));

// keep(s, u) = 그 자리에 풀을 깔아도 되나(키트 건물·철길 자리는 비운다)
export function buildGrass(view, groundH, keep, rng, { density = 1, night = false } = {}) {
  const lv = view.lv, rnd = rng, root = new THREE.Group();
  const clumps = [grassClump(rnd, 16, 1.1, 0.55), grassClump(rnd, 12, 0.8, 0.45), grassClump(rnd, 20, 1.4, 0.7)];
  const gMat = grassMaterial(night), fMat = flowerMaterial(), fGeo = flowerGeo();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const nG = Math.round(520 * density), nF = Math.round(70 * density);
  for (let s0 = -100; s0 < lv.L + 200; s0 += CHUNK) {
    // 풀: 길에서 가까울수록 빽빽하게(울타리 밖 8.8m ~ 70m)
    const per = clumps.map(() => []);
    for (let i = 0; i < nG; i++) {
      const s = s0 + rnd() * CHUNK, side = rnd() < 0.5 ? -1 : 1, u = side * (8.8 + Math.pow(rnd(), 1.8) * 62);
      if (!keep(s, u)) continue;
      per[i % 3].push([s, u, rnd()]);
    }
    per.forEach((list, k) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(clumps[k], gMat, list.length), inst = new Float32Array(list.length * 4);
      list.forEach(([s, u, tone], i) => {
        view.at(s, u, 0, p); p.y = groundH(p.x, p.z, Math.abs(u)) - 0.05;
        const k2 = 0.8 + tone * 0.6;
        im.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(0, tone * 40, 0)), sc.set(k2, k2, k2)));
        inst[i * 4] = tone;
      });
      im.geometry = im.geometry.clone();
      im.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
      im.computeBoundingSphere(); im.receiveShadow = true; im.userData.s0 = s0;
      applyShadowMaterial(im);
      root.add(im);
    });
    // 들꽃: 무리 지어 핀다(한 무리 5~9송이, 같은 색 계열)
    const fl = [];
    for (let i = 0; i < nF / 7; i++) {
      const s = s0 + rnd() * CHUNK, side = rnd() < 0.5 ? -1 : 1, u = side * (9.5 + Math.pow(rnd(), 1.5) * 40), col = PETALS[Math.floor(rnd() * PETALS.length)];
      for (let j = 0; j < 5 + Math.floor(rnd() * 5); j++) { const ss = s + (rnd() - 0.5) * 6, uu = u + (rnd() - 0.5) * 6; if (keep(ss, uu)) fl.push([ss, uu, rnd(), col]); }
    }
    if (fl.length) {
      const im = new THREE.InstancedMesh(fGeo, fMat, fl.length);
      fl.forEach(([s, u, r, col], i) => {
        view.at(s, u, 0, p); p.y = groundH(p.x, p.z, Math.abs(u)) - 0.05;
        const k2 = 1.1 + r * 0.7;
        im.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set((r - 0.5) * 0.3, r * 30, (r - 0.5) * 0.3)), sc.set(k2, k2, k2)));
        im.setColorAt(i, col);
      });
      im.computeBoundingSphere(); im.userData.s0 = s0;
      applyShadowMaterial(im);
      root.add(im);
    }
  }
  // 가까운 덩어리만 그린다(뒤 100m ~ 앞 260m). 먼 풀은 어차피 줄어 사라진다
  root.userData.near = s => { for (const m of root.children) m.visible = m.userData.s0 > s - 200 && m.userData.s0 < s + 260; };
  return root;
}
