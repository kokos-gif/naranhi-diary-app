// 홀로그램 빛줄(--nr-x): 손가락 · 포인터가 움직일 때만 위치를 바꾼다(한 장에 한 번, 계속 도는 애니메이션 없음).
// 놀이 화면에는 넣지 않는다(놀이 중 손가락이 계속 움직여 화면 전체를 다시 계산하지 않게).
let raf = 0, x = 30;
const set = () => { raf = 0; document.documentElement.style.setProperty('--nr-x', `${x.toFixed(1)}%`); };
addEventListener('pointermove', e => { x = 12 + (e.clientX / Math.max(1, innerWidth)) * 76; if (!raf) raf = requestAnimationFrame(set); }, { passive: true });
addEventListener('pointerdown', e => { x = 12 + (e.clientX / Math.max(1, innerWidth)) * 76; if (!raf) raf = requestAnimationFrame(set); }, { passive: true });
