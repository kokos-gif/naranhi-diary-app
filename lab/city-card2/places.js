// 도시 카드 시안의 도시 정의(그림 없는 자료만). 브라우저와 tools 가 같이 읽는다.
//   ll  = 카드에 적는 도시 좌표(시청 부근) · 경로의 도착점
//   th  = 뒷면 지도를 돌리는 각도(도). 길이 카드 대각선에 차도록 도시마다 고른다. 북쪽 화살표가 따라 돈다
//   lon0 · lat0 = 투영 기준점(없으면 출발·도착의 가운데)
//   sea = 뒷면 지도에 적는 바다 이름(내륙이면 null)
export const SEOUL = { ko: '서울', en: 'SEOUL', ll: [126.9780, 37.5665] };

export const PLACES = [
  { id: 'sokcho', no: '001', ko: '속초', en: 'SOKCHO', region: '강원', ll: [128.5918, 38.2070], th: 22, lon0: 127.8, lat0: 37.87, sea: '동해' },
  { id: 'gangneung', no: '002', ko: '강릉', en: 'GANGNEUNG', region: '강원', ll: [128.8761, 37.7519], th: 43, sea: '동해' },
  { id: 'busan', no: '003', ko: '부산', en: 'BUSAN', region: '부산', ll: [129.0750, 35.1798], th: 5, sea: '남해' },
  { id: 'jeonju', no: '004', ko: '전주', en: 'JEONJU', region: '전북', ll: [127.1480, 35.8242], th: 35, sea: '서해' },
  { id: 'gumi', no: '005', ko: '구미', en: 'GUMI', region: '경북', ll: [128.3445, 36.1195], th: 0, sea: null, noMap: true },   // UFO 지키기 판(평택→구미)의 S 보상 카드
  // 도시 4곳 추가(11/12 대표 선택). 뒷면 지도는 아직 받지 않음(외부 요청이라 대표 승인 뒤) → noMap
  { id: 'seoul', no: '006', ko: '서울', en: 'SEOUL', region: '서울', ll: [126.9780, 37.5665], th: 0, sea: null, noMap: true },
  { id: 'jeju', no: '007', ko: '제주', en: 'JEJU', region: '제주', ll: [126.5312, 33.4996], th: 0, sea: '남해', noMap: true },
  { id: 'chuncheon', no: '008', ko: '춘천', en: 'CHUNCHEON', region: '강원', ll: [127.7298, 37.8813], th: 0, sea: null, noMap: true },
  { id: 'andong', no: '009', ko: '안동', en: 'ANDONG', region: '경북', ll: [128.7294, 36.5684], th: 0, sea: null, noMap: true },
  // 관광지(11/11 대표 선택). noMap = 뒷면 경로 · 바탕 지도를 아직 받지 않음(받으면 지우고 th 를 맞춘다)
  { id: 'hwaseong', no: '101', kind: 'spot', ko: '수원화성', en: 'HWASEONG', region: '경기', ll: [127.0119, 37.2871], th: 0, noMap: true },
  { id: 'chuam', no: '102', kind: 'spot', ko: '촛대바위', en: 'CHUAM', region: '강원', ll: [129.1626, 37.4806], th: 0, sea: '동해', noMap: true },
  { id: 'kkotji', no: '103', kind: 'spot', ko: '꽃지해변', en: 'KKOTJI', region: '충남', ll: [126.3353, 36.4964], th: 0, sea: '서해', noMap: true },
  { id: 'gyeongju', no: '104', kind: 'spot', ko: '경주', en: 'GYEONGJU', region: '경북', ll: [129.2190, 35.8347], th: 0, noMap: true },
  { id: 'geoje', no: '105', kind: 'spot', ko: '거제', en: 'GEOJE', region: '경남', ll: [128.6627, 34.7445], th: 0, sea: '남해', noMap: true },
  { id: 'yeosu', no: '106', kind: 'spot', ko: '여수', en: 'YEOSU', region: '전남', ll: [127.7393, 34.7337], th: 0, sea: '남해', noMap: true },
  { id: 'boseong', no: '107', kind: 'spot', ko: '보성', en: 'BOSEONG', region: '전남', ll: [127.0818, 34.7147], th: 0, noMap: true },
];

export const byId = id => PLACES.find(p => p.id === id);
