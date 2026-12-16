import {useEffect,useRef,useState} from 'react';
import {origin} from './catalog';
import {externalRetryAfter,makeExternalCheckQueue,parseExternalCandidates,parseExternalCheck,visibleExternalPlaylists} from './externalPlaylistDiscovery.mjs';

export type ExternalPlaylistCandidate={id:string;title:string;ticket:string;coverUrl?:string;artworkUrl?:string};
export type VerifiedExternalPlaylist=ExternalPlaylistCandidate&{musicCount?:number};
type Check={status:'music'|'not_music'|'unconfirmed';musicCount?:number;coverUrl?:string};
type CheckResult=Check|{retryAfter:number};
export type ExternalPlaylistRow=ExternalPlaylistCandidate&{status:'pending'|Check['status'];musicCount?:number};
type Snapshot={key:string;rows:ExternalPlaylistRow[]};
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
 const timeout=setTimeout(cancel,body?21000:8500);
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
 const cache=useRef(new Map<string,{until:number;rows:ExternalPlaylistRow[]}>());
 const cooldownUntil=useRef(0);
 const enqueue=useRef<{key:string;push:(items:ExternalPlaylistCandidate[],priority?:boolean)=>void}|null>(null);
 useEffect(()=>{
  const update=()=>setActive(!document.hidden);
  document.addEventListener('visibilitychange',update);update();
  return()=>document.removeEventListener('visibilitychange',update);
 },[]);
 useEffect(()=>{
  if(!key||!active||document.hidden)return;
  const controller=new AbortController(),signal=controller.signal;
  let rows:ExternalPlaylistRow[]=[];
  const publish=()=>{
   if(signal.aborted)return;
   setSnapshot({key,rows});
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
   signal,wait:delay,update:onUpdate,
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
  enqueue.current={key,push};
  async function start(){
   const cached=cache.current.get(key);
   if(cached&&cached.until>Date.now()){
    rows=cached.rows;expiry=cached.until;
   }else{
    // While a same-query refresh is in flight, leave its previous cards visible.
    // Cached tickets are memory-only and stale cards cannot newly open after a failed refresh.
    if(cached){rows=cached.rows.map(row=>({...row,status:row.status==='not_music'?'not_music':'pending'}));expiry=cached.until;publish()}
    else setSnapshot(null);
    await delay(650,signal);
    if(signal.aborted)return;
    const search=new URLSearchParams({q:key}).toString();
    try{
     const path='/demo/playlists/external/search?'+search;
     let {response,result}=await request(path,signal);
     if(!cached&&(response.status===429||response.status===503)){
      const retry=externalRetryAfter(response.headers.get('retry-after'));
      if(retry<=5000){await delay(retry,signal);if(signal.aborted)return;({response,result}=await request(path,signal));}
     }
     if(signal.aborted)return;
     if(!response.ok||!Array.isArray(result?.playlists)){publish();return}
     rows=(parseExternalCandidates(result,origin) as ExternalPlaylistCandidate[]).map(item=>({...item,status:'pending'}));
     expiry=Date.now()+GET_TTL;save(expiry);
    }catch{publish();return}
   }
   if(signal.aborted)return;
   publish();
   push(rows.filter(r=>r.status==='pending').slice(0,4));
  }
  void start();
  return()=>{enqueue.current=null;controller.abort()};
 },[key,active]);
 const current=key&&active&&snapshot?.key===key?snapshot:null;
 return {items:visibleExternalPlaylists(current?.rows??[]) as ExternalPlaylistRow[],isLoading:!!key&&active&&!current,prioritize:(item:ExternalPlaylistCandidate,priority=false)=>{if(key&&active&&enqueue.current?.key===key)enqueue.current.push([item],priority)}};
}
