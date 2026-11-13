// 앱 차례: 뒤집혀 보인 카드만 안다(덮인 카드를 몰래 보지 않는다). 최근 mode.mem 장만 기억하고, 아는 짝도 mode.slip 몫은 헷갈린다.
// 고르는 것과 헷갈리는 것은 모두 판의 씨앗 난수(g.appRnd)로 정한다 → 같은 판 + 같은 아이 누름 = 같은 앱 선택.

function memory(g) {                                                        // 최근에 본 카드(아직 짝이 안 난 것만, 같은 자리는 한 번)
  const seen = new Map();
  for (let k = g.history.length - 1; k >= 0 && seen.size < g.mode.mem; k--) {
    const h = g.history[k];
    if (!seen.has(h.i)) seen.set(h.i, h.kind);
  }
  for (const i of [...seen.keys()]) if (g.cards[i].owner) seen.delete(i);
  return seen;
}
const pickOne = (list, rnd) => list[Math.floor(rnd() * list.length)];
const unknownCards = (g, mem, except = -1) => g.cards.filter(c => !c.owner && !c.up && c.i !== except && !mem.has(c.i)).map(c => c.i);
const anyCards = (g, except = -1) => g.cards.filter(c => !c.owner && !c.up && c.i !== except).map(c => c.i);

// 첫 장. 돌려주는 값: { i, why: 'pair' | 'new' | 'any' }
export function appFirst(g) {
  const mem = memory(g), rnd = g.appRnd, byKind = new Map();
  for (const [i, kind] of mem) byKind.set(kind, [...(byKind.get(kind) ?? []), i]);
  const pair = [...byKind.values()].find(v => v.length >= 2);
  const slip = rnd() < g.mode.slip;
  if (pair && !slip) return { i: pair[0], why: 'pair' };
  const fresh = unknownCards(g, mem);
  if (fresh.length) return { i: pickOne(fresh, rnd), why: 'new' };
  return { i: pickOne(anyCards(g), rnd), why: 'any' };
}
// 둘째 장(첫 장이 뒤집힌 뒤). 돌려주는 값: { i, why: 'recall' | 'slip' | 'new' | 'any' }
export function appSecond(g, first) {
  const mem = memory(g), rnd = g.appRnd, kind = g.cards[first].kind;
  const known = [...mem].find(([i, k]) => k === kind && i !== first);
  const slip = rnd() < g.mode.slip;
  if (known && !slip) return { i: known[0], why: 'recall' };
  const fresh = unknownCards(g, mem, first).filter(i => !(known && i === known[0]));
  if (fresh.length) return { i: pickOne(fresh, rnd), why: known ? 'slip' : 'new' };
  const any = anyCards(g, first).filter(i => !(known && slip && i === known[0]));
  return { i: pickOne(any.length ? any : anyCards(g, first), rnd), why: 'any' };
}
