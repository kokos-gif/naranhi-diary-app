import { DATA, clamp, lerp, ease, recordTime, sampleAt, clockAt, minutesText } from './model.js';

const HOLO = ['#ff8fd0', '#ffe08a', '#8fe9ff', '#b79bff'];   // 11/12 나란히 다이어리 홀로그램 색
const C = {bg:'#0b0c14',white:'#f2f6ef',muted:'#90a1b2',line:'#2a3b49',lime:'#8fe9ff',gold:'#f5c66c',cyan:'#80cfd4',ink:'#25372f',paper:'#e9eddf'};
const FONT = 'Pretendard, sans-serif';
const TH = -10 * Math.PI / 180;
const kmPoint = ([lon,lat]) => {
  const x = (lon - 127.9) * Math.cos(37.5 * Math.PI / 180), y = -(lat - 37.55);
  return [x * Math.cos(TH) - y * Math.sin(TH), x * Math.sin(TH) + y * Math.cos(TH)];
};
// 지나온 길 자막(11/12 밤 · src/passage.js): 시 · 도 경계를 넘은 뒤 · 해 뜨는 쪽으로 달리는 구간. app.js 가 경계 자료를 읽어 넣는다(못 읽으면 자막 없이 그대로)
// 11/12 외부 검토 B1 · B4: 해 방향 현재형 자막은 계산한 [t1, t2] 구간 안에서만 켠다(첫 시각 + 합계 분으로 만든 가짜 연속 구간을 쓰지 않는다).
// 큰 시계는 "지금 재생 중인 기록 시각"이고, 경계 시각은 "약 06:22 경계 통과"처럼 따로 적어 같은 뜻으로 읽히지 않게 한다.
let PASS = null;
export function setPassage(p) { PASS = p; }
const CROSS_SEC = 1200;   // 경계를 넘은 뒤 기록 시각 20분 동안(그 시 · 도에 이어 머문 동안만) 자막을 둔다(재생으로는 약 2초)
const inSpans = (spans, t) => Array.isArray(spans) && spans.some(([a, b]) => t >= a && t < b);   // src/passage.js 의 inSpans 와 같은 규칙
export function passCaption(time) {
  if (!PASS) return null;
  const c = PASS.crossings?.findLast(x => !x.gap && time >= x.t && time < Math.min(x.t + CROSS_SEC, x.until ?? Infinity));
  if (c) return { desc: `${c.to} 구간을 달리는 중`, event: `경계 통과 약 ${c.clock}  ·  ${c.from} → ${c.to}  ·  지도 대조` };
  const s = PASS.sun;
  if (s && inSpans(s.spans, time)) { const w = s.kind === 'rise' ? '해 뜨는' : '해 지는'; return { desc: `${w} 쪽으로 달리는 중`, event: `${w} 쪽으로 달린 시간 합계 약 ${s.min}분  ·  진행 방향과 계산한 해 위치(관측 아님)` }; }
  return null;
}
const xy = DATA.line.map(kmPoint);
const bounds = {minX:Math.min(...xy.map(p=>p[0])),maxX:Math.max(...xy.map(p=>p[0])),minY:Math.min(...xy.map(p=>p[1])),maxY:Math.max(...xy.map(p=>p[1]))};
const geoScale = Math.min(820 / (bounds.maxX - bounds.minX), 350 / (bounds.maxY - bounds.minY));
const geoCenter = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2];
function project(ll) { const p = kmPoint(ll); return [500 + (p[0]-geoCenter[0])*geoScale, 315+(p[1]-geoCenter[1])*geoScale]; }
const points = DATA.line.map(project);
const stop = DATA.stops[0];
const stopPoint = project(stop.point);
function text(ctx, value, x, y, size=20, color=C.white, weight=400, align='left') {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle=color; ctx.textAlign=align; ctx.textBaseline='alphabetic';ctx.fillText(value,x,y);
}
function line(ctx,x1,y1,x2,y2,color=C.line,width=1) {ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function round(ctx,x,y,w,h,r,fill,stroke) {ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.lineWidth=1;ctx.strokeStyle=stroke;ctx.stroke();}}
function dot(ctx,x,y,r,fill,stroke,width=2){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
function path(ctx, pts){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));}
// 11/12 홀로그램 재질(그림 안): 무지개 글자 · 무지개 바깥 테 + 보라 안쪽 테 · 금색 모서리 · 반짝이(정해진 자리, 난수 없음). 매 장 몇 번 긋는 정도라 가볍다
function holoGrad(ctx,x0,y0,x1,y1){const g=ctx.createLinearGradient(x0,y0,x1,y1);HOLO.forEach((c,i)=>g.addColorStop(i/(HOLO.length-1),c));return g;}
function holoFrame(ctx,x,y,w,h,r=14,fill=true){
  ctx.save();
  if(fill)round(ctx,x,y,w,h,r,'#0d0f1880');
  ctx.lineWidth=1.6;ctx.strokeStyle=holoGrad(ctx,x,y,x+w,y+h);ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.stroke();
  ctx.lineWidth=1;ctx.strokeStyle='#b79bff55';ctx.beginPath();ctx.roundRect(x+7,y+7,w-14,h-14,Math.max(2,r-6));ctx.stroke();
  ctx.fillStyle='#d5bc83';const k=18,t=2.5;
  for(const [cx,cy,sx,sy] of [[x+11,y+11,1,1],[x+w-11,y+11,-1,1],[x+11,y+h-11,1,-1],[x+w-11,y+h-11,-1,-1]]){ctx.fillRect(cx-(sx<0?k:0),cy-(sy<0?t:0),k,t);ctx.fillRect(cx-(sx<0?t:0),cy-(sy<0?k:0),t,k);}
  for(let i=0;i<18;i++){ctx.fillStyle=HOLO[i%4]+'aa';ctx.fillRect(x+12+((i*197)%97)/97*(w-24),y+12+((i*131)%89)/89*(h-24),1.8,1.8);}
  ctx.restore();
}
function diamonds(ctx,x,y){ctx.save();ctx.fillStyle='#cfd6ff';for(let i=0;i<3;i++){ctx.save();ctx.translate(x-i*15,y);ctx.rotate(Math.PI/4);ctx.fillRect(-3.5,-3.5,7,7);ctx.restore();}ctx.restore();}
function packed(seq){const result=[];for(let i=0;i<seq.length;i+=2)result.push(project([126+seq[i]/10000,36+seq[i+1]/10000]));return result;}
const mapPaths={motor:DATA.map.motor.map(packed),trunk:DATA.map.trunk.map(packed),rivers:DATA.map.rivers.flatMap(r=>r.p.map(packed)),coast:DATA.map.coast.map(packed)};
const maps = new Map();

function mapBase(light=false){
  const key=light?'light':'dark'; if(maps.has(key))return maps.get(key);
  const canvas=document.createElement('canvas');canvas.width=2000;canvas.height=1240;
  const ctx=canvas.getContext('2d');ctx.scale(2,2);
  const g=ctx.createLinearGradient(0,620,1000,0);g.addColorStop(0,light?'#e9eddf':'#101d29');g.addColorStop(1,light?'#e0e7db':'#132535');ctx.fillStyle=g;ctx.fillRect(0,0,1000,620);
  ctx.lineWidth=.5;ctx.strokeStyle=light?'#687c5e12':'#9ecad309';
  for(let x=0;x<1000;x+=50){line(ctx,x,0,x,620,ctx.strokeStyle,.5);}for(let y=0;y<620;y+=50){line(ctx,0,y,1000,y,ctx.strokeStyle,.5);}
  for(const p of mapPaths.coast){path(ctx,p);ctx.lineTo(1400,-500);ctx.lineTo(1400,1000);ctx.closePath();ctx.fillStyle=light?'#c8dcd4':'#193b49';ctx.fill();path(ctx,p);ctx.strokeStyle=light?'#99b7a9':'#3b6672';ctx.lineWidth=1;ctx.stroke();}
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const p of mapPaths.rivers){path(ctx,p);ctx.strokeStyle=light?'#aac2b6':'#274451';ctx.lineWidth=1.4;ctx.stroke();}
  for(const p of mapPaths.trunk){path(ctx,p);ctx.strokeStyle=light?'#bfcbb8':'#263643';ctx.lineWidth=.8;ctx.stroke();}
  for(const p of mapPaths.motor){path(ctx,p);ctx.strokeStyle=light?'#aebda5':'#354a55';ctx.lineWidth=1.7;ctx.stroke();}
  for(const p of DATA.map.places.filter(p=>['춘천','원주','여주','광주','대관령'].includes(p.n))){const[x,y]=project([p.lon,p.lat]);dot(ctx,x,y,2,light?'#748871':'#5a7280');text(ctx,p.n,x+8,y+6,17,light?'#7b8d75':'#637e8d');}
  text(ctx,'동 해',940,75,19,light?'#76998a':'#60818c',400,'right');
  path(ctx,points);ctx.setLineDash([2,7]);ctx.strokeStyle=light?'#85957a':'#56717a';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);
  maps.set(key,canvas);return canvas;
}

function mapRect(ctx,rect,state,playback,fold=0){
  const [x,y,w,h]=rect;
  const mapScale=Math.max(w/1000,h/620);
  const pulse=ease((playback-2.4)/1.3)*(1-ease((playback-20.5)/1.9));
  const zoom=1+.13*pulse*(1-fold);
  const current=project([state.lon,state.lat]);
  const focus=[500+(current[0]-500)*.10*pulse*(1-fold),310+(current[1]-310)*.10*pulse*(1-fold)];
  ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,16);ctx.clip();
  ctx.fillStyle=C.bg;ctx.fillRect(x,y,w,h);
  ctx.translate(x+w/2,y+h/2);ctx.scale(mapScale*zoom,mapScale*zoom);ctx.translate(-focus[0],-focus[1]);
  ctx.drawImage(mapBase(false),0,0,1000,620);
  if(fold>0){ctx.save();ctx.globalAlpha=fold;ctx.drawImage(mapBase(true),0,0,1000,620);ctx.restore();}
  const trace=[];
  for(let i=0;i<points.length;i++){if(DATA.lineDistances[i]>state.distance)break;trace.push(points[i]);}
  trace.push(current);
  ctx.lineJoin='round';ctx.lineCap='round';
  path(ctx,trace);ctx.strokeStyle=fold>.6?'#9cab7833':'#8fe9ff16';ctx.lineWidth=18;ctx.stroke();
  path(ctx,trace);if(fold>.6||trace.length<2){ctx.strokeStyle=fold>.6?C.ink:C.lime;ctx.lineWidth=fold>.6?4:5;ctx.stroke();}else{const a=trace[0],b=trace[trace.length-1],g=ctx.createLinearGradient(a[0],a[1],b[0]+1,b[1]+1);HOLO.forEach((c,i)=>g.addColorStop(i/(HOLO.length-1),c));ctx.strokeStyle=g;ctx.globalAlpha=.22;ctx.lineWidth=14;ctx.stroke();ctx.globalAlpha=1;ctx.lineWidth=5;ctx.stroke();}
  const dark=fold>.6;
  const start=points[0],end=points.at(-1);
  dot(ctx,...start,8,dark?C.paper:C.bg,dark?C.ink:C.lime,3);
  dot(ctx,...end,10,state.arrived?(dark?C.ink:C.lime):(dark?C.paper:C.bg),dark?C.ink:C.lime,2);
  if(state.arrived)dot(ctx,...end,3,dark?C.paper:C.bg);
  const reached=state.time>=stop.time;
  dot(ctx,...stopPoint,9,reached?(dark?'#9a7331':C.gold):(dark?C.paper:C.bg),dark?'#a78144':C.gold,2);
  text(ctx,'P',stopPoint[0],stopPoint[1]+4,11,reached?(dark?'#fff':C.bg):(dark?'#926d30':C.gold),700,'center');
  const label=(value,px,py,color,size=22,align='left')=>{ctx.save();ctx.lineWidth=6;ctx.lineJoin='round';ctx.font=`700 ${size}px ${FONT}`;ctx.textAlign=align;ctx.strokeStyle=dark?'#e9eddf':'#101d29';ctx.strokeText(value,px,py);text(ctx,value,px,py,size,color,700,align);ctx.restore();};
  label('서울',start[0]-4,start[1]+40,dark?C.ink:C.white,25);
  label('강릉',end[0]-4,end[1]-26,dark?C.ink:C.white,25,'right');
  if(reached)label('정차 14분',stopPoint[0]+4,stopPoint[1]+38,dark?'#926d30':C.gold,19,'center');
  if(!state.arrived){
    const radius=state.resting?22:17;
    dot(ctx,...current,radius,null,state.resting?'#f5c66c50':'#8fe9ff40',2);
    dot(ctx,...current,9,state.resting?C.gold:C.white,C.bg,3);
    dot(ctx,...current,3,C.bg);
  }
  ctx.restore();
  if(fold<.2){
    ctx.save();ctx.globalAlpha=1-fold*5;
    text(ctx,'N',x+w-35,y+39,13,C.muted,700,'center');
    ctx.translate(x+w-35,y+57);ctx.rotate(TH);path(ctx,[[0,-8],[-4,5],[0,2],[4,5]]);ctx.closePath();ctx.fillStyle=C.muted;ctx.fill();ctx.restore();
  }
}

function graph(ctx,rect,state,{light=false,small=false}={}){
  const[x,y,w,h]=rect;const ink=light?C.ink:C.muted, grid=light?'#b6c2ad':'#2a3b49';
  const gx=x+(small?0:36),gw=w-(small?0:43),top=y+(small?0:18),bottom=y+h-(small?0:30),gh=bottom-top;
  const stroke=light?C.ink:holoGrad(ctx,gx,0,gx+gw,0);   // 그래프 선 = 무지개(종이 카드 위에서는 먹색)
  if(!small){
    text(ctx,'누적 경로 거리',x,y-13,17,light?C.ink:C.white,700);
    for(const km of [0,100,214]){const py=bottom-km/214*gh;line(ctx,gx,py,gx+gw,py,grid);text(ctx,String(km),gx-10,py+4,12,ink,400,'right');}
    text(ctx,DATA.start,gx,y+h,13,ink);text(ctx,DATA.end,gx+gw,y+h,13,ink,400,'right');
  }
  const toXY=r=>[gx+r[0]/DATA.durationSeconds*gw,bottom-r[3]/DATA.distanceMeters*gh];
  const sX=gx+stop.time/DATA.durationSeconds*gw,eX=gx+(stop.time+stop.durationSeconds)/DATA.durationSeconds*gw;
  ctx.fillStyle=light?'#b084321c':'#f5c66c12';ctx.fillRect(sX,top,eX-sX,gh);
  const samples=DATA.records.filter(r=>r[0]<=state.time).map(toXY);
  samples.push([gx+state.time/DATA.durationSeconds*gw,bottom-state.distance/DATA.distanceMeters*gh]);
  if(samples.length>1){
    path(ctx,[[gx,bottom],...samples,[samples.at(-1)[0],bottom]]);ctx.closePath();const gradient=ctx.createLinearGradient(0,top,0,bottom);gradient.addColorStop(0,light?'#71865d25':'#8fe9ff22');gradient.addColorStop(1,light?'#71865d00':'#8fe9ff00');ctx.fillStyle=gradient;ctx.fill();
    path(ctx,samples);ctx.lineWidth=small?2:3;ctx.strokeStyle=stroke;ctx.lineJoin='round';ctx.stroke();
  }
  const p=samples.at(-1);dot(ctx,...p,small?3:5,state.resting?(light?'#a27632':C.gold):stroke);
  if(!small&&state.time>=stop.time){text(ctx,'정차',sX+(eX-sX)/2,top-9,12,light?'#926d30':C.gold,700,'center');}
}

function timeBar(ctx,x,y,w,scale=1,light=false){
  const a=stop.time/DATA.durationSeconds,b=stop.durationSeconds/DATA.durationSeconds;
  const base=light?'#8f9e81':'#4e6965',gold=light?'#b08b4a':C.gold;
  round(ctx,x,y,w,8*scale,4*scale,base);
  round(ctx,x+w*a,y,w*b,8*scale,2*scale,gold);
  text(ctx,'전체 192분',x,y+32*scale,14*scale,light?C.ink:C.muted);
  text(ctx,'정차 14분 포함',x+w,y+32*scale,14*scale,light?'#967038':C.gold,400,'right');
}

function metricPanel(ctx,W,H,state,t,portrait){
  if(portrait){
    const y=835,w=(W-120)/3;
    holoFrame(ctx,36,770,W-72,392,16);
    const values=[[`${Math.round(state.distance/1000)}`,'km','누적 경로 거리'],[`${Math.floor(state.time/60)}`,'분','전체 경과'],[state.time>=stop.time?'14':'0','분','중간 정차']];
    values.forEach(([v,unit,label],i)=>{const x=60+i*w;text(ctx,label,x,y,19,C.muted);text(ctx,v,x,y+67,60,i===2&&state.resting?C.gold:(i===0?holoGrad(ctx,x,y+12,x+190,y+67):C.white),700);ctx.font=`700 60px ${FONT}`;const len=ctx.measureText(v).width;text(ctx,unit,x+len+8,y+64,20,C.muted);});
    graph(ctx,[60,970,W-120,160],state);return;
  }
  const x=1160,w=350;
  holoFrame(ctx,1128,160,408,662,18);diamonds(ctx,x+w,195);
  text(ctx,t>=22.4?'도착 완료':'이동 기록',x,199,13,C.lime,700);
  text(ctx,'경로 거리',x,239,21,C.muted);
  const v=String(Math.round(state.distance/1000));
  text(ctx,v,x,350,116,holoGrad(ctx,x,250,x+330,350),700);
  ctx.font=`700 116px ${FONT}`;text(ctx,'km',x+ctx.measureText(v).width+12,348,29,C.muted);
  line(ctx,x,382,x+w,382);
  text(ctx,'전체 경과',x,425,17,C.muted);text(ctx,minutesText(state.time),x+w,425,29,C.white,700,'right');
  text(ctx,'중간 정차',x,471,17,C.muted);text(ctx,state.time>=stop.time?'14분':'—',x+w,471,26,state.time>=stop.time?C.gold:C.muted,700,'right');
  graph(ctx,[x,536,w,180],state);
  timeBar(ctx,x,766,w);
}

function cardShell(ctx,rect,alpha=1){
  const[x,y,w,h]=rect,s=w/500;
  ctx.save();ctx.globalAlpha*=alpha;ctx.shadowColor='#0008';ctx.shadowBlur=45*s;ctx.shadowOffsetY=24*s;
  const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#ffd6ee');g.addColorStop(.28,'#fff1bf');g.addColorStop(.51,'#c9f3ff');g.addColorStop(.75,'#e0d4ff');g.addColorStop(1,'#ffd6ee');   // 카드 가장자리 = 진주빛 무지개
  round(ctx,x,y,w,h,26*s,g);ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  round(ctx,x+6*s,y+6*s,w-12*s,h-12*s,22*s,'#e9eddf','#ffffffa8');
  // Fine, deterministic surface lines suggest an engraved print without a texture asset.
  ctx.save();ctx.beginPath();ctx.roundRect(x+7*s,y+7*s,w-14*s,h-14*s,21*s);ctx.clip();
  for(let k=0;k<h/s;k+=4){line(ctx,x+8*s,y+k*s,x+w-8*s,y+k*s,'#4c674b05',.5*s);}ctx.restore();
  ctx.restore();
}
function cardMap(rect){const[x,y,w]=rect,s=w/500;return[x+24*s,y+195*s,452*s,280*s];}
function cardType(ctx,rect,alpha=1){
  const[x,y,w]=rect,s=w/500;ctx.save();ctx.globalAlpha*=alpha;ctx.translate(x,y);ctx.scale(s,s);
  text(ctx,'나란히 다이어리',34,45,17,C.ink,700);text(ctx,'이동 기록 / 11월 15일',466,45,12,'#6d7e66',400,'right');
  line(ctx,34,67,466,67,'#adbba1');
  text(ctx,'2026.11.15  /  SUN',34,103,14,'#718366',700);
  text(ctx,'서울 → 강릉',31,155,43,C.ink,700);
  text(ctx,'서울',34,181,11,'#78896f',700);text(ctx,'강릉',466,181,11,'#78896f',700,'right');
  line(ctx,34,493,466,493,'#adbba1');
  const cols=[34,201,353];
  const stats=[['경로 거리','214','km'],['전체 소요','3:12','h:m'],['중간 정차','14','min']];
  stats.forEach(([label,value,unit],i)=>{text(ctx,label,cols[i],523,13,'#728269');text(ctx,value,cols[i],566,37,C.ink,700);ctx.font=`700 37px ${FONT}`;text(ctx,unit,cols[i]+ctx.measureText(value).width+6,565,12,'#718366');});
  text(ctx,'05:10 출발',34,609,15,C.ink,700);text(ctx,'08:22 도착',466,609,15,C.ink,700,'right');
  graph(ctx,[34,630,432,44],sampleAt(DATA.durationSeconds),{light:true,small:true});
  text(ctx,'시간에 따른 누적 경로 거리 · 정차 포함',34,695,10,'#77866f');
  line(ctx,34,710,466,710,'#b9c5ae');
  text(ctx,'시연 기록 · 실제 주행 아님',34,730,11,'#62765b',700);text(ctx,'© OpenStreetMap contributors',466,730,8,'#78896f',400,'right');
  ctx.restore();
}
function finalCopy(ctx,W,H,fold,portrait){
  if(portrait)return;
  ctx.save();ctx.globalAlpha=ease((fold-.82)/.18);
  // 재생 끝 장면: 저장 여부와 상관없이 보이므로 "앨범에 남았다"고 말하지 않는다(감사 E05 — 저장 결과는 app.js 의 안내 줄이 따로 말한다)
  text(ctx,'이동 요약 / 001',110,245,16,C.lime,700);
  text(ctx,'지나온 길,',105,339,72,C.white,700);text(ctx,'한 장으로 요약.',105,425,72,C.white,700);
  line(ctx,110,470,190,470,'#68816a',2);
  text(ctx,'서울 → 강릉',110,522,27,C.white,700);
  text(ctx,'2026.11.15  ·  05:10 — 08:22',110,564,21,C.muted);
  text(ctx,'경로 · 시간 · 정차를 한 장에',110,648,22,C.muted);
  round(ctx,110,693,184,37,18,'#8fe9ff12','#8fe9ff40');text(ctx,'시연 기록 완성',202,718,15,C.lime,700,'center');
  ctx.restore();
}

export function render(ctx,W,H,time){
  const t=clamp(time,0,30),state=sampleAt(recordTime(t)),portrait=W<H;
  const fold=ease((t-25.4)/3.6);
  ctx.clearRect(0,0,W,H);ctx.fillStyle=C.bg;ctx.fillRect(0,0,W,H);
  const bg=ctx.createRadialGradient(W*.84,H*.4,0,W*.84,H*.4,W*.7);bg.addColorStop(0,'#4a2f7a30');bg.addColorStop(1,'#0c152000');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  const card=portrait?[135,125,630,945]:[960,68,500,750];
  const normalMap=portrait?[32,275,W-64,490]:[28,220,1050,536];
  const endMap=cardMap(card);
  const rect=normalMap.map((n,i)=>lerp(n,endMap[i],fold));
  if(fold>0){cardShell(ctx,card,fold);finalCopy(ctx,W,H,fold,portrait);}
  mapRect(ctx,rect,state,t,fold);
  if(fold<1){ctx.save();ctx.globalAlpha=1-ease(fold*1.9);holoFrame(ctx,rect[0]-8,rect[1]-8,rect[2]+16,rect[3]+16,20,false);ctx.restore();}
  if(fold<1){
    ctx.save();ctx.globalAlpha=1-ease(fold*1.9);
    const left=portrait?60:68;
    text(ctx,t<2.4?'출발':t>=22.4?'도착':'경로 다시 보기',left,portrait?65:64,portrait?18:14,C.lime,700);
    const recap=t>=22.4;
    text(ctx,recap?'3시간 12분':clockAt(state.time),left,portrait?160:151,recap?(portrait?68:70):(portrait?89:82),recap?C.gold:holoGrad(ctx,left,70,left+330,160),700);
    const cap=recap||state.resting||state.arrived||state.time===0?null:passCaption(state.time);
    const desc=recap?'전체 소요 · 정차 14분 포함':state.resting?'중간 정차':state.time===0?'서울 출발':cap?cap.desc:'강릉으로 이동 중';
    text(ctx,desc,left,portrait?210:193,portrait?28:25,state.resting?C.gold:C.white,700);
    text(ctx,'2026.11.15',portrait?W-60:1045,portrait?80:66,portrait?20:16,C.muted,400,'right');
    if(!portrait){
      const event=state.resting?'06:32 — 06:46  ·  중간 정차 14분':state.arrived?'05:10 출발  /  08:22 도착':cap?cap.event:'서울  →  중간 정차  →  강릉';
      dot(ctx,76,812,4,state.resting?C.gold:C.lime);text(ctx,event,94,819,21,C.muted);
    }
    metricPanel(ctx,W,H,state,t,portrait);
    ctx.restore();
  }
  if(fold>0)cardType(ctx,card,ease((fold-.82)/.18));
  if(portrait&&fold>0){ctx.save();ctx.globalAlpha=ease((fold-.82)/.18);text(ctx,'경로 기록 완성',W/2,65,25,C.lime,700,'center');text(ctx,'이동 기록 · 11월 15일',W/2,1137,20,C.muted,400,'center');ctx.restore();}
  text(ctx,'시연 데이터 · 실제 주행 아님',portrait?60:68,H-27,portrait?17:13,'#788a98');
  if(!portrait)text(ctx,'Map © OpenStreetMap contributors',W-62,H-27,12,'#657b89',400,'right');
  return {state,fold};
}

export function renderCard(canvas){
  canvas.width=1000;canvas.height=1500;const ctx=canvas.getContext('2d');
  cardShell(ctx,[0,0,1000,1500]);mapRect(ctx,cardMap([0,0,1000,1500]),sampleAt(DATA.durationSeconds),30,1);cardType(ctx,[0,0,1000,1500]);
  return canvas;
}
