import {verifiedPairPlan,analyzeVerifiedPair,verifiedWarmupMs,speakerProbeRangeMs,extendedProbeRangeMs} from './latencyProbe.mjs';
const key='anyminus:prototype:smart-latency-v1';
export function loadSmartLatency(){try{return localStorage.getItem(key)==='true'}catch{return false}}
export function saveSmartLatency(v:boolean){try{localStorage.setItem(key,String(v))}catch{}}
const loaded=new WeakMap<AudioContext,Promise<void>>();
export type LatencyReading={ms:number;confidence:number};
type ProbeResult={status:string;reason:string|null;hits:({lagMs:number;confidence:number}|null)[];spreadMs:number|null};
export type LatencyProbeAttempt=ProbeResult&{warmupMs:number;maxLagMs:number;spacingMs:number;elapsedMs:number};
export type LatencyProbeDetails=ProbeResult&{algorithm?:'verified-pair-v2';attempts?:LatencyProbeAttempt[]};
export async function measureAcousticLatency(ctx:AudioContext,mic:MediaStreamAudioSourceNode,stream:MediaStream,probeOutput:AudioNode=ctx.destination,onDetail:(detail:LatencyProbeDetails)=>void=()=>{},extendedRange=false):Promise<LatencyReading|null>{
 const attempts:LatencyProbeAttempt[]=[];
 const report=(result:ProbeResult)=>onDetail({...result,algorithm:'verified-pair-v2',attempts:[...attempts]});
 const unavailable=(reason:string):ProbeResult=>({status:'unavailable',reason,hits:[],spreadMs:null});
 const fail=(reason:string)=>{report(unavailable(reason));return null;};
 if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')return fail('worklet-unavailable');
 if(document.hidden)return fail('document-hidden');
 const track=stream.getAudioTracks().find(t=>t.readyState==='live');
 if(!track||track.muted||ctx.state!=='running')return fail('capture-interrupted');
 let interrupted=false,abortCapture:(()=>void)|undefined;
 const interrupt=()=>{interrupted=true;abortCapture?.()};
 const onVisibility=()=>{if(document.hidden)interrupt()};
 const onState=()=>{if(ctx.state!=='running')interrupt()};
 const usable=()=>!interrupted&&!document.hidden&&ctx.state==='running'&&track.readyState==='live'&&!track.muted;
 document.addEventListener('visibilitychange',onVisibility);ctx.addEventListener('statechange',onState);track.addEventListener('ended',interrupt);track.addEventListener('mute',interrupt);navigator.mediaDevices?.addEventListener?.('devicechange',interrupt);
 let moduleTimer:number|undefined;
 try{
  let module=loaded.get(ctx);if(!module){module=ctx.audioWorklet.addModule(new URL('./smart-latency-worklet.js',document.baseURI).href);loaded.set(ctx,module);module.catch(()=>loaded.delete(ctx))}
  await Promise.race([module,new Promise<never>((_,reject)=>{moduleTimer=window.setTimeout(()=>reject(Error('worklet timeout')),2000)})]);clearTimeout(moduleTimer);
  if(!usable())return fail('capture-interrupted');
  const factor=Math.max(1,Math.floor(ctx.sampleRate/4000)),rate=ctx.sampleRate/factor;
  // Both attempts share the live context and the mic's persistent silent sink.
  // Never suspend or resume here. A retry already has an established audio path.
  for(let i=0;i<2;i++){
   if(!usable())return fail('capture-interrupted');
   const warmupMs=i===0?verifiedWarmupMs:0,maxLagMs=i===0&&!extendedRange?speakerProbeRangeMs:extendedProbeRangeMs;
   const plan=verifiedPairPlan(rate,maxLagMs),{references,offsets,count}=plan;
   const started=performance.now();
   let timer:number|undefined,guard:number|undefined,node:AudioWorkletNode|undefined;const sources:AudioBufferSourceNode[]=[];
   let reading:LatencyReading|null=null,result:ProbeResult=unavailable('worklet-or-capture-error');
   try{
    const start=Math.ceil((ctx.currentTime+.3+warmupMs/1000)*ctx.sampleRate/factor)*factor;
    node=new AudioWorkletNode(ctx,'anyminus-smart-latency-capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,processorOptions:{start,factor,count}});
    const data=new Promise<Float32Array>((resolve,reject)=>{
     abortCapture=()=>reject(Error('probe interrupted'));
     node!.port.onmessage=e=>{if(e.data instanceof Float32Array&&e.data.length===count)resolve(e.data);else reject(Error('invalid probe capture'))};
     node!.onprocessorerror=()=>reject(Error('probe error'));
     timer=window.setTimeout(()=>reject(Error('probe timeout')),Math.ceil((count/rate+warmupMs/1000+2.3)*1000));
     guard=window.setInterval(()=>{if(!usable())interrupt()},100);
    });
    // Avoid an unhandled rejection if synchronous node setup fails.
    void data.catch(()=>{});
    mic.connect(node);node.connect(ctx.destination);
    for(let j=0;j<references.length;j++){
     const reference=references[j],buffer=ctx.createBuffer(1,reference.length*factor,ctx.sampleRate),channel=buffer.getChannelData(0);
     for(let k=0;k<channel.length;k++){const index=k/factor,m=Math.floor(index),f=index-m;channel[k]=reference[m]*(1-f)+(reference[m+1]??0)*f}
     const source=ctx.createBufferSource();sources.push(source);source.buffer=buffer;source.connect(probeOutput);source.start((start+offsets[j]*factor)/ctx.sampleRate);
    }
    const samples=await data;
    if(!usable())throw Error('probe interrupted');
    const analysis=analyzeVerifiedPair(samples,plan,rate);result=analysis.details;reading=analysis.reading;
   }catch(error){const reason=error instanceof Error?error.message:'';result=unavailable(['invalid probe capture','probe error','probe timeout','probe interrupted'].includes(reason)?reason.replace(/ /g,'-'):'worklet-or-capture-error')}
   finally{abortCapture=undefined;clearTimeout(timer);clearInterval(guard);for(const source of sources){try{source.stop()}catch{}source.disconnect()}if(node){try{mic.disconnect(node)}catch{}node.disconnect();node.port.close()}}
   attempts.push({...result,warmupMs,maxLagMs,spacingMs:plan.spacingMs,elapsedMs:Math.round(performance.now()-started)});
   if(!usable())return fail('capture-interrupted');
   if(reading){report(result);return reading}
   // Retry an acoustically rejected measurement once, not a broken worklet.
   if(result.status!=='rejected'||i===1){report(result);return null}
  }
  return fail('worklet-or-capture-error');
 }catch(error){return fail(error instanceof Error&&error.message==='worklet timeout'?'worklet-timeout':'worklet-or-capture-error')}
 finally{clearTimeout(moduleTimer);document.removeEventListener('visibilitychange',onVisibility);ctx.removeEventListener('statechange',onState);track.removeEventListener('ended',interrupt);track.removeEventListener('mute',interrupt);navigator.mediaDevices?.removeEventListener?.('devicechange',interrupt)}
}
