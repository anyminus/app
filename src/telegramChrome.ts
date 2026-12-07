import {useEffect} from 'react';

type NativeChrome={setHeaderColor?:(color:string)=>void;setBackgroundColor?:(color:string)=>void;isVersionAtLeast?:(version:string)=>boolean;onEvent?:(event:string,callback:()=>void)=>void;offEvent?:(event:string,callback:()=>void)=>void};

// Telegram owns its native controls. Synchronize colors here; the supported
// BackButton API is managed separately by useTelegramBack.
export function useTelegramChrome(mode:'checking'|'mini'|'browser',theme:'dark'|'light'){
 useEffect(()=>{
  if(mode!=='mini')return;
  const native=()=> (window as Window & {Telegram?:{WebApp?:NativeChrome}}).Telegram?.WebApp;
  let app=native();
  const root=document.documentElement,base=theme==='light'?'#f8f7fc':'#101019';
  let previous='';
  function sync(force=false){
   if(!app)return;
   const tint=root.classList.contains('karaoke-edge-active')?root.style.getPropertyValue('--karaoke-edge-tint').trim():'';
   const color=/^#[0-9a-f]{6}$/i.test(tint)?tint:base;
   if(!force&&color===previous)return;previous=color;
   try{app.setHeaderColor?.(app.isVersionAtLeast?.('6.9')===false?'bg_color':color)}catch{try{app.setHeaderColor?.('bg_color')}catch{}}
   try{app.setBackgroundColor?.(color)}catch{}
  }
  const refresh=()=>{const next=native();if(app!==next){app?.offEvent?.('themeChanged',refresh);app?.offEvent?.('fullscreenChanged',refresh);app=next;app?.onEvent?.('themeChanged',refresh);app?.onEvent?.('fullscreenChanged',refresh)}sync(true)};
  const observer=new MutationObserver(()=>sync());
  observer.observe(root,{attributes:true,attributeFilter:['class','style','data-telegram-fullscreen']});
  app?.onEvent?.('themeChanged',refresh);app?.onEvent?.('fullscreenChanged',refresh);window.addEventListener('anyminus:telegram-resume',refresh);
  sync();
  return()=>{observer.disconnect();window.removeEventListener('anyminus:telegram-resume',refresh);app?.offEvent?.('themeChanged',refresh);app?.offEvent?.('fullscreenChanged',refresh)};
 },[mode,theme]);
}
