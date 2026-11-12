// 결정성 검사: 같은 기록을 두 번 넣으면 같은 판·같은 카드가 나오는가. 기록이 다르면 판·카드가 달라지는가.
// 사용: node tools/check-determinism.mjs
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { normalize } from '../src/source.js';
import { buildLevel } from '../src/level.js';
import { issue, possible } from '../src/cards.js';
import { memoryCard } from '../src/memory.js';
import { journalOf, journalSvg } from '../src/journal.js';

const load = async id => normalize(id, JSON.parse(await readFile(new URL(`../data/drive-log-${id}.json`, import.meta.url), 'utf8')));
const r4 = v => Math.round(v * 1e4) / 1e4;

// 판 요약: 함수(도로·아빠 차 차선)는 일정 간격으로 찍어서 넣는다
function digest(lv) {
  const road = [], lane = [];
  for (let s = 0; s <= lv.L; s += 50) { const c = lv.course.sample(s); road.push(r4(c.x), r4(c.z)); lane.push(r4(lv.dad(s))); }
  const pick = ({ log, course, dad, ...rest }) => rest;
  return JSON.stringify({ ...pick(lv), road, lane });
}
// 고정된 가상 결과(모든 고리·보급·보스 성공)로 카드를 뽑는다
const fixedResult = lv => ({ finished: true, hits: 0, ringsHit: lv.rings.length, totalRings: lv.rings.length, supplies: 1, goldHit: { tunnel: 1, rest: 1, night: 1 }, bossesBeaten: lv.bosses.map(b => b.kind), ringsByPart: [1, 1, 0.4] });
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);

let fail = 0;
const seen = {};
for (const id of ['A1', 'A2', 'B1', 'B2']) {
  const [a, b] = [await load(id), await load(id)].map(buildLevel);
  const ha = hash(digest(a)), hb = hash(digest(b));
  const ca = issue(a, fixedResult(a)).map(c => c.id + ':' + c.why), cb = issue(b, fixedResult(b)).map(c => c.id + ':' + c.why);
  const cardOk = JSON.stringify(ca) === JSON.stringify(cb);
  // 추억 카드(놀이 없이 남는 한 장)도 같은 기록이면 같은 색이어야 한다
  const [ma, mb] = [memoryCard(a.log), memoryCard(b.log)], memOk = ma.mood === mb.mood && ma.title === mb.title && ma.line === mb.line;
  // 그림일기 한 장(문장 + 그림 칸)도 같은 기록이면 같아야 한다(11/10 A안)
  const [ja, jb] = [a.log, b.log].map(l => { const j = journalOf(l); return hash(j.sentences.join('') + journalSvg(j)); }), jOk = ja === jb;
  if (ha !== hb || !cardOk || !memOk || !jOk) fail++;
  seen[id] = { level: ha, cards: hash(JSON.stringify(ca)), diary: ja };
  console.log(`${id} ${a.mode.padEnd(6)} 판 ${ha} ${ha === hb ? '=' : '≠'} ${hb} · 카드 ${ca.length}장 ${cardOk ? '같음' : '다름'} · 추억 ${ma.mood}${memOk ? '' : '(다름!)'} · 일기 ${ja}${jOk ? '' : '(다름!)'} · 고리 ${a.rings.length} 익룡 ${a.enemies.length} 장애물 ${a.obstacles.length} 보스 ${a.bosses.map(x => x.kind).join(',') || '없음'} · 칩 ${a.chips.length} · 가능 카드 ${possible(a).join(' ')}`);
}
// 여정 A와 B는 같은 구간이어도 판·카드가 달라야 한다
for (const leg of [1, 2]) {
  const a = seen[`A${leg}`], b = seen[`B${leg}`];
  const differ = a.level !== b.level && a.cards !== b.cards;
  if (!differ) fail++;
  console.log(`${leg}구간 A·B 비교: 판 ${a.level !== b.level ? '다름' : '같음'} · 카드 ${a.cards !== b.cards ? '다름' : '같음'}`);
}
console.log(fail ? `실패 ${fail}건` : '통과');
process.exit(fail ? 1 : 0);
