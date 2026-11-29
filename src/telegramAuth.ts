import {miniAppStartPath} from './miniAppLinks.mjs';
import {t as trUi} from './i18n.mjs';
import {useCallback,useEffect,useRef,useState} from 'react';
import {api} from './catalog';
type WebApp={initData?:string;platform?:string;ready?:()=>void;expand?:()=>void;requestFullscreen?:()=>void;isVersionAtLeast?:(version:string)=>boolean;isFullscreen?:boolean;safeAreaInset?:{top?:number};contentSafeAreaInset?:{top?:number};onEvent?:(name:string,callback:()=>void)=>void;offEvent?:(name:string,callback:()=>void)=>void;openTelegramLink?:(url:string)=>void};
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
// Normalize the bot profile and menu-button launch modes.
function expandMiniApp(){
 const app=webApp();if(!app)return;
 try{app.expand?.()}catch{/* native client may already be expanded */}
 try{if(!app.isFullscreen&&app.requestFullscreen&&app.isVersionAtLeast?.('8.0')!==false)app.requestFullscreen()}catch{/* older clients retain their maximum expanded sheet */}
}
 type Mode='checking'|'mini'|'browser';
 // The launch context only controls presentation. Permissions always require server verification.
 function miniLaunch(){const app=webApp();if(miniInitData())return true;const params=new URLSearchParams(location.hash.slice(1));const query=new URLSearchParams(location.search);return params.has('tgWebAppData')||query.has('tgWebAppData')||Boolean(app?.platform&&app.platform!=='unknown')||hasMiniSession()}
 const SESSION='anyminus:telegram-browser-session-v1';
 const MINI_SESSION='anyminus:telegram-mini-session-v1';
 // Session storage is tab-scoped and survives reload, not a permanent login.
 // Never persist the raw Telegram signed launch payload or extend token lifetime.
 function forgetMiniSession(){try{sessionStorage.removeItem(MINI_SESSION)}catch{}}
 function launchSignature(data:string){const hash=new URLSearchParams(data).get('hash');return typeof hash==='string'&&hash.length>0&&hash.length<=256?hash:null}
 function saveMiniSession(next:Session,data:string){const signature=launchSignature(data);if(!signature)return;try{sessionStorage.setItem(MINI_SESSION,JSON.stringify({session:next,signature}))}catch{}}
 function restoreMiniSession(data:string):Session|null{
  try{
   const saved=JSON.parse(sessionStorage.getItem(MINI_SESSION)||'null'),x=saved?.session;
   const signature=launchSignature(data);
   // A different launch must be verified independently, even for the same user.
   if(x&&typeof saved.signature==='string'&&saved.signature.length>0&&saved.signature.length<=256&&(!data||signature===saved.signature)&&typeof x.token==='string'&&x.token.length>0&&x.token.length<=8192&&typeof x.name==='string'&&x.name.length<=100&&Number.isFinite(x.expires)&&x.expires>Date.now()&&x.expires<=Date.now()+86400_000)return {token:x.token,expires:x.expires,name:x.name,photoUrl:safeProfilePhoto(x.photoUrl)};
  }catch{}
  forgetMiniSession();return null;
 }
 function hasMiniSession(){try{return sessionStorage.getItem(MINI_SESSION)!==null}catch{return false}}

 function forgetBrowserSession(){try{sessionStorage.removeItem(SESSION)}catch{}}
 function saveBrowserSession(next:Session){try{sessionStorage.setItem(SESSION,JSON.stringify(next))}catch{}}
 function restoreBrowserSession():Session|null{try{const x=JSON.parse(sessionStorage.getItem(SESSION)||'null');if(x&&typeof x.token==='string'&&x.token.length>0&&x.token.length<=8192&&typeof x.name==='string'&&x.name.length<=100&&Number.isFinite(x.expires)&&x.expires>Date.now()&&x.expires<=Date.now()+1800_000)return {...x,photoUrl:safeProfilePhoto(x.photoUrl)}}catch{}forgetBrowserSession();return null}
 const PREVIEW_PATH='/app/prototype/smart-vocal-mix/';
 const ROOT_PATH='/app/';
 function returnPath(value:unknown){return value===PREVIEW_PATH?PREVIEW_PATH:ROOT_PATH}

let sdk:Promise<void>|null=null;
function loadSdk(){
 if(webApp())return Promise.resolve();
 if(!sdk)sdk=new Promise<void>((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://telegram.org/js/telegram-web-app.js?65';script.async=true;const fail=()=>{clearTimeout(timer);sdk=null;script.remove();reject(Error(trUi('Не удалось загрузить Telegram')))};const timer=window.setTimeout(fail,5000);script.onload=()=>{clearTimeout(timer);resolve()};script.onerror=fail;document.head.appendChild(script);
 });
 return sdk;
}
const PENDING='anyminus:telegram-oidc-pending';
const CALLBACK='https://anyminus.github.io/app/';
type Pending={state:string;verifier:string;returnHash:string;returnPath?:string;expires:number};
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
function safeHash(value:unknown){return typeof value==='string'&&/^#\/(?:profile|track\/\d{1,20})$/.test(value)?value:'#/profile'}
function validSession(response:any):response is {accessToken:string;expiresIn:number;tokenType:'Bearer';name?:string;photoUrl?:string}{
 return typeof response?.accessToken==='string'&&!!response.accessToken&&Number.isFinite(response.expiresIn)&&response.expiresIn>0&&response.expiresIn<=86400&&response.tokenType==='Bearer';
}
export function useTelegramAuth(){
 const [session,setSession]=useState<Session|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[mode,setMode]=useState<Mode>(()=>miniLaunch()?'mini':'checking');
 const ref=useRef<Session|null>(null),inflight=useRef<Promise<void>|null>(null),controller=useRef<AbortController|null>(null),generation=useRef(0);
 const callbackHandled=useRef(false);
 const getToken=useCallback(()=>ref.current&&ref.current.expires>Date.now()?ref.current.token:null,[]);
 const logout=useCallback(()=>{clearPending();forgetBrowserSession();forgetMiniSession();generation.current++;controller.current?.abort();ref.current=null;setSession(null);setBusy(false);setError('')},[]);
 const authenticate=useCallback(async(initData:string)=>{
  if(inflight.current)return inflight.current;
  const version=generation.current,c=new AbortController();controller.current=c;setBusy(true);setError('');
  const timer=window.setTimeout(()=>c.abort(),15000);
  const task=(async()=>{try{
   const response=await api.telegram(initData,c.signal);
   if(c.signal.aborted||generation.current!==version)return;
   if(!validSession(response))throw Error(trUi('Некорректный ответ авторизации'));
   // Display name is read only after the backend accepted the signed initData. It never grants permissions.
   let name='Telegram';let photoUrl:string|undefined;
   try{const params=new URLSearchParams(initData),user=JSON.parse(params.get('user')||'{}');name=[user.first_name,user.last_name].filter(v=>typeof v==='string').join(' ').trim().slice(0,100)||'Telegram';photoUrl=safeProfilePhoto(user.photo_url)}catch{}
   photoUrl=safeProfilePhoto(response.photoUrl)??photoUrl;
   const next={token:response.accessToken,expires:Date.now()+response.expiresIn*1000,name,photoUrl};
   ref.current=next;setSession(next);saveMiniSession(next,initData);
   routeMiniLaunch(initData);
  }catch(e){if(generation.current===version){forgetMiniSession();ref.current=null;setSession(null);setError(e instanceof Error&&'status' in e&&e.status===401?trUi('Telegram не подтвердил вход. Откройте мини-приложение заново.'):trUi('Не удалось войти через Telegram. Попробуйте ещё раз.'))}}
  finally{clearTimeout(timer);if(generation.current===version)setBusy(false)}
  })();inflight.current=task;try{await task}finally{if(inflight.current===task)inflight.current=null}
 },[]);
 useEffect(()=>{
  const params=new URLSearchParams(location.search);
  if(params.has('code')||params.has('error')||params.has('state')){
   if(callbackHandled.current)return;
   callbackHandled.current=true;setMode('browser');forgetBrowserSession();forgetMiniSession();
   const code=params.get('code'),state=params.get('state');
   const pending=takePending(state);
   const clean=new URL(location.href);
   for(const key of ['code','state','error','error_description','iss','session_state'])clean.searchParams.delete(key);
   history.replaceState(history.state,'',clean.pathname+clean.search+clean.hash);
   if(!pending||!code||!state||state!==pending.state||typeof pending.verifier!=='string'||!Number.isFinite(pending.expires)||pending.expires<=Date.now()){
    setError(oauthError(!state||!code?'callback_missing':!pending?'state_missing':pending.expires<=Date.now()?'state_expired':'state_invalid'));location.hash=safeHash(pending?.returnHash);return;
   }
   const version=generation.current,c=new AbortController();controller.current=c;setBusy(true);
   const timer=window.setTimeout(()=>c.abort(),18000);
   const returnHash=safeHash(pending.returnHash),path=returnPath(pending.returnPath);
   void (async()=>{try{
    const response=await api.telegramExchange(code,state,pending!.verifier,c.signal);
    if(c.signal.aborted||version!==generation.current)return;
    if(!validSession(response))throw Error(trUi('Некорректный ответ авторизации'));
    const next={token:response.accessToken,expires:Date.now()+response.expiresIn*1000,name:typeof response.name==='string'?response.name.slice(0,100)||'Telegram':'Telegram',photoUrl:safeProfilePhoto(response.photoUrl)};
    ref.current=next;setSession(next);saveBrowserSession(next);
    if(path===PREVIEW_PATH&&location.pathname!==path){location.replace(path+returnHash);return}
   }catch(e){if(version===generation.current)setError(exchangeError(e))}
   finally{clearTimeout(timer);if(version===generation.current){setBusy(false);if(path!==PREVIEW_PATH||!ref.current||location.pathname===path)location.hash=returnHash}}})();
   return;
  }
  if(callbackHandled.current)return;
  let cancelled=false;
  let detachViewport=()=>{};
  const root=document.documentElement;
  const syncViewport=()=>{
   const app=webApp(),full=miniLaunch()&&app?.isFullscreen===true;
   root.toggleAttribute('data-telegram-fullscreen',full);
   const px=(v:unknown,fallback:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=200?v:fallback;
   if(full){root.style.setProperty('--am-tg-safe-top',px(app?.safeAreaInset?.top,0)+'px');root.style.setProperty('--am-tg-content-top',Math.max(44,px(app?.contentSafeAreaInset?.top,44))+'px')}
   else{root.style.removeProperty('--am-tg-safe-top');root.style.removeProperty('--am-tg-content-top')}
  };
  const resolveMode=()=>{if(cancelled)return;
   const app=webApp(),data=miniInitData();
   if(data||miniLaunch()){routeMiniLaunch(data);setMode('mini');forgetBrowserSession();app?.ready?.();const events=['fullscreenChanged','fullscreenFailed','safeAreaChanged','contentSafeAreaChanged','viewportChanged'];for(const event of events)app?.onEvent?.(event,syncViewport);expandMiniApp();syncViewport();detachViewport=()=>{for(const event of events)app?.offEvent?.(event,syncViewport);root.removeAttribute('data-telegram-fullscreen');root.style.removeProperty('--am-tg-safe-top');root.style.removeProperty('--am-tg-content-top')};window.dispatchEvent(new Event('languagechange'));const saved=restoreMiniSession(data);if(saved){ref.current=saved;setSession(saved);setError('')}else if(data)void authenticate(data);else setError(trUi('Telegram не подтвердил вход. Откройте мини-приложение заново.'));return}
   setMode('browser');const saved=restoreBrowserSession();if(saved){ref.current=saved;setSession(saved)}
  };
  void loadSdk().then(resolveMode,resolveMode);
  return()=>{cancelled=true;detachViewport()};
 },[authenticate]);
 useEffect(()=>{if(!session)return;const t=window.setTimeout(()=>{if(ref.current===session){ref.current=null;forgetBrowserSession();forgetMiniSession();setSession(null);setError(trUi(mode==='mini'?'Telegram не подтвердил вход. Откройте мини-приложение заново.':'Сессия истекла. Войдите через Telegram снова.'))}},Math.max(0,session.expires-Date.now()));return()=>clearTimeout(t)},[session,mode]);
 async function login(trackId?:string){
  if(busy||mode==='checking')return;
  setError('');
  const data=miniInitData();
  if(mode==='mini'){const saved=restoreMiniSession(data);if(saved){ref.current=saved;setSession(saved);return}}
  if(data){await authenticate(data);return}
  if(mode==='mini'){setError(trUi('Telegram не подтвердил вход. Откройте мини-приложение заново.'));return}
  setBusy(true);const c=new AbortController();controller.current=c;const version=generation.current;
  const timer=window.setTimeout(()=>c.abort(),15000);
  try{
   const verifier=b64(crypto.getRandomValues(new Uint8Array(32)));
   const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
   const result=await api.telegramStart(challenge,c.signal);
   if(c.signal.aborted||version!==generation.current)return;
   const url=new URL(result.url);
   if(url.origin!=='https://oauth.telegram.org'||url.pathname!=='/auth'||url.username||url.password||url.hash||typeof result.state!=='string'||!result.state||url.searchParams.get('state')!==result.state||url.searchParams.get('code_challenge')!==challenge||url.searchParams.get('code_challenge_method')!=='S256'||url.searchParams.get('redirect_uri')!==CALLBACK||!Number.isFinite(result.expiresIn)||result.expiresIn<=0||result.expiresIn>600)throw Error(trUi('Некорректный ответ Telegram'));
   const pending:Pending={state:result.state,verifier,returnHash:trackId&&/^\d{1,20}$/.test(trackId)?'#/track/'+trackId:'#/profile',returnPath:returnPath(location.pathname),expires:Date.now()+result.expiresIn*1000};
   persistPending(pending);location.assign(url.href);
  }catch(e){if(version===generation.current)setError(e instanceof Error&&'status' in e&&e.status===503?trUi('Вход через Telegram пока не настроен.'):trUi('Не удалось открыть вход через Telegram. Попробуйте ещё раз.'))}
  finally{clearTimeout(timer);if(version===generation.current)setBusy(false)}
 }
 return {session,busy,error,mode,login,logout,getToken};
}
