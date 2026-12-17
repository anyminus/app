import {api} from './catalog';
type Event={playbackId:string;trackId:string;mode:'original'|'karaoke';kind:'start'|'complete'};
type PendingEvent={event:Event;token:string|null};
const pending:PendingEvent[]=[];
let timer:ReturnType<typeof setTimeout>|undefined,flushing=false,delay=1000;
let tokenProvider:()=>string|null=()=>null;
const karaokeStartListeners=new Set<(trackId:string)=>void>();
export function subscribeKaraokeStarts(listener:(trackId:string)=>void){karaokeStartListeners.add(listener);return()=>{karaokeStartListeners.delete(listener)}}
function notifyKaraokeStarts(events:Event[]){
 const ids=new Set(events.filter(e=>e.mode==='karaoke'&&e.kind==='start').map(e=>e.trackId));
 for(const id of ids)for(const listener of karaokeStartListeners){try{listener(id)}catch{/* optional diagnostic subscribers never affect ingestion */}}
}
export function setAnalyticsTokenProvider(provider:()=>string|null){tokenProvider=provider;return()=>{if(tokenProvider===provider)tokenProvider=()=>null}}
function schedule(ms:number){if(timer!==undefined||flushing||!pending.length)return;timer=setTimeout(()=>{timer=undefined;void flush()},ms)}
async function flush(){
 if(flushing||!pending.length)return;
 flushing=true;
 const captured=pending[0]!.token;
 const batch=pending.slice(0,20).filter((_,i,items)=>items.slice(0,i+1).every(item=>item.token===captured));
 const signal=AbortSignal.timeout(15000);
 try{
  const token=captured??(await api.auth(signal)).accessToken;
  await api.analytics(batch.map(item=>item.event),token,signal);
  pending.splice(0,batch.length);delay=1000;notifyKaraokeStarts(batch.map(item=>item.event));
 }catch(e){
  const status=typeof e==='object'&&e&&'status' in e?Number(e.status):0;
  if(status===400||status===404||(status===401&&captured!==null)){pending.splice(0,batch.length);delay=1000}
  else {if(status===401)api.invalidateAuth();delay=Math.min(60000,Math.max(5000,delay*2,typeof e==='object'&&e&&'retryAfter' in e?Number(e.retryAfter)||0:0))}
 }finally{flushing=false;schedule(delay)}
}
export function enqueuePlaybackEvent(event:Event){if(pending.length>=100)return;pending.push({event,token:tokenProvider()});schedule(1000)}
if(typeof window!=='undefined')window.addEventListener('online',()=>{if(timer!==undefined){clearTimeout(timer);timer=undefined}schedule(1000)});

export type ShortcutKind='status_added'|'status_missed'|'status_unknown'|'status_unsupported'|'offer_shown'|'profile_opened'|'later'|'dismissed'|'add_requested'|'request_error'|'native_failed'|'native_added'|'observed_install'|'observed_reinstall'|'observed_removal';
export type ShortcutPlacement='device'|'exit'|'completion'|'profile';
type ShortcutEvent={eventId:string;kind:ShortcutKind;placement:ShortcutPlacement};
const shortcutPending:ShortcutEvent[]=[];
let shortcutTimer:ReturnType<typeof setTimeout>|undefined,shortcutFlushing=false,shortcutDelay=1000;
function scheduleShortcut(ms:number){if(shortcutTimer!==undefined||shortcutFlushing||!shortcutPending.length)return;shortcutTimer=setTimeout(()=>{shortcutTimer=undefined;void flushShortcuts()},ms)}
async function flushShortcuts(){
 if(shortcutFlushing||!shortcutPending.length)return;
 shortcutFlushing=true;const batch=shortcutPending.slice(0,20);
 try{
  const signal=AbortSignal.timeout(10000),token=tokenProvider()??(await api.auth(signal)).accessToken;
  await api.shortcutAnalytics(batch,token,signal);shortcutPending.splice(0,batch.length);shortcutDelay=1000;
 }catch(e){
  const status=typeof e==='object'&&e&&'status' in e?Number(e.status):0;
  if([400,403,404,405].includes(status)){shortcutPending.splice(0,batch.length);shortcutDelay=1000}
  else {if(status===401)api.invalidateAuth();shortcutDelay=Math.min(60000,Math.max(5000,shortcutDelay*2))}
 }finally{shortcutFlushing=false;scheduleShortcut(shortcutDelay)}
}
export function enqueueShortcutEvent(kind:ShortcutKind,placement:ShortcutPlacement){
 // Production clients only; Storybook and local development never send live measurements.
 if(typeof window==='undefined'||location.hostname!=='anyminus.github.io'||shortcutPending.length>=100)return;
 try{shortcutPending.push({eventId:crypto.randomUUID(),kind,placement});scheduleShortcut(1000)}catch{/* optional telemetry never blocks a user action */}
}
if(typeof window!=='undefined')window.addEventListener('online',()=>{if(shortcutTimer!==undefined){clearTimeout(shortcutTimer);shortcutTimer=undefined}scheduleShortcut(1000)});
