import {t as trUi} from './i18n.mjs';
import {NativeMix} from './NativeMix';
import {attachMusicBleed,type BleedMode} from './musicBleed';
import type {AudioRouteSample} from './routeDiagnostics';
import {readAudioOutputMode,isNativeMode} from './audioOutputMode';
import {nextAudioProfile} from './adaptiveAudio.mjs';
import {createStreamMonitor,currentAudioSession,type HiFiMode} from './hiFiCapture';
import {measureAcousticLatency,type LatencyProbeDetails} from './smartLatency';
import {attachSmartVocal,defaultSmartVocal,type SmartVocalSettings,type SmartVocalReading} from './smartVocal';
import type {StretchNode} from 'signalsmith-stretch';
import {StemDownload,type DownloadProgress} from './stemDownload';
import {defaultSync,readAudioDiagnostics,resolveRecordingDelay,recordingGains,defaultRecordingLevels,monitorBoostGain,defaultVoiceEffects,boundedVoiceEffects,type VoiceEffects,type RecordingLevels,type SyncSettings} from './recordingSync';
type MediaSessionNavigator=Navigator&{audioSession?:{type:string}};
export function playbackSession(type='playback'){try{const session=(navigator as MediaSessionNavigator).audioSession;if(session&&session.type!==type)session.type=type}catch{/* Optional Safari API; ordinary playback still works. */}}
class OutputClockError extends Error {}
export class RemoteAudio {
 private readonly outputMode=readAudioOutputMode();private profile:'normal'='normal';
 private routeCompatibility=false;private routeIntent=0;
 cancelAutoRoute(){this.routeIntent++;}
 get autoRouteCompatibility(){return this.outputMode==='auto'&&this.routeCompatibility;}
 get automaticRouteMonitoring(){return this.outputMode==='auto'&&!this.nativeActive&&!this.capturing&&!this.nativeCapture}
 async applyAutoCarPlay(enabled:boolean){
  if(this.outputMode!=='auto'||this.capturing||this.nativeCapture||this.buffers.length!==2||this.routeCompatibility===enabled)return;
  const resume=this.playing||this.interrupted,intent=++this.routeIntent;
  this.pause();this.starting=null;this.routeCompatibility=enabled;this.profile='normal';
  if(!enabled){this.native?.dispose();this.native=null;this.retireOutput();}
  if(!resume)return;
  const valid=()=>intent===this.routeIntent&&this.buffers.length===2&&!this.capturing&&!this.nativeCapture&&!document.hidden;
  if(!valid())return;
  try{await this.play(true,true)}
  catch(e){
   // NativeMix retries its own transient starts. Web Audio gets one fresh
   // context after a failed switch back, never an endless recovery loop.
   if(enabled||!valid()||(e instanceof DOMException&&e.name==='NotAllowedError'))throw e;
   await new Promise<void>(resolve=>window.setTimeout(resolve,250));
   if(!valid())return;
   this.retireOutput();await this.play(true,true);
  }
 }
 private native:NativeMix|null=null;private nativeCapture=false;
 private get nativeActive(){return this.usesNativeRoute&&!this.nativeCapture&&!this.capturing}
 private get usesNativeRoute(){return isNativeMode(this.outputMode)||this.autoRouteCompatibility}
 private nativeParams(){return {music:this.levels[0],vocals:this.levels[1],pitch:this.semitones,speed:this.rate}}
 private nativeEngine(){return this.native??(this.native=new NativeMix(this.buffers,this.duration,this.offset))}
 routeSample():AudioRouteSample{const c=this.context,d=this.recordingDiagnostics();const raw=(c as (AudioContext&{sinkId?:unknown})|null)?.sinkId;const sinkKind=typeof raw==='string'?(raw===''||raw==='default'?'default':raw==='communications'?'communications':'non-default'):null;const session=currentAudioSession();return {mode:this.outputMode,profile:this.autoRouteCompatibility?'native':this.profile,session:session&&['auto','playback','play-and-record','ambient','transient','transient-solo'].includes(session)?session:null,contextState:c?.state??(this.nativeActive&&this.buffers.length===2?'closed':null),sampleRate:d.sampleRate??(this.nativeActive?this.buffers[0]?.sampleRate??null:null),baseMs:d.baseMs,outputMs:d.outputMs,sinkKind,playing:!!this.playing,native:this.nativeActive,pitch:this.semitones,requestedSpeed:this.rate,nativeRate:this.nativeActive?this.native?.playbackRate??null:null,nativePitchFactor:this.nativeActive?this.native?.pitchFactor??null:null};}
 recordingPlaybackSnapshot(){return {...this.routeSample(),carPlayCompatibility:this.usesNativeRoute,playerStemLevels:{music:this.levels[0],vocals:this.levels[1]},pitchProcessingActive:!!this.pitchNode,pitchLatencyMs:this.pitchLatency*1000,songPositionSeconds:this.position,songDurationSeconds:this.length,sourceBuffers:this.buffers.map(b=>({sampleRate:b.sampleRate,channels:b.numberOfChannels,durationSeconds:b.duration}))};}
 get nativeUpdating(){return this.nativeActive&&!!this.native?.updating}
 prepareRecordingOutput(){if(this.usesNativeRoute&&!this.nativeCapture){this.pause();this.native?.dispose();this.native=null;this.nativeCapture=true;}}

 private get latencyHint():AudioContextLatencyCategory{return 'playback'}
 private get sessionType(){return 'playback';}
 restorePlaybackSession(){if(this.nativeCapture){this.pause();this.nativeCapture=false;}playbackSession(this.sessionType);}
 private retiredOutput:Promise<void>=Promise.resolve();private context:AudioContext|null=null;private capturing=false;private captureSession='play-and-record';private playEpoch=0;private buffers:AudioBuffer[]=[];private gains:GainNode[]=[];private output:GainNode|null=null;private sources:AudioBufferSourceNode[]=[];private offset=0;private start=0;private running=false;private levels=[100,15];private duration=0;private starting:Promise<void>|null=null;private needsRecovery=false;private semitones=0;private rate=1;private pitchNode:StretchNode|null=null;private pitchGate:GainNode|null=null;private pitchLatency=0;
 get position(){if(this.nativeActive)return this.native?.position??this.offset;return Math.max(0,Math.min(this.duration,this.running&&this.context?this.offset+Math.max(0,this.context.currentTime-this.start)*this.rate:this.offset));}
 get length(){return this.duration;}
 get pitch(){return this.semitones;}
 get speed(){return this.rate;}
 // BufferSource speed also changes pitch. Counteract it in the shared live DSP.
 private compensatedPitch(semitones=this.semitones,rate=this.rate){return semitones-12*Math.log2(rate);}
 get pitchSupported(){return (this.usesNativeRoute&&typeof Worker!=='undefined'&&'preservesPitch' in HTMLMediaElement.prototype)||typeof AudioWorkletNode!=='undefined'&&(!!this.context?.audioWorklet||(!this.context&&typeof AudioContext!=='undefined'&&'audioWorklet' in AudioContext.prototype));}
 get playing(){if(this.nativeActive)return !!this.native?.playing;return this.running&&this.context?.state==='running';}
 get interrupted(){if(this.nativeActive)return !!this.native?.interrupted;return this.running&&this.context?.state!=='running';}
 prepare(sessionType=this.sessionType){if(this.context)return;playbackSession(sessionType);const sampleRate=sessionType==='play-and-record'?undefined:this.usesNativeRoute?48000:undefined;const ctx=new AudioContext({latencyHint:sessionType==='play-and-record'?'playback':this.latencyHint,...(sampleRate?{sampleRate}:{})});this.context=ctx;if(!this.nativeActive)void ctx.resume().catch(()=>{});}
 async load(urls:string[],duration:number,signal:AbortSignal,download=new StemDownload(urls),onProgress:(p:DownloadProgress)=>void=()=>{},refresh:()=>Promise<void>=async()=>{}){
  if(!Number.isFinite(duration)||duration<=0||duration>900||urls.length!==2||!download.matches(urls))throw Error(trUi('Неподдерживаемая длительность или дорожки'));
  this.prepare();const ctx=this.context!;
  try{const bytes=await download.fetchAll(signal,onProgress,refresh);
   let buffers:AudioBuffer[];try{// Decode full-band stems independently when iOS leaves the playback context at voice rate.
   const decoder=ctx.sampleRate<44100&&typeof OfflineAudioContext!=='undefined'?new OfflineAudioContext(2,1,48000):ctx;
   buffers=await Promise.all(bytes.map(b=>decoder.decodeAudioData(b.buffer)));if(buffers.some(b=>Math.abs(b.duration-duration)>1)||Math.abs(buffers[0].duration-buffers[1].duration)>0.1)throw Error(trUi('Длительности дорожек не совпадают'));}catch(e){if(!signal.aborted&&this.context===ctx&&ctx.state!=='closed')await download.clear();throw e}
   if(signal.aborted||this.context!==ctx)throw Error(trUi('Отменено'));this.buffers=buffers;this.duration=Math.min(duration,...buffers.map(b=>b.duration));this.connectGains(ctx);
  }catch(e){this.dispose();throw e;}
 }
 setVolumes(music:number,vocals:number){this.levels=[music,vocals].map(n=>Number.isFinite(n)?Math.max(0,Math.min(100,n)):0);this.gains.forEach((g,i)=>g.gain.setTargetAtTime(this.levels[i]/100,this.context!.currentTime,.015));if(this.nativeActive)this.native?.schedule(this.nativeParams());}
 // One stereo processor AFTER both independent gains keeps the stems in lockstep.
 private async createPitch(ctx:AudioContext,semitones:number){
  if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')throw Error(trUi('Изменение тональности не поддерживается браузером'));
  let expired=false,timer:number|undefined,node:StretchNode|null=null;
  const init=async()=>{const {default:factory}=await import('signalsmith-stretch');if(expired||this.context!==ctx)throw Error(trUi('Аудиовыход изменился'));
   // Use the unbundled, same-origin upstream worklet. The factory's default
   // Blob serializes functions, which a bundler/minifier can break.
   factory.moduleUrl=new URL('./signalsmith-worklet.js',document.baseURI).href;
   const n=await factory(ctx,{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});node=n;
   if(expired||this.context!==ctx){n.disconnect();n.port.close();throw Error(trUi('Аудиовыход изменился'))}
   const latency=await n.latency();if(!Number.isFinite(latency)||latency<0||latency>.8)throw Error(trUi('Недопустимая задержка аудио'));
   await n.schedule({active:true,rate:1,semitones,output:ctx.currentTime+latency});
   if(expired||this.context!==ctx)throw Error(trUi('Аудиовыход изменился'));return {node:n,latency};
  };
  try{return await Promise.race([init(),new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(Error(trUi('Не удалось загрузить обработчик тональности'))),5000)})]);}
  catch(e){expired=true;const failed=node as StretchNode|null;if(failed){failed.disconnect();failed.port.close()}throw e}
  finally{clearTimeout(timer)}
 }
 private attachPitch(ctx:AudioContext,node:StretchNode,latency:number){
  const gate=ctx.createGain();gate.gain.value=0;node.connect(gate);gate.connect(this.output!);
  for(const gain of this.gains){gain.disconnect();gain.connect(node)}
  this.pitchNode=node;this.pitchGate=gate;this.pitchLatency=latency;
 }
 private clearPitch(){this.pitchNode?.disconnect();this.pitchNode?.port.close();this.pitchGate?.disconnect();this.pitchNode=null;this.pitchGate=null;this.pitchLatency=0}
 // Restore the actual dry graph, not an active processor set to zero semitones.
 // Call only after pausing sources. Keep the output node and its recording taps intact.
 private bypassPitch(){if(!this.pitchNode)return;for(const gain of this.gains){gain.disconnect();gain.connect(this.output!)}this.clearPitch()}
 private async restoreDryPlayback(pitch:number,speed:number){
  const resume=this.running;this.pause();this.bypassPitch();this.semitones=pitch;this.rate=speed;
  if(resume&&this.offset<this.duration)await this.play();
 }
 // Apply a validated link preset in one operation before the first source starts.
 async configureInitialPlayback(pitch:number,speed:number){
  if(!Number.isInteger(pitch)||pitch< -6||pitch>6||!Number.isFinite(speed)||speed<.5||speed>2)throw Error(trUi('Некорректные настройки ссылки'));
  if(this.nativeActive){this.semitones=pitch;this.rate=speed;return;}
  if(this.running||this.starting||this.pitchNode)throw Error(trUi('Аудиовыход уже запущен'));
  const ctx=this.context;if(!ctx||this.buffers.length!==2)throw Error(trUi('Аудио не загружено'));
  if(pitch!==0||speed!==1){
   const prepared=await this.createPitch(ctx,this.compensatedPitch(pitch,speed));
   if(this.context!==ctx){prepared.node.disconnect();prepared.node.port.close();throw Error(trUi('Аудиовыход изменился'))}
   this.attachPitch(ctx,prepared.node,prepared.latency);
  }
  this.semitones=pitch;this.rate=speed;
 }
 async setPitch(value:number){
  if(!Number.isInteger(value)||value< -6||value>6)throw Error(trUi('Недопустимая тональность'));
  if(value===this.semitones)return;
  if(this.nativeActive){const old=this.semitones;this.semitones=value;try{if(this.native)await this.native.configure(this.nativeParams())}catch(e){this.semitones=old;this.native?.pause();throw e}return;}
  if(this.starting)await this.starting;
  if(!this.context&&this.buffers.length===2){this.semitones=value;return;}
  const ctx=this.context;if(!ctx||this.buffers.length!==2)throw Error(trUi('Аудио не загружено'));
  if(value===0&&this.rate===1){await this.restoreDryPlayback(0,1);return}
  if(this.pitchNode){
   await this.pitchNode.schedule({active:true,rate:1,semitones:this.compensatedPitch(value),output:ctx.currentTime+this.pitchLatency});
   if(this.context!==ctx)throw Error(trUi('Аудиовыход изменился'));this.semitones=value;return;
  }
  if(value===0){this.semitones=0;return}
  const epoch=this.playEpoch;const prepared=await this.createPitch(ctx,this.compensatedPitch(value));
  if(this.context!==ctx||epoch!==this.playEpoch){prepared.node.disconnect();prepared.node.port.close();if(this.context!==ctx)throw Error(trUi('Аудиовыход изменился'));return;}
  const resume=this.running;this.pause();this.attachPitch(ctx,prepared.node,prepared.latency);this.semitones=value;
  if(resume&&this.offset<this.duration)await this.play();
 }
 async setSpeed(value:number){
  if(!Number.isFinite(value)||value<.5||value>2)throw Error(trUi('Недопустимая скорость'));
  if(value===this.rate)return;
  if(this.nativeActive){this.native?.setSpeed(value);this.rate=value;return;}
  if(this.starting)await this.starting;
  if(!this.context&&this.buffers.length===2){this.rate=value;return;}
  const ctx=this.context;if(!ctx||this.buffers.length!==2)throw Error(trUi('Аудио не загружено'));
  if(value===1&&this.semitones===0){await this.restoreDryPlayback(0,1);return}
  // Prepare the DSP before stopping dry playback, so failed setup leaves the
  // current position, speed and audio unchanged.
  const epoch=this.playEpoch;const prepared=this.pitchNode?null:await this.createPitch(ctx,this.compensatedPitch(this.semitones,value));
  if(this.context!==ctx||epoch!==this.playEpoch){prepared?.node.disconnect();prepared?.node.port.close();if(this.context!==ctx)throw Error(trUi('Аудиовыход изменился'));return;}
  const resume=this.running;this.pause();const resumeEpoch=this.playEpoch;
  if(prepared)this.attachPitch(ctx,prepared.node,prepared.latency);
  else{
   try{await this.pitchNode!.schedule({active:true,rate:1,semitones:this.compensatedPitch(this.semitones,value),output:ctx.currentTime+this.pitchLatency})}
   catch(e){if(this.context===ctx)this.markOutputStalled(true,e instanceof OutputClockError&&!document.hidden);throw e}
  }
  if(this.context!==ctx)throw Error(trUi('Аудиовыход изменился'));
  this.rate=value;
  if(resume&&resumeEpoch===this.playEpoch&&this.offset<this.duration)await this.play();
 }
 private connectGains(ctx:AudioContext){const output=ctx.createGain();output.connect(ctx.destination);this.output=output;this.gains=this.buffers.map((_,i)=>{const gain=ctx.createGain();gain.gain.value=this.levels[i]/100;gain.connect(output);return gain;});}
 // A running state alone is not proof that WebKit's render clock is advancing.
 // Keep decoded stems and position. Only a confirmed clock stall advances the adaptive profile.
 markOutputStalled(allowLatencyChange=true,confirmedStall=false){if(this.nativeActive){this.pause();return false}this.pause();this.needsRecovery=true;if(allowLatencyChange&&!this.capturing&&!this.nativeCapture&&nextAudioProfile(this.outputMode,this.profile,confirmedStall)==='native'){this.routeCompatibility=true;this.needsRecovery=false;return true;}return false;}
 private retireOutput(){
  this.pause();this.starting=null;const old=this.context;
  for(const gain of this.gains)try{gain.disconnect()}catch{}
  this.gains=[];this.clearPitch();this.output?.disconnect();this.output=null;this.context=null;
  if(old&&old.state!=='closed'){const closing=old.close().catch(()=>{});this.retiredOutput=Promise.all([this.retiredOutput,closing]).then(()=>{});}
  this.needsRecovery=false;
 }
 // Release the physical output after a take or native share sheet, without
 // discarding decoded stems, song position, pitch, speed or mixer settings.
 resetMediaOutput(){
  if(this.capturing||this.nativeCapture||this.playing)return;
  this.pause();this.native?.dispose();this.native=null;this.retireOutput();
  playbackSession('auto');playbackSession(this.sessionType);
 }
 private async waitForRetiredOutput(){
  let timer:number|undefined;try{await Promise.race([this.retiredOutput,new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(Error(trUi('Аудиовыход недоступен. Повторите запись.'))),3500)})]);}finally{clearTimeout(timer)}
 }
 private rebuildOutput(sessionType=this.sessionType){this.retireOutput();this.prepare(sessionType);this.connectGains(this.context!);}
 private async ensureOutput(sessionType=this.sessionType){
  await this.waitForRetiredOutput();
  if(this.buffers.length!==2)throw Error(trUi('Аудио не загружено'));
  if(!this.context){this.prepare(sessionType);this.connectGains(this.context!);this.needsRecovery=false;}
 }
 private async verifyRenderClock(ctx:AudioContext){
  const from=ctx.currentTime,deadline=performance.now()+1800;
  while(this.context===ctx&&ctx.state==='running'&&!document.hidden&&performance.now()<deadline){
   if(ctx.currentTime>from+.02)return;
   await new Promise<void>(resolve=>window.setTimeout(resolve,40));
  }
  throw new OutputClockError(trUi('Аудиовыход недоступен. Повторите запись.'));
 }
 private async waitForClock(ctx:AudioContext){const deadline=performance.now()+1800;while(this.context===ctx&&this.running){if(ctx.state==='running'&&ctx.currentTime>this.start+.02)return;if(performance.now()>=deadline)break;await new Promise<void>(resolve=>window.setTimeout(resolve,60))}if(this.context!==ctx||!this.running)return;throw new OutputClockError(trUi('Аудиовыход не запустился. Нажмите воспроизведение ещё раз.'));}
 async play(userInitiated=false,automaticRecovery=false){if(this.starting)return this.starting;
 if(this.nativeActive){if(this.buffers.length!==2)throw Error(trUi('Аудио не загружено'));const epoch=this.playEpoch;const task=(async()=>{const ctx=this.context;if(ctx){for(const gain of this.gains)gain.disconnect();this.gains=[];this.clearPitch();this.output?.disconnect();this.output=null;if(ctx.state!=='closed')await ctx.close();if(this.context===ctx)this.context=null;}if(epoch!==this.playEpoch||!this.nativeActive||this.buffers.length!==2)return;playbackSession('playback');await this.nativeEngine().play(this.nativeParams())})();this.starting=task;try{await task}finally{if(this.starting===task)this.starting=null}return;}if(this.buffers.length!==2)throw Error(trUi('Аудио не загружено'));const requestEpoch=this.playEpoch;if(!this.context)await this.ensureOutput();if(requestEpoch!==this.playEpoch)return;if(!this.context)throw Error(trUi('Аудиовыход недоступен. Повторите запись.'));playbackSession(this.capturing?this.captureSession:this.sessionType);
 if((userInitiated||automaticRecovery)&&(this.needsRecovery||this.interrupted||String(this.context.state)==='interrupted')){if(this.capturing)throw Error(trUi('Аудиовыход прерван. Повторите запись.'));this.rebuildOutput();}
 const ctx=this.context!,epoch=this.playEpoch;
 const start=async()=>{let timeout:number|undefined;try{await Promise.race([ctx.resume(),new Promise<never>((_,reject)=>{timeout=window.setTimeout(()=>reject(Error(trUi('Браузер заблокировал звук. Нажмите воспроизведение ещё раз.'))),4000)})]);}finally{clearTimeout(timeout)}
 if(epoch!==this.playEpoch)return;
 if(this.context!==ctx||ctx.state!=='running')throw Error(trUi('Аудиовыход недоступен. Нажмите воспроизведение ещё раз.'));
 if(this.running)return;if(this.offset>=this.duration)this.offset=0;
 
 if(this.context!==ctx||epoch!==this.playEpoch)return;
 if(this.semitones===0&&this.rate===1)this.bypassPitch();
 if((this.semitones!==0||this.rate!==1)&&!this.pitchNode){const prepared=await this.createPitch(ctx,this.compensatedPitch());if(this.context!==ctx||epoch!==this.playEpoch){prepared.node.disconnect();prepared.node.port.close();if(epoch!==this.playEpoch)return;throw Error(trUi('Аудиовыход изменился'))}this.attachPitch(ctx,prepared.node,prepared.latency)}
 const inputStart=ctx.currentTime+.04;this.start=inputStart+this.pitchLatency;
 if(this.pitchGate){this.pitchGate.gain.cancelScheduledValues(ctx.currentTime);this.pitchGate.gain.setValueAtTime(0,ctx.currentTime);this.pitchGate.gain.setValueAtTime(1,this.start)}
 this.sources=this.buffers.map((buffer,i)=>{const source=ctx.createBufferSource();source.buffer=buffer;source.playbackRate.value=this.rate;source.connect(this.gains[i]);source.start(inputStart,this.offset);return source});this.running=true;await this.waitForClock(ctx);};
 const pending=start();this.starting=pending;try{await pending}catch(e){if(epoch!==this.playEpoch)return;if(this.context===ctx)this.markOutputStalled();throw e}finally{if(this.starting===pending)this.starting=null}
 }
 pause(){this.playEpoch++;if(this.nativeActive){this.offset=this.position;this.native?.pause();return}if(!this.running)return;this.offset=this.position;this.running=false;if(this.pitchGate&&this.context){this.pitchGate.gain.cancelScheduledValues(this.context.currentTime);this.pitchGate.gain.setValueAtTime(0,this.context.currentTime)}for(const source of this.sources){try{source.stop()}catch{}source.disconnect()}this.sources=[];}
 async seek(t:number){if(this.nativeActive){this.offset=Math.max(0,Math.min(t,this.duration));this.native?.seek(this.offset);return}const resume=this.running;this.pause();this.offset=Math.max(0,Math.min(t,this.duration));if(resume&&this.offset<this.duration)await this.play();}
 recordingDiagnostics(track?:MediaStreamTrack){return readAudioDiagnostics(this.context,track,this.autoRouteCompatibility?'carplay-native-close':this.outputMode);}
 async createRecordingMix(microphone:MediaStream,settings:SyncSettings=defaultSync,levels:RecordingLevels=defaultRecordingLevels,boostListening=false,effects:VoiceEffects=defaultVoiceEffects,smart:SmartVocalSettings=defaultSmartVocal,onSmartReading:(v:SmartVocalReading)=>void=()=>{},smartLatency=false,hifi:HiFiMode='standard',bleed:BleedMode='off',onBleedFailure:()=>void=()=>{}){
 if(this.capturing||this.buffers.length!==2||!microphone.getAudioTracks().some(t=>t.readyState==='live'))throw Error(trUi('Аудиовыход не готов к записи'));
 // The camera permission can interrupt Safari's old playback context. Recover
 // synchronously on the explicit recording gesture, BEFORE attaching the mic.
 this.prepareRecordingOutput();
 let activeHiFi:HiFiMode=hifi;
 if(hifi==='reset')playbackSession('auto');
 const session=hifi==='music'?'playback':hifi==='auto'&&currentAudioSession()!==null?'auto':'play-and-record';
 playbackSession(session);
 if((hifi==='auto'||hifi==='reset'||hifi==='music')&&currentAudioSession()!==session)activeHiFi='standard';
 if(this.context&&(this.needsRecovery||this.context.state!=='running'||hifi==='rebuild'||hifi==='auto'||hifi==='reset'||hifi==='music'))this.retireOutput();
 await this.ensureOutput(session);
 if(!microphone.getAudioTracks().some(t=>t.readyState==='live'))throw Error(trUi('Микрофон отключён'));
 this.captureSession=session;
 const ctx=this.context!;let timeout:number|undefined;
 try{
  await Promise.race([ctx.resume(),new Promise<never>((_,reject)=>{timeout=window.setTimeout(()=>reject(Error(trUi('Safari не запустил звук. Нажмите Начать запись ещё раз.'))),4000)})]);
  if(this.context!==ctx||ctx.state!=='running')throw Error(trUi('Аудиовыход недоступен. Повторите запись.'));
  await this.verifyRenderClock(ctx);
  if(this.semitones===0&&this.rate===1){if(this.pitchNode){this.pause();this.bypassPitch()}}
  if((this.semitones!==0||this.rate!==1)&&!this.pitchNode){const prepared=await this.createPitch(ctx,this.compensatedPitch());if(this.context!==ctx){prepared.node.disconnect();prepared.node.port.close();throw Error(trUi('Аудиовыход изменился'))}this.attachPitch(ctx,prepared.node,prepared.latency)}
  if(!microphone.getAudioTracks().some(t=>t.readyState==='live'))throw Error(trUi('Микрофон отключён'));
 }catch(e){if(this.context===ctx)this.markOutputStalled();throw e}finally{clearTimeout(timeout)}
 const output=this.output!;
 const streamMonitor=hifi==='stream'?await createStreamMonitor(ctx,output):null;
 if(hifi==='stream'&&!streamMonitor)activeHiFi='standard';
 if(this.context!==ctx||ctx.state!=='running'||!microphone.getAudioTracks().some(t=>t.readyState==='live')){streamMonitor?.close();throw Error(trUi('Аудиовыход недоступен. Повторите запись.'))}
 const monitorTarget:AudioNode=streamMonitor?.sink??ctx.destination;
 const mic=ctx.createMediaStreamSource(microphone);
 // Some devices expose a stereo mic track with signal only on one side.
 // Downmix with speaker rules, then explicitly duplicate mono into L/R.
 // Keep the accompaniment stereo and all monitoring paths untouched.
 const micMono=ctx.createGain();micMono.channelCount=1;micMono.channelCountMode='explicit';micMono.channelInterpretation='speakers';
 const micCentered=ctx.createGain();micCentered.channelCount=2;micCentered.channelCountMode='explicit';micCentered.channelInterpretation='speakers';
 mic.connect(micMono);micMono.connect(micCentered);
 // Listening-only gain after the shared mix bus, never in the recorded path.
 let monitor:GainNode|null=null,monitorLimiter:DynamicsCompressorNode|null=null;
 const setMonitorBoost=(enabled:boolean)=>{
  if(enabled===!!monitor)return;
  if(enabled){
   const gain=ctx.createGain(),limiter=ctx.createDynamicsCompressor();
   gain.gain.value=monitorBoostGain;
   limiter.threshold.value=-3;limiter.knee.value=0;limiter.ratio.value=20;limiter.attack.value=.003;limiter.release.value=.08;
   try{gain.connect(limiter);limiter.connect(monitorTarget);output.connect(gain);output.disconnect(monitorTarget);monitor=gain;monitorLimiter=limiter;}
   catch(e){try{output.disconnect(gain)}catch{}gain.disconnect();limiter.disconnect();throw e;}
  }else if(monitor){
   try{output.disconnect(monitor)}catch{}monitor.disconnect();monitorLimiter?.disconnect();monitor=null;monitorLimiter=null;
   if(this.context===ctx&&this.output===output&&ctx.state!=='closed')output.connect(monitorTarget);
  }
 };
 // Build the actual listening path before calibration. A silent live mic
 // branch stays connected during the warmup and retry, until recording ends.
 const probeKeepAlive=smartLatency?ctx.createGain():null;
 const releaseProbeKeepAlive=()=>{if(probeKeepAlive){try{mic.disconnect(probeKeepAlive)}catch{}probeKeepAlive.disconnect()}};
 try{if(probeKeepAlive){probeKeepAlive.gain.value=0;mic.connect(probeKeepAlive);probeKeepAlive.connect(ctx.destination)}setMonitorBoost(boostListening)}
 catch(e){releaseProbeKeepAlive();streamMonitor?.close();mic.disconnect();micMono.disconnect();micCentered.disconnect();throw e}
 // Measure before MediaRecorder starts; never restart the context between measurement and recording.
 let probeDetails:LatencyProbeDetails={status:smartLatency?'unavailable':'disabled',reason:null,hits:[],spreadMs:null};
 const calibration=smartLatency?await measureAcousticLatency(ctx,mic,microphone,monitor??monitorTarget,detail=>{probeDetails=detail},this.usesNativeRoute||(this.recordingDiagnostics().outputMs??0)>=600):null;
 if(this.context!==ctx||ctx.state!=='running'||!microphone.getAudioTracks().some(t=>t.readyState==='live')){releaseProbeKeepAlive();setMonitorBoost(false);streamMonitor?.close();mic.disconnect();micMono.disconnect();micCentered.disconnect();throw Error(trUi('Аудиовыход недоступен. Повторите запись.'))}
 let suppression:Awaited<ReturnType<typeof attachMusicBleed>>|null=null;
 if(bleed==='anyminus'){
  try{suppression=await attachMusicBleed(ctx,micMono,output);if(this.context!==ctx||ctx.state!=='running'||!microphone.getAudioTracks().some(t=>t.readyState==='live'))throw Error('Audio unavailable');micMono.disconnect(micCentered);suppression.node.connect(micCentered);
   suppression.node.onprocessorerror=()=>{suppression?.close();suppression=null;micMono.connect(micCentered);onBleedFailure()};
  }catch{suppression?.close();releaseProbeKeepAlive();setMonitorBoost(false);streamMonitor?.close();mic.disconnect();micMono.disconnect();micCentered.disconnect();throw Error(trUi('Подавление музыки AnyMinus недоступно. Выберите другой режим.'))}
 }
 const musicExport=ctx.createMediaStreamDestination(),voiceExport=ctx.createMediaStreamDestination();
  const destination=ctx.createMediaStreamDestination(),music=ctx.createGain(),voice=ctx.createGain();music.connect(musicExport);voice.connect(voiceExport);
 const masterLimiter=ctx.createDynamicsCompressor();masterLimiter.threshold.value=-2;masterLimiter.knee.value=0;masterLimiter.ratio.value=20;masterLimiter.attack.value=.003;masterLimiter.release.value=.2;masterLimiter.connect(destination);
 // Fixed mix headroom reduces master gain reduction (and audible backing ducking).
 const mixHeadroom=ctx.createGain();mixHeadroom.gain.value=bleed==='system'?.5:.7;mixHeadroom.connect(masterLimiter);
 const mixTarget=mixHeadroom;
 // Independent branch gain and peak protection, with a final overload safety stage.
 // The master may attenuate summed peaks only; optional vocal monitoring is a separate branch.
 const musicLimiter=ctx.createDynamicsCompressor(),voiceLimiter=ctx.createDynamicsCompressor();
 for(const limiter of [musicLimiter,voiceLimiter]){limiter.threshold.value=-1;limiter.knee.value=0;limiter.ratio.value=20;limiter.attack.value=.003;limiter.release.value=.18;}
 const initialGains=recordingGains(levels);music.gain.value=initialGains.music;voice.gain.value=initialGains.voice;
 const setLevels=(value:RecordingLevels)=>{const gains=recordingGains(value);for(const [node,level] of [[music,gains.music],[voice,gains.voice]] as const){node.gain.cancelScheduledValues(ctx.currentTime);node.gain.setTargetAtTime(level,ctx.currentTime,.015)}};
 if(hifi==='music'&&currentAudioSession()!==session)activeHiFi='standard';
 const diagnostics=this.recordingDiagnostics(microphone.getAudioTracks()[0]),delayBreakdown=resolveRecordingDelay(settings,diagnostics,calibration),delayMs=delayBreakdown.delayMs;
 const delay=delayMs>0?ctx.createDelay(2):null;
 if(delay){delay.delayTime.value=delayMs/1000;output.connect(delay);delay.connect(musicLimiter);}else output.connect(musicLimiter);musicLimiter.connect(music);music.connect(mixTarget);// Keep the direct mic path intact and add bounded parallel wet paths only to
 // the voice limiter. Monitoring, if explicitly enabled, taps this processed vocal bus.
 const preamp=ctx.createGain();let currentLevels=levels,currentEffects=effects,smartCurrent=smart;const smartVocal=attachSmartVocal(ctx,micCentered,music,preamp,voice,{...smart,enabled:smart.enabled&&levels.voice>0},()=>({voiceTrim:recordingGains(currentLevels).voice,manualBoostDb:currentEffects.boostDb}),onSmartReading);preamp.connect(voiceLimiter);voiceLimiter.connect(voice);voice.connect(mixTarget);
 const effectNodes:AudioNode[]=[];let echoSend:GainNode|null=null,reverbSend:GainNode|null=null;
 const ramp=(node:GainNode,value:number,immediate=false)=>{node.gain.cancelScheduledValues(ctx.currentTime);if(immediate)node.gain.value=value;else node.gain.setTargetAtTime(value,ctx.currentTime,.025)};
 const setVoiceEffects=(value:VoiceEffects,immediate=false)=>{
  const v=boundedVoiceEffects(value);
  if(v.echo>0&&!echoSend){
   const send=ctx.createGain(),tap1=ctx.createDelay(.5),tap2=ctx.createDelay(.5),second=ctx.createGain();
   send.gain.value=0;tap1.delayTime.value=.22;tap2.delayTime.value=.44;second.gain.value=.4;
   effectNodes.push(send,tap1,tap2,second);preamp.connect(send);send.connect(tap1);send.connect(tap2);tap1.connect(voiceLimiter);tap2.connect(second);second.connect(voiceLimiter);echoSend=send;
  }
  if(v.reverb>0&&!reverbSend){
   const send=ctx.createGain(),room=ctx.createConvolver();send.gain.value=0;
   // Short, deterministic stereo room impulse, generated locally and once per take.
   const frames=Math.ceil(ctx.sampleRate*.85),impulse=ctx.createBuffer(2,frames,ctx.sampleRate);let seed=0x12345678;
   for(let ch=0;ch<2;ch++){const data=impulse.getChannelData(ch);for(let i=0;i<frames;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const t=i/ctx.sampleRate;data[i]=(seed/4294967296*2-1)*Math.min(1,t/.015)*Math.exp(-t*8);}}
   room.buffer=impulse;effectNodes.push(send,room);preamp.connect(send);send.connect(room);room.connect(voiceLimiter);reverbSend=send;
  }
  ramp(preamp,Math.pow(10,v.boostDb/20),immediate);
  if(echoSend)ramp(echoSend,v.echo/100*.32,immediate);
  if(reverbSend)ramp(reverbSend,v.reverb/100*.45,immediate);
 };
 // Headphones-only opt-in. Tap the processed vocal before the recording fader.
 // A hard disconnect on disable/route change avoids leaving a live mic on speakers.
 let vocalMonitorGain:GainNode|null=null,vocalMonitorLimiter:DynamicsCompressorNode|null=null;
 let monitorOnUnsafe:()=>void=()=>{};
 function stopVocalMonitor(){
  const gain=vocalMonitorGain,limiter=vocalMonitorLimiter;vocalMonitorGain=null;vocalMonitorLimiter=null;
  if(gain){gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.value=0;try{voiceLimiter.disconnect(gain)}catch{}gain.disconnect();limiter?.disconnect()}
 }
 function unsafeMonitor(){stopVocalMonitor();monitorOnUnsafe()}
 const onVisibility=()=>{if(document.hidden)unsafeMonitor()};
 const onContextState=()=>{if(ctx.state!=='running')unsafeMonitor()};
 const track=microphone.getAudioTracks()[0];
 navigator.mediaDevices?.addEventListener?.('devicechange',unsafeMonitor);
 document.addEventListener('visibilitychange',onVisibility);
 ctx.addEventListener('statechange',onContextState);
 track?.addEventListener('ended',unsafeMonitor);track?.addEventListener('mute',unsafeMonitor);
 function setVocalMonitor(enabled:boolean,volume:number,onUnsafe:()=>void=()=>{}){
  monitorOnUnsafe=onUnsafe;
  if(!enabled||document.hidden||ctx.state!=='running'||track?.readyState!=='live'||track.muted){stopVocalMonitor();return false}
  const target=Math.max(0,Math.min(100,Number.isFinite(volume)?volume:0))/100*.35;
  if(!vocalMonitorGain){
   const gain=ctx.createGain(),limiter=ctx.createDynamicsCompressor();gain.gain.value=0;
   limiter.threshold.value=-18;limiter.knee.value=3;limiter.ratio.value=20;limiter.attack.value=.003;limiter.release.value=.08;
   try{gain.connect(limiter);limiter.connect(monitorTarget);voiceLimiter.connect(gain);vocalMonitorGain=gain;vocalMonitorLimiter=limiter}
   catch(e){try{voiceLimiter.disconnect(gain)}catch{}gain.disconnect();limiter.disconnect();throw e}
  }
  vocalMonitorGain.gain.cancelScheduledValues(ctx.currentTime);vocalMonitorGain.gain.setTargetAtTime(target,ctx.currentTime,.03);return true
 }
 this.capturing=true;
 let closed=false;const close=()=>{if(closed)return;closed=true;this.capturing=false;stopVocalMonitor();navigator.mediaDevices?.removeEventListener?.('devicechange',unsafeMonitor);document.removeEventListener('visibilitychange',onVisibility);ctx.removeEventListener('statechange',onContextState);track?.removeEventListener('ended',unsafeMonitor);track?.removeEventListener('mute',unsafeMonitor);smartVocal.close();releaseProbeKeepAlive();setMonitorBoost(false);streamMonitor?.close();this.captureSession='play-and-record';try{output.disconnect(delay??musicLimiter)}catch{}delay?.disconnect();musicLimiter.disconnect();music.disconnect();suppression?.close();mic.disconnect();micMono.disconnect();micCentered.disconnect();preamp.disconnect();for(const node of effectNodes)node.disconnect();voiceLimiter.disconnect();voice.disconnect();mixHeadroom?.disconnect();masterLimiter.disconnect();for(const sink of [destination,musicExport,voiceExport]){sink.stream.getTracks().forEach(t=>t.stop());sink.disconnect();}};
 try{setVoiceEffects(effects,true)}catch(e){close();throw e}
 return {stream:destination.stream,musicStream:musicExport.stream,voiceStream:voiceExport.stream,delayMs,delayBreakdown,diagnostics,calibration,probeDetails,hifi:activeHiFi,sessionType:currentAudioSession(),monitorPath:streamMonitor?'media-stream':'web-audio-destination',dsp:{mixHeadroomGain:mixHeadroom.gain.value,musicLimiter:{thresholdDb:musicLimiter.threshold.value,ratio:musicLimiter.ratio.value,attackSeconds:musicLimiter.attack.value,releaseSeconds:musicLimiter.release.value},voiceLimiter:{thresholdDb:voiceLimiter.threshold.value,ratio:voiceLimiter.ratio.value,attackSeconds:voiceLimiter.attack.value,releaseSeconds:voiceLimiter.release.value},masterLimiter:{thresholdDb:masterLimiter.threshold.value,ratio:masterLimiter.ratio.value,attackSeconds:masterLimiter.attack.value,releaseSeconds:masterLimiter.release.value},monitorBoostGain},setVocalMonitor:(enabled:boolean,volume:number,onUnsafe?:()=>void)=>!closed&&setVocalMonitor(enabled,volume,onUnsafe),setLevels:(value:RecordingLevels)=>{if(!closed){currentLevels=value;setLevels(value);smartVocal.set({...smartCurrent,enabled:smartCurrent.enabled&&value.voice>0})}},setSmartVocal:(value:SmartVocalSettings)=>{if(!closed){smartCurrent=value;smartVocal.set({...value,enabled:value.enabled&&currentLevels.voice>0})}},setVoiceEffects:(value:VoiceEffects)=>{if(!closed){currentEffects=value;setVoiceEffects(value)}},setMonitorBoost:(enabled:boolean)=>{if(!closed)setMonitorBoost(enabled)},close};
 }
 dispose(){this.cancelAutoRoute();this.pause();this.native?.dispose();this.native=null;const ctx=this.context;this.clearPitch();this.output?.disconnect();this.output=null;this.context=null;this.buffers=[];this.gains=[];this.semitones=0;this.rate=1;this.needsRecovery=false;if(ctx&&ctx.state!=='closed')void ctx.close().catch(()=>{});}
}
