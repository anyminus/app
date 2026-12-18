import {miniAppStartPath,browserReferralToken} from './miniAppLinks.mjs';
import {TELEGRAM_BOT_URL} from './publicLinks.mjs';
import {isTrackedShareLaunch,parseTrackedShareStart} from './shareReferral.mjs';
import {t as trUi,telegramAutoLanguage} from './i18n.mjs';
import {useCallback,useEffect,useRef,useState} from 'react';
import {api} from './catalog';
import {ApiError} from './api.mjs';
import {readHomeWithReconnect} from './homeReconnect.mjs';
import {noteMiniLifecycle} from './routeDiagnostics';
import {browserGeneration,browserCleanupPending,beginBrowserLogout,finishBrowserLogout,browserLogoutKey,base64url,telegramSubject,readDevice,saveDevice,deleteDevice,deviceProof,type DeviceMode,type DeviceSession} from './telegramDevice';
type WebApp={initData?:string;platform?:string;isActive?:boolean;ready?:()=>void;expand?:()=>void;disableVerticalSwipes?:()=>void;requestFullscreen?:()=>void;exitFullscreen?:()=>void;isVersionAtLeast?:(version:string)=>boolean;isFullscreen?:boolean;safeAreaInset?:{top?:number;bottom?:number};contentSafeAreaInset?:{top?:number;bottom?:number};onEvent?:(name:string,callback:(payload?:{error?:string})=>void)=>void;offEvent?:(name:string,callback:(payload?:{error?:string})=>void)=>void;openTelegramLink?:(url:string)=>void};
type TelegramWindow=Window & {Telegram?:{WebApp?:WebApp}};
type Session={token:string;expires:number;name:string;photoUrl?:string};
function safeProfilePhoto(value:unknown):string|undefined{if(typeof value!=='string'||value.length>2048)return;try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.hash)return u.href}catch{}}
const webApp=()=> (window as TelegramWindow).Telegram?.WebApp;
// Capture Telegram's signed launch payload before SPA navigation changes the hash. Server verification remains mandatory.
const launchInitData=new URLSearchParams(location.hash.slice(1)).get('tgWebAppData')??new URLSearchParams(location.search).get('tgWebAppData')??'';
const launchStartParam=new URLSearchParams(location.hash.slice(1)).get('tgWebAppStartParam')??new URLSearchParams(location.search).get('tgWebAppStartParam')??'';
const miniInitData=()=>webApp()?.initData||launchInitData;
function routeMiniLaunch(data:string){
 // Public track/artist routing does not authorize any account action.
 if(location.hash.startsWith('#/'))return;
 const start=new URLSearchParams(data).get('start_param')||launchStartParam;
 const path=miniAppStartPath(start);if(path)location.hash='#'+path;
}
// Native platform is a presentation hint, not an authorization signal. Keep
// the last known value through transient SDK gaps and SPA hash navigation.
const launchPlatform=(new URLSearchParams(location.hash.slice(1)).get('tgWebAppPlatform')??new URLSearchParams(location.search).get('tgWebAppPlatform')??'').toLowerCase();
let lastWindowPlatform=launchPlatform==='unknown'?'':launchPlatform,windowPolicyPlatform='',desktopWindowInitialized=false;
function miniWindowPlatform(app=webApp()){
 const platform=app?.platform?.toLowerCase();
 if(platform&&platform!=='unknown')lastWindowPlatform=platform;
 return lastWindowPlatform;
}
function isDesktopPlatform(platform:string){return platform==='tdesktop'||platform==='macos'}
// Normalize the bot profile and menu-button launch modes. A desktop window
// is normalized once per document; user-initiated fullscreen changes remain
// native and are not undone by the activation/recovery path.
function expandMiniApp():boolean{
 const app=webApp();if(!app)return false;
 const platform=miniWindowPlatform(app);
 if(!platform)return false; // do not expand an unclassified native window
 windowPolicyPlatform=platform;
 if(isDesktopPlatform(platform)){
  if(desktopWindowInitialized||typeof app.isFullscreen!=='boolean'||app.isActive===false||document.hidden)return false;
  desktopWindowInitialized=true;
  try{if(app.isFullscreen&&app.isVersionAtLeast?.('8.0')!==false)app.exitFullscreen?.()}catch{/* keep native mode if unsupported */}
  return true;
 }
 // Reserve content-area vertical gestures for scrolling and player controls.
 // Telegram still owns its native header and explicit minimize/close controls.
 try{if(app.isVersionAtLeast?.('7.7')!==false)app.disableVerticalSwipes?.()}catch{/* older clients retain native gestures */}
 try{app.expand?.()}catch{/* native client may already be expanded */}
 try{if(!app.isFullscreen&&app.requestFullscreen&&app.isVersionAtLeast?.('8.0')!==false)app.requestFullscreen()}catch{/* older clients retain their maximum expanded sheet */}
 return false;
}
 type Mode='checking'|'mini'|'browser';
 // The launch context only controls presentation. Permissions always require server verification.
 const MINI_CONTEXT='anyminus:telegram-mini-context-v1';
 let miniSeen=false;
 function historyMiniContext(){try{return history.state?.anyminusNavigation!=null}catch{return false}}
 function miniLaunch(){
  const app=webApp(),params=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
  const detected=!!miniInitData()||app?.isFullscreen===true||Boolean(app?.platform&&app.platform!=='unknown')||[params,query].some(p=>p.has('tgWebAppData')||p.has('tgWebAppPlatform')||p.has('tgWebAppStartParam'))||hasMiniSession();
  // Presentation only; survives reload/logout in this tab, never grants authentication.
  // The navigation snapshot is written only by the Mini App, and survives a tab-local WebView reload even if sessionStorage is unavailable. Neither marker authorizes account actions.
  miniSeen=miniSeen||detected||historyMiniContext();
  try{miniSeen=miniSeen||sessionStorage.getItem(MINI_CONTEXT)==='1';if(miniSeen)sessionStorage.setItem(MINI_CONTEXT,'1')}catch{}
  return miniSeen;
 }
 const SESSION='anyminus:telegram-browser-session-v1';
 const MINI_SESSION='anyminus:telegram-mini-session-v1';
 // A tab-local marker has no bearer, key or user data. It prevents automatic
 // reauthentication on a reload of the same explicitly signed-out launch.
 const MINI_SIGNED_OUT='anyminus:telegram-mini-signed-out-v1';
 let signedOutMemory:string|null=null;
 function markMiniSignedOut(data:string){signedOutMemory=launchSignature(data)??'';try{sessionStorage.setItem(MINI_SIGNED_OUT,signedOutMemory)}catch{}try{history.replaceState({...history.state,anyminusMiniSignedOut:true},'')}catch{}}
 function clearMiniSignedOut(){signedOutMemory=null;try{sessionStorage.removeItem(MINI_SIGNED_OUT)}catch{}try{const state={...history.state};delete state.anyminusMiniSignedOut;history.replaceState(state,'')}catch{}}
 function isMiniSignedOut(data:string){let saved=signedOutMemory;try{saved=sessionStorage.getItem(MINI_SIGNED_OUT)??saved}catch{}if(saved!==null)return !data||saved===(launchSignature(data)??'');try{return history.state?.anyminusMiniSignedOut===true}catch{return false}}
 type ViewportSnapshot={full:boolean;top:number;contentTop:number;bottom:number;contentBottom:number};
 let viewportSnapshot:ViewportSnapshot|null=null;
 function readViewportSnapshot():ViewportSnapshot|null{try{const v=history.state?.anyminusTelegramViewport;return v&&typeof v.full==='boolean'&&['top','contentTop','bottom','contentBottom'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k])&&v[k]>=0&&v[k]<=200)?v:null}catch{return null}}
 export function miniPresentationState(){return {anyminusTelegramViewport:viewportSnapshot??readViewportSnapshot(),anyminusTelegramLanguage:telegramAutoLanguage(),anyminusMiniSignedOut:isMiniSignedOut(miniInitData())}}

 const MINI_REENTRY_MS=5*60_000;
 const DEVICE_EVENT='anyminus:telegram-browser-device-event-v1';
 type DeviceEvent='request'|'ready'|'logout';
 // This is only a same-origin wakeup signal. Never broadcast a bearer, private key, renewal token or user data.
 function signalDevice(event:DeviceEvent){try{localStorage.setItem(DEVICE_EVENT,JSON.stringify({event,nonce:crypto.randomUUID()}))}catch{}}
 function parseDeviceEvent(value:string|null):DeviceEvent|null{try{const x=JSON.parse(value||'null');return x?.event==='request'||x?.event==='ready'||x?.event==='logout'?x.event:null}catch{return null}}
 // Session storage is tab-scoped and survives reload, not a permanent login.
 // Never persist the raw Telegram signed launch payload or extend token lifetime.
 function forgetMiniSession(){try{sessionStorage.removeItem(MINI_SESSION)}catch{}}
 function launchSignature(data:string){const hash=new URLSearchParams(data).get('hash');return typeof hash==='string'&&hash.length>0&&hash.length<=256?hash:null}
 function saveMiniSession(next:Session,data:string,knownSignature?:string){const signature=launchSignature(data)||knownSignature;if(!signature)return;try{sessionStorage.setItem(MINI_SESSION,JSON.stringify({session:next,signature}))}catch{}}
 function restoreMiniSession(data:string):Session|null{
  try{
   const saved=JSON.parse(sessionStorage.getItem(MINI_SESSION)||'null'),x=saved?.session;
   const signature=launchSignature(data);
   // A different launch must be verified independently, even for the same user.
   if(x&&typeof saved.signature==='string'&&saved.signature.length>0&&saved.signature.length<=256&&(!data||signature===saved.signature)&&typeof x.token==='string'&&x.token.length>0&&x.token.length<=8192&&typeof x.name==='string'&&x.name.length<=100&&Number.isFinite(x.expires)&&x.expires>Date.now()&&x.expires<=Date.now()+86400_000)return {token:x.token,expires:x.expires,name:x.name,photoUrl:safeProfilePhoto(x.photoUrl)};
  }catch{}
  forgetMiniSession();return null;
 }
 function storedMiniSignature(){try{const value=JSON.parse(sessionStorage.getItem(MINI_SESSION)||'null')?.signature;return typeof value==='string'&&value.length>0&&value.length<=256?value:null}catch{return null}}
 function hasMiniSession(){try{return sessionStorage.getItem(MINI_SESSION)!==null}catch{return false}}

 function forgetBrowserSession(){try{sessionStorage.removeItem(SESSION)}catch{}}
 function saveBrowserSession(next:Session){try{sessionStorage.setItem(SESSION,JSON.stringify({...next,generation:browserGeneration()}))}catch{}}
 function restoreBrowserSession():Session|null{try{const x=JSON.parse(sessionStorage.getItem(SESSION)||'null');if(x&&!browserCleanupPending()&&(x.generation??'')===browserGeneration()&&typeof x.token==='string'&&x.token.length>0&&x.token.length<=8192&&typeof x.name==='string'&&x.name.length<=100&&Number.isFinite(x.expires)&&x.expires>Date.now()&&x.expires<=Date.now()+1800_000)return {...x,photoUrl:safeProfilePhoto(x.photoUrl)}}catch{}forgetBrowserSession();return null}
 const PREVIEW_PATH='/app/prototype/smart-vocal-mix/';
 const ROOT_PATH='/app/';
 function returnPath(value:unknown){return value===PREVIEW_PATH?PREVIEW_PATH:ROOT_PATH}

let sdk:Promise<void>|null=null;
function loadSdk(){
 if(webApp())return Promise.resolve();
 if(!sdk)sdk=new Promise<void>((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://telegram.org/js/telegram-web-app.js?65';script.async=true;const fail=()=>{clearTimeout(timer);sdk=null;script.remove();reject(Error(trUi('Не удалось загрузить Telegram')))};const timer=window.setTimeout(fail,5000);script.onload=()=>{clearTimeout(timer);if(!webApp())sdk=null;resolve()};script.onerror=fail;document.head.appendChild(script);
 });
 return sdk;
}
const PENDING='anyminus:telegram-oidc-pending';
const BROWSER_REFERRAL='anyminus:browser-referral-v1';
const initialBrowserReferral=browserReferralToken(location.href);
function pendingBrowserReferral():string|null{
 try{
  const row=JSON.parse(sessionStorage.getItem(BROWSER_REFERRAL)||'null');
  return row&&Number.isSafeInteger(row.expires)&&row.expires>Date.now()&&row.expires<=Date.now()+86400000&&parseTrackedShareStart(row.token)?row.token:null;
 }catch{return null}
}
function captureBrowserReferral(){
 if(!initialBrowserReferral)return;
 try{
  sessionStorage.setItem(BROWSER_REFERRAL,JSON.stringify({token:initialBrowserReferral,expires:Date.now()+86400000}));
  const url=new URL(location.href);url.searchParams.delete('ref');history.replaceState(history.state,'',url.pathname+url.search+url.hash);
 }catch{/* link stays navigable when storage is unavailable */}
}
function clearBrowserReferral(token:string){try{if(pendingBrowserReferral()===token)sessionStorage.removeItem(BROWSER_REFERRAL)}catch{}}

const CALLBACK=location.origin==='https://anyminus.pages.dev'?'https://anyminus.pages.dev/':'https://anyminus.github.io/app/';
const POPUP_MARKER='anyminus:telegram-oidc-popup-v1';
const POPUP_MESSAGE='anyminus:telegram-oidc-callback-v1';
type PopupResult={code:string|null;state:string;error:string|null};
function openLoginPopup():Window|null{
 // A different callback origin cannot securely relay to this tab.
 if(location.origin!==new URL(CALLBACK).origin)return null;
 let popup:Window|null=null;
 try{popup=window.open('about:blank','_blank','popup,width=480,height=680');if(!popup)return null;popup.sessionStorage.setItem(POPUP_MARKER,'1');return popup}catch{popup?.close();return null}
}
function relayPopupCallback(params:URLSearchParams):Promise<boolean>{
 const state=params.get('state');
 let marked=false;try{marked=sessionStorage.getItem(POPUP_MARKER)==='1';sessionStorage.removeItem(POPUP_MARKER)}catch{}
 if(!marked||!window.opener||!state||location.origin!==new URL(CALLBACK).origin)return Promise.resolve(false);
 return new Promise(resolve=>{
  const opener=window.opener;
  const finish=(ok:boolean)=>{clearTimeout(timer);window.removeEventListener('message',ack);resolve(ok)};
  const ack=(event:MessageEvent)=>{if(event.origin===location.origin&&event.source===opener&&event.data?.type===POPUP_MESSAGE+'-ack'&&event.data.state===state)finish(true)};
  const timer=window.setTimeout(()=>finish(false),1800);
  window.addEventListener('message',ack);
  try{opener.postMessage({type:POPUP_MESSAGE,state,code:params.get('code'),error:params.get('error')},location.origin)}catch{finish(false)}
 });
}
function awaitPopup(popup:Window,url:string,pending:Pending,signal:AbortSignal):Promise<PopupResult|null>{
 return new Promise((resolve,reject)=>{
  let finished=false;
  const finish=(result:PopupResult|null)=>{if(finished)return;finished=true;clearInterval(poll);clearTimeout(timer);window.removeEventListener('message',receive);signal.removeEventListener('abort',abort);resolve(result)};
  const abort=()=>{try{popup.close()}catch{}finish(null)};
  const receive=(event:MessageEvent)=>{
   if(event.origin!==location.origin||event.source!==popup||event.data?.type!==POPUP_MESSAGE||event.data.state!==pending.state)return;
   const code=event.data.code,error=event.data.error;
   if(code!==null&&(typeof code!=='string'||!code||code.length>8192))return;
   if(error!==null&&typeof error!=='string')return;
   try{popup.postMessage({type:POPUP_MESSAGE+'-ack',state:pending.state},location.origin)}catch{}
   finish({state:pending.state,code,error});
  };
  const timer=window.setTimeout(()=>finish(null),Math.max(0,pending.expires-Date.now()));
  const poll=window.setInterval(()=>{if(popup.closed)finish(null)},400);
  window.addEventListener('message',receive);signal.addEventListener('abort',abort,{once:true});
  if(signal.aborted){abort();return}
  try{popup.location.replace(url)}catch(e){finish(null);reject(e)}
 });
}
type Pending={state:string;verifier:string;returnHash:string;returnPath?:string;expires:number;referral?:string};
// Safari can open the OAuth return in another tab. Keep a short-lived,
// same-origin transaction backup, never a persistent access token.
const BACKUP=PENDING+':';
function cleanupPending(){try{const now=Date.now();for(const key of Object.keys(localStorage)){if(!key.startsWith(BACKUP))continue;try{const p=JSON.parse(localStorage.getItem(key)||'null');if(!p||!Number.isFinite(p.expires)||p.expires<=now||p.expires>now+600000)localStorage.removeItem(key)}catch{localStorage.removeItem(key)}}}catch{}}
function persistPending(p:Pending){
 cleanupPending();
 let saved=false;try{sessionStorage.setItem(PENDING,JSON.stringify(p));saved=true}catch{}
 try{localStorage.setItem(BACKUP+p.state,JSON.stringify(p));saved=true}catch{}
 if(!saved)throw Error('OAuth storage unavailable');
}
function takePending(state:string|null):Pending|null{
 cleanupPending();if(!state||!(/^[A-Za-z0-9_-]{1,2048}$/).test(state))return null;
 let p:Pending|null=null;
 try{const candidate=JSON.parse(sessionStorage.getItem(PENDING)||'null');if(candidate?.state===state){p=candidate;sessionStorage.removeItem(PENDING)}}catch{}
 try{if(!p)p=JSON.parse(localStorage.getItem(BACKUP+state)||'null');localStorage.removeItem(BACKUP+state)}catch{}
 return p;
}
function clearPending(){try{const p=JSON.parse(sessionStorage.getItem(PENDING)||'null');if(typeof p?.state==='string')localStorage.removeItem(BACKUP+p.state)}catch{}try{sessionStorage.removeItem(PENDING)}catch{}cleanupPending()}
function oauthError(code:string){return trUi('Не удалось подтвердить вход через Telegram. Попробуйте ещё раз.')+' ['+code+']'}
function exchangeError(e:unknown){if(e&&typeof e==='object'&&'status' in e){const status=Number(e.status);const code='apiCode' in e?e.apiCode:null;return oauthError(typeof code==='string'&&/^[a-z_]{1,64}$/.test(code)?code:'HTTP '+status)}return oauthError('exchange_failed')}
function b64(bytes:Uint8Array){return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/g,'')}
function safeHash(value:unknown,referral?:string){const path=referral&&parseTrackedShareStart(referral)?miniAppStartPath(referral):null;return path&&value==='#'+path?value:typeof value==='string'&&/^#\/(?:profile|admin-access|track\/\d{1,20})$/.test(value)?value:'#/profile'}
function validSession(response:any):response is {accessToken:string;expiresIn:number;tokenType:'Bearer';name?:string;photoUrl?:string}{
 return typeof response?.accessToken==='string'&&!!response.accessToken&&Number.isFinite(response.expiresIn)&&response.expiresIn>0&&response.expiresIn<=86400&&response.tokenType==='Bearer';
}
// Only the signed Mini launch and device-renewal protocol may auto retry.
 // Browser OIDC starts and exchanges are single-use and remain untouched.
 const retryableStartupAuth=(error:unknown)=>error instanceof ApiError&&[0,408,429,500,502,503,504].includes(error.status);
 const startupAuthUnavailable=()=>new ApiError(0);
 const startupAuthTimedOut=()=>new ApiError(408);
 export function useTelegramAuth(){
 const [session,setSession]=useState<Session|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[mode,setMode]=useState<Mode>(()=>miniLaunch()?'mini':'checking');
 const miniSignature=useRef<string|null>(null);
 const ref=useRef<Session|null>(null),inflight=useRef<Promise<void>|null>(null),controller=useRef<AbortController|null>(null),generation=useRef(0);
 const callbackHandled=useRef(false),alias=useRef<string|null>(null),device=useRef<DeviceSession|null>(null),deviceMode=useRef<DeviceMode>('browser'),renewing=useRef<Promise<string|null>|null>(null);
 const recovering=useRef<Promise<boolean>|null>(null),recoveryController=useRef<AbortController|null>(null),enrolling=useRef<number|null>(null),browserRestoreBlocked=useRef(false);
 const [needsFreshLaunch,setNeedsFreshLaunch]=useState(false),rejectedLaunch=useRef<string|null>(null);
 const deviceDeletion=useRef<Promise<boolean>|null>(null);
 const [cleanupFailed,setCleanupFailed]=useState(false);
 const [cleanupDismissed,setCleanupDismissed]=useState(false);
 const clearBrowserDevice=useCallback((marker:string)=>{
  const version=generation.current;
  setCleanupDismissed(false);
  const task=finishBrowserLogout(marker);
  deviceDeletion.current=task;
  void task.then(ok=>{
   if(version===generation.current&&deviceDeletion.current===task&&!ref.current)setCleanupFailed(!ok);
  });
 },[]);
 const retryCleanup=useCallback(()=>{
  if(!ref.current){
   setCleanupFailed(false);
   const marker=browserGeneration();
   if(marker.startsWith('pending:'))clearBrowserDevice(marker);
   else if(cleanupFailed)clearBrowserDevice(beginBrowserLogout());
  }
 },[clearBrowserDevice,cleanupFailed]);
 // A non-exportable proof credential may remain in memory briefly, never
 // usable as an active bearer and never restored automatically while signed out.
 const reentry=useRef<{record:DeviceSession;deadline:number}|null>(null),reentryTimer=useRef(0),reentering=useRef(false);
 const discardReentry=useCallback(()=>{clearTimeout(reentryTimer.current);reentry.current=null},[]);
 useEffect(()=>{window.addEventListener('pagehide',discardReentry);return()=>{window.removeEventListener('pagehide',discardReentry);discardReentry()}},[discardReentry]);
 const getToken=useCallback(()=>ref.current?alias.current:null,[]);
 const endSession=useCallback((notify:boolean)=>{
  const kind=deviceMode.current,record=device.current,current=ref.current,signature=launchSignature(miniInitData());
  discardReentry();
  if(kind==='mini'){
   markMiniSignedOut(miniInitData());
   if(notify&&current&&record&&signature&&record.signature===signature&&telegramSubject(current.token)===record.subject&&record.expires>Date.now()){
    reentry.current={record,deadline:Math.min(record.expires,Date.now()+MINI_REENTRY_MS)};
    reentryTimer.current=window.setTimeout(discardReentry,Math.max(0,reentry.current.deadline-Date.now()));
   }
  }else browserRestoreBlocked.current=true;
  clearPending();forgetBrowserSession();forgetMiniSession();generation.current++;controller.current?.abort();recoveryController.current?.abort();inflight.current=null;renewing.current=null;recovering.current=null;ref.current=null;alias.current=null;device.current=null;api.clearTelegramTransport();rejectedLaunch.current=null;setNeedsFreshLaunch(false);
  if(kind==='mini')deviceDeletion.current=deleteDevice(kind);
  else if(notify)clearBrowserDevice(beginBrowserLogout());
  else setCleanupFailed(false);
  if(notify&&kind==='browser')signalDevice('logout');setSession(null);setBusy(false);setError('')
 },[discardReentry,clearBrowserDevice]);
 const logout=useCallback(()=>endSession(true),[endSession]);
 const persist=useCallback((next:Session,kind:DeviceMode,signature?:string)=>{if(kind==='mini')saveMiniSession(next,miniInitData(),signature);else saveBrowserSession(next)},[]);
 const renew=useCallback(async():Promise<string|null>=>{
  if(renewing.current)return renewing.current;
  const current=ref.current,record=device.current,version=generation.current,kind=deviceMode.current;
  if(!current||!record||record.expires<=Date.now())return null;
  const task=(async()=>{try{
   const response=await api.telegramRenew(await deviceProof(record),AbortSignal.timeout(12000));
   if(version!==generation.current||device.current!==record||!validSession(response)||telegramSubject(response.accessToken)!==record.subject)return null;
   const next={...current,token:response.accessToken,expires:Date.now()+response.expiresIn*1000};
   ref.current=next;persist(next,kind,record.signature);
   if(alias.current)api.setTelegramTransport(alias.current,next.token,next.expires,renew);
   setError('');return next.token;
  }catch(e){
   // Never clear an active account on transport, CORS, database or gateway errors.
   // Even a rejected renewal leaves local settings/profile visible for recovery.
   if(version===generation.current&&e instanceof Error&&'status' in e&&e.status===401){device.current=null;void deleteDevice(kind);setError(trUi(kind==='mini'?'Telegram не подтвердил вход. Откройте мини-приложение заново.':'Сессия истекла. Войдите через Telegram снова.'))}
   return null;
  }})();
  renewing.current=task;try{return await task}finally{if(renewing.current===task)renewing.current=null}
 },[persist]);
 const activate=useCallback((next:Session,kind:DeviceMode,signature?:string)=>{
  miniSignature.current=kind==='mini'?signature??launchSignature(miniInitData())??storedMiniSignature():null;
  discardReentry();if(kind==='mini')clearMiniSignedOut();rejectedLaunch.current=null;setNeedsFreshLaunch(false);deviceMode.current=kind;ref.current=next;alias.current=next.token;
  api.setTelegramTransport(next.token,next.token,next.expires,renew);
  persist(next,kind,signature);setSession(next);setError('');
 },[renew,persist,discardReentry]);
 const enroll=useCallback(async(next:Session,kind:DeviceMode,signature?:string)=>{
  const subject=telegramSubject(next.token),version=generation.current,epoch=browserGeneration();
  if(!subject||enrolling.current===version||(kind==='browser'&&browserRestoreBlocked.current))return;
  enrolling.current=version;
  try{
   await deviceDeletion.current;
   const previous=await readDevice(kind);
   if(version!==generation.current||ref.current?.token!==next.token)return;
   if(previous?.subject===subject&&(kind==='browser'||!signature||previous.signature===signature)){device.current=previous;if(kind==='mini'&&previous.signature)persist(next,kind,previous.signature);if(kind==='browser')signalDevice('ready');return}
   const retained=device.current;
   if(retained?.subject===subject&&retained.expires>Date.now()&&(kind==='browser'||!!signature&&retained.signature===signature)){
    const stored=await saveDevice(kind,retained);if(version!==generation.current){if(!ref.current)void deleteDevice(kind);return}if(stored&&kind==='browser')signalDevice('ready');return;
   }
   const key=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
   const publicKey=base64url(await crypto.subtle.exportKey('raw',key.publicKey));
   const r=await api.telegramDevice(next.token,publicKey,AbortSignal.timeout(12000));
   if(version!==generation.current||ref.current?.token!==next.token||typeof r?.renewalToken!=='string'||r.renewalToken.length>4096||!Number.isFinite(r.expiresIn)||r.expiresIn<=0||r.expiresIn>2592000)return;
   const record:DeviceSession={generation:kind==='browser'?epoch:undefined,renewalToken:r.renewalToken,expires:Date.now()+r.expiresIn*1000,key:key.privateKey,subject,name:next.name,photoUrl:next.photoUrl,signature};
   device.current=record;const stored=await saveDevice(kind,record);
   if(version!==generation.current){if(!ref.current)void deleteDevice(kind);return}
   if(kind==='browser'&&stored)signalDevice('ready');
  }catch{/* Backend rollout or unavailable device storage: keep the verified short session. */}
  finally{if(enrolling.current===version)enrolling.current=null}
 },[persist]);
 const recover=useCallback(async(kind:DeviceMode,data='',automatic=false)=>{
  if(kind==='browser'&&(browserRestoreBlocked.current||browserCleanupPending()))return false;
  if(recovering.current){
   if(automatic)return recovering.current;
   // An explicit login should never queue behind indefinite background recovery.
   recoveryController.current?.abort();
   await recovering.current;
  }
  const c=new AbortController();recoveryController.current=c;
  const task=(async()=>{
  const version=generation.current,epoch=browserGeneration(),record=await readDevice(kind);
  if(!record||version!==generation.current||ref.current||(kind==='mini'&&data&&record.signature!==launchSignature(data)))return false;
  try{
   const request=async(signal:AbortSignal)=>{
    if(signal.aborted||version!==generation.current||record.expires<=Date.now()||ref.current||(kind==='browser'&&browserRestoreBlocked.current)||(kind==='mini'&&(isMiniSignedOut(miniInitData())||miniInitData()!==data)))throw new DOMException('Aborted','AbortError');
    const proof=await deviceProof(record);
    if(signal.aborted||version!==generation.current)throw new DOMException('Aborted','AbortError');
    return api.telegramRenew(proof,signal);
   };
   const r=automatic?await readHomeWithReconnect(request,{signal:c.signal,retryable:retryableStartupAuth,timeoutError:startupAuthTimedOut,offlineError:startupAuthUnavailable,onWaiting:()=>{if(kind==='browser'&&generation.current===version)setBusy(false)}}):await request(AbortSignal.any([c.signal,AbortSignal.timeout(12000)]));
   if(c.signal.aborted||version!==generation.current||ref.current||(kind==='browser'&&epoch!==browserGeneration())||(kind==='mini'&&miniInitData()!==data)||!validSession(r)||telegramSubject(r.accessToken)!==record.subject)return false;
   device.current=record;
   activate({token:r.accessToken,expires:Date.now()+r.expiresIn*1000,name:record.name,photoUrl:safeProfilePhoto(record.photoUrl)},kind,record.signature);
   return true;
  }catch(e){if(version===generation.current&&e instanceof Error&&'status' in e&&e.status===401)void deleteDevice(kind);return false}
  })();recovering.current=task;try{return await task}finally{if(recovering.current===task)recovering.current=null;if(recoveryController.current===c)recoveryController.current=null}
 },[activate]);
 // Explicit same-launch re-entry always asks the server for a fresh bearer
 // using the existing proof protocol. No fallback to a cached access token.
 async function resumeMini(data:string):Promise<boolean>{
  const candidate=reentry.current,signature=launchSignature(data);
  if(!candidate)return false;
  if(!signature||signature!==candidate.record.signature||candidate.deadline<=Date.now()){discardReentry();return false}
  if(reentering.current)return true;
  reentering.current=true;const version=generation.current,c=new AbortController();controller.current=c;setBusy(true);setError('');
  const timer=window.setTimeout(()=>c.abort(),12000);
  try{
   const proof=await deviceProof(candidate.record);
   if(c.signal.aborted||version!==generation.current||reentry.current!==candidate)return true;
   const response=await api.telegramRenew(proof,c.signal);
   if(c.signal.aborted||version!==generation.current||reentry.current!==candidate||signature!==launchSignature(miniInitData()))return true;
   if(!validSession(response)||telegramSubject(response.accessToken)!==candidate.record.subject){discardReentry();return false}
   const next={token:response.accessToken,expires:Date.now()+response.expiresIn*1000,name:candidate.record.name,photoUrl:safeProfilePhoto(candidate.record.photoUrl)};
   device.current=candidate.record;activate(next,'mini',signature);void enroll(next,'mini',signature);return true;
  }catch(e){
   if(version!==generation.current||reentry.current!==candidate)return true;
   if(e instanceof Error&&'status' in e&&e.status===401){discardReentry();return false}
   setError(trUi('Не удалось войти через Telegram. Попробуйте ещё раз.'));return true;
  }finally{clearTimeout(timer);reentering.current=false;if(version===generation.current)setBusy(false)}
 }
 const authenticate=useCallback(async(initData:string,explicit=false)=>{
  if(inflight.current)return inflight.current;
  const version=generation.current,c=new AbortController();controller.current=c;setBusy(true);setError('');
  const task=(async()=>{try{
   const response=await readHomeWithReconnect(signal=>{
    if(generation.current!==version||(!explicit&&isMiniSignedOut(miniInitData()))||miniInitData()!==initData)throw new DOMException('Aborted','AbortError');
    return api.telegram(initData,signal);
   },{signal:c.signal,retryable:retryableStartupAuth,timeoutError:startupAuthTimedOut,offlineError:startupAuthUnavailable,timeoutMs:15000,
    onWaiting:()=>{if(generation.current===version&&!ref.current)setError(trUi('Не удалось подключиться. Продолжаем попытки…'))}});

   if(c.signal.aborted||generation.current!==version||miniInitData()!==initData)return;
   if(!validSession(response))throw Error(trUi('Некорректный ответ авторизации'));
   // Display name is read only after the backend accepted the signed initData. It never grants permissions.
   let name='Telegram';let photoUrl:string|undefined;
   try{const params=new URLSearchParams(initData),user=JSON.parse(params.get('user')||'{}');name=[user.first_name,user.last_name].filter(v=>typeof v==='string').join(' ').trim().slice(0,100)||'Telegram';photoUrl=safeProfilePhoto(user.photo_url)}catch{}
   photoUrl=safeProfilePhoto(response.photoUrl)??photoUrl;
   const next={token:response.accessToken,expires:Date.now()+response.expiresIn*1000,name,photoUrl};
   const signature=launchSignature(initData)??undefined;
   const current=ref.current,subject=telegramSubject(next.token);
   // A server-verified renewal for the same subject must not reset the account tree or player.
   if(current&&deviceMode.current==='mini'&&subject&&telegramSubject(current.token)===subject&&alias.current){miniSignature.current=signature??miniSignature.current;ref.current=next;api.setTelegramTransport(alias.current,next.token,next.expires,renew);persist(next,'mini',signature);rejectedLaunch.current=null;setNeedsFreshLaunch(false);setError('')}
   else activate(next,'mini',signature);
   void enroll(next,'mini',signature);
   routeMiniLaunch(initData);
  }catch(e){if(!c.signal.aborted&&generation.current===version&&miniInitData()===initData){if(!ref.current)forgetMiniSession();const denied=e instanceof Error&&'status' in e&&e.status===401;if(denied){rejectedLaunch.current=launchSignature(initData)??'';if(!ref.current)setNeedsFreshLaunch(true)}setError(denied?trUi('Telegram не подтвердил вход. Откройте мини-приложение заново.'):trUi('Не удалось войти через Telegram. Попробуйте ещё раз.'))}}
  finally{if(generation.current===version)setBusy(false)}
  })();inflight.current=task;try{await task}finally{if(inflight.current===task)inflight.current=null}
 },[activate,enroll,persist,renew]);
 useEffect(()=>{
  const params=new URLSearchParams(location.search);
  if(params.has('code')||params.has('error')||params.has('state')){
   if(callbackHandled.current)return;
   callbackHandled.current=true;
   void (async()=>{
   if(await relayPopupCallback(params)){const clean=new URL(location.href);for(const key of ['code','state','error','error_description','iss','session_state'])clean.searchParams.delete(key);history.replaceState(history.state,'',clean.pathname+clean.search+clean.hash);window.close();return}
   setMode('browser');miniSeen=false;try{sessionStorage.removeItem(MINI_CONTEXT);const state={...history.state};delete state.anyminusNavigation;history.replaceState(state,'')}catch{}forgetBrowserSession();forgetMiniSession();
   const code=params.get('code'),state=params.get('state');
   const pending=takePending(state);
   const clean=new URL(location.href);
   for(const key of ['code','state','error','error_description','iss','session_state'])clean.searchParams.delete(key);
   history.replaceState(history.state,'',clean.pathname+clean.search+clean.hash);
   if(!pending||!code||!state||state!==pending.state||typeof pending.verifier!=='string'||!Number.isFinite(pending.expires)||pending.expires<=Date.now()){
    setError(oauthError(!state||!code?'callback_missing':!pending?'state_missing':pending.expires<=Date.now()?'state_expired':'state_invalid'));location.hash=safeHash(pending?.returnHash,pending?.referral);return;
   }
   const version=generation.current,c=new AbortController();controller.current=c;setBusy(true);
   const timer=window.setTimeout(()=>c.abort(),18000);
   const returnHash=safeHash(pending.returnHash,pending.referral),path=returnPath(pending.returnPath);
   void (async()=>{try{
    const response=await api.telegramExchange(code,state,pending!.verifier,c.signal,pending.referral);
    if(c.signal.aborted||version!==generation.current)return;
    if(!validSession(response))throw Error(trUi('Некорректный ответ авторизации'));
    const next={token:response.accessToken,expires:Date.now()+response.expiresIn*1000,name:typeof response.name==='string'?response.name.slice(0,100)||'Telegram':'Telegram',photoUrl:safeProfilePhoto(response.photoUrl)};
    activate(next,'browser');void enroll(next,'browser');
    if(path===PREVIEW_PATH&&location.pathname!==path){location.replace(path+returnHash);return}
   }catch(e){if(version===generation.current)setError(exchangeError(e))}
   finally{clearTimeout(timer);if(version===generation.current){setBusy(false);if(path!==PREVIEW_PATH||!ref.current||location.pathname===path)location.hash=returnHash}}})();
   })();
   return;
  }
  if(callbackHandled.current)return;
  let cancelled=false,resolved:Mode='checking',bound:WebApp|undefined,settle=0,followup=0,lastWake=0,lastAttempt=0,lastData='',miniTask=false,restoringUntil=0;
  const root=document.documentElement;
  const events=['safeAreaChanged','contentSafeAreaChanged','viewportChanged'];
  const inset=(v:unknown,fallback:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=200?v:fallback;
  const syncViewport=(confirmedExit=false)=>{
   const app=webApp();if(resolved!=='mini')return;
   // Keep the last valid geometry during a bridge gap. A real, reported
   // exit from fullscreen still removes the fullscreen layout.
   const prior=viewportSnapshot??readViewportSnapshot();
   const unavailable=!app||typeof app.isFullscreen!=='boolean'||(!confirmedExit&&app.isFullscreen===false&&(prior?.full===true||(!app.initData&&(!app.platform||app.platform==='unknown')&&!app.safeAreaInset&&!app.contentSafeAreaInset)));
   if(unavailable&&!prior)return;
   // An SDK false/default snapshot is not an exit notification. Keep the
   // entire last geometry, including nonzero insets, until native confirms.
   const next:ViewportSnapshot=unavailable?prior!:{full:app!.isFullscreen===true,top:inset(app?.safeAreaInset?.top,prior?.top??0),contentTop:Math.max(44,inset(app?.contentSafeAreaInset?.top,prior?.contentTop??44)),bottom:inset(app?.safeAreaInset?.bottom,prior?.bottom??0),contentBottom:inset(app?.contentSafeAreaInset?.bottom,prior?.contentBottom??0)};
   const full=next.full;
   viewportSnapshot=next;
   root.toggleAttribute('data-telegram-fullscreen',full);
   if(full){root.style.setProperty('--am-tg-safe-top',next.top+'px');root.style.setProperty('--am-tg-content-top',next.contentTop+'px');root.style.setProperty('--am-tg-safe-bottom',next.bottom+'px');root.style.setProperty('--am-tg-content-bottom',next.contentBottom+'px')}
   else for(const k of ['safe-top','content-top','safe-bottom','content-bottom'])root.style.removeProperty('--am-tg-'+k);
   try{history.replaceState({...history.state,anyminusTelegramViewport:next},'')}catch{}

  };
  const viewportChanged=()=>syncViewport();
  const fullscreenChanged=()=>syncViewport(!document.hidden&&webApp()?.isActive!==false&&(isDesktopPlatform(miniWindowPlatform())||Date.now()>=restoringUntil));
  const fullscreenFailed=(payload?:{error?:string})=>syncViewport(payload?.error==='UNSUPPORTED');
  const recoverMini=async(force=false)=>{
   if(cancelled||resolved!=='mini'||document.hidden)return;
   const data=miniInitData(),signature=launchSignature(data)??'',now=Date.now();
   if(miniTask){if(signature&&signature!==lastData){controller.current?.abort();recoveryController.current?.abort()}return;}
   if(isMiniSignedOut(data))return;
   if(!force&&signature===lastData&&now-lastAttempt<15000)return;
   lastData=signature;lastAttempt=now;miniTask=true;
   // A different signed launch must be verified independently. Do not show
   // the previous account while its replacement is being verified.
   if(ref.current&&signature&&miniSignature.current&&signature!==miniSignature.current){
    generation.current++;controller.current?.abort();recoveryController.current?.abort();inflight.current=null;recovering.current=null;renewing.current=null;ref.current=null;alias.current=null;device.current=null;miniSignature.current=null;api.clearTelegramTransport();forgetMiniSession();setSession(null);setError('');
   }
   const version=generation.current;
   const valid=()=>!cancelled&&generation.current===version&&resolved==='mini'&&!isMiniSignedOut(miniInitData())&&miniInitData()===data;
   try{
    const current=ref.current;
    if(current){
     if(!device.current&&current.expires>now)void enroll(current,'mini',launchSignature(data)??undefined);
     if(current.expires-now<=120000){
      const renewed=await renew();
      if(!renewed&&valid()&&current.expires<=Date.now()&&data&&rejectedLaunch.current!==signature)await authenticate(data);
     }
     return;
    }
    setBusy(true);
    const saved=restoreMiniSession(data);
    if(saved&&valid()){activate(saved,'mini',launchSignature(data)??undefined);void enroll(saved,'mini',launchSignature(data)??undefined);noteMiniLifecycle('session-restored');return}
    const ok=await recover('mini',data,true);
    if(!valid())return;
    if(ok){noteMiniLifecycle('session-restored');return}
    if(data&&rejectedLaunch.current!==signature)await authenticate(data);
    else if(!data){rejectedLaunch.current='';setNeedsFreshLaunch(true);setError(trUi('Telegram не подтвердил вход. Откройте мини-приложение заново.'))}
    if(valid())noteMiniLifecycle(ref.current?'session-restored':'session-unavailable');
   }finally{miniTask=false;if(valid()&&!inflight.current)setBusy(false);else if(!cancelled&&generation.current===version&&miniInitData()!==data)void recoverMini(true)}
  };
  function detachBridge(){if(bound){for(const event of events)try{bound.offEvent?.(event,viewportChanged)}catch{}try{bound.offEvent?.('fullscreenChanged',fullscreenChanged);bound.offEvent?.('fullscreenFailed',fullscreenFailed);bound.offEvent?.('activated',activated);bound.offEvent?.('deactivated',deactivated)}catch{}}bound=undefined}
  function bindBridge(){
   const app=webApp();if(bound===app)return;
   detachBridge();bound=app;
   if(!app)return;
   for(const event of events)try{app.onEvent?.(event,viewportChanged)}catch{}
   try{app.onEvent?.('fullscreenChanged',fullscreenChanged);app.onEvent?.('fullscreenFailed',fullscreenFailed);app.onEvent?.('activated',activated);app.onEvent?.('deactivated',deactivated)}catch{}
  }
  function enterMini(){
   const changed=resolved!=='mini';
   if(resolved==='browser'){
    // Do not reuse browser credentials for a newly detected Mini App.
    generation.current++;controller.current?.abort();recoveryController.current?.abort();inflight.current=null;recovering.current=null;renewing.current=null;ref.current=null;alias.current=null;device.current=null;api.clearTelegramTransport();setSession(null);setError('');
   }
   resolved='mini';setMode('mini');forgetBrowserSession();bindBridge();
   if(changed){routeMiniLaunch(miniInitData());try{webApp()?.ready?.()}catch{}noteMiniLifecycle('mini-detected')}
   const desktopStartup=expandMiniApp();syncViewport(desktopStartup);window.dispatchEvent(new Event('languagechange'));
   void recoverMini(changed);
  }
  function resolveMode(){
   if(cancelled)return;
   bindBridge();
   if(miniLaunch()){enterMini();return}
   if(resolved!=='checking')return;
   resolved='browser';captureBrowserReferral();setMode('browser');
   if(browserCleanupPending()){browserRestoreBlocked.current=true;forgetBrowserSession();setCleanupFailed(true);return}
   const saved=restoreBrowserSession();
   if(saved){activate(saved,'browser');void enroll(saved,'browser')}
   else{setBusy(true);const version=generation.current;void recover('browser','',true).then(ok=>{if(!cancelled&&resolved==='browser'&&version===generation.current&&!ok&&!browserRestoreBlocked.current)signalDevice('request')}).finally(()=>{if(!cancelled&&resolved==='browser'&&version===generation.current)setBusy(false)})}
  }
  function resync(retryFullscreen=false){
   if(cancelled||document.hidden)return;
   bindBridge();
   if(resolved!=='mini'&&miniLaunch()){enterMini();return}
   if(resolved!=='mini')return;
   const app=webApp(),platform=miniWindowPlatform(app);
   const applyWindowPolicy=isDesktopPlatform(platform)||(!!platform&&platform!==windowPolicyPlatform)||(retryFullscreen&&app?.isActive!==false&&(viewportSnapshot??readViewportSnapshot())?.full&&app?.isFullscreen===false);
   const desktopStartup=applyWindowPolicy?expandMiniApp():false;
   syncViewport(desktopStartup);window.dispatchEvent(new Event('anyminus:telegram-resume'));window.dispatchEvent(new Event('languagechange'));void recoverMini();
  }
  function deactivated(){if(resolved==='mini'){restoringUntil=Infinity;window.dispatchEvent(new Event('anyminus:telegram-deactivated'))}}
  function activated(){wake(true)}
  function wake(force=false){
   if(cancelled||document.hidden||(!force&&webApp()?.isActive===false))return;
   const now=Date.now();if(!force&&now-lastWake<150)return;lastWake=now;
   if(!webApp())void loadSdk().then(()=>resync(),()=>resync());
   if(resolved==='mini'){restoringUntil=Date.now()+1500;if(!isDesktopPlatform(miniWindowPlatform()))expandMiniApp();noteMiniLifecycle('activated')}
   resync();
   // A native activation can precede the updated SDK object and safe-area
   // values. Re-read twice, without polling or reloading the application.
   clearTimeout(settle);clearTimeout(followup);
   settle=window.setTimeout(()=>resync(true),250);followup=window.setTimeout(()=>resync(true),1000);
  }
  const onWake=()=>wake();
  window.addEventListener('focus',onWake);window.addEventListener('online',onWake);window.addEventListener('pageshow',onWake);document.addEventListener('visibilitychange',onWake);
  void loadSdk().then(resolveMode,resolveMode);
  return()=>{cancelled=true;clearTimeout(settle);clearTimeout(followup);detachBridge();window.removeEventListener('focus',onWake);window.removeEventListener('online',onWake);window.removeEventListener('pageshow',onWake);document.removeEventListener('visibilitychange',onWake);root.removeAttribute('data-telegram-fullscreen');for(const k of ['safe-top','content-top','safe-bottom','content-bottom'])root.style.removeProperty('--am-tg-'+k)};
 },[authenticate,activate,enroll,recover,renew]);
 // A new Safari tab has a separate sessionStorage, but can recover the same
 // browser device credential from IndexedDB. Retry on wake or after another
 // tab commits enrollment; do not confuse browser and signed Mini App modes.
 useEffect(()=>{
  if(mode!=='browser')return;
  let stopped=false,last=0,timer=0;
  const wake=(force=false)=>{
   if(stopped||browserRestoreBlocked.current||document.visibilityState==='hidden')return;
   if(!force&&Date.now()-last<15000)return;last=Date.now();
   if(ref.current){if(!device.current)void enroll(ref.current,'browser');return}
   if(controller.current&&!controller.current.signal.aborted&&callbackHandled.current&&!ref.current)return;
   void recover('browser','',true);
  };
  const onStorage=(e:StorageEvent)=>{
   if(e.key===browserLogoutKey){
    if(browserCleanupPending()){endSession(false);clearTimeout(timer);timer=window.setTimeout(()=>{if(!stopped&&browserCleanupPending())setCleanupFailed(true)},1500)}
    else setCleanupFailed(false);
    return;
   }
   if(e.key!==DEVICE_EVENT)return;
   const event=parseDeviceEvent(e.newValue);
   if(event==='logout'){endSession(false);return}
   if(browserRestoreBlocked.current)return;
   if(event==='request'&&ref.current){void enroll(ref.current,'browser');return}
   if(event==='ready'&&!ref.current){clearTimeout(timer);timer=window.setTimeout(()=>wake(true),150)}
  };
  const onWake=()=>wake();
  window.addEventListener('storage',onStorage);window.addEventListener('focus',onWake);window.addEventListener('online',onWake);window.addEventListener('pageshow',onWake);document.addEventListener('visibilitychange',onWake);
  return()=>{stopped=true;clearTimeout(timer);window.removeEventListener('storage',onStorage);window.removeEventListener('focus',onWake);window.removeEventListener('online',onWake);window.removeEventListener('pageshow',onWake);document.removeEventListener('visibilitychange',onWake)};
 },[mode,recover,enroll,endSession]);
 useEffect(()=>{
  if(!session)return;
  let stopped=false,t=0;
  const schedule=()=>{clearTimeout(t);if(stopped)return;const current=ref.current;if(!current)return;t=window.setTimeout(check,Math.max(15000,current.expires-Date.now()-120000))};
  async function check(){if(stopped)return;const current=ref.current;if(!current)return;if(current.expires-Date.now()<=120000){await renew();if(!stopped&&ref.current===current&&current.expires<=Date.now()&&!device.current)setError(trUi(mode==='mini'?'Telegram не подтвердил вход. Откройте мини-приложение заново.':'Сессия истекла. Войдите через Telegram снова.'))}schedule()}
  const wake=()=>{if(document.visibilityState!=='hidden')void check()};
  schedule();window.addEventListener('focus',wake);window.addEventListener('online',wake);window.addEventListener('pageshow',wake);document.addEventListener('visibilitychange',wake);
  return()=>{stopped=true;clearTimeout(t);window.removeEventListener('focus',wake);window.removeEventListener('online',wake);window.removeEventListener('pageshow',wake);document.removeEventListener('visibilitychange',wake)};
 },[session,mode,renew]);
 async function login(trackId?:string){
  if(busy||mode==='checking')return;
  if(mode==='browser'&&(browserCleanupPending()||cleanupFailed)){setCleanupDismissed(false);setCleanupFailed(true);return}
  if(mode==='mini'&&!ref.current&&await resumeMini(miniInitData()))return;
  // Only an explicit user action can request a new Telegram launch. A rejected
  // signed payload cannot be refreshed by reloading the same WebView.
  if(mode==='mini'&&!ref.current&&needsFreshLaunch&&rejectedLaunch.current===(launchSignature(miniInitData())??'')){
   const target=TELEGRAM_BOT_URL+'?startapp='+(trackId&&/^\d{1,20}$/.test(trackId)?'track_'+trackId:'profile');
   const app=webApp();try{if(app?.openTelegramLink){app.openTelegramLink(target);return}}catch{}
   window.location.assign(target);return;
  }
  setError('');
  let popup=mode==='browser'&&!ref.current?openLoginPopup():null;
  if(mode==='browser'){browserRestoreBlocked.current=false;if(!ref.current&&await recover('browser')){popup?.close();return}}
  const data=miniInitData();
  if(ref.current&&await renew()){popup?.close();return}
  if(!ref.current&&mode==='mini'&&!isMiniSignedOut(data)){const saved=restoreMiniSession(data);if(saved){activate(saved,'mini',launchSignature(data)??undefined);void enroll(saved,'mini',launchSignature(data)??undefined);return}}
  if(data){popup?.close();await authenticate(data,true);return}
  if(mode==='mini'){rejectedLaunch.current='';setNeedsFreshLaunch(true);setError(trUi('Telegram не подтвердил вход. Откройте мини-приложение заново.'));return}
  setBusy(true);const c=new AbortController();controller.current=c;const version=generation.current;
  let timer=window.setTimeout(()=>c.abort(),15000);
  try{
   const verifier=b64(crypto.getRandomValues(new Uint8Array(32)));
   const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
   const referral=pendingBrowserReferral();
   const result=await api.telegramStart(challenge,c.signal,referral??undefined);
   if(c.signal.aborted||version!==generation.current)return;
   const url=new URL(result.url);
   if(url.origin!=='https://oauth.telegram.org'||url.pathname!=='/auth'||url.username||url.password||url.hash||typeof result.state!=='string'||!result.state||url.searchParams.get('state')!==result.state||url.searchParams.get('code_challenge')!==challenge||url.searchParams.get('code_challenge_method')!=='S256'||url.searchParams.get('redirect_uri')!==CALLBACK||!Number.isFinite(result.expiresIn)||result.expiresIn<=0||result.expiresIn>600)throw Error(trUi('Некорректный ответ Telegram'));
   const pending:Pending={state:result.state,verifier,returnHash:location.hash==='#/admin-access'?'#/admin-access':referral&&miniAppStartPath(referral)?'#'+miniAppStartPath(referral):trackId&&/^\d{1,20}$/.test(trackId)?'#/track/'+trackId:'#/profile',...(referral?{referral}:{}),returnPath:returnPath(location.pathname),expires:Date.now()+result.expiresIn*1000};
   persistPending(pending);
   if(!popup){location.assign(url.href);return}
   clearTimeout(timer);
   const reply=await awaitPopup(popup,url.href,pending,c.signal);
   // Safari/COOP may detach the opener: the normal callback and existing
   // device-proof cross-tab recovery remain available; never force reload.
   if(!reply||c.signal.aborted||version!==generation.current)return;
   const verified=takePending(reply.state);
   if(!verified||verified.expires<=Date.now()||!reply.code||reply.error)throw Error('OAuth callback rejected');
   timer=window.setTimeout(()=>c.abort(),18000);
   const response=await api.telegramExchange(reply.code,reply.state,verified.verifier,c.signal,verified.referral);
   if(c.signal.aborted||version!==generation.current)return;
   if(!validSession(response))throw Error(trUi('Некорректный ответ авторизации'));
   const next={token:response.accessToken,expires:Date.now()+response.expiresIn*1000,name:typeof response.name==='string'?response.name.slice(0,100)||'Telegram':'Telegram',photoUrl:safeProfilePhoto(response.photoUrl)};
   activate(next,'browser');void enroll(next,'browser');
  }catch(e){if(version===generation.current)setError(e instanceof Error&&'status' in e&&e.status===503?trUi('Вход через Telegram пока не настроен.'):trUi('Не удалось открыть вход через Telegram. Попробуйте ещё раз.'))}
  finally{clearTimeout(timer);if(popup&&!popup.closed){try{if(popup.location.href==='about:blank')popup.close()}catch{}}if(version===generation.current)setBusy(false)}
 }
 // Browser invitations are public tokens, not Telegram-signed launch claims.
 useEffect(()=>{
  if(mode!=='browser'||!session)return;
  const referral=pendingBrowserReferral(),token=getToken();if(!referral||!token)return;
  const controller=new AbortController();let timer=0,attempt=0;
  const report=()=>{attempt++;void api.browserShareLaunch(referral,token,controller.signal).then(result=>{
   if(!controller.signal.aborted&&result?.accepted===true)clearBrowserReferral(referral);
  }).catch(e=>{if(!controller.signal.aborted&&attempt<3&&[0,429,503].includes(e?.status))timer=window.setTimeout(report,attempt*2000)});};
  report();return()=>{clearTimeout(timer);controller.abort()};
 },[mode,session?.token,getToken]);
 // Referral attribution is independent of route rendering and profile hydration.
 // The server verifies the signed Telegram start_param and deduplicates replay.
 const reportedLaunch=useRef<string|null>(null);
 useEffect(()=>{
  if(mode!=='mini'||!session)return;
  const data=miniInitData(),params=new URLSearchParams(data),signature=launchSignature(data);
  if(!signature||reportedLaunch.current===signature||!isTrackedShareLaunch(params.get('start_param')))return;
  const token=getToken();if(!token)return;
  const controller=new AbortController();let timer=0,attempt=0;
  const report=()=>{
   attempt++;
   void api.shareLaunch(data,token,controller.signal).then(value=>{if(!controller.signal.aborted&&value?.accepted===true)reportedLaunch.current=signature}).catch(e=>{
    if(!controller.signal.aborted&&attempt<3&&[0,429,503].includes(e?.status))timer=window.setTimeout(report,attempt*2000);
   });
  };
  report();return()=>{clearTimeout(timer);controller.abort()};
 },[mode,session?.token,getToken]);
 return {session,busy,error,mode,login,logout,getToken,needsFreshLaunch,cleanupFailed:mode==='browser'&&cleanupFailed&&!cleanupDismissed,retryCleanup,dismissCleanup:()=>setCleanupDismissed(true)};
}
