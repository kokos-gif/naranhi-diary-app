// 휴대폰 배경화면(11/13 대표: "모든 카드들은 실제 핸드폰 바탕화면으로 활용 가능하다").
// 카드 얼굴 그림(캔버스 · 이미지)을 받아 휴대폰 세로 화면(1179×2556 · 19.5:9)에 맞춘 그림을 만든다.
//   바탕 = 같은 카드 그림을 크게 · 흐리게 · 어둡게 깐 색 / 가운데 = 카드 그대로(둥근 모서리 · 그림자) / 아래 = 이름 한 줄.
//   잠금 화면 시계 · 알림이 앉는 위쪽 3할은 비워 둔다. 저장은 사용자가 단추를 눌렀을 때만(내려받기) — 아무것도 밖으로 보내지 않는다.
export const PHONE = Object.freeze({ w: 1179, h: 2556 });
const FONT = 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

export function makeWallpaper(src, { title = '', sub = '' } = {}) {
  const { w, h } = PHONE, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
  const k = Math.max(w / sw, h / sh) * 1.18;
  c.fillStyle = '#05060a'; c.fillRect(0, 0, w, h);
  c.filter = 'blur(56px) saturate(1.25) brightness(0.5)'; c.drawImage(src, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k); c.filter = 'none';
  const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0.4)'); v.addColorStop(0.45, 'rgba(0,0,0,0.05)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  const cw = Math.round(w * 0.8), ch = Math.round(cw * sh / sw), x = Math.round((w - cw) / 2), y = Math.round(h * 0.575 - ch / 2), r = Math.round(cw * 0.05);
  const round = () => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + cw, y, x + cw, y + ch, r); c.arcTo(x + cw, y + ch, x, y + ch, r); c.arcTo(x, y + ch, x, y, r); c.arcTo(x, y, x + cw, y, r); c.closePath(); };
  c.save(); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 90; c.shadowOffsetY = 30; round(); c.fillStyle = '#000'; c.fill(); c.restore();
  c.save(); round(); c.clip(); c.drawImage(src, x, y, cw, ch); c.restore();
  c.save(); round(); c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 3; c.stroke(); c.restore();
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  if (title) { c.font = `800 ${Math.round(w * 0.044)}px ${FONT}`; c.fillStyle = 'rgba(255,255,255,0.92)'; c.fillText(title, w / 2, y + ch + Math.round(w * 0.105)); }
  if (sub) { c.font = `600 ${Math.round(w * 0.026)}px ${FONT}`; c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillText(sub, w / 2, y + ch + Math.round(w * 0.155)); }
  return cv;
}

// PNG를 만드는 동안 저장 단추를 잠근다. Android 시연 앱은 시스템 파일 선택기로 넘긴다.
// true는 저장 요청 접수이며, 네이티브에서 사용자가 취소하거나 저장에 실패할 수 있다.
const pngBlob = cv => new Promise((resolve, reject) => {
  try { cv.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG 생성 실패')), 'image/png'); }
  catch (error) { reject(error); }
});
const pngBase64 = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => {
    const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(reader.result));
    if (match) resolve(match[1]); else reject(new Error('PNG 읽기 실패'));
  };
  reader.onerror = () => reject(reader.error ?? new Error('PNG 읽기 실패'));
  reader.onabort = () => reject(new Error('PNG 읽기 취소'));
  reader.readAsDataURL(blob);
});
export async function saveWallpaper(cv, name, { button = globalThis.document?.getElementById('wall') } = {}) {
  const before = button && { disabled: button.disabled, html: button.innerHTML };
  if (button) { button.disabled = true; button.textContent = '이미지 만드는 중…'; }
  try {
    const blob = await pngBlob(cv), filename = `${name}.png`;
    const bridge = globalThis.NaranhiDemo;
    if (typeof bridge?.savePng === 'function') {
      const base64 = await pngBase64(blob);
      if (bridge.savePng(filename, base64) === false) throw new Error('PNG 저장 요청 거절');
    } else {
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      try { a.href = url; a.download = filename; document.body.append(a); a.click(); }
      finally { a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
    }
    return true;
  } catch (error) {
    console.warn('이미지 저장 요청 실패', error);
    globalThis.alert?.('이미지를 저장하지 못했어요. 다시 눌러 주세요.');
    return false;
  } finally {
    if (button) { button.disabled = before.disabled; button.innerHTML = before.html; }
  }
}
