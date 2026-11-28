import {probeSamples,estimateLatency} from './latencyProbe.mjs';
const key='anyminus:prototype:smart-latency-v1';
export function loadSmartLatency(){try{return localStorage.getItem(key)==='true'}catch{return false}}
export function saveSmartLatency(v:boolean){try{localStorage.setItem(key,String(v))}catch{}}
const loaded=new WeakMap<AudioContext,Promise<void>>();
export type LatencyReading={ms:number;confidence:number};
export async function measureAcousticLatency(ctx:AudioContext,mic:MediaStreamAudioSourceNode,stream:MediaStream,probeOutput:AudioNode=ctx.destination):Promise<LatencyReading|null>{
 if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined'||document.hidden)return null;
 let timer:number|undefined,guard:number|undefined,node:AudioWorkletNode|undefined;const sources:AudioBufferSourceNode[]=[];
 try{
  let module=loaded.get(ctx);if(!module){module=ctx.audioWorklet.addModule(new URL('./smart-latency-worklet.js',document.baseURI).href);loaded.set(ctx,module);module.catch(()=>loaded.delete(ctx))}
  await Promise.race([module,new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(Error('worklet timeout')),2000)})]);clearTimeout(timer);
  if(ctx.state!=='running'||document.hidden||!stream.getAudioTracks().some(t=>t.readyState==='live'))return null;
  const factor=Math.max(1,Math.floor(ctx.sampleRate/4000)),rate=ctx.sampleRate/factor;
  const start=Math.ceil((ctx.currentTime+.3)*ctx.sampleRate/factor)*factor;
  const offsets=[Math.round(rate*.15),Math.round(rate*2.45)];
  const reference=probeSamples(rate),count=offsets[1]+Math.floor(rate*2)+reference.length+32;
  node=new AudioWorkletNode(ctx,'anyminus-smart-latency-capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,processorOptions:{start,factor,count}});
  const data=new Promise<Float32Array>((resolve,reject)=>{
   node!.port.onmessage=e=>{if(e.data instanceof Float32Array&&e.data.length===count)resolve(e.data);else reject(Error('invalid probe capture'))};
   node!.onprocessorerror=()=>reject(Error('probe error'));
   timer=window.setTimeout(()=>reject(Error('probe timeout')),6500);
   guard=window.setInterval(()=>{if(ctx.state!=='running'||document.hidden||!stream.getAudioTracks().some(t=>t.readyState==='live'))reject(Error('probe interrupted'))},100);
  });
  mic.connect(node);node.connect(ctx.destination);
  const buffer=ctx.createBuffer(1,reference.length*factor,ctx.sampleRate),channel=buffer.getChannelData(0);
  for(let j=0;j<channel.length;j++){const index=j/factor,k=Math.floor(index),f=index-k;channel[j]=reference[k]*(1-f)+(reference[k+1]??0)*f}
  for(const offset of offsets){const source=ctx.createBufferSource();sources.push(source);source.buffer=buffer;source.connect(probeOutput);source.start((start+offset*factor)/ctx.sampleRate)}
  return estimateLatency(await data,reference,offsets,rate);
 }catch{return null}finally{
  clearTimeout(timer);clearInterval(guard);for(const source of sources){try{source.stop()}catch{}source.disconnect()}if(node){try{mic.disconnect(node)}catch{}node.disconnect();node.port.close()}
 }
}
