import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState} from './design-system';
import {t} from './i18n.mjs';
import {normalizeStoredLyrics} from './lyrics.mjs';

export type RecheckLine={text:string;startMs:number;endMs:number|null};
type Version='original'|'corrected';
type Selection={version:Version;revision:string|null;resultSha:string|null};
type Ready={state:'ready';resultSha:string;original:RecheckLine[];corrected:RecheckLine[];selection:Selection;canSelect:boolean};
type Status=Ready|{state:'not_ready';selection:Selection;canSelect:boolean};
type Props={token:string;durationMs:number;status:(token:string,signal:AbortSignal)=>Promise<unknown>;start:(token:string,signal:AbortSignal)=>Promise<unknown>;select:(token:string,revision:string|null,resultSha:string|null,signal:AbortSignal)=>Promise<unknown>;onPreview:(lines:RecheckLine[]|null)=>void;onActive:(lines:RecheckLine[])=>void};
const hash=/^[a-f0-9]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function selection(v:unknown):Selection{
 const s=v as Selection|undefined;
 if(!s||(s.revision!==null&&(typeof s.revision!=='string'||!uuid.test(s.revision)))||(s.version==='original'?s.resultSha!==null:s.version!=='corrected'||typeof s.resultSha!=='string'||!hash.test(s.resultSha)||s.revision===null))throw Error('invalid selection');
 return s;
}
function normalized(raw:unknown,durationMs:number):Status{
 const v=raw as {state?:unknown;selection?:unknown;canSelect?:unknown;resultSha?:unknown;original?:unknown;corrected?:unknown};
 const active=selection(v?.selection);
 if(typeof v.canSelect!=='boolean')throw Error('invalid recheck response');
 if(v.state==='not_ready')return {state:v.state,selection:active,canSelect:v.canSelect};
 if(v.state!=='ready'||typeof v.resultSha!=='string'||!hash.test(v.resultSha))throw Error('invalid result');
 const original=normalizeStoredLyrics(v.original,durationMs),corrected=normalizeStoredLyrics(v.corrected,durationMs);
 if(original.state!=='available'||corrected.state!=='available'||!original.lines.length||!corrected.lines.length)throw Error('invalid versions');
 return {state:'ready',selection:active,canSelect:v.canSelect,resultSha:v.resultSha,original:original.lines,corrected:corrected.lines};
}

export function LyricsRecheckControl({token,durationMs,status,start,select,onPreview,onActive}:Props){
 const [data,setData]=useState<Status|null>(null),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[queued,setQueued]=useState(false),[preview,setPreview]=useState<Version|null>(null);
 const actions=useRef({status,start,select,onPreview,onActive});actions.current={status,start,select,onPreview,onActive};
 const request=useRef<AbortController|null>(null);
 useEffect(()=>{
  const c=new AbortController();setData(null);
  void actions.current.status(token,AbortSignal.any([c.signal,AbortSignal.timeout(10000)])).then(raw=>{if(!c.signal.aborted)setData(normalized(raw,durationMs))}).catch(()=>{});
  return ()=>{c.abort();request.current?.abort();actions.current.onPreview(null)};
 },[token,durationMs]);
 function close(){if(!request.current)setOpen(false)}
 function listen(version:Version){if(data?.state!=='ready')return;actions.current.onPreview(data[version]);setPreview(version);setOpen(false)}
 function clearPreview(){actions.current.onPreview(null);setPreview(null)}
 async function act(action:'start'|'refresh'|'use-original'|'use-corrected'){
  if(request.current||!data)return;
  const c=new AbortController();request.current=c;setBusy(true);setError(false);
  const signal=AbortSignal.any([c.signal,AbortSignal.timeout(15000)]);
  try{
   if(action==='start'){
    const raw=await actions.current.start(token,signal) as {queued?:unknown};
    if(typeof raw?.queued!=='boolean')throw Error('invalid enqueue result');
    if(!c.signal.aborted)setQueued(true);
   }else if(action==='refresh'){
    const raw=await actions.current.status(token,signal);
    if(!c.signal.aborted)setData(normalized(raw,durationMs));
   }else if(data.state==='ready'&&data.canSelect){
    const version=action==='use-original'?'original':'corrected';
    const raw=await actions.current.select(token,data.selection.revision,version==='corrected'?data.resultSha:null,signal) as {selection?:unknown};
    const next=selection(raw?.selection);
    if(next.version!==version||(version==='corrected'&&next.resultSha!==data.resultSha))throw Error('selection not confirmed');
    if(!c.signal.aborted){setData({...data,selection:next});clearPreview();actions.current.onActive(data[version])}
   }
  }catch(cause){
   if(!c.signal.aborted){
    if((cause as {status?:number})?.status===403){setOpen(false);setData(null);clearPreview()}else setError(true);
   }
  }finally{if(request.current===c){request.current=null;if(!c.signal.aborted)setBusy(false)}}
 }
 if(!data)return null;
 const label=t('Перепроверить таймкоды');
 return <>
  <button type="button" className="text-button lyrics-quality-action" onClick={()=>setOpen(true)}>{label}</button>
  {preview&&<button type="button" className="text-button lyrics-quality-action" onClick={clearPreview}>{t('Выйти из предпросмотра')}</button>}
  {open&&<BottomSheet label={label} onClose={close}>
   <DialogHeading title={label} closeLabel={t('Закрыть')} onClose={close}/>
   <div className="lyrics-quality-form">
    <p className="metadata">{t('Активно для всех')}: {t(data.selection.version==='corrected'?'Исправленная версия':'Исходная версия')}</p>
    {data.state==='ready'?<>
      <Button type="button" disabled={busy} onClick={()=>listen('original')}>{t('Прослушать исходную')}</Button>
      <Button type="button" disabled={busy} onClick={()=>listen('corrected')}>{t('Прослушать исправленную')}</Button>
      {data.canSelect&&<Button type="button" disabled={busy} onClick={()=>void act(data.selection.version==='corrected'?'use-original':'use-corrected')}>{t(data.selection.version==='corrected'?'Вернуть исходную всем':'Применить исправленную для всех')}</Button>}
    </>:<><p>{t(queued?'Запрос принят. Исходная версия остаётся активной.':'В работе используется текущий текст и уже готовая дорожка голоса.')}</p>
      {!queued&&<Button type="button" disabled={busy} onClick={()=>void act('start')}>{t('Отправить на перепроверку')}</Button>}
    </>}
    {error&&<ErrorState inline>{t('Не удалось обновить таймкоды. Обновите статус и повторите попытку.')}</ErrorState>}
    <Button type="button" disabled={busy} onClick={()=>void act('refresh')}>{t('Обновить статус')}</Button>
   </div>
  </BottomSheet>}
 </>;
}
