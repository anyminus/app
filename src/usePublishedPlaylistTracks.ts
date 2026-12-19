import {useCallback,useEffect,useRef,useState} from 'react';
import {normalizeTracks,validPairId} from './api.mjs';
import {isTrackId,origin,type LiveTrack} from './catalog';
import {publicPlaylistUuid,parsePublishedPlaylists,type PublishedPlaylist} from './publishedPlaylists.mjs';

export type PlaylistCatalogTrack=LiveTrack;
const formats=new Set(['LRC','TEXT','NONE']);
const count=(v:unknown):v is number=>Number.isSafeInteger(v)&&typeof v==='number'&&v>=0&&v<=2000;

/** Normalize privileged flags with the exact same decoder used by regular search. */
export function playlistCatalogTrack(value:unknown,legacyId?:string,legacyReady?:boolean):PlaylistCatalogTrack|null{
 if(!value||typeof value!=='object')return null;
 const row=value as Record<string,unknown>;
 const id=legacyId??row.providerTrackId;
 if(!isTrackId(id)||typeof row.title!=='string'||!row.title.trim()||row.title.length>200||typeof row.artist!=='string'||!row.artist.trim()||row.artist.length>200)return null;
 const status=row.karaokeStatus&&typeof row.karaokeStatus==='object'?row.karaokeStatus as Record<string,unknown>:null;
 const pair=status?.state==='ready'?status.pairOperationId:row.pairOperationId;
 // A source-only preview, or an unverified negative lookup, is not a
 // readiness receipt and must not erase a verified exact-ID cached pair.
 const observed=validPairId(pair)&&(status?.state==='ready'||legacyReady!==false);
 const format=typeof row.providerLyricsFormat==='string'&&formats.has(row.providerLyricsFormat)?row.providerLyricsFormat:undefined;
 const item=normalizeTracks({items:[{
  providerTrackId:id,title:row.title,artist:row.artist,artistCredits:row.artistCredits,
  durationMs:row.durationMs??(typeof row.durationSeconds==='number'?Math.round(row.durationSeconds*1000):undefined),providerLyricsFormat:format,lyrics_info:row.lyrics_info,lyricsSyncAvailable:row.lyricsSyncAvailable,lyricsTextAvailable:row.lyricsTextAvailable,lyricsFormat:observed?(status?.lyricsFormat!==undefined?status.lyricsFormat:row.lyricsFormat):undefined,coverUrl:row.coverUrl,
  externalLyricsEligible:row.externalLyricsEligible??status?.externalLyricsEligible,
  karaokeStatus:observed?{
   state:'ready',pairOperationId:pair,karaokeAvailable:status?.karaokeAvailable??row.karaokeAvailable??(legacyReady===false?false:undefined),
   karaokeUnavailableReason:status?.karaokeUnavailableReason??row.karaokeUnavailableReason,
   externalLyricsEligible:status?.externalLyricsEligible??row.externalLyricsEligible,
   qualityEditorRevisionId:status?.qualityEditorRevisionId??row.qualityEditorRevisionId
  }:undefined,
 }]},false,observed)[0] as LiveTrack|undefined;
 return item??null;
}

type TrackPage={items:PlaylistCatalogTrack[];nextPage:number|null;sourceCount:number;readyCount:number;playlist?:PublishedPlaylist};
export function parsePublishedTrackPage(payload:unknown,page:number,expectedId?:string):TrackPage{
 if(!payload||typeof payload!=='object')throw Error('invalid playlist page');
 const data=payload as Record<string,unknown>,{items,nextPage,sourceCount,readyCount}=data;
 if(data.page!==page||!Array.isArray(items)||items.length>100||!count(sourceCount)||!count(readyCount)||readyCount>sourceCount
   ||!(nextPage===null||nextPage===page+1&&page<19))throw Error('invalid playlist page');
 const rows=items.map(item=>playlistCatalogTrack(item));
 if(rows.some(row=>!row))throw Error('invalid playlist track');
 const playlist=data.playlist===undefined?undefined:parsePublishedPlaylists({playlists:[data.playlist]})[0];
 if(playlist&&expectedId&&playlist.id!==expectedId)throw Error('invalid playlist identity');
 return {items:rows as PlaylistCatalogTrack[],nextPage:nextPage as number|null,sourceCount,readyCount,playlist};
}
type View=TrackPage&{id:string;loading:boolean;error:boolean;page:number;completedAt?:number};
// Bounded, session-only public snapshots; never persist readiness indefinitely.
const COLLECTION_CACHE_MS=120_000,COLLECTION_CACHE_LIMIT=12;
function freshCollection(cache:Map<string,View>,id:string|null){
 const value=id?cache.get(id):undefined;
 return value?.completedAt&&Date.now()-value.completedAt<COLLECTION_CACHE_MS?value:null;
}
export function usePublishedPlaylistTracks(input:string|null){
 const id=publicPlaylistUuid(input);
 const [view,setView]=useState<View|null>(null);
 const [preview,setPreview]=useState<(TrackPage&{id:string})|null>(null);
 const active=useRef<{id:string;controller:AbortController}|null>(null);
 const snapshots=useRef(new Map<string,View>());
 const cached=freshCollection(snapshots.current,id);
 const next=view?.id===id?view:cached;
 const first=preview?.id===id&&!(next&&next.page>=0)?preview:null;
 useEffect(()=>{
  if(!view?.completedAt||view.loading||view.error||view.nextPage!==null)return;
  const entries=snapshots.current;
  entries.delete(view.id);entries.set(view.id,view);
  while(entries.size>COLLECTION_CACHE_LIMIT){const oldest=entries.keys().next().value;if(oldest===undefined)break;entries.delete(oldest);}
 },[view]);
 useEffect(()=>{
  setPreview(null);
  if(!id||freshCollection(snapshots.current,id))return;
  const controller=new AbortController();
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
  const url=new URL('/demo/playlists/public/'+id+'/tracks',origin);
  url.searchParams.set('page','0');url.searchParams.set('preview','1');
  void (async()=>{
   try{
    const response=await fetch(url,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return;
    const payload=await response.json();
    if(payload?.preview!==true)return;
    const result=parsePublishedTrackPage(payload,0,id);
    if(!result.playlist||result.playlist.complete!==true||signal.aborted)return;
    setPreview({...result,id});
   }catch{/* Optional fast preview; ordinary detail remains authoritative. */}
  })();
  return()=>controller.abort();
 },[id]);
 const load=useCallback(async(page:number)=>{
  if(!id||active.current)return;
  const controller=new AbortController(),key={id,controller};
  active.current=key;
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
  setView(old=>old?.id===id?{...old,loading:true,error:false}:{id,items:[],loading:true,error:false,page:-1,nextPage:null,sourceCount:0,readyCount:0});
  try{
   const url=new URL('/demo/playlists/public/'+id+'/tracks',origin);
   url.searchParams.set('page',String(page));
   const response=await fetch(url,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
   if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('unavailable playlist');
   const result=parsePublishedTrackPage(await response.json(),page,id);
   if(active.current!==key||controller.signal.aborted)return;
   setView(old=>{
    const prior=page>0&&old?.id===id?old.items:[];
    const seen=new Set(prior.map(row=>row.providerTrackId));
    const append=result.items.filter(row=>{if(seen.has(row.providerTrackId))return false;seen.add(row.providerTrackId);return true});
    return {...result,id,playlist:result.playlist??(old?.id===id?old.playlist:undefined),items:[...prior,...append],page,loading:false,error:false,...(result.nextPage===null&&prior.length+append.length===result.sourceCount?{completedAt:Date.now()}:{})};
   });
  }catch{if(active.current===key&&!controller.signal.aborted)setView(old=>old?.id===id?{...old,loading:false,error:true}:old);}
  finally{if(active.current===key)active.current=null;}
 },[id]);
 useEffect(()=>{
  const saved=freshCollection(snapshots.current,id);
  setView(saved);
  if(!id||saved)return;
  void load(0);
  return()=>{if(active.current?.id===id){active.current.controller.abort();active.current=null;}};
 },[id,load]);
 // Continue bounded, sequential pagination without requiring another tap.
 // Keep loading true across the gap between completed and next page requests.
 useEffect(()=>{
  if(next&&!next.loading&&!next.error&&next.nextPage!=null)void load(next.nextPage);
 },[next,load]);
 return {view:next,preview:first,loading:!!id&&(!next||next.loading||(!next.error&&next.nextPage!=null)),retry:()=>void load(next&&next.page>=0?(next.nextPage??0):0)};
}
