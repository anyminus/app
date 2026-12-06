// Evidence of a possible route change, never proof that CarPlay is active.
export function routeEvidence(before,after,deviceChanged=false){
 if(after.carPlayLabel&&!before?.carPlayLabel)return 'carplay-output-name';
 if(!before||before.mode!==after.mode||before.profile!==after.profile||before.session!==after.session)return null;
 const diff=(a,b)=>typeof a==='number'&&typeof b==='number'?Math.abs(a-b):0;
 const latency=diff(before.outputMs,after.outputMs),base=diff(before.baseMs,after.baseMs),rate=diff(before.sampleRate,after.sampleRate);
 if(deviceChanged&&(latency>=30||base>=15||rate>=1000))return 'devicechange-and-audio';
 if(rate>=1000&&latency>=40)return 'rate-and-latency';
 return null;
}


// The owner's measured speaker (15 ms) and CarPlay (1614 ms) are
// calibration evidence, not proof of the identity of another audio device.
export function createLatencyRouteDetector(){
 let band=null,count=0,lastAt=null,confirmed=null,asked=false;
 function reset(){band=null;count=0;lastAt=null;confirmed=null;asked=false}
 function sample(s,now){
  if(s.mode!=='auto'){reset();return null}
  if(s.native||s.contextState!=='running'||!s.playing||typeof s.outputMs!=='number'||!Number.isFinite(s.outputMs)||s.outputMs<=0){band=null;count=0;lastAt=null;return null}
  if(lastAt!==null&&now-lastAt>300000)reset();
  const next=s.outputMs>=1000?'high':s.outputMs<=300?'low':null;
  if(!next){band=null;count=0;lastAt=null;return null}
  if(lastAt!==null&&now-lastAt<500)return null;
  if(next!==band||lastAt===null||now-lastAt>6000){band=next;count=1}else count++;
  lastAt=now;
  if(count<3)return null;
  if(band==='low'){confirmed=null;asked=false;return 'low'}
  if(confirmed===true)return 'confirmed';
  if(confirmed===false||asked)return null;
  asked=true;return 'ask';
 }
 function answer(value,s){if(band==='high'&&count>=3&&s.mode==='auto'&&!s.native&&s.playing&&s.contextState==='running'&&s.outputMs>=1000){confirmed=!!value;asked=true;return true}return false}
 function dismiss(){asked=true}
 return {sample,answer,dismiss,reset};
}

// Only route *clues* are available in WebKit. Debounce them, and retain native
// playback when the browser hides labels or cannot report a live output latency.
export function createAutoRouteDetector(){
 let namedSeen=false,nameCount=0,highCount=0,lowRateCount=0,slowClockCount=0,absentCount=0,lastAt=null,lastDeviceRevision=null;
 function suspend(){nameCount=highCount=lowRateCount=slowClockCount=absentCount=0;lastAt=null;lastDeviceRevision=null}
 function reset(){namedSeen=false;suspend()}
 function sample(s,now){
  if(s.mode!=='auto'){reset();return null}
  if(!s.playing||(!s.native&&s.contextState!=='running'&&!s.interrupted)){suspend();return null}
  if(lastAt!==null&&now-lastAt<200)return null;
  if(lastAt!==null&&now-lastAt>1000){nameCount=highCount=lowRateCount=slowClockCount=0}
  lastAt=now;
  const freshDevice=s.deviceRevision===undefined||s.deviceRevision!==lastDeviceRevision;
  if(freshDevice){lastDeviceRevision=s.deviceRevision??null;
   if(s.carPlayLabel){namedSeen=true;absentCount=0}
   else absentCount=s.outputLabelsVisible?absentCount+1:0;
  }
  nameCount=s.carPlayLabel?nameCount+1:0;
  const running=!s.native&&s.contextState==='running';
  const high=!s.native&&(running||(s.interrupted&&s.recentDeviceChange))&&typeof s.outputMs==='number'&&Number.isFinite(s.outputMs)&&s.outputMs>=1000;
  highCount=high?highCount+1:0;
  const lowRate=running&&s.session==='playback'&&typeof s.sampleRate==='number'&&s.sampleRate>0&&s.sampleRate<=24000;
  lowRateCount=lowRate?lowRateCount+1:0;
  const slowClock=running&&typeof s.clockRatio==='number'&&s.clockRatio>=0&&s.clockRatio<.75;
  slowClockCount=slowClock?slowClockCount+1:0;
  if(!s.native){
   if(nameCount>=2)return 'carplay-output-name';
   if(highCount>=2)return 'high-output-latency';
   if(lowRateCount>=3)return 'degraded-playback-rate';
   if(slowClockCount>=3)return 'slow-playback-clock';
  }else if(namedSeen&&absentCount>=3){
   return 'carplay-output-name-lost';
  }
  return null;
 }
 return {sample,reset,suspend};
}
