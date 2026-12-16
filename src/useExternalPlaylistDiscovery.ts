import {useEffect,useRef,useState} from 'react';
import {origin} from './catalog';
import {externalRetryAfter,makeExternalCheckQueue,parseExternalCandidates,parseExternalCheck,visibleExternalPlaylists} from './externalPlaylistDiscovery.mjs';

export type ExternalPlaylistCandidate={id:string;title:string;ticket:string;coverUrl?:string;artworkUrl?:string};
export type VerifiedExternalPlaylist=ExternalPlaylistCandidate&{musicCount?:number};
type Check={status:'music'|'not_music'|'unconfirmed';musicCount?:number;coverUrl?:string};
type CheckResult=Check|{retryAfter:number};
export type ExternalPlaylistRow=ExternalPlaylistCandidate&{status:'pending'|Check['status'];musicCount?:number};
type Snapshot={key:string;rows:ExternalPlaylistRow[];phase:'loading'|'ready'|'unavailable'};
const MAX_SEARCH_RETRY_MS=30_000, MIN_SEARCH_RETRY_MS=3_000;
const GET_TTL=40000;
const CACHE_LIMIT=8;
const queryKey=(query:string|null)=>{
 const value=query?.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase()??'';
 return value.length>=2&&value.length<=160?value:'';
};
function delay(ms:number,signal:AbortSignal){
 return new Promise<void>(resolve=>{
  if(signal.aborted){resolve();return}
  const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve()};
  const timer=setTimeout(finish,ms);
  signal.addEventListener('abort',finish,{once:true});
 });
}
async function request(path:string,signal:AbortSignal,body?:object){
 const scoped=new AbortController();
 const cancel=()=>scoped.abort();
 if(signal.aborted){cancel();throw new Error('cancelled')}
 const timeout=setTimeout(cancel,body?21000:15000);
 signal.addEventListener('abort',cancel,{once:true});
 try {
  const response=await fetch(new URL(path,origin),{
   signal:scoped.signal,credentials:'omit',redirect:'error',
   ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  });
  const result=response.ok&&response.headers.get('content-type')?.includes('application/json')?await response.json():null;
  return {response,result};
 }finally{clearTimeout(timeout);signal.removeEventListener('abort',cancel)}
}
export function useExternalPlaylistDiscovery(query:string|null){
 const key=queryKey(query);
 const [active,setActive]=useState(true);
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [retryVersion,setRetryVersion]=useState(0);
 const [resumeVersion,setResumeVersion]=useState(0);
 const searchCooldownUntil=useRef(0);
 const cache=useRef(new Map<string,{until:number;rows:ExternalPlaylistRow[]}>());
 const cooldownUntil=useRef(0);
 const enqueue=useRef<{key:string;push:(items:ExternalPlaylistCandidate[],priority?:boolean)=>void}|null>(null);
 useEffect(()=>{
  let hidden=document.hidden;
  const resuming=()=>{if(!document.hidden&&navigator.onLine!==false)setResumeVersion(v=>v+1)};
  const update=()=>{const now=document.hidden;setActive(!now);if(hidden&&!now)resuming();hidden=now};
  const pageshow=(event:PageTransitionEvent)=>{if(event.persisted)resuming()};
  document.addEventListener('visibilitychange',update);
  window.addEventListener('online',resuming);
  window.addEventListener('pageshow',pageshow);
  setActive(!hidden);
  return()=>{document.removeEventListener('visibilitychange',update);window.removeEventListener('online',resuming);window.removeEventListener('pageshow',pageshow)};

 },[]);
 useEffect(()=>{
  if(!key||!active||document.hidden)return;
  const controller=new AbortController(),signal=controller.signal;
  let rows:ExternalPlaylistRow[]=[];
  const publish=(phase:Snapshot['phase']='ready')=>{
   if(signal.aborted)return;
   setSnapshot({key,rows,phase});
  };
  const save=(until:number)=>{
   if(signal.aborted)return;
   cache.current.delete(key);cache.current.set(key,{until,rows});
   while(cache.current.size>CACHE_LIMIT){const first=cache.current.keys().next().value;if(first===undefined)break;cache.current.delete(first)}
  };
  const onUpdate=(id:string|null,check:Check)=>{
   rows=rows.map(row=>(id===null?row.status==='pending':row.id===id)?{...row,...check}:row);
   if(id!==null)save(expiry);
   publish();
  };
  let expiry=0;
  const push=makeExternalCheckQueue({
   signal,wait:delay,update:onUpdate,maxRetryMs:MAX_SEARCH_RETRY_MS,
   inspect:async(item:ExternalPlaylistCandidate):Promise<CheckResult>=>{
    try {
     const remaining=cooldownUntil.current-Date.now();
     if(remaining>0)return {retryAfter:remaining};
     const {response,result}=await request('/demo/playlists/external/check',signal,{ticket:item.ticket});
     if(response.status===429||response.status===503){
      const retryAfter=externalRetryAfter(response.headers.get('retry-after'));
      cooldownUntil.current=Date.now()+retryAfter;
      return {retryAfter};
     }
     return parseExternalCheck(result) as Check;
    }catch{return {status:'unconfirmed'}}
   }
  });
  async function start(){
   const cached=cache.current.get(key);
   // On an explicit retry or expired cache, keep same-query results in view.
   if(cached&&cached.until>Date.now()&&!(snapshot?.key===key&&snapshot.phase==='unavailable')){
    rows=cached.rows.map(row=>row.status==='unconfirmed'?{...row,status:'pending'}:row);expiry=cached.until;
   }else{
    if(cached)rows=cached.rows.map(row=>({...row,status:row.status==='not_music'?'not_music':'pending'}));
    publish('loading');
    const path='/demo/playlists/external/search?'+new URLSearchParams({q:key}).toString();
    let found=false;
    await delay(650,signal);
    for(let attempt=0;attempt<2&&!signal.aborted;attempt++){
     const remaining=searchCooldownUntil.current-Date.now();
     if(remaining>MAX_SEARCH_RETRY_MS)break;
     if(remaining>0)await delay(remaining,signal);
     if(signal.aborted)return;
     try{
      const {response,result}=await request(path,signal);
      if(signal.aborted)return;
      if(response.ok&&Array.isArray(result?.playlists)){
       rows=(parseExternalCandidates(result,origin) as ExternalPlaylistCandidate[]).map(item=>({...item,status:'pending'}));
       expiry=Date.now()+GET_TTL;save(expiry);found=true;break;
      }
      if(response.status!==429&&response.status!==503)break;
      const retry=externalRetryAfter(response.headers.get('retry-after'));
      searchCooldownUntil.current=Date.now()+Math.max(MIN_SEARCH_RETRY_MS,retry);
     }catch{
      if(signal.aborted)return;
      searchCooldownUntil.current=Date.now()+MIN_SEARCH_RETRY_MS;
     }
    }
    if(!found){publish('unavailable');return;}
   }
   if(signal.aborted)return;
   enqueue.current={key,push};
   publish();
   push(rows.filter(r=>r.status==='pending').slice(0,4));
  }
  void start();
  return()=>{enqueue.current=null;controller.abort()};
 },[key,active,retryVersion,resumeVersion]);
 const current=key&&active&&snapshot?.key===key?snapshot:null;
 return {items:visibleExternalPlaylists(current?.rows??[]) as ExternalPlaylistRow[],isLoading:!!key&&active&&(!current||current.phase==='loading'),discoveryError:current?.phase==='unavailable',retryDiscovery:()=>{if(current?.phase==='unavailable')setRetryVersion(v=>v+1)},prioritize:(item:ExternalPlaylistCandidate,priority=false)=>{if(key&&active&&enqueue.current?.key===key)enqueue.current.push([item],priority)}};
}
