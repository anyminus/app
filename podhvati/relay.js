'use strict';
// Gorod. The URL fragment is the only container for the decryption key.
const paths = ['scenes.webp','bridge.webp','rider.webp','gorod.mp3','mark.svg','duo.webp'];
const $ = s=>document.querySelector(s);
const cv=$('canvas'), ctx=cv.getContext('2d'), ui=$('#ui'), pauseButton=$('#pause');
ctx.scale(2,2);
const site='https://anyminus.github.io/app/game/';
const relay='https://emfvdfqgystkcgmzooro.supabase.co/functions/v1/podhvati-link';
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const bytes=s=>new Uint8Array(s.match(/../g).map(x=>parseInt(x,16)));
async function requestVoice(token,data){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),16000);
 try{
  const res=await fetch(relay,{method:'POST',headers:{'Content-Type':'text/plain'},credentials:'omit',
   body:JSON.stringify({token,data}),signal:controller.signal});
  if(!res.ok)throw Error('voice unavailable');
  return (await res.json()).value;
 }finally{clearTimeout(timeout)}
}
async function secret(code){
 return crypto.subtle.importKey('raw',bytes(code.slice(48)),{name:'AES-GCM'},false,['encrypt','decrypt']);
}
const images=[paths[0],paths[1],paths[2],paths[5]].map(path=>Object.assign(new Image(),{src:path}));
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
function toast(s){clearTimeout(timer);$('#msg').textContent=s;timer=setTimeout(()=>$('#msg').textContent='',3500)}
function panel(top,bottom,actions,overlay=false){
 ui.className=overlay?'pause':'';
 ui.innerHTML='<header>'+top+'</header><footer>'+bottom+'</footer>';
 actions.forEach(([label,fn,style])=>{
  const b=document.createElement('button');b.textContent=label;b.className=style||'';b.onclick=fn;
  ui.lastElementChild.append(b);
 });
}
function scene(i,col){
 const img=images[i],w=img.width/3;
 ctx.drawImage(img,col*w+1,0,w-2,img.height,0,0,390,780);
}
const gold='#ffda79',pink='#ff4a96',cyan='#65f9ff';
function label(s,x,y,size,color='#fff',weight=750){
 ctx.save();ctx.textAlign='center';ctx.font=weight+' '+size+'px system-ui';
 ctx.shadowColor='#140629';ctx.shadowBlur=10;ctx.fillStyle=color;ctx.fillText(s,x,y,372);ctx.restore();
}
function poly(points,color){
 ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
 ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function line(points,c,w,glow=0){
 ctx.save();ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
 ctx.strokeStyle=c;ctx.lineWidth=w;ctx.shadowBlur=glow;ctx.shadowColor=c;ctx.stroke();ctx.restore();
}
function dot(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
function burst(x,y,n){
 for(let i=0;i<n;i++){
  const a=Math.random()*6.28,v=40+Math.random()*240;
  particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-70,born:t,c:[gold,pink,cyan,'white'][i%4]});
 }
}
function sparkles(){
 particles=particles.filter(p=>t-p.born<1);
 for(const p of particles){const a=t-p.born;dot(p.x+p.vx*a,p.y+p.vy*a+180*a*a,3.8*(1-a),p.c)}
}
function tunnel(point){
 const fade=clamp(Math.min(t-9,17-t)*1.9);
 if(!fade)return;
 ctx.save();ctx.globalAlpha=fade;
 const bg=ctx.createRadialGradient(195,260,5,195,260,370);
 bg.addColorStop(0,'#2d6eac');bg.addColorStop(.28,'#171751');bg.addColorStop(1,'#080620');
 ctx.fillStyle=bg;ctx.fillRect(0,0,390,780);
 for(let j=0;j<12;j++){
  const z=((j/12+t/3)%1)**2*1.6;
  const [x,y]=point(z,0),r=24+z*250;
  const pts=Array.from({length:9},(_,k)=>{
   const a=(k+.5)*Math.PI/4;
   return [x+r*Math.cos(a),y-r*.85+r*Math.sin(a)];
  });
  line(pts,j%3===0?pink:'#409bff',1+z*4,10);
  if(j%2)line(pts,'#b4ffff',1);
 }
 for(let i=0;i<60;i++){
  const f=((i*.127+t*.64)%1)**2;
  const x=Math.sin(i*31.7),y=Math.cos(i*31.7);
  line([[195+x*f*370,260+y*f*370],[195+x*f*422,260+y*f*422]],'#c5efff88',1+f);
 }
 ctx.restore();
}

const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
function lights(sec,base,sky=true){
 if(calm)return;
 ctx.save();ctx.globalCompositeOperation='lighter';
 if(sky){
  for(let i=0;i<4;i++){
   const x=[33,110,282,353][i],shift=Math.sin(sec*.7+i*2)*165;
   const grad=ctx.createLinearGradient(x,base,x+shift,0);
   grad.addColorStop(0,i%2?'#ff8bdf5a':'#64dcff5a');grad.addColorStop(1,'#b991ff00');
   poly([[x,base],[x+shift-40,0],[x+shift+40,0]],grad);
  }
 }
 for(let i=0;i<52;i++){
  const x=i*137%390,y=base-8+Math.sin(i*37)*14;
  ctx.globalAlpha=.5+.48*Math.sin(sec*3+i*8);
  dot(x,y,1.3+(i%3)*.4,i%3?'#ffc665':'#67edff');
  if(i%5===0)line([[x-4,y],[x+4,y]],'#ffd588',1);
 }
 ctx.restore();
}
function festival(sec,full){
 if(calm)return;
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(let i=0;i<(full?5:2);i++){
  const phase=sec*.58+i*.43, cycle=Math.floor(phase),u=phase-cycle;
  const x=35+(i*157+cycle*93)%320,y=55+((i*73+cycle*37)%140);
  const c=[pink,cyan,gold,'#938cff'][(i+cycle)%4];
  if(u<.24){
   const h=y+(1-u/.24)**2*260;
   line([[x,h],[x,h+18]],c,1.8);continue;
  }
  const f=(u-.24)/.76;
  ctx.globalAlpha=(1-f)**1.35;
  for(let j=0;j<28;j++){
   const a=j*2.39996+i,r=(j%3*24+58)*(1-(1-f)**3);
   const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
   line([[x+dx*.84,y+dy*.84+f*f*55],[x+dx,y+dy+f*f*60]],c,1.6);
   dot(x+dx,y+dy+f*f*60,1.55,'#fff6b8');
  }
 }
 ctx.restore();
 for(let i=0;i<10;i++){
  const k=(i*.373+sec*.122)%1;
  const x=(i%2?343:38)+Math.sin(k*8+i*7)*23;
  ctx.save();ctx.globalAlpha=Math.sin(k*Math.PI)*.85;
  ctx.translate(x,570-520*k);ctx.rotate(.3*Math.sin(sec+i));
  label(i%3?'♪':'♫',0,0,18+i%4*4,[gold,cyan,pink][i%3]);ctx.restore();
 }
}
function finale(sec){
 const img=images[1],w=img.width/3;
 const dx=calm?0:Math.sin(sec*.7)*8;
 ctx.drawImage(img,w*2+2,0,w-4,365,-10+dx,0,410,402);
 ctx.drawImage(img,w*2+2,329,w-4,36,-10+dx,400,410,380);
 const wash=ctx.createLinearGradient(0,325,0,780);
 wash.addColorStop(0,'#1c103100');wash.addColorStop(.52,'#1c1031da');wash.addColorStop(1,'#090710');
 ctx.fillStyle=wash;ctx.fillRect(0,325,390,455);
 lights(sec,348);festival(sec,true);
 const cats=images[3],side=cats.width/2;
 const frame=calm?2:[0,0,1,2,2,1,3,3][Math.floor(sec/.1875)%8];
 const lift=calm?0:12*Math.cos(sec*Math.PI/.75);
 ctx.drawImage(cats,(frame%2)*side+2,Math.floor(frame/2)*side+2,side-4,side-4,3,155+lift,384,384);
 if(!calm&&frame===2)dot(195,300+lift,6,gold);
}
function idleAnimation(now){
 if(!document.hidden&&now-idleLast>=(calm?1000:40)){
  const s=now/1000;idleLast=now;
  if(mode==='home'){scene(incoming?1:0,0);festival(s,false)}
  if(mode==='result')finale(s);
 }
 requestAnimationFrame(idleAnimation);
}
let idleLast=0;

function road(){
 const img=images[1],w=img.width/3;
 ctx.drawImage(img,w*2+2,0,w-4,img.height*.365,0,0,390,300);
 const river=ctx.createLinearGradient(0,296,0,780);river.addColorStop(0,'#832f76');river.addColorStop(.4,'#29104d');river.addColorStop(1,'#100828');
 ctx.fillStyle=river;ctx.fillRect(0,296,390,490);
 const point=(z,x)=>[195+Math.sin(t*.84+z*2)*(1-z)*51+x*(10+101*z),260+298*z];
 // The skyline reflects in the river. Ripple strips keep the horizon stable.
 for(let i=0;i<50;i++){
  const w0=w-8, shift=Math.sin(i*3+t*4)*(1+i*.12);
  ctx.drawImage(img,w*2+4,img.height*(.355-i*.002),w0,3,-10+shift,299+i*5,410,6);
 }
 ctx.fillStyle='#160b4a75';ctx.fillRect(0,299,390,250);
 for(let i=0;i<10;i++){
  const z=((i/10+t*.21)%1)**2*1.35;
  for(const side of [-1,1]){
   const [x,y]=point(z,side*1.85),h=10+94*z;
   line([[x,y+40],[x,y-h]],'#251640',2+6*z);
   line([[x+side*2,y+40],[x+side*2,y-h]],'#ff94b1',1+z);
   ctx.save();ctx.shadowBlur=18;ctx.shadowColor='#ff993d';
   dot(x,y-h,1+8*z,'#ffecac');ctx.restore();
  }
 }
 lights(t,280);if(streak>=8)festival(t,false);
 tunnel(point);
 for(let j=0;j<36;j++){
  const z=j/20,b=z+.051;
  poly([point(z,-1.56),point(z,1.56),point(b,1.56),point(b,-1.56)],t<frost?(j%2?'#186d9a':'#217aaa'):j%2?'#261541':'#271642');
 }
 for(const x of [-1.52,-.5,.5,1.52]){
  const outer=Math.abs(x)>1;
  const pts=Array.from({length:32},(_,i)=>point(i*.058,x));
  line(pts,outer?pink:'#b853ac',outer?6:1.6,14);if(outer)line(pts,'#ffcee7',2);
 }
 for(let j=0;j<13;j++){
  const z=((j/13+t*.32)%1)**2*1.8;
  line([point(z,-1.5),point(z,1.5)],'#ff8fc444',1+z*2);
 }
 const phase=clamp((t-eventTime)/.44),jump=Math.sin(phase*Math.PI);
 const lane=Math.sin(t*2.1)*.84,x=195+111*lane;
 for(let i=47;i>=passed;i--){
  const at=plan.ends[i],dt=at-t;
  if(dt>2.6)continue;
  const z=1/(1+Math.max(0,dt)*1.5),[a,b]=point(z,.84*Math.sin(at*2.1));
  dot(a,b-60*z,22*z,i>=24?cyan:gold);
  dot(a,b-60*z,18*z,i>=24?'#006893':'#be5d17');
  label(i>=24?'★':'♪',a,b-51*z,26*z,i>=24?cyan:gold);
 }
 for(const side of [-1,1])line([[x+side*23,560],[x+side*80,790]],streak>3?cyan:pink,5,20);
 ctx.save();ctx.translate(x,504+Math.sin(t*13)*4+jump*(misses?33:-38));
 ctx.rotate(calm?0:Math.cos(t*2.1)*.15+(misses>1?phase*Math.PI*2:misses?jump*.87:0));
 ctx.drawImage(images[2],-62,-61,124,122);ctx.restore();sparkles();
 if(phase<1)label(misses?(misses===1?'Ой!':'Мяу?!'):streak>3?'Серия ×'+streak:'＋1',x,405-jump*22,24,misses?pink:gold);
 ctx.fillStyle='#100725e8';ctx.fillRect(0,588,390,192);ctx.fillRect(0,0,390,90);
 const chorus=t>=plan.split, pos=clamp(t/plan.line,0,plan.rows.length-.0001),idx=Math.floor(pos);
 label('♪ '+score+' / 48',64,51,19,gold);
 label('Игрок '+(seat+1)+'   ·   '+(chorus?'Припев':'Куплет '+(seat+1)),221,51,17);
 ctx.fillStyle=chorus?cyan:pink;ctx.fillRect(0,85,390*clamp(t/plan.length),5);
 if(chorus)festival(t,false);
 label(t<0?(listening?'Слушаем':'Вступай через')+'  '+Math.ceil(-t):!chorus&&plan.split-t<=plan.line?'Дальше — весь припев':listening?'Повтор':misses?'Слушай ритм и пой дальше':'Пой по подсветке',195,615,16,cyan);
 const parts=plan.rows[idx][0].split('|'),active=Math.floor((pos-idx)*2);
 for(let i=0;i<2;i++){
  const y=626+i*43;
  ctx.fillStyle=i===active?'#522351':'#251735';ctx.fillRect(10,y,370,39);
  if(i===active){
   ctx.fillStyle='#bd326e';ctx.fillRect(10,y,370*((pos-idx)*2-i),39);
  }
  label(parts[i],195,y+28,24,i===active?'#fff':'#c4b8db');
 }
 label(plan.rows[idx+1]?.[0].replace('|',' ')||'Финал  ✦',195,748,17,'#decce7');
}
const match=location.hash.match(/^#duet\.(gorod|bomzh)(?:\.([a-f0-9]{112})(?:\.([a-f0-9]{112}))?)?$/);
let id=match?.[1],codes=match?.slice(2).filter(Boolean)||[],tracks=[];
try{id??=localStorage.song==='bomzh'?'bomzh':'gorod'}catch{id??='gorod'}
let song=songs[id],incoming=!!codes.length,mode,timer,t=0,streak,particles,frost,plan,seat,passed,eventTime,misses,score,listening;
let audio,backing,mic,node,sources=[],start,sequence,returnTo;
const total=tr=>tr.hits.reduce((a,b)=>a+b,0);
const url=()=>site+'#duet.'+[id,...codes].join('.');
const title=()=>'<small>'+song.artist+'</small><h2>'+song.title+'</h2>';
function choose(key){
 history.replaceState(null,'','#duet.'+key);
 location.reload();
}
window.addEventListener('hashchange',()=>location.reload());
function home(){
 mode='home';scene(incoming?1:0,0);
 const menu=[['Как играть',guide]];
 if(incoming)menu.push(['Послушать первый куплет и припев',()=>play(true,home),'alt'],['Начать свою игру',()=>choose(id),'link']);
 else menu.push(['Настройки · '+song.title,settings,'alt'],['Поделиться игрой',share,'link']);
 panel('<div class="brand"><img src="mark.svg" alt="">Anyminus Karaoke</div><h1>Подхвати!</h1>',
 '<small>'+song.artist+' · '+song.title+'</small><strong>'+(incoming?'Твой ход! Спой второй куплет и припев':'Спой куплет и весь припев')+'</strong><p>'+(incoming?'У первого игрока '+total(tracks[0])+' из 48 монет. Побьёшь?':'Собери монеты голосом и передай песню другу.')+'</p>',menu);
}
function settings(){
 panel('<h2>Настройки</h2>','<p>Песня для игры и приглашения</p>',Object.entries(songs).map(([k,s])=>[(k===id?'✓  ':'')+s.artist+' · '+s.title,()=>{
  try{localStorage.song=k}catch{}
  choose(k);
 },k===id?'':'alt']).concat([['Назад',home,'link']]),true);
}
function guide(){
 panel(title(),'<strong>Пой с первой подсветки</strong><p>Кот бежит сам. Пой в ритм и попадай в ноты. За куплет и весь припев можно собрать по 24 монеты. Промахнулся? Просто продолжай!</p><p>'+(incoming?'После припева послушай обе партии. У кого больше монет, тот выиграл.':'Отправь ссылку другу. Он споёт второй куплет и припев. Победит тот, кто соберёт больше монет.')+'</p><p>Надень наушники. Голос записывается на устройстве до создания ссылки.</p>',
 [['Включить микрофон и петь',()=>play(false,guide)],['Назад',home,'link']],true);
}
async function share(){
 const link=url();
 try{
  if(navigator.share)return await navigator.share({text:song.artist+' · '+song.title+' — Подхвати!',url:link});
  await navigator.clipboard.writeText(link);toast('Ссылка скопирована');
 }catch(e){if(e.name!=='AbortError')prompt('Скопируй ссылку',link)}
}
async function publish(){
 panel(title(),'<p>Шифруем и передаём запись…</p>',[],true);
 try{
  const code=hex(crypto.getRandomValues(new Uint8Array(56)));
  await transfer(id,codes.length,code,tracks[codes.length]);codes.push(code);
  result();
 }catch{result();toast('Не удалось передать запись. Попробуй позже.')}
}
function result(){
 mode='result';finale(0);
 const duo=tracks.length===2,done=codes.length===tracks.length;
 const a=total(tracks[0]),b=duo?total(tracks[1]):0;
 const actions=[['▶  '+(duo?'Послушать дуэт':'Послушать свою партию'),()=>play(true,result)]];
 actions.push(done?['Поделиться ссылкой',share,'alt']:['Создать ссылку '+(duo?'на дуэт':'для друга'),publish,'alt']);
 if(!done)actions.push(['Перепеть',()=>play(false,result),'link']);
 actions.push(['Новая игра',()=>choose(id),'link']);
 panel('<small>'+song.title+' · '+(duo?'Итог дуэта':'Игрок 1')+'</small><h2>'+(duo?(a===b?'Ничья!':'Победил игрок '+(a>b?1:2)):'Передай ход!')+'</h2><strong>'+(duo?a+'  :  '+b:a+' / 48 монет')+'</strong>',
 '<p>'+(done?'Ссылка готова. ':'')+'Запись доступна всем со ссылкой до 24 ч с первого приглашения.'+(duo?' Делись с согласия партнёра.':'')+'</p>',actions);
}
function release(){
 node?.disconnect();node=null;
 mic?.getTracks().forEach(x=>x.stop());mic=null;
 sources.forEach(x=>x.stop());sources=[];
 pauseButton.hidden=true;
}
function source(buffer,when,offset,duration,gain){
 const s=audio.createBufferSource(),g=audio.createGain();
 s.buffer=buffer;g.gain.value=gain;s.connect(g).connect(audio.destination);
 s.start(when,offset,duration);sources.push(s);
}
async function play(review,back){
 mode='loading';listening=review;returnTo=back;
 panel(title(),'<p>Готовим сцену…</p>',[],true);
 try{
  if(!audio){
   audio=new AudioContext();
   await audio.resume();
  }
  await audio.resume();
  backing??=await audio.decodeAudioData(await (await fetch(id+'-relay.mp3')).arrayBuffer());
  sequence=review?tracks.map((_,i)=>i):[incoming?1:0];
  if(!review){
   if(!audio.ready){const moduleURL=URL.createObjectURL(new Blob([await (await fetch('recorder.js')).text()],{type:'text/javascript'}));try{await audio.audioWorklet.addModule(moduleURL);audio.ready=true}finally{URL.revokeObjectURL(moduleURL)}}
   mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
   await audio.resume();
   node=new AudioWorkletNode(audio,'relay');
   const input=audio.createMediaStreamSource(mic),filter=audio.createBiquadFilter();
   filter.frequency.value=4900;
   input.connect(filter).connect(node).connect(audio.destination);
  }
  if(document.hidden||audio.state!=='running')throw Error();
  start=audio.currentTime+(review?.25:3);
  let when=start;
  for(const i of sequence){
   const p=chart(song,i);
   source(backing,when,p.offset,p.length,.54);
   if(review){
    const buf=audio.createBuffer(1,tracks[i].pcm.length,rate);
    buf.copyToChannel(tracks[i].pcm,0);
    source(buf,when,0,p.length,1.3);
   }
   when+=p.length;
  }
  if(!review){
   const tr=blank(chart(song,sequence[0])),ratio=audio.sampleRate/rate,check=judge(tr,chart(song,sequence[0]));
   let next=0;
   node.port.onmessage=({data:[offset,x]})=>{
    while(next<tr.pcm.length&&Math.floor(next*ratio)<offset+x.length){
     tr.pcm[next]=x[Math.floor(next*ratio)-offset]||0;next++;
    }
    check(next);
   };
   node.port.postMessage(Math.round(start*audio.sampleRate));
   mic.getAudioTracks()[0].onended=()=>{if(mode==='run')cancel()};
   current=tr;
   for(let i=1;i<=3;i++){
    const o=audio.createOscillator(),g=audio.createGain();g.gain.value=.06;
    o.frequency.value=i===1?880:440;o.connect(g).connect(audio.destination);o.start(start-i);o.stop(start-i+.07);
   }
  }
  ui.className='';ui.innerHTML='';pauseButton.hidden=false;mode='run';nextPart();requestAnimationFrame(frame);
 }catch(e){console.error(e);release();back();toast(review?'Не удалось включить звук':'Проверь доступ к микрофону и звук в браузере')}
}
let current;
function nextPart(){
 seat=sequence.shift();plan=chart(song,seat);
 if(listening)current=tracks[seat];
 passed=streak=misses=score=0;eventTime=-10;particles=[];frost=-10;
}
function frame(){
 if(mode!=='run')return;
 t=audio.currentTime-start;
 if(t>=plan.length+(listening?0:.1)){
  if(sequence.length){start+=plan.length;nextPart();t=0}
  else{
   release();
   if(!listening){
    if(!current.pcm.some(v=>Math.abs(v)>.008)){returnTo();toast('Не слышно голоса. Проверь микрофон и спой ещё раз.');return}
    tracks[seat]=current;result();
   }else returnTo();
   return;
  }
 }
 while(passed<48&&t>=plan.ends[passed]+(listening?0:.045)){
  eventTime=t;
  if(current.hits[passed++]){
   score++;streak++;misses=0;burst(195+93*Math.sin(t*2.1),477,16);
   if(streak%5===0)frost=t+1;
  }else{streak=0;misses++}
 }
 road();requestAnimationFrame(frame);
}
function cancel(){
 mode='stopped';release();returnTo();
}
pauseButton.textContent='×';pauseButton.setAttribute('aria-label','Остановить');
pauseButton.onclick=cancel;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='run')cancel()});
window.addEventListener('pagehide',release);
async function boot(){
 await Promise.all(images.map(i=>i.decode()));
 requestAnimationFrame(idleAnimation);
 if(!match&&location.hash.startsWith('#duet.'))return expired();
 try{
  for(const code of codes)tracks.push(await transfer(id,tracks.length,code));
  if(tracks.length===2)result();else home();
 }catch{expired()}
}
function expired(){
 panel(title(),'<p>Не удалось открыть запись. Проверь сеть или попроси новую ссылку. Приглашение действует 24 часа.</p>',[['Повторить',()=>location.reload()],['Начать свою игру',()=>choose(id),'alt']],true);
}
boot().catch(()=>toast('Не удалось загрузить сцену. Обнови страницу.'));
