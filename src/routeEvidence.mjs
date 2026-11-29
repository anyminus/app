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
