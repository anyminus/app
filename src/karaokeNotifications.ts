import {useEffect,useRef} from 'react';
import {api,origin,isTrackId,type LiveTrack} from './catalog';
import {normalizeJob,validPairId} from './api.mjs';
import {setNotificationSocketHealthy,wakeKaraokeStatus} from './notificationSocketState';
export type KaraokeNotice={track:LiveTrack;state:'waiting'|'ready'|'failed';requestedAt:number};
export type KaraokeNotices=Record<string,KaraokeNotice>;
const watched=(entry:KaraokeNotice|undefined):entry is KaraokeNotice=>entry?.state==='waiting'||entry?.state==='failed';
const PROTOCOL='anyminus.ready.v1';
// One foreground socket per app tab for public build events and subscribed track hints.
// Track hints never make a track ready by themselves; authenticated API verification remains authoritative.
export function useKaraokeWatch(entries:KaraokeNotices,currentTrackId:string|null,getToken:()=>string|null,update:(id:string,state:KaraokeNotice['state'],track?:LiveTrack)=>void,onAppUpdate:(event:unknown)=>void,appUpdatesEnabled:boolean){
 const latest=useRef({entries,currentTrackId,getToken,update,onAppUpdate});latest.current={entries,currentTrackId,getToken,update,onAppUpdate};
 const key=Object.values(entries).filter(e=>watched(e)&&isTrackId(e.track?.providerTrackId)).map(e=>e.track.providerTrackId).sort().slice(0,50).join(',');
 const nextIndex=useRef(0);
 useEffect(()=>{
  if(!key&&!appUpdatesEnabled)return;
  const ids=key?key.split(','):[],allowed=new Set(ids),priority=new Set<string>();
  let stopped=false,busy=false,healthy=false,connecting=false;let socket:WebSocket|null=null,controller:AbortController|null=null,ticketAbort:AbortController|null=null;
  let last=0,nextConnect=0,reconnectDelay=10000,lastPong=0,lastPing=0,opened=0;
  let timer:number|undefined,followup:number|undefined;
  const foreground=()=>document.visibilityState!=='hidden'&&navigator.onLine!==false;
  const wakeCurrent=()=>{const id=latest.current.currentTrackId;if(id&&allowed.has(id)&&watched(latest.current.entries[id]))wakeKaraokeStatus(id)};
  async function check(force=false){
   if(stopped||busy||!foreground())return;
   const pending=ids.map(id=>latest.current.entries[id]).filter(watched).filter(e=>e.track.providerTrackId!==latest.current.currentTrackId);
   for(const id of priority)if(!pending.some(e=>e.track.providerTrackId===id))priority.delete(id);
   // Safety watchdog for lost, best-effort track hints; never checks app versions.
   const interval=healthy?120000:!pending.some(e=>e.state==='waiting')?60000:10000;
   if(!force&&!priority.size&&Date.now()-last<interval)return;
   if(!pending.length)return;
   busy=true;last=Date.now();
   try{
    const urgent=pending.filter(e=>priority.has(e.track.providerTrackId));
    const selected=urgent.slice(0,3);
    const count=Math.min(pending.length,3);
    for(let i=0;!urgent.length&&i<count&&selected.length<3;i++){
      const entry=pending[(nextIndex.current+i)%pending.length];
      if(!selected.includes(entry))selected.push(entry);
    }
    nextIndex.current=(nextIndex.current+count)%pending.length;
    for(const entry of selected){
     if(stopped||!foreground())break;
     const id=entry.track.providerTrackId;priority.delete(id);if(id===latest.current.currentTrackId)continue;

     const c=new AbortController();controller=c;const deadline=window.setTimeout(()=>c.abort(),12000);
     try{
      const token=latest.current.getToken()??(await api.auth(c.signal)).accessToken;
      const raw=await api.status(id,token,c.signal);const job=normalizeJob(raw);
      if(stopped||c.signal.aborted||!watched(latest.current.entries[id]))continue;
      if(job.state==='ready'&&validPairId(job.pairOperationId)){
       // Audio readiness is not karaoke readiness for known plain or pending lyrics.
       if(job.lyricsFormat==='TEXT'||job.lyricsFormat===null||(entry.track.providerLyricsFormat==='TEXT'&&job.lyricsFormat!=='LRC')||((entry.track.lyricsFormat==='TEXT'||entry.track.lyricsFormat===null)&&job.lyricsFormat!=='LRC'))continue;
       const duration=Number(raw.durationSeconds);
       latest.current.update(id,'ready',{...entry.track,pairOperationId:job.pairOperationId,readyObserved:true,lyricsFormat:job.lyricsFormat,durationMs:Number.isFinite(duration)&&duration>0?Math.round(duration*1000):entry.track.durationMs});
      }else if(job.state==='queued'||job.state==='running')latest.current.update(id,'waiting');
      else if(job.state==='failed'||(job.state==='none'&&Date.now()-entry.requestedAt>120000))latest.current.update(id,'failed');
     }catch(e){if(!stopped&&e instanceof Error&&'status' in e&&e.status===401)api.invalidateAuth()}
     finally{clearTimeout(deadline)}
    }
   }finally{busy=false;if(priority.size&&!stopped&&foreground())followup=window.setTimeout(()=>void check(true),0)}
  }
  function offline(){
   const wasHealthy=healthy;healthy=false;setNotificationSocketHealthy(false);connecting=false;nextConnect=Date.now()+reconnectDelay+Math.floor(Math.random()*2000);reconnectDelay=Math.min(reconnectDelay*2,60000);
   if(socket){const previous=socket;socket=null;try{previous.close()}catch{}}
   if(!stopped){if(wasHealthy)wakeCurrent();void check()}
  }
  async function connect(){
   if(stopped||!foreground()||typeof WebSocket==='undefined'||connecting||socket||Date.now()<nextConnect)return;
   connecting=true;const c=new AbortController();ticketAbort=c;const deadline=window.setTimeout(()=>c.abort(),10000);
   try{
    const token=ids.length?(latest.current.getToken()??(await api.auth(c.signal)).accessToken):undefined;
    const response=await api.readyTicket(ids,token,c.signal,appUpdatesEnabled);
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
     if(message.type==='subscribed'){healthy=true;setNotificationSocketHealthy(true);reconnectDelay=10000;lastPong=Date.now();for(const id of ids)if(id!==latest.current.currentTrackId&&watched(latest.current.entries[id]))priority.add(id);wakeCurrent();void check(true);return}
     if(message.type==='app.updated'&&healthy&&appUpdatesEnabled){latest.current.onAppUpdate(message);return}
     if((message.type==='karaoke.ready'||message.type==='karaoke.changed')&&healthy&&allowed.has(message.trackId)&&watched(latest.current.entries[message.trackId])){
      if(message.trackId===latest.current.currentTrackId)wakeKaraokeStatus(message.trackId);else{priority.add(message.trackId);void check(true)}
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
  function suspend(){healthy=false;setNotificationSocketHealthy(false);const pending=ticketAbort;ticketAbort=null;pending?.abort();connecting=false;const old=socket;socket=null;try{old?.close()}catch{}controller?.abort();nextConnect=0}
  function visible(){if(foreground())tick();else suspend()}
  document.addEventListener('visibilitychange',visible);window.addEventListener('focus',visible);window.addEventListener('online',visible);window.addEventListener('offline',visible);
  return()=>{stopped=true;suspend();clearTimeout(initial);clearTimeout(followup);clearInterval(timer);document.removeEventListener('visibilitychange',visible);window.removeEventListener('focus',visible);window.removeEventListener('online',visible);window.removeEventListener('offline',visible)};
 },[key,appUpdatesEnabled]);
}
