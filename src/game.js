// 게임 규칙 v1 (2026-11-10 전면 개편): 물풍선 슈팅. 그리기는 모른다. (v0 = _v0-2026-11-10-05e3675)
// 공룡 잡기(dino): 공룡이 길가에서 튀어나와 우리 차를 뒤쫓는다(아이 차와 우리 차 사이, 같은 방향으로 달린다).
//   · 물풍선은 내 차 앞으로 곧게 날아간다 → 좌우 이동이 곧 조준. 톡 = 한 발(연타 = 연사), 꾹 눌렀다 떼면 = 큰 물풍선(범위 물벼락).
//   · 공룡마다 체력이 있고, 맞을 때마다 뒤로 밀린다. 체력이 0이 되면 거품에 갇혀 트레일러로 날아간다(잡기 → 도감 카드).
//   · 연속 명중(콤보)이 쌓이면 2연발 · 3연발. 맞으면 콤보가 끊긴다. 게임오버는 없다(생명 0 = 점수 −20% 뒤 다시 출발).
// 길 따라가기(follow): 우리 차 바퀴 자국 위에 머문다(그대로).
// 탈것: 'car'(땅) · 'plane'(하늘에서 호위 — 같은 판·같은 규칙, 고깔 같은 땅 장애물만 없다)
import { PHASES, phaseAt } from './level.js';

const MAX_STARS = 3, MAX_SUPPLY = 2, TRAIL_W = 1.6;
const TAP_CD = 0.15, HOLD_MIN = 0.32, HOLD_MAX = 0.95;      // 연타 간격(초) · 큰 물풍선이 되는 누름 시간 · 가장 큰 물풍선
const B_SPEED = 70, B_LIFE = 0.95, AIM_PULL = 1.3;          // 물풍선: 내 차보다 초속 70m 빠르게 · 0.95초(약 66m) · 조준 보정 폭(m)
const AUTO_CD = 1.6, PRACTICE_AUTO_CD = 1.0;                // 도우미(2초 넘게 손을 떼면 한 발씩 대신 던진다)
const WARN_GAP = 110, SAVE_GAP = 6, R_MAX = 24;             // 예고 거리(m) · 아슬아슬(우리 차 뒤 이 거리 안에서 잡으면) · 공룡이 밀려날 수 있는 한계
const Z_FWD = 18, Z_BACK = 10;                              // (길 따라가기) 앞뒤 이동 폭
const HIT_PTS = 10, BOSS_PTS = 1500, RING_PTS = 80, GOLD_PTS = 240;
const BOSS_HALF = { bronto: 5.6, trike: 2.8, stego: 3.2 };  // 보스 몸 반폭(m)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Game {
  constructor(level, hooks = {}, { vehicle = 'car' } = {}) {
    this.lv = level;
    this.hooks = hooks;
    this.vehicle = vehicle;
    Object.assign(this, {
      t: 0, s: 0, x: 0, z: 0, y: vehicle === 'plane' ? 9 : 0, vx: 0, vz: 0, lives: 3, score: 0, combo: 0, comboT: 0, stars: 0, starsEarned: 0, starTime: 0, inv: 0, dadInv: 0,
      ringsHit: 0, respawns: 0, supplies: 0, parkBonus: 0, finished: false, phase: 0, rain: false, hits: 0,
      balloons: [], throwCd: 0, autoCd: AUTO_CD, lastTap: -9, taps: 0, holdT: 0, charge: 0, chargeFull: false, shots: 0, shotHits: 0,
      ringIdx: 0, chipIdx: 0, grade: 0, rate: 0,
      trail: 1, offTrail: 0, onTrailTime: 0, dadWait: 0,
      count: 3, hinted: false, nudged: false,
      eIdx: 0, active: [], spawned: 0, partSpawn: [0, 0, 0], partCatch: [0, 0, 0],
      caught: 0, caughtBy: { small: 0, mid: 0, big: 0 }, saves: 0, threats: 0, dadHits: 0, catchScore: 0, autoCaught: 0, boss: null, bossFriends: [],
      goldHit: { tunnel: 0, rest: 0, night: 0 }, partHit: [0, 0, 0], partAll: [0, 0, 0], bossesBeaten: [],
    });
    for (const r of level.rings) this.partAll[this.partOf(r.s)]++;
  }

  get totalRings() { return this.lv.rings.length; }
  get dadS() { return this.s + this.lv.DAD_AHEAD; }
  // 아이 탈것의 실제 자리(기준 자리 s + 앞뒤 이동 z)
  get ks() { return this.s + this.z; }
  get mult() { return 1 + Math.min(this.combo, 30) / 30; }
  // 연속 명중으로 강해진다: 0 한 발 · 1 두 발 나란히(콤보 10) · 2 세 발(콤보 24)
  get comboTier() { return this.combo >= 24 ? 2 : this.combo >= 10 ? 1 : 0; }
  get accuracy() { return this.shots ? this.shotHits / this.shots : 0; }
  partOf(s) { return Math.min(2, Math.max(0, Math.floor((s / (this.lv.V * this.lv.T_DRIVE)) * 3))); }

  update(dt, input) {
    if (this.finished) return;
    const lv = this.lv, dino = lv.mode === 'dino';
    // 출발 3초: 3·2·1 동안은 멈춰 있다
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

    // 좌우 이동(= 조준). 앞뒤 이동은 길 따라가기에서만(슈팅에서는 공룡 사이로 들어가게 돼서 뺐다)
    const tx = input.tx * lv.LANE * 1.5;
    const nx = this.x + (tx - this.x) * Math.min(1, dt * (dino ? 9 : 6));
    this.vx = (nx - this.x) / Math.max(dt, 1e-3);
    this.x = nx;
    const tz = dino ? 0 : (input.tz ?? 0), gz = tz >= 0 ? tz * Z_FWD : tz * Z_BACK;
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
    if (dino) {
      // 첫 탭 유도: 2초에 안내, 8초까지 한 번도 안 누르면 우리 차 경적
      if (!this.hinted && this.t > 2) { this.hinted = true; this.hooks.tapHint?.(); }
      if (!this.nudged && this.t > 8 && this.taps === 0) { this.nudged = true; this.hooks.tapHint?.(true); }
      // 콤보: 2.5초 동안 못 맞히면 조금씩 내려간다
      this.comboT -= dt;
      if (this.comboT <= 0 && this.combo > 0) { this.combo--; this.comboT = 0.25; }
      if (!parking) this.trigger(dt, input); else { this.holdT = 0; this.charge = 0; }
      input.tap = false;
      this.moveBalloons(dt);
      this.updateBoss(dt);
      this.checkEnemies(dt);
    } else if (!parking) this.followTrail(dt);
    if (this.vehicle === 'car') this.checkObstacles();
    if (this.t >= lv.T_END) this.finish();
  }

  // 방아쇠: 누른 순간 한 발. 누르고 있으면 힘이 모이고(charge 0→1), 떼면 큰 물풍선
  trigger(dt, input) {
    // 연타가 간격(0.15초)보다 빨라도 버리지 않는다: 한 발은 기억해 뒀다가 바로 다음에 나간다
    if (input.tap) this.tapQ = true;
    if (this.tapQ && this.throwCd === 0) { this.tapQ = false; this.taps++; this.lastTap = this.t; this.fire('small'); }
    if (input.hold) { this.holdT += dt; this.lastTap = this.t; }
    else {
      if (this.holdT >= HOLD_MIN) this.fire('big', clamp((this.holdT - HOLD_MIN) / (HOLD_MAX - HOLD_MIN), 0, 1));
      this.holdT = 0; this.chargeFull = false;
    }
    this.charge = clamp((this.holdT - 0.14) / (HOLD_MAX - 0.14), 0, 1);
    if (this.charge >= 1 && !this.chargeFull) { this.chargeFull = true; this.hooks.charged?.(); }
    // 응원 별 5초: 손을 떼도 세 갈래로 저절로 쏟아진다
    if (this.starTime > 0 && this.throwCd === 0) this.fire('small');
    this.helper(dt);
  }

  checkRings() {
    const rings = this.lv.rings, magnet = this.starTime > 0;
    while (this.ringIdx < rings.length && rings[this.ringIdx].s <= this.ks) {
      const r = rings[this.ringIdx++];
      if (Math.abs(this.x - r.x) < (magnet ? 7 : 2.4)) {
        r.state = 1; this.ringsHit++; this.partHit[this.partOf(r.s)]++;
        this.score += Math.round((r.gold ? GOLD_PTS : RING_PTS) * this.mult);
        if (r.gold) this.goldHit[r.gold]++;
        if ((r.gold === 'tunnel' || r.gold === 'night') && this.starsEarned < MAX_STARS) { this.stars++; this.starsEarned++; this.hooks.toast?.('응원 별을 얻었어요! 별 버튼(E)을 눌러요'); }
        if (r.gold === 'rest' && this.supplies < MAX_SUPPLY) {
          this.supplies++;
          if (this.lives < 3) { this.lives++; this.hooks.toast?.('보급! 생명 +1'); } else { this.score += 100; this.hooks.toast?.('보급! 생명이 가득해서 점수 +100'); }
        }
        this.hooks.ring?.(r);
      } else {
        r.state = 2;   // 고리 놓침: 그 고리 점수만 0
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

  // 지금 내 차 앞줄에 있는 공룡(가장 가까운 것). 과녁 표시 · 도우미 · 조준 보정에 쓴다
  target(x = this.x) {
    let best = null;
    const ks = this.ks;
    for (const e of this.active) if (e.state === 'charge' && e.s > ks + 3 && Math.abs(e.cx - x) < e.rad + AIM_PULL && (!best || e.s < best.s)) best = e;
    return best;
  }
  // 과녁: 앞줄에 공룡(또는 보스)이 있으면 그 자리, 없으면 내 차 앞 26m
  aimPoint() {
    const e = this.target();
    if (e) return { s: e.s, x: e.cx, y: e.y ?? 0, locked: true };
    const B = this.boss;
    if (B && B.s > this.ks + 4 && Math.abs(this.x - B.cx) < BOSS_HALF[B.kind]) return { s: B.s, x: this.x, y: 0, locked: true, boss: true };
    return { s: this.ks + 26, x: this.x, y: 0, locked: false };
  }

  // 던지기. kind 'small' = 한 발(콤보·응원 별이면 여러 발 나란히) · 'big' = 큰 물풍선(power 0~1)
  fire(kind, power = 0, auto = false) {
    if (kind === 'small' && this.throwCd > 0) return false;
    const ks = this.ks, star = this.starTime > 0, v = { hit: false };
    if (!auto) this.shots++;
    const mk = (x, o) => this.balloons.push({ s: ks + 1.5, x, y: this.y + 1.5, age: 0, life: B_LIFE, pull: this.target(x), v, auto, ...o });
    if (kind === 'big') {
      this.throwCd = 0.2;
      mk(this.x, { dmg: 3 + Math.round(power * 4), rad: 3.6 + power * 2.4, size: 1.7 + power * 0.9, big: true, rainbow: power >= 1 });
    } else {
      this.throwCd = star ? 0.09 : TAP_CD;
      const n = star ? 3 : this.comboTier + 1;
      for (let i = 0; i < n; i++) mk(this.x + (i - (n - 1) / 2) * 1.5, { dmg: 1, rad: 0, size: 1, rainbow: star });
    }
    this.hooks.shot?.(kind === 'big' ? 'big' : auto ? 'auto' : 'tap', power);
    return true;
  }

  // 도우미: 2초 넘게 손을 떼고 있고 앞줄에 공룡이 있으면 한 발씩 대신 던진다(6세도 잡을 수 있게).
  // 도우미가 맞힌 것은 콤보가 안 오르고 점수 절반. "내가 잡았다"와 구분한다
  helper(dt) {
    this.autoCd -= dt;
    if (this.autoCd > 0 || this.t - this.lastTap < 2 || !this.target()) return;
    if (this.fire('small', 0, true)) this.autoCd = this.t < 14 ? PRACTICE_AUTO_CD : AUTO_CD;
  }

  // 물풍선: 내 차 줄을 따라 곧게 날아가다(앞줄 공룡 쪽으로 살짝 휜다) 처음 닿는 공룡에서 터진다
  moveBalloons(dt) {
    this.balloons = this.balloons.filter(b => !b.land && (!b.back || b.age < 1.2));
    const B = this.boss, V = this.lv.V;
    for (const b of this.balloons) {
      b.age += dt;
      // 스테고가 튕겨 낸 풍선: 아이 차 쪽으로 되돌아온다(피할 수 있는 속도)
      if (b.back) { b.s += (V - 22) * dt; continue; }
      const prev = b.s;
      b.s += (V + B_SPEED) * dt;
      if (b.pull && b.pull.state === 'charge') b.x += clamp(b.pull.cx - b.x, -7 * dt, 7 * dt);
      const k = Math.min(1, b.age / b.life);
      b.y = this.y + 1.5 + Math.sin(k * Math.PI) * (b.big ? 2.0 : 1.0) - k * 1.0;
      let hit = null;
      for (const e of this.active) {
        if (e.state !== 'charge' || e.s + e.rad < prev - 1 || e.s - e.rad > b.s) continue;
        if (Math.abs(e.cx - b.x) < e.rad + (b.big ? 0.7 : 0.35) && (!hit || e.s < hit.s)) hit = e;
      }
      if (hit) { this.burst(b, hit.s, hit); continue; }
      if (B && prev <= B.s + 3 && b.s >= B.s - 3 && Math.abs(b.x - B.cx) < BOSS_HALF[B.kind] + (b.big ? 0.7 : 0.3)) { this.hitBoss(b); continue; }
      if (k >= 1) { if (b.big) this.burst(b, b.s, null); else { b.land = true; this.hooks.splashAt?.(b.s, b.x, 0); } }
    }
  }

  // 터짐: 작은 풍선은 맞은 한 마리, 큰 풍선은 둘레의 공룡 전부
  burst(b, s, e) {
    b.land = true; b.s = s;
    if (!b.big) { this.damage(e, b.dmg, b, false); return; }
    let n = 0;
    for (const o of this.active) if (o.state === 'charge' && Math.hypot(o.s - s, o.cx - b.x) < b.rad + o.rad) { this.damage(o, b.dmg, b, true); n++; }
    this.hooks.boom?.(s, b.x, b.rad, n);
  }

  // 맞음: 체력이 깎이고 뒤로 밀린다. 0이 되면 잡힌다
  damage(e, dmg, b, heavy) {
    if (!b.v.hit) { b.v.hit = true; if (!b.auto) this.shotHits++; }
    e.hit = Math.min(e.hp, (e.hit ?? 0) + dmg); e.flash = this.t;
    e.rv -= (heavy ? 22 : 6) * e.knock;
    if (!b.auto) { this.combo++; this.comboT = 2.5; }
    const pts = Math.round(HIT_PTS * dmg * this.mult * (b.auto ? 0.5 : 1));
    this.score += pts; this.catchScore += pts;
    this.hooks.splash?.(e, false, heavy, dmg);
    if (e.hit >= e.hp) this.capture(e, b.auto);
  }

  // 잡기: 거품에 갇혀 트레일러로. 우리 차 바로 뒤에서 잡으면 아슬아슬(2배)
  capture(e, auto) {
    const dadX = this.lv.dad(this.dadS);
    const save = !e.practice && e.r < SAVE_GAP && Math.abs(e.cx - dadX) < 4;
    e.state = 'caught'; e.ct = this.t;
    this.caught++; this.caughtBy[e.kind]++;
    if (!e.practice) this.partCatch[this.partOf(e.s0)]++;
    if (auto) this.autoCaught++; else this.combo += save ? 3 : 1;
    const pts = Math.round(e.pts * this.mult * (save ? 2 : 1) * (auto ? 0.5 : 1));
    this.score += pts; this.catchScore += pts;
    if (save) this.saves++;
    this.hooks.capture?.(e, pts, save, auto);
  }

  // 공룡: 풀숲에서 기다림 → 예고 → 우리 차가 지나가면 길로 뛰어들어 뒤쫓음 → (체력 0) 거품에 갇힘 / 우리 차에 닿으면 생명 −1 뒤 달아남
  // r = 우리 차 뒤로 떨어진 거리(m). 아이 차는 r = 30 자리에 있다
  checkEnemies(dt) {
    const lv = this.lv, dadS = this.dadS, dadX = lv.dad(dadS), parking = this.t >= lv.T_DRIVE, E = lv.enemies;
    while (this.eIdx < E.length && E[this.eIdx].s0 - dadS < WARN_GAP) {
      const e = E[this.eIdx++];
      if (this.boss || parking) { e.state = 'gone'; continue; }   // 보스 동안 · 주차 중에는 나오지 않는다(풀숲에 그대로)
      e.state = 'warn'; e.wt = this.t; e.hit = 0;
      this.active.push(e);
      if (!e.practice) { this.spawned++; this.partSpawn[this.partOf(e.s0)]++; }
      this.hooks.warn?.(e);
    }
    let drop = false;
    for (const e of this.active) {
      if (e.state === 'warn') {
        e.cx = e.side * (9 - Math.min(1, (this.t - e.wt) / 1.5) * 0.8);
        if (dadS >= e.s0 - 3) { e.state = 'charge'; e.t0 = this.t; e.r = 3; e.rv = -44; }
        continue;
      }
      if (e.state === 'caught') { e.s = dadS - e.r; if (this.t - e.ct > 1.3) drop = e.gone = true; continue; }
      if (e.state !== 'charge') { drop = e.gone = true; continue; }
      if (parking) { e.state = 'fled'; e.ft = this.t; continue; }
      // 뛰어든 직후엔 우리 차에 뒤처졌다가(rv < 0) 속도가 붙어 다시 따라붙는다. 맞으면 rv 가 깎여 밀려난다
      e.rv += (e.run - e.rv) * Math.min(1, dt * 2.6);
      if (e.r > R_MAX && e.rv < 0) e.rv = 0;
      e.r -= e.rv * dt;
      e.s = dadS - e.r;
      const aimX = dadX + Math.sin((this.t - e.t0) * e.wf + e.off) * e.weave * Math.min(1, e.r / 8);
      e.vx = clamp((aimX - e.cx) * 2.5, -9, 9);
      e.cx += e.vx * dt;
      if (this.vehicle === 'plane') e.y = 1.5 + 7.5 * clamp(e.r / 20, 0, 1);
      if (!e.near && e.r < SAVE_GAP && Math.abs(e.cx - dadX) < 3) { e.near = true; this.threats++; }
      if (e.r < 2.4 && Math.abs(e.cx - dadX) < 2.2) this.hitDad(e);
    }
    if (drop) this.active = this.active.filter(e => !e.gone);
  }

  // 보스: 20여 초 패턴. 그동안 새 공룡은 오지 않는다. 시간이 다 되면 떠난다(못 잡음).
  updateBoss(dt) {
    const lv = this.lv, dadS = this.dadS, dadX = lv.dad(dadS);
    if (!this.boss) {
      const b = lv.bosses.find(x => !x.done && dadS >= x.s - 40);
      if (!b || this.t > lv.T_DRIVE - 8) return;
      this.boss = { b, kind: b.kind, hp: b.hp, max: b.hp, t0: this.t, cx: dadX, s: dadS + 25, r: 15, y: 0, cyc: -1, lane: 0, sweep: false, warnLane: false, vuln: true, tail: false, safe: 0, cycleHit: false, stunCyc: -1, refT: -9 };
      this.hooks.boss?.(this.boss, 'start');
      return;
    }
    const B = this.boss, el = this.t - B.t0, LANE = lv.LANE;
    if (B.kind === 'bronto') {
      // 길을 막고 서서 목으로 차선 하나씩 휩쓴다: 예고 1.2초 → 휩쓸기 0.4초. 빨간 차선을 피하면서 계속 쏜다
      B.s = dadS + 25; B.cx = 0;
      const cyc = Math.floor(el / 2.5), c = el % 2.5;
      if (cyc !== B.cyc) { B.cyc = cyc; B.lane = [0, 1, -1, 1, -1, 0][cyc % 6]; B.cycleHit = false; B.safe = (B.lane === 0 ? 1 : 0) * LANE; }
      B.warnLane = c < 1.2; B.sweep = c >= 1.2 && c < 1.6; B.vuln = true;
      if (this.vehicle === 'car' && B.sweep && !B.cycleHit && Math.abs(this.x - B.lane * LANE) < 2) { B.cycleHit = true; this.hit(); }
    } else if (B.kind === 'trike') {
      // 우리 차 뒤에서 좌우로 오가다 7초마다 우리 차로 돌진한다. 돌진 중에 큰 물풍선을 맞히면 멈칫하고(두 배) 물러난다
      const cyc = Math.floor(el / 7), c = el % 7;
      if (cyc !== B.cyc) { B.cyc = cyc; B.cycleHit = false; B.told = false; }
      const rush = c > 4 && c < 5.8 && B.stunCyc !== cyc;
      if (c > 3 && !B.told && B.stunCyc !== cyc) { B.told = true; this.hooks.boss?.(B, 'rush'); }
      B.r += ((rush ? 2.5 : 15) - B.r) * Math.min(1, dt * (rush ? 2.2 : 3));
      B.s = dadS - B.r;
      B.cx += ((rush ? dadX : dadX + Math.sin(el * 0.9) * LANE * 1.3) - B.cx) * Math.min(1, dt * 2.5);
      B.sweep = rush; B.warnLane = c > 3 && c <= 4 && B.stunCyc !== cyc; B.vuln = true; B.safe = B.cx;
      if (rush && !B.cycleHit && B.r < 4) { B.cycleHit = true; this.bumpDad(); }
    } else {
      // 스테고: 꼬리를 든 1.1초(2.4초마다)만 맞는다. 꼬리를 내렸을 때 맞은 풍선은 튕겨 되돌아온다
      B.r = 13; B.s = dadS - B.r; B.cx = dadX + Math.sin(el * 0.7) * LANE;
      B.tail = el % 2.4 < 1.1; B.vuln = B.tail; B.safe = B.cx;
    }
    // 되돌아온 풍선이 아이 탈것에 닿으면 피격
    for (const b of this.balloons) if (b.back && Math.abs(b.s - this.ks) < 2 && Math.abs(b.x - this.x) < 1.8) { b.age = 9; this.hit(); }
    if (B.hp <= 0) {
      const pts = Math.round(BOSS_PTS * this.mult);
      this.score += pts; this.catchScore += pts; this.combo += 5; this.comboT = 2.5;
      B.b.done = true; this.bossesBeaten.push(B.kind); this.bossFriends.push(B.kind);
      this.hooks.boss?.(B, 'down', pts);
      this.boss = null;
    } else if (el > B.b.span) {
      B.b.done = true;
      this.hooks.boss?.(B, 'leave');
      this.boss = null;
    }
  }

  hitBoss(b) {
    const B = this.boss;
    b.land = true; b.s = B.s;
    if (!B.vuln) {
      // 스테고가 꼬리를 내렸을 때: 풍선이 튕겨 되돌아온다(0.45초에 하나만)
      if (B.kind === 'stego' && this.t - B.refT > 0.45) { B.refT = this.t; this.balloons.push({ s: B.s - 2, x: b.x, y: 1.3, age: 0, life: 1.2, back: true, size: 1, dmg: 0, v: b.v }); this.hooks.boss?.(B, 'bounce'); }
      else this.hooks.splashAt?.(B.s, b.x, 1.5);
      return;
    }
    if (!b.v.hit) { b.v.hit = true; if (!b.auto) this.shotHits++; }
    // 보스는 몸이 커서 2·3연발이 전부 꽂힌다 → 같은 묶음의 둘째 발부터는 1/4만 먹는다(3연발이면 1.5배)
    let dmg = b.v.boss ? b.dmg * 0.25 : b.dmg;
    b.v.boss = true;
    if (B.kind === 'trike' && B.sweep && b.big) { dmg *= 2; B.stunCyc = B.cyc; this.hooks.boss?.(B, 'stun'); }
    B.hp -= dmg; B.flash = this.t;
    if (!b.auto) { this.combo++; this.comboT = 2.5; }
    const pts = Math.round(HIT_PTS * dmg * this.mult * (b.auto ? 0.5 : 1));
    this.score += pts; this.catchScore += pts;
    this.hooks.splash?.(B, true, !!b.big, dmg);
  }

  checkObstacles() {
    const ks = this.ks;
    for (const o of this.lv.obstacles) {
      if (o.s < ks - 3) continue;
      if (o.s > ks + 3) break;
      if (Math.abs(o.s - ks) < 1.6 && Math.abs(this.x - o.x) < (o.kind === 'puddle' ? 1.9 : 1.4)) (this.lv.mode === 'dino' ? this.bumpCone() : this.hit());
    }
  }
  // 고깔에 부딪힘(슈팅): 생명은 그대로. 덜컹하며 0.5초 못 쏘고 콤보가 5 깎인다(생명은 우리 차를 지키는 데만 쓴다)
  bumpCone() {
    if (this.inv > 0) return;
    this.inv = 0.8; this.throwCd = 0.5; this.holdT = 0;
    this.combo = Math.max(0, this.combo - 5);
    this.hooks.cone?.();
  }

  // 아이 탈것 피격
  hit() {
    if (this.inv > 0) return;
    this.inv = 1.5;
    this.hooks.hit?.();
    this.loseLife();
  }

  // 우리 차 피격: 공룡은 숲으로 달아나고 생명 −1. 연습 공룡은 생명을 깎지 않는다
  hitDad(e) {
    e.state = 'fled'; e.ft = this.t;
    if (this.dadInv > 0) return;
    this.dadInv = 0.6;
    this.hooks.dadHit?.(e);
    if (e.practice) return;
    this.dadHits++;
    this.loseLife();
  }
  // 보스가 우리 차를 들이받음
  bumpDad() {
    if (this.dadInv > 0) return;
    this.dadInv = 0.6;
    this.hooks.dadHit?.(null);
    this.dadHits++;
    this.loseLife();
  }

  // 생명 0이면 점수 −20%(보이게) 후 생명을 채워 계속한다. 게임오버 없음
  loseLife() {
    this.lives--; this.hits++; this.combo = 0;
    if (this.lives > 0) return;
    const before = this.score;
    this.respawns++; this.score = Math.floor(this.score * 0.8); this.lives = 3; this.inv = 2.5;
    this.dadInv = 5;   // 다시 출발 뒤 5초는 우리 차도 안 맞는다
    this.x = this.lv.dad(this.s + 30); this.z = 0;
    this.hooks.wipe?.(before, this.score, '괜찮아! 우리 차 옆에서 다시 출발');
  }

  finish() {
    this.finished = true;
    // 주차선 가운데(우리 차 옆 칸 x=0)에 가까울수록 보너스
    this.parkBonus = Math.round(Math.max(0, 1 - Math.abs(this.x) / 6) * 500);
    this.score += this.parkBonus;
    // 별: 공룡 잡기 = 나온 공룡 중 잡은 비율 · 길 따라가기 = 지난 고리 비율
    const got = this.partCatch[0] + this.partCatch[1] + this.partCatch[2];
    this.rate = this.lv.mode === 'dino' ? (this.spawned ? got / this.spawned : 0) : (this.totalRings ? this.ringsHit / this.totalRings : 0);
    this.grade = this.lv.mode === 'dino' ? (this.rate >= 0.75 ? 3 : this.rate >= 0.5 ? 2 : 1) : (this.rate >= 0.8 ? 3 : this.rate >= 0.55 ? 2 : 1);
    this.hooks.finish?.(this);
  }

  // 카드 발급에 넘기는 결과. byPart = 길을 셋으로 나눈 구간별 성과(공룡 잡기: 잡은 비율 · 길 따라가기: 고리 비율)
  result() {
    const dino = this.lv.mode === 'dino';
    const byPart = dino ? this.partSpawn.map((n, i) => (n ? this.partCatch[i] / n : 1)) : this.partAll.map((n, i) => (n ? this.partHit[i] / n : 0));
    return {
      finished: this.finished, hits: this.hits, ringsHit: this.ringsHit, totalRings: this.totalRings, supplies: this.supplies,
      goldHit: { ...this.goldHit }, bossesBeaten: [...this.bossesBeaten], saves: this.saves, caught: this.caught, caughtBy: { ...this.caughtBy }, autoCaught: this.autoCaught,
      vehicle: this.vehicle, ringsByPart: byPart, shots: this.shots, accuracy: this.accuracy, rate: this.rate,
    };
  }
}
