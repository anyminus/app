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
