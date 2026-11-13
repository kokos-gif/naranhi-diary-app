// PC 웹의 명시적 QA 모드에서만 설치하는 공룡 놀이 검사 도구.
// 규칙 진행과 화면 검사는 호출자가 전달한 현재 잠금·일시정지 조건을 따른다.
export function installDinoDevTools({
  state: G, signals: sig, inspect, update, render, canAdvance, canInspect,
  pause, resume, useSkill, pickCar, getMood, resetCamera,
}, target = window) {
  const api = {
    ...inspect, G, sig, pause, resume, useSkill, pickCar,
    get mood() { return getMood(); },

    step(n = 60, d = 1 / 60) {
      for (let i = 0; i < n && canAdvance(); i++) update(d);
    },

    run(n = 60, d = 1 / 60) {
      for (let i = 0; i < n && canAdvance(); i++) {
        const dt = update(d);
        if (dt === null) break;
        if (canInspect()) render(dt, d);
      }
    },

    until(fn, maxSec = 60) {
      for (let i = 0; i < maxSec * 60 && canAdvance() && !fn(G); i++) update(1 / 60);
      return +G.t.toFixed(1);
    },

    snap() {
      if (canInspect()) {
        resetCamera();
        render(0, 1 / 60);
        render(0, 1 / 60);
      }
      return +G.t.toFixed(1);
    },

    stat() {
      return {
        t: Math.round(G.t), hp: Math.round(G.hp), minHp: Math.round(G.minHp),
        heat: +G.heat.toFixed(1), heatMax: +G.heatMax.toFixed(1),
        respawns: G.respawns,
        dmg: Object.fromEntries(Object.entries(G.damageBy).map(([key, n]) => [key, Math.round(n)])),
        clingSec: +G.clingT.toFixed(1), caught: G.caught, grades: G.grades,
        skills: G.skills, blocks: G.blocks, shots: G.shots, hits: G.hits, score: G.score,
      };
    },

    // 10초마다 체력을 수집한다. 잠금·일시정지·완료 상태에서는 더 진행하지 않는다.
    sim(total = 186) {
      const hp = [];
      for (let s = 0; s < total && canAdvance(); s += 10) {
        this.step(600);
        hp.push(Math.round(G.hp));
      }
      return { every10s: hp.join(' '), ...this.stat() };
    },
  };
  target.__v2 = api;
  return api;
}
