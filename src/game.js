// 게임 규칙: 생명·점수·고리·상대·장애물·아빠 별·착륙. 그리기는 모른다.
import { PHASES, phaseAt } from './level.js';

const MAX_STARS = 3, MAX_SUPPLY = 2;

export class Game {
  constructor(level, hooks = {}) {
    this.lv = level;
    this.hooks = hooks;
    Object.assign(this, {
      t: 0, s: 0, x: 0, y: 0, vx: 0, lives: 3, score: 0, combo: 0, stars: 0, starsEarned: 0, starTime: 0, inv: 0,
      ringsHit: 0, friends: 0, respawns: 0, supplies: 0, landingBonus: 0, finished: false, phase: 0, rain: false,
      balloons: [], fireCd: 0, ringIdx: 0, markIdx: 0, landingY0: null, grade: 0, rate: 0,
    });
    const notes = [
      ...level.tunnels.map(t => ({ s: t.s1 - 40, text: '터널! 금색 고리를 지나면 아빠 별이 생겨요' })),
      ...level.rests.map(r => ({ s: r.s - 140, text: '아빠가 쉬어 간 휴게소 · 금색 고리는 보급이에요' })),
      ...level.rains.map(r => ({ s: r.s1, text: '아빠가 비를 만난 길이에요' })),
      ...level.marks.map(m => ({ s: m.s - 60, text: m.kind === 'window_open' ? '아빠가 창문을 연 곳 · 깃발이 펄럭여요' : '아빠가 천천히 멈춘 곳 · 구름 띠' })),
      { s: level.V * level.T_FLY - 10, text: '충전소가 보여요! 가운데 노란 점에 맞춰 내려요' },
    ];
    this.notes = notes.sort((a, b) => a.s - b.s);
  }

  get totalRings() { return this.lv.rings.length; }

  update(dt, input) {
    if (this.finished) return;
    const lv = this.lv;
    this.t = Math.min(lv.T_END, this.t + dt);
    this.s = lv.V * this.t;
    const p = phaseAt(this.t);
    if (p !== this.phase) { this.phase = p; this.hooks.phase?.(p, PHASES[p].name); }

    const landing = this.t >= lv.T_FLY;
    const tx = input.tx * 11;
    const nx = this.x + (tx - this.x) * Math.min(1, dt * 6);
    this.vx = (nx - this.x) / Math.max(dt, 1e-3);
    this.x = nx;
    if (landing) {
      if (this.landingY0 === null) this.landingY0 = this.y;
      const k = (this.t - lv.T_FLY) / (lv.T_END - lv.T_FLY);
      this.y = this.landingY0 + (-19.5 - this.landingY0) * k * k;
    } else {
      this.y += (input.ty * 6 - this.y) * Math.min(1, dt * 6);
    }

    this.inv = Math.max(0, this.inv - dt);
    this.starTime = Math.max(0, this.starTime - dt);
    if (input.star) {
      input.star = false;
      if (this.stars > 0 && this.starTime === 0 && !landing) { this.stars--; this.starTime = 5; this.hooks.star?.(); }
    }
    this.rain = lv.rains.some(r => this.s >= r.s1 && this.s <= r.s2);
    while (this.markIdx < this.notes.length && this.notes[this.markIdx].s <= this.s) this.hooks.toast?.(this.notes[this.markIdx++].text);

    this.checkRings();
    if (!landing) this.fire(dt);
    this.moveBalloons(dt);
    this.checkEnemies();
    this.checkObstacles();
    if (this.t >= lv.T_END) this.finish();
  }

  checkRings() {
    const rings = this.lv.rings, magnet = this.starTime > 0;
    while (this.ringIdx < rings.length && rings[this.ringIdx].s <= this.s) {
      const r = rings[this.ringIdx++];
      if (Math.hypot(this.x - r.x, this.y - r.y) < (magnet ? 9 : 2.6)) {
        r.state = 1; this.ringsHit++; this.combo++;
        this.score += Math.round((r.gold ? 150 : 50) * (1 + Math.min(this.combo, 10) * 0.1));
        if (r.gold === 'tunnel' && this.starsEarned < MAX_STARS) { this.stars++; this.starsEarned++; this.hooks.toast?.('아빠 별을 얻었어요! 별 버튼(스페이스)을 눌러요'); }
        if (r.gold === 'rest' && this.supplies < MAX_SUPPLY) {
          this.supplies++;
          if (this.lives < 3) { this.lives++; this.hooks.toast?.('보급! 생명 +1'); } else { this.score += 100; this.hooks.toast?.('보급! 생명이 가득해서 점수 +100'); }
        }
        this.hooks.ring?.(r);
      } else {
        r.state = 2; this.combo = 0;
      }
    }
  }

  fire(dt) {
    this.fireCd -= dt;
    if (this.fireCd > 0) return;
    const star = this.starTime > 0;
    this.fireCd = star ? 0.12 : 0.22;
    for (const dx of star ? [-2.5, 0, 2.5] : [0]) this.balloons.push({ s: this.s + 2, x: this.x + dx, y: this.y - 0.4, life: 1.5 });
  }

  moveBalloons(dt) {
    const v = this.lv.V + 110;
    for (const b of this.balloons) { b.s += v * dt; b.life -= dt; }
    this.balloons = this.balloons.filter(b => b.life > 0);
  }

  checkEnemies() {
    for (const e of this.lv.enemies) {
      if (e.s < this.s - 30) continue;
      if (e.s > this.s + 330) break;
      e.cx = e.x + Math.sin(this.t * 1.3 + e.off) * 1.5;
      e.cy = e.y + Math.sin(this.t * 2 + e.off) * 0.8;
      if (e.state !== 'angry') continue;
      for (const b of this.balloons) {
        if (b.life > 0 && Math.abs(b.s - e.s) < 2.5 && Math.hypot(b.x - e.cx, b.y - e.cy) < 2.3) {
          b.life = 0; e.hp--; e.flash = this.t;
          if (e.hp <= 0) { e.state = 'friend'; e.ft = this.t; this.friends++; this.score += 100; this.hooks.friend?.(e); break; }
        }
      }
      if (e.state === 'angry' && Math.abs(e.s - this.s) < 1.8 && Math.hypot(this.x - e.cx, this.y - e.cy) < 2) this.hit();
    }
  }

  checkObstacles() {
    for (const o of this.lv.obstacles) {
      if (o.s < this.s - 3) continue;
      if (o.s > this.s + 3) break;
      const hit = o.kind === 'cloud'
        ? Math.abs(o.s - this.s) < 2.4 && Math.hypot(this.x - o.x, this.y - o.y) < 2.6
        : Math.abs(o.s - this.s) < 1.6 && Math.abs(this.x - o.x) < 1.7 && this.y < o.top + 0.6;
      if (hit) this.hit();
    }
  }

  hit() {
    if (this.inv > 0) return;
    this.lives--; this.combo = 0; this.inv = 1.5;
    this.hooks.hit?.();
    if (this.lives <= 0) {
      this.respawns++; this.score = Math.floor(this.score * 0.8); this.lives = 3; this.inv = 2.5;
      this.x = this.lv.g(this.s + 30); this.y = this.lv.h(this.s + 30);
      this.hooks.toast?.('아빠 옆에서 다시 출발! 점수 -20%');
    }
  }

  finish() {
    this.finished = true;
    this.landingBonus = Math.round(Math.max(0, 1 - Math.abs(this.x) / 8) * 500);
    this.score += this.landingBonus;
    this.rate = this.ringsHit / this.totalRings;
    this.grade = this.rate >= 0.8 ? 3 : this.rate >= 0.55 ? 2 : 1;
    this.hooks.finish?.(this);
  }
}
