import {AudioSample,AudioSampleSource,Output,BufferTarget,Mp4OutputFormat} from 'mediabunny';
// Encode bounded PCM chunks with fixed AAC sample rate and song-time pitch factor.
export async function encodeNativeAac(pcm:Blob,rate:number,factor:number,signal:AbortSignal){
 const target=new BufferTarget(),output=new Output({format:new Mp4OutputFormat(),target});
 const source=new AudioSampleSource({codec:'aac',bitrate:320000});
 const frames=pcm.size/4,total=Math.max(1,Math.floor(frames/factor));
 let finished=false;output.addAudioTrack(source);
 try{
  await output.start();
  for(let start=0;start<total;start+=16384){
   if(signal.aborted)throw new DOMException('Aborted','AbortError');
   const count=Math.min(16384,total-start),first=Math.floor(start*factor),last=Math.min(frames,Math.floor((start+count-1)*factor)+2);
   const view=new DataView(await pcm.slice(first*4,last*4).arrayBuffer()),data=new Float32Array(count*2);
   const at=(i:number,c:number)=>view.getInt16(Math.min(last-first-1,Math.max(0,i))*4+c*2,true)/32768;
   for(let i=0;i<count;i++){const p=(start+i)*factor-first,j=Math.floor(p),a=p-j;for(let c=0;c<2;c++)data[c*count+i]=at(j,c)*(1-a)+at(j+1,c)*a;}
   const sample=new AudioSample({data,format:'f32-planar',numberOfChannels:2,sampleRate:rate,timestamp:start/rate});
   try{await source.add(sample)}finally{sample.close()}
  }
  source.close();await output.finalize();finished=true;
  if(signal.aborted)throw new DOMException('Aborted','AbortError');
  if(!target.buffer?.byteLength)throw Error('AAC encoding returned no data');
  return new Blob([target.buffer],{type:'audio/mp4'});
 }finally{if(!finished)await output.cancel().catch(()=>{})}
}
