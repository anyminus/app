// Closed-loop vocal rider. RMS dBFS, not LUFS and not a voice classifier.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const dbToGain=db=>10**(db/20);
export const gainToDb=g=>20*Math.log10(Math.max(1e-6,g));
export function measureSignal(samples){
 let sum=0,peak=0;
 for(let j=0;j<samples.length;j++){const x=samples[j];if(!Number.isFinite(x))continue;sum+=x*x;peak=Math.max(peak,Math.abs(x))}
 return {rmsDb:gainToDb(Math.sqrt(sum/Math.max(1,samples.length))),peakDb:gainToDb(peak)};
}
export function combineStereo(a,b){
 return {rmsDb:10*Math.log10(Math.max(1e-12,(10**(a.rmsDb/10)+10**(b.rmsDb/10))/2)),peakDb:Math.max(a.peakDb,b.peakDb)};
}
export function createVocalRider(){
 let gainDb=0,music=-24,voiceOut=-60,noise=-65,activeMs=0,holdMs=0,initialized=false;
 return {step(input,dtMs=50){
  const dt=clamp(dtMs,10,100)/1000;
  const {voiceDb,peakDb,musicDb,outputVoiceDb,outputPeakDb,appliedGainDb=gainDb,offsetDb=2,enabled=true,voiceTrim=1,manualBoostDb=0}=input;
  if(![voiceDb,peakDb,musicDb,outputVoiceDb,outputPeakDb,appliedGainDb,offsetDb,voiceTrim,manualBoostDb].every(Number.isFinite)||!enabled||voiceTrim<=0){gainDb=0;activeMs=0;holdMs=0;initialized=false;return {gainDb:0,active:false,targetDb:-22,noiseDb:noise,limited:false}}
  const smooth=(a,b,t)=>a+(b-a)*(1-Math.exp(-dt/t));
  // Learn the noise floor only from quiet inactive frames; do not follow singing.
  if(voiceDb<-52&&holdMs===0)noise=smooth(noise,clamp(voiceDb,-80,-52),2.5);
  const threshold=clamp(noise+9,-58,-43);
  const candidate=voiceDb>threshold;
  activeMs=candidate?activeMs+dt*1000:0;
  if(activeMs>=100)holdMs=300;else holdMs=Math.max(0,holdMs-dt*1000);
  const active=holdMs>0;
  // At 100% manual voice, the target is backing + offset; lower manual levels
  // intentionally reduce the target. Manual boost raises the requested target.
  music=smooth(music,Math.max(-55,musicDb),.55);
  const trimDb=gainToDb(Math.min(1,Math.max(.001,voiceTrim/.65)));
  const target=clamp((musicDb<-52?-24:clamp(music+clamp(offsetDb,-6,6),-34,-12))+trimDb+clamp(manualBoostDb,0,12),-65,-12);
  if(candidate&&active){
   if(!initialized){voiceOut=outputVoiceDb;initialized=true}else voiceOut=smooth(voiceOut,outputVoiceDb,.15);
   // Correct the measured POST-fader error, not the raw microphone.
   // Bounded integral-like update, with a deadband and faster attenuation.
   const error=target-voiceOut;
   const step=Math.abs(error)<1?0:clamp(error*.55,-36*dt,24*dt);
   gainDb=clamp(gainDb+step,-18,24);
   // Reserve headroom on observed output peaks; branch and master compressors
   // remain the transient safety net. Avoid runaway when the limiter is active.
   const ceiling=appliedGainDb+Math.max(-18,Math.min(24,-2-outputPeakDb));
   gainDb=clamp(Math.min(gainDb,ceiling),-18,24);
  }else if(!candidate){
   initialized=false;
   // Never boost idle microphone; return quickly to unity.
   gainDb=smooth(gainDb,0,.12);
  }
  return {gainDb:clamp(gainDb,-18,24),active,targetDb:target,noiseDb:noise,limited:active&&gainDb>=23.8&&target-voiceOut>2};
 }};
}
