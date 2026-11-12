// UFO 놀이 시작점 (2026-11-11 · r2): 화면 잠금 → 여정 읽기 → 판 시작. 판 자체는 game.js · 잠금은 gate.js · 여정 공급은 journey.js.
//   ?journey=<id>(또는 ?log=<id>) = 그 여정. 아무것도 없으면 시연 기록 C1(평택 → 구미)을 연다. 모르는 id 를 C1 으로 바꾸지 않는다(실패 화면).
//   ?len=short|long = 판 길이 · ?bot=idle|low|mid|pro = 시험 판(저장 안 함) · ?save = 시험 보관함에 저장 · ?host=android = Native 모드(이 탭에 기억)
//   새 여행 기록 알림(window.pleosJourneysChanged)은 진행 중인 판을 바꾸지 않는다. 결과 화면에 한 줄로만 알린다.
import { makeGate } from './gate.js';
import { loadJourney, JourneyError } from './journey.js';
import { backHref } from '../../src/activities.js';

const qs = new URLSearchParams(location.search), $ = id => document.getElementById(id);
const gate = makeGate();
window.pleosJourneysChanged = id => { window.__ufoNewJourney = String(id ?? '') || 'new'; };
const JID = qs.get('journey') ?? qs.get('log') ?? 'C1';
const back = backHref('ufo', JID, qs.get('from'), '../');   // 같은 여행으로: 일기에서 왔으면 그 일기, 아니면 지도 위 그 여행의 UFO 카드(src/activities.js)
$('startSub').textContent = '불러오는 중…';
try {
  const log = await loadJourney(JID, { native: gate.native });
  const { startGame } = await import('./game.js');
  startGame({ log, gate, qs, back });
} catch (e) {
  const known = e instanceof JourneyError;
  $('start').hidden = true; $('fail').hidden = false;
  $('failTitle').textContent = known && e.code === 'no-route' ? '이 여행으로는 길 놀이를 만들 수 없어요' : '여행 기록을 열지 못했어요';
  $('failMsg').textContent = `${known ? e.message : '놀이를 준비하다 문제가 생겼어요.'} 일기와 이동 기록은 그대로예요.`;
  $('failBack').href = back;
  if (!known) console.error(e);
}
