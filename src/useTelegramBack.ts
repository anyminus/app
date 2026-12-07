import {useLayoutEffect,useRef} from 'react';
type BackButton={show:()=>unknown;hide:()=>unknown;onClick:(fn:()=>void)=>unknown;offClick:(fn:()=>void)=>unknown;isVisible?:boolean};
type NativeBridge={postEvent?:(event:string,callback:false,params:{is_visible:boolean})=>void};
type NativeApp={BackButton?:BackButton;isVersionAtLeast?:(version:string)=>boolean;onEvent?:(event:string,fn:()=>void)=>unknown;offEvent?:(event:string,fn:()=>void)=>unknown};
export function useTelegramBack(mode:'checking'|'mini'|'browser',nested:boolean,routeKey:string,onBack:()=>void){
 const latest=useRef({nested,routeKey,onBack});latest.current={nested,routeKey,onBack};
 const synchronize=useRef<(()=>void)|null>(null);
 // Keep one bridge subscription for the lifetime of the Mini App. A nested
 // route change must not briefly hide the native button or detach its callback.
 useLayoutEffect(()=>{
  if(mode!=='mini')return;
  let alive=true,button:BackButton|undefined,app:NativeApp|undefined,registered=false,timer:number|undefined,settleTimer:number|undefined,attempts=0;
  const click=()=>{const state=latest.current;if(alive&&state.nested&&location.hash===state.routeKey)state.onBack()};
  function unbind(){if(button&&registered)try{button.offClick(click)}catch{}registered=false}
  function detach(hide=false){unbind();if(hide&&button)try{button.hide()}catch{}button=undefined}
  function detachApp(){try{app?.offEvent?.('activated',activated)}catch{}app=undefined}
  function retry(){if(alive&&attempts<20&&timer===undefined){attempts++;timer=window.setTimeout(()=>{timer=undefined;attach()},500)}}
  function attach(force=false){
   if(!alive)return;
   const candidateApp=(window as Window & {Telegram?:{WebApp?:NativeApp}}).Telegram?.WebApp;
   if(app!==candidateApp){detachApp();app=candidateApp;try{app?.onEvent?.('activated',activated)}catch{}}
   const candidate=app?.BackButton;
   if(candidate&&typeof candidate.show==='function'&&typeof candidate.hide==='function'&&typeof candidate.onClick==='function'&&typeof candidate.offClick==='function'){
    try{
     if(app?.isVersionAtLeast?.('6.1')===false){retry();return}
     if(button!==candidate){detach();button=candidate;force=true}
     if(!latest.current.nested){unbind();button.hide();return}
     if(force)unbind();
      const wasVisible=button.isVisible===true;
     if(!registered){button.onClick(click);registered=true}
     if(force||!wasVisible)button.show();
      // The SDK may cache isVisible=true even after the host has lost the state.
      // Replay the documented native event directly, never hide/show on resume.
      if(force&&wasVisible){
       const bridge=(window as Window & {Telegram?:{WebView?:NativeBridge}}).Telegram?.WebView;
       bridge?.postEvent?.('web_app_setup_back_button',false,{is_visible:true});
      }
     if(button.isVisible===false)retry();
     return;
    }catch{detach()}
   }
   retry();
  }
  function resync(){
   if(!alive)return;
   attempts=0;window.clearTimeout(timer);timer=undefined;
   attach(true);
   // A native activation can settle after the initial lifecycle event.
   // Consult the latest route on the bounded follow-up, not a stale closure.
   window.clearTimeout(settleTimer);
   settleTimer=window.setTimeout(()=>{settleTimer=undefined;attach(true)},250);
  }
  function activated(){resync()}
  function resume(){if(document.visibilityState!=='hidden')resync()}
  function bridgeChanged(){if(document.visibilityState!=='hidden'&&app!==(window as Window & {Telegram?:{WebApp?:NativeApp}}).Telegram?.WebApp)resync()}
  synchronize.current=()=>{attempts=0;window.clearTimeout(timer);timer=undefined;attach()};
  resync();
  window.addEventListener('focus',resume);window.addEventListener('pageshow',resume);window.addEventListener('anyminus:telegram-resume',bridgeChanged);document.addEventListener('visibilitychange',resume);
  return()=>{alive=false;synchronize.current=null;window.clearTimeout(timer);window.clearTimeout(settleTimer);window.removeEventListener('focus',resume);window.removeEventListener('pageshow',resume);window.removeEventListener('anyminus:telegram-resume',bridgeChanged);document.removeEventListener('visibilitychange',resume);detachApp();detach(true)};
 },[mode]);
 useLayoutEffect(()=>{synchronize.current?.()},[mode,nested,routeKey]);
 // Suppress in-page arrows during launch detection and for every Mini App,
 // even if the native SDK is missing, old, or temporarily fails.
 return mode!=='browser';
}
