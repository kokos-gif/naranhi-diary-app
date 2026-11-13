// 카드 상세의 첫 터치·이전 포인터 좌표와 수집함 보유 상태별 이동 회귀검사.
// 실행: node tools/check-card-navigation.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { PLACES } from '../lab/city-card2/places.js';
import { PUBLIC_IDS } from '../src/trips.js';

const root = new URL('../', import.meta.url);
const part = (source, from, to) => {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, `검사 대상 누락: ${from}`);
  return source.slice(start, end);
};
let tests = 0;
const check = (name, fn) => { fn(); tests++; console.log(`통과 · ${name}`); };
function controls(source, city = false) {
  const handlers = new Map(), st = { focus: -1, dive: 0, flip: false, px: 0, py: 0 };
  const context = vm.createContext({
    st, camera: { fov: 30, aspect: 1280 / 720 }, cam: { x: 0, z: 6 },
    cards: [-1.36, 0, 1.36].map(x => ({ x })), innerWidth: 1280, innerHeight: 720,
    canvas: { addEventListener: (event, fn) => handlers.set(event, fn) },
    addEventListener: (event, fn) => handlers.set(event, fn), sync() {}, clamp: v => Math.max(0, Math.min(1, v)),
  });
  vm.runInContext(part(source, city ? 'const side =' : 'const under =', "btnIn.addEventListener('click'"), context);
  return { st, click: x => handlers.get('click')({ clientX: x, clientY: 360 }), move: x => handlers.get('pointermove')({ clientX: x, clientY: 360 }) };
}
for (const [label, file, city] of [
  ['도시', 'lab/city-card2/deep.js', true],
  ['날씨', 'lab/weather-card/main.js', false],
  ['맛집·축제', 'lab/food-card/main.js', false],
]) {
  const source = await readFile(new URL(file, root), 'utf8');
  const positions = city ? [200, 1080] : [-1.36, 0, 1.36].map(x => (1 + x / (Math.tan(Math.PI / 12) * (1280 / 720) * 6)) * 640);
  check(`${label}: pointermove 없는 첫 탭이 누른 카드를 선택`, () => {
    for (const [expected, x] of positions.entries()) {
      const c = controls(source, city); c.click(x); assert.equal(c.st.focus, expected);
    }
  });
  check(`${label}: 다른 곳에 있던 포인터보다 현재 탭 좌표를 우선`, () => {
    const c = controls(source, city); c.move(positions.at(-1)); c.click(positions[0]); assert.equal(c.st.focus, 0);
  });
  check(`${label}: 확대 후 다시 누르면 전체 카드로 복귀`, () => {
    const c = controls(source, city); c.click(positions[0]); c.click(positions.at(-1)); assert.equal(c.st.focus, -1);
  });
  check(`${label}: 카드 안에서 누르면 선택을 유지하고 밖으로 복귀`, () => {
    const c = controls(source, city); c.st.focus = 0; c.st.dive = 1; c.click(positions.at(-1));
    assert.equal(c.st.dive, 0); assert.equal(c.st.focus, 0);
  });
}
const collect = await readFile(new URL('src/collect.js', root), 'utf8');
function citySlot(raw) {
  const context = vm.createContext({
    PLACES, tripIds: () => [...PUBLIC_IDS], localStorage: { getItem: () => raw },
    TRIP: null, FAIL: '읽기 실패', RETRY: '<button>다시 불러오기</button>',
    pickTrip: () => '<a href="./home.html">여행 고르기</a>',
    howBox: (message, action) => `<div>${message}${action}</div>`,
  });
  vm.runInContext(part(collect, 'const esc =', '// ── 들어온 주소')
    + part(collect, 'const CITY_KEY =', '// 대표 도시 카드에')
    + part(collect, 'function slotHTML(', '// ── 관광지 카드(11/12):')
    + ';this.html=citySlot().html;', context);
  return context.html;
}
for (const [name, raw] of [
  ['미보유', null],
  ['강릉 카드 보유', JSON.stringify({ gangneung: { visits: ['G1'], last: 'G1', at: '2026-11-15T13:00:00' } })],
]) {
  check(`수집함 ${name}: 도시 9개가 독립 상세 링크를 유지`, () => {
    const html = citySlot(raw);
    const links = [...html.matchAll(/<a class="mc city mini[^\"]*" href="([^\"]+)"/g)].map(m => m[1]);
    assert.equal(links.length, 9); assert.equal(new Set(links).size, 9);
    for (const p of PLACES.filter(p => p.kind !== 'spot')) assert.ok(links.includes(`./lab/city-card2/deep.html?city=${encodeURIComponent(p.id)}`));
    assert.doesNotMatch(html, /class="hit"/); // 섹션 전체를 덮는 이동 링크가 카드 클릭을 가리지 않아야 한다.
    if (raw) assert.match(html, /class="chip"[^>]*href="\.\/home\.html\?trip=G1&card=place"/);
  });
}
console.log(`카드 이동 ${tests}건 통과`);
