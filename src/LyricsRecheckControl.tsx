import {lyricsRecheckControlViews} from './interface-templates/registries/LyricsRecheckControl';
import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState} from './design-system';
import {t} from './i18n.mjs';
import {normalizeStoredLyrics} from './lyrics.mjs';

export type RecheckLine={text:string;startMs:number;endMs:number|null};
type Version='original'|'corrected';
type Selection={version:Version;revision:string|null;resultSha:string|null};
type Verification={verdict:'consistent'|'mismatch'|'review';language:string;languageProbability:number;wordCoverage:number;recognizedCoverage:number;matchedLines:number;missingLines:number;medianMs:number|null;p90Ms:number|null;maxMs:number|null};
type Common={selection:Selection;canSelect:boolean;canStart:boolean;verification?:Verification};
type Ready=Common&{state:'ready';resultSha:string;original:RecheckLine[];corrected:RecheckLine[]};
type Status=Ready|(Common&{state:'not_ready'});
type Props={token:string;durationMs:number;status:(token:string,signal:AbortSignal)=>Promise<unknown>;start:(token:string,signal:AbortSignal)=>Promise<unknown>;select:(token:string,revision:string|null,resultSha:string|null,signal:AbortSignal)=>Promise<unknown>;onPreview:(lines:RecheckLine[]|null)=>void;onActive:(lines:RecheckLine[])=>void};
const hash=/^[a-f0-9]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function selection(v:unknown):Selection{
 const s=v as Selection|undefined;
 if(!s||(s.revision!==null&&(typeof s.revision!=='string'||!uuid.test(s.revision)))||(s.version==='original'?s.resultSha!==null:s.version!=='corrected'||typeof s.resultSha!=='string'||!hash.test(s.resultSha)||s.revision===null))throw Error('invalid selection');
 return s;
}
function verificationMetrics(value:unknown,durationMs:number):Verification|undefined{
 if(value===undefined)return undefined;
 if(!value||typeof value!=='object')throw Error('invalid verification metrics');
 const v=value as Verification;
 const bounded=(n:unknown,max:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max;
 if(!['consistent','mismatch','review'].includes(v.verdict)||typeof v.language!=='string'||!/^[a-z]{2,3}$/u.test(v.language)||!bounded(v.languageProbability,1)||!bounded(v.wordCoverage,100)||!bounded(v.recognizedCoverage,100)||!Number.isSafeInteger(v.matchedLines)||!Number.isSafeInteger(v.missingLines)||v.matchedLines<0||v.missingLines<0||v.matchedLines+v.missingLines<1||v.matchedLines+v.missingLines>1000||![v.medianMs,v.p90Ms,v.maxMs].every(n=>n===null||bounded(n,durationMs)))throw Error('invalid verification metrics');
 return v;
}
function normalized(raw:unknown,durationMs:number):Status{
 const v=raw as {state?:unknown;selection?:unknown;canSelect?:unknown;canStart?:unknown;verification?:unknown;resultSha?:unknown;original?:unknown;corrected?:unknown};
 const active=selection(v?.selection);
 if(typeof v.canSelect!=='boolean')throw Error('invalid recheck response');
 const verification=verificationMetrics(v.verification,durationMs);
 if(v.canStart!==undefined&&typeof v.canStart!=='boolean')throw Error('invalid recheck capability');
 const common={selection:active,canSelect:v.canSelect,canStart:v.canStart===undefined?v.state==='not_ready':v.canStart,verification};
 if(v.state==='not_ready')return {...common,state:v.state};
 if(v.state!=='ready'||typeof v.resultSha!=='string'||!hash.test(v.resultSha))throw Error('invalid result');
 const original=normalizeStoredLyrics(v.original,durationMs),corrected=normalizeStoredLyrics(v.corrected,durationMs);
 if(original.state!=='available'||corrected.state!=='available'||!original.lines.length||!corrected.lines.length)throw Error('invalid versions');
 return {...common,state:'ready',resultSha:v.resultSha,original:original.lines,corrected:corrected.lines};
}

function useLyricsRecheckControlController({token,durationMs,status,start,select,onPreview,onActive}:Props){
 const [data,setData]=useState<Status|null>(null),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[queued,setQueued]=useState(false),[preview,setPreview]=useState<Version|null>(null);
 const actions=useRef({status,start,select,onPreview,onActive});actions.current={status,start,select,onPreview,onActive};
 const [denied,setDenied]=useState(false),[statusFailed,setStatusFailed]=useState(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>{
  const c=new AbortController();setData(null);setDenied(false);setStatusFailed(false);
  void actions.current.status(token,AbortSignal.any([c.signal,AbortSignal.timeout(10000)])).then(raw=>{if(!c.signal.aborted)setData(normalized(raw,durationMs))}).catch(cause=>{if(!c.signal.aborted){if([401,403].includes((cause as {status?:number})?.status??0))setDenied(true);else setStatusFailed(true)}});
  return ()=>{c.abort();request.current?.abort();actions.current.onPreview(null)};
 },[token,durationMs]);
 function close(){if(!request.current)setOpen(false)}
 function listen(version:Version){if(data?.state!=='ready')return;actions.current.onPreview(data[version]);setPreview(version);setOpen(false)}
 function clearPreview(){actions.current.onPreview(null);setPreview(null)}
 async function act(action:'start'|'refresh'|'use-original'|'use-corrected'){
  if(request.current||(!data&&action!=='refresh')||denied||(action==='start'&&!data?.canStart))return;
  const c=new AbortController();request.current=c;setBusy(true);setError(false);
  const signal=AbortSignal.any([c.signal,AbortSignal.timeout(15000)]);
  try{
   if(action==='start'){
    const raw=await actions.current.start(token,signal) as {queued?:unknown};
    if(typeof raw?.queued!=='boolean')throw Error('invalid enqueue result');
    if(!c.signal.aborted)setQueued(true);
   }else if(action==='refresh'){
    const raw=await actions.current.status(token,signal);
    if(!c.signal.aborted){setData(normalized(raw,durationMs));setStatusFailed(false)}
   }else if(data?.state==='ready'&&data.canSelect){
    const version=action==='use-original'?'original':'corrected';
    const raw=await actions.current.select(token,data.selection.revision,version==='corrected'?data.resultSha:null,signal) as {selection?:unknown};
    const next=selection(raw?.selection);
    if(next.version!==version||(version==='corrected'&&next.resultSha!==data.resultSha))throw Error('selection not confirmed');
    if(!c.signal.aborted){setData({...data,selection:next});clearPreview();actions.current.onActive(data[version])}
   }
  }catch(cause){
   if(!c.signal.aborted){
    if([401,403].includes((cause as {status?:number})?.status??0)){setOpen(false);setData(null);setDenied(true);clearPreview()}else {setError(true);if(!data)setStatusFailed(true)}
   }
  }finally{if(request.current===c){request.current=null;if(!c.signal.aborted)setBusy(false)}}
 }
 return {data,denied,statusFailed,setOpen,preview,clearPreview,open,close,busy,listen,act,queued,error};
}
export type LyricsRecheckControlViewModel=ReturnType<typeof useLyricsRecheckControlController>;
export function LyricsRecheckControl(props:Parameters<typeof useLyricsRecheckControlController>[0]){
 const templateId=useInterfaceTemplateId();
 const model=useLyricsRecheckControlController(props);
 return resolveInterfaceView(templateId,lyricsRecheckControlViews)(model);
}
