import {t as trUi} from './i18n.mjs';
import {nativeMixTiming,nativePlaybackRate,wavHeader} from './nativeMixModel.mjs';
type Params={music:number;vocals:number;pitch:number;speed:number};
const key=(p:Params)=>p.music+':'+p.vocals;
const same=(a:Params,b:Params)=>key(a)===key(b)&&a.pitch===b.pitch;
const error=()=>Error(trUi('Не удалось подготовить локальный микс. Выберите другой режим аудиовыхода.'));
const aborted=()=>new DOMException('Aborted','AbortError');
// Copy only bounded chunks, rather than duplicating both full decoded stems.
async function renderPCM(stems:AudioBuffer[],frames:number,p:Params,signal:AbortSignal){
 if(signal.aborted)throw aborted();
 const worker=new Worker(new URL('./nativeMix.worker.mjs',import.meta.url),{type:'module'}),parts:ArrayBuffer[]=[];
 try{
  for(let start=0;start<frames;start+=262144){
   if(signal.aborted)throw aborted();
   const end=Math.min(frames,start+262144),channels=stems.flatMap(s=>[s.getChannelData(0).slice(start,end),s.getChannelData(Math.min(1,s.numberOfChannels-1)).slice(start,end)]);
   const chunk=await new Promise<ArrayBuffer>((resolve,reject)=>{
    let timer=0;const done=(e?:unknown,b?:ArrayBuffer)=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);worker.onmessage=null;worker.onerror=null;if(e)reject(e);else resolve(b!)};
    const cancel=()=>done(aborted());
    worker.onmessage=e=>{if(e.data?.buffer instanceof ArrayBuffer&&e.data.buffer.byteLength===(end-start)*4)done(undefined,e.data.buffer);else done(error())};worker.onerror=()=>done(error());
    timer=window.setTimeout(()=>done(error()),10000);signal.addEventListener('abort',cancel,{once:true});
    try{worker.postMessage({channels,music:p.music,vocals:p.vocals},channels.map(c=>c.buffer))}catch(e){done(e)}
   });
   parts.push(chunk);
  }
  return new Blob(parts,{type:'application/octet-stream'});
 }finally{worker.terminate()}
}
export class NativeMix {
 private readonly element=document.createElement('audio');
 private readonly abort=new AbortController();
 private desired:Params={music:100,vocals:15,pitch:0,speed:1};
 private applied:Params|null=null;
 private pcm:Blob|null=null;private pcmKey='';private url='';private factor=1;
 private pending:Promise<void>|null=null;private intent=0;private timer=0;private at=0;private swapping=false;private wanted=false;private failed=false;
 private readonly frames:number;private readonly sampleRate:number;
 constructor(private readonly stems:AudioBuffer[],private readonly length:number,position:number){
  this.sampleRate=stems[0].sampleRate;
  this.frames=Math.min(...stems.map(s=>s.length),Math.floor(length*this.sampleRate));
  if(stems.length!==2||stems.some(s=>s.sampleRate!==this.sampleRate)||this.frames<1||this.frames*4>200*1024*1024)throw error();
  this.at=position;const a=this.element;a.dataset.nativeMix='true';a.preload='auto';a.setAttribute('playsinline','');a.setAttribute('aria-hidden','true');a.style.display='none';a.preservesPitch=false;document.body.appendChild(a);
 }
 get position(){return Math.max(0,Math.min(this.length,this.swapping||!this.url?this.at:this.element.ended?this.length:this.element.currentTime*this.factor));}
 get playing(){return this.wanted&&!this.failed&&(this.swapping||!this.element.paused);}
 get interrupted(){return this.wanted&&(this.failed||(!this.swapping&&!!this.url&&!this.element.ended&&this.element.paused));}
 get updating(){return this.swapping;}
 get playbackRate(){return this.url?this.element.playbackRate:null;}
 get pitchFactor(){return this.url?this.factor:null;}
 private rate(speed=this.desired.speed){const rate=nativePlaybackRate(speed,this.factor);this.element.preservesPitch=rate!==1;this.element.playbackRate=rate;}
 setSpeed(speed:number){if(this.url&&!this.swapping)this.rate(speed);this.desired={...this.desired,speed};}
 schedule(p:Params){this.desired={...p};clearTimeout(this.timer);if(!this.url&&!this.pending)return;this.timer=window.setTimeout(()=>{void this.configure(this.desired).catch(()=>{if(!this.abort.signal.aborted){this.failed=true;this.element.pause()}})},180);}
 async configure(p:Params){
  if(this.abort.signal.aborted)throw aborted();
  this.desired={...p};clearTimeout(this.timer);
  if(this.pending)return this.pending;
  const task=this.refresh();this.pending=task;try{await task}finally{if(this.pending===task)this.pending=null}
 }
 private async refresh(){
  while(!this.abort.signal.aborted){
   const p={...this.desired};
   if(this.applied&&same(this.applied,p)&&this.url){this.rate();return}
   if(!this.pcm||this.pcmKey!==key(p)){
    const pcm=await renderPCM(this.stems,this.frames,p,this.abort.signal);
    if(this.abort.signal.aborted)throw aborted();
    this.pcm=pcm;this.pcmKey=key(p);
   }
   if(!same(p,this.desired))continue;
   const timing=nativeMixTiming(this.sampleRate,p.pitch,p.speed);
   const file=new Blob([wavHeader(this.frames,timing.sampleRate),this.pcm],{type:'audio/wav'});
   if(this.abort.signal.aborted)throw aborted();if(!same(p,this.desired))continue;
   const url=URL.createObjectURL(file);
   const prior=this.url;this.at=this.position;this.swapping=true;this.element.pause();this.url=url;this.applied=null;
   try{
    await this.load(url);if(this.abort.signal.aborted)throw aborted();
    this.factor=timing.factor;this.element.currentTime=Math.min(this.element.duration,this.at/this.factor);
    this.rate();this.applied=p;this.failed=false;
    if(this.wanted&&this.element.currentTime<this.element.duration)await this.startElement();
   }catch(e){this.failed=true;throw e}
   finally{this.swapping=false;if(prior)URL.revokeObjectURL(prior)}
   if(same(p,this.desired))return;
  }
  throw aborted();
 }
 private load(url:string){return new Promise<void>((resolve,reject)=>{
  const a=this.element,signal=this.abort.signal;let timer=0,finished=false;
  const done=(e?:unknown)=>{if(finished)return;finished=true;clearTimeout(timer);a.removeEventListener('loadedmetadata',ready);a.removeEventListener('error',fail);signal.removeEventListener('abort',cancel);if(e)reject(e);else resolve()};
  const ready=()=>{if(Number.isFinite(a.duration)&&a.duration>0)done();else done(error())};
  const fail=()=>done(error()),cancel=()=>done(aborted());
  if(signal.aborted){cancel();return}
  a.addEventListener('loadedmetadata',ready);a.addEventListener('error',fail);signal.addEventListener('abort',cancel,{once:true});timer=window.setTimeout(fail,10000);a.src=url;a.load();
 })}
 private async startElement(){
  const intent=this.intent,valid=()=>this.wanted&&!this.abort.signal.aborted&&intent===this.intent;
  for(let attempt=0;attempt<3;attempt++){
   if(!valid())return;
   let timer=0;
   try{
    await Promise.race([this.element.play(),new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(error()),5000)})]);
    if(!valid()){if(!this.wanted||this.abort.signal.aborted)this.element.pause();return}
    // A resolved play() alone does not prove that the new output is advancing.
    const from=this.element.currentTime,deadline=performance.now()+900;
    while(valid()&&!document.hidden&&!this.element.paused&&!this.element.ended&&this.element.currentTime<=from+.015&&performance.now()<deadline){
     await new Promise<void>(resolve=>window.setTimeout(resolve,60));
    }
    if(!valid())return;
    if(!this.element.ended&&(this.element.paused||(!document.hidden&&this.element.currentTime<=from+.015)))throw error();
    this.failed=false;return;
   }catch(e){
    if(!valid())return;
    this.element.pause();
    // A genuine activation restriction needs a gesture; preserve the
    // configured URL so a subsequent click starts the element directly.
    if(attempt===2||document.hidden||(e instanceof DOMException&&e.name==='NotAllowedError')){this.failed=true;throw e}
   }finally{clearTimeout(timer)}
   await new Promise<void>(resolve=>window.setTimeout(resolve,attempt===0?150:350));
  }
 }
 async play(p:Params){
  this.wanted=true;this.failed=false;const intent=++this.intent;
  try{
   if(this.applied&&same(this.applied,p)&&this.url&&!this.pending&&!this.swapping){this.desired={...p};this.rate();if(this.position>=this.length-.001)this.seek(0);if(this.element.paused)await this.startElement();return}
   await this.configure(p);
   if(!this.wanted||intent!==this.intent)return;
   if(this.position>=this.length-.001)this.seek(0);
   if(this.element.paused)await this.startElement();
  }catch(e){if(intent!==this.intent)return;this.wanted=false;this.element.pause();throw e}
 }
 pause(){this.intent++;this.wanted=false;this.element.pause();}
 seek(position:number){this.at=Math.max(0,Math.min(this.length,position));if(this.url&&!this.swapping&&Number.isFinite(this.element.duration))this.element.currentTime=Math.min(this.element.duration,this.at/this.factor);}
 dispose(){this.intent++;this.wanted=false;clearTimeout(this.timer);this.abort.abort();this.element.pause();this.element.removeAttribute('src');this.element.load();this.element.remove();if(this.url)URL.revokeObjectURL(this.url);this.url='';this.pcm=null;}
}
