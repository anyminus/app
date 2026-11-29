type HapticApp={HapticFeedback?:{selectionChanged?:()=>void};isVersionAtLeast?:(v:string)=>boolean};
export function selectionHaptic(mini:boolean){
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 try{
  if(mini){const app=(window as Window&{Telegram?:{WebApp?:HapticApp}}).Telegram?.WebApp;if(app?.isVersionAtLeast&&!app.isVersionAtLeast('6.1'))return;app?.HapticFeedback?.selectionChanged?.();return}
  if(typeof navigator.vibrate==='function')navigator.vibrate(8);
 }catch{/* Optional platform capability must never block navigation. */}
}
