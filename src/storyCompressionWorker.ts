import {Input,BlobSource,ALL_FORMATS,Output,BufferTarget,Mp4OutputFormat,Conversion,canEncodeAudio} from 'mediabunny';
import {registerAacEncoder} from '@mediabunny/aac-encoder';
import {storyVideoPlan,storyMaxBytes} from './recordingStory.mjs';
const scope=self as unknown as {onmessage:((event:MessageEvent<File>)=>void)|null;postMessage:(value:unknown)=>void};
type Mode='copy'|'auto'|'software';
async function compress(file:File,mode:Mode,forceAAC=false){
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});let output:Output|undefined,finished=false;
 try{
  const video=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack(),duration=await input.computeDuration();
  if(!video||!audio||file.size>180*1024*1024)throw Error('Missing tracks or size limit');
  const videoCodec=await video.getCodec(),audioCodec=await audio.getCodec();
  if(file.type==='video/mp4'&&file.size<=storyMaxBytes&&videoCodec==='avc'&&audioCodec==='aac'&&Number.isFinite(duration)&&duration>0){scope.postMessage({original:true});return}
  // Preserve existing H.264 packets when possible, including MP4 with Opus.
  // This avoids requiring a hardware or software H.264 encoder just for AAC.
  if(mode==='copy'&&(videoCodec!=='avc'||file.size>storyMaxBytes))throw Error('Copy not applicable');
  const plan=storyVideoPlan(duration,await video.getDisplayWidth());
  const copyAudio=mode==='copy'&&audioCodec==='aac';
  if(!copyAudio&&(forceAAC||!await canEncodeAudio('aac',{numberOfChannels:2,sampleRate:48000,bitrate:plan.audioBitrate})))registerAacEncoder();
  const target=new BufferTarget();output=new Output({format:new Mp4OutputFormat(),target});
  const videoOptions=mode==='copy'?{codec:'avc' as const}:{codec:'avc' as const,width:plan.width,bitrate:plan.videoBitrate,hardwareAcceleration:mode==='software'?'prefer-software' as const:'no-preference' as const,forceTranscode:true};
  const audioOptions=copyAudio?{codec:'aac' as const}:{codec:'aac' as const,bitrate:plan.audioBitrate,numberOfChannels:2};
  const conversion=await Conversion.init({input,output,tracks:'primary',video:videoOptions,audio:audioOptions});
  if(!conversion.isValid||conversion.discardedTracks.some(t=>t.track===video||t.track===audio))throw Error('Unsupported codec');
  conversion.onProgress=p=>scope.postMessage({progress:Math.min(99,Math.floor(p*100))});
  await conversion.execute();finished=true;
  if(!target.buffer?.byteLength||target.buffer.byteLength>storyMaxBytes)throw Error('Story output size');
  const blob=new Blob([target.buffer],{type:'video/mp4'}),check=new Input({source:new BlobSource(blob),formats:ALL_FORMATS});
  try{if(await (await check.getPrimaryVideoTrack())?.getCodec()!=='avc'||await (await check.getPrimaryAudioTrack())?.getCodec()!=='aac'||Math.abs(await check.computeDuration()-duration)>.25)throw Error('Story duration or tracks changed')}finally{check.dispose()}
  scope.postMessage({blob});
 }finally{input.dispose();if(output&&!finished)await output.cancel().catch(()=>{})}
}
scope.onmessage=event=>{const file=event.data;void compress(file,'copy').catch(()=>compress(file,'copy',true)).catch(()=>compress(file,'auto')).catch(()=>compress(file,'software',true)).catch(()=>scope.postMessage({error:true}))};
