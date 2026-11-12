// UFO 놀이 화면 글자 (2026-11-11): 떠오르는 숫자 · 알림 · 큰 글자 · 경고 화살표 · 체력 흔들림 · 끈적이 얼룩.
// 처음 한 번만 알려 주는 도움말(teach)도 여기 둔다. 규칙(판 상태)은 건드리지 않는다.
import * as THREE from 'three';

export function makeHud({ camera, loc }) {
  const $ = id => document.getElementById(id), v = new THREE.Vector3(), taught = {};
  let toastT = 0, bigT = 0;
  // 세계 자리(우리 차 기준 x, z, 높이 y) 위에 잠깐 떠오르는 글자
  function pop(text, cls, x, z, y = 2.2) {
    const p = loc(x, z, y, v).project(camera); if (p.z > 1) return;
    const el = document.createElement('div'); el.className = `pop ${cls}`; el.textContent = text;
    el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`; el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
    $('pops').appendChild(el); setTimeout(() => el.remove(), 820);
  }
  const toast = (text, ms = 2200) => { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); };
  const big = (text, ms = 1100) => { $('big').textContent = text; clearTimeout(bigT); if (ms) bigT = setTimeout(() => { $('big').textContent = ''; }, ms); };
  const blink = id => { const el = $(id); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); };
  const jolt = () => { const el = $('hpBox'); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); };
  const teach = (key, text, ms = 3000) => { if (!taught[key]) { taught[key] = true; toast(text, ms); } };
  const hurtFlash = () => { $('hurt').classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => $('hurt').classList.remove('on'))); };
  // 끈적이가 화면(앞 유리)에 묻는다. 자리는 셈으로 정한다(난수 없음)
  const splat = (a, b) => {
    const s = document.createElement('div'); s.className = 'splat'; const w = 90 + ((a * 37) % 80);
    s.style.cssText = `width:${w}px;height:${w * 0.8}px;left:${20 + ((b * 53 + a * 17) % 60)}%;top:${25 + ((a * 29) % 40)}%`;
    $('mud').appendChild(s); setTimeout(() => s.remove(), 2600);
  };
  return { $, pop, toast, big, blink, jolt, teach, hurtFlash, splat };
}
