import {boundedMasterTarget,defaultMasterTarget} from './masteringModel.mjs';
const key='anyminus:prototype:smart-mastering-v1';
export function loadMastering(){try{return localStorage.getItem(key)==='true'}catch{return false}}
export function saveMastering(value:boolean){try{localStorage.setItem(key,String(value))}catch{}}
const targetKey='anyminus:recording-mastering-target-v1';
export function loadMasterTarget(){try{const raw=localStorage.getItem(targetKey);return raw===null?defaultMasterTarget:boundedMasterTarget(Number(raw))}catch{return defaultMasterTarget}}
export function saveMasterTarget(value:number){try{localStorage.setItem(targetKey,String(boundedMasterTarget(value)))}catch{}}
export type MasteringStats={lufs:number|null;peakDb:number|null;gainDb:number;estimatedLufs:number|null;limited:boolean};
export function masterRecording(file:File,signal:AbortSignal,onProgress:(p:number)=>void,target=defaultMasterTarget):Promise<{file:File;stats:MasteringStats;unchanged:boolean}>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted||typeof Worker==='undefined'){reject(Error('Mastering unavailable'));return}
  let worker:Worker;try{worker=new Worker(new URL('./masteringWorker.ts',import.meta.url),{type:'module'})}catch(e){reject(e);return}
  let timer:number|undefined,settled=false;
  function close(){if(settled)return false;settled=true;clearTimeout(timer);worker.terminate();signal.removeEventListener('abort',abort);return true}
  function fail(){if(close())reject(Error('Mastering unavailable'))}
  function abort(){if(close())reject(new DOMException('Aborted','AbortError'))}
  timer=window.setTimeout(fail,120000);signal.addEventListener('abort',abort,{once:true});
  worker.onerror=fail;worker.onmessageerror=fail;
  worker.onmessage=event=>{const data=event.data;if(data.error){fail();return}if(Number.isFinite(data.progress)){onProgress(Math.max(0,Math.min(99,data.progress)));return}if(data.done&&data.stats){if(!data.unchanged&&(!(data.blob instanceof Blob)||!data.blob.size||data.blob.type!==file.type)){fail();return}if(close()){try{resolve({file:data.unchanged?file:new File([data.blob],file.name,{type:file.type}),stats:data.stats,unchanged:!!data.unchanged})}catch(e){reject(e)}}}};
  try{worker.postMessage({file,target:boundedMasterTarget(target)})}catch{fail()}
 });
}
