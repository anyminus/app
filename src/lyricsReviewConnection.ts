import {useEffect,useState} from 'react';
import {ApiError} from './api.mjs';
import {api} from './catalog';
import {readHomeWithReconnect} from './homeReconnect.mjs';

export type ReviewConnection='checking'|'slow'|'offline'|'unreachable'|'session'|'denied'|'unavailable';
export const reviewConnectionCopy:Record<ReviewConnection,string>={
 checking:'Проверяем доступ…',
 slow:'Загрузка занимает больше времени. Проверяем соединение…',
 offline:'Похоже, интернет недоступен. Продолжаем попытки…',
 unreachable:'Нет ответа от сервера. Продолжаем попытки…',
 session:'Сессия истекла. Откройте приложение заново.',
 denied:'Сервер не подтвердил доступ главного администратора.',
 unavailable:'Не удалось проверить доступ. Попробуйте ещё раз.',
};

export function reviewFailure(error:unknown):ReviewConnection{
 if(error instanceof ApiError){
  if(error.status===401)return 'session';
  if(error.status===403)return 'denied';
 }
 return 'unavailable';
}

export function readReviewWithReconnect<T>(read:(signal:AbortSignal)=>Promise<T>,signal:AbortSignal,report:(s:ReviewConnection)=>void){
 return readHomeWithReconnect(read,{
  signal,
  retryable:e=>e instanceof ApiError&&[0,408,429,500,502,503,504].includes(e.status),
  timeoutError:()=>new ApiError(408),
  offlineError:()=>new ApiError(0),
  onSlow:()=>report('slow'),
  onWaiting:e=>report((e instanceof ApiError&&e.networkState==='offline')||(!(e instanceof ApiError)||e.networkState==='unknown')&&navigator.onLine===false?'offline':'unreachable'),
 });
}

// Proof is memory-only, tied to the current session alias and active routes.
// No requests from guests, no persisted rights, and the worker still gates every read.
export function useLyricsReviewAccess(token:string|null){
 const [probe,setProbe]=useState<{token:string;revision:number;state:ReviewConnection|'allowed'}|null>(null);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  if(!token){setProbe(null);return;}
  const c=new AbortController();
  const report=(state:ReviewConnection|'allowed')=>{if(!c.signal.aborted)setProbe({token,revision,state})};
  report('checking');
  void readReviewWithReconnect(signal=>api.lyricsReviewAccess(token,signal),c.signal,report)
   .then(value=>report(value?.owner===true?'allowed':'unavailable'),e=>report(reviewFailure(e)));
  return()=>c.abort();
 },[token,revision]);
 return {state:token&&probe?.token===token&&probe.revision===revision?probe.state:'checking',retry:()=>setRevision(v=>v+1)};
}
