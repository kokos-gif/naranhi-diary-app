// 방치 측정: 입력 0으로 한 판(180초)을 돌린 점수와, 간단한 "숙련" 자동 조작의 점수를 비교한다(재미 지침 2-2).
// 방치 점수비 = 방치 ÷ 숙련. 합격 ≤ 0.35. 브라우저·토큰 없이 Game 규칙만 돌린다.
// 사용: node tools/idle-run.mjs [기록 id …]   (기본 A1 B1)
// 11/10 슈팅 개편: 숙련 = 우리 차에 가장 가까이 붙은 공룡 줄로 옮겨 가며 1초에 5번 톡. "서툰" 조작(1초에 2.5번, 반응 느림)도 같이 잰다.
import { readFile } from 'node:fs/promises';
import { normalize } from '../src/source.js';
import { buildLevel } from '../src/level.js';
import { Game } from '../src/game.js';

const load = async id => normalize(id, JSON.parse(await readFile(new URL(`../data/drive-log-${id}.json`, import.meta.url), 'utf8')));
const DT = 1 / 60;
const edge = (g, hz) => Math.floor(g.t * hz) !== Math.floor((g.t - DT) * hz);

// 조작 봇. hz = 1초에 톡 횟수 · lag = 줄을 옮기는 빠르기(1 = 바로) · big = 큰 물풍선도 쓰는지
const bot = ({ hz, lag, big, think = 0 }) => (g, input, mem) => {
  const lv = g.lv, B = g.boss;
  // 가장 급한 상대: 우리 차에 가장 가까이 붙은(r 이 작은) 공룡. 없으면 보스, 그것도 없으면 다음 보급 고리
  // think = 다음 상대를 고르는 데 걸리는 시간(초). 서툰 조작은 0.7초에 한 번만 다시 고른다
  if (!(mem.wait > 0) || mem.tgt?.state !== 'charge') {
    mem.tgt = null; mem.wait = think;
    for (const e of g.active) if (e.state === 'charge' && (!mem.tgt || e.r < mem.tgt.r)) mem.tgt = e;
  }
  mem.wait -= DT;
  const tgt = mem.tgt;
  const ring = lv.rings[g.ringIdx];
  let want = tgt ? tgt.cx : B ? B.safe : ring && ring.s - g.ks < 160 ? ring.x : 0;
  // 브론토: 빨간 차선이면 안전 칸으로
  if (B?.kind === 'bronto' && (B.warnLane || B.sweep) && Math.abs(g.x - B.lane * lv.LANE) < 2.4) want = B.safe;
  mem.tx = (mem.tx ?? 0) + (Math.max(-1, Math.min(1, want / (lv.LANE * 1.5))) - (mem.tx ?? 0)) * lag;
  input.tx = mem.tx;
  const inLine = !!g.target() || (B && Math.abs(g.x - B.cx) < 3 && B.vuln);
  // 큰 물풍선: 공룡 셋 이상이 몰려 있거나 트리케라가 돌진을 알릴 때 0.9초 모아 던진다
  const crowd = g.active.filter(e => e.state === 'charge').length;
  if (big && !mem.hold && ((crowd >= 3 && inLine) || (B?.kind === 'trike' && B.warnLane))) mem.hold = 0.9;
  if (mem.hold > 0) { mem.hold -= DT; input.hold = mem.hold > 0; input.tap = false; return; }
  input.hold = false;
  input.tap = inLine && edge(g, hz);
  if (g.stars > 0 && (B || crowd >= 4)) input.star = true;
};

async function run(id, b) {
  const lv = buildLevel(await load(id));
  const counts = { hit: 0, dadHit: 0 };
  const hooks = { hit: () => counts.hit++, dadHit: () => counts.dadHit++ };
  const g = new Game(lv, hooks), input = { tx: 0, star: false, tap: false, hold: false }, mem = {};
  while (!g.finished) { if (b) b(g, input, mem); g.update(DT, input); }
  return { score: g.score, respawns: g.respawns, threats: g.threats, saves: g.saves, defeats: g.caught, spawned: g.spawned, rate: g.rate, grade: g.grade, acc: g.accuracy, shots: g.shots, rings: `${g.ringsHit}/${g.totalRings}`, defeatScore: g.catchScore, bosses: g.bossesBeaten.join(',') || '없음', ...counts };
}

const line = (id, name, r) => console.log(`${id} ${name}: 점수 ${r.score} · 별 ${r.grade} · 잡음 ${r.defeats}/${r.spawned}(${Math.round(r.rate * 100)}%) · 명중 ${Math.round(r.acc * 100)}%(${r.shots}발) · 우리 차 피격 ${r.dadHit} · 내 차 피격 ${r.hit} · 생명 전멸 ${r.respawns} · 아슬아슬 ${r.saves} · 보급 ${r.rings} · 보스 ${r.bosses}`);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['A1', 'B1'];
for (const id of ids) {
  const idle = await run(id, null), pro = await run(id, bot({ hz: 5, lag: 0.25, big: true })), kid = await run(id, bot({ hz: 2.5, lag: 0.05, big: false, think: 0.7 }));
  const ratio = pro.score ? idle.score / pro.score : 0;
  line(id, '방치', idle); line(id, '서툰', kid); line(id, '숙련', pro);
  console.log(`${id} 방치 점수비 ${ratio.toFixed(2)} ${ratio <= 0.35 ? '(합격)' : '(불합격, 기준 ≤ 0.35)'} · 격퇴 점수 비중 ${Math.round((pro.defeatScore / pro.score) * 100)}%`);
}
