// 도시 정의 = 자료(places.js) + 생김새(장면 · 색 · 이름 쓰는 법).
// 같은 테마 틀 안에서 도시마다 장면 · 색 한 벌 · 영문 이름 줄 수 · 띠 그림이 달라진다.
import { PLACES } from './places.js';
import * as A from './art.js';
import * as AS from './art-spots.js';
import * as AC from './art-cities2.js';

const LOOK = {
  sokcho: {
    legacyBack: true,                         // 뒷면 이름표 · 그림 자리는 앞 세션이 손으로 맞춘 것을 그대로 쓴다
    series: 'EAST SEA COLLECTION', fact: 'SEORAK 1,708M', night: A.sokchoNight,
    ticket: { tag: 'E-01', pass: 'EAST SEA PASS*', ring: 'EAST·SEA', font: 'geo', en: ['SOK', 'CHO'], seed: 380,
      grad: ['#ff3f9c', '#ff7b47', '#ffd23f', '#8af2dc', '#1ec9ff', '#3f8bff'], blobs: ['#25d0ff', '#ffe14a', '#ff4fa8', '#27e0d0'] },
  },
  gangneung: {
    series: 'EAST SEA COLLECTION', fact: 'GYEONGPODAE', night: A.gangneungNight, mini: A.gangneungMini,
    ticket: { tag: 'E-02', pass: 'EAST SEA PASS*', ring: 'EAST·SEA', font: 'tall', en: ['GANG', 'NEUNG'], seed: 412,
      grad: ['#6f5bff', '#b678ff', '#ffb0d0', '#ffe7b3', '#6fe0c0', '#139e8f'], blobs: ['#8f7bff', '#ffd1e0', '#5ee0c0', '#1fb59f'] },
  },
  busan: {
    series: 'SOUTH COAST COLLECTION', fact: 'GWANGAN BRIDGE', night: A.busanNight, mini: A.busanMini, band: A.busanBand,
    ticket: { tag: 'S-01', pass: 'SOUTH COAST PASS*', ring: 'SOUTH·COAST', font: 'tall', en: ['BUSAN'], seed: 455,
      grad: ['#ff4d2e', '#ff2f7d', '#c13cff', '#6a4dff', '#2f7bff', '#00c8ff'], blobs: ['#ff6a3d', '#ff3fa0', '#7a5bff', '#00b8ff'] },
  },
  jeonju: {
    series: 'HANOK ROAD COLLECTION', fact: 'HANOK VILLAGE', night: A.jeonjuNight, mini: A.jeonjuMini, band: A.jeonjuBand,
    ticket: { tag: 'H-01', pass: 'HANOK ROAD PASS*', ring: 'HANOK·ROAD', font: 'tall', en: ['JEONJU'], seed: 497,
      grad: ['#ffd23f', '#ffa62e', '#ff6a3d', '#f2a7c3', '#3dbf8a', '#1f7f8f'], blobs: ['#ffe14a', '#ff8a3d', '#4fd39a', '#1f9fa0'] },
  },
  gumi: {
    series: 'NAKDONG RIVER COLLECTION', fact: 'GEUMOSAN 977M', night: AS.gumiNight, band: AS.gumiBand,
    ticket: { tag: 'N-01', pass: 'NAKDONG RIVER PASS*', ring: 'NAKDONG·RIVER', font: 'tall', en: ['GUMI'], seed: 601,
      grad: ['#ff9a8b', '#ff6a88', '#c86dd7', '#7f7fd5', '#86a8e7', '#91eae4'], blobs: ['#ffb199', '#ff5f9e', '#9b7bff', '#7fe0e0'] },
  },
  // ───── 도시 4곳 추가(11/12 대표 선택). 선화는 art-cities2.js
  seoul: {
    series: 'HAN RIVER COLLECTION', fact: 'HAN RIVER', night: AC.seoulNight, band: AC.seoulBand,
    ticket: { tag: 'R-01', pass: 'HAN RIVER PASS*', ring: 'HAN·RIVER', font: 'tall', en: ['SEOUL'], seed: 613,
      grad: ['#ff6f91', '#ff9671', '#ffc75f', '#f9f871', '#7fd8be', '#4b9fff'], blobs: ['#ff7a9a', '#ffb35a', '#5fd0b0', '#5a8fff'] },
  },
  jeju: {
    series: 'ISLAND COLLECTION', fact: 'HALLASAN 1947M', night: AC.jejuNight, band: AC.jejuBand,
    ticket: { tag: 'J-01', pass: 'ISLAND PASS*', ring: 'JEJU·ISLAND', font: 'tall', en: ['JEJU'], seed: 619,
      grad: ['#ffe14a', '#ffd23f', '#9be15d', '#3fd0c0', '#1ec9ff', '#3f8bff'], blobs: ['#fff06a', '#8ad85a', '#2fd4d0', '#3f9bff'] },
  },
  chuncheon: {
    series: 'LAKE ROAD COLLECTION', fact: 'UIAM LAKE', night: AC.chuncheonNight, band: AC.chuncheonBand,
    ticket: { tag: 'L-01', pass: 'LAKE ROAD PASS*', ring: 'LAKE·ROAD', font: 'tall', en: ['CHUN', 'CHEON'], seed: 631,
      grad: ['#a18cd1', '#fbc2eb', '#e0c3fc', '#8ec5fc', '#6fb0e8', '#4a7ad0'], blobs: ['#b39ce0', '#ffc8e8', '#9ad0ff', '#5a8ae0'] },
  },
  andong: {
    series: 'RIVER BEND COLLECTION', fact: 'HAHOE VILLAGE', night: AC.andongNight, band: AC.andongBand,
    ticket: { tag: 'B-01', pass: 'RIVER BEND PASS*', ring: 'RIVER·BEND', font: 'tall', en: ['ANDONG'], seed: 641,
      grad: ['#ff9a40', '#ffc040', '#f6d365', '#d0602a', '#8aa040', '#4a8a8a'], blobs: ['#ffb060', '#ffd860', '#e07a3a', '#7ab060'] },
  },
  // ───── 관광지(11/11): 같은 두 테마 틀에 관광지 장면 · 색 한 벌 · 띠 그림
  hwaseong: {
    series: 'FORTRESS ROAD COLLECTION', fact: 'HWASEONG FORTRESS', night: AS.hwaseongNight, band: AS.hwaseongBand,
    ticket: { tag: 'G-01', pass: 'FORTRESS ROAD PASS*', ring: 'FORTRESS·ROAD', font: 'tall', en: ['HWASEONG'], seed: 521,
      grad: ['#ffe066', '#ffb347', '#ff6f61', '#d65db1', '#845ec2', '#5aa9ff'], blobs: ['#ffd23f', '#ff7a59', '#b45cd6', '#4a8dff'] },
  },
  chuam: {
    series: 'EAST SEA COLLECTION', fact: 'CANDLESTICK ROCK', night: AS.chuamNight, band: AS.chuamBand,
    ticket: { tag: 'E-03', pass: 'EAST SEA PASS*', ring: 'EAST·SEA', font: 'tall', en: ['CHUAM'], seed: 533,
      grad: ['#7a6bff', '#a77bff', '#ff7eb6', '#ffa76b', '#ffe7a6', '#63d8ff'], blobs: ['#8a7cff', '#ff8fc0', '#ffc46b', '#3fd0ff'] },
  },
  kkotji: {
    series: 'WEST COAST COLLECTION', fact: 'HALMI · HALABI ROCKS', night: AS.kkotjiNight, band: AS.kkotjiBand,
    ticket: { tag: 'W-01', pass: 'WEST COAST PASS*', ring: 'WEST·COAST', font: 'tall', en: ['KKOTJI'], seed: 547,
      grad: ['#ffd86f', '#ff9a3c', '#ff5f6d', '#ff8fb1', '#ffc3a0', '#ffe9c7'], blobs: ['#ffb347', '#ff5f6d', '#ff9fc0', '#ffd27a'] },
  },
  gyeongju: {
    series: 'SILLA ROAD COLLECTION', fact: 'CHEOMSEONGDAE', night: AS.gyeongjuNight, band: AS.gyeongjuBand,
    ticket: { tag: 'K-01', pass: 'SILLA ROAD PASS*', ring: 'SILLA·ROAD', font: 'tall', en: ['GYEONGJU'], seed: 559,
      grad: ['#f6d365', '#fda085', '#e0c3fc', '#8ec5fc', '#7de2c3', '#3fc79a'], blobs: ['#f9d976', '#f39f86', '#9ad0ff', '#4fd1a5'] },
  },
  geoje: {
    series: 'SOUTH COAST COLLECTION', fact: 'WINDY HILL', night: AS.geojeNight, band: AS.geojeBand,
    ticket: { tag: 'S-02', pass: 'SOUTH COAST PASS*', ring: 'SOUTH·COAST', font: 'tall', en: ['GEOJE'], seed: 563,
      grad: ['#43e97b', '#38f9d7', '#4facfe', '#8f8fff', '#ffd1ff', '#fff3b0'], blobs: ['#2fe0a0', '#4fb5ff', '#a58bff', '#ffe08a'] },
  },
  yeosu: {
    series: 'SOUTH COAST COLLECTION', fact: 'DOLSAN BRIDGE', night: AS.yeosuNight, band: AS.yeosuBand,
    ticket: { tag: 'S-03', pass: 'SOUTH COAST PASS*', ring: 'SOUTH·COAST', font: 'tall', en: ['YEOSU'], seed: 571,
      grad: ['#ff4fd8', '#b86bff', '#7c94ff', '#38d8ff', '#7cf5c8', '#fff27a'], blobs: ['#ff6be0', '#8a7bff', '#2fd4ff', '#b8ff7a'] },
  },
  boseong: {
    series: 'GREEN TEA COLLECTION', fact: 'GREEN TEA FIELDS', night: AS.boseongNight, band: AS.boseongBand,
    ticket: { tag: 'T-01', pass: 'GREEN TEA PASS*', ring: 'GREEN·TEA', font: 'tall', en: ['BOSEONG'], seed: 587,
      grad: ['#d4fc79', '#96e6a1', '#4fd1a5', '#5fd3c0', '#9be15d', '#f9f586'], blobs: ['#c6ff7a', '#5fe0a0', '#3fd0c0', '#f5f57a'] },
  },
};

export const CITIES = PLACES.map(p => ({ ...p, ...LOOK[p.id] }));
