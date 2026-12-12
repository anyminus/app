import {useEffect,useRef,useState} from 'react';
import {nextReadyTrack,radioExclusions,RADIO_DELAY_MS,scanReadyRadio} from './readyRadio.mjs';
import type {LiveTrack} from './catalog';

type RadioOptions={
 trackId:string;
 enabled:boolean;
 read:(exclude:string[],signal:AbortSignal,cursor:string|null)=>Promise<{items:LiveTrack[];nextCursor:string|null}>;
 visited:()=>Set<string>;
 canAdvance:()=>boolean;
 open:(track:LiveTrack)=>void;
};
type State={phase:'idle'|'loading'|'empty'|'offline'|'error'|'limit'}|{phase:'next';track:LiveTrack};
type Pending={controller:AbortController;timer?:number};

export function useReadyRadio(options:RadioOptions|null){
 const latest=useRef(options);latest.current=options;
 const pending=useRef<Pending|null>(null);
 const continuation=useRef<{cursor:string;seenCursors:Set<string>;exclude:string[]}|null>(null);
 const [state,setState]=useState<State>({phase:'idle'});
 function cancel(clear=true){
  const job=pending.current;pending.current=null;
  if(job){job.controller.abort();window.clearTimeout(job.timer)}
  if(clear)setState(previous=>previous.phase==='idle'?previous:{phase:'idle'});
 }
 const key=options?.trackId;
 useEffect(()=>{
  if(!key)return;
  continuation.current=null;
  const visibility=()=>{if(document.hidden)cancel()};
  const offline=()=>{const hadWork=!!pending.current;cancel(false);if(hadWork)setState({phase:'offline'})};
  const pagehide=()=>cancel();
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('offline',offline);
  window.addEventListener('pagehide',pagehide);
  window.addEventListener('anyminus:telegram-deactivated',pagehide);
  window.addEventListener('hashchange',pagehide);
  return()=>{cancel(false);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('offline',offline);window.removeEventListener('pagehide',pagehide);window.removeEventListener('anyminus:telegram-deactivated',pagehide);window.removeEventListener('hashchange',pagehide)};
 },[key]);
 function start(automatic:boolean){
  const initial=latest.current;
  if(!initial||!initial.canAdvance()||(automatic&&!initial.enabled))return;
  if(pending.current?.timer!==undefined&&!automatic&&state.phase==='next'){
   const next=nextReadyTrack([state.track],initial.trackId,initial.visited()) as LiveTrack|null;
   cancel();
   if(next&&initial.canAdvance()&&navigator.onLine!==false)initial.open(next);
   return;
  }
  if(pending.current)return;
  if(navigator.onLine===false){setState({phase:'offline'});return}
  const job:Pending={controller:new AbortController()};
  pending.current=job;
  const valid=()=>{
   const cur=latest.current;
   return pending.current===job&&cur?.trackId===initial.trackId&&cur.canAdvance()&&
    navigator.onLine!==false&&(!automatic||cur.enabled)?cur:null;
  };
  setState({phase:'loading'});
  void (async()=>{
   try{
    const signal=AbortSignal.any([job.controller.signal,AbortSignal.timeout(8000)]);
    const saved=continuation.current,exclude=saved?.exclude??radioExclusions(initial.visited(),initial.trackId);
    const result=await scanReadyRadio({current:initial.trackId,visited:initial.visited(),signal,
     startCursor:saved?.cursor??null,seen:saved?.seenCursors,load:(cursor:string|null)=>initial.read(exclude,signal,cursor)});
    const current=valid();
    if(!current){if(pending.current===job)cancel();return}
    const track=result.track as LiveTrack|null;
    continuation.current=result.nextCursor?{cursor:result.nextCursor,seenCursors:result.seenCursors,exclude}:null;
    if(!track){pending.current=null;setState({phase:result.nextCursor?'limit':'empty'});return}
    const move=()=>{
     const live=valid();
     if(!live||!nextReadyTrack([track],live.trackId,live.visited())){if(pending.current===job)cancel();return}
     pending.current=null;live.open(track);
    };
    if(automatic){setState({phase:'next',track});job.timer=window.setTimeout(move,RADIO_DELAY_MS)}
    else move();
   }catch{
    if(pending.current!==job)return;
    pending.current=null;
    setState({phase:navigator.onLine===false?'offline':'error'});
   }
  })();
 }
 return {state,cancel,start};
}
