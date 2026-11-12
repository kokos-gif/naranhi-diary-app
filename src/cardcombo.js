// 카드 조합 기술 (2026-11-11 대표: "카드가 앞에 있고 그게 조합되면서 기술이 써지는 게 핵심") — 공룡 놀이(v2)와 UFO 놀이(ufo)가 같이 쓴다.
// 손패(hand: [{ id, kind, grade, used }])에서 조합을 찾아 쓸 카드를 고르기만 한다(판 상태는 바꾸지 않는다). 난수 없음.
//   방어막 = 서로 다른 종 1장씩 3장 → 3초 동안 우리 차가 받는 피해를 막는다
//   세 갈래 = 같은 등급 3장 → 5초 동안 방울이 세 갈래로 나간다
// keepKind = 기술 1 · 2(차 고치기 · 소나기)에 쓰는 종(공룡 = 랩터, UFO = 정찰선). 다른 카드로 조합이 되면 그 종은 아낀다.
export const GORD = { C: 0, B: 1, A: 2 };
const live = hand => hand.filter(c => !c.used);
const cheap = (a, b) => GORD[a.grade] - GORD[b.grade] || a.id - b.id;   // 낮은 등급 · 먼저 모은 카드부터 쓴다(A 홀로 카드는 아낀다)

export function pickShield(hand, keepKind) {
  const by = {}; for (const c of live(hand)) (by[c.kind] ??= []).push(c);
  const kinds = Object.keys(by).sort((a, b) => (a === keepKind) - (b === keepKind) || by[b].length - by[a].length || (a < b ? -1 : 1));
  if (kinds.length < 3) return { have: kinds.length, need: 3, cards: null };
  return { have: 3, need: 3, cards: kinds.slice(0, 3).map(k => by[k].sort(cheap)[0]) };
}

export function pickTriple(hand, keepKind) {
  let best = 0;
  for (const g of ['C', 'B', 'A']) {   // 흔한 등급부터 찾는다
    const cs = live(hand).filter(c => c.grade === g).sort((a, b) => (a.kind === keepKind) - (b.kind === keepKind) || a.id - b.id);
    best = Math.max(best, cs.length);
    if (cs.length >= 3) return { have: 3, need: 3, cards: cs.slice(0, 3), grade: g };
  }
  return { have: best, need: 3, cards: null };
}
