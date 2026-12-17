import {useEffect,useRef} from 'react';
type Props={ready:boolean;title:string;artist:string;artwork:string|null;playing:boolean;length:number;position:number;speed?:number;play:()=>void;pause:()=>void;seek:(seconds:number)=>void;currentTime:()=>number;isPlaying:()=>boolean;allowOutputLossPause?:()=>boolean;allowInterruptionPause?:()=>boolean;next?:()=>void;previous?:()=>void};
type Registration={current:Props};
const players:Registration[]=[];
function activePlayer(){
 const ready=players.filter(p=>p.current.ready);
 return [...ready].reverse().find(p=>p.current.isPlaying()||p.current.playing)??ready.at(-1);
}
function publish(){
 const p=activePlayer()?.current;
 if(!p||!navigator.mediaSession)return;
 const session=navigator.mediaSession;
 try{session.playbackState=p.isPlaying()?'playing':'paused'}catch{}
 try{if(Number.isFinite(p.length)&&p.length>0){const time=p.currentTime(),rate=p.speed??1;session.setPositionState({duration:p.length,playbackRate:Number.isFinite(rate)&&rate>0?rate:1,position:Math.max(0,Math.min(p.length,Number.isFinite(time)?time:0))})}else session.setPositionState()}catch{}
}
let metadataKey='';
function publishMetadata(){
 const p=activePlayer()?.current;
 if(!p||!navigator.mediaSession||typeof MediaMetadata==='undefined')return;
 const key=JSON.stringify([p.title,p.artist,p.artwork]);
 if(key===metadataKey)return;
 try{navigator.mediaSession.metadata=new MediaMetadata({title:p.title,artist:p.artist,artwork:p.artwork?[{src:p.artwork}]:[]});metadataKey=key}catch{}
}
let refreshTrackActions:(()=>void)|undefined;
function refresh(){publishMetadata();publish();refreshTrackActions?.()}
function defaultOutput(devices:MediaDeviceInfo[]){
 const outputs=devices.filter(d=>d.kind==='audiooutput');
 const group=outputs.find(d=>d.deviceId==='default')?.groupId;
 // The default alias must identify a visible physical output. Opaque lists
 // (including many mobile WebViews) cannot prove a disconnection.
 return group&&outputs.some(d=>d.deviceId!=='default'&&d.deviceId!=='communications'&&d.groupId===group)?group:null;
}
function install(){
 const session=navigator.mediaSession;
 const current=()=>activePlayer()?.current;
 const jump=(direction:number,offset?:number)=>{const p=current();if(!p)return;const amount=typeof offset==='number'&&Number.isFinite(offset)&&offset>0?offset:10;p.seek(p.currentTime()+direction*amount)};
 const handlers:Partial<Record<MediaSessionAction,MediaSessionActionHandler>>={
  play:()=>current()?.play(),
  pause:()=>current()?.pause(),
  stop:()=>{const p=current();if(p){p.pause();p.seek(0)}},
  seekbackward:details=>jump(-1,details.seekOffset),
  seekforward:details=>jump(1,details.seekOffset),
  seekto:details=>{if(typeof details.seekTime==='number'&&Number.isFinite(details.seekTime))current()?.seek(details.seekTime)},
  previoustrack:()=>current()?.previous?.(),
  nexttrack:()=>current()?.next?.()
 };
 const registered:MediaSessionAction[]=[];
 if(session)for(const action of Object.keys(handlers) as MediaSessionAction[]){if(action==='nexttrack'||action==='previoustrack')continue;try{session.setActionHandler(action,handlers[action]!);registered.push(action)}catch{/* Optional platform action. */}}
 let trackActions='';
 refreshTrackActions=()=>{
  const p=current(),key=String(!!p?.next)+String(!!p?.previous);
  if(!session||trackActions===key)return;
  trackActions=key;
  for(const [action,enabled] of [['nexttrack',!!p?.next],['previoustrack',!!p?.previous]] as const)try{session.setActionHandler(action,enabled?handlers[action]!:null)}catch{}
 };
 const audioSession=(navigator as Navigator&{audioSession?:EventTarget&{state?:string}}).audioSession;
 const interruption=()=>{
  const p=current();
  if(audioSession?.state==='interrupted'&&p&&(p.playing||p.isPlaying())&&p.allowInterruptionPause?.()!==false){p.pause();publish()}
 };
 audioSession?.addEventListener?.('statechange',interruption);
 const devices=navigator.mediaDevices;
 let previous:string|null=null,revision=0,disposed=false;
 async function checkOutputs(changed:boolean){
  if(!devices?.enumerateDevices||document.hidden)return;
  const ticket=++revision,owner=activePlayer(),p=owner?.current;
  const wasPlaying=!!p&&(p.playing||p.isPlaying());
  try{
   const list=await devices.enumerateDevices();
   if(disposed||ticket!==revision)return;
   const next=defaultOutput(list),old=previous;previous=next;
   // Ignore input-only changes, newly connected devices, and inaccessible or
   // incomplete output lists. No permission prompts or label heuristics.
   if(!changed||!old||!next||old===next||list.some(d=>d.kind==='audiooutput'&&d.groupId===old))return;
   const target=activePlayer()?.current;
   if(wasPlaying&&owner===activePlayer()&&target&&target.title===p?.title&&target.artist===p?.artist&&(target.playing||target.isPlaying())&&target.allowOutputLossPause?.()!==false){target.pause();publish()}
  }catch{if(ticket===revision)previous=null}
 }
 const deviceChange=()=>void checkOutputs(true);
 const visible=()=>{refresh();void checkOutputs(false)};
 devices?.addEventListener?.('devicechange',deviceChange);
 document.addEventListener('visibilitychange',visible);window.addEventListener('pageshow',visible);
 void checkOutputs(false);
 return()=>{
  disposed=true;revision++;
  audioSession?.removeEventListener?.('statechange',interruption);
  refreshTrackActions=undefined;
  if(session)for(const action of ['nexttrack','previoustrack'] as const)try{session.setActionHandler(action,null)}catch{}
  devices?.removeEventListener?.('devicechange',deviceChange);
  document.removeEventListener('visibilitychange',visible);window.removeEventListener('pageshow',visible);
  if(session){for(const action of registered){try{session.setActionHandler(action,null)}catch{}}try{session.metadata=null;session.playbackState='none';session.setPositionState()}catch{}}
  metadataKey='';
 };
}
let uninstall:(()=>void)|undefined;
export function useSystemMedia(props:Props){
 const latest=useRef(props);latest.current=props;
 useEffect(()=>{
  if(!props.ready)return;
  players.push(latest);
  if(!uninstall)uninstall=install();
  refresh();
  return()=>{
   const index=players.indexOf(latest);if(index>=0)players.splice(index,1);
   if(players.length)refresh();
   else{uninstall?.();uninstall=undefined}
  };
 },[props.ready]);
 const second=Math.floor(props.position);
 useEffect(()=>{refresh()},[props.ready,props.title,props.artist,props.artwork,props.playing,props.length,props.speed,second,!!props.next,!!props.previous]);
}

/** A visible karaoke session owns a screen lock only while needed. */
export function useKaraokeWakeLock(enabled:boolean){
 useEffect(()=>{
  if(!enabled||!navigator.wakeLock?.request)return;
  let held:WakeLockSentinel|null=null,pending=false,disposed=false,suspended=false,epoch=0;
  const eligible=()=>!disposed&&!suspended&&!document.hidden;
  function release(){
   epoch++;
   const lock=held;held=null;
   if(lock)void lock.release().catch(()=>{});
  }
  async function acquire(){
   if(!eligible()||pending||held)return;
   pending=true;
   const ticket=epoch;
   try{
    const lock=await navigator.wakeLock.request('screen');
    if(!eligible()||ticket!==epoch){await lock.release().catch(()=>{});return}
    if(lock.released)return;
    held=lock;
    lock.addEventListener('release',()=>{if(held===lock)held=null},{once:true});
   }catch{/* Unsupported, denied or low battery: ordinary playback continues. */}
   finally{pending=false;if(ticket!==epoch&&eligible())void acquire()}
  }
  const visibility=()=>{if(document.hidden)release();else void acquire()};
  const suspend=()=>{suspended=true;release()};
  const resume=()=>{suspended=false;void acquire()};
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',suspend);window.addEventListener('pageshow',resume);
  window.addEventListener('anyminus:telegram-deactivated',suspend);window.addEventListener('anyminus:telegram-resume',resume);
  void acquire();
  return()=>{
   disposed=true;release();
   document.removeEventListener('visibilitychange',visibility);
   window.removeEventListener('pagehide',suspend);window.removeEventListener('pageshow',resume);
   window.removeEventListener('anyminus:telegram-deactivated',suspend);window.removeEventListener('anyminus:telegram-resume',resume);
  };
 },[enabled]);
}
