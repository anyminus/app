import {isRadioCursor} from './readyRadio.mjs';
import {t as trUi} from './i18n.mjs';
import {useCallback,useEffect,useRef,useState} from 'react';
import {apiOrigin,createDemoApi,normalizeTracks,normalizeArtistCredits,normalizeJob,ApiError,diagnoseNetworkFailure,providerLyricsHint} from './api.mjs';
import {trackArtworkUrl,artistArtworkUrl,originalArtworkUrl} from './artwork.mjs';
import {matchesArtist} from './model.mjs';
import {fetchWithHomeStartup,homeStartupSeed} from './homeStartup.mjs';
import {readHomeWithReconnect} from './homeReconnect.mjs';
export const origin=apiOrigin(import.meta.env.VITE_DEMO_API_ORIGIN||'https://anyminus-demo-search-dev.demo-search.workers.dev')!;
export const api=createDemoApi(origin,fetchWithHomeStartup);
export const coverFor=(id:string,provided?:string|null)=>trackArtworkUrl(origin,id,provided);
export const artistCoverFor=(id:string)=>artistArtworkUrl(origin,id);
export const originalCoverFor=(id:string,artist=false)=>originalArtworkUrl(origin,id,artist);
export type ArtistCredit={author_id:string;name:string};
export type LiveTrack={readyObserved?:boolean;karaokeAvailable?:boolean;externalLyricsEligible?:boolean;qualityEditorRevisionId?:string;karaokeUnavailableReason?:'lyrics_generation_pending'|'lyrics_quality_review'|'lyrics_quality_blocked';providerLyricsFormat?:'TEXT'|'LRC'|'NONE';lyricsFormat?:'TEXT'|'LRC'|'NONE'|null;providerTrackId:string;title:string;artist:string;artistCredits?:ArtistCredit[];durationMs:number|null;pairOperationId:string|null;metadataUnavailable?:boolean;coverUrl?:string|null};
export async function readReadyKaraokeRecommendations(trackId:string,exclude:string[],signal:AbortSignal,token?:string,cursor?:string|null):Promise<{items:LiveTrack[];nextCursor:string|null}>{
 const payload:unknown=await api.karaokeRecommendations(trackId,exclude,signal,token,cursor);
 const response=payload&&typeof payload==='object'?payload as {schemaVersion?:unknown;nextCursor?:unknown;items?:unknown}:null;
 if(response?.schemaVersion!==1||(response.nextCursor!==null&&!isRadioCursor(response.nextCursor))||!Array.isArray(response.items)||response.items.length>20)throw Error('invalid ready recommendation response');
 const items=(response.items as unknown[]).filter((item):item is Record<string,unknown>=>!!item&&typeof item==='object'&&'karaokeAvailable' in item&&item.karaokeAvailable===true).map(item=>({...item,durationSeconds:typeof item.durationSeconds==='number'?item.durationSeconds:typeof item.durationMs==='number'?item.durationMs/1000:0}));
 return {items:(normalizeTracks({items},true) as LiveTrack[]).filter(item=>item.pairOperationId),nextCursor:typeof response.nextCursor==='string'?response.nextCursor:null};
}
// Fallback is discovery only; accept explicit ready + synced receipts.
export async function readReadyKaraokeFallback(signal:AbortSignal):Promise<LiveTrack[]>{
 const payload=await api.catalog(null,signal,crypto.randomUUID(),100);
 return (normalizeTracks(payload,true) as LiveTrack[]).filter(t=>t.pairOperationId&&t.karaokeAvailable===true&&t.lyricsFormat==='LRC'&&!t.karaokeUnavailableReason);
}
const deferredFormats=new Map<string,{format:'LRC'|'TEXT'|'NONE';expires:number}>();
export async function enrichDeferredSearch(tracks:LiveTrack[],signal:AbortSignal,getToken:()=>string|null|undefined,publish:(id:string,format:'LRC'|'TEXT'|'NONE')=>void,collection=false){
 const candidates=tracks.filter(t=>!t.pairOperationId&&!t.providerLyricsFormat);
 const pending=collection?candidates:candidates.slice(0,15);
 if(!pending.length||signal.aborted)return !signal.aborted;
 // Collections use the route lifetime, not the short search enrichment budget.
 const deadline=collection?signal:AbortSignal.any([signal,AbortSignal.timeout(60000)]);
 let index=0,stopped=false,failures=0;
 const keyFor=(t:LiveTrack)=>t.providerTrackId+':'+t.durationMs;
 const unresolved=pending.filter(t=>{const cached=deferredFormats.get(keyFor(t));if(cached&&cached.expires>Date.now()){publish(t.providerTrackId,cached.format);return false}return true});
 if(!unresolved.length)return !deadline.aborted;
 try{
  const token=getToken()??(await api.auth(deadline)).accessToken;
  if(typeof token!=='string'||!token||deadline.aborted)return false;
  await Promise.all(Array.from({length:Math.min(collection?1:2,unresolved.length)},async()=>{
   while(!deadline.aborted&&!stopped&&index<unresolved.length){
    const t=unresolved[index++]!;
    for(let attempt=0;attempt<(collection?2:1)&&!deadline.aborted;attempt++){
     try{
      const getMetadata=collection?api.lyricsStatus:api.metadata;
      const meta=await getMetadata(t.providerTrackId,token,AbortSignal.any([deadline,AbortSignal.timeout(28000)]));
      if(deadline.aborted)break;
      failures=0;
      if(meta?.providerTrackId!==t.providerTrackId)break;
      const format=providerLyricsHint(meta);
      if(format!=='LRC'&&format!=='TEXT'&&format!=='NONE')break;
      if(deferredFormats.size>=500)deferredFormats.delete(deferredFormats.keys().next().value!);
      deferredFormats.set(keyFor(t),{format,expires:Date.now()+(format==='NONE'?120000:600000)});
      publish(t.providerTrackId,format);
      break;
     }catch(e){
      if(deadline.aborted)break;
      if(e instanceof ApiError&&e.status===429&&collection&&attempt===0&&e.retryAfter<=30000){await delay(Math.max(1000,e.retryAfter),deadline);continue}
      if(e instanceof ApiError&&[401,403,429].includes(e.status))stopped=true;
      else if(collection&&++failures>=3)stopped=true;
      break;
     }
    }
   }
  }));
  return !stopped&&!deadline.aborted;
 }catch{/* Nonblocking: keep unknown, never turn a failed check into absence. */return false;}
}
export function isTrackId(id:unknown):id is string{return typeof id==='string'&&/^\d{1,20}$/.test(id)}
export function useCatalog(query:string|null,artist:string|null=null,authorId?:string,onSearchRequest?:(query:string)=>void,getTelegramToken?:()=>string|null){
 const [items,setItems]=useState<LiveTrack[]>([]),[cursor,setCursor]=useState<string|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(query===null&&artist===null),[retry,setRetry]=useState(0);
 const [artists,setArtists]=useState<ArtistCredit[]>([]);
 const [catalogOnly,setCatalogOnly]=useState(false);
 const [paging,setPaging]=useState(false);
 const ctrl=useRef<AbortController|null>(null);
 // The server hashes this seed against every ready track before pagination.
 // Keep one seed for the current home traversal, never shuffle individual pages.
 const homeSeed=useRef<string|undefined>(undefined);
 const homePageSize=20;
 const seenHomeCursors=useRef(new Set<string>());
 const moreBusy=useRef(false);
 // Public session-only snapshot. Reload still chooses a fresh server shuffle.
 // Retain the same seed, loaded pages and cursor when navigating back briefly.
 const homeSnapshot=useRef<{seed:string;items:LiveTrack[];cursor:string|null;seen:string[];loadedAt:number;pages:number;prefetchStopped:boolean}|null>(null);
 // Follow every catalog cursor automatically and publish matching tracks as each page arrives.
 // No parallel requests, no per-track status calls, and abort immediately on navigation.
 async function loadArtist(signal:AbortSignal){
  let next:string|null=null;const seen=new Set<string>(),ids=new Set<string>();
  do{
   if(signal.aborted)throw signal.reason;
   const page=await boundedRead(local=>api.catalog(next,local,undefined,100,artist??undefined),signal,12000,'/demo/catalog',true);
   if(signal.aborted)throw signal.reason;
   const matches=(normalizeTracks(page,true) as LiveTrack[]).filter(t=>{
    if(!t.pairOperationId||ids.has(t.providerTrackId)||!(authorId&&t.artistCredits?.length?t.artistCredits.some(a=>a.author_id===authorId):matchesArtist(t.artist,artist)))return false;
    ids.add(t.providerTrackId);return true;
   });
   if(authorId){
    const missing=matches.filter(t=>!t.artistCredits?.length);
    const credits=new Map<string,ArtistCredit[]>();
    for(let i=0;i<missing.length;i+=20){
     const batch=missing.slice(i,i+20).map(t=>t.providerTrackId);
     const payload=await boundedRead(local=>api.trackArtists(batch,local),signal,12000,'/demo/track-artists',true);
     if(signal.aborted)throw signal.reason;
     for(const row of Array.isArray(payload?.items)?payload.items:[])if(batch.includes(row?.providerTrackId))credits.set(row.providerTrackId,normalizeArtistCredits(row.artistCredits));
    }
    const verified=matches.map(t=>({...t,artistCredits:t.artistCredits?.length?t.artistCredits:credits.get(t.providerTrackId)})).filter(t=>t.artistCredits?.some(a=>a.author_id===authorId));
    if(verified.length)setItems(old=>[...old,...verified]);
   }else if(matches.length)setItems(old=>[...old,...matches]);
   const candidate=page.nextCursor;
   if(candidate===null||candidate===undefined)break;
   if(typeof candidate!=='string'||!isTrackId(candidate)||seen.has(candidate))throw Error(trUi('Некорректная пагинация каталога'));
   seen.add(candidate);next=candidate;
  }while(true);
 }
 useEffect(()=>{
  const c=new AbortController();ctrl.current=c;moreBusy.current=false;setPaging(false);
  seenHomeCursors.current.clear();setArtists([]);setCatalogOnly(false);setError('');
  const home=query===null&&artist===null;
  const cached=home?homeSnapshot.current:null;
  if(cached&&Date.now()-cached.loadedAt<60000){
   homeSeed.current=cached.seed;seenHomeCursors.current=new Set(cached.seen);
   setItems(cached.items);setCursor(cached.cursor);setLoading(false);
   return()=>{c.abort();ctrl.current?.abort()};
  }
  if(home)homeSnapshot.current=null;
  homeSeed.current=home?(homeStartupSeed(origin)??crypto.randomUUID()):undefined;
  const seed=homeSeed.current;setItems([]);setCursor(null);
  if(artist===null&&query!==null&&query.trim().length<2){setLoading(false);return()=>{c.abort();ctrl.current?.abort()}}
  setLoading(true);
  const t=window.setTimeout(async()=>{
   try{
    if(artist!==null){await loadArtist(c.signal);return}
    if(query!==null)onSearchRequest?.(query);
    const report=(message:string)=>{if(!c.signal.aborted){setLoading(false);setError(trUi(message))}};
    const r=query===null?await readHomeWithReconnect(local=>api.catalog(null,local,seed,homePageSize),{
     signal:c.signal,retryable:e=>transient(e)||(e instanceof ApiError&&e.status===429)||e instanceof TypeError,
     timeoutError:()=>new ApiError(408,0,'/demo/catalog'),offlineError:()=>new ApiError(0,0,'/demo/catalog'),
     onSlow:()=>report('Загрузка занимает больше времени. Проверяем соединение…'),
     onWaiting:e=>report((e instanceof ApiError&&e.networkState==='offline')||(!(e instanceof ApiError)||e.networkState==='unknown')&&navigator.onLine===false?'Похоже, интернет недоступен. Продолжаем попытки…':'Не удалось загрузить каталог. Продолжаем попытки…')
    }):await boundedRead(local=>api.search(query,local,getTelegramToken?.()??undefined),c.signal,12000,'/demo/search',true);
    if(c.signal.aborted)return;
    setError('');
    setCatalogOnly(query!==null&&r.catalogOnly===true);
   const tracks=normalizeTracks(r,query===null,true) as LiveTrack[];
    const next=home&&isTrackId(r.nextCursor)?r.nextCursor:null;
    if(home&&seed)homeSnapshot.current={seed,items:tracks,cursor:next,seen:[],loadedAt:Date.now(),pages:1,prefetchStopped:false};
    setItems(tracks);if(query!==null)setArtists(normalizeArtistCredits(r.artists));setCursor(next);
    if(query!==null&&r.lyricsDeferred===true){
     setLoading(false);
     // Wait for the first paint. The route controller also owns deferred work.
     requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!c.signal.aborted)void enrichDeferredSearch(tracks,c.signal,()=>getTelegramToken?.(),(id,format)=>{
      if(!c.signal.aborted&&ctrl.current===c)setItems(old=>old.map(t=>t.providerTrackId===id&&!t.pairOperationId&&!t.providerLyricsFormat?{...t,providerLyricsFormat:format}:t));
     })}));
    }
   }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:trUi('API недоступен'))}
   finally{if(!c.signal.aborted)setLoading(false)}
  },artist!==null||query===null?0:650);
  return()=>{clearTimeout(t);c.abort();ctrl.current?.abort()};
 },[query,artist,authorId,retry,onSearchRequest,getTelegramToken]);
 const loadMore=useCallback(async(background:boolean)=>{
  const snapshot=homeSnapshot.current;
  if(artist!==null||query!==null||!cursor||loading||moreBusy.current||!snapshot||snapshot.cursor!==cursor||snapshot.seed!==homeSeed.current)return;
  if(background&&(snapshot.pages>=3||snapshot.prefetchStopped))return;
  moreBusy.current=true;setPaging(true);const seed=homeSeed.current;const c=new AbortController();ctrl.current=c;
  if(!background){setLoading(true);setError('')}
  try{
   const r=await boundedRead(local=>api.catalog(cursor,local,seed,homePageSize),c.signal,12000,'/demo/catalog',true);
   if(c.signal.aborted)return;
   const prior=homeSnapshot.current;
   if(!prior||prior.seed!==seed)return;
   const seen=new Set(prior.items.map(t=>t.providerTrackId));
   const merged=[...prior.items,...(normalizeTracks(r,true) as LiveTrack[]).filter(t=>{if(seen.has(t.providerTrackId))return false;seen.add(t.providerTrackId);return true})];
   seenHomeCursors.current.add(cursor);
   const next=isTrackId(r.nextCursor)&&!seenHomeCursors.current.has(r.nextCursor)?r.nextCursor:null;
   homeSnapshot.current={...prior,items:merged,cursor:next,seen:[...seenHomeCursors.current],pages:prior.pages+1};
   setItems(merged);setCursor(next);
  }catch(e){if(!c.signal.aborted){if(background){const prior=homeSnapshot.current;if(prior&&prior.seed===seed)homeSnapshot.current={...prior,prefetchStopped:true}}else setError(e instanceof Error?e.message:trUi('API недоступен'))}}
  finally{if(ctrl.current===c){moreBusy.current=false;if(!c.signal.aborted){setPaging(false);if(!background)setLoading(false)}}}
 },[artist,query,cursor,loading]);
 const more=useCallback(()=>loadMore(false),[loadMore]);
 // After the first page is painted, silently append at most two further pages.
 // Sequential cursors preserve the server's shuffle; no offscreen artwork is fetched.
 useEffect(()=>{
  const snapshot=homeSnapshot.current;
  if(query!==null||artist!==null||loading||error||!cursor||!snapshot||snapshot.cursor!==cursor||snapshot.pages>=3||snapshot.prefetchStopped)return;
  let frame=0,timer=0;
  const cancel=()=>{cancelAnimationFrame(frame);clearTimeout(timer)};
  const schedule=()=>{cancel();if(document.visibilityState==='hidden')return;frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{timer=window.setTimeout(()=>{if(document.visibilityState!=='hidden')void loadMore(true)},120)})})};
  schedule();document.addEventListener('visibilitychange',schedule);
  return()=>{cancel();document.removeEventListener('visibilitychange',schedule)};
 },[query,artist,cursor,loading,error,loadMore]);
 const warmup=!!(query===null&&artist===null&&cursor&&homeSnapshot.current&&homeSnapshot.current.pages<3&&!homeSnapshot.current.prefetchStopped);
 return {items,artists,catalogOnly,cursor,error,loading,paging,warmup,retry:()=>{if(query===null&&artist===null){if(cursor&&homeSnapshot.current){void more();return}homeSnapshot.current=null}setRetry(v=>v+1)},more};
}
function transient(e:unknown){return e instanceof ApiError&&(e.status===0||e.status===408||[500,502,503,504].includes(e.status))}
function delay(ms:number,signal:AbortSignal){return new Promise<void>((resolve,reject)=>{if(signal.aborted){reject(signal.reason);return}const abort=()=>{clearTimeout(timer);reject(signal.reason)};const timer=window.setTimeout(()=>{signal.removeEventListener('abort',abort);resolve()},ms);signal.addEventListener('abort',abort,{once:true})})}
async function retryRead<T>(read:()=>Promise<T>,signal:AbortSignal):Promise<T>{try{return await read()}catch(e){if(signal.aborted||!transient(e))throw e;await delay(700,signal);return read()}}
// A stalled provider metadata response must not consume the entire song-page deadline.
async function boundedRead<T>(read:(signal:AbortSignal)=>Promise<T>,parent:AbortSignal,ms:number,path='/demo/track-metadata',diagnoseTimeout=false):Promise<T>{
 const child=new AbortController();
 const abort=()=>child.abort(parent.reason);
 parent.addEventListener('abort',abort,{once:true});if(parent.aborted)abort();
 const deadline=new ApiError(408,0,path);let timedOut=false;
 const timer=window.setTimeout(()=>{timedOut=true;child.abort(deadline)},ms);
 try{return await read(child.signal)}catch(e){if(parent.aborted)throw parent.reason;if(timedOut&&diagnoseTimeout){const network=await diagnoseNetworkFailure(path,parent);if(network.networkState==='offline')throw network;throw deadline}if(child.signal.aborted)throw child.signal.reason;throw e}
 finally{clearTimeout(timer);parent.removeEventListener('abort',abort)}
}
// Cold direct links use one exact ready-catalog lookup; no page traversal.
async function findCatalogTrack(id:string,signal:AbortSignal):Promise<LiveTrack|undefined>{
 const payload=await boundedRead(local=>retryRead(()=>api.catalogTrack(id,local),local),signal,4000,'/demo/catalog');
 // Accept only the requested, verified track, even during an older server rollout.
 return (normalizeTracks(payload,true) as LiveTrack[]).find(t=>t.providerTrackId===id&&t.pairOperationId&&t.title.trim()&&t.artist.trim());
}
async function providerMetadata(id:string,signal:AbortSignal):Promise<LiveTrack>{
 const auth=await api.auth(signal);
 const raw=await api.metadata(id,auth.accessToken,signal);
 const match=normalizeTracks({items:[{...raw,providerTrackId:id}]})[0] as LiveTrack|undefined;
 if(!match||!match.title.trim()||!match.artist.trim())throw Error(trUi('Метаданные песни недоступны'));
 return match;
}
// Resolve saved IDs together: scan ready catalog pages once, then request only
// the remaining provider metadata. This path never queues karaoke or downloads media.
export async function loadSavedTrackMetadata(ids:string[],parent:AbortSignal,onItems:(items:LiveTrack[])=>void,onFailure:(id:string)=>void,isKnown:(id:string)=>boolean){
 const pending=new Set(ids.filter(id=>isTrackId(id)&&!isKnown(id)));
 if(!pending.size||parent.aborted)return;
 const controller=new AbortController(),signal=controller.signal;
 const abort=()=>controller.abort(parent.reason);
 parent.addEventListener('abort',abort,{once:true});if(parent.aborted)abort();
 const deadline=window.setTimeout(()=>controller.abort(),45000);
 let limited=false;
 const publish=(items:LiveTrack[])=>{
  if(signal.aborted)return;
  const matches=items.filter(t=>pending.has(t.providerTrackId)&&t.title.trim()&&t.artist.trim()&&!t.metadataUnavailable);
  for(const t of matches)pending.delete(t.providerTrackId);
  if(matches.length)onItems(matches);
 };
 try{
  try{
   await boundedRead(async local=>{
    let cursor:string|null=null;const seen=new Set<string>();
    for(let page=0;page<12&&pending.size;page++){
     const raw=await api.catalog(cursor,local);
     if(local.aborted||signal.aborted)return;
     publish(normalizeTracks(raw,true) as LiveTrack[]);
     const next=raw.nextCursor;
     if(!isTrackId(next)||seen.has(next))break;
     seen.add(next);cursor=next;
    }
   },signal,5000,'/demo/catalog');
  }catch(e){if(e instanceof ApiError&&e.status===429)limited=true}
  const missing=[...pending];let index=0;
  async function worker(){
   while(!signal.aborted&&!limited&&index<missing.length){
    const id=missing[index++];
    if(isKnown(id)){pending.delete(id);continue}
    try{
     const track=await retryRead(()=>boundedRead(local=>providerMetadata(id,local),signal,10000),signal);
     publish([track]);
    }catch(e){
     if(e instanceof ApiError&&e.status===429)limited=true;
     if(!signal.aborted&&!parent.aborted&&!limited){pending.delete(id);onFailure(id)}
    }
   }
  }
  await Promise.all(Array.from({length:Math.min(3,missing.length)},()=>worker()));
 }finally{
  clearTimeout(deadline);parent.removeEventListener('abort',abort);
  if(!parent.aborted)for(const id of pending)if(!isKnown(id))onFailure(id);
 }
}
export async function recoverTrackMetadata(id:string,signal:AbortSignal):Promise<LiveTrack>{
 if(!isTrackId(id))throw Error(trUi('Песня не найдена'));
 // Prefer the stored catalog; the provider is a fallback.
 try{const track=await findCatalogTrack(id,signal);if(track)return track}catch(e){if(signal.aborted||e instanceof ApiError&&e.status===429)throw e}
 return providerMetadata(id,signal);
}
export async function lookupTrack(id:string,signal:AbortSignal):Promise<LiveTrack>{
 if(!isTrackId(id))throw Error(trUi('Песня не найдена'));
 let catalogUnavailable=false;
 try{const ready=await findCatalogTrack(id,signal);if(ready)return ready}catch(e){if(signal.aborted||e instanceof ApiError&&e.status===429)throw e;catalogUnavailable=true}
 // Session creation is safe to retry once for a transient gateway failure,
 // but never retry a rate limit or enqueue a karaoke job here.
 const auth=await retryRead(()=>api.auth(signal),signal);
 if(!auth||typeof auth!=='object'||!('accessToken' in auth)||typeof auth.accessToken!=='string')throw Error(trUi('Не удалось авторизоваться'));
 const accessToken=auth.accessToken;
 try{
  const meta=await boundedRead(local=>retryRead(()=>api.metadata(id,accessToken,local),local),signal,6500);
  const track=normalizeTracks({items:[{...meta,providerTrackId:id}]})[0] as LiveTrack|undefined;
  if(track&&track.title.trim()&&track.artist.trim())return track;
  throw Error(trUi('Метаданные песни недоступны'));
 }catch(e){
  if(signal.aborted)throw e;
  if(e instanceof ApiError&&![0,404,408,429,500,502,503,504].includes(e.status))throw e;
  // A verified ready pair can be played even if metadata is missing.
  const raw=await boundedRead(local=>retryRead(()=>api.status(id,accessToken,local),local),signal,6500,'/demo/karaoke/status');
  const job=normalizeJob(raw);
  if(job.state!=='ready'||!job.pairOperationId)throw e;
  let fromCatalog:LiveTrack|undefined;
  if(catalogUnavailable)try{fromCatalog=await findCatalogTrack(id,signal)}catch(cause){if(signal.aborted)throw cause}
  if(signal.aborted)throw signal.reason;
  const duration=Number(raw.durationSeconds);
  return {providerTrackId:id,title:fromCatalog?.title??trUi('Караоке'),artist:fromCatalog?.artist??'',durationMs:fromCatalog?.durationMs??(Number.isFinite(duration)&&duration>0?Math.round(duration*1000):null),pairOperationId:job.pairOperationId,karaokeAvailable:job.karaokeAvailable,externalLyricsEligible:job.externalLyricsEligible??fromCatalog?.externalLyricsEligible,karaokeUnavailableReason:job.karaokeUnavailableReason,qualityEditorRevisionId:job.qualityEditorRevisionId,lyricsFormat:job.lyricsFormat??fromCatalog?.lyricsFormat??job.lyricsFormat,providerLyricsFormat:fromCatalog?.providerLyricsFormat,metadataUnavailable:!fromCatalog,coverUrl:fromCatalog?.coverUrl??null};
 }
}

 // Separate SDK-backed list. Never infer popularity from general search or ready catalog.
 type ArtistPopularResult={name:string|null;artistId:string|null;items:LiveTrack[];cursor:string|null;error:string;loading:boolean};
 const emptyArtist=(name:string|null,loading=false):ArtistPopularResult=>({name,artistId:null,items:[],cursor:null,error:'',loading});
 export function useArtistPopular(name:string|null,authorId?:string){
  const [result,setResult]=useState<ArtistPopularResult>(emptyArtist(null));
  const active=useRef<AbortController|null>(null),busy=useRef(false);
  async function load(c:AbortController,artistName:string,previous:ArtistPopularResult){
   if(c.signal.aborted||busy.current)return;
   busy.current=true;setResult({...previous,error:'',loading:true});
   const deadline=window.setTimeout(()=>{if(active.current===c&&!c.signal.aborted){c.abort();busy.current=false;setResult({...previous,error:trUi('Время ожидания популярных песен истекло'),loading:false})}},20000);
   try{
    const cursor=previous.cursor;
    const payload=await api.artistPopular(artistName,c.signal,previous.artistId??authorId,cursor??undefined,true);
    if(!isTrackId(payload.artistId)||((previous.artistId??authorId)&&(previous.artistId??authorId)!==payload.artistId))throw Error(trUi('Некорректный ответ артиста'));
    const seen=new Set(previous.items.map(t=>t.providerTrackId));
    const preview=payload.preview===true;
    const items=(normalizeTracks(payload,false,!preview) as LiveTrack[]).filter(t=>{if(seen.has(t.providerTrackId))return false;seen.add(t.providerTrackId);return true});
    const next=payload.nextCursor;
    if(next!==undefined&&next!==null&&(typeof next!=='string'||!['20','40','60','80'].includes(next)||Number(next)!==Number(cursor??0)+20))throw Error(trUi('Некорректная пагинация артиста'));
    if(c.signal.aborted||active.current!==c)return;
    const page={name:artistName,artistId:payload.artistId,items:[...previous.items,...items],cursor:typeof next==='string'?next:null,error:'',loading:preview&&items.length>0};
    setResult(page);
    if(!preview||!items.length)return;
    // The ranked rows are already visible. A slow or failed projection must
    // never replace them with a skeleton or restart the provider ranking.
    clearTimeout(deadline);
    try{
     const ids=items.map(t=>t.providerTrackId);
     const status=await api.artistPopularStatus(ids,AbortSignal.any([c.signal,AbortSignal.timeout(10000)]));
     if(c.signal.aborted||active.current!==c)return;
     const byId=new Map<string,Record<string,unknown>>();
     if(!Array.isArray(status.items))throw Error('invalid artist status');
     for(const row of status.items)if(row&&typeof row==='object'&&isTrackId(row.providerTrackId)&&ids.includes(row.providerTrackId)&&!byId.has(row.providerTrackId))byId.set(row.providerTrackId,row);
     const enriched=items.map(item=>{
      const row=byId.get(item.providerTrackId);
      if(!row)return item;
      const raw={...row,providerTrackId:item.providerTrackId,title:item.title,artist:item.artist,artistCredits:item.artistCredits,durationMs:item.durationMs,coverUrl:item.coverUrl,providerLyricsFormat:item.providerLyricsFormat};
      const ready=row.karaokeStatus&&typeof row.karaokeStatus==='object'&&'state' in row.karaokeStatus&&row.karaokeStatus.state==='ready';
      return (normalizeTracks({items:[raw]},false,!!ready)[0] as LiveTrack|undefined)??item;
     });
     setResult({...page,items:[...previous.items,...enriched],loading:false});
    }catch{if(!c.signal.aborted&&active.current===c)setResult({...page,loading:false})}
   }catch(e){
    if(!c.signal.aborted&&active.current===c)setResult({...previous,error:e instanceof ApiError&&[404,501].includes(e.status)?trUi('Популярные песни пока недоступны: требуется обновление API.'):e instanceof Error?e.message:trUi('Не удалось загрузить популярные песни'),loading:false});
   }finally{clearTimeout(deadline);if(active.current===c)busy.current=false}
  }
  useEffect(()=>{
   active.current?.abort();busy.current=false;
   if(name===null){setResult(emptyArtist(null));return}
   const c=new AbortController();active.current=c;setResult(emptyArtist(name,true));
   const timer=window.setTimeout(()=>void load(c,name,emptyArtist(name)),0);
   return()=>{clearTimeout(timer);active.current?.abort();busy.current=false};
  },[name,authorId]);
  const current=result.name===name&&(!authorId||!result.artistId||result.artistId===authorId)?result:emptyArtist(name,name!==null);
  function more(){if(!name||busy.current||current.loading||!current.cursor)return;const c=new AbortController();active.current=c;void load(c,name,current)}
  function retry(){if(!name||busy.current||current.loading)return;const c=new AbortController();active.current=c;void load(c,name,current)}
  return {...current,more,retry};
 }

// Unknown metadata is not a negative receipt. Keep a confirmed positive format
// for the same ready pair; never carry it to a different or deleted pair.
export function mergedStoredLyricsFormat(track:LiveTrack,prior?:LiveTrack):LiveTrack['lyricsFormat']{
 if(track.readyObserved&&!track.pairOperationId)return undefined;
 const same=!!prior?.pairOperationId&&(!track.pairOperationId||track.pairOperationId===prior.pairOperationId);
 // A provider-only update cannot downgrade a confirmed stored LRC for the same pair.
 if(!track.readyObserved&&same&&track.karaokeAvailable!==false&&!track.karaokeUnavailableReason&&prior?.karaokeAvailable===true&&!prior.karaokeUnavailableReason&&prior.lyricsFormat==='LRC')return 'LRC';
 if(track.lyricsFormat==='LRC'||track.lyricsFormat==='TEXT'||track.lyricsFormat==='NONE')return track.lyricsFormat;
 if(same&&(prior?.lyricsFormat==='LRC'||prior?.lyricsFormat==='TEXT'))return prior.lyricsFormat;
 return track.lyricsFormat===null?null:same?prior?.lyricsFormat:undefined;
}
