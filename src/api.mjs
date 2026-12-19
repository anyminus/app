import {uploadWithProgress} from './storyUpload.mjs';
import {t as trUi} from './i18n.mjs';
export function apiOrigin(value){if(typeof value!=='string'||!value.trim())return null;const u=new URL(value);if(u.protocol!=='https:'||u.origin!==value||u.username||u.password)throw new Error(trUi('Укажите точный HTTPS origin без пути'));return u.origin;}
export const MEDIA_PROTOCOL='2';
export const MEDIA_PROTOCOL_HEADER='X-AnyMinus-Media-Protocol';
export class ApiError extends Error{constructor(status,retryAfter=0,path='',networkState='unknown'){super(status===429?trUi('Слишком много запросов (HTTP 429). Повторите через ')+Math.max(1,Math.ceil(retryAfter/1000))+trUi(' сек.'):status===0?trUi(networkState==='offline'?'Похоже, нет подключения к интернету. Проверьте сеть или VPN.':'Не удалось связаться с сервером. Повторите запрос.'):'API HTTP '+status);this.status=status;this.retryAfter=retryAfter;this.path=path;this.networkState=networkState}}
function manifestProbeUrl(){
 if(typeof document==='undefined'||typeof location==='undefined')return null;
 const href=document.querySelector('link[rel="manifest"]')?.getAttribute('href');
 if(!href)return null;
 const url=new URL(href,document.baseURI);
 if(url.origin!==location.origin||url.username||url.password)return null;
 return url.href;
}
// A failed API fetch does not identify CORS or prove that the entire Internet is down.
// Probe an existing independent, same-origin static resource only on failure; never send API credentials.
export function createConnectivityProbe(fetcher=globalThis.fetch,readUrl=manifestProbeUrl,online=()=>globalThis.navigator?.onLine,timeoutMs=2500){
 let pending=null;
 return ()=>{
  if(pending)return pending;
  let url;try{url=readUrl()}catch{}
  if(!url)return Promise.resolve(online()===false?'offline':'unknown');
  const controller=new AbortController();let timer;
  const deadline=new Promise(resolve=>{timer=setTimeout(()=>{controller.abort();resolve('offline')},timeoutMs)});
  const request=Promise.resolve().then(()=>fetcher(url,{method:'HEAD',mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal})).then(response=>response.status>0?'server':'offline',()=> 'offline');
  pending=Promise.race([request,deadline]).finally(()=>{clearTimeout(timer);pending=null});
  return pending;
 };
}
const checkConnectivity=createConnectivityProbe();
/** @param {string} [path] @param {AbortSignal} [signal] @param {()=>Promise<string>} [check] */
export async function diagnoseNetworkFailure(path='',signal=undefined,check=checkConnectivity){
 if(signal?.aborted)throw signal.reason;
 const state=await abortable(check(),signal);
 if(signal?.aborted)throw signal.reason;
 return new ApiError(0,0,path,state);
}
export function retryAfterMs(value,now=Date.now()){if(value===null||value===undefined||!String(value).trim())return 30000;const raw=String(value).trim();if(/^\d+$/.test(raw)){const n=Number(raw)*1000;return Number.isFinite(n)?Math.max(1000,n):30000}const date=Date.parse(raw);return Number.isFinite(date)?Math.max(1000,date-now):30000}
function abortable(promise,signal){if(!signal)return promise;if(signal.aborted)return Promise.reject(signal.reason);return new Promise((resolve,reject)=>{const abort=()=>reject(signal.reason);signal.addEventListener('abort',abort,{once:true});promise.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort))})}

function client(origin,fetcher){
 const base=apiOrigin(origin);if(!base)throw Error(trUi('API origin не настроен'));const cooldowns=new Map();
 return async(path,{query,body,token,signal,method='GET',credentials='omit',headers={},responseType='json',onUploadProgress}={})=>{
 if(signal?.aborted)throw signal.reason;const route=method+' '+path;const remaining=(cooldowns.get(route)??0)-Date.now();if(remaining>0)throw new ApiError(429,remaining,path);cooldowns.delete(route);
 const url=new URL(path,base);for(const [key,value] of Object.entries(query??{}))if(value!==null&&value!==undefined)url.searchParams.set(key,String(value));
 let response;try{const init={method,signal,credentials,cache:'no-store',redirect:'error',headers:{...headers,...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':body instanceof Blob?body.type:'application/json'}:{})},...(body!==undefined?{body:body instanceof Blob?body:JSON.stringify(body)}:{})};response=(path==='/v1/recording-story/upload'||path==='/v1/recording-share/prepare')&&typeof onUploadProgress==='function'?await uploadWithProgress(url.toString(),init,onUploadProgress):await fetcher(url.toString(),init)}catch(e){if(signal?.aborted)throw e;throw await diagnoseNetworkFailure(path,signal);}
 if(!response.ok){const retryHeader=response.headers.get('retry-after');const wait=response.status===429||(response.status===503&&retryHeader!==null)?retryAfterMs(retryHeader):0;if(wait&&response.status===429)cooldowns.set(route,Date.now()+wait);const error=new ApiError(response.status,wait,path);error.lyricsProvenance=response.headers.get('x-anyminus-lyrics-provenance');if(/^\/demo\/catalog\/media\/[0-9a-f-]{36}\/lyrics$/i.test(path)&&response.status===503){try{const data=await response.json();if(['failed','review'].includes(data?.preparationState))error.lyricsPreparationState=data.preparationState}catch{}}if(path==='/demo/catalog/playback'||(/^\/demo\/catalog\/media\/[0-9a-f-]{36}\/lyrics$/i.test(path)&&response.status===409)||path==='/v1/auth/telegram/exchange'||path==='/v1/auth/telegram/start'||path==='/demo/karaoke'||path==='/demo/karaoke/status'||path==='/demo/queue/requeue'||path==='/v1/recording-share/prepare'){try{const data=await response.json();const code=data?.error?.code??data?.error;if(typeof code==='string'&&/^[a-z_]{1,64}$/.test(code))error.apiCode=code}catch{}}throw error}if(response.status===204)return null;if(responseType==='audio')return boundedEditorAudio(response);try{return await response.json()}catch(e){if(signal?.aborted||!(e instanceof TypeError))throw e;throw await diagnoseNetworkFailure(path,signal)}
 };
}
async function boundedEditorAudio(response){
 const limit=30*1024*1024,type=(response.headers.get('content-type')??'').split(';')[0].trim().toLowerCase();
 const raw=response.headers.get('content-length'),declared=raw===null?null:Number(raw);
 if(type!=='audio/mpeg'||(declared!==null&&(!Number.isSafeInteger(declared)||declared<1||declared>limit))||!response.body)throw Error('invalid editor audio');
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit)throw Error('editor audio limit');chunks.push(value)}if(!total||(declared!==null&&total!==declared))throw Error('incomplete editor audio');return new Blob(chunks,{type})}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
}
export function mediaUrl(origin,pairId,role,value){const u=new URL(value,origin);if(!/^[0-9a-f-]{36}$/i.test(pairId)||!['instrumental','vocals','artwork','lyrics'].includes(role)||u.origin!==origin||u.pathname!=='/demo/catalog/media/'+pairId+'/'+role||u.search||u.hash||u.username||u.password)throw Error(trUi('Недопустимый адрес медиа'));return u.toString()}
export function createDemoApi(origin,fetcher=fetch){
 const rawCall=client(origin,fetcher);let session=null,inflight=null;
 // The UI holds a stable alias for the lifetime of one verified account.
 // Only that alias is substituted; old aliases remain blocked after logout.
 let activeTelegram=null,activeAlias=null,renewTelegram=null,telegramExpires=0;const telegramAliases=new Set();
 async function call(path,options={}){
  const supplied=options.token;
  if(!supplied||!telegramAliases.has(supplied))return rawCall(path,options);
  if(supplied!==activeAlias||!activeTelegram||!renewTelegram)throw new ApiError(401,0,path);
  const original=activeTelegram,renew=renewTelegram;
  let token=original;
  if(telegramExpires<=Date.now()){
   token=await abortable(renew(),options.signal);
   if(!token||supplied!==activeAlias||renew!==renewTelegram||token!==activeTelegram)throw new ApiError(401,0,path);
  }
  try{return await rawCall(path,{...options,token})}catch(e){
   if(e.status!==401||options.signal?.aborted||supplied!==activeAlias||renew!==renewTelegram)throw e;
   const next=activeTelegram!==token?activeTelegram:await abortable(renew(),options.signal);
   if(!next||next===token||supplied!==activeAlias||renew!==renewTelegram||next!==activeTelegram)throw e;
   // Authentication failures are rejected before side effects by the worker.
   return rawCall(path,{...options,token:next});
  }
 }

 function auth(signal){if(signal?.aborted)return Promise.reject(signal.reason);if(session&&session.expires>Date.now()+30000)return Promise.resolve(session.value);if(!inflight){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);inflight=call('/demo/auth',{method:'POST',body:{},signal:controller.signal}).then(value=>{if(typeof value?.accessToken!=='string'||!Number.isFinite(value.expiresIn)||value.expiresIn<=0)throw Error(trUi('Некорректный ответ авторизации'));session={value,expires:Date.now()+value.expiresIn*1000};return value}).finally(()=>{clearTimeout(timer);inflight=null})}return abortable(inflight,signal)}

 return {
 /** @param {AbortSignal} [signal] */
 generationStatus:(signal)=>call('/demo/generation-status',{signal}),
 /** @param {string} q @param {AbortSignal} [signal] @param {string} [telegramToken] */
 search:(q,signal,telegramToken=undefined)=>{const text=q.trim();if(text.length<2||text.length>200)throw Error(trUi('Поиск: 2–200 символов'));return call('/demo/search',{query:{q:text,limit:15},token:telegramToken,signal})},
 /** @param {string} name @param {AbortSignal} signal @param {string} [artistId] @param {string} [cursor] @param {boolean} [preview] */
 artistPopular:(name,signal,artistId=undefined,cursor=undefined,preview=false)=>{const text=name.trim();if(!text||text.length>200)throw Error(trUi('Некорректное имя артиста'));if((artistId!==undefined&&!/^\d{1,20}$/.test(artistId))||(cursor!==undefined&&(!/^(20|40|60|80)$/.test(cursor)||!artistId)))throw Error(trUi('Некорректная страница артиста'));return call('/demo/artists/popular',{query:{...(artistId===undefined?{name:text}:{artistId,cursor}),...(preview?{preview:'1'}:{})},signal})},
 /** @param {string[]} ids @param {AbortSignal} signal */
 artistPopularStatus:(ids,signal)=>{if(!ids.length||ids.length>20||new Set(ids).size!==ids.length||ids.some(id=>!/^\d{1,20}$/.test(id)))throw Error(trUi('Некорректные ID песен'));return call('/demo/artists/popular/status',{query:{ids:ids.join(',')},signal})},
 /** @param {string[]} ids @param {AbortSignal} [signal] */
 trackArtists:(ids,signal)=>{if(!ids.length||ids.length>20||ids.some(id=>!/^\d{1,20}$/.test(id)))throw Error(trUi('Некорректные ID песен'));return call('/demo/track-artists',{query:{ids:ids.join(',')},signal})},
 /** @param {string|null} cursor @param {AbortSignal} [signal] @param {string} [seed] @param {number} [limit] @param {string} [artist] */
 catalog:(cursor,signal,seed=undefined,limit=100,artist=undefined)=>call('/demo/catalog',{query:{limit,cursor,seed,artist},signal}),
 /**
  * @param {string} trackId
  * @param {string[]} exclude
  * @param {AbortSignal} signal
  * @param {string} [telegramToken]
  * @param {string|null} [cursor]
  */
 karaokeRecommendations:(trackId,exclude,signal,telegramToken,cursor)=>call('/v1/karaoke/recommendations',{query:{trackId,limit:20,exclude:exclude.length?exclude.join(','):undefined,cursor},token:telegramToken,signal}),
 /** @param {string} id @param {AbortSignal} [signal] */
 catalogTrack:(id,signal)=>{if(!/^\d{1,20}$/.test(id))throw Error(trUi('Некорректные ID песен'));return call('/demo/catalog',{query:{providerTrackId:id},signal})},
 auth,
 /** @param {Array<{playbackId:string,trackId:string,mode:string,kind:string}>} events @param {string} token @param {AbortSignal} [signal] */
 analytics:(events,token,signal)=>call('/v1/analytics/events',{method:'POST',body:{events},token,signal}),
 guestVisit:(installationId,token,signal)=>call('/v1/guest/first-visit',{method:'POST',body:{installationId},token,signal}),
 shortcutAnalytics:(events,token,signal)=>call('/v1/product/shortcuts',{method:'POST',body:{events},token,signal}),
 productConsent:(token,enabled,signal)=>call('/v1/product/consent',{method:enabled===undefined?'GET':'POST',...(enabled===undefined?{}:{body:{enabled}}),token,signal}),
 invalidateAuth:()=>{session=null},
 setTelegramTransport:(alias,token,expires,renew)=>{telegramAliases.add(alias);activeAlias=alias;activeTelegram=token;telegramExpires=expires;renewTelegram=renew},
 clearTelegramTransport:()=>{activeAlias=null;activeTelegram=null;telegramExpires=0;renewTelegram=null},
 telegramDevice:(token,publicKey,signal)=>rawCall('/v1/auth/telegram/device',{method:'POST',body:{publicKey},token,signal}),
 telegramRenew:(proof,signal)=>rawCall('/v1/auth/telegram/renew',{method:'POST',body:proof,signal}),
 telegram:(initData,signal)=>call('/v1/auth/telegram',{method:'POST',body:{initData},signal}),
 /** @param {{requestId:string,placement:string,locale:string,trackId:string|null,navigation?:string}} input @param {string} token @param {AbortSignal} [signal] */
 recordingVideoSharePrepare:(file,query,token,signal,onUploadProgress)=>call('/v1/recording-share/prepare',{method:'POST',query,body:file,token,signal,onUploadProgress}),
 recordingStoryAccess:(token,signal)=>call('/v1/recording-story/access',{token,signal}),
 recordingStoryUpload:(file,token,signal,onUploadProgress)=>call('/v1/recording-story/upload',{method:'POST',body:file,token,signal,onUploadProgress}),
 recordingDownloadUpload:(file,token,signal,onUploadProgress)=>call('/v1/recording-story/download',{method:'POST',body:file,token,signal,onUploadProgress}),
 sharePrepare:(input,token,signal)=>call('/v1/share/prepare',{method:'POST',body:input,token,signal}),
 /** @param {Blob} cover @param {{requestId:string,locale:string,navigation:string}} query @param {string} token @param {AbortSignal} signal */
 shareCollectionPrepare:(cover,query,token,signal)=>call('/v1/share/prepare',{method:'POST',query,body:cover,token,signal}),
 /** @param {string} code @param {'sent'|'failed'|'copied'} kind @param {string} token @param {AbortSignal} [signal] */
 shareResult:(code,kind,token,signal)=>call('/v1/share/result',{method:'POST',body:{code,kind},token,signal}),
 /** @param {string} initData @param {string} token @param {AbortSignal} [signal] */
 shareLaunch:(initData,token,signal)=>call('/v1/share/launch',{method:'POST',body:{initData},token,signal}),
 browserShareLaunch:(referral,token,signal)=>call('/v1/share/browser-launch',{method:'POST',body:{referral},token,signal}),
 /** @param {string} token @param {AbortSignal} [signal] */
 profileAvatar:(token,signal)=>call('/v1/profile/avatar',{token,signal}),
 telegramStart:(challenge,signal,referral=/** @type {string|undefined} */(undefined))=>call('/v1/auth/telegram/start',{method:'POST',body:{challenge,...(referral?{referral}:{})},signal}),
 /** @param {string} token @param {Record<string,unknown>|null} mutation @param {AbortSignal} [signal] */
 accountProfile:(token,mutation,signal)=>call('/v1/profile/account',{method:mutation===null?'GET':'POST',...(mutation===null?{}:{body:mutation}),token,signal}),
 /** @param {string} token @param {{username?:string|null,avatar?:string|null}|null} patch @param {AbortSignal} [signal] */
 profileIdentity:(token,patch,signal)=>{if(!token)throw new ApiError(401,0,'/v1/profile/identity');return call('/v1/profile/identity',{method:patch===null?'GET':'POST',...(patch===null?{}:{body:patch}),token,signal})},
 recordingAudioPreferences:(token,patch,signal)=>call('/v1/profile/recording-audio',{method:patch===null?'GET':'POST',...(patch===null?{}:{body:{patch}}),token,signal}),
 telegramExchange:(code,state,verifier,signal,referral=/** @type {string|undefined} */(undefined))=>call('/v1/auth/telegram/exchange',{method:'POST',body:{code,state,verifier,...(referral?{referral}:{})},signal}),
 /** @param {string} id @param {string} token @param {AbortSignal} [signal] */
 lyricsPreflight:(id,token,signal)=>call('/demo/track-metadata/'+encodeURIComponent(id)+'?lyricsPreflight=1',{token,signal}),
 /** @param {string} id @param {string} token @param {AbortSignal} [signal] */
 lyricsLookup:async(id,token,signal)=>{
  if(!/^\d{1,20}$/u.test(id))throw new Error('Invalid lyric lookup ID');
  const result=await call('/demo/lyrics-lookup/'+encodeURIComponent(id),{token,signal});
  if(result?.providerTrackId!==id)throw new Error('Lyric lookup identity mismatch');
  switch(result.lyricsLookupState){
   case 'candidate_found':return 'candidate_found';
   case 'existing_text':return 'existing_text';
   case 'no_candidate':return 'no_candidate';
   case 'unavailable':return 'unavailable';
   default:throw new Error('Invalid lyric lookup result');
  }
 },
 metadata:(id,token,signal,verifyLyrics=false)=>call('/demo/track-metadata/'+encodeURIComponent(id)+(verifyLyrics?'?verifyLyrics=1':''),{token,signal}),
 /** @param {string} id @param {string} token @param {AbortSignal} [signal] */
 lyricsStatus:(id,token,signal)=>call('/demo/track-metadata/'+encodeURIComponent(id),{query:{lyricsStatus:1},token,signal}),
 lyrics:(id,durationMs,signal,telegramToken)=>call('/demo/lyrics',{query:{id,format:'LRC',durationMs},signal,token:telegramToken}),
 /** @param {string[]} trackIds @param {string|undefined} token @param {AbortSignal} [signal] */
 readyTicket:(trackIds,token,signal,appUpdates=false)=>call('/demo/notifications/ticket',{method:'POST',body:{trackIds,...(appUpdates?{appUpdates:true}:{})},token,signal}),
 /** @param {{trackId:string,requestedAt:number,pairOperationId:string}} receipt @param {string} token @param {AbortSignal} [signal] */
 readyAcknowledgement:(receipt,token,signal)=>call('/demo/notifications/ack',{method:'POST',body:receipt,token,signal}),
 status:(providerTrackId,token,signal)=>call('/demo/karaoke/status',{query:{providerTrackId},token,signal}),
 requeue:(jobId,token,signal)=>{if(!token||!validPairId(jobId))throw Error(trUi('Некорректные метаданные песни'));return call('/demo/queue/requeue',{method:'POST',body:{pairOperationId:jobId},token,signal})},
 statusByOperation:(operationId,token,signal)=>call('/demo/karaoke/status-by-operation',{query:{operationId},token,signal}),
 enqueue:(track,token,signal)=>{if(!token)throw Error(trUi('Требуется сессия'));if(!/^\d{1,20}$/.test(track.providerTrackId)||!Number.isSafeInteger(track.durationMs)||track.durationMs<1000||track.durationMs>900000)throw Error(trUi('Некорректные метаданные песни'));return call('/demo/karaoke',{method:'POST',body:{providerTrackId:track.providerTrackId,title:track.title,artist:track.artist,durationMs:track.durationMs},token,signal})},
 playback:(pairId,providerTrackId,token,signal)=>call('/demo/catalog/playback',{method:'POST',body:{pairOperationId:pairId,providerTrackId,mediaTicket:true},token,signal,credentials:'include',headers:{[MEDIA_PROTOCOL_HEADER]:MEDIA_PROTOCOL}}),
 lyricsReviewAccess:(token,signal)=>call('/v1/lyrics-review/access',{token,signal}),
 lyricsReviewQueue:(scope,cursor,token,signal)=>call('/v1/lyrics-review/queue',{query:{scope,cursor},token,signal}),
 lyricsReviewJobs:(before,beforeId,token,signal)=>call('/v1/lyrics-review/jobs',{query:before&&beforeId?{before,beforeId}:{},token,signal}),
 lyricsReviewPending:(before,beforeId,token,signal)=>call('/v1/lyrics-review/pending',{query:before&&beforeId?{before,beforeId}:{},token,signal}),
 lyricsReviewDetail:(id,token,signal)=>call('/v1/lyrics-review/detail',{query:{id},token,signal}),
 lyricsReviewAudio:(id,token,signal)=>call('/v1/lyrics-review/audio',{query:{id},token,signal,responseType:'audio'}),
 lyricsReviewPrepare:(token,signal)=>call('/v1/lyrics-review/prepare',{method:'POST',token,signal}),
 lyricsReviewDecision:(body,token,signal)=>call('/v1/lyrics-review/decision',{method:'POST',body,token,signal}),
 lyricsQualityReview:(revision,token,signal)=>call('/demo/lyrics-quality/review',{query:{revision},token,signal}),
 lyricsQualityReviewAudio:(revision,token,signal)=>call('/demo/lyrics-quality/media',{query:{revision,role:'vocals'},token,signal,responseType:'audio'}),
 lyricsQualityReviewInstrumental:(revision,token,signal)=>call('/demo/lyrics-quality/media',{query:{revision,role:'instrumental'},token,signal,responseType:'audio'}),
 lyricsQualityDecide:(body,token,signal)=>call('/demo/lyrics-quality/decide',{method:'POST',body,token,signal}),
 lyricsQualityPublishPending:(body,token,signal)=>call('/demo/lyrics-quality/publish-pending',{method:'POST',body,token,signal}),
 lyricsQualityModerate:(body,token,signal)=>call('/demo/lyrics-quality/moderate',{method:'POST',body,token,signal}),
 lyricsQualityEditor:(revision,token,signal)=>call('/demo/lyrics-quality/editor',{query:{revision},token,signal}),
 lyricsQualityEditorAudio:(revision,role,token,signal)=>call('/demo/lyrics-quality/editor-media',{query:{revision,role},token,signal,responseType:'audio'}),
 lyricsQualityMyProposals:(before,beforeId,token,signal)=>call('/demo/lyrics-quality/my-proposals',{query:before&&beforeId?{before,beforeId}:{},token,signal}),
 lyricsQualityPropose:(body,token,signal)=>call('/demo/lyrics-quality/propose',{method:'POST',body,token,signal}),
 lyricsQualityFeedback:(body,token,signal)=>call('/demo/lyrics-quality/feedback',{method:'POST',body,token,signal}),
 lrcRecheckStatus:(body,token,signal)=>call('/demo/lyrics-quality/recheck-result',{method:'POST',body,token,signal}),
 lrcRecheckStart:(body,token,signal)=>call('/demo/lyrics-quality/recheck',{method:'POST',body,token,signal}),
 lrcRecheckSelect:(body,token,signal)=>call('/demo/lyrics-quality/recheck-select',{method:'POST',body,token,signal}),
 karaokeFeedback:(body,token,signal)=>call('/demo/karaoke/feedback',{method:'POST',body,token,signal}),
 /** @param {string} pairId @param {string|undefined} token @param {AbortSignal|undefined} signal @param {string} [mediaTicket] */
 storedLyrics:(pairId,token,signal,mediaTicket=undefined)=>call('/demo/catalog/media/'+encodeURIComponent(pairId)+'/lyrics',{query:{aligned:'1'},token,signal,credentials:'include',headers:mediaTicket?{'X-AnyMinus-Media-Ticket':mediaTicket}:{}}),
 artwork:(id)=>/^\d{1,20}$/.test(id)?origin+'/demo/artwork/'+id:null
 };
}
export function createControlApi(origin,fetcher=fetch){
 const call=client(origin,fetcher);
 return {
 telegram:(initData,key,signal)=>call('/v1/auth/telegram',{method:'POST',body:{initData,bootstrapIdempotencyKey:key},credentials:'include',signal}),
 refresh:(csrf,signal)=>call('/v1/auth/refresh',{method:'POST',headers:{'X-CSRF-Token':csrf},credentials:'include',signal}),
 logout:(csrf,signal)=>call('/v1/auth/logout',{method:'POST',headers:{'X-CSRF-Token':csrf},credentials:'include',signal}),
 search:(q,token,cursor,signal)=>call('/v1/search',{query:{q,cursor,limit:15},token,signal}),
 library:(token,cursor,signal)=>call('/v1/library',{query:{cursor,limit:20},token,signal}),
 add:(track,token,key,signal)=>call('/v1/library',{method:'POST',body:{providerTrackId:track.providerTrackId,...(track.albumId?{albumId:track.albumId}:{})},token,headers:{'Idempotency-Key':key},signal}),
 remove:(id,token,signal)=>call('/v1/library/'+encodeURIComponent(id),{method:'DELETE',token,signal}),
 enqueue:(id,token,key,signal)=>call('/v1/library/'+encodeURIComponent(id)+'/karaoke',{method:'POST',body:{},token,headers:{'Idempotency-Key':key},signal}),
 job:(id,token,signal)=>call('/v1/jobs/'+encodeURIComponent(id),{token,signal}),
 ticket:(id,role,method,token,signal)=>call('/v1/playback-sessions/'+encodeURIComponent(id)+'/media-ticket',{method:'POST',body:{role,method},token,signal})
 };
}
export function validPairId(value){return typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)}
/** @param {unknown} raw */
export function normalizeArtistCredits(raw){const seen=new Set();return Array.isArray(raw)?raw.slice(0,20).flatMap(a=>{if(!a||typeof a.author_id!=='string'||!/^\d{1,20}$/.test(a.author_id)||seen.has(a.author_id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>512)return [];seen.add(a.author_id);return [{author_id:a.author_id,name:a.name}]}):[]}
/** @param {any} t */
export function providerLyricsHint(t){const sync=t.lyrics_info?.has_available_sync_lyrics??t.lyricsSyncAvailable;const plain=t.lyrics_info?.has_available_text_lyrics??t.lyricsTextAvailable;if(sync===true)return 'LRC';if(sync===false&&plain===true)return 'TEXT';if(sync===false&&plain===false)return 'NONE';if(t.providerLyricsFormat==='TEXT'||t.providerLyricsFormat==='LRC'||t.providerLyricsFormat==='NONE')return t.providerLyricsFormat;return undefined}
function lyricsReadinessFlags(value){return {...(validPairId(value?.qualityEditorRevisionId)?{qualityEditorRevisionId:value.qualityEditorRevisionId}:{}),...(typeof value?.externalLyricsEligible==='boolean'?{externalLyricsEligible:value.externalLyricsEligible}:{}),...(['lyrics_generation_pending','lyrics_quality_review','lyrics_quality_blocked'].includes(value?.karaokeUnavailableReason)?{karaokeUnavailableReason:value.karaokeUnavailableReason}:{})}}
export function normalizeTracks(payload,ready=false,observeReadiness=false){if(!payload||!Array.isArray(payload.items))throw Error(trUi('Неверный ответ каталога'));return payload.items.flatMap(t=>{if(!t||typeof t.providerTrackId!=='string'||!/^\d{1,20}$/.test(t.providerTrackId)||typeof t.title!=='string'||typeof t.artist!=='string')return [];const durationMs=ready?Math.round(t.durationSeconds*1000):t.durationMs;const status=t.karaokeStatus;const pair=ready?t.pairOperationId:status?.state==='ready'?status.pairOperationId:null;const storedFormat=!ready&&validPairId(pair)&&status.lyricsFormat!==undefined?status.lyricsFormat:t.lyricsFormat;return [{providerTrackId:t.providerTrackId,title:t.title,artist:t.artist,providerLyricsFormat:providerLyricsHint(t),lyricsFormat:storedFormat==='TEXT'||storedFormat==='LRC'||storedFormat==='NONE'?storedFormat:storedFormat===null?null:undefined,artistCredits:Array.isArray(t.artistCredits)?normalizeArtistCredits(t.artistCredits):undefined,durationMs:Number.isFinite(durationMs)&&durationMs>0?Math.round(durationMs):null,pairOperationId:validPairId(pair)?pair:null,...(typeof (ready?t.karaokeAvailable:status?.karaokeAvailable)==='boolean'?{karaokeAvailable:ready?t.karaokeAvailable:status.karaokeAvailable}:{}),...lyricsReadinessFlags(t),...lyricsReadinessFlags(status),...(ready||observeReadiness?{readyObserved:true}:{}),coverUrl:typeof t.coverUrl==='string'||t.coverUrl===null?t.coverUrl:typeof t.artworkUrl==='string'?t.artworkUrl:undefined}];});}
export function normalizeJob(payload){if(!payload||!['none','queued','running','ready','failed'].includes(payload.state))throw Error(trUi('Неизвестный статус караоке'));return {state:payload.state,...(payload.state==='running'&&payload.processingStarted===true?{processingStarted:true}:{}),...(payload.state==='running'&&payload.stage==='publishing'?{stage:'publishing'}:{}),pairOperationId:typeof payload.pairOperationId==='string'?payload.pairOperationId:null,retryable:payload.retryable===true,...lyricsReadinessFlags(payload),...(payload.state==='ready'&&typeof payload.karaokeAvailable==='boolean'?{karaokeAvailable:payload.karaokeAvailable}:{}),...(payload.state==='ready'&&['pending','failed','unknown'].includes(payload.lyricsPreparationState)?{lyricsPreparationState:payload.lyricsPreparationState}:{}),...(validPairId(payload.jobId)?{jobId:payload.jobId}:{}),...(payload.state==='ready'&&(['TEXT','LRC','NONE'].includes(payload.lyricsFormat)||payload.lyricsFormat===null)?{lyricsFormat:payload.lyricsFormat}:{})};}

// Explicit retry of an existing operation; backend owns ACL and eligibility.
export function canRetryKaraoke(job){return job?.state==='failed'&&(job.retryable===true||validPairId(job.jobId));}
export async function submitKaraoke(api,job,track,token,signal){if(job.state==='failed'&&validPairId(job.jobId))return normalizeJob(await api.requeue(job.jobId,token,signal));if(job.state==='none'||canRetryKaraoke(job))return normalizeJob(await api.enqueue(track,token,signal));return job;}
