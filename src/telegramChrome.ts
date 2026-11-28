import {useEffect} from 'react';

type NativeChrome={setHeaderColor?:(color:string)=>void;setBackgroundColor?:(color:string)=>void;isVersionAtLeast?:(version:string)=>boolean;onEvent?:(event:string,callback:()=>void)=>void;offEvent?:(event:string,callback:()=>void)=>void};

// Telegram owns its native controls. Only synchronize their contrast/background;
// never try to conceal or intercept close/menu controls.
export function useTelegramChrome(mode:'checking'|'mini'|'browser',theme:'dark'|'light'){
 useEffect(()=>{
  if(mode!=='mini')return;
  const app=(window as Window & {Telegram?:{WebApp?:NativeChrome}}).Telegram?.WebApp;
  if(!app)return;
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
  const refresh=()=>sync(true);
  const observer=new MutationObserver(()=>sync());
  observer.observe(root,{attributes:true,attributeFilter:['class','style','data-telegram-fullscreen']});
  app.onEvent?.('themeChanged',refresh);app.onEvent?.('fullscreenChanged',refresh);
  sync();
  return()=>{observer.disconnect();app.offEvent?.('themeChanged',refresh);app.offEvent?.('fullscreenChanged',refresh)};
 },[mode,theme]);
}
