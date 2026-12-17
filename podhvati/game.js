'use strict';
// Local-only invitation. A standalone copy embeds media as data URLs.
const paths = ['scenes.webp','bridge.webp','rider.webp','neva.mp3','mark.svg'];
const $ = s=>document.querySelector(s);
const cv=$('canvas'), ctx=cv.getContext('2d'), ui=$('#ui'), pauseButton=$('#pause');
ctx.scale(2,2);
const sourceHTML=document.documentElement.outerHTML;
const challenge=JSON.parse($('#challenge').textContent);
const images=paths.slice(0,3).map(path=>Object.assign(new Image(),{src:path}));
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
let audio, backing, bus, music, mic, analyser, recorder, recording, voice, guest;
let mode='loading', startAt=0, t=0, last=0, runId=0, seat=0, useMic=false;
let score=0, best=0, streak=0, peak=0, target=0, lane=0, held=false, power=0, flying=0;
let notes=[], particles=[], glint=0, timer, replay=false, incoming=!!challenge.invite;
try{best=Number(localStorage.getItem('podhvati.neva.best'))||0}catch{}
const messages=['Ты на том берегу…','Я к тебе долечу-у-у!'];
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
function home(){
 stopMic();voice=null;recording=null;clip=null;mode='home';scene(incoming?1:0,0);
 const title=incoming?'<small>Тебя зовут в дуэт</small><h2>«Ты на том<br>берегу…»</h2>':'<div class="brand"><img alt="" src="'+paths[4]+'">Anyminus Karaoke</div><h1>Подхвати!</h1>';
 const actions=[['Спеть с микрофоном',()=>prepare(true)],['Играть без микрофона',()=>prepare(false),'alt']];
 if(incoming)actions.push(['Послушать начало',previewGuest,'link']);
 panel(title,'<strong>'+(incoming?'Подхвати вторую строчку':'Спой первую строчку.<br>Кто подхватит?')+'</strong><p>Над Невой · 36 секунд'+(best?' · Рекорд '+best+'/40':'')+'</p>',actions);
}
function prepare(sing){
 mode='ready';
 const when=incoming?'После первой строчки':'Когда появится мост';
 const line=messages[Number(incoming)];
 const move=sing
  ? 'Спой <em>«'+line+'»</em> и тяни «у». Пока звучит голос, растёт световой мост.'
  : 'Зажми экран или пробел на своей строчке. Мост вырастет, и кот перелетит реку.';
 const finish=incoming?'Послушай ваш дуэт и сохрани клип на память.':
   'Отправь другу начало песни. Он допоёт «Я к тебе долечу-у-у!»';
 const steps=[
  ['Веди кота за нотами','Двигай пальцем влево и вправо. Лови трамплины, объезжай красные барьеры.'],
  [when+' · '+(incoming?'28':'24')+' с',move],
  [incoming?'Собери дуэт':'Передай эстафету',finish]
 ];
 panel('<small>Над Невой · 36 секунд</small><h2>Как играть</h2><ol>'+
  steps.map(([title,text])=>'<li><b>'+title+'</b>'+text+'</li>').join('')+'</ol>',
  '<p>'+(sing?'Запишем только твою строчку. Чистоту пения не оцениваем. Лучше в наушниках.':'Микрофон выключен. Вместо голоса прозвучит мелодия.')+'</p>',
  [[sing?'Разрешить микрофон и начать':'Поехали!',()=>begin(sing)],['Назад',home,'link']]);
 ui.className='guide';
}
async function initSound(){
 audio ||= new AudioContext();
 await audio.resume();
 if(!backing)backing=await audio.decodeAudioData(await (await fetch(paths[3])).arrayBuffer());
 if(challenge.voice&&!guest)guest=await audio.decodeAudioData(await (await fetch(challenge.voice)).arrayBuffer());
}
async function previewGuest(){
 try{await initSound();if(mode!=='home')return;
 if(guest){const s=audio.createBufferSource();s.buffer=guest;s.connect(audio.destination);s.start(0,0,4)}
 else phrase(0,audio.currentTime,audio.destination);
 ui.querySelectorAll('button').forEach(b=>b.disabled=true);
 setTimeout(()=>{if(mode==='home')home()},4000);
 }catch{toast('Не удалось воспроизвести партию')}
}
function tone(midi,at,len,volume,out,kind='sine'){
 const osc=audio.createOscillator(),gain=audio.createGain();
 osc.type=kind;osc.frequency.value=440*2**((midi-69)/12);
 gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(volume,at+.013);
 gain.gain.exponentialRampToValueAtTime(volume*.52,at+len*.85);
 gain.gain.exponentialRampToValueAtTime(.0001,at+len+.06);
 osc.connect(gain).connect(out);osc.start(at);osc.stop(at+len+.08);
}
function phrase(part,when,out){
 const melody=part?[74,76,78,79,81,86]:[71,74,78,76,74,76];
 melody.forEach((m,i)=>{
  const at=when+[0,.5,1,2,2.25,2.5][i],d=[.41,.4,.82,.22,.21,1.36][i];
  tone(m,at,d,.22,out,'triangle');tone(m-12,at,d,.08,out);
 });
}
function stopMic(){
 if(recorder?.state==='recording')recorder.stop();
 mic?.getTracks().forEach(track=>track.stop());mic=null;analyser=null;
}
function capture(){
 const chunks=[],id=runId;
 recorder=new MediaRecorder(mic);
 const rec=recorder;
 recording=new Promise(resolve=>{
  rec.ondataavailable=e=>chunks.push(e.data);
  rec.onstop=async()=>{
   try{
    const b=await audio.decodeAudioData(await new Blob(chunks).arrayBuffer());
    if(id===runId)voice=b;
   }catch{toast('Запись не прочиталась. Попробуй перепеть.')}
   resolve();
  };
  rec.onerror=()=>resolve();
 });
 recorder.start();
}
async function openMic(){
   if(!window.MediaRecorder)throw Error();
   mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
   analyser=audio.createAnalyser();analyser.fftSize=1024;
   audio.createMediaStreamSource(mic).connect(analyser);
   if(document.hidden){stopMic();throw Error()}
}
async function begin(sing,retry=false){
 mode='loading';ui.innerHTML='';toast('Готовим полёт…');
 try{await initSound()}catch{home();toast('Звук недоступен. Открой игру в браузере через HTTPS или автономный файл.');return}
 if(sing){
  try{
   await openMic();
  }catch{stopMic();prepare(false);toast('Нет доступа к микрофону. Можно сыграть касаниями.');return}
 }
 toast('');seat=Number(incoming);useMic=sing;voice=null;recording=null;
 if(!retry){
  score=peak=streak=target=lane=0;
  notes=chart();resetCourse();
 }
 flying=0;play(retry?24:0,false);
}
function chart(){
 const pitches=[71,74,76,81,79,78,74,71,73,76,81,76,78,76,74,71,69,74,76,78,79,83,81,79,76,81,85,81,83,81,78,74,76,78,81,86,83,81,76,81];
 const lanes='1111'+'00122100'+'11012210'+'01221100'+'12210121'+'0211';
 return pitches.map((m,i)=>({m,x:Number(lanes[i])-1,at:i<4?i+.55:i<36?4.5+(i-4)*.5:20.9+(i-36)*.91}));
}
let jumps,stars,blocked,shields,frost,flash,course;
function resetCourse(){
 jumps=-3;stars=blocked=shields=0;frost=0;flash=null;
 // Each launch has one airborne star above the next beat.
 course=[
  [5,'gate',0],[7,'ramp'],[8,'star'],[8,'gate',1],
  [10,'gate',0],[13,'gift'],[14,'gate',1],[16,'ramp'],[17,'star'],[17,'gate',1],
  [19,'ice'],[21,'gate',-1],[23,'gift'],[24,'gate',1],[26,'ramp'],[27,'star'],[27,'gate',-1],
  [29,'gate',0],[32,'ice'],[34,'gate',0],[36,'gift'],[38,'ramp'],[39,'star'],[39,'gate',0]
 ].map(([i,type,x])=>({type,x:x??notes[i].x,at:notes[i].at}));
}
function celebrate(text,color,note){
 flash={text,color,at:t};
 burst(195+lane*111,450,24);
 tone(note,audio.currentTime,.22,.11,bus);
 tone(note+7,audio.currentTime+.09,.23,.09,bus);
}
function airborne(){return t-jumps<1.02}
function obstacles(){
 for(const item of course){
  if(item.done||t<item.at)continue;
  const hit=Math.abs(lane-item.x)<.54;
  if(!hit&&t-item.at<.13&&item.type!=='gate')continue;
  item.done=true;
  if(!hit||t-item.at>.18)continue;
  switch(item.type){
   case 'ramp':jumps=t;celebrate('Взлёт!',gold,79);break;
   case 'star':if(airborne()){stars++;celebrate('★  '+stars+' / 4',gold,86)}break;
   case 'gift':shields=1;celebrate('Щит!',cyan,74);break;
   case 'ice':frost=t+2.55;celebrate('Ледяной магнит!',cyan,83);break;
   case 'gate':
    if(airborne())break;
    if(shields){shields--;celebrate('Щит спас серию',cyan,71)}
    else{streak=0;blocked++;celebrate('Барьер! Серия сброшена','#ff9eae',43)}
    break;
  }
 }
}
let exportRec, clip, clipReady;
function play(from,review,exporting=false){
 const id=++runId;
 ui.innerHTML='';ui.className='';mode='run';pauseButton.hidden=review;
 held=false;particles=[];power=0;glint=-2;replay=review;
 bus=audio.createGain();bus.connect(audio.destination);
 if(exporting){renderClipStart();startClip()}
 music=audio.createBufferSource();music.buffer=backing;music.connect(bus);
 startAt=audio.currentTime+.12-from;last=t=from;
 music.start(startAt+from,from);
 for(const part of [0,1]){
  const buf=part===seat?(review?voice:null):guest;
  const at=startAt+24+part*4;
  if(buf){const s=audio.createBufferSource();s.buffer=buf;s.connect(bus);s.start(at,0,4)}
  else if(part!==seat||!useMic||review)phrase(part,at,bus);
 }
 const loop=()=>{
  if(runId!==id)return;
  if(mode==='run'){
   t=Math.max(from,audio.currentTime-startAt);
   const dt=clamp(t-last,0,.1);last=t;
   update(dt);render();
   if(t>=36){finish(id,exporting);return}
  }
  requestAnimationFrame(loop);
 };
 loop();
}
const samples=new Float32Array(1024);
function update(dt){
 lane+=(target-lane)*(1-Math.exp(-dt*26));
 if(t<24)obstacles();
 for(const n of notes){
  if(n.done||t<n.at)continue;
  if(Math.abs(lane-n.x)<(t<frost?1.54:.54)&&t<n.at+.18){
   n.done=n.hit=true;score++;streak++;peak=Math.max(peak,streak);glint=t;
   tone(n.m,audio.currentTime,.37,.27,bus);
   tone(n.m+12,audio.currentTime,.13,.06,bus);
   burst(195+lane*111,558,12);
  }else if(t>=n.at+.18){n.done=true;streak=0}
 }
 const since=t-24-4*seat;
 if(!replay&&since>=0&&since<4){
  if(useMic&&!recording){
   try{capture()}catch{stopMic();useMic=false;toast('Удерживай экран вместо голоса')}
  }
  let level=held?1:0;
  if(analyser){
   analyser.getFloatTimeDomainData(samples);
   let sum=0;for(const x of samples)sum+=x*x;
   level=clamp((Math.sqrt(sum/samples.length)-.012)*18);
  }
  power+=(level-power)*.4;
  if(power>.15)flying+=dt;
 }else if(since>=4&&mic)stopMic();
 if(t>=32&&Math.floor(t*2)!==Math.floor((t-dt)*2)){
  burst(t<32.5?195:65+Math.random()*260,120+Math.random()*150,44);
 }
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
function props(point){
 for(let i=course.length-1;i>=0;i--){
  const item=course[i],d=item.at-t;
  if(d>2.65||d<-.27||item.done&&item.type!=='gate')continue;
  const z=1/(1+Math.max(-.25,d)*1.6),[x,y]=point(z,item.x);
  ctx.save();ctx.translate(x,y);ctx.scale(z+.07,z+.07);
  if(item.type==='gate'){
   for(const a of [-39,39]){
    line([[a,0],[a,-51]],'#42182e',8);
    dot(a,-53,5,Math.sin(t*18)>0?'#fff':'#ff364e');
   }
   ctx.shadowBlur=14;ctx.shadowColor='#ff341b';
   ctx.fillStyle='#ff2449';ctx.fillRect(-45,-43,90,25);ctx.shadowBlur=0;
   for(let j=-44;j<36;j+=20)poly([[j,-18],[j+10,-43],[j+19,-43],[j+9,-18]],'#fff4dc');
  }else if(item.type==='ramp'||item.type==='ice'){
   const ice=item.type==='ice',c=ice?cyan:'#ffcb43';
   ctx.shadowColor=c;ctx.shadowBlur=17;
   poly([[-50,9],[-32,-48],[32,-48],[50,9]],c);
   poly([[-45,7],[-30,-45],[30,-45],[45,7]],ice?'#148eca':'#b51c75');
   if(ice)label('❄',0,-4,40);
   else for(const h of [-30,-14,2])line([[-19,h],[0,h-10],[19,h]],'#fff',5);
  }else if(item.type==='star'){
   ctx.translate(0,-153+4*Math.sin(10*t));
   ctx.rotate(Math.sin(5*t)*.22);ctx.shadowColor='#ffac15';ctx.shadowBlur=24;
   const pts=Array.from({length:10},(_,k)=>{
    const a=k*Math.PI/5,r=k%2?14:31;
    return [Math.sin(a)*r,-Math.cos(a)*r];
   });
   poly(pts,'#ffb11a');ctx.scale(.8,.8);poly(pts,'#fff2a1');
  }else{
   ctx.translate(0,-24+Math.sin(7*t)*4);ctx.rotate(.1*Math.sin(t*6));
   ctx.fillStyle='#00bcbb';ctx.fillRect(-20,-14,40,34);
   ctx.fillStyle='#58fff3';ctx.fillRect(-23,-19,46,10);
   ctx.fillStyle=gold;ctx.fillRect(-4,-19,8,39);
   for(const sign of [-1,1])line([[0,-19],[14*sign,-24],[10*sign,-32],[0,-19]],gold,4);
  }
  ctx.restore();
 }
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
 props(point);
 for(let i=notes.length-1;i>=0;i--){
  const n=notes[i],d=n.at-t;if(n.done||d>2.65)continue;
  const z=1/(1+Math.max(-.18,d)*1.6);
  const [x,y]=point(z,n.x);
  ctx.save();ctx.translate(x,y-(course.some(o=>o.at===n.at&&o.x===n.x)?80:48)*z);ctx.scale(.27+z,.27+z);
  ctx.shadowBlur=22;ctx.shadowColor='#ffad15';
  dot(-7,6,9,'#ffbf2c');ctx.fillStyle=gold;ctx.fillRect(-3,-23,5,30);
  poly([[-3,-23],[14,-17],[14,-9],[-3,-15]],gold);dot(-9,3,3,'#fffada');ctx.restore();
 }
 const flight=clamp((t-jumps)/1.02),lift=4*flight*(1-flight);
 const x=195+lane*111,y=555+Math.sin(t*12.566)*3-125*lift;
 if(lift){
  ctx.fillStyle='#0a031778';ctx.beginPath();ctx.ellipse(x,552,43,12,0,0,Math.PI*2);ctx.fill();
 }
 const aura=streak>=8?cyan:pink;
 for(const side of [-1,1])line([[x+side*25,y+18],[x+side*74+(lane-target)*95,790]],aura,5,24);
 ctx.save();ctx.translate(x,y);ctx.rotate((target-lane)*.26+Math.sin(flight*Math.PI*2)*.34);
 ctx.scale(1+lift*.19,1+lift*.19);
 if(shields){
  const bubble=ctx.createRadialGradient(0,-51,20,0,-51,69);
  bubble.addColorStop(0,'#64fafa05');bubble.addColorStop(.9,'#65f9ff45');bubble.addColorStop(1,'#c7ffffcc');
  dot(0,-51,69,bubble);
 }
 ctx.drawImage(images[2],-62,-112,124,122);ctx.restore();
 if(!lift&&glint>0&&t-glint<.22)label('+1',x,414-(t-glint)*105,24,gold);
 for(let i=0;i<54;i++)dot((i*73+Math.sin(t+i)*6)%390,(i*139+t*(13+i%8*6))%780,i%3*.55+.3,'#ffffffaa');
 label('♫  '+score+' / 40',76,59,21,gold);
 line([[145,52],[310,52]],'#ffffff55',5);line([[145,52],[145+t*165/24,52]],pink,5);
 label('★ '+stars+' / 4',70,90,16,gold);
 if(shields)label('ЩИТ',295,89,14,cyan);
 if(flash&&t-flash.at<.82)label(flash.text,195,139,27,flash.color);
 else if(streak>=3)label(streak+' подряд!',195,130,32,streak>=8?cyan:gold,850);
 label(t<4?'←   Веди пальцем   →':t<5.2?'Объедь красный барьер':t<7?'На трамплин за звездой!':t<10?'Подарок даёт щит':t<13?'Снежинка притягивает ноты':t<20?'НАД НЕВОЙ   •   0:'+String(36-Math.floor(t)).padStart(2,'0'):(seat?'Сначала слушай':useMic?'После отсчёта пой':'Приготовься зажать экран'),195,706,17);
 if(t>=21){
  label(String(Math.ceil(24-t)),195,211,50);
  label(messages[seat],195,666,25,gold);
 }
}
function bridge(){
 scene(1,1);
 const part=Number(t>=28),mine=seat===part&&!replay,frac=(t-24-part*4)/4;
 const color=part?pink:cyan;
 const level=mine?power:.7;
 const end=mine?clamp(.05+flying/1.35):frac;
 for(let j=0;j<2;j++){
  const pts=[];
  for(let i=0;i<=80;i++){
   const k=i/80;
   pts.push([195+(j?1:-1)*(1-k)*195,770-k*192+Math.sin(k*21+t*9)*level*10]);
   if(k>end)break;
  }
  line(pts,color,4,22);
 }
 label(mine?(useMic?'ПОЙ СЕЙЧАС  •  ЗАПИСЬ':'ЗАЖМИ ЭКРАН'):part?'ОТВЕТ':'ПЕРВАЯ СТРОКА',195,98,15,color);
 label(messages[part],195,150,30);
 line([[45,174],[345,174]],'#fff5',4);line([[45,174],[45+300*frac,174]],color,4,10);
 if(mine){
  dot(195,680,33+level*14,'#ff469655');dot(195,680,29,pink);
  label(useMic?'♪':'●',195,690,27);
  label(useMic?'Тяни «у» — мост растёт!':'Держи, чтобы построить мост',195,745,18);
 }else if(!part&&seat&&!replay){
  label(useMic?'Слушай. Затем пой':'Слушай. Затем зажми экран',195,674,17);
  label(messages[1],195,712,24,gold);
  for(let i=0;i<3;i++)dot(175+i*20,738,5,frac>.62+i*.125?gold:'#fff5');
 }
}
function render(){
 if(t<24)road();
 else if(t<32)bridge();
 else{
  scene(0,2);label(flying>.45?'Долетели!':'На честном мяу!',195,128,38);
  label('♫ '+score+' / 40    ★ '+stars+' / 4    Серия '+peak,195,170,19,gold);
  label('Подхвати!   /   Anyminus Karaoke',195,673,18);
  if(flying<=.45)label('☂',195,222,48,cyan);
  else if(stars===4)label('★   ★   ★   ★',195,222,32,gold);
 }
 sparkles();
}
function steer(e){
 const r=cv.getBoundingClientRect();target=clamp(Math.floor(3*(e.clientX-r.left)/r.width)-1,-1,1);
}
cv.onpointerdown=e=>{if(mode==='run'){cv.setPointerCapture(e.pointerId);held=true;steer(e)}};
cv.onpointermove=e=>{if(held)steer(e)};
cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=()=>held=false;
window.onkeydown=e=>{
 if(mode!=='run'||replay||e.repeat)return;
 if(e.key==='ArrowLeft')target=Math.max(-1,target-1);
 if(e.key==='ArrowRight')target=Math.min(1,target+1);
 if(e.code==='Space'){e.preventDefault();held=true}
 if(e.key==='Escape')pause();
};
window.onkeyup=e=>{if(e.code==='Space')held=false};
function pause(){
 if(mode!=='run'||replay)return;
 mode='paused';pauseButton.hidden=true;held=false;audio.suspend();
 const vocal=t>=24&&useMic;
 stopMic();
 panel('<h2>Пауза</h2>',vocal?'<p>Повторим припев с начала.</p>':'',[
 ['Продолжить',async()=>{
  if(vocal){abort();await begin(true,true);return}
  ui.querySelectorAll('button').forEach(button=>button.disabled=true);
  if(useMic){
   try{await openMic()}catch{abort();prepare(false);toast('Микрофон недоступен');return}
  }
  await audio.resume();ui.innerHTML='';ui.className='';mode='run';pauseButton.hidden=false;
 }],['Выйти',()=>{abort();home()},'alt']],true);
}
function abort(){
 runId++;stopMic();bus?.disconnect();music?.stop();pauseButton.hidden=true;
 if(exportRec?.state==='recording')exportRec.stop();
}
pauseButton.onclick=pause;
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return;
 if(mode==='run'&&replay){abort();result();return}
 if(mode==='run')pause();
 if(mic){abort();home();toast('Микрофон выключен при сворачивании')}
});
function renderClipStart(){t=24;render()}
function startClip(){
 clip=null;clipReady=null;
 try{
  const output=document.createElement('canvas');
  output.width=720;output.height=1280;
  const frame=output.getContext('2d');
  const copy=()=>{
   frame.drawImage(cv,0,0,780,1560,0,-80,720,1440);
   if(mode==='run'&&replay)requestAnimationFrame(copy);
  };
  copy();
  const video=output.captureStream(30),dest=audio.createMediaStreamDestination();
  bus.connect(dest);
  const stream=new MediaStream([...video.getVideoTracks(),...dest.stream.getAudioTracks()]);
  const mimeType=['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(x=>MediaRecorder.isTypeSupported(x));
  const chunks=[],rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4000000});
  exportRec=rec;
  clipReady=new Promise(resolve=>{
   rec.ondataavailable=e=>chunks.push(e.data);
   rec.onstop=()=>{
    stream.getTracks().forEach(x=>x.stop());
    if(chunks.length&&rec===exportRec)clip=new File(chunks,'Podhvati.'+(rec.mimeType.includes('mp4')?'mp4':'webm'),{type:rec.mimeType.split(';')[0]});
    resolve();
   };
   rec.onerror=()=>resolve();
  });
  rec.start();
 }catch{toast('В этом браузере доступен только просмотр');clipReady=null}
}
async function finish(id,exporting){
 mode='finishing';pauseButton.hidden=true;stopMic();bus.disconnect();
 if(exporting&&exportRec?.state==='recording')exportRec.stop();
 if(recording)await recording;
 if(exporting&&clipReady)await clipReady;
 if(id!==runId)return;
 best=Math.max(score,best);
 try{localStorage.setItem('podhvati.neva.best',String(best))}catch{}
 if(exporting&&clip)sharePanel(clip);else result();
}
function result(){
 mode='result';scene(0,2);
 const choices=[['▶  Посмотреть дуэт · 12 с',()=>play(24,true)]];
 if(!incoming)choices.push(['Передать игру другу',invitation,'alt']);
 choices.push(['Сохранить клип',exportPanel,'alt'],['Ещё варианты',options,'link']);
 panel('<small>♫ '+score+' из 40 · ★ '+stars+'/4 · серия '+peak+'</small><h2>'+(flying>.45?'Долетели!':'На честном мяу!')+'</h2>',
 useMic&&!voice?'<p>Запись недоступна. Звучит мелодия.</p>':'',choices);
}
function options(){
 panel('<h2>Ещё дубль?</h2>','',[
 ['Повторить припев',()=>begin(useMic,true)],['Сыграть заново',()=>begin(useMic),'alt'],
 ['На главную',home,'alt'],['Назад',result,'link']],true);
}
function exportPanel(){
 panel('<h2>Твой дуэт</h2>','<p>Запишем повтор в видео со звуком. Оставь игру открытой на 12 секунд. Перед отправкой получи согласие второго участника.</p>',
 [['Записать повтор',()=>play(24,true,true)],['Отмена',result,'link']],true);
}
function sharePanel(file){
 panel('<h2>Готово!</h2>','<p>'+file.name+' · '+(file.size/1048576).toFixed(1)+' МБ</p>',[
 [navigator.canShare?.({files:[file]})?'Поделиться':'Скачать файл',async()=>{
  if(navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
  }
  const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
 }],['Назад',result,'link']],true);
}
function dataURL(blob){
 return new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(blob)});
}
function invitation(){
 panel('<h2>Подхвати!</h2>','<p>Друг откроет HTML-файл в браузере и допоёт вторую строчку. '+(voice?'Внутри будет твой голос. Получатель сможет переслать запись.':'Первую строчку сыграет мелодия.')+'</p>',
 [['Собрать игру для друга',async()=>{
 try{
  let html=sourceHTML;
  if(!paths[0].startsWith('data:')){
   const code=await (await fetch('game.js')).text();
   const embedded=await Promise.all(paths.map(async path=>dataURL(await (await fetch(path)).blob())));
   html=html.replace('<script src="game.js"><\/script>',()=>'<script>'+code.replace(/const paths = .*?;/,()=> 'const paths = '+JSON.stringify(embedded)+';')+'<\/script>');
  }
  const payload={invite:true};
  if(voice)payload.voice=await dataURL(wav(voice));
  html=html.replace('application/json">{}<\/script>',()=> 'application/json">'+JSON.stringify(payload)+'<\/script>');
  sharePanel(new File(['<!doctype html>'+html],'Podhvati-duet.html',{type:'text/html'}));
 }catch{toast('Не удалось собрать файл. Проверь доступ к ресурсам игры.')}
 }],['Назад',result,'link']],true);
}
function wav(buffer){
 const samples=buffer.getChannelData(0).subarray(0,buffer.sampleRate*4);
 const data=new ArrayBuffer(44+samples.length*2),view=new DataView(data);
 function str(offset,s){for(let i=0;i<s.length;i++)view.setUint8(offset+i,s.charCodeAt(i))}
 str(0,'RIFF');view.setUint32(4,data.byteLength-8,true);str(8,'WAVEfmt ');
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,buffer.sampleRate,true);view.setUint32(28,buffer.sampleRate*2,true);
 view.setUint16(32,2,true);view.setUint16(34,16,true);str(36,'data');view.setUint32(40,samples.length*2,true);
 samples.forEach((s,i)=>view.setInt16(44+2*i,clamp(s,-1,1)*32767,true));
 return new Blob([data],{type:'audio/wav'});
}
Promise.all(images.map(i=>i.decode())).then(home).catch(()=>toast('Не удалось загрузить графику'));
