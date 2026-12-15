// Capture the two processed buses independently, before the shared master limiter.
// No microphone permission, additional AudioContext or server upload is needed.
export type StemKind='music'|'voice';
import {tagRecordingAudio} from './recordingAudioTags.mjs';
export type StemFile={kind:StemKind;file:File};
const mp4=['audio/mp4;codecs=mp4a.40.2','audio/mp4'];
const webm=['audio/webm;codecs=opus','audio/webm'];
const maxBytes=48*1024*1024;
function capture(stream:MediaStream,kind:StemKind,apple:boolean,stamp:number){
 let recorder:MediaRecorder|undefined;
 for(const mimeType of (apple?mp4:[...webm,...mp4])){
  try{
   if(typeof MediaRecorder.isTypeSupported==='function'&&!MediaRecorder.isTypeSupported(mimeType))continue;
   const candidate=new MediaRecorder(stream,{mimeType,audioBitsPerSecond:192000});
   candidate.start(1000);
   if(candidate.state==='recording'){recorder=candidate;break;}
  }catch{/* Encoder resources or MIME unsupported; video is independent. */}
 }
 if(!recorder)return {stop:()=>{},discard:()=>{},done:Promise.resolve(null),metadata:null};
 const r=recorder,metadata={kind,startedAt:performance.now(),mimeType:r.mimeType,audioBitsPerSecond:r.audioBitsPerSecond};let parts:Blob[]=[],bytes=0,settled=false,timer:number|undefined;
 let resolve!:(value:StemFile|null)=>void;
 const done=new Promise<StemFile|null>(res=>{resolve=res});
 function settle(value:StemFile|null){if(settled)return;settled=true;clearTimeout(timer);r.ondataavailable=null;r.onstop=null;r.onerror=null;parts=[];resolve(value)}
 function discard(){settle(null);try{if(r.state!=='inactive')r.stop()}catch{}}
 function stop(){if(settled||timer!==undefined)return;timer=window.setTimeout(discard,5000);try{if(r.state!=='inactive')r.stop()}catch{discard()}}
 r.ondataavailable=e=>{if(!e.data.size)return;bytes+=e.data.size;if(bytes>maxBytes){discard();return}parts.push(e.data)};
 r.onerror=discard;
 r.onstop=()=>{try{const mime=(parts.find(p=>p.type)?.type||r.mimeType).toLowerCase();const isMp4=mime.includes('mp4'),isWebm=mime.includes('webm');if(!bytes||(!isMp4&&!isWebm)){settle(null);return}const type=isMp4?'audio/mp4':'audio/webm';settle({kind,file:new File(parts,'AnyMinus-'+stamp+'-'+kind+(isMp4?'.m4a':'.webm'),{type})})}catch{settle(null)}};
 return {stop,discard,done,metadata};
}
export function startStemCapture(music:MediaStream,voice:MediaStream,apple:boolean,identity:{title:string;artist:string;album?:string;releaseYear?:number}){
 const stamp=Date.now(),takes=[capture(music,'music',apple,stamp),capture(voice,'voice',apple,stamp)];
 return {stop(){takes.forEach(t=>t.stop())},discard(){takes.forEach(t=>t.discard())},done:Promise.all(takes.map(t=>t.done)).then(async files=>{for(const entry of files){if(entry)entry.file=await tagRecordingAudio(entry.file,{...identity,kind:entry.kind});}return files;}),metadata:takes.map(t=>t.metadata)};
}
