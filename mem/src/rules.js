// 카드 짝 찾기 규칙(그리기 없음). 같은 씨앗 + 같은 누름 = 같은 판 · 같은 앱 선택 · 같은 점수.
// 난수는 씨앗 난수(src/level.js 의 rngFrom)만 쓴다. Math.random 금지.
import { rngFrom } from '../../src/level.js';

// 3D 카드 16곳(도시 8 + 관광지 8). lab/city-card2 의 DEEP 이름표와 같다
export const POOL = ['sokcho', 'gangneung', 'busan', 'jeonju', 'seoul', 'jeju', 'chuncheon', 'andong',
  'gumi', 'hwaseong', 'chuam', 'kkotji', 'gyeongju', 'geoje', 'yeosu', 'boseong'];

// 판 크기. mem = 앱이 기억하는 최근 카드 수, slip = 아는 짝을 헷갈릴 몫(씨앗 난수로 정함)
// 앱 실력(11/12 모의 판 400판씩 실측): 아이 역할 봇(최근 4장 기억 · 5번에 1번 헷갈림) 승률 보통 64% · 전국 16곳 64%.
//   더 약한 아이(3장 · 30%)는 43% · 52%, 더 강한 아이(6장 · 15%)는 83% · 90%. 처음 값(6장 · 1/6)은 아이 승률 19% 라 낮췄다.
export const MODES = {
  normal: { pairs: 8, cols: 4, name: '보통', sub: '8짝 · 16장', time: '약 2분', mem: 3, slip: 0.3 },
  all: { pairs: 16, cols: 8, name: '전국 16곳', sub: '16짝 · 32장', time: '약 4분', mem: 4, slip: 0.35 },
};

function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// 판 만들기: must = 이번 여행 도착지(있으면 꼭 넣는다 · "오늘의 짝"). 곳마다 낮/밤 한 모습(두 장이 같은 그림)
export function makeGame(seed, modeKey = 'normal', must = null) {
  const mode = MODES[modeKey] ?? MODES.normal, rnd = rngFrom(`mem|${seed}|${modeKey}`);
  const rest = shuffle(POOL.filter(k => k !== must), rnd);
  const kinds = (must && POOL.includes(must) ? [must, ...rest] : rest).slice(0, mode.pairs);
  const night = Object.fromEntries(kinds.map(k => [k, rnd() < 0.5]));
  const cards = shuffle(kinds.flatMap(k => [k, k]), rnd).map((kind, i) => ({ i, kind, up: false, owner: null }));
  return {
    mode, modeKey, seed, must: kinds.includes(must) ? must : null, kinds, night, cards,
    turn: 'kid', open: [], score: { kid: 0, app: 0 }, history: [], flips: 0, turns: 0, streak: 0, done: false,
    appRnd: rngFrom(`mem-app|${seed}|${modeKey}`),
  };
}

export const canFlip = (g, i) => !g.done && g.open.length < 2 && g.cards[i] && !g.cards[i].up && !g.cards[i].owner;

// 한 장 뒤집기. 돌려주는 값: 'first' | 'match' | 'miss' | null(못 뒤집음)
export function flip(g, i) {
  if (!canFlip(g, i)) return null;
  const c = g.cards[i]; c.up = true; g.open.push(i); g.flips++;
  g.history.push({ i, kind: c.kind });
  if (g.open.length === 1) return 'first';
  const [a, b] = g.open.map(n => g.cards[n]);
  if (a.kind === b.kind) {
    a.owner = b.owner = g.turn; g.score[g.turn]++; g.open = []; g.streak++;
    g.done = g.cards.every(x => x.owner);
    return 'match';
  }
  return 'miss';
}
// 틀린 두 장을 덮고 차례를 넘긴다
export function cover(g) {
  for (const n of g.open) g.cards[n].up = false;
  g.open = []; g.streak = 0; g.turns++;
  g.turn = g.turn === 'kid' ? 'app' : 'kid';
}
export const winner = g => (g.score.kid > g.score.app ? 'kid' : g.score.app > g.score.kid ? 'app' : 'tie');
