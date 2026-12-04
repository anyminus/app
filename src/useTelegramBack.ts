import {useEffect,useRef} from 'react';
type BackButton={show:()=>unknown;hide:()=>unknown;onClick:(fn:()=>void)=>unknown;offClick:(fn:()=>void)=>unknown;isVisible?:boolean};
type NativeApp={BackButton?:BackButton;isVersionAtLeast?:(version:string)=>boolean;onEvent?:(event:string,fn:()=>void)=>unknown;offEvent?:(event:string,fn:()=>void)=>unknown};
export function useTelegramBack(mode:'checking'|'mini'|'browser',nested:boolean,routeKey:string,onBack:()=>void){
 const latest=useRef(onBack);latest.current=onBack;
 useEffect(()=>{
  if(mode!=='mini')return;
  let alive=true,button:BackButton|undefined,app:NativeApp|undefined,registered=false,timer:number|undefined,settleTimer:number|undefined,attempts=0;
  const hash=location.hash;
  const click=()=>{if(alive&&nested&&location.hash===hash)latest.current()};
  function unbind(){if(button&&registered)try{button.offClick(click)}catch{}registered=false}
  function detach(){unbind();if(button)try{button.hide()}catch{}button=undefined}
  function detachApp(){try{app?.offEvent?.('activated',activated)}catch{}app=undefined}
  function retry(){if(alive&&attempts<20&&timer===undefined){attempts++;timer=window.setTimeout(()=>{timer=undefined;attach()},500)}}
  function attach(force=false){
   if(!alive||location.hash!==hash)return;
   const candidateApp=(window as Window & {Telegram?:{WebApp?:NativeApp}}).Telegram?.WebApp;
   if(app!==candidateApp){detachApp();app=candidateApp;try{app?.onEvent?.('activated',activated)}catch{}}
   const candidate=app?.BackButton;
   if(candidate&&typeof candidate.show==='function'&&typeof candidate.hide==='function'&&typeof candidate.onClick==='function'&&typeof candidate.offClick==='function'){
    try{
     if(app?.isVersionAtLeast?.('6.1')===false){retry();return}
     if(button!==candidate){detach();button=candidate;force=true}
     if(!nested){unbind();button.hide();return}
     // After a native reload/activation, the JS cache can still report visible
     // while the actual native bridge or its handler has been reset. Rebind the
     // same callback and force a visibility transition through the public SDK.
     if(force){unbind();if(button.isVisible===true)button.hide()}
     if(!registered){button.onClick(click);registered=true}
     if(force||button.isVisible!==true)button.show();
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
   // Native activation/reload can settle after the initial lifecycle event.
   // One bounded follow-up, cancelled on navigation, never adds a listener twice.
   window.clearTimeout(settleTimer);
   settleTimer=window.setTimeout(()=>{settleTimer=undefined;attach(true)},250);
  }
  function activated(){resync()}
  function resume(){if(document.visibilityState!=='hidden')resync()}
  resync();
  window.addEventListener('focus',resume);window.addEventListener('pageshow',resume);document.addEventListener('visibilitychange',resume);
  return()=>{alive=false;window.clearTimeout(timer);window.clearTimeout(settleTimer);window.removeEventListener('focus',resume);window.removeEventListener('pageshow',resume);document.removeEventListener('visibilitychange',resume);detachApp();detach()};
 },[mode,nested,routeKey]);
 // Suppress in-page arrows during launch detection and for every Mini App,
 // even if the native SDK is missing, old, or temporarily fails.
 return mode!=='browser';
}
