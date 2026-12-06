import {foregroundOrderReceipt} from './foregroundOrderReceipt.mjs';
import {useEffect,useRef,useState} from 'react';
import {orderReadinessPhase,orderProcessingPhase} from './karaokeOrderState.mjs';
import {api,origin,isTrackId,type LiveTrack} from './catalog';
import {normalizeJob,validPairId} from './api.mjs';
export type KaraokeNotice={track:LiveTrack;state:'waiting'|'ready'|'failed';requestedAt:number;seen?:boolean;readyAt?:number};
export type KaraokeNotices=Record<string,KaraokeNotice>;
const watched=(entry:KaraokeNotice|undefined):entry is KaraokeNotice=>entry?.state==='waiting'||entry?.state==='failed';
type OrderPhase=Exclude<ReturnType<typeof orderReadinessPhase>,'ready'|null>|Exclude<ReturnType<typeof orderProcessingPhase>,null>;
const PROTOCOL='anyminus.ready.v1';
// One foreground socket for this tab's pending tracks and public release updates.
// Hints never make a track ready. The authenticated status API remains authoritative.
export function useKaraokeWatch(entries:KaraokeNotices,currentTrackId:string|null,getToken:()=>string|null,update:(id:string,state:KaraokeNotice['state'],track?:LiveTrack)=>void,onAppUpdate?:(message:unknown)=>void){
 const latest=useRef({entries,getToken,update,onAppUpdate});latest.current={entries,getToken,update,onAppUpdate};
 const appUpdates=typeof onAppUpdate==='function';
 const key=Object.values(entries).filter(e=>watched(e)&&isTrackId(e.track?.providerTrackId)&&e.track.providerTrackId!==currentTrackId).map(e=>e.track.providerTrackId).sort().slice(0,50).join(',');
 const nextIndex=useRef(0);
 const [phases,setPhases]=useState<Record<string,OrderPhase>>({});
 useEffect(()=>{
  const ids=key?key.split(','):[],allowed=new Set(ids),priority=new Set<string>();
  setPhases(old=>Object.keys(old).some(id=>!allowed.has(id))?Object.fromEntries(Object.entries(old).filter(([id])=>allowed.has(id))):old);
  if(!ids.length&&!appUpdates)return;
  let stopped=false,busy=false,healthy=false,connecting=false,forceAgain=false;let socket:WebSocket|null=null,controller:AbortController|null=null,ticketAbort:AbortController|null=null;
  let last=0,nextConnect=0,reconnectDelay=10000,lastPong=0,lastPing=0,opened=0;
  let timer:number|undefined,followup:number|undefined;
  const foreground=()=>document.visibilityState!=='hidden'&&navigator.onLine!==false;
  function setPhase(id:string,phase:OrderPhase|null){
   if(stopped)return;
   setPhases(old=>{if(phase===null){if(!old[id])return old;const next={...old};delete next[id];return next}return old[id]===phase?old:{...old,[id]:phase}});
  }
  async function check(force=false){
   if(stopped||!foreground())return;
   if(busy){if(force)forceAgain=true;return}
   const pending=ids.map(id=>latest.current.entries[id]).filter(watched);
   for(const id of priority)if(!watched(latest.current.entries[id]))priority.delete(id);
   // A healthy socket is only a hint: it does not guarantee a notification
   // when lyrics become ready. Keep a bounded, fair foreground fallback.
   const interval=pending.some(e=>e.state==='waiting')?10000:60000;
   if(!force&&!priority.size&&Date.now()-last<interval)return;
   if(!pending.length)return;
   busy=true;last=Date.now();
   const c=new AbortController();controller=c;const deadline=window.setTimeout(()=>c.abort(),12000);
   try{
    const selected=pending.filter(e=>priority.has(e.track.providerTrackId)).slice(0,3);
    const count=Math.min(pending.length,3);
    let scanned=0;
    while(scanned<pending.length&&selected.length<count){
     const entry=pending[(nextIndex.current+scanned++)%pending.length];
     if(!selected.includes(entry))selected.push(entry);
    }
    nextIndex.current=(nextIndex.current+scanned)%pending.length;
    for(const entry of selected)priority.delete(entry.track.providerTrackId);
    // One authentication request and up to three concurrent status reads.
    const token=latest.current.getToken()??(await api.auth(c.signal)).accessToken;
    if(stopped||c.signal.aborted||!foreground())return;
    await Promise.all(selected.map(async entry=>{
     const id=entry.track.providerTrackId;
     try{
      const raw=await api.status(id,token,c.signal);const job=normalizeJob(raw);
      if(stopped||c.signal.aborted||!watched(latest.current.entries[id]))return;
      if(job.state==='ready'&&validPairId(job.pairOperationId)){
       const phase=orderReadinessPhase(job,entry.track);
       if(phase&&phase!=='ready'){
        setPhase(id,phase);
        latest.current.update(id,phase==='lyrics_failed'?'failed':'waiting');
        return;
       }
       setPhase(id,null);
       const duration=Number(raw.durationSeconds);
       latest.current.update(id,'ready',{...entry.track,karaokeAvailable:job.karaokeAvailable,karaokeUnavailableReason:job.karaokeUnavailableReason,qualityEditorRevisionId:job.qualityEditorRevisionId,externalLyricsEligible:job.externalLyricsEligible,pairOperationId:job.pairOperationId,readyObserved:true,lyricsFormat:job.lyricsFormat,durationMs:Number.isFinite(duration)&&duration>0?Math.round(duration*1000):entry.track.durationMs});
      }else if(job.state==='queued'||job.state==='running'){setPhase(id,orderProcessingPhase(job));latest.current.update(id,'waiting')}
      else if(job.state==='failed'||(job.state==='none'&&Date.now()-entry.requestedAt>120000)){setPhase(id,null);latest.current.update(id,'failed')}
     }catch(e){if(!stopped&&e instanceof Error&&'status' in e&&e.status===401)api.invalidateAuth()}
    }));
   }catch(e){if(!stopped&&e instanceof Error&&'status' in e&&e.status===401)api.invalidateAuth()}
   finally{
    clearTimeout(deadline);if(controller===c)controller=null;busy=false;
    const again=forceAgain||priority.size>0;forceAgain=false;
    if(again&&!stopped&&foreground())followup=window.setTimeout(()=>void check(true),0);
   }
  }
  function offline(){
   healthy=false;connecting=false;nextConnect=Date.now()+reconnectDelay+Math.floor(Math.random()*2000);reconnectDelay=Math.min(reconnectDelay*2,60000);
   if(socket){const previous=socket;socket=null;try{previous.close()}catch{}}
   if(!stopped)void check();
  }
  async function connect(){
   if(stopped||!foreground()||typeof WebSocket==='undefined'||connecting||socket||Date.now()<nextConnect)return;
   connecting=true;const c=new AbortController();ticketAbort=c;const deadline=window.setTimeout(()=>c.abort(),10000);
   try{
    const token=ids.length?(latest.current.getToken()??(await api.auth(c.signal)).accessToken):undefined;
    const response=await api.readyTicket(ids,token,c.signal,appUpdates);
    if(stopped||c.signal.aborted||!foreground())return;
    if(typeof response?.ticket!=='string'||response.ticket.length>2200||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(response.ticket))throw Error('invalid ticket');
    const url=new URL('/demo/notifications/ws',origin);url.protocol='wss:';
    const ws=new WebSocket(url.toString(),[PROTOCOL,response.ticket]);socket=ws;opened=Date.now();
    ws.onopen=()=>{if(stopped||socket!==ws)return;opened=Date.now();lastPong=Date.now();lastPing=0};
    ws.onmessage=e=>{
     if(stopped||socket!==ws||typeof e.data!=='string'||e.data.length>512)return;
     if(e.data==='pong'){lastPong=Date.now();return}
     let message;try{message=JSON.parse(e.data)}catch{return}
     if(message?.v!==1)return;
     if(message.type==='subscribed'){healthy=true;reconnectDelay=10000;lastPong=Date.now();void check(true);return}
     if(healthy&&message.type==='app.updated'&&appUpdates){latest.current.onAppUpdate?.(message);return}
     if(message.type==='karaoke.ready'&&allowed.has(message.trackId)&&watched(latest.current.entries[message.trackId])){
      priority.add(message.trackId);void check(true);
     }
    };
    ws.onerror=()=>{if(socket===ws)offline()};ws.onclose=()=>{if(socket===ws)offline()};
   }catch{if(!stopped&&ticketAbort===c&&foreground())offline()}
   finally{clearTimeout(deadline);if(ticketAbort===c){ticketAbort=null;connecting=false}}
  }
  function tick(){
   if(stopped||!foreground())return;
   const now=Date.now();
   if(socket){
    if(!healthy&&now-opened>12000)offline();
    else if(healthy&&now-lastPong>70000)offline();
    else if(healthy&&now-lastPing>30000){lastPing=now;try{socket.send('ping')}catch{offline()}}
   }
   void connect();void check();
  }
  const initial=window.setTimeout(tick,750);timer=window.setInterval(tick,5000);
  function suspend(){
   healthy=false;connecting=false;nextConnect=0;
   const pending=ticketAbort;ticketAbort=null;pending?.abort();controller?.abort();
   const old=socket;socket=null;try{old?.close()}catch{}
  }
  function visible(){if(foreground()){tick();void check(true)}else suspend()}
  document.addEventListener('visibilitychange',visible);window.addEventListener('focus',visible);window.addEventListener('online',visible);window.addEventListener('offline',visible);
  return()=>{stopped=true;suspend();clearTimeout(initial);clearTimeout(followup);clearInterval(timer);document.removeEventListener('visibilitychange',visible);window.removeEventListener('focus',visible);window.removeEventListener('online',visible);window.removeEventListener('offline',visible)};
 },[key,appUpdates]);
 return phases;
}

/** Acknowledge only the ready card actually rendered in this foreground tab.
 * The public socket is a hint, never a delivery receipt. Polling may also
 * produce the same verified UI; background clients must not suppress Telegram.
 */
export function useKaraokeDeliveryAck(notice:KaraokeNotice|undefined,token:string|null){
 const id=notice?.track.providerTrackId??null,requestedAt=notice?.requestedAt??null,pair=notice?.track.pairOperationId??null,format=notice?.track.lyricsFormat??null,state=notice?.state??null,available=notice?.track.karaokeAvailable;
 const latest=useRef(notice);latest.current=notice;
 const acknowledged=useRef<string|null>(null);
 useEffect(()=>{
  if(!token||!id||requestedAt===null||!pair||state!=='ready'||format!=='LRC'||available===false)return;
  const key=id+':'+requestedAt+':'+pair;
  if(acknowledged.current===key)return;
  let stopped=false,busy=false,attempts=0,frame=0,frame2=0,timer:number|undefined,controller:AbortController|undefined;
  const native=()=> (window as Window&{Telegram?:{WebApp?:{isActive?:boolean;onEvent?:(event:string,handler:()=>void)=>void;offEvent?:(event:string,handler:()=>void)=>void}}}).Telegram?.WebApp;
  const receipt=()=>foregroundOrderReceipt(latest.current,document.visibilityState==='visible',native()?.isActive);
  const schedule=()=>{if(stopped||busy||attempts>=3||!receipt())return;cancelAnimationFrame(frame);cancelAnimationFrame(frame2);frame=requestAnimationFrame(()=>{frame2=requestAnimationFrame(()=>void send())})};
  async function send(){
   const value=receipt();if(stopped||busy||!value||attempts>=3)return;
   busy=true;attempts++;const c=new AbortController();controller=c;const deadline=window.setTimeout(()=>c.abort(),3500);
   try{const response=await api.readyAcknowledgement(value,token!,c.signal);if(!stopped&&response?.acknowledged===true)acknowledged.current=key}
   catch{/* A failed or unsupported ack leaves the bot fallback eligible. */}
   finally{clearTimeout(deadline);busy=false;if(controller===c)controller=undefined;if(!stopped&&acknowledged.current!==key&&attempts<3){clearTimeout(timer);timer=window.setTimeout(schedule,1500)}}
  }
  function visibility(){if(!receipt()){controller?.abort();cancelAnimationFrame(frame);cancelAnimationFrame(frame2)}else schedule()}
  document.addEventListener('visibilitychange',visibility);window.addEventListener('focus',visibility);
  const webapp=native();try{webapp?.onEvent?.('activated',visibility);webapp?.onEvent?.('deactivated',visibility)}catch{}
  schedule();
  return()=>{stopped=true;controller?.abort();clearTimeout(timer);cancelAnimationFrame(frame);cancelAnimationFrame(frame2);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('focus',visibility);try{webapp?.offEvent?.('activated',visibility);webapp?.offEvent?.('deactivated',visibility)}catch{}};
 },[id,requestedAt,pair,format,state,available,token]);
}
