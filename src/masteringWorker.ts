import {Input,BlobSource,ALL_FORMATS,AudioSampleSink,AudioSample,EncodedPacketSink,EncodedVideoPacketSource,AudioSampleSource,Output,BufferTarget,Mp4OutputFormat,WebMOutputFormat} from 'mediabunny';
import {createMasterMeter} from './masteringModel.mjs';
const scope=self as unknown as {onmessage:((event:MessageEvent<{file:File;target:number}>)=>void)|null;postMessage:(message:unknown)=>void};
function readPlanes(sample:AudioSample){
 const planes=Array.from({length:sample.numberOfChannels},(_,index)=>{const data=new Float32Array(sample.numberOfFrames);sample.copyTo(data,{planeIndex:index,format:'f32-planar'});return data});
 return planes;
}
async function processFile(file:File,targetLufs:number){
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 let output:Output|undefined,finished=false;
 try{
  const audio=await input.getPrimaryAudioTrack(),video=await input.getPrimaryVideoTrack();
  if(!audio||!video)throw Error('Missing audio or video');
  const duration=await input.computeDuration();
  if(!Number.isFinite(duration)||duration<=0||duration>600||file.size>150*1024*1024)throw Error('Mastering size limit');
  const codec=await video.getCodec(),config=await video.getDecoderConfig();
  if(!codec||!config)throw Error('Video packet format not supported');
  const sink=new AudioSampleSink(audio);let meter:ReturnType<typeof createMasterMeter>|undefined,rate=0,channels=0,last=0;
  for await(const sample of sink.samples()){
   try{
    if(!meter){rate=sample.sampleRate;channels=sample.numberOfChannels;meter=createMasterMeter(rate,channels,targetLufs)}
    if(sample.sampleRate!==rate||sample.numberOfChannels!==channels)throw Error('Audio format changed');
    meter.push(readPlanes(sample));
    const progress=Math.min(45,Math.round(sample.timestamp/duration*45));if(progress>last){last=progress;scope.postMessage({progress})}
   }finally{sample.close()}
  }
  if(!meter)throw Error('No decoded audio');
  const stats=meter.finish();
  if(stats.lufs===null||Math.abs(stats.gainDb)<.25){scope.postMessage({done:true,stats,unchanged:true});return}
  const isMp4=file.type==='video/mp4',target=new BufferTarget();
  if(!isMp4&&file.type!=='video/webm')throw Error('Unsupported container');
  output=new Output({format:isMp4?new Mp4OutputFormat():new WebMOutputFormat(),target});
  const videoSource=new EncodedVideoPacketSource(codec),audioSource=new AudioSampleSource({codec:isMp4?'aac':'opus',bitrate:256000});
  output.addVideoTrack(videoSource,{rotation:await video.getRotation()});output.addAudioTrack(audioSource);
  await output.start();
  const gain=10**(stats.gainDb/20);
  // Feed tracks concurrently to honor muxer backpressure; video packets
  // are copied in decode order with their original presentation timestamps.
  await Promise.all([
   (async()=>{let first=true;for await(const packet of new EncodedPacketSink(video).packets()){await videoSource.add(packet,first?{decoderConfig:config}:undefined);first=false}videoSource.close();if(first)throw Error('No video packets')})(),
   (async()=>{let progress=45;for await(const sample of new AudioSampleSink(audio).samples()){
    try{const planes=readPlanes(sample),pcm=new Float32Array(sample.numberOfFrames*sample.numberOfChannels);
     for(let c=0;c<planes.length;c++){const data=planes[c];for(let j=0;j<data.length;j++)pcm[c*data.length+j]=data[j]*gain}
     const next=new AudioSample({data:pcm,format:'f32-planar',numberOfChannels:sample.numberOfChannels,sampleRate:sample.sampleRate,timestamp:sample.timestamp});
     try{await audioSource.add(next)}finally{next.close()}
     const now=Math.min(95,45+Math.round(sample.timestamp/duration*50));if(now>progress){progress=now;scope.postMessage({progress})}
    }finally{sample.close()}
   }audioSource.close()})()
  ]);
  await output.finalize();finished=true;
  if(!target.buffer?.byteLength)throw Error('Empty mastered output');
  const result=new Blob([target.buffer],{type:file.type});
  // Validate that both tracks still exist and duration is preserved.
  const check=new Input({source:new BlobSource(result),formats:ALL_FORMATS});
  try{const actual=await check.computeDuration();if(!await check.getPrimaryAudioTrack()||!await check.getPrimaryVideoTrack()||Math.abs(actual-duration)>.15)throw Error('Mastered duration or tracks changed')}finally{check.dispose()}
  scope.postMessage({done:true,stats,blob:result});
 }finally{input.dispose();if(output&&!finished)await output.cancel().catch(()=>{})}
}
scope.onmessage=event=>{void processFile(event.data.file,event.data.target).catch(()=>scope.postMessage({error:true}))};
