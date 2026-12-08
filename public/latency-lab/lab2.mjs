import {plan2,schedule2,evaluate2,summarize2,LIMITS,PROBE_REVISION,LAB_REVISION} from './stage2.mjs';
const $=id=>document.getElementById(id);
let run=null,active=null;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function check(token){if(token.cancelled||document.hidden)throw Error('Тест остановлен или страница скрыта');}
function bounded(promise,ms,message){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms);})]).finally(()=>clearTimeout(timer));}
function actualSession(){try{return navigator.audioSession?.type??null}catch{return null}}
function audioInfo(ctx,track){let s={};try{s=track.getSettings()}catch{}return {contextState:ctx.state,sampleRate:ctx.sampleRate,baseLatencyMs:Number.isFinite(ctx.baseLatency)?ctx.baseLatency*1000:null,outputLatencyMs:Number.isFinite(ctx.outputLatency)?ctx.outputLatency*1000:null,audioSession:actualSession(),microphone:{sampleRate:s.sampleRate??null,channels:s.channelCount??null,latencyMs:Number.isFinite(s.latency)?s.latency*1000:null,echoCancellation:s.echoCancellation??null,noiseSuppression:s.noiseSuppression??null,autoGainControl:s.autoGainControl??null,muted:track.muted,readyState:track.readyState}}}
function fmt(v){return Number.isFinite(v)?v.toFixed(1)+' мс':'—'}
function render(){
 const data=run,rows=data?.trials??[],repeats=data?.repeats??3,summary=summarize2(rows,repeats);$('results').replaceChildren();
 for(const g of summary.groups){const tr=document.createElement('tr');if(Object.values(g.metrics).some(m=>m.eligible))tr.className='eligible';for(const val of [g.mode==='continuous'?'Непрерывно':'Перезапуск',g.warmupMs+' мс',g.controlValid+'/'+g.total,fmt(g.medianControlMs),Number.isFinite(g.medianSlopePct)?g.medianSlopePct.toFixed(2)+'%':'—',Number.isFinite(g.medianWaveformScale)?g.medianWaveformScale.toFixed(2):'—']){const td=document.createElement('td');td.textContent=val;tr.append(td)}$('results').append(tr)}
 const winner=summary.fastestObserved;$('winner').textContent=winner?'Предварительный кандидат: '+winner.method+', '+winner.mode+', '+winner.warmupMs+' мс. Макс. |Δ| '+fmt(winner.maxErrorMs)+'.':!data?'Данных ещё нет.':data.status==='completed'?(repeats===1?'Быстрый тест завершён. Для выбора нужны минимум три повтора.':'Ни один вариант не прошёл заданные критерии.'):'Выбор после завершения всех замеров.';
 $('progress').max=data?.order.length??1;$('progress').value=rows.length;
 $('save').disabled=$('copy').disabled=!data||!!active;
}
function reportText(){return JSON.stringify({...run,summary:summarize2(run.trials,run.repeats)},null,2)}
function stop(reason='Остановлено пользователем'){if(!active)return;const t=active;t.cancelled=true;t.reason=reason;t.abort?.();for(const track of t.stream?.getTracks()??[])track.stop();if(t.ctx&&t.ctx.state!=='closed')void t.ctx.close().catch(()=>{});}
async function trial(ctx,mic,track,condition,token){
 // Additional settling after suspend/resume; not a cold physical audio session.
 if(condition.mode==='resume'){await bounded(ctx.suspend(),3000,'Не удалось приостановить AudioContext');check(token);await bounded(ctx.resume(),4000,'Не удалось возобновить AudioContext');token.lastResume=performance.now();check(token);}
 const factor=Math.max(1,Math.floor(ctx.sampleRate/4000)),rate=ctx.sampleRate/factor,p=plan2(rate,condition.firstPattern);
 const start=Math.ceil((ctx.currentTime+.3+condition.warmupMs/1000)*ctx.sampleRate/factor)*factor;
 const node=new AudioWorkletNode(ctx,'anyminus-smart-latency-capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,processorOptions:{start,factor,count:p.count}});
 const sources=[];let timer,guard;const infoBefore=audioInfo(ctx,track),began=performance.now();
 try{
  const data=new Promise((resolve,reject)=>{
   token.abort=()=>reject(Error(token.reason||'Остановлено'));
   node.port.onmessage=e=>e.data instanceof Float32Array&&e.data.length===p.count?resolve(e.data):reject(Error('Неверный буфер микрофона'));
   node.onprocessorerror=()=>reject(Error('Ошибка AudioWorklet'));
   timer=setTimeout(()=>reject(Error('Тайм-аут захвата')),Math.ceil((p.count/rate+condition.warmupMs/1000+3)*1000));
   guard=setInterval(()=>{if(token.cancelled||document.hidden||ctx.state!=='running'||track.readyState!=='live'||track.muted)reject(Error('Аудиопоток прерван или микрофон недоступен'));},100);
  });
  // Worklet output is always silent. Microphone is never monitored.
  mic.connect(node);node.connect(ctx.destination);
  const emit=(reference,offset)=>{const buffer=ctx.createBuffer(1,reference.length*factor,ctx.sampleRate),channel=buffer.getChannelData(0);for(let j=0;j<channel.length;j++){const index=j/factor,k=Math.floor(index),f=index-k;channel[j]=reference[k]*(1-f)+(reference[k+1]??0)*f;}const source=ctx.createBufferSource();sources.push(source);source.buffer=buffer;source.connect(ctx.destination);source.start((start+offset*factor)/ctx.sampleRate);};
  p.references.forEach((r,i)=>emit(r,p.offsets[i]));
  const samples=await data;check(token);const analysis=evaluate2(samples,p,rate);
  return {...condition,...analysis,rate,elapsedMs:Math.round(performance.now()-began),schedule:{signalOffsetsMs:p.offsets.map(o=>o*1000/rate),controlOffsetMs:p.offsets.at(-1)*1000/rate},infoBefore,infoAfter:audioInfo(ctx,track),msSinceContextResumeAtScheduling:Math.round(began-token.lastResume),msSinceMicConnectedAtScheduling:Math.round(began-token.micConnected)};
 }finally{clearTimeout(timer);clearInterval(guard);token.abort=null;for(const s of sources){try{s.stop()}catch{}s.disconnect()}try{mic.disconnect(node)}catch{}node.disconnect();node.port.close();}
}
async function start(){
 if(active)return;const token={cancelled:false,ctx:null,stream:null,abort:null,reason:null};active=token;
 const repeats=Number($('repeats').value),route=$('route').value,session=$('session').value,processing=$('processing').value,order=schedule2(repeats);
 run={schema:2,labRevision:LAB_REVISION,probeRevision:PROBE_REVISION,startedAt:new Date().toISOString(),routeSelfReported:route,requestedSession:session,processing,repeats,order,limits:LIMITS,environment:{platform:navigator.platform,userAgent:navigator.userAgent.slice(0,300)},status:'running',trials:[]};
 const oldSession=actualSession();let restoreSession=false,mic=null,keepAlive=null;
 $('report').hidden=true;$('report').value='';$('start').disabled=true;$('stop').disabled=false;for(const id of ['route','session','processing','repeats'])$(id).disabled=true;render();
 try{
  $('status').textContent='Разреши доступ к микрофону.';
  if(!navigator.mediaDevices?.getUserMedia||!window.AudioContext||!window.AudioWorkletNode)throw Error('Нужны HTTPS, микрофон и AudioWorklet. Попробуй Safari или Chrome.');
  try{if(navigator.audioSession){navigator.audioSession.type=session;restoreSession=true}}catch{}
  const ctx=token.ctx=new AudioContext({latencyHint:'playback'});
  // Resume from the explicit click before awaiting microphone permission.
  await bounded(ctx.resume(),4000,'Не удалось запустить AudioContext');check(token);
  const enabled=processing==='system';
  const permission=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:enabled,noiseSuppression:enabled,autoGainControl:enabled},video:false}).then(stream=>{if(token.cancelled){stream.getTracks().forEach(t=>t.stop());throw Error('Остановлено')}token.stream=stream;return stream;});
  const stream=await permission;check(token);const track=stream.getAudioTracks()[0];if(!track)throw Error('Нет аудиодорожки микрофона');
  await bounded(ctx.resume(),4000,'Аудиосессия не запустилась после разрешения микрофона');
  await bounded(ctx.audioWorklet.addModule('../smart-latency-worklet.js'),5000,'Не удалось загрузить AudioWorklet');
  mic=ctx.createMediaStreamSource(stream);keepAlive=ctx.createGain();keepAlive.gain.value=0;mic.connect(keepAlive);keepAlive.connect(ctx.destination);token.micConnected=token.lastResume=performance.now();run.initialAudio=audioInfo(ctx,track);
  for(const [i,condition] of order.entries()){
   check(token);$('status').textContent='Замер '+(i+1)+' из '+order.length;$('current').textContent=(condition.mode==='continuous'?'Непрерывно':'Перезапуск')+' · ожидание '+condition.warmupMs+' мс · '+condition.firstPattern;
   try{const row=await trial(ctx,mic,track,condition,token);run.trials.push(row)}catch(e){if(token.cancelled||document.hidden)throw e;run.trials.push({...condition,errorMs:null,reading:null,control:null,details:{status:'unavailable',reason:String(e.message||e).slice(0,180),hits:[],spreadMs:null},infoAfter:audioInfo(ctx,track)});if(ctx.state==='closed'||track.readyState!=='live')throw e;}
   render();await sleep(250);
  }
  run.status='completed';$('status').textContent='Эксперимент завершён.';
 }catch(e){run.status=token.cancelled?'stopped':'error';run.error=token.reason||String(e.message||e).slice(0,200);$('status').textContent=run.error}
 finally{token.cancelled=true;token.abort?.();try{mic?.disconnect();keepAlive?.disconnect()}catch{}for(const t of token.stream?.getTracks()??[])t.stop();if(token.ctx&&token.ctx.state!=='closed')try{await token.ctx.close()}catch{}if(restoreSession)try{navigator.audioSession.type=oldSession??'auto'}catch{}run.finishedAt=new Date().toISOString();active=null;$('current').textContent='';$('start').disabled=false;$('stop').disabled=true;for(const id of ['route','session','processing','repeats'])$(id).disabled=false;render();}
}
$('start').addEventListener('click',()=>void start());$('stop').addEventListener('click',()=>stop());document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('Страница скрыта — тест остановлен')});window.addEventListener('pagehide',()=>stop('Страница закрыта'));
$('save').addEventListener('click',async()=>{if(!run||active)return;const file=new File([reportText()],'AnyMinus-latency-lab-stage2-'+Date.now()+'.json',{type:'application/json'});try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return}}catch(e){if(e.name==='AbortError')return}const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)});
$('copy').addEventListener('click',async()=>{if(!run||active)return;const value=reportText();try{await navigator.clipboard.writeText(value);$('status').textContent='JSON скопирован.'}catch{$('report').hidden=false;$('report').value=value;$('report').focus();$('report').select();$('status').textContent='Выдели и скопируй JSON вручную.'}});
render();
