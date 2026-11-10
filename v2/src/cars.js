// 우리 차 2종(SUV · 세단)과 아이 비행기 (v2). 전부 코드로 만든다. 실제 차종을 닮지 않게, 상표·글자 없음.
// 11/10 2차: 상자를 이어 붙이던 차체를 버리고 **곡면 차체**로 다시 만들었다 — 차 길이를 따라 97개 단면 고리(둘레 64점, 곡선 보간)를 세우고
// 살을 입힌다(선박·자동차 모형을 만드는 방식). 창 유리·아래 덧댐은 같은 곡면의 일부라 차체와 매끈하게 이어지고, 바퀴 자리는 단면이 들려 올라가 파인다.
// 만드는 동안은 길이 = x(앞이 +x) · 높이 = y · 폭 = z(오른쪽이 +z). 마지막에 돌려서 앞이 +z 가 된다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V1 = new THREE.Vector3(), S1 = new THREE.Vector3();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 꺾은선(점 목록) → 함수, soft = 모서리를 둥글린 함수
const line = pts => x => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0), 0, 1); } return pts.at(-1)[1]; };
const soft = (f, r = 0.1) => x => (f(x - r) + f(x - r / 2) + f(x) + f(x + r / 2) + f(x + r)) / 5;
const inAny = (x, rs) => rs.some(([a, b]) => x >= a && x <= b);

// 재질별로 지오메트리를 모았다가 한 메시로 합친다(부속품용)
class Bag {
  constructor() { this.m = new Map(); }
  add(mat, geo, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(M.compose(V1.set(...pos), Q.setFromEuler(E.set(...rot)), S1.set(...scl)));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!this.m.has(mat)) this.m.set(mat, []);
    this.m.get(mat).push(g);
    return this;
  }
  box(mat, w, h, d, x, y, z, r = 0, rot) {
    const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.004, h / 2 - 0.004, d / 2 - 0.004)) : new THREE.BoxGeometry(w, h, d);
    return this.add(mat, geo, [x, y, z], rot);
  }
  // 타원 덩어리(둥근 부속: 등·거울·손잡이)
  blob(mat, sx, sy, sz, x, y, z, rot) { return this.add(mat, new THREE.SphereGeometry(1, 18, 12), [x, y, z], rot, [sx, sy, sz]); }
  into(group, shadow = true) {
    for (const [mat, list] of this.m) { const mesh = new THREE.Mesh(mergeGeometries(list), mat); mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); }
    return group;
  }
}

const SPEC = {
  // L 반길이 · W 반폭 · floor 차체 바닥 · wr 바퀴 반지름 · ax 바퀴 자리 · top/belt 옆모습(뒤→앞) · 유리 구간 · clad 아래 덧댐 줄 수
  suv: {
    L: 2.42, W: 0.99, floor: 0.36, wr: 0.46, ax: 1.5, color: '#f0564a', clad: 7, tail: 0.03,
    top: [[-2.42, 1.08], [-2.32, 1.22], [-2.04, 1.85], [-1.0, 1.88], [0.36, 1.83], [1.02, 1.17], [1.7, 1.11], [2.42, 0.98]],
    belt: [[-2.42, 1.2], [1.0, 1.15], [2.42, 1.0]],
    side: [[-1.94, -1.42], [-1.28, -0.42], [-0.28, 0.3]], front: [0.42, 0.98], rear: [-2.27, -2.08], cowl: 1.02, roofF: 0.36, mid: -0.85,
  },
  sedan: {
    L: 2.44, W: 0.94, floor: 0.3, wr: 0.38, ax: 1.46, color: '#6fb7ea', clad: 3,
    top: [[-2.44, 0.84], [-2.32, 0.96], [-1.64, 1.0], [-0.88, 1.44], [0.14, 1.46], [0.92, 0.96], [1.7, 0.9], [2.44, 0.76]],
    belt: [[-2.44, 0.96], [0.9, 0.95], [2.44, 0.8]],
    side: [[-0.82, -0.36], [-0.24, 0.08]], front: [0.2, 0.88], rear: [-1.58, -0.94], cowl: 0.92, roofF: 0.14, mid: -0.37,
  },
};

// 곡면 차체: 단면 고리를 세워 살을 입힌다. 반환 = 세 재질(도장·유리·덧댐)의 지오메트리와 겉면 함수
function loft(sp) {
  const { L, W, floor, wr, ax } = sp, SUB = 4, RING = 16 * SUB, ra = wr + 0.075;
  const topF = soft(line(sp.top), 0.07), beltF = soft(line(sp.belt), 0.1);
  const capS = x => { const t = clamp((Math.abs(x) - (L - 0.36)) / 0.36, 0, 1); return Math.max(0.05, Math.pow(1 - t * t, 0.45)); };
  // 위에서 본 폭: 앞은 14% 좁아지고, 뒤는 차종마다(SUV 는 거의 안 좁아져 뒤가 넓고 반듯하다)
  const wm = x => W * (1 - (x > 0 ? 0.14 : sp.tail ?? 0.1) * Math.pow(sm(L - 1.4, L, Math.abs(x)), 1.3)) + 0.035 * Math.exp(-(((Math.abs(x) - ax) / 0.5) ** 2));
  const half = x => wm(x) * capS(x);
  const arch = x => { const d = Math.abs(Math.abs(x) - ax); return d < ra ? wr + Math.sqrt(ra * ra - d * d) : 0; };
  const yb = x => Math.min(beltF(x), topF(x) - 0.05);
  const ring = x => {
    const s = capS(x), sv = 0.5 + 0.5 * s, w = wm(x) * s, yt = topF(x), b = yb(x), ar = arch(x), yc = (floor + b) / 2;
    const k = clamp((yt - b) / 0.5, 0, 1), wt = w * (0.93 - 0.15 * k), wb = w * 0.9, crown = 0.05 + 0.03 * k;
    const y1 = Math.max(floor, ar * 0.97), y2 = Math.max(floor + 0.1, ar), y3 = clamp(Math.max(floor + (b - floor) * 0.55, ar + 0.07), floor, b - 0.04);
    const pts = [[0, floor], [wb * 0.7, y1], [wb, y2], [w, y3], [w * 0.985, b], [wt + (w - wt) * 0.4, b + (yt - b) * 0.5], [wt, yt - 0.03], [wt * 0.55, yt + crown * 0.8], [0, yt + crown]];
    const all = [...pts, ...pts.slice(1, -1).reverse().map(([z, y]) => [-z, y])];
    return new THREE.CatmullRomCurve3(all.map(([z, y]) => new THREE.Vector3(x, yc + (y - yc) * sv, z)), true, 'catmullrom', 0.5);
  };
  const xs = []; for (let x = -L; x < L - 1e-6; x += 0.05) xs.push(x); xs.push(L);
  const n = xs.length, pos = new Float32Array((n * RING + 2) * 3), p = new THREE.Vector3();
  xs.forEach((x, i) => { const c = ring(x); for (let j = 0; j < RING; j++) { c.getPoint(j / RING, p); p.toArray(pos, (i * RING + j) * 3); } });
  const cR = n * RING, cF = cR + 1, yMid = x => (floor + topF(x)) / 2;
  pos.set([-L - 0.01, 0.5 * yMid(-L) + 0.5 * (floor + yb(-L)) / 2, 0], cR * 3); pos.set([L + 0.01, 0.5 * yMid(L) + 0.5 * (floor + yb(L)) / 2, 0], cF * 3);
  const idx = { paint: [], glass: [], clad: [] };
  for (let i = 0; i < n - 1; i++) {
    const x = (xs[i] + xs[i + 1]) / 2;
    for (let j = 0; j < RING; j++) {
      const j1 = (j + 1) % RING, a = i * RING + j, b = (i + 1) * RING + j, c = (i + 1) * RING + j1, d = i * RING + j1, q = j < RING / 2 ? j : RING - 1 - j;
      let m = 'paint';
      if (q < sp.clad) m = 'clad';
      else if (q >= 4 * SUB + 1 && q < 6 * SUB && inAny(x, sp.side)) m = 'glass';
      else if (q >= 6 * SUB + 1 && (inAny(x, [sp.front]) || inAny(x, [sp.rear]))) m = 'glass';
      idx[m].push(a, b, d, b, c, d);
    }
  }
  for (let j = 0; j < RING; j++) { const j1 = (j + 1) % RING; idx.clad.push(cR, j, j1); idx.paint.push(cF, (n - 1) * RING + j1, (n - 1) * RING + j); }
  const full = new THREE.BufferGeometry(); full.setAttribute('position', new THREE.BufferAttribute(pos, 3)); full.setIndex([...idx.paint, ...idx.glass, ...idx.clad]); full.computeVertexNormals();
  const part = list => { const g = new THREE.BufferGeometry(); g.setAttribute('position', full.attributes.position); g.setAttribute('normal', full.attributes.normal); g.setIndex(list); return g; };
  return { paint: part(idx.paint), glass: part(idx.glass), clad: part(idx.clad), topF, yb, half, wm };
}

export function makeFamilyCar(kind = 'suv', color) {
  const sp = SPEC[kind], { L, W, floor, wr, ax } = sp, suv = kind === 'suv';
  const paint = new THREE.MeshPhysicalMaterial({ color: color ?? sp.color, roughness: 0.3, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
  const glass = new THREE.MeshStandardMaterial({ color: '#0e1826', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.6, envMapIntensity: 1.4 });
  const dark = new THREE.MeshStandardMaterial({ color: '#23262f', roughness: 0.62, side: THREE.DoubleSide });
  const chrome = new THREE.MeshStandardMaterial({ color: '#dfe3ea', roughness: 0.18, metalness: 0.9 });
  const seat = new THREE.MeshStandardMaterial({ color: '#5a4a44', roughness: 0.9 });
  const head = new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff2c4', emissiveIntensity: 0.6, roughness: 0.25 });
  const tail = new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff2a1c', emissiveIntensity: 0.9, roughness: 0.3 });
  const plate = new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.6 });
  const car = new THREE.Group(), body = loft(sp), { topF, yb, half } = body, B = new Bag();
  for (const [g, m, sh] of [[body.paint, paint, true], [body.clad, dark, true], [body.glass, glass, false]]) { const mesh = new THREE.Mesh(g, m); mesh.castShadow = sh; mesh.receiveShadow = true; car.add(mesh); }

  // 등: 둥근 덩어리를 차체 모서리에 반쯤 묻는다
  const xh = L - 0.3, xt = -L + 0.22;
  for (const sz of [1, -1]) {
    B.blob(head, 0.2, 0.1, 0.25, xh, yb(xh) - 0.1, sz * half(xh) * 0.76); B.blob(chrome, 0.21, 0.035, 0.26, xh - 0.01, yb(xh) - 0.2, sz * half(xh) * 0.76);
    B.blob(head, 0.07, 0.06, 0.09, L - 0.12, floor + 0.2, sz * half(L - 0.12) * 0.8);
    if (suv) B.blob(tail, 0.12, 0.24, 0.085, xt, yb(xt) - 0.16, sz * half(xt) * 0.93); else B.blob(tail, 0.15, 0.09, 0.3, xt, yb(xt) - 0.12, sz * half(xt) * 0.74);
    // 거울 · 손잡이
    B.blob(paint, 0.12, 0.085, 0.15, sp.cowl - 0.1, yb(sp.cowl) + 0.1, sz * (half(sp.cowl) + 0.12)); B.box(dark, 0.07, 0.04, 0.16, sp.cowl - 0.1, yb(sp.cowl) + 0.04, sz * (half(sp.cowl) + 0.02));
    for (const x of [sp.mid + 0.75, sp.mid - 0.2]) B.blob(chrome, 0.1, 0.022, 0.02, x, yb(x) - 0.15, sz * (half(x) - 0.004));
    // 휠 아치 테(SUV)
    if (suv) for (const x of [ax, -ax]) B.add(dark, new THREE.TorusGeometry(wr + 0.09, 0.05, 8, 22, Math.PI), [x, wr, sz * (half(x) - 0.03)], [0, 0, 0], [1, 1, 0.9]);
  }
  // 그릴 · 번호판 · 뒷등 띠 · 배기구 · 안테나
  B.box(dark, 0.14, suv ? 0.3 : 0.18, W * 1.0, L - 0.12, floor + (suv ? 0.52 : 0.4), 0, 0.06);
  for (let i = 0; i < (suv ? 3 : 2); i++) B.box(chrome, 0.03, 0.022, W * 0.92, L - 0.04, floor + (suv ? 0.6 : 0.44) - i * 0.085, 0);
  B.box(plate, 0.03, 0.15, 0.5, L - 0.005, floor + 0.22, 0, 0.01); B.box(plate, 0.03, 0.16, 0.52, -L + 0.0, floor + (suv ? 0.62 : 0.46), 0, 0.01);
  B.box(tail, 0.05, 0.05, half(xt) * (suv ? 1.5 : 1.0), -L + 0.045, yb(xt) - (suv ? 0.04 : 0.12), 0, 0.02);
  B.add(chrome, new THREE.CylinderGeometry(0.05, 0.05, 0.18, 10), [-L + 0.04, floor + 0.03, W - 0.42], [0, 0, Math.PI / 2]);
  B.add(dark, new THREE.ConeGeometry(0.07, 0.18, 8), [sp.side[0][0] + 0.3, topF(sp.side[0][0] + 0.3) + 0.13, 0], [0, 0, 0.5], [2.2, 1, 0.6]);
  // 지붕 짐: SUV = 가로대 + 짐함
  if (suv) {
    const rx = sp.mid - 0.05, ry = topF(rx) + 0.08;
    for (const sz of [1, -1]) B.box(dark, 2.2, 0.05, 0.05, rx, ry + 0.04, sz * 0.62, 0.02);
    for (const x of [rx + 0.6, rx - 0.6]) B.box(dark, 0.08, 0.05, 1.3, x, ry + 0.08, 0, 0.02);
    B.add(new THREE.MeshPhysicalMaterial({ color: '#eef1f5', roughness: 0.3, clearcoat: 0.9 }), new RoundedBoxGeometry(1.95, 0.38, 0.9, 5, 0.18), [rx, ry + 0.31, 0]);
    B.box(dark, 1.97, 0.03, 0.92, rx, ry + 0.28, 0);
  }
  // 실내: 바닥 · 의자 · 가족(앞 둘 · 뒤 아이 둘). 왼쪽(−z)이 운전석
  const fx = (sp.cowl + sp.roofF) / 2 - 0.62, rx2 = fx - (suv ? 0.98 : 0.84), by = yb(fx);
  B.box(seat, 2.6, 0.08, W * 1.6, sp.mid, by - 0.24, 0);
  const SKIN = new THREE.MeshStandardMaterial({ color: '#f6cfa8', roughness: 0.8 });
  const person = (x, z, k, hair, shirt) => {
    B.add(SKIN, new THREE.SphereGeometry(0.15 * k, 16, 12), [x, by + 0.3 * k, z]);
    B.add(new THREE.MeshStandardMaterial({ color: hair, roughness: 0.9 }), new THREE.SphereGeometry(0.158 * k, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), [x - 0.015, by + 0.31 * k, z]);
    B.add(new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.8 }), new RoundedBoxGeometry(0.2 * k, 0.3 * k, 0.34 * k, 3, 0.08), [x, by, z]);
    B.box(seat, 0.1, 0.52, 0.4, x - 0.2, by + 0.04, z, 0.045);
  };
  person(fx, -0.42, 1.0, '#3b2a22', '#4f8fd8'); person(fx, 0.42, 0.97, '#6b3f2a', '#ffd166');
  person(rx2, -0.42, 0.8, '#3b2a22', '#ff7fa8'); person(rx2, 0.42, 0.76, '#5a3a28', '#7cf08a');
  B.into(car);

  // 바퀴 4개(구르게 따로): 타이어는 둥근 단면(도넛 + 옆면)
  const tireM = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.85 }), TW = 0.3;
  const tireG = mergeGeometries([new THREE.TorusGeometry(wr - 0.11, 0.11, 12, 32).toNonIndexed(), new THREE.CylinderGeometry(wr - 0.07, wr - 0.07, TW - 0.06, 28).rotateX(Math.PI / 2).toNonIndexed()].map(g => { g.deleteAttribute('uv'); return g; }));
  tireG.scale(1, 1, TW / 0.22);
  const rim = new Bag();
  rim.add(chrome, new THREE.CylinderGeometry(wr * 0.62, wr * 0.62, TW + 0.01, 24).rotateX(Math.PI / 2));
  rim.add(dark, new THREE.CylinderGeometry(wr * 0.5, wr * 0.5, TW + 0.02, 24).rotateX(Math.PI / 2));
  for (let i = 0; i < 5; i++) rim.box(chrome, wr * 1.04, wr * 0.16, TW + 0.03, 0, 0, 0, 0.02, [0, 0, (i / 5) * Math.PI]);
  rim.add(chrome, new THREE.SphereGeometry(wr * 0.17, 12, 8), [0, 0, 0], [0, 0, 0], [1, 1, (TW / 2 + 0.03) / (wr * 0.17)]);
  const wheels = [];
  for (const x of [ax, -ax]) for (const sz of [1, -1]) {
    const w = new THREE.Group(), t = new THREE.Mesh(tireG, tireM); t.castShadow = true; w.add(t); rim.into(w);
    w.position.set(x, wr, sz * (half(x) - 0.19)); car.add(w); wheels.push(w);
  }
  // 와이퍼 2개: 앞유리 기울기에 맞춘 축 위에서 돈다. 비 기록이면 움직인다
  const wipers = [], tilt = Math.atan2(topF(sp.roofF) - topF(sp.cowl), sp.roofF - sp.cowl);
  for (const z0 of [-0.74, 0.06]) {
    const pivot = new THREE.Group(); pivot.position.set(sp.cowl - 0.04, topF(sp.cowl) + 0.1, z0); pivot.rotation.z = tilt;
    const arm = new THREE.Group(), blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.64), dark); blade.position.set(0, -0.03, 0.32); arm.add(blade);
    pivot.add(arm); car.add(pivot); wipers.push(arm);
  }
  // 밤 전조등 빛줄기(더하기 섞기)
  const beams = new THREE.Group(), beamG = new THREE.ConeGeometry(2.4, 24, 18, 1, true).translate(0, -12, 0).rotateZ(Math.PI / 2);
  const beamM = new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const sz of [-1, 1]) { const b = new THREE.Mesh(beamG, beamM); b.position.set(L - 0.1, yb(xh) - 0.1, sz * half(xh) * 0.76); b.rotation.z = -0.04; beams.add(b); }
  beams.visible = false; car.add(beams);

  const root = new THREE.Group(); car.rotation.y = -Math.PI / 2; root.add(car);
  let wt = 0;
  return {
    root, kind, length: L * 2, width: W * 2, height: topF(sp.mid) + (suv ? 0.5 : 0.05),
    // night 0~1 · wiping = 비 · speed m/s
    update(dt, { speed = 0, night = 0, wiping = false, braking = false } = {}) {
      for (const w of wheels) w.rotation.z -= (speed * dt) / wr;
      head.emissiveIntensity = 0.6 + night * 3.4; tail.emissiveIntensity = (braking ? 3.2 : 0.9) + night * 1.2;
      beams.visible = night > 0.4;
      wt = wiping ? wt + dt : 0;
      const a = wiping ? (0.5 - 0.5 * Math.cos(wt * 5.2)) * 1.25 : 0;
      for (const w of wipers) w.rotation.y = a;
    },
  };
}

// 아이 비행기: 앞이 +z. 우리 차의 1/3쯤
export function makeKidPlane() {
  const g = new THREE.Group(), B = new Bag();
  const red = new THREE.MeshPhysicalMaterial({ color: '#ff5a4e', roughness: 0.3, clearcoat: 1 }), cream = new THREE.MeshPhysicalMaterial({ color: '#fff3d6', roughness: 0.35, clearcoat: 0.8 });
  const blue = new THREE.MeshPhysicalMaterial({ color: '#3f7fe0', roughness: 0.3, clearcoat: 1 }), yel = new THREE.MeshPhysicalMaterial({ color: '#ffd23f', roughness: 0.35, clearcoat: 0.8 });
  const dk = new THREE.MeshStandardMaterial({ color: '#2b3040', roughness: 0.7 }), skin = new THREE.MeshStandardMaterial({ color: '#f6cfa8', roughness: 0.8 });
  B.add(cream, new THREE.CapsuleGeometry(0.36, 1.1, 8, 16), [0, 0, 0], [Math.PI / 2, 0, 0]);
  B.add(red, new THREE.CapsuleGeometry(0.365, 0.3, 8, 16), [0, 0, 0.6], [Math.PI / 2, 0, 0]);
  B.box(red, 2.5, 0.09, 0.62, 0, -0.06, 0.18, 0.04);
  B.add(blue, new RoundedBoxGeometry(0.5, 0.1, 0.63, 2, 0.04), [1.0, -0.06, 0.18]); B.add(blue, new RoundedBoxGeometry(0.5, 0.1, 0.63, 2, 0.04), [-1.0, -0.06, 0.18]);
  B.box(red, 0.95, 0.07, 0.36, 0, 0.06, -0.86, 0.03); B.box(blue, 0.07, 0.5, 0.36, 0, 0.3, -0.86, 0.03);
  B.add(dk, new THREE.CylinderGeometry(0.2, 0.3, 0.16, 16), [0, 0, 1.0], [Math.PI / 2, 0, 0]); B.add(yel, new THREE.ConeGeometry(0.12, 0.22, 12), [0, 0, 1.17], [Math.PI / 2, 0, 0]);
  for (const sx of [-1, 1]) { B.box(dk, 0.05, 0.3, 0.05, sx * 0.32, -0.36, 0.3); B.add(dk, new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14), [sx * 0.32, -0.52, 0.3], [0, 0, Math.PI / 2]); B.add(yel, new THREE.CylinderGeometry(0.07, 0.07, 0.11, 10), [sx * 0.32, -0.52, 0.3], [0, 0, Math.PI / 2]); }
  B.add(skin, new THREE.SphereGeometry(0.2, 14, 10), [0, 0.44, -0.05]); B.add(blue, new THREE.SphereGeometry(0.215, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), [0, 0.46, -0.07]);
  B.box(new THREE.MeshPhysicalMaterial({ color: '#bfe3ff', transparent: true, opacity: 0.45, roughness: 0.05 }), 0.5, 0.26, 0.06, 0, 0.36, 0.26, 0.02, [-0.5, 0, 0]);
  B.into(g);
  const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.02, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3d6', transparent: true, opacity: 0.35, depthWrite: false }));
  prop.position.z = 1.1; g.add(prop);
  return { root: g, update(t) { prop.rotation.z = t * 40; } };
}
