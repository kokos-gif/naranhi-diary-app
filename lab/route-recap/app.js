// 경로 다시 보기(서울 → 강릉 시연 기록). 모델 · 그리기는 아래 try 안에서 불러온다 — 못 불러오면 "경로를 불러오지 못했어요" + 다시 불러오기 + 돌아가기
let DATA,DURATION,clamp,phaseAt,snapshot,render,renderCard,setPassage;

const canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d');
const play=document.querySelector('#play'),seek=document.querySelector('#seek'),download=document.querySelector('#download');
const status=document.querySelector('#status'),title=document.querySelector('#record-title'),detail=document.querySelector('#record-detail');
const storageKey='route-recap-prototype:gangneung:card:v1';   // 저장 키 · 형식은 그대로(앱 통합 저장은 이번 범위 밖)
const query=new URLSearchParams(location.search),renderMode=query.has('render');
// 돌아가기: ?from=home → 지도 위 그 여행 카드, ?from=diary → 그 여행의 일기, 쿼리가 없으면 지금처럼 홈(G1)
const from=query.get('from'),trip=query.get('trip')||'G1';
const back=from==='diary'?{href:`../../index.html?diary=${encodeURIComponent(trip)}`,label:'일기로 돌아가기'}
  :from==='home'?{href:`../../home.html?trip=${encodeURIComponent(trip)}&card=place`,label:'지도로 돌아가기'}
  :{href:'../../home.html?trip=G1',label:'지도로 돌아가기'};
{const a=document.querySelector('#back');a.href=back.href;a.setAttribute('aria-label',`나란히 다이어리 · ${back.label}`);document.querySelector('#back-text').textContent=back.label;}
let time=0,playing=false,frame=0,last=0,completed=false,lastPhase=-1,ready=false;
// 저장 상태(재생 완료와 따로 센다): none = 저장 시도 없음 · saved = 방금 저장함 · kept = 전에 저장해 둔 요약을 읽음 · failed = 저장하지 못함
let store='none';
const STORE_TEXT={saved:'이 브라우저에 저장했어요 · 이미지로도 저장할 수 있어요',kept:'이 브라우저에 저장해 둔 요약이에요 · 이미지로도 저장할 수 있어요',failed:'저장하지 못했어요. 이미지로 저장할 수 있어요'};
const HOWTO='재생 ▶ · 장면 버튼 · 재생 위치 막대로 원하는 곳부터 볼 수 있어요';
const hm=s=>{const m=Math.round(s/60);return m>=60?`${Math.floor(m/60)}시간 ${m%60}분`:`${m}분`;};
const summary=()=>`${Math.round(DATA.distanceMeters/1000)}km · ${hm(DATA.durationSeconds)} · 정차 ${Math.round(DATA.stops[0].durationSeconds/60)}분 포함`;
const portrait=window.matchMedia('(max-width: 600px)');
function size(){canvas.width=portrait.matches?900:1600;canvas.height=portrait.matches?1200:900;if(ready)draw();}
function saveCard(){
  completed=true;
  try{localStorage.setItem(storageKey,JSON.stringify(snapshot()));store='saved';}
  catch{store='failed';}
  updateCaption();
}
// 끝까지 보았을 때의 안내: 저장에 성공했을 때만 "저장했어요"라고 한다
const finishNote=()=>store==='failed'?'재생을 마쳤어요. 저장하지 못했어요 — 「이미지로 저장」은 할 수 있어요.':store==='none'?'재생을 마쳤어요.':'재생을 마쳤어요. 이 브라우저에 저장했어요.';
function updateCaption(){
  if(time>=DURATION){
    title.textContent='서울 → 강릉 이동 요약';
    detail.textContent=STORE_TEXT[store]??summary();
  }else{
    title.textContent=`서울 → 강릉 · ${summary()}`;
    detail.textContent=completed?(STORE_TEXT[store]??HOWTO):HOWTO;
  }
  download.disabled=!completed;
}
function draw(){
  render(ctx,canvas.width,canvas.height,time);
  seek.value=String(time);seek.setAttribute('aria-valuetext',`${Math.floor(time)}초 / 30초`);
  document.querySelector('#elapsed').textContent=`00:${String(Math.floor(time)).padStart(2,'0')}`;
  const phase=phaseAt(time);
  if(phase!==lastPhase){
    document.querySelectorAll('.chapters button').forEach((b,i)=>{b.classList.toggle('active',i===phase);if(i===phase)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
    document.querySelector('#phase-label').textContent=['30초 경로 다시 보기','기록 시각에 맞춘 재생','경로 · 시간 · 정차','한 장의 기록'][phase];
    lastPhase=phase;
  }
  document.querySelector('#play-text').textContent=playing?'일시 정지':time>=DURATION?'다시 재생':time>0?'이어 재생':'경로 다시 보기';
  document.querySelector('#play-icon').textContent=playing?'Ⅱ':time>=DURATION?'↺':'▶';
  play.setAttribute('aria-pressed',String(playing));
}
function pause(){playing=false;cancelAnimationFrame(frame);frame=0;draw();}
function tick(now){
  if(!playing)return;
  if(last)time=Math.min(DURATION,time+(now-last)/1000);
  last=now;
  if(time>=DURATION){playing=false;frame=0;saveCard();status.textContent=finishNote();draw();return;}
  draw();frame=requestAnimationFrame(tick);
}
function start(){
  if(time>=DURATION)time=0;
  playing=true;last=0;status.textContent='';updateCaption();draw();frame=requestAnimationFrame(tick);
}
function go(value,{save=true}={}){
  if(!ready)return;   // 경로를 불러오기 전에는 장면 버튼을 눌러도 아무것도 하지 않는다
  playing=false;cancelAnimationFrame(frame);frame=0;time=clamp(Number(value)||0,0,DURATION);
  if(time>=DURATION&&save)saveCard();
  updateCaption();draw();
}
play.addEventListener('click',()=>playing?pause():start());
seek.addEventListener('input',()=>go(seek.value));
document.querySelectorAll('[data-time]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.time)));
document.querySelector('#finish').addEventListener('click',()=>{go(DURATION);status.textContent=finishNote();});
document.querySelector('#fullscreen').addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.player').requestFullscreen();}
  catch{status.textContent='이 화면에서는 전체 화면을 열 수 없어요. 지금 화면에서 그대로 볼 수 있어요.';}
});
download.addEventListener('click',async()=>{
  let blob=null;
  try{const exported=renderCard(document.createElement('canvas'));blob=await new Promise(resolve=>exported.toBlob(resolve,'image/png'));}
  catch(e){console.warn('이미지 만들기 실패',e);}
  if(!blob){status.textContent='이미지를 만들지 못했어요. 「이미지로 저장」을 다시 눌러 주세요.';return;}
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='서울-강릉_2026-11-15_시연-이동기록.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);status.textContent='이미지 저장을 시작했어요. 내려받은 파일을 확인해 주세요.';
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause();});
document.addEventListener('keydown',e=>{
  if(e.code!=='Space'||e.target.closest('button,input,summary,a'))return;
  e.preventDefault();if(ready)(playing?pause():start());
});
portrait.addEventListener('change',size);
try{
  const [model,view]=await Promise.all([import('./model.js'),import('./render.js'),document.fonts.load('400 20px Pretendard'),document.fonts.load('700 20px Pretendard'),document.fonts.load('900 20px Pretendard')]);
  ({DATA,DURATION,clamp,phaseAt,snapshot}=model);({render,renderCard,setPassage}=view);
  if(!renderMode&&!query.has('fresh')){
    // 전에 저장해 둔 요약이 있으면 끝 장면부터 연다. 읽지 못하면(막힌 저장소) 처음부터 — 저장 결과는 끝까지 볼 때 다시 알린다
    try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved?.id===DATA.id&&saved?.schema===1&&saved?.synthetic===true){time=DURATION;completed=true;store='kept';}}
    catch{/* 읽기 실패: 저장 상태는 그대로(none) */}
  }
  // 지나온 길 자막(src/passage.js): 같은 시연 기록의 위치선 × 시군구 경계. 못 읽으면 자막 없이 재생한다
  // 입력 모양은 passage.js 의 recapLog(DATA) 한 곳에서 만든다 → tools/check-passage.mjs 가 앱 G1 과 같은 결과인지 검사한다
  try{
    const [{decodeRegions,passage,recapLog},topo]=await Promise.all([import(new URL('../../src/passage.js',import.meta.url)),fetch(new URL('../korea-map/data/kr-municipalities-2018-topo.json',import.meta.url)).then(r=>r.ok?r.json():Promise.reject(new Error(r.status)))]);
    setPassage(passage(recapLog(DATA),decodeRegions(topo)));
  }catch(e){console.warn('지나온 길 자막 없이 재생합니다',e);}
  ready=true;size();
  document.querySelector('#loading').hidden=true;play.disabled=false;seek.disabled=false;document.querySelector('#finish').disabled=false;
  updateCaption();draw();
  // Deterministic render hook for snapshots and optional video capture; no real SDK is invoked.
  window.routeReplay={duration:DURATION,renderAt:t=>{go(t,{save:false});return{time,phase:phaseAt(time)};},renderCard:()=>renderCard(document.createElement('canvas')).toDataURL('image/png'),state:()=>({time,playing,completed,framePending:playing&&frame!==0,synthetic:true}),dataSummary:()=>({km:Math.round(DATA.distanceMeters/1000),minutes:DATA.durationSeconds/60,stopMinutes:DATA.stops[0].durationSeconds/60})};
  window.ready=true;
}catch(error){
  console.error(error);
  // 경로를 못 불러왔을 때: 사실만 말하고, 할 수 있는 일 두 가지(다시 불러오기 · 돌아가기)를 준다
  const box=document.querySelector('#loading');
  box.innerHTML='<p>경로를 불러오지 못했어요.</p><div class="load-actions"><button type="button" class="button primary" id="retry">다시 불러오기</button><a class="button subtle" id="load-back"></a></div>';
  box.querySelector('#retry').addEventListener('click',()=>location.reload());
  const b=box.querySelector('#load-back');b.href=back.href;b.textContent=back.label;
  status.textContent='경로를 불러오지 못했어요. 「다시 불러오기」를 누르거나 돌아가 주세요.';
}
