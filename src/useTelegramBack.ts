import {useEffect,useRef} from 'react';
type BackButton={show:()=>unknown;hide:()=>unknown;onClick:(fn:()=>void)=>unknown;offClick:(fn:()=>void)=>unknown;isVisible?:boolean};
type NativeApp={BackButton?:BackButton;isVersionAtLeast?:(version:string)=>boolean};
export function useTelegramBack(mode:'checking'|'mini'|'browser',nested:boolean,routeKey:string,onBack:()=>void){
 const latest=useRef(onBack);latest.current=onBack;
 useEffect(()=>{
  if(mode!=='mini')return;
  let alive=true,button:BackButton|undefined,registered=false,timer:number|undefined,attempts=0;
  const hash=location.hash;
  const click=()=>{if(alive&&location.hash===hash)latest.current()};
  function detach(){if(button){if(registered)try{button.offClick(click)}catch{}try{button.hide()}catch{}}button=undefined;registered=false}
  function retry(){if(alive&&attempts++<20&&timer===undefined)timer=window.setTimeout(()=>{timer=undefined;attach()},500)}
  function attach(){
   if(!alive||location.hash!==hash)return;
   const app=(window as Window & {Telegram?:{WebApp?:NativeApp}}).Telegram?.WebApp;
   const candidate=app?.BackButton;
   if(candidate&&typeof candidate.show==='function'&&typeof candidate.hide==='function'&&typeof candidate.onClick==='function'&&typeof candidate.offClick==='function'){
    try{
     if(app?.isVersionAtLeast?.('6.1')===false){retry();return}
     if(button!==candidate){detach();button=candidate;if(nested){button.onClick(click);registered=true}}
     if(!nested){button.hide();return}
     // Native visibility can lag after the WebView reloads. Keep the listener
     // registered and retry show without reinstating an in-page back arrow.
     if(button.isVisible!==true)button.show();
     if(button.isVisible===false)retry();
     return;
    }catch{detach()}
   }
   retry();
  }
  const resume=()=>{if(document.visibilityState!=='hidden'){attempts=0;attach()}};
  attach();
  window.addEventListener('focus',resume);window.addEventListener('pageshow',resume);document.addEventListener('visibilitychange',resume);
  return()=>{alive=false;window.clearTimeout(timer);window.removeEventListener('focus',resume);window.removeEventListener('pageshow',resume);document.removeEventListener('visibilitychange',resume);detach()};
 },[mode,nested,routeKey]);
 // Suppress in-page arrows during launch detection and for every Mini App,
 // even if the native SDK is missing, old, or temporarily fails.
 return mode!=='browser';
}
