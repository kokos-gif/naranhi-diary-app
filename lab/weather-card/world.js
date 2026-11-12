// 날씨 카드 한 장의 안쪽: 판을 깊이 순서로 쌓고, 눈 · 빛 먼지 점 구름, 유리 면 인쇄(홀로그램), 유리 빛 띠를 붙인다.
// 판 쌓기 · 홀로그램 · 빛 띠는 도시 3D 카드(lab/city-card2/deep-world.js makeWorld)와 같은 원리다(원본은 고치지 않음).
import { rngFrom } from '../city-card2/draw.js';
import { sceneSpecs } from './scene.js';
import { glassPrint } from './print.js';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// 홀로그램: 흰 자리일수록 무지개가 얹히고, 카드를 기울이면 색이 흐른다(줄 모양 빛도 같이 미끄러진다)
const HOLO = `
uniform sampler2D map; uniform sampler2D mask; uniform vec2 tilt; uniform float time;
varying vec2 vUv;
vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main() {
  vec4 c = texture2D(map, vUv);
  float m = texture2D(mask, vUv).r;
  float h = vUv.x * 0.8 + vUv.y * 0.55 + tilt.x * 0.9 - tilt.y * 0.6 + time * 0.015;
  vec3 holo = mix(vec3(1.0), hue(h), 0.62);
  float band = 0.5 + 0.5 * sin((vUv.x * 1.4 - vUv.y) * 10.0 + tilt.x * 7.0);
  vec3 lit = c.rgb * holo * (0.8 + 0.55 * band);
  gl_FragColor = vec4(mix(c.rgb, lit, m), c.a);
}`;

// 눈송이 · 빛 알갱이 모양: soft = 둥근 번짐, clump = 함박눈(작은 송이가 뭉친 모양)
function spriteCanvas(kind) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d');
  const soft = (cx, cy, r, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.45, `rgba(255,255,255,${a * 0.75})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); };
  if (kind === 'clump') { soft(32, 32, 24, 0.95); soft(24, 37, 13, 0.5); soft(41, 27, 12, 0.45); soft(36, 40, 10, 0.35); }   // 살짝 일그러진 솜송이
  else if (kind === 'bokeh') soft(32, 32, 30, 0.5);                          // 눈앞의 송이: 초점 밖 빛 번짐
  else soft(32, 32, 30, 1);
  return cv;
}

// specs · print 을 넘기면 다른 카드(맛집 카드 등)도 같은 무대로 그린다(없으면 날씨 카드)
export function makeWorld({ THREE, addLayer, inner, DCAM, WIN_W, WIN_H, specs = sceneSpecs, print = glassPrint }) {
  // 점 구름(눈 · 빛 알갱이): 깊이마다 원근 배율 k 만큼 넓게 뿌리고, 위에서 아래로 떨어져 바닥에 닿으면 위로 돌아간다
  function points(card, s, rnd) {
    const { n, d0, d1, size, v, sway } = s, pos = new Float32Array(n * 3), base = new Float32Array(n * 4);
    for (let j = 0; j < n; j++) {
      const d = d0 + rnd() * (d1 - d0), k = (DCAM + d) / DCAM, x = (rnd() - 0.5) * 2.6 * k, y = (rnd() * 2 - 1) * 0.95 * k;
      pos.set([x, y, -d], j * 3); base.set([y, (v[0] + rnd() * (v[1] - v[0])) * k, rnd() * Math.PI * 2, x], j * 4);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = inner(new THREE.PointsMaterial({ size, map: new THREE.CanvasTexture(spriteCanvas(s.sprite)), color: s.color, transparent: true, opacity: s.opacity,
      blending: s.add ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true }), card.ref);
    const pts = new THREE.Points(geo, mat); pts.renderOrder = 10 + card.inner.length; pts.frustumCulled = false;
    card.group.add(pts); card.inner.push(mat);
    return t => {
      for (let j = 0; j < n; j++) {
        const k = (DCAM - pos[j * 3 + 2]) / DCAM, lo = -0.95 * k, span = 1.9 * k, y = base[j * 4] - base[j * 4 + 1] * t;
        pos[j * 3 + 1] = lo + ((((y - lo) % span) + span) % span);
        pos[j * 3] = base[j * 4 + 3] + Math.sin(t * 0.7 + base[j * 4 + 2]) * sway * k;
      }
      geo.attributes.position.needsUpdate = true;
    };
  }

  return function buildWorld(card, P) {
    const rnd = rngFrom(P.seed), ticks = [];
    for (const s of specs(P, rnd).sort((a, b) => b.d - a.d)) {          // 먼 것부터 쌓는다(같은 깊이는 적은 순서)
      if (s.points) { ticks.push(points(card, s, rnd)); continue; }
      const m = addLayer(card, s.d, s.ext, s.ppu, s.draw, s);
      if (s.tick) ticks.push((t, i) => s.tick(m, t, i));
    }

    // ── 유리 면 인쇄(홀로그램)
    const ppu = 900, d = 0.03, k = (DCAM + d) / DCAM, x0 = -WIN_W / 2, y1 = WIN_H / 2;
    const paint = mask => {
      const cv = document.createElement('canvas'); cv.width = Math.round(WIN_W * ppu); cv.height = Math.round(WIN_H * ppu);
      const ctx = cv.getContext('2d'); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      print(ctx, x => (x - x0) * ppu, y => (y1 - y) * ppu, v => v * ppu, P, mask);
      const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t;
    };
    const gm = inner(new THREE.ShaderMaterial({ uniforms: { map: { value: paint(false) }, mask: { value: paint(true) }, tilt: { value: new THREE.Vector2() }, time: { value: 0 } },
      vertexShader: VERT, fragmentShader: HOLO, transparent: true }), card.ref);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(WIN_W * k, WIN_H * k), gm); glass.position.z = -d; glass.renderOrder = 50;
    card.group.add(glass); card.inner.push(gm);

    // ── 유리의 빛 띠(기울기에 따라 미끄러진다)
    const sheen = addLayer(card, 0.004, [-1.5, 1.5, -0.7, 0.7], 160, (ctx, X, Y, S) => {
      ctx.translate(X(0), Y(0)); ctx.rotate(-0.42);
      for (const [dx2, w, cols] of [[0, 0.34, ['rgba(255,120,200,0.06)', 'rgba(255,255,255,0.1)', 'rgba(120,220,255,0.06)']], [0.55, 0.12, ['rgba(255,255,255,0.03)', 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.03)']]]) {
        const lg = ctx.createLinearGradient(S(dx2 - w), 0, S(dx2 + w), 0);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.3, cols[0]); lg.addColorStop(0.5, cols[1]); lg.addColorStop(0.7, cols[2]); lg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lg; ctx.fillRect(S(dx2 - w), -S(2), S(w * 2), S(4));
      }
    }, { add: true });
    sheen.renderOrder = 51;

    card.tick = (t, i) => {
      for (const f of ticks) f(t, i);
      sheen.position.x = -Math.sin(card.ry) * 1.3;
      gm.uniforms.tilt.value.set(Math.sin(card.ry), card.rx); gm.uniforms.time.value = t;
    };
  };
}
