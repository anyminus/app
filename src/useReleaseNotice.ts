import {useEffect,useState} from 'react';
import {publishedUpgrade,releaseHighlights,releaseCheckInterval} from './release-version.mjs';
/** Global foreground update notification, independent of route and karaoke watches. */
export function useReleaseNotice(current:string){
 const [available,setAvailable]=useState<{version:string;highlights:string[]}|null>(null),[dismissed,setDismissed]=useState<string|null>(null);
 useEffect(()=>{
  let stopped=false;let inFlight:AbortController|null=null;let last=-Infinity,timer:number|undefined;
  // Stable URL, browser/CDN cache, and per-session jitter avoid synchronized bursts.
  const interval=releaseCheckInterval();
  function schedule(ms:number){clearTimeout(timer);if(!stopped)timer=window.setTimeout(tick,ms)}
  async function check(){
   if(stopped||inFlight)return;
   if(document.visibilityState==='hidden'||navigator.onLine===false){schedule(interval);return}
   const remaining=last+interval-performance.now();
   if(remaining>0){schedule(remaining);return}
   last=performance.now();const c=new AbortController();inFlight=c;const deadline=window.setTimeout(()=>c.abort(),8000);
   try{
    const url=new URL('./version.json',document.baseURI);
    const r=await fetch(url,{cache:'default',credentials:'same-origin',redirect:'error',signal:c.signal});
    if(!r.ok||!r.headers.get('content-type')?.toLowerCase().includes('application/json'))return;
    const payload=await r.json();const next=publishedUpgrade(current,payload);
    if(!stopped&&!c.signal.aborted&&next)setAvailable(old=>!old||publishedUpgrade(old.version,{schemaVersion:1,version:next})||old.version===next?{version:next,highlights:releaseHighlights(payload)}:old);
   }catch{/* Network/partial deployments do not interrupt playback or show a false notice. */}
   finally{clearTimeout(deadline);if(inFlight===c)inFlight=null;schedule(Math.max(1000,last+interval-performance.now()))}
  }
  const tick=()=>void check();
  schedule(1000);
  document.addEventListener('visibilitychange',tick);window.addEventListener('focus',tick);window.addEventListener('online',tick);
  return()=>{stopped=true;inFlight?.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);window.removeEventListener('online',tick)};
 },[current]);
 return {version:available?.version!==dismissed?available?.version??null:null,highlights:available?.highlights??[],dismiss:()=>setDismissed(available?.version??null),reload:()=>window.location.reload()};
}
