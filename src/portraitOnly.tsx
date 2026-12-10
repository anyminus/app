import {portraitNoticeViews} from './interface-templates/registries/portraitOnly';
import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {useEffect,useState} from 'react';
import {Smartphone} from 'lucide-react';
import {t as trUi} from './i18n.mjs';
type TelegramOrientation={platform?:string;isVersionAtLeast?:(v:string)=>boolean;lockOrientation?:()=>void;unlockOrientation?:()=>void;onEvent?:(event:string,callback:()=>void)=>void;offEvent?:(event:string,callback:()=>void)=>void};
type Orientation=ScreenOrientation&{lock?:(value:'portrait')=>Promise<void>};
export function usePortraitOnly(mode:'checking'|'mini'|'browser'){
 const [blocked,setBlocked]=useState(false);
 useEffect(()=>{
  if(mode==='checking')return;
  const app=(window as Window&{Telegram?:{WebApp?:TelegramOrientation}}).Telegram?.WebApp;
  const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1)|| (mode==='mini'&&['ios','android','android_x'].includes(app?.platform??''));
  // Device class controls orientation, while CSS viewport controls layout. iPadOS desktop UA is touch Mac.
  const ua=navigator.userAgent;
  const tablet=/iPad/i.test(ua)||(/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1)||(/Android/i.test(ua)&&(!/Mobile/i.test(ua)||Math.min(screen.width,screen.height)>=600));
  if(!mobile||tablet)return;
  const orientation=screen.orientation as Orientation|undefined;
  let nativeLocked=false,webLockPending=false;
  function landscape(){const type=orientation?.type;if(type)return type.startsWith('landscape');const angle=(window as Window&{orientation?:number}).orientation;return typeof angle==='number'?Math.abs(angle)===90:screen.width>screen.height}
  function sync(){
   const sideways=landscape();setBlocked(sideways);
   if(sideways){if(nativeLocked){try{app?.unlockOrientation?.()}catch{}nativeLocked=false}return}
   if(mode==='mini'&&!nativeLocked&&app?.lockOrientation&&app.isVersionAtLeast?.('8.0')!==false){try{app.lockOrientation();nativeLocked=true}catch{}}
  }
  function attemptBrowserLock(){if(mode==='mini'||!orientation?.lock||webLockPending||landscape())return;webLockPending=true;void orientation.lock('portrait').catch(()=>{}).finally(()=>{webLockPending=false})}
  sync();attemptBrowserLock();window.addEventListener('orientationchange',sync);window.addEventListener('resize',sync);orientation?.addEventListener?.('change',sync);document.addEventListener('visibilitychange',sync);document.addEventListener('pointerdown',attemptBrowserLock,{passive:true});app?.onEvent?.('fullscreenChanged',sync);app?.onEvent?.('viewportChanged',sync);
  return()=>{window.removeEventListener('orientationchange',sync);window.removeEventListener('resize',sync);orientation?.removeEventListener?.('change',sync);document.removeEventListener('visibilitychange',sync);document.removeEventListener('pointerdown',attemptBrowserLock);app?.offEvent?.('fullscreenChanged',sync);app?.offEvent?.('viewportChanged',sync);if(nativeLocked)try{app?.unlockOrientation?.()}catch{};setBlocked(false)};
 },[mode]);
 return blocked;
}
export function PortraitNotice(){return resolveInterfaceView(useInterfaceTemplateId(),portraitNoticeViews)();}
