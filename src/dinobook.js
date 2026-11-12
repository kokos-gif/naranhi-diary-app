// ★ v2/src/play.js 의 KIND(종류·short 이름)·ART(카드 그림) 와 같이 고칠 것. play.js 는 import 하면 게임이 통째로 실행되므로 표만 옮겨 적었다.
// 누적 공룡 도감: v2 놀이가 끝날 때 v2/src/diary.js 가 쌓는 localStorage['escort-v2-grades'] = { raptorA: 장수, … } 를 읽어 그린다.

export const DINOS = [
  { kind: 'raptor', short: '랩터', art: 'raptor' },
  { kind: 'para', short: '파라', art: 'para' },
  { kind: 'trike', short: '트리케라', art: 'trike' },
  { kind: 'stego', short: '스테고', art: 'stego' },
  { kind: 'trex', short: '티라노', art: 'trex' },
  { kind: 'apato', short: '아파토', art: 'bronto' },   // 아파토는 브론토 그림을 쓴다(v2 와 같음)
];
// 등급: A 금 · B 은 · C 동
export const GRADES = [['A', '금'], ['B', '은'], ['C', '동']];
const KEY = 'escort-v2-grades';

export function loadGrades() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
// 읽기 상태(코덱스 감사 E02): 'none' 없음 · 'ok' 정상 · 'lost' 못 읽음(손상 · 막힘). loadGrades 는 못 읽으면 빈 값을 주므로, "0장"으로 보이지 않게 부르는 쪽이 이것으로 따로 알린다
export function gradesState() {
  try { const s = localStorage.getItem(KEY); if (s == null) return 'none'; const v = JSON.parse(s); return v && typeof v === 'object' ? 'ok' : 'lost'; } catch { return 'lost'; }
}
const count = (grades, key) => Math.max(0, Math.floor(Number(grades[key]) || 0));

// 여정 한 줄에 적을 칸 수: 그 여정에서 받은 카드 가운데 v2 항목('v2:' 로 시작)만 센다
export const v2Slots = cards => cards.filter(c => typeof c === 'string' && c.startsWith('v2:')).length;

export function dinobookHtml(grades = loadGrades()) {
  let total = 0;
  const tiles = DINOS.map(d => {
    const cells = GRADES.map(([g, label]) => {
      const n = count(grades, d.kind + g);
      if (n) total += n;
      return `<span class="dinobook-slot g${g}${n ? ' on' : ''}"><i>${label}</i><b>${n ? `×${n}` : '–'}</b></span>`;
    }).join('');
    const got = GRADES.some(([g]) => count(grades, d.kind + g));
    const pic = d.art ? `<img src="./assets/cards/v2/${d.art}.webp" alt="">` : `<i class="dinobook-letter">${d.short[0]}</i>`;
    return `<div class="dinobook-tile${got ? ' on' : ''}"><div class="dinobook-pic">${pic}</div><b class="dinobook-name">${d.short}</b><div class="dinobook-slots">${cells}</div></div>`;
  }).join('');
  const body = total
    ? `<div class="dinobook-grid">${tiles}</div>`
    : '<p class="dinobook-empty">공룡 놀이에서 카드를 모아 보세요</p>';
  return body;
}
