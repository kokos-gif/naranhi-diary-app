// 앱 이름 자리(11/12 대표: "로고는 만드는 중이니 바꿔 끼울 수 있게 · 지금은 글자로").
// 로고 그림(투명 배경 PNG)이 준비되면 assets/brand/ 에 넣고 아래 LOGO 에 경로만 적는다 → data-brand 가 붙은 모든 이름 자리가 그림으로 바뀐다.
// 그림을 못 읽으면 글자를 그대로 둔다(빈 자리 · 깨진 그림이 보이지 않게).
export const LOGO = null;   // 예: 'assets/brand/logo.png' (앱 뿌리 기준)
export function applyBrand(base = './') {
  if (!LOGO) return;
  for (const el of document.querySelectorAll('[data-brand]')) {
    const img = new Image();
    img.alt = '나란히 다이어리'; img.className = 'brand-logo'; img.decoding = 'async';
    img.onload = () => el.replaceChildren(img);
    img.src = base + LOGO;
  }
}
