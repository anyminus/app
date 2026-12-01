import {useEffect,useRef,useState} from 'react';
type BackButton={show:()=>unknown;hide:()=>unknown;onClick:(fn:()=>void)=>unknown;offClick:(fn:()=>void)=>unknown;isVisible?:boolean};
type NativeApp={BackButton?:BackButton;isVersionAtLeast?:(version:string)=>boolean};
export function useTelegramBack(mode:'checking'|'mini'|'browser',nested:boolean,routeKey:string,onBack:()=>void){
 const latest=useRef(onBack);latest.current=onBack;
 const [activeRoute,setActiveRoute]=useState<string|null>(null);
 useEffect(()=>{
  setActiveRoute(null);
  if(mode!=='mini')return;
  const app=(window as Window & {Telegram?:{WebApp?:NativeApp}}).Telegram?.WebApp;
  const button=app?.BackButton;
  if(!button||typeof button.show!=='function'||typeof button.hide!=='function'||typeof button.onClick!=='function'||typeof button.offClick!=='function')return;
  let alive=true,registered=false;const hash=location.hash;
  const click=()=>{if(alive&&location.hash===hash)latest.current()};
  try{
   if(app?.isVersionAtLeast?.('6.1')===false)return;
   if(!nested){button.hide();return}
   button.onClick(click);registered=true;button.show();
   if(button.isVisible===false)throw Error('Native back unavailable');
   setActiveRoute(routeKey);
  }catch{alive=false;if(registered)try{button.offClick(click)}catch{}try{button.hide()}catch{}return}
  return()=>{alive=false;if(registered)try{button.offClick(click)}catch{}try{button.hide()}catch{}};
 },[mode,nested,routeKey]);
 return mode==='mini'&&nested&&activeRoute===routeKey;
}
