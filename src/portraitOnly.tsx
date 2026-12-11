import {portraitNoticeViews} from './interface-templates/registries/portraitOnly';
import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {useEffect,useState} from 'react';

type TelegramOrientation={platform?:string;isActive?:boolean;isFullscreen?:boolean;isOrientationLocked?:boolean;isVersionAtLeast?:(v:string)=>boolean;lockOrientation?:()=>void;unlockOrientation?:()=>void;onEvent?:(event:string,callback:()=>void)=>void;offEvent?:(event:string,callback:()=>void)=>void};
type TelegramWindow=Window&{Telegram?:{WebApp?:TelegramOrientation;WebView?:{postEvent?:(event:string,callback:false,params:{locked:boolean})=>void}}};
type Orientation=ScreenOrientation&{lock?:(value:'portrait')=>Promise<void>};
const phonePlatforms=['ios','android','android_x'];

function phoneDevice(mode:'checking'|'mini'|'browser',platform:string){
 const ua=navigator.userAgent,applePhone=/iPhone|iPod/i.test(ua);
 const tablet=/iPad/i.test(ua)||(!applePhone&&/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1)||(/Android/i.test(ua)&&!/Mobile/i.test(ua));
 if(tablet||mode==='mini'&&['tdesktop','macos'].includes(platform))return false;
 return applePhone||/Android/i.test(ua)||mode==='mini'&&phonePlatforms.includes(platform);
}

export function usePortraitOnly(mode:'checking'|'mini'|'browser'){
 const [blocked,setBlocked]=useState(false);
 useEffect(()=>{
  if(mode==='checking')return;
  const tg=()=> (window as TelegramWindow).Telegram;
  const orientation=screen.orientation as Orientation|undefined;
  let app:TelegramOrientation|undefined,platform='',issuedFor:TelegramOrientation|undefined,releasedFor:TelegramOrientation|undefined;
  let lastAttempt=-Infinity,previousSideways:boolean|undefined,previousFullscreen:boolean|undefined,webLockPending=false;
  function landscape(){const type=orientation?.type;if(type)return type.startsWith('landscape');const angle=(window as Window&{orientation?:number}).orientation;return typeof angle==='number'?Math.abs(angle)===90:screen.width>screen.height}
  function detach(){try{app?.offEvent?.('fullscreenChanged',onFullscreen)}catch{}try{app?.offEvent?.('viewportChanged',onGeometry)}catch{}}
  function refreshBridge(){
   const next=mode==='mini'?tg()?.WebApp:undefined;
   if(next!==app){detach();app=next;issuedFor=undefined;releasedFor=undefined;lastAttempt=-Infinity;previousFullscreen=undefined;try{app?.onEvent?.('fullscreenChanged',onFullscreen)}catch{}try{app?.onEvent?.('viewportChanged',onGeometry)}catch{}}
   const known=app?.platform?.toLowerCase();if(known&&known!=='unknown')platform=known;
  }
  function releaseOwned(){
   if(app&&issuedFor===app){issuedFor=undefined;try{app.unlockOrientation?.()}catch{}}
  }
  function sync(reapply=false){
   refreshBridge();
   const phone=phoneDevice(mode,platform);
   if(!phone){setBlocked(false);previousSideways=undefined;releaseOwned();return}
   const sideways=landscape(),returned=previousSideways===true&&!sideways;previousSideways=sideways;setBlocked(sideways);
   if(mode!=='mini'||!app||!phonePlatforms.includes(platform)||document.hidden||app.isActive===false)return;
   const fullscreenChanged=typeof app.isFullscreen==='boolean'&&app.isFullscreen!==previousFullscreen;previousFullscreen=app.isFullscreen;
   try{
    if(!app.lockOrientation||app.isVersionAtLeast?.('8.0')===false)return;
    if(sideways){
     // Never lock landscape. If an earlier lock survived a rotation, release
     // it once so the user can return to portrait; keep the existing guard.
     if(releasedFor!==app&&(issuedFor===app||app.isOrientationLocked===true)){
      releasedFor=app;issuedFor=undefined;app.unlockOrientation?.();
     }
     return;
    }
    releasedFor=undefined;
    const first=issuedFor!==app,now=performance.now();
    if(!first&&!reapply&&!returned&&!fullscreenChanged&&app.isOrientationLocked!==false)return;
    if(!first&&!returned&&!fullscreenChanged&&now-lastAttempt<150)return;
    lastAttempt=now;issuedFor=app;
    if(app.isOrientationLocked===true){
     // The SDK flag is not an independent native receipt. Replay the documented
     // idempotent native event on fullscreen/activation when the bridge exposes it.
     const bridge=tg()?.WebView;
     if(bridge?.postEvent)bridge.postEvent('web_app_toggle_orientation_lock',false,{locked:true});
     else app.lockOrientation();
    }else app.lockOrientation();
   }catch{/* Unsupported/failed clients retain the orientation guard. */}
  }
  function onGeometry(){sync()}
  function onFullscreen(){sync(true)}
  function onResume(){sync(true)}
  function attemptBrowserLock(){
   if(mode==='mini'||!phoneDevice(mode,platform)||!orientation?.lock||webLockPending||landscape())return;
   webLockPending=true;try{void orientation.lock('portrait').catch(()=>{}).finally(()=>{webLockPending=false})}catch{webLockPending=false}
  }
  sync(true);attemptBrowserLock();
  window.addEventListener('orientationchange',onGeometry);window.addEventListener('resize',onGeometry);orientation?.addEventListener?.('change',onGeometry);
  document.addEventListener('visibilitychange',onResume);window.addEventListener('anyminus:telegram-resume',onResume);
  document.addEventListener('pointerdown',attemptBrowserLock,{passive:true});
  return()=>{window.removeEventListener('orientationchange',onGeometry);window.removeEventListener('resize',onGeometry);orientation?.removeEventListener?.('change',onGeometry);document.removeEventListener('visibilitychange',onResume);window.removeEventListener('anyminus:telegram-resume',onResume);document.removeEventListener('pointerdown',attemptBrowserLock);detach();releaseOwned();setBlocked(false)};
 },[mode]);
 return blocked;
}
export function PortraitNotice(){return resolveInterfaceView(useInterfaceTemplateId(),portraitNoticeViews)();}
