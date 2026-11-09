// 게임 규칙: 생명·점수·고리·공룡 잡기·보스·장애물·응원 별·주차. 그리기는 모른다.
// 공룡 잡기(dino): 공룡이 우리 차로 달려든다. 물풍선을 포물선으로 던져 맞히면 물방울 거품이 차오르고,
// 다 차면 공룡이 거품에 갇혀 우리 차 뒤 트레일러로 날아간다(잡기 → 도감 카드).
// 길 따라가기(follow): 우리 차 바퀴 자국 위에 머문다.
// 탈것: 'car'(땅) · 'plane'(하늘에서 호위 — 같은 판·같은 규칙, 고깔 같은 땅 장애물만 없다)
import { PHASES, phaseAt } from './level.js';

const MAX_STARS = 3, MAX_SUPPLY = 2, TRAIL_W = 1.6;
const THROW_CD = 0.38, AUTO_CD = 4.0, PRACTICE_AUTO_CD = 2.2, FLIGHT = 0.55;   // 11/09: 도우미 2.2→4.0초(연습 12초만 2.2). 손 안 대도 판이 혼자 돌던 것 줄임       // 탭 던지기 간격 · 도우미 자동 던지기 간격(1.3→2.2, 방치 점수비) · 풍선 비행 시간(초)
const WARN_GAP = 150, CHARGE_GAP = 80, SAVE_GAP = 20;       // 우리 차 앞 거리(m): 예고 · 달려들기 · 아슬아슬(이 안에서 잡으면)
const Z_FWD = 18, Z_BACK = 10;                              // 앞뒤 이동 폭(m): 기준 자리에서 앞으로 18(우리 차 12m 뒤까지) · 뒤로 10
// 점수(실측 뒤 조정, 진행기록 10/30): 잡기 110·보스 700, 고리 80·금색 240
const CATCH_PTS = 110, BOSS_PTS = 700, RING_PTS = 80, GOLD_PTS = 240;

export class Game {
  constructor(level, hooks = {}, { vehicle = 'car' } = {}) {
    this.lv = level;
    this.hooks = hooks;
    this.vehicle = vehicle;
    Object.assign(this, {
      t: 0, s: 0, x: 0, z: 0, y: vehicle === 'plane' ? 9 : 0, vx: 0, vz: 0, lives: 3, score: 0, combo: 0, stars: 0, starsEarned: 0, starTime: 0, inv: 0, dadInv: 0,
      ringsHit: 0, respawns: 0, supplies: 0, parkBonus: 0, finished: false, phase: 0, rain: false, hits: 0,
      balloons: [], throwCd: 0, autoCd: AUTO_CD, lastTap: -9, taps: 0, ringIdx: 0, chipIdx: 0, grade: 0, rate: 0,
      trail: 1, offTrail: 0, onTrailTime: 0, dadWait: 0,
      count: 3, hinted: false, nudged: false,
      caught: 0, caughtBy: { small: 0, mid: 0, big: 0 }, saves: 0, threats: 0, dadHits: 0, catchScore: 0, boss: null, bossFriends: [],
      goldHit: { tunnel: 0, rest: 0, night: 0 }, partHit: [0, 0, 0], partAll: [0, 0, 0], bossesBeaten: [],
    });
    for (const r of level.rings) this.partAll[this.partOf(r.s)]++;
  }

  get totalRings() { return this.lv.rings.length; }
  get dadS() { return this.s + this.lv.DAD_AHEAD; }
  // 아이 탈것의 실제 자리(기준 자리 s + 앞뒤 이동 z)
  get ks() { return this.s + this.z; }
  get mult() { return 1 + Math.min(this.combo, 10) * 0.1; }
  // 콤보 무지개 풍선(신규 ⑤): 0 보통 · 1 큰 풍선(5) · 2 무지개(10)
  get comboTier() { return this.combo >= 10 ? 2 : this.combo >= 5 ? 1 : 0; }
  partOf(s) { return Math.min(2, Math.floor((s / (this.lv.V * this.lv.T_DRIVE)) * 3)); }

  update(dt, input) {
    if (this.finished) return;
    const lv = this.lv;
    // 출발 3초(신규 ⑦): 3·2·1 동안은 멈춰 있다
    if (this.count > 0) {
      const before = Math.ceil(this.count);
      this.count -= dt;
      const now = Math.max(0, Math.ceil(this.count));
      if (now !== before) this.hooks.count?.(now);
      input.tap = false;
      return;
    }
    this.t = Math.min(lv.T_END, this.t + dt);
    this.s = lv.V * this.t;
    const p = phaseAt(this.t);
    if (p !== this.phase) { this.phase = p; this.hooks.phase?.(p, PHASES[p].name, PHASES[p].music); }

    // 좌우 차선 이동 + 앞뒤 이동(10/31 대표 피드백)
    const tx = input.tx * lv.LANE * 1.5;
    const nx = this.x + (tx - this.x) * Math.min(1, dt * 6);
    this.vx = (nx - this.x) / Math.max(dt, 1e-3);
    this.x = nx;
    const tz = input.tz ?? 0, gz = tz >= 0 ? tz * Z_FWD : tz * Z_BACK;
    const nz = this.z + (gz - this.z) * Math.min(1, dt * 3.5);
    this.vz = (nz - this.z) / Math.max(dt, 1e-3);
    this.z = nz;

    this.inv = Math.max(0, this.inv - dt);
    this.dadInv = Math.max(0, this.dadInv - dt);
    this.starTime = Math.max(0, this.starTime - dt);
    this.throwCd = Math.max(0, this.throwCd - dt);
    const parking = this.t >= lv.T_DRIVE;
    if (input.star) {
      input.star = false;
      if (this.stars > 0 && this.starTime === 0 && !parking) { this.stars--; this.starTime = 5; this.hooks.star?.(); }
    }
    this.rain = lv.rains.some(r => this.s >= r.s1 && this.s <= r.s2);
    // 증가는 훅 호출 밖에서 한다(훅이 없으면 ?.() 인자가 평가되지 않아 무한 반복이 된다)
    while (this.chipIdx < lv.chips.length && lv.chips[this.chipIdx].s <= this.s) { const c = lv.chips[this.chipIdx++]; this.hooks.chip?.(c); }

    this.checkRings();
    if (lv.mode === 'dino') {
      // 첫 탭 유도: 2초에 안내, 첫 연습 공룡이 지나갈 때까지 한 번도 안 누르면 우리 차 경적
      if (!this.hinted && this.t > 2) { this.hinted = true; this.hooks.tapHint?.(); }
      if (!this.nudged && this.t > 8 && this.taps === 0) { this.nudged = true; this.hooks.tapHint?.(true); }
      if (!parking) {
        if (input.tap) { this.taps++; this.lastTap = this.t; this.throwAt(true); }
        this.helper(dt);
      }
      input.tap = false;
      this.moveBalloons(dt);
      this.updateBoss(dt);
      this.checkEnemies(dt);
    } else if (!parking) this.followTrail(dt);
    if (this.vehicle === 'car') this.checkObstacles();
    if (this.t >= lv.T_END) this.finish();
  }

  checkRings() {
    const rings = this.lv.rings, magnet = this.starTime > 0;
    while (this.ringIdx < rings.length && rings[this.ringIdx].s <= this.ks) {
      const r = rings[this.ringIdx++];
      if (Math.abs(this.x - r.x) < (magnet ? 7 : 2)) {
        r.state = 1; this.ringsHit++; this.combo++; this.partHit[this.partOf(r.s)]++;
        this.score += Math.round((r.gold ? GOLD_PTS : RING_PTS) * this.mult);
        if (r.gold) this.goldHit[r.gold]++;
        if ((r.gold === 'tunnel' || r.gold === 'night') && this.starsEarned < MAX_STARS) { this.stars++; this.starsEarned++; this.hooks.toast?.('응원 별을 얻었어요! 별 버튼(E)을 눌러요'); }
        if (r.gold === 'rest' && this.supplies < MAX_SUPPLY) {
          this.supplies++;
          if (this.lives < 3) { this.lives++; this.hooks.toast?.('보급! 생명 +1'); } else { this.score += 100; this.hooks.toast?.('보급! 생명이 가득해서 점수 +100'); }
        }
        this.hooks.ring?.(r);
      } else {
        r.state = 2;   // 고리 놓침: 그 고리 점수만 0, 콤보는 유지(콤보는 피격에만 깨진다)
      }
    }
  }

  // 길 따라가기: 자국 위면 게이지가 차고, 3초 넘게 벗어나면 줄어든다. 0이면 우리 차가 비상등을 켜고 기다린다.
  followTrail(dt) {
    const on = Math.abs(this.x - this.lv.dad(this.ks)) < TRAIL_W;
    if (on) { this.offTrail = 0; this.onTrailTime += dt; this.trail = Math.min(1, this.trail + dt * 0.15); this.score += Math.round(dt * 20); }
    else { this.offTrail += dt; if (this.offTrail > 3) this.trail = Math.max(0, this.trail - dt * 0.25); }
    if (this.trail <= 0) {
      const before = this.score;
      this.respawns++; this.score = Math.floor(this.score * 0.8); this.trail = 0.6; this.offTrail = 0; this.dadWait = this.t;
      this.x = this.lv.dad(this.ks);
      this.hooks.wipe?.(before, this.score, '우리 차가 비상등을 켜고 기다려 줬어요');
    }
  }

  // 던질 상대: 달려드는 공룡 중 가장 가까운 것(없으면 보스). 앞 8~170m
  target() {
    let best = null;
    const ks = this.ks;
    for (const e of this.lv.enemies) {
      if (e.s > ks + 170) break;
      if (e.state === 'charge' && e.s > ks + 8 && (!best || e.s < best.s)) best = e;
    }
    return best ?? (this.boss && this.boss.s > ks + 8 ? this.boss : null);
  }
  // 다음 물풍선이 떨어질 자리(화면의 과녁). locked = 공룡을 겨눔
  aimPoint() {
    const target = this.target();
    if (!target) return { s: this.ks + 24, x: this.x, y: 0, locked: false };
    const l = this.leadOf(target);
    return { s: l.s, x: l.x, y: target.y ?? 0, locked: true, boss: target === this.boss };
  }

  // 물풍선 던지기: 포물선으로 0.55초 날아가 상대가 그때 있을 자리에 떨어진다(살짝 따라가며 휜다)
  throwAt(tapped) {
    if (this.throwCd > 0) return false;
    const target = this.target();
    if (!target && !tapped) return false;
    this.throwCd = THROW_CD;
    const star = this.starTime > 0, lead = target ? this.leadOf(target) : { s: this.ks + 24, x: this.x }, ks = this.ks;   // 상대가 없으면 우리 차 앞이 아니라 아이 앞 24m(과녁이 보이는 자리)
    for (const dx of star ? [-2.2, 0, 2.2] : [0]) {
      this.balloons.push({ s0: ks + 1.5, x0: this.x, y0: this.y + 1.6, s: ks + 1.5, x: this.x, y: this.y + 1.6, ts: lead.s, tx: lead.x + dx, ty: target?.y ?? 0, age: 0, life: FLIGHT, target, tier: this.comboTier, auto: !tapped });
    }
    this.hooks.shot?.(tapped);
    return true;
  }
  // 남은 비행 시간 r초 뒤 상대가 있을 자리. 보스는 우리 차와 같이 달리고,
  // 공룡은 우리 차 쪽으로 달려오며(길을 거슬러) 옆으로는 우리 차 차선까지만 다가간다
  leadOf(e, r = FLIGHT) {
    if (e === this.boss) return { s: e.s + this.lv.V * r, x: e.cx };
    const dadX = this.lv.dad(this.dadS), d = dadX - e.cx;
    return { s: e.s - e.run * r, x: e.cx + Math.sign(d) * Math.min(Math.abs(d), e.speed * r) };
  }

  // 도우미: 2초 넘게 탭이 없고 달려드는 공룡이 있으면 4초마다 하나 던져 준다(연습 12초는 2.2초). 6세도 잡을 수 있게, 대신 느리고
  // 도우미가 잡은 것은 콤보가 안 오르고 점수 절반(wet). "내가 잡았다"와 구분한다
  helper(dt) {
    this.autoCd -= dt;
    if (this.autoCd > 0 || this.t - this.lastTap < 2) return;
    if (this.throwAt(false)) this.autoCd = this.t < 12 ? PRACTICE_AUTO_CD : AUTO_CD;
  }

  moveBalloons(dt) {
    // 지난 프레임에 떨어진 풍선(맞음 판정이 끝난 것)·되돌아오기를 마친 풍선을 치운다
    this.balloons = this.balloons.filter(b => !b.land && (!b.back || b.age < 1));
    for (const b of this.balloons) {
      b.age += dt;
      const k = Math.min(1, b.age / b.life);
      if (b.back) { b.s -= this.lv.V * 3 * dt; b.y = Math.max(0.8, b.y - dt * 4); continue; }
      // 상대가 옮겨 가면 떨어질 자리도 살짝 따라간다
      if (b.target && (b.target.state === 'charge' || b.target === this.boss)) { const l = this.leadOf(b.target, Math.max(0, b.life - b.age)); b.ts += (l.s - b.ts) * Math.min(1, dt * 8); b.tx += (l.x - b.tx) * Math.min(1, dt * 8); }
      b.s = b.s0 + (b.ts - b.s0) * k;
      b.x = b.x0 + (b.tx - b.x0) * k;
      b.y = b.y0 + (b.ty + 1.2 - b.y0) * k + Math.sin(k * Math.PI) * 4.5;
      if (k >= 1) { b.land = true; this.hooks.splashAt?.(b.s, b.x, b.ty); }
    }
  }

  // 공룡: 기다림(풀숲) → 예고(1.5초) → 달려듦(우리 차로) → 거품에 갇힘(잡힘) / 닿으면 우리 차 놀람 / 지나치면 숲으로
  checkEnemies(dt) {
    const lv = this.lv, dadS = this.dadS, dadX = lv.dad(dadS), bossOn = !!this.boss, parking = this.t >= lv.T_DRIVE;
    for (const e of lv.enemies) {
      if (e.s < this.s - 60) continue;
      if (e.s > dadS + WARN_GAP + 60) break;
      const gap = e.s - dadS;
      if (e.state === 'wait') {
        e.cx = e.side * 9 + Math.sin(this.t * 3 + e.off) * 0.3;
        if (this.vehicle === 'plane') e.y = 9 + Math.sin(this.t * 2 + e.off) * 0.6;
        if (!bossOn && !parking && gap < WARN_GAP) { e.state = 'warn'; e.wt = this.t; e.hit = 0; this.hooks.warn?.(e); }
        continue;
      }
      if (e.state === 'warn') {
        e.cx = e.side * (9 - Math.min(1, (this.t - e.wt) / 1.5) * 0.8);
        if (gap < CHARGE_GAP) e.state = 'charge';
        continue;
      }
      if (e.state !== 'charge') continue;
      // 우리 차를 향해 달려온다(길을 거슬러 e.run, 옆으로 e.speed). 비행기 판의 익룡은 높이 9m에서 우리 차로 내리꽂는다
      e.s -= e.run * dt;
      if (this.vehicle === 'plane') e.y = 1.5 + 7.5 * Math.min(1, Math.max(0, gap / CHARGE_GAP));
      const d = dadX - e.cx;
      e.vx = Math.sign(d) * Math.min(Math.abs(d) / Math.max(dt, 1e-3), e.speed);
      e.cx += e.vx * dt;
      if (!e.near && e.s - dadS < SAVE_GAP && Math.abs(e.cx - dadX) < 3) { e.near = true; this.threats++; }
      if (Math.abs(e.s - dadS) < 3 && Math.abs(e.cx - dadX) < 2) { this.hitDad(e); continue; }
      if (e.s < dadS - 4) { e.state = 'fled'; e.ft = this.t; continue; }
    }
    // 풍선이 떨어진 자리에 공룡이 있으면 맞는다(반경 2.6m)
    for (const b of this.balloons) {
      if (!b.land) continue;
      for (const e of lv.enemies) {
        if (e.s < b.s - 6) continue;
        if (e.s > b.s + 6) break;
        if (e.state === 'charge' && Math.abs(e.s - b.s) < 2.6 && Math.abs(e.cx - b.x) < 2.6) { this.wet(e, dadS, dadX, b.auto); break; }
      }
    }
  }

  // 맞을 때마다 거품이 차오른다. 체력만큼 맞으면 거품에 갇혀 잡힌다
  wet(e, dadS, dadX, auto = false) {
    e.hit = (e.hit ?? 0) + 1; e.flash = this.t;
    this.hooks.splash?.(e, false);
    if (e.hit < e.hp) return;
    const save = !e.practice && e.s - dadS < SAVE_GAP && Math.abs(e.cx - dadX) < 4;
    e.state = 'caught'; e.ct = this.t;
    this.caught++; this.caughtBy[e.kind]++;
    if (auto) this.autoCaught = (this.autoCaught ?? 0) + 1; else this.combo += save ? 2 : 1;   // 도우미가 잡은 것은 콤보 없음(11/09)
    const pts = Math.round(CATCH_PTS * this.mult * (save ? 2 : 1) * (auto ? 0.5 : 1));
    this.score += pts; this.catchScore += pts;
    if (save) this.saves++;
    this.hooks.capture?.(e, pts, save, auto);
  }

  // 보스(P1-3): 우리 차 앞에서 20여 초 패턴. 그동안 새 공룡은 오지 않는다. 시간이 다 되면 떠난다(못 잡음).
  updateBoss(dt) {
    const lv = this.lv, dadS = this.dadS;
    if (!this.boss) {
      const b = lv.bosses.find(x => !x.done && dadS >= x.s - 40);
      if (!b || this.t > lv.T_DRIVE - 8) return;
      this.boss = { b, kind: b.kind, hp: b.hp, max: b.hp, t0: this.t, cx: lv.dad(dadS), s: dadS + 25, y: 0, cyc: -1, lane: 0, sweep: false, warnLane: false, vuln: true, tail: false, safe: 0, cycleHit: false };
      this.hooks.boss?.(this.boss, 'start');
      return;
    }
    const B = this.boss, el = this.t - B.t0, LANE = lv.LANE;
    if (B.kind === 'bronto') {
      // 길을 막고 서서 목으로 차선 하나씩 휩쓴다: 예고 1.2초 → 휩쓸기 0.4초
      B.s = dadS + 25; B.cx = 0;
      const cyc = Math.floor(el / 2.5), c = el % 2.5;
      if (cyc !== B.cyc) { B.cyc = cyc; B.lane = [0, 1, -1, 1, -1, 0][cyc % 6]; B.cycleHit = false; B.safe = (B.lane === 0 ? 1 : 0) * LANE; }
      B.warnLane = c < 1.2; B.sweep = c >= 1.2 && c < 1.6; B.vuln = true;
      if (this.vehicle === 'car' && B.sweep && !B.cycleHit && Math.abs(this.x - B.lane * LANE) < 2) { B.cycleHit = true; this.hit(); }
    } else if (B.kind === 'trike') {
      // 옆 차선에서 나란히 달리다 우리 차 차선으로 돌진(7초마다). 측면에서만 맞는다
      const cyc = Math.floor(el / 7), c = el % 7, side = cyc % 2 ? 1 : -1, dadX = lv.dad(dadS);
      if (cyc !== B.cyc) { B.cyc = cyc; B.cycleHit = false; }
      B.s = this.ks + 16;
      const home = dadX + side * LANE, rush = c > 4 && c < 5.2;
      B.cx += ((rush ? dadX : home) - B.cx) * Math.min(1, dt * (rush ? 4 : 2));
      B.sweep = rush;
      B.vuln = Math.abs(this.x - B.cx) > 1.5 && Math.abs(this.x - B.cx) < 6;
      B.safe = B.cx + (B.cx > this.x ? -3 : 3);
      if (this.vehicle === 'car' && rush && !B.cycleHit && Math.abs(this.x - B.cx) < 1.8) { B.cycleHit = true; this.hit(); }
    } else {
      // 스테고: 꼬리를 든 0.8초(2초마다)만 맞는다. 꼬리를 내렸을 때 맞은 풍선은 튕겨 되돌아온다
      B.s = dadS + 20; B.cx = lv.dad(dadS);
      B.tail = el % 2 < 0.8; B.vuln = B.tail; B.safe = B.cx;
    }
    for (const b of this.balloons) {
      // 보스가 커져서(10/31) 맞는 범위도 넓힌다
      if (!b.land || Math.abs(b.s - B.s) > 6 || Math.abs(b.x - B.cx) > 4.5) continue;
      if (!B.vuln) {
        if (B.kind === 'stego') { this.balloons.push({ s: b.s, x: b.x, y: 2, age: 0, life: 1, back: true }); this.hooks.boss?.(B, 'bounce'); }
        continue;
      }
      B.hp -= 1; B.flash = this.t;
      this.hooks.splash?.(B, true);
      if (B.hp <= 0) break;
    }
    // 되돌아온 풍선이 아이 탈것에 닿으면 피격
    for (const b of this.balloons) if (b.back && Math.abs(b.s - this.ks) < 2 && Math.abs(b.x - this.x) < 1.8) { b.age = 9; this.hit(); }
    if (B.hp <= 0) {
      const pts = Math.round(BOSS_PTS * this.mult);
      this.score += pts; this.catchScore += pts; this.combo += 3;
      B.b.done = true; this.bossesBeaten.push(B.kind); this.bossFriends.push(B.kind);
      this.hooks.boss?.(B, 'down', pts);
      this.boss = null;
    } else if (el > B.b.span) {
      B.b.done = true;
      this.hooks.boss?.(B, 'leave');
      this.boss = null;
    }
  }

  checkObstacles() {
    const ks = this.ks;
    for (const o of this.lv.obstacles) {
      if (o.s < ks - 3) continue;
      if (o.s > ks + 3) break;
      if (Math.abs(o.s - ks) < 1.6 && Math.abs(this.x - o.x) < (o.kind === 'puddle' ? 1.9 : 1.4)) this.hit();
    }
  }

  // 아이 탈것 피격
  hit() {
    if (this.inv > 0) return;
    this.inv = 1.5;
    this.hooks.hit?.();
    this.loseLife();
  }

  // 우리 차 피격(P0-1): 공룡은 숲으로 달아나고 생명 −1. 연습 공룡은 생명을 깎지 않는다
  hitDad(e) {
    e.state = 'fled'; e.ft = this.t;
    if (this.dadInv > 0) return;
    this.dadInv = 0.6;
    this.hooks.dadHit?.(e);
    if (e.practice) return;
    this.dadHits++;
    this.loseLife();
  }

  // 생명 0이면 점수 −20%(보이게, P0-3) 후 생명을 채워 계속한다. 게임오버 없음
  loseLife() {
    this.lives--; this.hits++; this.combo = 0;
    if (this.lives > 0) return;
    const before = this.score;
    this.respawns++; this.score = Math.floor(this.score * 0.8); this.lives = 3; this.inv = 2.5;
    this.dadInv = 5;   // 11/09: 다시 출발 뒤 5초는 우리 차도 안 맞는다(하트가 3→1→3으로 널뛰던 것 완화)
    this.x = this.lv.dad(this.s + 30); this.z = 0;
    this.hooks.wipe?.(before, this.score, '괜찮아! 우리 차 옆에서 다시 출발');
  }

  finish() {
    this.finished = true;
    // 주차선 가운데(우리 차 옆 칸 x=0)에 가까울수록 보너스
    this.parkBonus = Math.round(Math.max(0, 1 - Math.abs(this.x) / 6) * 500);
    this.score += this.parkBonus;
    this.rate = this.ringsHit / this.totalRings;
    this.grade = this.rate >= 0.8 ? 3 : this.rate >= 0.55 ? 2 : 1;
    this.hooks.finish?.(this);
  }

  // 카드 발급에 넘기는 결과
  result() {
    return {
      finished: this.finished, hits: this.hits, ringsHit: this.ringsHit, totalRings: this.totalRings, supplies: this.supplies,
      goldHit: { ...this.goldHit }, bossesBeaten: [...this.bossesBeaten], saves: this.saves, caught: this.caught, caughtBy: { ...this.caughtBy }, autoCaught: this.autoCaught ?? 0,
      vehicle: this.vehicle, ringsByPart: this.partAll.map((n, i) => (n ? this.partHit[i] / n : 0)),
    };
  }
}
