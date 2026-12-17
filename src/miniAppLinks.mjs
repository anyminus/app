import {TELEGRAM_BOT_URL} from './publicLinks.mjs';
import {artistPath,parseRoute} from './model.mjs';
import {decodeRecordingPreset,recordingPresetPath} from './recordingPresetModel.mjs';
import {sharedTrackPath,validateSharedPlayback,validateSharedTime} from './sharedPlayback.mjs';
import {parseTrackedShareStart,plainShareUrl} from './shareReferral.mjs';
import {parseShareNavigation} from './share-navigation.mjs';
const idPattern=/^\d{1,20}$/;
const prefix='am1_';
/** @param {string} payload @returns {string|null} */
export function miniAppRecordingPresetUrl(payload){return decodeRecordingPreset(payload)?TELEGRAM_BOT_URL+'?startapp='+payload:null;}
/** Encode only public navigation data, never a session, user ID or private data. @param {string} path @returns {string|null} */
export function miniAppShareUrl(path){
 const route=parseRoute('#'+path);
 if(route.page==='track'&&idPattern.test(route.id)){
  if(!route.settings&&route.time===undefined)return TELEGRAM_BOT_URL+'?startapp=track_'+route.id;
 }else if(route.page!=='artist'||!route.id.trim()||route.id.length>500)return null;
 const payload=route.page==='track'?['t',route.id,route.settings??null,route.time??null]:['a',route.id,route.author_id??null];
 const encoded=prefix+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(payload)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 if(encoded.length>512)return null;
 return TELEGRAM_BOT_URL+'?startapp='+encoded;
}
/** Convert a public Telegram start parameter to an allowlisted, canonical SPA route. @param {unknown} value @returns {string|null} */
export function miniAppStartPath(value){
 if(typeof value!=='string'||value.length>512||!/^[A-Za-z0-9_-]+$/.test(value))return null;
 const referral=parseTrackedShareStart(value);if(referral)return referral.navigation?miniAppStartPath(referral.navigation):referral.trackId?sharedTrackPath(referral.trackId):'/home';
 const collection=parseShareNavigation(value);
 if(collection?.collectionId)return '/public-playlist/'+collection.collectionId;
 if(collection?.externalCollectionId)return '/collection/external-'+collection.externalCollectionId;
 if(collection?.kind==='playlist')return '/shared-playlist/'+value;
 if(value.startsWith('rp1_'))return decodeRecordingPreset(value)?recordingPresetPath(value):null;
 // Explicit allowlisted public landing marker: navigation only, not a referral or authentication proof.
 if(value==='promo_v1')return '/home';
 if(value==='profile')return '/profile';
 if(value==='lyrics_ab_62663933')return '/track/62663933?lyrics_ab=1';
 const preview=value.match(/^lyrics_ab_62663933_([A-Za-z0-9_-]{32})$/);
 if(preview)return '/track/62663933?lyrics_ab=1&preview_key='+preview[1];
 if(/^track_\d{1,20}$/.test(value))return sharedTrackPath(value.slice(6));
 if(!value.startsWith(prefix))return null;
 try{
  const base=value.slice(prefix.length).replaceAll('-','+').replaceAll('_','/');
  const bytes=Uint8Array.from(atob(base+'='.repeat((4-base.length%4)%4)),c=>c.charCodeAt(0));
  const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!Array.isArray(p))return null;
  if(p[0]==='t'&&p.length===4&&typeof p[1]==='string'&&idPattern.test(p[1])){
   const settings=validateSharedPlayback(p[2]),time=validateSharedTime(p[3]);
   if((p[2]!==null&&!settings)||(p[3]!==null&&time===null))return null;
   return sharedTrackPath(p[1],settings,time);
  }
  if(p[0]==='a'&&p.length===3&&typeof p[1]==='string'&&p[1].trim()&&p[1].length<=500&&(p[2]===null||typeof p[2]==='string'&&idPattern.test(p[2])))return artistPath(p[1],p[2]??undefined);
 }catch{}
 return null;
}

/** @typedef {{initData?:string,platform?:string,isFullscreen?:boolean,openTelegramLink?:(url:string)=>void,openLink?:(url:string)=>void,close?:()=>void,isVersionAtLeast?:(version:string)=>boolean}} NativeNavigation */
/** @returns {NativeNavigation|undefined} */
function nativeNavigation(){
 return typeof window==='undefined'?undefined:/** @type {Window & {Telegram?:{WebApp?:NativeNavigation}}} */(window).Telegram?.WebApp;
}
/** Resolve sharing context independently of account authorization.
 * A late SDK or Telegram launch marker must never be treated as a browser.
 * @param {string} mode @param {string} href @param {NativeNavigation|undefined} native
 * @returns {'mini'|'browser'|'checking'}
 */
export function appShareTarget(mode,href,native=nativeNavigation()){
 try{if(typeof window!=='undefined'&&window.sessionStorage.getItem('anyminus:telegram-mini-context-v1')==='1')return 'mini'}catch{}
 if(mode==='mini'||native?.initData||native?.isFullscreen===true||(native?.platform&&native.platform!=='unknown'))return 'mini';
 try{
  const url=new URL(href),hash=new URLSearchParams(url.hash.slice(1));
  if([url.searchParams,hash].some(p=>p.has('tgWebAppData')||p.has('tgWebAppPlatform')||p.has('tgWebAppStartParam')))return 'mini';
 }catch{}
 return mode==='browser'?'browser':'checking';
}
/** Single public share-link policy. Never fall back to a website URL inside Telegram.
 * @param {string} path @param {string} mode @param {string} href @param {NativeNavigation|undefined} native
 * @returns {string|null}
 */
export function appShareUrl(path,mode,href,native=nativeNavigation()){
 try{
  const route=parseRoute('#'+path);
  const presetPath=path.startsWith('/recording-preset?');
  const payload=presetPath?new URLSearchParams(path.slice(path.indexOf('?')+1)).get('data'):null;
  const preset=payload?decodeRecordingPreset(payload):null;
  if(presetPath?!preset:route.page==='track'?!idPattern.test(route.id):route.page!=='artist'||!route.id.trim())return null;
  const target=appShareTarget(mode,href,native);
  if(target==='mini')return presetPath?(preset?.channel==='production'&&payload?miniAppRecordingPresetUrl(payload):null):miniAppShareUrl(path);
  if(target!=='browser')return null;
  const url=new URL(href);
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
  url.search='';url.hash=path;return url.href;
 }catch{return null}
}

/** External sites must leave the Mini App (including any local recording) alive.
 * Ordinary anchors remain the fallback for browsers, legacy clients and errors.
 * @param {string} url @param {string} mode @param {NativeNavigation|undefined} native
 * @returns {boolean} whether the native request was issued, not whether the site loaded.
 */
export function tryOpenExternalInMiniApp(url,mode,native=nativeNavigation()){
 if(mode!=='mini'||typeof native?.openLink!=='function')return false;
 try{
  const target=new URL(url);
  if(target.protocol!=='https:'||target.username||target.password||/(^|\.)(t\.me|telegram\.me|telegram\.dog)$/i.test(target.hostname))return false;
  native.openLink(target.href);return true;
 }catch{return false}
}
/** Public support entry. No account data or credentials in the link. */
export const supportChatUrl=TELEGRAM_BOT_URL+'?start=support';
/** @param {string} mode @param {NativeNavigation|undefined} native */
export function tryOpenSupportChat(mode,native=nativeNavigation()){
 if(mode!=='mini'||typeof native?.openTelegramLink!=='function')return false;
 try{native.openTelegramLink(supportChatUrl)}catch{return false}
 // Telegram 7.0+ leaves the Mini App open after openTelegramLink.
 // Legacy clients close automatically; never close external web links or share sheets.
 try{if(native.isVersionAtLeast?.('7.0')!==false)native.close?.()}catch{/* Link has already been passed to Telegram. */}
 return true;
}
/** @param {string} mode */
export function openSupportChat(mode){
 if(!tryOpenSupportChat(mode))window.location.assign(supportChatUrl);
}

// Convert a validated canonical Telegram invitation into the current browser application's URL.
// Do not carry credentials, existing query parameters, arbitrary redirects or another host.
/** @param {string} telegramUrl @param {string} mode @param {string} href @param {NativeNavigation|undefined} native */
export function invitationShareUrl(telegramUrl,mode,href,native=nativeNavigation()){
 try{
  const target=appShareTarget(mode,href,native);
  const incoming=new URL(telegramUrl);
  if(incoming.origin!=='https://t.me'||incoming.pathname!==new URL(TELEGRAM_BOT_URL).pathname||incoming.username||incoming.password||incoming.hash||incoming.searchParams.size!==1||!incoming.searchParams.has('startapp'))return null;
  const start=incoming.searchParams.get('startapp')??'';
  const path=start?miniAppStartPath(start):'/home';
  if(!path)return null;
  if(target==='mini')return telegramUrl;
  if(target!=='browser')return null;
  const url=new URL(href);
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
  url.search='';
  if(parseTrackedShareStart(start))url.searchParams.set('ref',start);
  url.hash=path;
  return url.href;
 }catch{return null}
}
/** @param {string} href @returns {string|null} */
export function browserReferralToken(href){
 try{
  const url=new URL(href),refs=url.searchParams.getAll('ref');
  if(refs.length!==1||!parseTrackedShareStart(refs[0]))return null;
  const path=miniAppStartPath(refs[0]);
  return path&&url.hash==='#'+path?refs[0]:null;
 }catch{return null}
}
