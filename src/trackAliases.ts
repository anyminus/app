import {useEffect,useState} from 'react';
import {origin,isTrackId,type LiveTrack} from './catalog';
import {normalizeTracks} from './api.mjs';

export async function readTrackAliases(ids:string[],signal:AbortSignal){
 const map=new Map<string,LiveTrack>();
 if(!ids.length)return map;
 for(let i=0;i<ids.length;i+=100){
  const batch=[...new Set(ids.slice(i,i+100).filter(isTrackId))];if(!batch.length)continue;
  const url=new URL('/demo/track-aliases/resolve',origin);url.searchParams.set('ids',batch.join(','));
  const r=await fetch(url,{signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('alias unavailable');
  const body=await r.json();
  if(!Array.isArray(body?.items)||body.items.length>batch.length)throw Error('invalid alias response');
  const tracks=normalizeTracks(body,false,true) as LiveTrack[];
  for(const t of tracks)if(t.sourceTrackId&&batch.includes(t.sourceTrackId)&&t.pairOperationId&&t.karaokeAvailable===true&&t.lyricsFormat==='LRC'&&!t.karaokeUnavailableReason)map.set(t.sourceTrackId,t);
 }
 return map;
}
const empty=new Map<string,LiveTrack>();
export function useTrackAliases(key:string){
 const [result,setResult]=useState<{key:string;rows:Map<string,LiveTrack>}|null>(null);
 useEffect(()=>{
  if(!key)return;
  const c=new AbortController();
  const timer=setTimeout(()=>c.abort(),10000);
  void readTrackAliases(key.split(','),c.signal).then(rows=>{if(!c.signal.aborted)setResult({key,rows})}).catch(()=>{if(!c.signal.aborted)setResult({key,rows:empty})}).finally(()=>clearTimeout(timer));
  return()=>{clearTimeout(timer);c.abort()};
 },[key]);
 return result?.key===key?result.rows:empty;
}
export function useDeveloperPreference(account:string|null){
 const [pref,setPref]=useState<{account:string;enabled:boolean}|null>(null);
 const key=account?'anyminus:developer-mode:'+account:null;
 useEffect(()=>{
  if(!account||!key){setPref(null);return}
  let enabled=false;try{enabled=localStorage.getItem(key)==='true'}catch{}
  setPref({account,enabled});
 },[account,key]);
 const set=(enabled:boolean)=>{if(!account||!key)return;setPref({account,enabled});try{localStorage.setItem(key,String(enabled))}catch{}};
 return [!!account&&pref?.account===account&&pref.enabled,set] as const;
}
