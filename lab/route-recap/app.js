import { DATA,DURATION,clamp,phaseAt,snapshot } from './model.js';
import { render,renderCard,setPassage } from './render.js';

const canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d');
const play=document.querySelector('#play'),seek=document.querySelector('#seek'),download=document.querySelector('#download');
const status=document.querySelector('#status'),title=document.querySelector('#record-title'),detail=document.querySelector('#record-detail');
const storageKey='route-recap-prototype:gangneung:card:v1';
const query=new URLSearchParams(location.search),renderMode=query.has('render');
let time=0,playing=false,frame=0,last=0,completed=false,lastPhase=-1,canStore=true,ready=false;
const portrait=window.matchMedia('(max-width: 600px)');
function size(){canvas.width=portrait.matches?900:1600;canvas.height=portrait.matches?1200:900;if(ready)draw();}
function saveCard(){
  completed=true;
  try{localStorage.setItem(storageKey,JSON.stringify(snapshot()));canStore=true;}
  catch{canStore=false;}
  updateCaption();
}
function updateCaption(){
  if(time>=DURATION){
    title.textContent='서울 → 강릉, 이동 기록에 남았습니다.';
    detail.textContent=canStore?'이 브라우저에 보관됨 · PNG로도 저장할 수 있습니다.':'브라우저 보관 불가 · PNG로 저장할 수 있습니다.';
  }else{
    title.textContent='달린 경로를 따라, 숫자가 쌓입니다.';
    detail.textContent=completed?'완성된 이동 기록이 보관되어 있습니다.':'출발 → 중간 정차 → 도착 → 이동 기록';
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
  if(time>=DURATION){playing=false;frame=0;saveCard();status.textContent='시연 이동 기록이 완성되었습니다.';draw();return;}
  draw();frame=requestAnimationFrame(tick);
}
function start(){
  if(time>=DURATION)time=0;
  playing=true;last=0;status.textContent='';updateCaption();draw();frame=requestAnimationFrame(tick);
}
function go(value,{save=true}={}){
  playing=false;cancelAnimationFrame(frame);frame=0;time=clamp(Number(value)||0,0,DURATION);
  if(time>=DURATION&&save)saveCard();
  updateCaption();draw();
}
play.addEventListener('click',()=>playing?pause():start());
seek.addEventListener('input',()=>go(seek.value));
document.querySelectorAll('[data-time]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.time)));
document.querySelector('#finish').addEventListener('click',()=>{go(DURATION);status.textContent='완성된 시연 이동 기록입니다.';});
document.querySelector('#fullscreen').addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.player').requestFullscreen();}
  catch{status.textContent='이 브라우저에서는 전체 화면을 열 수 없습니다.';}
});
download.addEventListener('click',async()=>{
  const exported=renderCard(document.createElement('canvas'));
  const blob=await new Promise(resolve=>exported.toBlob(resolve,'image/png'));
  if(!blob){status.textContent='이미지를 만들지 못했습니다. 다시 저장해 주세요.';return;}
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='서울-강릉_2026-11-15_시연-이동기록.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);status.textContent='이동 기록 PNG 저장을 시작했습니다.';
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause();});
document.addEventListener('keydown',e=>{
  if(e.code!=='Space'||e.target.closest('button,input,summary,a'))return;
  e.preventDefault();if(ready)(playing?pause():start());
});
portrait.addEventListener('change',size);
try{
  await Promise.all([document.fonts.load('400 20px Pretendard'),document.fonts.load('700 20px Pretendard'),document.fonts.load('900 20px Pretendard')]);
  if(!renderMode&&!query.has('fresh')){
    try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved?.id===DATA.id&&saved?.schema===1&&saved?.synthetic===true){time=DURATION;completed=true;}}
    catch{canStore=false;}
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
}catch(error){document.querySelector('#loading').textContent='시안을 불러오지 못했습니다. 로컬 서버에서 다시 열어 주세요.';console.error(error);}
