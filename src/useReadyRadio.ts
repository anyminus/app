import {useEffect,useRef,useState} from 'react';
import {nextReadyTrack,radioExclusions,RADIO_DELAY_MS,scanReadyRadio} from './readyRadio.mjs';
import {readReadyKaraokeFallback,type LiveTrack} from './catalog';
import {ApiError} from './api.mjs';

type RadioOptions={
 trackId:string;
 enabled:boolean;
 playing:boolean;
 read:(exclude:string[],signal:AbortSignal,cursor:string|null)=>Promise<{items:LiveTrack[];nextCursor:string|null}>;
 visited:()=>Set<string>;
 canAdvance:()=>boolean;
 open:(track:LiveTrack)=>void;
};
type State={phase:'idle'|'loading'|'empty'|'offline'|'error'|'limit'}|{phase:'next';track:LiveTrack};
type Intent='prefetch'|'automatic'|'manual';
type Pending={controller:AbortController;intent:Intent;timer?:number;track?:LiveTrack};

export function useReadyRadio(options:RadioOptions|null){
 const latest=useRef(options);latest.current=options;
 const pending=useRef<Pending|null>(null);
 const prepared=useRef<{track:LiveTrack;expires:number}|null>(null);
 const continuation=useRef<{cursor:string;seenCursors:Set<string>;exclude:string[]}|null>(null);
 const [state,setState]=useState<State>({phase:'idle'});
 function cancel(clear=true){
  const job=pending.current;pending.current=null;prepared.current=null;
  if(job){job.controller.abort();window.clearTimeout(job.timer)}
  if(clear)setState(previous=>previous.phase==='idle'?previous:{phase:'idle'});
 }
 const key=options?.trackId;
 useEffect(()=>{
  if(!key)return;
  continuation.current=null;
  const visibility=()=>{if(document.hidden)cancel()};
  const offline=()=>{const hadWork=!!pending.current&&pending.current.intent!=='prefetch';cancel(false);if(hadWork)setState({phase:'offline'})};
  const pagehide=()=>cancel();
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('offline',offline);
  window.addEventListener('pagehide',pagehide);
  window.addEventListener('anyminus:telegram-deactivated',pagehide);
  window.addEventListener('hashchange',pagehide);
  return()=>{cancel(false);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('offline',offline);window.removeEventListener('pagehide',pagehide);window.removeEventListener('anyminus:telegram-deactivated',pagehide);window.removeEventListener('hashchange',pagehide)};
 },[key]);
 function advance(intent:Intent){
  const initial=latest.current;
  if(!initial||!initial.canAdvance()||(intent!=='manual'&&!initial.enabled))return;
  const existing=pending.current;
  if(existing){
   if(intent==='prefetch')return;
   if(existing.timer!==undefined&&existing.track&&intent==='manual'){
    const next=nextReadyTrack([existing.track],initial.trackId,initial.visited()) as LiveTrack|null;
    cancel();if(next&&initial.canAdvance()&&navigator.onLine!==false)initial.open(next);return;
   }
   if(existing.intent==='prefetch'){existing.intent=intent;setState({phase:'loading'})}
   return;
  }
  if(navigator.onLine===false){if(intent!=='prefetch')setState({phase:'offline'});return}
  const job:Pending={controller:new AbortController(),intent};pending.current=job;
  const valid=()=>{
   const cur=latest.current;
   return pending.current===job&&cur?.trackId===initial.trackId&&cur.canAdvance()&&navigator.onLine!==false&&(job.intent==='manual'||cur.enabled)?cur:null;
  };
  const finish=(track:LiveTrack|null,hasMore=false)=>{
   const current=valid();
   if(!current){if(pending.current===job)cancel();return}
   if(!track){pending.current=null;if(job.intent!=='prefetch')setState({phase:hasMore?'limit':'empty'});return}
   if(job.intent==='prefetch'){prepared.current={track,expires:Date.now()+120000};pending.current=null;return}
   const move=()=>{
    const active=valid();
    if(!active||!nextReadyTrack([track],active.trackId,active.visited())){if(pending.current===job)cancel();return}
    pending.current=null;prepared.current=null;active.open(track);
   };
   if(job.intent==='automatic'){job.track=track;setState({phase:'next',track});job.timer=window.setTimeout(move,RADIO_DELAY_MS)}
   else move();
  };
  if(intent!=='prefetch')setState({phase:'loading'});
  const cached=prepared.current;
  if(cached&&cached.expires>Date.now()&&nextReadyTrack([cached.track],initial.trackId,initial.visited())){finish(cached.track);return}
  prepared.current=null;
  void (async()=>{
   try{
    const signal=AbortSignal.any([job.controller.signal,AbortSignal.timeout(18000)]);
    const saved=continuation.current,exclude=saved?.exclude??radioExclusions(initial.visited(),initial.trackId);
    let result;
    try{
     result=await scanReadyRadio({current:initial.trackId,visited:initial.visited(),signal,
      startCursor:saved?.cursor??null,seen:saved?.seenCursors,load:(cursor:string|null)=>initial.read(exclude,signal,cursor)});
    }catch(e){
     if(!valid()||job.controller.signal.aborted||e instanceof ApiError&&![0,408,500,502,503,504].includes(e.status))throw e;
     const fallback=await readReadyKaraokeFallback(AbortSignal.any([job.controller.signal,AbortSignal.timeout(12000)]));
     finish(nextReadyTrack(fallback,initial.trackId,initial.visited()) as LiveTrack|null);return;
    }
    if(!valid()){if(pending.current===job)cancel();return}
    continuation.current=result.nextCursor?{cursor:result.nextCursor,seenCursors:result.seenCursors,exclude}:null;
    finish(result.track as LiveTrack|null,!!result.nextCursor);
   }catch{
    if(pending.current!==job)return;
    pending.current=null;
    if(job.intent!=='prefetch')setState({phase:navigator.onLine===false?'offline':'error'});
   }
  })();
 }
 useEffect(()=>{
  if(!key||!options?.enabled||!options.playing)return;
  const timer=window.setTimeout(()=>advance('prefetch'),3000);
  return()=>window.clearTimeout(timer);
 },[key,options?.enabled,options?.playing]);
 return {state,cancel,start:(automatic:boolean)=>advance(automatic?'automatic':'manual')};
}
