import {storyMaxBytes} from './recordingStory.mjs';
export function prepareStoryFile(file:File,signal:AbortSignal,onProgress:(value:number)=>void,verifyCodecs=false):Promise<File>{
 if(signal.aborted)return Promise.reject(signal.reason);
 if(!verifyCodecs&&file.type==='video/mp4'&&file.size<=storyMaxBytes)return Promise.resolve(file);
 return new Promise((resolve,reject)=>{
  let worker:Worker;try{worker=new Worker(new URL('./storyCompressionWorker.ts',import.meta.url),{type:'module'})}catch(e){reject(e);return}
  let settled=false;const close=()=>{if(settled)return false;settled=true;worker.terminate();signal.removeEventListener('abort',abort);return true};
  const fail=()=>{if(close())reject(Error('Story compression unavailable'))},abort=()=>{if(close())reject(signal.reason)};
  worker.onerror=fail;worker.onmessageerror=fail;signal.addEventListener('abort',abort,{once:true});
  worker.onmessage=e=>{if(e.data.error){fail();return}if(Number.isFinite(e.data.progress)){onProgress(Math.max(0,Math.min(99,e.data.progress)));return}if(e.data.original===true&&file.type==='video/mp4'&&file.size>0&&file.size<=storyMaxBytes){if(close())resolve(file);return}const blob=e.data.blob;if(!(blob instanceof Blob)||blob.type!=='video/mp4'||!blob.size||blob.size>storyMaxBytes){fail();return}if(close())resolve(new File([blob],file.name.replace(/\.[^.]+$/, '')+'-story.mp4',{type:'video/mp4'}))};
  if(signal.aborted){abort();return}try{worker.postMessage(file)}catch{fail()}
 });
}
