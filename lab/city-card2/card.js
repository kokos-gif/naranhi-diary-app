// 도시 카드 시안(속초 5종): 3D 카드 · 빛 반사 · 등급 · 확대/뒤집기.
// 그림은 draw.js · draw-more.js 가 캔버스에 그린다. 한 디자인을 두 번 그린다:
//   color = 인쇄된 색 / mask = 빛 반사 지도 (R 박이 올라갈 자리 · G 강조·반짝이 · B 색 위에 얹는 빛)
// 등급: C = 인쇄만(무광) · B = R 자리에 금속 박 · A = 홀로그램 + 무지개빛 + 반짝이 + 스스로 지나가는 빛줄기
import * as THREE from '../../vendor/three.module.js';
import { H, TAU, setMode, setGradeLetter, drawWave } from './draw.js';
import { drawGlass, drawBlue } from './draw-more.js';
import { drawNightCity, drawTicketCity } from './draw-city.js';
import { makeRouteBack, makePendingBack } from './back.js';
import { CITIES } from './cities.js';
import { demoLegs, journeyOf } from './trip.js';

const GRADE_N = { C: 1, B: 2, A: 3 };

// ───────────────────────── 빛 반사 셰이더 ─────────────────────────
const VERT = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() {
  vUv = uv;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vP = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
precision highp float;
uniform sampler2D uColor; uniform sampler2D uMask; uniform sampler2D uOther;
uniform float uTime; uniform float uGrade; uniform float uFx; uniform float uClear; uniform float uKeep;
uniform vec3 uMetal;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
vec3 pal(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(-vP);
  float nv = max(dot(n, v), 0.0);
  vec2 tilt = reflect(-v, n).xy;                    // 정면이면 0, 기울수록 커진다
  vec4 c0 = texture2D(uColor, vUv);
  float cov = mix(1.0, c0.a, uClear);               // 인쇄가 덮은 정도(반투명 카드만 1 미만)
  vec3 base = c0.rgb / max(cov, 0.2);
  vec3 m = texture2D(uMask, vUv).rgb;
  float gB = (uGrade > 0.5 && uGrade < 1.5) ? 1.0 : 0.0;
  float gA = uGrade > 1.5 ? 1.0 : 0.0;

  // 기울기를 따라 카드를 가로지르는 빛 띠
  float d = vUv.x * 0.85 + vUv.y * 0.35 - 0.6 - tilt.x * 1.5 + tilt.y * 0.6;
  float band = exp(-d * d * 14.0);
  float band2 = exp(-pow(d + 0.55, 2.0) * 40.0) * 0.5;
  // A: 가만히 있어도 스스로 지나가는 빛줄기
  float sw = fract(uTime * 0.16) * 3.0 - 1.0;
  float sweep = exp(-pow(vUv.x * 0.8 + vUv.y * 0.45 - sw, 2.0) * 55.0) * gA;

  // 홀로그램 무늬: 0 흐르는 무지개 띠 · 1 기름막 · 2 프리즘 조각
  float ph; float facet = 1.0;
  if (uFx < 0.5) {
    ph = vUv.y * 1.5 + fbm(vUv * 2.4 + tilt * 0.5 + uTime * 0.03) * 1.1 + tilt.y * 2.0 + tilt.x * 1.3;
  } else if (uFx < 1.5) {
    vec2 q = vUv * 2.6 + tilt * 0.35;
    float w = fbm(q + vec2(fbm(q + 3.1), fbm(q + 7.7)) * 1.4 + uTime * 0.02);
    ph = w * 3.2 + tilt.x * 1.7 + tilt.y * 1.2;
  } else {
    vec2 g = vUv * vec2(15.0, 21.0); vec2 id = floor(g); vec2 f = fract(g);
    float flip = mod(id.x + id.y, 2.0);
    float tri = flip < 0.5 ? step(1.0, f.x + f.y) : step(f.x, f.y);
    float h = hash(id * 1.7 + tri * 13.1 + 0.5);
    float a = h * 6.28318;
    float al = dot(vec2(cos(a), sin(a)), tilt);
    ph = h * 0.9 + al * 2.4 + tilt.x * 0.8 + vUv.y * 0.25;
    facet = clamp(0.72 + 0.5 * hash(id + tri * 5.3 + 2.0) + 0.5 * al, 0.62, 1.3);
  }
  ph += uTime * 0.04 * gA;
  vec3 rb = pal(ph);
  vec3 pearl = mix(vec3(1.0), rb, 0.5);

  // 홀로그램 박
  float lit = 0.50 + 0.30 * m.g + 0.8 * band + 0.45 * band2 + 0.9 * sweep;
  vec3 holo = mix(vec3(0.82, 0.86, 0.94), 0.45 + 0.55 * rb, 0.72) * lit * facet;
  holo = mix(holo, pearl, pow(band, 2.2) * 0.7);

  // 금속 박(잔주름이 기울기에 따라 번쩍인다). 색은 카드마다: 금 또는 푸른 박
  float cr = fbm(vUv * vec2(38.0, 53.0));
  float crk = pow(max(0.0, sin(cr * 22.0 + tilt.x * 9.0 + tilt.y * 6.0)), 3.0);
  float gl = 0.30 + 0.22 * m.g + 0.85 * band + 0.45 * band2 + 0.30 * crk + (cr - 0.5) * 0.25 + 0.6 * sweep;
  vec3 metal = mix(uMetal * 0.36, mix(uMetal, vec3(1.0), 0.42), clamp(gl, 0.0, 1.0)) + pow(band, 3.0) * mix(uMetal, vec3(1.0), 0.6) * 0.5;

  // uKeep 카드는 A 등급에서도 금속 박을 지키고, 강조 자리(G)만 홀로그램이 된다
  float holoAmt = m.r * gA * mix(1.0, m.g, uKeep);
  float metalAmt = m.r * (gB + gA * uKeep * (1.0 - m.g));
  float foilAmt = max(holoAmt, metalAmt);
  vec3 col = base;
  col = mix(col, metal, metalAmt);
  col = mix(col, holo, holoAmt);

  // A: 인쇄 색 위에 얹는 무지개빛 + 카드 전체를 덮는 얇은 막
  float sheen = 0.22 + 0.78 * (band + band2) + sweep;
  vec3 tintA = base * (0.92 + 0.16 * pal(ph * 1.6 + 0.3)) + (pearl - 0.70) * 0.42 * sheen * facet + band * 0.07;
  col = mix(col, tintA, m.b * (1.0 - foilAmt) * gA);
  col += (pearl - 0.72) * 0.14 * sheen * (1.0 - foilAmt) * (1.0 - m.b) * gA;

  // A: 반짝이(강조 자리는 촘촘히, 나머지는 드문드문)
  vec2 g2 = vUv * vec2(64.0, 90.0);
  vec2 id2 = floor(g2); vec2 f2 = fract(g2) - 0.5;
  float h1 = hash(id2), h2 = hash(id2 + 17.3);
  float a2 = h1 * 6.28318;
  float al2 = dot(vec2(cos(a2), sin(a2)), tilt * 3.0 + vec2(0.2, 0.1));
  float tw = pow(max(0.0, sin(al2 * 9.0 + h2 * 6.28318 + uTime * 0.6)), 18.0);
  float dotv = smoothstep(0.34, 0.04, length(f2 + (vec2(h2, h1) - 0.5) * 0.5));
  float sparse = step(0.93, h1) * 0.5;
  col += (m.g + sparse * (1.0 - m.g)) * tw * dotv * (0.55 + 0.6 * pearl) * 1.5 * gA;

  // 겉면 광택: C 는 무광 종이라 없음
  col += band * 0.05 * gB + (band * 0.07 + sweep * 0.12) * gA + pow(1.0 - nv, 3.0) * (0.03 + 0.05 * uGrade);

  // 반투명 카드의 몸: 뿌연 판 + 반대쪽 인쇄가 뒤집혀 비친다
  float other = texture2D(uOther, vec2(1.0 - vUv.x, vUv.y)).a * uClear;
  float fr = pow(1.0 - nv, 2.0);
  vec3 body = vec3(0.80, 0.85, 0.93) * (0.50 + 0.5 * band + 0.3 * fr + 0.3 * sweep) + (vnoise(vUv * vec2(260.0, 364.0)) - 0.5) * 0.06;
  body = mix(body, vec3(0.94, 0.96, 1.0), other * 0.32);
  float bodyA = 0.22 + 0.32 * band + 0.35 * fr + other * 0.2 + 0.2 * sweep;
  col = mix(body, col, cov);
  gl_FragColor = vec4(col, mix(1.0, mix(bodyA, 1.0, cov), uClear));
}`;

// 카드 뒤의 빛무리(등급이 오를수록 강하다)
const HALO_FRAG = /* glsl */`
precision highp float;
uniform float uTime; uniform float uGrade; uniform vec3 uMetal;
varying vec2 vUv;
vec3 pal(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
void main() {
  vec2 p = (vUv - 0.5) * vec2(2.6, 3.1);
  vec2 q = abs(p) - vec2(0.5, 0.7);
  float dist = length(max(q, 0.0));
  float g = exp(-dist * 9.0) * (max(q.x, q.y) > 0.0 ? 1.0 : 0.3);
  float gB = (uGrade > 0.5 && uGrade < 1.5) ? 1.0 : 0.0;
  float gA = uGrade > 1.5 ? 1.0 : 0.0;
  vec3 rainbow = mix(pal(atan(p.y, p.x) / 6.28318 + uTime * 0.1), vec3(1.0), 0.35);
  vec3 col = uMetal * 0.16 * gB + rainbow * (0.30 + 0.06 * sin(uTime * 1.7)) * gA;
  gl_FragColor = vec4(col * g, 0.0);                 // 알파 0 + 더하기 섞기: 바탕을 가리지 않고 빛만 얹는다
}`;
const HALO_VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ───────────────────────── 카드 모양 ─────────────────────────
const CW = 1, CH = 1.4, THICK = 0.012;
const notchAt = py => ({ y: CH / 2 - CH * (py / H), r: 0.03 });
// notch = 양옆 절취 홈, scallop = 아래 가장자리를 톱니로 실제로 파낸다
function cardShape({ notch, scallop }) {
  const r = 0.055, x0 = -CW / 2, x1 = CW / 2, y0 = -CH / 2, y1 = CH / 2, s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  if (scallop) {
    const count = 15, br = 0.021, pitch = (CW - 2 * r) / count;
    for (let k = 0; k < count; k++) {
      const cx = x0 + r + pitch * (k + 0.5);
      s.lineTo(cx - br, y0); s.absarc(cx, y0, br, Math.PI, 0, true);
    }
  }
  s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  if (notch) { s.lineTo(x1, notch.y - notch.r); s.absarc(x1, notch.y, notch.r, -Math.PI / 2, Math.PI / 2, true); }
  s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  if (notch) { s.lineTo(x0, notch.y + notch.r); s.absarc(x0, notch.y, notch.r, Math.PI / 2, -Math.PI / 2, true); }
  s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
const uTime = { value: 0 }, uGrade = { value: 0 };

function tex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function paint(mat, fn) {
  setMode('color'); const a = fn();
  setMode('mask'); const b = fn();
  setMode('color');
  mat.uniforms.uColor.value?.dispose(); mat.uniforms.uMask.value?.dispose();
  mat.uniforms.uColor.value = tex(a); mat.uniforms.uMask.value = tex(b);
}
function material(fn, def) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: !!def.clear,
    uniforms: {
      uColor: { value: null }, uMask: { value: null }, uOther: { value: null }, uTime, uGrade,
      uFx: { value: def.fx }, uClear: { value: def.clear ? 1 : 0 }, uKeep: { value: def.keep ? 1 : 0 },
      uMetal: { value: new THREE.Color(...def.metal) },
    },
  });
  paint(mat, fn);
  return mat;
}

const GOLD = [1.0, 0.78, 0.30], CYAN = [0.12, 0.72, 0.96];
// 도시마다 두 테마(대표 확정: 01 밤바다 포일 · 02 동해 티켓). 속초는 앞 세션의 시안 03~05 도 함께 둔다
function defsFor(city) {
  const defs = [
    { no: '01', name: '밤바다 포일', note: '검은 무광 바탕 · 선화 · 줄무늬로 풀리는 이름', draw: () => drawNightCity(city), edge: 0x0d0e13, fx: 2, metal: GOLD, back: { paper: '#0d0e13', ink: '#c9cddd', dark: true } },
    { no: '02', name: '동해 티켓', note: '흐르는 색 · 검은 굵은 글자 · 톱니 절취', draw: () => drawTicketCity(city), edge: 0x101014, notch: notchAt(1092), scallop: true, fx: 1, metal: GOLD, back: { paper: '#f6f3ea', ink: '#0a0a0f' } },
  ];
  if (city.id === 'sokcho') defs.push(
    { no: '03', name: '파도 카드', note: '겹겹이 물결 · 남색 그림자 글자 · 톱니 절취', draw: drawWave, edge: 0xf3ead6, notch: notchAt(940), scallop: true, fx: 0, metal: GOLD, back: { paper: '#f3ead6', ink: '#27324a' } },
    { no: '04', name: '유리 포일', note: '반투명 판 · 박 인쇄만 · 세로로 쌓은 글자', draw: drawGlass, edge: 0xdfe6f2, clear: true, fx: 0, metal: GOLD, back: { clear: true, ink: '#ffffff' } },
    { no: '05', name: '푸른 박', note: '회갈색 종이 · 푸른 박 · 격자 아치와 긴 별', draw: drawBlue, edge: 0xcdc6bf, fx: 1, metal: CYAN, keep: true, back: { paper: '#cdc6bf', ink: '#1492c4' } },
  );
  return defs;
}

const labelBox = document.getElementById('labels');
let cards = [];
let city = null;
function makeCard(def, i, routeBack) {
  const shape = cardShape(def);
  const face = new THREE.ShapeGeometry(shape, 24);
  const pos = face.attributes.position, uv = face.attributes.uv;
  for (let k = 0; k < pos.count; k++) uv.setXY(k, pos.getX(k) / CW + 0.5, pos.getY(k) / CH + 0.5);
  const group = new THREE.Group();
  const mat = material(def.draw, def);
  const backFn = routeBack(def.back);
  const backMat = material(backFn, def);
  const front = new THREE.Mesh(face, mat); front.position.z = THICK / 2 + 0.0008;
  const back = new THREE.Mesh(face, backMat); back.rotation.y = Math.PI; back.position.z = -THICK / 2 - 0.0008;
  // 옆면: 반투명 카드는 앞뒤 뚜껑을 숨기고 테두리만 뿌옇게
  const side = new THREE.MeshBasicMaterial({ color: def.edge, transparent: !!def.clear, opacity: def.clear ? 0.5 : 1 });
  const caps = def.clear ? new THREE.MeshBasicMaterial({ visible: false }) : side;
  const core = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false, curveSegments: 24 }), [caps, side]);
  core.position.z = -THICK / 2;
  group.add(core, front, back);
  scene.add(group);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.1), new THREE.ShaderMaterial({
    vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true,
    uniforms: { uTime, uGrade, uMetal: { value: new THREE.Color(...def.metal) } },
  }));
  halo.renderOrder = -1;
  scene.add(halo);
  const el = document.createElement('div');
  el.className = 'label';
  el.innerHTML = `<b><i>${def.no}</i>${def.name}</b><span>${def.note}</span>`;
  labelBox.append(el);
  const cd = { def, mat, backMat, group, halo, el, homeX: 0, homeY: 0, phase: i * 2.1, flip: 0 };
  link(cd);
  return cd;
}
function dropCard(cd) {
  scene.remove(cd.group, cd.halo);
  for (const o of [cd.group, cd.halo]) o.traverse(m => {
    m.geometry?.dispose();
    for (const mt of [].concat(m.material || [])) { mt.uniforms?.uColor?.value?.dispose(); mt.uniforms?.uMask?.value?.dispose(); mt.dispose(); }
  });
  cd.el.remove();
}

// ───────────────────────── 도시 고르기 ─────────────────────────
const cityBox = document.getElementById('city');
for (const [i, ct] of CITIES.entries()) {
  if (ct.kind === 'spot' && CITIES[i - 1]?.kind !== 'spot') { const s = document.createElement('span'); s.className = 'sep'; s.textContent = '관광지'; cityBox.append(s); }
  const b = document.createElement('button');
  b.dataset.id = ct.id; b.innerHTML = `<b>${ct.no}</b>${ct.ko}`;
  cityBox.append(b);
}
cityBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setCity(b.dataset.id); });
let loadTicket = 0;
// 뒷면 종류: road = 도로 자료로 계산한 길(시안), trip = 여정 기록(차량 신호)으로 그린 기록 뒷면(지금은 시연용 가상 기록)
let backMode = new URLSearchParams(location.search).get('back') === 'trip' ? 'trip' : 'road', tripNow = null;
async function setCity(id) {
  const next = CITIES.find(ct => ct.id === id) || CITIES[0], ticket = ++loadTicket;
  // 지도 자료를 아직 받지 않은 곳(noMap)은 뒷면을 "준비 중" 판으로
  const [{ ROUTE }, { BASE }] = next.noMap ? [{ ROUTE: null }, { BASE: null }]
    : await Promise.all([import(`./route-seoul-${next.id}.js`), import(`./basemap-seoul-${next.id}.js`)]);
  if (ticket !== loadTicket) return;
  tripNow = backMode === 'trip' && ROUTE ? journeyOf(demoLegs(next.id, ROUTE, BASE)) : null;
  const routeBack = ROUTE ? makeRouteBack(next, ROUTE, BASE, tripNow) : makePendingBack(next);
  cards.forEach(dropCard);
  city = next;
  cards = defsFor(city).map((def, i) => makeCard(def, i, routeBack));
  for (const b of cityBox.querySelectorAll('button')) b.classList.toggle('on', b.dataset.id === city.id);
  document.getElementById('title').textContent = `${city.ko} 카드 시안 ${cards.length}종`;
  document.title = `도시 카드 시안 — ${city.ko}`;
  try { history.replaceState(null, '', `?city=${city.id}${backMode === 'trip' ? '&back=trip' : ''}`); } catch { /* 주소 바꾸기 실패는 무시 */ }
  focus = -1;
  layout();
}
// 반투명 카드는 반대쪽 인쇄를 비춰 보여야 하므로 서로의 그림을 넘겨 준다
function link(cd) {
  cd.mat.uniforms.uOther.value = cd.backMat.uniforms.uColor.value;
  cd.backMat.uniforms.uOther.value = cd.mat.uniforms.uColor.value;
}

// ───────────────────────── 등급 · 뒤집기 ─────────────────────────
const gradeBox = document.getElementById('grade');
function setGrade(g) {
  setGradeLetter(g);
  uGrade.value = GRADE_N[g] - 1;
  cards.forEach(cd => { paint(cd.mat, cd.def.draw); link(cd); });   // 등급 표시(점 · 별 · 딱지)를 다시 그린다
  for (const b of gradeBox.querySelectorAll('button')) b.classList.toggle('on', b.dataset.g === g);
}
gradeBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setGrade(b.dataset.g); });
let flipped = false;
const flipBtn = document.getElementById('flip');
function setFlip(v) { flipped = v; flipBtn.classList.toggle('on', v); flipBtn.textContent = v ? '앞면 보기' : '뒷면 보기'; }
flipBtn.addEventListener('click', () => setFlip(!flipped));
const srcBtn = document.getElementById('backsrc');
srcBtn.classList.toggle('on', backMode === 'trip');
async function setBackMode(m) {
  backMode = m === 'trip' ? 'trip' : 'road';
  srcBtn.classList.toggle('on', backMode === 'trip');
  await setCity(city.id);
  setFlip(true);
}
srcBtn.addEventListener('click', () => setBackMode(backMode === 'trip' ? 'road' : 'trip'));

// ───────────────────────── 배치 · 움직임 ─────────────────────────
const TAN = Math.tan(THREE.MathUtils.degToRad(15));
const FOCUS_D = 3.5;
let camZ = 5, focus = -1, zoom = 1, frozen = null;
const pointer = { x: 0, y: 0 };
const hint = document.getElementById('hint');
function layout() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const n = cards.length, all = cards.map((_, i) => i);
  const rows = n <= 3 || camera.aspect >= 1.5 ? [all] : [all.slice(0, Math.ceil(n / 2)), all.slice(Math.ceil(n / 2))];
  const GX = 1.26, GY = 1.92;
  rows.forEach((row, r) => row.forEach((ci, k) => {
    cards[ci].homeX = (k - (row.length - 1) / 2) * GX;
    cards[ci].homeY = ((rows.length - 1) / 2 - r) * GY - 0.3;      // 위쪽 단추 두 줄 자리를 비운다
  }));
  const totalW = Math.max(1, ...rows.map(r => r.length)) * GX + 0.1, totalH = rows.length * GY + 1.3;
  camZ = Math.max(totalW / (2 * TAN * camera.aspect), totalH / (2 * TAN));
  camera.position.set(0, 0, camZ);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();          // 첫 그림 전에도 이름표 자리를 계산할 수 있게
  placeLabels();
}
function placeLabels() {
  const v = new THREE.Vector3();
  cards.forEach((cd, i) => {
    if (focus === i) { cd.el.style.left = '50%'; cd.el.style.top = (innerHeight - 62) + 'px'; }
    else {
      v.set(cd.homeX, cd.homeY - 0.79, 0).project(camera);
      cd.el.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px';
      cd.el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
    }
    cd.el.classList.toggle('off', focus >= 0 && (focus !== i || zoom > 1.15));
  });
  document.body.classList.toggle('focus', focus >= 0);      // 크게 볼 때는 도시 줄을 숨긴다(카드 위를 가리지 않게)
  hint.textContent = focus >= 0 ? '휠로 확대 · 마우스로 옮겨 보기 · 다시 누르면 돌아갑니다' : '마우스를 움직이면 기울고, 카드를 누르면 크게 봅니다';
}
addEventListener('resize', layout);
addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; });

const ray = new THREE.Raycaster();
function setFocus(i) { focus = i; zoom = 1; placeLabels(); }
function setZoom(z) { zoom = Math.min(5, Math.max(1, z)); placeLabels(); }
stage.addEventListener('click', e => {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)), camera);
  const hit = cards.findIndex(cd => cd.group.visible && ray.intersectObject(cd.group, true).length);
  setFocus(focus >= 0 ? -1 : hit);
});
stage.addEventListener('wheel', e => { if (focus < 0) return; e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * 0.0016)); }, { passive: false });

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let lastNow = 0;
function frame(now) {
  const t = now / 1000;
  // 프레임 간격에 맞춘 따라가기(화면이 느려도 같은 시간 안에 제자리에 온다)
  const dt = Math.min(1, (now - lastNow) / 1000); lastNow = now;
  const k = 1 - Math.exp(-dt * 9), kf = 1 - Math.exp(-dt * 6);
  uTime.value = t;
  cards.forEach((cd, i) => {
    const g = cd.group, on = focus === i;
    g.visible = focus < 0 || on;
    let tx = cd.homeX, ty = cd.homeY, tz = 0, calm = 1;
    if (on) {
      const dist = FOCUS_D / zoom;                         // 확대 = 카드를 카메라 쪽으로 당긴다
      const panX = Math.max(0, 0.5 - dist * TAN * camera.aspect + 0.04), panY = Math.max(0, 0.7 - dist * TAN + 0.04);
      tx = -pointer.x * panX; ty = pointer.y * panY; tz = camZ - dist;
      calm = 1 / (zoom * zoom);                            // 확대할수록 덜 흔들린다(읽을 수 있게)
    }
    g.position.x += (tx - g.position.x) * k;
    g.position.y += (ty + Math.sin(t * 0.9 + cd.phase) * 0.012 * calm - g.position.y) * k;
    g.position.z += (tz - g.position.z) * k;
    cd.flip += ((flipped ? 1 : 0) - cd.flip) * kf;
    // 한 바퀴: 15초마다 차례로(크게 볼 때는 돌지 않는다)
    const cycle = (t + i * 3) % 15;
    const spin = focus < 0 && cycle < 1.7 ? ease(cycle / 1.7) * TAU : 0;
    const sway = on ? 0.3 * calm : 0.46;
    let yaw = Math.sin(t * 0.75 + cd.phase) * sway + spin + pointer.x * 0.3 * calm;
    let pitch = (Math.sin(t * 0.6 + cd.phase * 1.3) * 0.09 + pointer.y * 0.16) * calm;
    if (frozen) { yaw = frozen.yaw; pitch = frozen.pitch; }
    g.rotation.set(pitch, yaw + cd.flip * Math.PI, 0);
    cd.halo.visible = g.visible && uGrade.value > 0 && !(on && zoom > 1.15);
    cd.halo.position.set(g.position.x, g.position.y, g.position.z - 0.08);
  });
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
layout();
requestAnimationFrame(frame);
setCity(new URLSearchParams(location.search).get('city') || 'sokcho');

// 확인용: 도시 · 자세 고정 · 크게 보기 · 등급 · 뒤집기 · 확대
const screenBox = cd => {
  const a = new THREE.Vector3(cd.homeX - 0.5, cd.homeY + 0.7, 0).project(camera), b = new THREE.Vector3(cd.homeX + 0.5, cd.homeY - 0.7, 0).project(camera);
  const sx = v => (v.x * 0.5 + 0.5) * innerWidth, sy = v => (-v.y * 0.5 + 0.5) * innerHeight;
  return [sx(a), sy(a), sx(b), sy(b)].map(Math.round);
};
window.__cards = { rects: () => cards.map(screenBox), city: setCity, focus: setFocus, grade: setGrade, flip: setFlip, back: setBackMode, trip: () => tripNow, zoom: setZoom, pose: (yaw, pitch = 0) => { frozen = { yaw, pitch }; }, free: () => { frozen = null; } };
