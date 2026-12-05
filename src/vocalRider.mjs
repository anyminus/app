// Dry-signal vocal leveler and slow musical balance. RMS dBFS, not LUFS.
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
 let base=0,balance=0,music=-24,dry=-60,noise=-65,activeMs=0,voicedMs=0,idleMs=0,initialized=false;
 return {step(input,dtMs=50){
  const dt=clamp(dtMs,10,100)/1000;
  const {voiceDb,peakDb,musicDb,outputVoiceDb,outputPeakDb,appliedGainDb=base+balance,offsetDb=2,enabled=true,voiceTrim=1,manualBoostDb=0,dryVoiceDb=outputVoiceDb-appliedGainDb-gainToDb(voiceTrim)-manualBoostDb}=input;
  const smooth=(a,b,t)=>a+(b-a)*(1-Math.exp(-dt/t));
  const move=(a,b,up,down,dead=0)=>Math.abs(b-a)<=dead?a:a+clamp(b-a,-down*dt,up*dt);
  if(![voiceDb,peakDb,musicDb,dryVoiceDb,voiceTrim,manualBoostDb,offsetDb].every(Number.isFinite)||voiceTrim<=0){
   base=balance=0;activeMs=voicedMs=idleMs=0;initialized=false;return {gainDb:0,active:false,targetDb:-24,noiseDb:noise,limited:false};
  }
  if(voiceDb<-52&&idleMs>2000)noise=smooth(noise,clamp(voiceDb,-80,-52),2.5);
  const candidate=voiceDb>clamp(noise+12,-55,-43);
  activeMs=candidate?activeMs+dt*1000:0;
  idleMs=candidate?0:idleMs+dt*1000;
  const active=activeMs>=150;
  music=smooth(music,clamp(musicDb,-55,-10),2);
  const trimDb=gainToDb(voiceTrim);
  const baseTarget=-24;
  const targetBalance=enabled?clamp(clamp(music+clamp(offsetDb,-6,6),-34,-12)-baseTarget,-6,6):0;
  if(active){
   if(!initialized){dry=dryVoiceDb;initialized=true;}else dry=smooth(dry,dryVoiceDb,.8);
   voicedMs+=dt*1000;
   // Acquire quiet microphones quickly in the first voiced phrase; never learn from silence.
   const acquire=voicedMs<1800;
   const wanted=clamp(baseTarget-dry,-12,24);
   base=move(base,wanted,acquire?18:2,acquire?18:8,acquire?.5:2);
   balance=move(balance,targetBalance,2,6,enabled?1:0);
  }else if(!candidate&&idleMs>2000){
   // Hold calibration across words and phrases; after a long pause return output gain to unity.
   // Keep the learned level so the next phrase does not need a fresh calibration.
   if(idleMs>10000){base=move(base,0,2,2);balance=move(balance,0,2,2);if(Math.abs(base)<.1){initialized=false;voicedMs=0;}}
  }
  if(!enabled)balance=move(balance,0,2,6);
  // Fade positive gain out only in long silence; do not react to individual syllables.
  const idleScale=idleMs<=2000?1:Math.max(0,1-(idleMs-2000)/1000);
  const gainDb=clamp((base+balance)>0?(base+balance)*idleScale:base+balance,-12,30);
  const targetDb=baseTarget+targetBalance+trimDb+clamp(manualBoostDb,0,12);
  return {gainDb,active,targetDb,noiseDb:noise,limited:active&&base>=23.8&&baseTarget-dry>26};
 }};
}
