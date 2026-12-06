import {useCallback,useEffect,useRef,useState} from 'react';
import {cloudflareRelease,publishedUpgrade,releaseHighlights,releaseSocketManifest} from './release-version.mjs';
declare const __ANYMINUS_PAGES_REVISION__:string|null;
type Notice={key:string;version:string;highlights:string[]};
/** The socket announces canonical GitHub releases; a mirror verifies its own published bytes. */
export function useReleaseNotice(current:string,requireSocket=false){
 const mirror=location.origin==='https://anyminus.pages.dev';
 const [available,setAvailable]=useState<Notice|null>(null),[dismissed,setDismissed]=useState<string|null>(null);
 const socketConfirmed=useRef(false),requestManifest=useRef<(()=>void)|null>(null);
 const [socketReady,setSocketReady]=useState(false);
 const acceptManifest=useCallback((payload:unknown)=>{
  if(mirror){
   const next=cloudflareRelease(__ANYMINUS_PAGES_REVISION__,payload);
   if(next!==undefined)setAvailable(old=>old?.key===next?.key?old:next);
   return;
  }
  const next=publishedUpgrade(current,payload);if(!next)return;
  setAvailable(old=>!old||publishedUpgrade(old.version,payload)||old.version===next?{key:next,version:next,highlights:releaseHighlights(payload)}:old);
 },[current,mirror]);
 const receive=useCallback((message:unknown)=>{
  const manifest=releaseSocketManifest(message);if(!manifest)return;
  if(mirror){requestManifest.current?.();return;}
  if(!(manifest.version===current||publishedUpgrade(current,manifest)))return;
  socketConfirmed.current=true;setSocketReady(true);acceptManifest(manifest);
 },[acceptManifest,current,mirror]);
 useEffect(()=>{
  if(!mirror&&(requireSocket||socketReady))return;
  let stopped=false;let inFlight:AbortController|null=null;let last=0;
  async function check(){
   if(stopped||(!mirror&&socketConfirmed.current)||inFlight||document.visibilityState==='hidden'||Date.now()-last<3000)return;
   last=Date.now();const c=new AbortController();inFlight=c;const deadline=window.setTimeout(()=>c.abort(),8000);
   try{
    const url=new URL('./version.json',document.baseURI);
    if(url.origin!==location.origin)return;
    url.searchParams.set('_',String(Date.now()));
    const r=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error',signal:c.signal});
    if(!r.ok||!r.headers.get('content-type')?.toLowerCase().includes('application/json'))return;
    const payload=await r.json();
    if(!stopped&&!c.signal.aborted&&(mirror||!socketConfirmed.current))acceptManifest(payload);
   }catch{/* Deployment or network errors must not interrupt playback or show a false notice. */}
   finally{clearTimeout(deadline);if(inFlight===c)inFlight=null}
  }
  const tick=()=>void check();
  requestManifest.current=tick;
  const first=window.setTimeout(tick,1000),timer=window.setInterval(tick,30000);
  document.addEventListener('visibilitychange',tick);window.addEventListener('focus',tick);window.addEventListener('online',tick);
  return()=>{stopped=true;if(requestManifest.current===tick)requestManifest.current=null;inFlight?.abort();clearTimeout(first);clearInterval(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);window.removeEventListener('online',tick)};
 },[acceptManifest,requireSocket,socketReady,mirror]);
 return {receive,version:available?.key!==dismissed?available?.version??null:null,highlights:available?.highlights??[],dismiss:()=>setDismissed(available?.key??null),reload:()=>window.location.reload()};
}
