// 방치 측정: 입력 0으로 한 판(180초)을 돌린 점수와, 간단한 "숙련" 자동 조작의 점수를 비교한다(재미 지침 2-2).
// 방치 점수비 = 방치 ÷ 숙련. 합격 ≤ 0.35. 브라우저·토큰 없이 Game 규칙만 돌린다.
// 사용: node tools/idle-run.mjs [기록 id …]   (기본 A1 B1)
import { readFile } from 'node:fs/promises';
import { normalize } from '../src/source.js';
import { buildLevel } from '../src/level.js';
import { Game } from '../src/game.js';

const load = async id => normalize(id, JSON.parse(await readFile(new URL(`../data/drive-log-${id}.json`, import.meta.url), 'utf8')));
const DT = 1 / 60;

// 숙련 조작: 고리 차선을 지키며 탭(큰 풍선은 돌진 랩터를 따라간다). 보스가 있으면 보스의 안전 칸으로.
function skilled(g, input) {
  const lv = g.lv, ring = lv.rings[g.ringIdx];
  const tx = g.boss ? g.boss.safe : ring ? ring.x : 0;
  input.tx = Math.max(-1, Math.min(1, tx / (lv.LANE * 1.5)));
  // 사람처럼: 상대가 보일 때만, 0.4초에 한 번 탭
  input.tap = !!g.target?.() && Math.floor(g.t * 2.5) !== Math.floor((g.t - 1 / 60) * 2.5);
}

async function run(id, bot) {
  const lv = buildLevel(await load(id));
  const counts = { hit: 0, dadHit: 0 };
  const hooks = { hit: () => counts.hit++, dadHit: () => counts.dadHit++ };
  const g = new Game(lv, hooks), input = { tx: 0, star: false, tap: false };
  while (!g.finished) { if (bot) bot(g, input); g.update(DT, input); }
  return { score: g.score, respawns: g.respawns, threats: g.threats, saves: g.saves, defeats: g.caught, rings: `${g.ringsHit}/${g.totalRings}`, defeatScore: g.catchScore, bosses: g.bossesBeaten.join(',') || '없음', ...counts };
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['A1', 'B1'];
for (const id of ids) {
  const idle = await run(id, null), pro = await run(id, skilled);
  const ratio = pro.score ? idle.score / pro.score : 0;
  const share = typeof pro.defeatScore === 'number' ? ` · 격퇴 점수 비중 ${Math.round((pro.defeatScore / pro.score) * 100)}%` : '';
  console.log(`${id} 방치: 점수 ${idle.score} · 생명 전멸 ${idle.respawns} · 아빠 차 피격 ${idle.dadHit} · 위협 ${idle.threats}`);
  console.log(`${id} 숙련: 점수 ${pro.score} · 생명 전멸 ${pro.respawns} · 격퇴 ${pro.defeats} · 아슬아슬 ${pro.saves} · 위협 ${pro.threats} · 고리 ${pro.rings} · 보스 ${pro.bosses}${share}`);
  console.log(`${id} 방치 점수비 ${ratio.toFixed(2)} ${ratio <= 0.35 ? '(합격)' : '(불합격, 기준 ≤ 0.35)'}`);
}
