import {Input,BlobSource,ALL_FORMATS,Output,BufferTarget,Mp4OutputFormat,Conversion} from 'mediabunny';
import {storyVideoPlan,storyMaxBytes} from './recordingStory.mjs';
const scope=self as unknown as {onmessage:((event:MessageEvent<File>)=>void)|null;postMessage:(value:unknown)=>void};
async function compress(file:File){
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});let output:Output|undefined,finished=false;
 try{
  const video=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack(),duration=await input.computeDuration();
  if(!video||!audio||file.size>180*1024*1024)throw Error('Missing tracks or size limit');
  const plan=storyVideoPlan(duration,await video.getDisplayWidth());
  const target=new BufferTarget();output=new Output({format:new Mp4OutputFormat(),target});
  const conversion=await Conversion.init({input,output,tracks:'primary',video:{codec:'avc',width:plan.width,bitrate:plan.videoBitrate,hardwareAcceleration:'prefer-hardware',forceTranscode:true},audio:{codec:'aac',bitrate:plan.audioBitrate,numberOfChannels:2}});
  if(!conversion.isValid||conversion.discardedTracks.some(t=>t.track===video||t.track===audio))throw Error('Unsupported codec');
  conversion.onProgress=p=>scope.postMessage({progress:Math.min(99,Math.floor(p*100))});
  await conversion.execute();finished=true;
  if(!target.buffer?.byteLength||target.buffer.byteLength>storyMaxBytes)throw Error('Story output size');
  const blob=new Blob([target.buffer],{type:'video/mp4'}),check=new Input({source:new BlobSource(blob),formats:ALL_FORMATS});
  try{if(!await check.getPrimaryVideoTrack()||!await check.getPrimaryAudioTrack()||Math.abs(await check.computeDuration()-duration)>.25)throw Error('Story duration or tracks changed')}finally{check.dispose()}
  scope.postMessage({blob});
 }finally{input.dispose();if(output&&!finished)await output.cancel().catch(()=>{})}
}
scope.onmessage=event=>{void compress(event.data).catch(()=>scope.postMessage({error:true}))};
