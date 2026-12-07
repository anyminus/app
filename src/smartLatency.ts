import {probePlan,analyzeLatency} from './latencyProbe.mjs';
const key='anyminus:prototype:smart-latency-v1';
export function loadSmartLatency(){try{return localStorage.getItem(key)==='true'}catch{return false}}
export function saveSmartLatency(v:boolean){try{localStorage.setItem(key,String(v))}catch{}}
const loaded=new WeakMap<AudioContext,Promise<void>>();
export type LatencyReading={ms:number;confidence:number};
export type LatencyProbeDetails={status:string;reason:string|null;hits:({lagMs:number;confidence:number}|null)[];spreadMs:number|null};
export async function measureAcousticLatency(ctx:AudioContext,mic:MediaStreamAudioSourceNode,stream:MediaStream,probeOutput:AudioNode=ctx.destination,onDetail:(detail:LatencyProbeDetails)=>void=()=>{}):Promise<LatencyReading|null>{
 const fail=(reason:string)=>{onDetail({status:'unavailable',reason,hits:[],spreadMs:null});return null;};
 if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')return fail('worklet-unavailable');
 if(document.hidden)return fail('document-hidden');
 let timer:number|undefined,guard:number|undefined,node:AudioWorkletNode|undefined;const sources:AudioBufferSourceNode[]=[];
 try{
  let module=loaded.get(ctx);if(!module){module=ctx.audioWorklet.addModule(new URL('./smart-latency-worklet.js',document.baseURI).href);loaded.set(ctx,module);module.catch(()=>loaded.delete(ctx))}
  await Promise.race([module,new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(Error('worklet timeout')),2000)})]);clearTimeout(timer);
  if(ctx.state!=='running'||document.hidden||!stream.getAudioTracks().some(t=>t.readyState==='live'))return fail('capture-interrupted');
  const factor=Math.max(1,Math.floor(ctx.sampleRate/4000)),rate=ctx.sampleRate/factor;
  const start=Math.ceil((ctx.currentTime+.3)*ctx.sampleRate/factor)*factor;
  const {references,offsets,count}=probePlan(rate);
  node=new AudioWorkletNode(ctx,'anyminus-smart-latency-capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,processorOptions:{start,factor,count}});
  const data=new Promise<Float32Array>((resolve,reject)=>{
   node!.port.onmessage=e=>{if(e.data instanceof Float32Array&&e.data.length===count)resolve(e.data);else reject(Error('invalid probe capture'))};
   node!.onprocessorerror=()=>reject(Error('probe error'));
   timer=window.setTimeout(()=>reject(Error('probe timeout')),4500);
   guard=window.setInterval(()=>{if(ctx.state!=='running'||document.hidden||!stream.getAudioTracks().some(t=>t.readyState==='live'))reject(Error('probe interrupted'))},100);
  });
  mic.connect(node);node.connect(ctx.destination);
  for(let i=0;i<references.length;i++){
   const reference=references[i],buffer=ctx.createBuffer(1,reference.length*factor,ctx.sampleRate),channel=buffer.getChannelData(0);
   for(let j=0;j<channel.length;j++){const index=j/factor,k=Math.floor(index),f=index-k;channel[j]=reference[k]*(1-f)+(reference[k+1]??0)*f}
   const source=ctx.createBufferSource();sources.push(source);source.buffer=buffer;source.connect(probeOutput);source.start((start+offsets[i]*factor)/ctx.sampleRate);
  }
  const analysis=analyzeLatency(await data,references,offsets,rate);onDetail(analysis.details);return analysis.reading;
 }catch(error){const reason=error instanceof Error?error.message:'';return fail(['worklet timeout','invalid probe capture','probe error','probe timeout','probe interrupted'].includes(reason)?reason.replace(/ /g,'-'):'worklet-or-capture-error')}finally{
  clearTimeout(timer);clearInterval(guard);for(const source of sources){try{source.stop()}catch{}source.disconnect()}if(node){try{mic.disconnect(node)}catch{}node.disconnect();node.port.close()}
 }
}
