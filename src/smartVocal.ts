import {createVocalRider,measureSignal,combineStereo,dbToGain,gainToDb} from './vocalRider.mjs';
export type SmartVocalSettings={enabled:boolean;offsetDb:number};
export type SmartVocalReading={voiceDb:number;outputVoiceDb:number;musicDb:number;gainDb:number;active:boolean;targetDb:number;clipping:boolean;limited:boolean};
const key='anyminus:prototype:smart-vocal-v1';
export const defaultSmartVocal:SmartVocalSettings={enabled:true,offsetDb:2};
export function loadSmartVocal():SmartVocalSettings{try{const v=JSON.parse(localStorage.getItem(key)??'null');if(v)return {enabled:v.enabled!==false,offsetDb:typeof v.offsetDb==='number'&&Number.isFinite(v.offsetDb)?Math.max(-6,Math.min(6,v.offsetDb)):2}}catch{}return {...defaultSmartVocal}}
export function saveSmartVocal(v:SmartVocalSettings){try{localStorage.setItem(key,JSON.stringify(v))}catch{}}
export function attachSmartVocal(ctx:AudioContext,mic:AudioNode,music:AudioNode,preamp:AudioNode,recordedVoice:AudioNode,initial:SmartVocalSettings,readLevels:()=>{voiceTrim:number;manualBoostDb:number},onReading:(v:SmartVocalReading)=>void){
 const riderGain=ctx.createGain(),compressor=ctx.createDynamicsCompressor(),voiceMeter=ctx.createAnalyser();
 voiceMeter.fftSize=4096;const voiceSamples=new Float32Array(4096);
 // Stereo energy, not the analyser's mono downmix: opposite-phase backing
 // channels must not cancel out in the level measurement.
 function stereoMeter(node:AudioNode){
  const split=ctx.createChannelSplitter(2),meters=[ctx.createAnalyser(),ctx.createAnalyser()],buffers=meters.map(()=>new Float32Array(4096));node.connect(split);
  meters.forEach((meter,index)=>{meter.fftSize=4096;split.connect(meter,index)});
  return {read(){const values=meters.map((meter,index)=>{meter.getFloatTimeDomainData(buffers[index]);return measureSignal(buffers[index])});return combineStereo(values[0],values[1])},close(){try{node.disconnect(split)}catch{}split.disconnect();meters.forEach(meter=>meter.disconnect())}};
 }
 const musicMeter=stereoMeter(music),outputMeter=stereoMeter(recordedVoice);
 // Compression FIRST; rider makeup is not immediately cancelled by this compressor.
 compressor.threshold.value=-20;compressor.knee.value=10;compressor.ratio.value=2.5;compressor.attack.value=.01;compressor.release.value=.1;
 // Parallel dry/processed paths share the same input; only one path is active.
 const dry=ctx.createGain(),wet=ctx.createGain();
 mic.connect(voiceMeter);mic.connect(dry);dry.connect(preamp);
 mic.connect(compressor);compressor.connect(riderGain);riderGain.connect(wet);wet.connect(preamp);
 let settings=initial,rider=createVocalRider(),closed=false,last=ctx.currentTime,ticks=0;
 dry.gain.value=initial.enabled?0:1;wet.gain.value=initial.enabled?1:0;
 const set=(next:SmartVocalSettings)=>{if(closed)return;const changed=next.enabled!==settings.enabled;settings=next;if(changed){rider=createVocalRider();riderGain.gain.cancelScheduledValues(ctx.currentTime);riderGain.gain.setTargetAtTime(1,ctx.currentTime,.025);for(const [node,gain] of [[dry,next.enabled?0:1],[wet,next.enabled?1:0]] as const){node.gain.cancelScheduledValues(ctx.currentTime);node.gain.setTargetAtTime(gain,ctx.currentTime,.02)}}};
 const timer=window.setInterval(()=>{
  if(closed||ctx.state!=='running')return;
  const now=ctx.currentTime,dt=(now-last)*1000;if(dt<=0)return;last=now;
  if(dt>500)rider=createVocalRider();
  voiceMeter.getFloatTimeDomainData(voiceSamples);
  const voice=measureSignal(voiceSamples),backing=musicMeter.read(),recorded=outputMeter.read();
  const result=rider.step({voiceDb:voice.rmsDb,peakDb:voice.peakDb,musicDb:backing.rmsDb,outputVoiceDb:recorded.rmsDb,outputPeakDb:recorded.peakDb,appliedGainDb:gainToDb(riderGain.gain.value),offsetDb:settings.offsetDb,enabled:settings.enabled,...readLevels()},dt);
  riderGain.gain.cancelScheduledValues(now);riderGain.gain.setTargetAtTime(dbToGain(result.gainDb),now,.045);
  if(++ticks%4===0)onReading({voiceDb:voice.rmsDb,outputVoiceDb:recorded.rmsDb,musicDb:backing.rmsDb,gainDb:result.gainDb,active:result.active,targetDb:result.targetDb,clipping:voice.peakDb>=-.5,limited:result.limited});
 },50);
 return {set,close(){if(closed)return;closed=true;clearInterval(timer);musicMeter.close();outputMeter.close();try{mic.disconnect(voiceMeter);mic.disconnect(dry);mic.disconnect(compressor)}catch{}for(const n of [voiceMeter,riderGain,compressor,dry,wet])n.disconnect()}};
}
