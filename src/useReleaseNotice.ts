import {useCallback,useEffect,useRef,useState} from 'react';
import {publishedUpgrade,releaseHighlights,releaseSocketManifest} from './release-version.mjs';
/** Shared socket release delivery, with legacy fallback until verified or explicitly retired. */
export function useReleaseNotice(current:string,requireSocket=false){
 const [available,setAvailable]=useState<{version:string;highlights:string[]}|null>(null),[dismissed,setDismissed]=useState<string|null>(null);
 const socketConfirmed=useRef(false);
 const [socketReady,setSocketReady]=useState(false);
 const acceptManifest=useCallback((payload:unknown)=>{
  const next=publishedUpgrade(current,payload);if(!next)return;
  setAvailable(old=>!old||publishedUpgrade(old.version,payload)||old.version===next?{version:next,highlights:releaseHighlights(payload)}:old);
 },[current]);
 const receive=useCallback((message:unknown)=>{
  const manifest=releaseSocketManifest(message);if(!manifest||!(manifest.version===current||publishedUpgrade(current,manifest)))return;
  socketConfirmed.current=true;setSocketReady(true);acceptManifest(manifest);
 },[acceptManifest,current]);
 useEffect(()=>{
  if(requireSocket||socketReady)return;
  let stopped=false;let inFlight:AbortController|null=null;let last=0;
  async function check(){
   if(stopped||socketConfirmed.current||inFlight||document.visibilityState==='hidden'||Date.now()-last<3000)return;
   last=Date.now();const c=new AbortController();inFlight=c;const deadline=window.setTimeout(()=>c.abort(),8000);
   try{
    const url=new URL('./version.json',document.baseURI);url.searchParams.set('_',String(Date.now()));
    const r=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error',signal:c.signal});
    if(!r.ok||!r.headers.get('content-type')?.toLowerCase().includes('application/json'))return;
    const payload=await r.json();
    if(!stopped&&!c.signal.aborted&&!socketConfirmed.current)acceptManifest(payload);
   }catch{/* Network/partial deployments do not interrupt playback or show a false notice. */}
   finally{clearTimeout(deadline);if(inFlight===c)inFlight=null}
  }
  const tick=()=>void check();
  const first=window.setTimeout(tick,1000),timer=window.setInterval(tick,30000);
  document.addEventListener('visibilitychange',tick);window.addEventListener('focus',tick);window.addEventListener('online',tick);
  return()=>{stopped=true;inFlight?.abort();clearTimeout(first);clearInterval(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);window.removeEventListener('online',tick)};
 },[acceptManifest,requireSocket,socketReady]);
 return {receive,version:available?.version!==dismissed?available?.version??null:null,highlights:available?.highlights??[],dismiss:()=>setDismissed(available?.version??null),reload:()=>window.location.reload()};
}
