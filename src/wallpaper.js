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

// 내려받기(파일 이름 = name.png). 브라우저가 막으면 조용히 실패한다(화면은 그대로)
export function saveWallpaper(cv, name) {
  cv.toBlob(b => {
    if (!b) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${name}.png`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
}
