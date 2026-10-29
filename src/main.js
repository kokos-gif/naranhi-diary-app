// 화면 흐름(기록 → 게임 → 결과), 입력, 효과음, HUD.
import { loadLog } from './source.js';
import { buildLevel } from './level.js';
import { Game } from './game.js';
import { Stage } from './scene.js';
import { makeMap } from './map2d.js';
import { STYLE1 as SKIN } from './skins.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const input = { tx: 0, ty: 0, star: false };
const keys = new Set();
let log, level, game, stage, mini, raf = 0, last = 0, logId = 'A', paused = false, frames = 0, fpsT = 0, fps = 0;

function show(id) { for (const s of ['record', 'game', 'result']) $(s).hidden = s !== id; }

async function openRecord(id) {
  logId = id;
  log = await loadLog(id);
  document.querySelectorAll('[data-log]').forEach(b => b.classList.toggle('on', b.dataset.log === id));
  $('recTitle').textContent = `${log.date} · ${log.title}`;
  makeMap($('recMap'), log, { big: true }).draw(null);
  const s = log.summary, h = Math.floor(log.durationMin / 60), m = Math.round(log.durationMin % 60);
  $('recSummary').innerHTML = [
    ['서울 → 대전', `${h}시간 ${m}분 · ${log.totalKm.toFixed(0)}km`],
    ['터널', `${s.tunnels}개`],
    ['휴게소', `${s.rests}곳`],
    ['비 온 구간', s.rains ? `${s.rains}곳` : '없음'],
    ['충전', s.charge ? `${s.charge.from}% → ${s.charge.to}%` : '없음'],
    ['기록 종류', '시연용 가상 기록'],
  ].map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join('');
  show('record');
}

// 효과음: 파일 없이 브라우저에서 바로 만든다
let ac;
function tone(f, d = 0.12, type = 'sine', vol = 0.12, f2 = f) {
  try {
    ac ??= new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  } catch { /* 소리가 막혀도 게임은 계속한다 */ }
}
const sfx = {
  ring: gold => { if (gold) { tone(880, 0.12, 'triangle', 0.12, 1320); setTimeout(() => tone(1320, 0.15, 'triangle', 0.1, 1760), 80); } else tone(990, 0.08, 'sine', 0.07, 1180); },
  hit: () => tone(190, 0.28, 'sawtooth', 0.12, 70),
  friend: () => tone(520, 0.18, 'square', 0.05, 1040),
  star: () => tone(400, 0.5, 'triangle', 0.12, 1600),
  land: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.1), i * 120)),
};

let toastTimer = 0;
function toast(text, ms = 2200) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms);
}
function flash() { $('flash').classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => $('flash').classList.remove('on'))); }

const hooks = {
  toast: text => toast(text),
  ring: r => sfx.ring(!!r.gold),
  hit: () => { sfx.hit(); stage.shake = 0.35; flash(); },
  friend: () => { sfx.friend(); toast(SKIN.friendText, 900); },
  star: () => { sfx.star(); toast('아빠 별! 5초 동안 물풍선이 넓게 나가고 고리가 끌려와요'); },
  phase: (i, name) => { $('phase').textContent = name; },
  finish: g => { sfx.land(); setTimeout(() => showResult(g), 1000); },
};

function start() {
  level = buildLevel(log);
  game = new Game(level, hooks);
  show('game');
  stage ??= new Stage($('view'), SKIN);
  stage.resize();
  stage.load(level);
  mini = makeMap($('mini'), log);
  Object.assign(input, { tx: 0, ty: 0, star: false });
  $('phase').textContent = '조작 익히기';
  $('chargeInfo').textContent = level.charge.from != null ? `⚡ 충전 ${level.charge.from}% → ${level.charge.to}% 동안 한 판` : '';
  paused = false;
  toast('아빠 비행기(반투명)를 따라 고리를 지나가요!', 3000);
  cancelAnimationFrame(raf);
  last = performance.now();
  raf = requestAnimationFrame(loop);
}

function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  frames++; fpsT += dt;
  if (fpsT >= 1) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
  if (document.hidden || paused) return;
  const kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  const ky = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
  if (kx || ky) { input.tx = clamp(input.tx + kx * dt * 1.8, -1, 1); input.ty = clamp(input.ty + ky * dt * 1.8, -1, 1); }
  game.update(dt, input);
  stage.render(game, dt);
  hud();
}

const cache = {};
function setText(id, v) { v = String(v); if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }
function hud() {
  const rem = Math.max(0, level.T_END - game.t);
  setText('clock', `${Math.floor(rem / 60)}:${String(Math.floor(rem % 60)).padStart(2, '0')}`);
  $('bar').style.width = `${(game.t / level.T_END) * 100}%`;
  setText('lives', '♥'.repeat(game.lives) + '♡'.repeat(3 - game.lives));
  setText('score', game.score.toLocaleString());
  setText('combo', game.combo >= 3 ? `고리 연속 ${game.combo}` : '');
  setText('starN', game.stars);
  $('star').classList.toggle('ready', game.stars > 0 && game.starTime === 0);
  $('star').classList.toggle('active', game.starTime > 0);
  mini.draw((game.s / level.L) * log.chargeDist);
}

function showResult(g) {
  cancelAnimationFrame(raf);
  const s = log.summary;
  $('stars').textContent = '★'.repeat(g.grade) + '☆'.repeat(3 - g.grade);
  $('resTitle').textContent = ['', '아빠 길을 따라왔어요', '아빠와 나란히 날았어요', '아빠 길을 완벽하게 지켰어요'][g.grade];
  $('resList').innerHTML = [
    ['점수', g.score.toLocaleString()],
    ['함께 완주율', `${Math.round(g.rate * 100)}%`],
    ['지난 고리', `${g.ringsHit} / ${g.totalRings}`],
    ['친구가 된 익룡', `${g.friends}마리`],
    ['착륙 보너스', `${g.landingBonus}`],
    ['다시 출발', `${g.respawns}번`],
  ].map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join('');
  const places = [`터널 ${s.tunnels}개`, s.rests ? `휴게소 ${s.rests}곳` : '', s.rains ? '비 오는 길' : ''].filter(Boolean).join(', ');
  $('journey').textContent = `${log.date}, 아빠가 달린 서울→대전 ${Math.round(log.chargeDist / 1000)}km를 함께 날았어. ${places}을 지나 아빠 차가 충전 중인 충전소에 내렸어.`;
  show('result');
}

// 입력: 마우스는 움직이기만 해도, 터치는 누른 채로 따라간다
const view = $('view');
let dragging = false;
function aim(e) {
  const r = view.getBoundingClientRect();
  input.tx = clamp((((e.clientX - r.left) / r.width) * 2 - 1) * 1.3, -1, 1);
  input.ty = clamp((1 - ((e.clientY - r.top) / r.height) * 2) * 1.3 + 0.25, -1, 1);
}
view.addEventListener('pointerdown', e => { dragging = true; view.setPointerCapture(e.pointerId); aim(e); });
view.addEventListener('pointermove', e => { if (dragging || e.pointerType === 'mouse') aim(e); });
view.addEventListener('pointerup', () => { dragging = false; });
$('star').addEventListener('pointerdown', e => { e.stopPropagation(); input.star = true; });
addEventListener('keydown', e => {
  if (e.code === 'Space') { input.star = true; e.preventDefault(); }
  else if (e.code === 'Escape' && game && !game.finished) { paused = !paused; toast(paused ? '일시정지 · Esc로 계속' : '계속!', paused ? 60000 : 800); }
  else keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));

document.querySelectorAll('[data-log]').forEach(b => b.addEventListener('click', () => openRecord(b.dataset.log)));
$('play').addEventListener('click', start);
$('again').addEventListener('click', start);
$('back').addEventListener('click', () => openRecord(logId));

// 개발 확인용: 주소 끝에 ?qa
if (new URLSearchParams(location.search).has('qa')) {
  window.__pleos = { get game() { return game; }, get level() { return level; }, get fps() { return fps; }, skip(t) { game.t = t; }, start, openRecord };
}

openRecord('A').catch(err => { $('recTitle').textContent = `기록을 불러오지 못했습니다: ${err.message}`; });
