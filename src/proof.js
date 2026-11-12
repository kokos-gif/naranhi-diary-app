// 근거 칩 · 오늘의 자리표 (11/12 대표: "결국 차가 기록한다" — 지도 앱 도장과 갈라서는 화면 표시)
// 근거 칩: 일기 문장마다 그 사실이 어디서 왔는지(차 신호 · 내비 · 지도 대조 · 앱 계산 · 가족 입력)를 붙인다.
//   집 SDK 데이터선정 규칙의 품질 단계(실제 관측 / 내비 예상 / 외부 · 지도 대조 / 앱 추정 / 사용자 입력)를 화면 말로 바꾼 것.
//   근거와 이유: docs/차가-기록한다-차별화-SDK연결-2026-11-12.md
// 자리표(대표 D1 승인 11/12): 좌석 착석(Vehicle Seat 착석 · 안전띠)으로 몇 자리에 나란히 앉았는지만 보인다. 누구인지는 적지 않는다.
//   앱 안 일기에만 쓰고 공유 카드 · 내보내기에는 넣지 않는다. 지금 값은 시연용 가상 값(source.js DEMO_SEATS)이다.
export const SRC = { car: '차 신호', navi: '내비', map: '지도 대조', calc: '앱 계산', family: '가족 입력' };
export const chips = src => [].concat(src ?? []).filter(k => SRC[k]).map(k => `<i class="src src-${k}">${SRC[k]}</i>`).join('');

// 자리 순서 = 운전석 · 조수석 · 뒷줄 왼쪽 · 가운데 · 오른쪽 (왼쪽 운전석 차를 위에서 본 그림, 앞이 오른쪽)
export const seatCount = seats => (Array.isArray(seats) ? seats.filter(Boolean).length : 0);
const SEAT_BOX = [[62, 12, 22, 18], [62, 34, 22, 18], [27, 10, 18, 13], [27, 25.5, 18, 13], [27, 41, 18, 13]];
export function seatsSvg(seats, uid = 'a') {
  if (!Array.isArray(seats) || !seats.length) return '';
  const g = `nrSeat-${uid}`, n = seatCount(seats);
  return `<svg class="seat-map" viewBox="0 0 120 64" role="img" aria-label="가족들이 앉은 자리 ${n}곳 (${seats.length}자리 중)">`
    + `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8fd0"/><stop offset=".35" stop-color="#ffe08a"/><stop offset=".68" stop-color="#8fe9ff"/><stop offset="1" stop-color="#b79bff"/></linearGradient></defs>`
    + '<path class="car" d="M12 6 H86 Q114 8 116 32 Q114 56 86 58 H12 Q4 58 4 50 V14 Q4 6 12 6 Z"/>'
    + '<path class="glass" d="M93 13 Q106 18 107 32 Q106 46 93 51"/>'
    + '<circle class="wheel" cx="89" cy="21" r="4.5"/>'
    + SEAT_BOX.map(([x, y, w, h], i) => `<rect class="seat${seats[i] ? ' on' : ''}" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"${seats[i] ? ` fill="url(#${g})"` : ''}/>`).join('')
    + '</svg>';
}
