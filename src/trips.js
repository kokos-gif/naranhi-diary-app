// 공개 기록 목록(11/12 코덱스 C1): 첫 화면 · 지도 · 앨범이 이 한 곳의 목록을 같이 읽는다.
// A2 · B2(평택 → 대전, 미완성 2구간)는 개발 확인(?qa)에서만 보인다 — 방문 완료 · 일기 연결 · 옛 놀이 진입으로 새지 않게.
export const PUBLIC_IDS = ['G1', 'C1', 'A1'];   // 최신 날짜 순. G1 = 서울 → 강릉 시연 여정(완성 카드와 같은 기록) · C1 = 평택 → 구미(11/12 대표: 서울 → 평택 두 장 대신)
export const QA_IDS = ['G1', 'C1', 'A1', 'A2', 'B1', 'B2'];   // B1(서울 → 평택 밤 · 충전)은 개발 확인에서만
export const isQA = (search = globalThis.location?.search ?? '') => new URLSearchParams(search).has('qa');
export const tripIds = (qa = isQA()) => (qa ? QA_IDS : PUBLIC_IDS).slice();
