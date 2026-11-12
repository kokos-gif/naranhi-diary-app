// 손맛 연출 (2026-11-11) — 공룡 놀이(v2)와 UFO 놀이(ufo)가 같이 쓴다. 그림 · 화면 글자만 바꾸고 판 규칙(점수 · 체력 · 시간)에는 쓰지 않는다.
// 화면 흔들림(흔들림 양 → 위치 + 살짝 기울기) · 시야 펀치(순간 넓어졌다 돌아옴) · 번쩍임 · 충격 고리 · 카드가 날아와 들어가기 · 색종이 · 큰 글자.
// 난수를 쓰지 않는다: 흔들림은 여러 사인 합, 퍼지는 방향은 고정 수열. 방사형 빛살은 쓰지 않는다(고리 · 물결 · 반짝이만).
import * as THREE from 'three';

const CSS = `
.jx-layer{position:fixed;inset:0;pointer-events:none;z-index:9;overflow:hidden;contain:strict}
.jx-flash{position:absolute;inset:0;opacity:0}
.jx-card{position:absolute;left:0;top:0;width:4.4rem;height:6.1rem;margin:-3.05rem 0 0 -2.2rem;border-radius:.6rem;will-change:transform,opacity;box-shadow:0 .5rem 1.2rem rgba(0,0,0,.35)}
.jx-card>.hc{width:100%!important;height:100%!important;margin:0!important;animation:none!important;transform:none!important}
.jx-card.g-A{box-shadow:0 0 0 .22rem #ffe14d,0 0 1.8rem .35rem rgba(255,214,64,.9)}
.jx-card.g-B{box-shadow:0 0 0 .18rem #a6ecff,0 0 1.4rem .25rem rgba(120,220,255,.75)}
.jx-dot{position:absolute;left:0;top:0;width:.8rem;height:.8rem;margin:-.4rem 0 0 -.4rem;border-radius:50%;will-change:transform,opacity}
.jx-bit{position:absolute;left:0;top:0;width:.6rem;height:.85rem;margin:-.42rem 0 0 -.3rem;border-radius:.14rem;will-change:transform,opacity}
.jx-word{position:absolute;left:0;top:0;font-weight:900;font-size:min(8vw,4.4rem);color:#fff;white-space:nowrap;text-shadow:0 .3rem 0 rgba(30,24,80,.85),0 0 1.2rem rgba(0,0,0,.35);will-change:transform,opacity}
.jx-word.gold{color:#ffe14d}.jx-word.sky{color:#a6ecff}.jx-word.pink{color:#ff9ab0}
`;
const BITS = ['#ffe14d', '#ff8fb3', '#7cf0ff', '#9dff8a', '#ffb36b', '#c9a6ff', '#ffffff'];

export function makeJuice({ scene, camera }) {
  // ── 화면 층(DOM) ──
  if (!document.getElementById('jx-style')) { const st = document.createElement('style'); st.id = 'jx-style'; st.textContent = CSS; document.head.appendChild(st); }
  const layer = document.createElement('div'); layer.className = 'jx-layer'; document.body.appendChild(layer);
  const flashEl = document.createElement('div'); flashEl.className = 'jx-flash'; layer.appendChild(flashEl);
  const W = () => innerWidth, H = () => innerHeight;
  let seq = 0;   // 고정 수열(난수 대신)
  const swirl = () => { seq = (seq + 1) % 997; return seq; };

  // ── 카메라: 흔들림 + 기울기 + 시야 펀치 ──
  const baseFov = camera.fov; let tt = 0, punchK = 0, fovNow = baseFov;
  // s = 판의 흔들림 양(G.shake). 작은 값은 아주 작게(계속 맞혀도 어지럽지 않게), 큰 값은 확실하게
  function applyCamera(cam, s, dt, look) {
    tt += dt;
    const a = Math.min(1.3, Math.max(0, s)), k = a * a * 1.25 + a * 0.3;
    if (k > 0.0005) {
      const nx = Math.sin(tt * 37.1) * 0.6 + Math.sin(tt * 61.7 + 1.3) * 0.4, ny = Math.sin(tt * 43.3 + 2.1) * 0.6 + Math.sin(tt * 71.9 + 0.7) * 0.4;
      cam.position.x += nx * k; cam.position.y += ny * k * 0.8;
    }
    if (look) cam.lookAt(look);
    if (k > 0.0005) cam.rotateZ((Math.sin(tt * 29.3 + 0.4) * 0.7 + Math.sin(tt * 53.1) * 0.3) * k * 0.05);
    punchK *= Math.exp(-dt * 6.5); if (punchK < 0.002) punchK = 0;
    const f = baseFov * (1 + punchK * 0.07);
    if (Math.abs(f - fovNow) > 0.01) { fovNow = f; cam.fov = f; cam.updateProjectionMatrix(); }
  }
  const punch = k => { punchK = Math.max(punchK, k); };

  // ── 번쩍임(화면 전체 색이 잠깐) ──
  function flash(col = '#ffffff', a = 0.3, ms = 180) {
    flashEl.style.background = col;
    flashEl.animate([{ opacity: a }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
  }

  // ── 충격 고리(3D): 공중 = 화면을 보는 고리, 바닥 = 눕힌 고리. 퍼지면서 옅어진다 ──
  const RING_N = 14, ringGeo = new THREE.RingGeometry(0.86, 1, 48), rings = [];
  for (let i = 0; i < RING_N; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.visible = false; m.renderOrder = 8; m.frustumCulled = false; scene.add(m); rings.push({ m, age: 0, life: 1, r: 1, flat: false, a: 1, on: false });
  }
  let ringI = 0;
  function ring(pos, { col = '#ffffff', r = 2, life = 0.35, flat = false, a = 0.95 } = {}) {
    const g = rings[ringI]; ringI = (ringI + 1) % RING_N;
    g.on = true; g.age = 0; g.life = life; g.r = r; g.flat = flat; g.a = a; g.m.visible = true; g.m.material.color.set(col);
    g.at = typeof pos === 'function' ? pos : null; g.m.position.copy(g.at ? g.at() : pos);   // pos = 자리 또는 자리를 돌려주는 함수(움직이는 차 · 비행기를 따라간다)
  }
  function update(dt) {
    for (const g of rings) {
      if (!g.on) continue; g.age += dt; const u = Math.min(1, g.age / g.life);
      if (u >= 1) { g.on = false; g.m.visible = false; continue; }
      if (g.at) g.m.position.copy(g.at());
      const e = 1 - (1 - u) ** 3; g.m.scale.setScalar(0.25 * g.r + e * g.r);
      if (g.flat) g.m.rotation.set(-Math.PI / 2, 0, 0); else g.m.quaternion.copy(camera.quaternion);
      g.m.material.opacity = g.a * (1 - u) ** 1.4;
    }
  }

  // ── 방어막(기술): 우리 차를 덮는 반구. 둘레가 밝고(보는 각도에 따라) 물결 줄이 위로 흐른다. 막을 때마다 번쩍 ──
  const domeMat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uT: { value: 0 }, uHit: { value: 0 }, uCol: { value: new THREE.Color('#7fe6ff') } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uK; uniform float uT; uniform float uHit; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float rim = pow(1.0 - abs(dot(vN, vV)), 2.0); float band = smoothstep(0.82, 1.0, 0.5 + 0.5 * sin(vY * 18.0 - uT * 5.0)); float a = (0.07 + rim * 0.85 + band * 0.18 * (0.4 + rim) + uHit * 0.5) * uK; gl_FragColor = vec4(uCol * (0.6 + rim + band * 0.6 + uHit), a); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); dome.visible = false; dome.renderOrder = 7; dome.frustumCulled = false; scene.add(dome);
  let domeHit = 0;
  // pos = 차 바닥 자리 · ry = 차 방향 · k = 0~1(켜짐 정도) · dt = 그림 시간
  function shield(pos, ry, k, dt) {
    domeHit = Math.max(0, domeHit - dt * 3); dome.visible = k > 0.01; if (!dome.visible) return;
    dome.position.copy(pos); dome.rotation.set(0, ry, 0); dome.scale.set(2.9, 2.5, 3.9);
    domeMat.uniforms.uK.value = k; domeMat.uniforms.uT.value += dt; domeMat.uniforms.uHit.value = domeHit;
  }
  const shieldHit = () => { domeHit = 1; };

  // ── 세계 자리 → 화면 자리 ──
  const pv = new THREE.Vector3();
  function screenOf(p) { pv.copy(p).project(camera); if (pv.z > 1) return null; return { x: (pv.x * 0.5 + 0.5) * W(), y: (-pv.y * 0.5 + 0.5) * H() }; }

  // ── 반짝이 점 · 색종이 · 큰 글자(DOM) ──
  function dot(x, y, col, delay = 0, dy = 22, ms = 480, size = 1) {
    const d = document.createElement('div'); d.className = 'jx-dot'; d.style.background = col; d.style.boxShadow = `0 0 .6rem ${col}`; layer.appendChild(d);
    const an = d.animate([{ transform: `translate(${x}px,${y}px) scale(${size})`, opacity: 0 }, { transform: `translate(${x}px,${y}px) scale(${size})`, opacity: 1, offset: 0.05 }, { transform: `translate(${x}px,${y + dy}px) scale(.15)`, opacity: 0 }], { duration: ms, delay, fill: 'both', easing: 'ease-out' });
    an.onfinish = () => d.remove();
  }
  function confetti(x, y, n = 18, spread = 150, cols = BITS) {
    for (let i = 0; i < n; i++) {
      const s = swirl(), a = (i / n) * Math.PI * 2 + (s % 7) * 0.13, sp = spread * (0.55 + ((i * 7 + s) % 5) * 0.12), dx = Math.cos(a) * sp, dy = Math.sin(a) * sp * 0.75 - spread * 0.45, rot = ((i * 97 + s) % 360) - 180;
      const b = document.createElement('div'); b.className = 'jx-bit'; b.style.background = cols[(i + s) % cols.length]; layer.appendChild(b);
      const an = b.animate([
        { transform: `translate(${x}px,${y}px) rotate(0deg) scale(.4)`, opacity: 1 },
        { transform: `translate(${x + dx}px,${y + dy}px) rotate(${rot}deg) scale(1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x + dx * 1.15}px,${y + dy + spread * 0.9}px) rotate(${rot * 2.2}deg) scale(.8)`, opacity: 0 },
      ], { duration: 950 + (i % 4) * 90, easing: 'cubic-bezier(.2,.7,.4,1)' });
      an.onfinish = () => b.remove();
    }
  }
  // 큰 글자: 튀어나왔다가 살짝 줄고 위로 사라진다. at = 화면 자리(없으면 가운데 위)
  function word(text, cls = '', at = null, ms = 900) {
    const x = at?.x ?? W() / 2, y = at?.y ?? H() * 0.36;
    const el = document.createElement('div'); el.className = `jx-word ${cls}`; el.textContent = text; layer.appendChild(el);
    const an = el.animate([
      { transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(.3) rotate(-8deg)`, opacity: 0 },
      { transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(1.25) rotate(3deg)`, opacity: 1, offset: 0.18 },
      { transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(1) rotate(0deg)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${x}px,${y - 46}px) translate(-50%,-50%) scale(.95)`, opacity: 0 },
    ], { duration: ms, easing: 'ease-out' });
    an.onfinish = () => el.remove();
  }
  // 화면 글자 툭 튀기(점수 · 카드 수 등)
  function bump(el, k = 1.35) { if (!el) return; el.animate([{ transform: 'scale(1)' }, { transform: `scale(${k})`, offset: 0.35 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }); }

  // ── 카드가 잡은 자리에서 날아와 들어간다: 위로 볼록한 길 · 지나간 자리에 반짝이 · 닿으면 받은 곳이 튀고 반짝 ──
  // from = 세계 자리(Vector3) 또는 화면 자리 {x, y} · to = 닿을 요소 · html = 카드 안 그림 · grade = 'A' | 'B' | 'C' | 'S'
  function flyCard({ from, to, html, grade = 'C', onLand }) {
    const a = from?.isVector3 ? screenOf(from) : from, r = to?.getBoundingClientRect?.();
    if (!a || !r || (!r.width && !r.height)) { onLand?.(); return; }
    const b = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const big = grade === 'A' || grade === 'S' ? 1.55 : grade === 'B' ? 1.3 : 1.12, dur = grade === 'A' || grade === 'S' ? 900 : 700;
    // 위로 볼록한 길(화면 위 끝을 넘지 않게)
    const up = { x: a.x + (b.x - a.x) * 0.12, y: Math.max(70, a.y - 70) }, mid = { x: (a.x + b.x) / 2, y: Math.max(60, Math.min(a.y, b.y) - 70) };
    const el = document.createElement('div'); el.className = `jx-card g-${grade}`; el.innerHTML = html; layer.appendChild(el);
    const an = el.animate([
      { transform: `translate(${a.x}px,${a.y}px) scale(.25) rotate(-30deg)`, opacity: 0 },
      { transform: `translate(${up.x}px,${up.y}px) scale(${big}) rotate(-6deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${mid.x}px,${mid.y}px) scale(${big * 0.85}) rotate(8deg)`, opacity: 1, offset: 0.62 },
      { transform: `translate(${b.x}px,${b.y}px) scale(.3) rotate(0deg)`, opacity: 0.85 },
    ], { duration: dur, easing: 'cubic-bezier(.35,0,.45,1)' });
    // 지나간 자리 반짝이(곡선 위 고정 간격)
    const col = grade === 'A' || grade === 'S' ? '#ffe14d' : grade === 'B' ? '#a6ecff' : '#ffffff', n = grade === 'C' ? 5 : 9;
    for (let i = 1; i <= n; i++) {
      const u = 0.3 + (i / n) * 0.7, w = (u - 0.3) / 0.7, p = u < 0.62 ? lerp2(up, mid, (u - 0.3) / 0.32) : lerp2(mid, b, (u - 0.62) / 0.38);
      dot(p.x + ((i * 13) % 9) - 4, p.y + ((i * 7) % 9) - 4, i % 3 ? col : '#ffffff', dur * u, 26, 460, 1 - w * 0.4);
    }
    an.onfinish = () => {
      el.remove(); bump(to, grade === 'A' || grade === 'S' ? 1.5 : 1.3);
      for (let i = 0; i < (grade === 'C' ? 5 : 10); i++) { const ang = (i / (grade === 'C' ? 5 : 10)) * Math.PI * 2; dot(b.x + Math.cos(ang) * 18, b.y + Math.sin(ang) * 18, i % 2 ? col : '#ffffff', 0, Math.sin(ang) * 22, 420); }
      onLand?.(b);
    };
  }
  const lerp2 = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });

  return { applyCamera, punch, flash, ring, update, shield, shieldHit, screenOf, dot, confetti, word, bump, flyCard, layer };
}
