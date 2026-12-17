import {useEffect,useRef} from 'react';
import {origin} from './catalog';

async function recordOpen(id:string,eventId:string){
 const url=new URL('/demo/playlists/open',origin);
 for(let attempt=0;attempt<2;attempt++){
  try{
   const response=await fetch(url,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',keepalive:true,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({id,eventId}),signal:AbortSignal.timeout(6000)});
   if(response.ok||response.status<500)return;
  }catch{/* Retry only the same opaque event, never create a second open. */}
 }
}
// One event per actual route visit. The ref survives rerenders and StrictMode effect replay.
// A later open after leaving the view gets a new event, even when its tracks are cached.
export function useCollectionOpen(id:string|null,ready:boolean){
 const visit=useRef<{id:string|null;sent:boolean}>({id:null,sent:false});
 useEffect(()=>{
  if(visit.current.id!==id)visit.current={id,sent:false};
  if(!id||!ready||visit.current.sent)return;
  if(typeof crypto.randomUUID!=='function')return;
  visit.current.sent=true;
  void recordOpen(id,crypto.randomUUID());
 },[id,ready]);
}
