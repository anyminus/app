import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {House,Pause,Play} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsLink} from './design-system';
import shortcutAnimation from './brand/home-shortcut-animation-v1.gif';
import shortcutPoster from './brand/home-shortcut-poster-v1.jpg';
import {t as trUi} from './i18n.mjs';

export type HomeScreenStatus='unsupported'|'unknown'|'added'|'missed';
type Status=HomeScreenStatus|'checking';
export type HomeShortcutSdk={isVersionAtLeast?:(version:string)=>boolean;checkHomeScreenStatus?:(callback:(status:HomeScreenStatus)=>void)=>void;addToHomeScreen?:()=>void;onEvent?:(event:string,callback:()=>void)=>void;offEvent?:(event:string,callback:()=>void)=>void};
type Props={mode:'mini'|'checking'|'browser';sdk?:HomeShortcutSdk};
// Owner-requested global reminder reset for acceptance of the full-width illustration.
// Recheck native installation rather than relying on a previous campaign's suppression marker.
const offerKey='anyminus:home-shortcut-offer-v5',addedKey='anyminus:home-shortcut-confirmed-v4';
const memory=new Set<string>();
function saved(key:string){try{return memory.has(key)||localStorage.getItem(key)==='1'}catch{return memory.has(key)}}
function save(key:string){memory.add(key);try{localStorage.setItem(key,'1')}catch{}}

function native():HomeShortcutSdk|undefined{return (window as Window & {Telegram?:{WebApp?:HomeShortcutSdk}}).Telegram?.WebApp}
function supported(app:HomeShortcutSdk|undefined):app is HomeShortcutSdk & Required<Pick<HomeShortcutSdk,'checkHomeScreenStatus'|'addToHomeScreen'>>{
 try{return !!app&&typeof app.checkHomeScreenStatus==='function'&&typeof app.addToHomeScreen==='function'&&(!app.isVersionAtLeast||app.isVersionAtLeast('8.0'))}catch{return false}
}
function validStatus(value:unknown):value is HomeScreenStatus{return value==='unsupported'||value==='unknown'||value==='added'||value==='missed'}
function useNativeHomeShortcut({mode,sdk,refreshKey}:Props&{refreshKey?:string}){
 const [status,setStatus]=useState<Status>('checking'),[confirmed,setConfirmed]=useState(()=>saved(addedKey));
 useEffect(()=>{
  if(mode!=='mini'){setStatus('unsupported');return}
  let active=true,sequence=0,timeout=0,probe=0,attempt=0,bound:HomeShortcutSdk|undefined;
  const confirm=()=>{if(!sdk)save(addedKey);setConfirmed(true)};
  const added=()=>{sequence++;window.clearTimeout(timeout);if(active){confirm();setStatus('added')}};
  function unbind(){try{bound?.offEvent?.('homeScreenAdded',added);bound?.offEvent?.('activated',check)}catch{}bound=undefined}
  function check(){
   if(!active)return;
   window.clearTimeout(timeout);window.clearTimeout(probe);
   const id=++sequence,app=sdk??native();
   setStatus('checking');
   if(!supported(app)){
    if(!app?.checkHomeScreenStatus&&attempt++<20&&!sdk){probe=window.setTimeout(check,250);return}
    setStatus('unsupported');return
   }
   if(bound!==app){unbind();if(app.onEvent&&app.offEvent){bound=app;try{app.onEvent('homeScreenAdded',added);app.onEvent('activated',check)}catch{unbind()}}}
   timeout=window.setTimeout(()=>{if(active&&id===sequence){sequence++;setStatus('unknown')}},2500);
   try{app.checkHomeScreenStatus(value=>{if(active&&id===sequence){window.clearTimeout(timeout);if(value==='added')confirm();setStatus(validStatus(value)?value:'unknown')}})}
   catch{window.clearTimeout(timeout);if(active&&id===sequence)setStatus('unknown')}
  }
  const visible=()=>{if(document.visibilityState==='visible')check()};
  check();window.addEventListener('focus',check);document.addEventListener('visibilitychange',visible);
  return()=>{active=false;sequence++;window.clearTimeout(timeout);window.clearTimeout(probe);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',visible);unbind()};
 },[mode,sdk,refreshKey]);
 function request(){
  const app=sdk??native();
  if(mode!=='mini'||(status!=='missed'&&status!=='unknown')||!supported(app))return false;
  try{app.addToHomeScreen();return true}catch{return false}
 }
 return {status:mode==='mini'?status:'unsupported' as const,request,confirmed};
}
const ShortcutContext=createContext<ReturnType<typeof useNativeHomeShortcut>|null>(null);
// Mounted across all routes, for guests and authenticated Mini App users.
export function HomeShortcutProvider({mode,refreshKey,children}:Props&{refreshKey:string;children:ReactNode}){
 const value=useNativeHomeShortcut({mode,refreshKey});return <ShortcutContext.Provider value={value}>{children}</ShortcutContext.Provider>
}
function useHomeShortcut(props:Props){const shared=useContext(ShortcutContext);const local=useNativeHomeShortcut({...props,mode:shared?'browser':props.mode});return shared??local}

export function ProfileHomeShortcut(props:Props){
 const {status,request}=useHomeShortcut(props),[open,setOpen]=useState(false);
 useEffect(()=>{if(status==='added'||status==='unsupported')setOpen(false)},[status]);
 if(status!=='missed'&&status!=='unknown')return null;
 return <><SettingsLink icon={<House size={20}/>} label={trUi('Добавить на главный экран')} onClick={()=>setOpen(true)}/>{open&&<HomeShortcutPrompt presentation="sheet" request={request} onDismiss={()=>setOpen(false)}/>}</>
}
// The approved illustration is decorative; the dialog text and native button explain the action.
function HomeShortcutIllustration(){
 const [paused,setPaused]=useState(false);
 const [reducedMotion,setReducedMotion]=useState(()=>typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{
  if(typeof window.matchMedia!=='function')return;
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>setReducedMotion(preference.matches);
  update();preference.addEventListener('change',update);
  return()=>preference.removeEventListener('change',update);
 },[]);
 return <div className="home-shortcut-illustration">
  <picture>
   <img src={paused||reducedMotion?shortcutPoster:shortcutAnimation} alt="" width={358} height={358} decoding="async"/>
  </picture>
  <IconButton className="home-shortcut-motion-control" label={trUi(paused?'Продолжить анимацию':'Приостановить анимацию')} onClick={()=>setPaused(v=>!v)}>{paused?<Play size={18}/>:<Pause size={18}/>}</IconButton>
 </div>;
}
function mayOffer(persist:boolean){return !persist||(!saved(offerKey)&&!saved(addedKey))}
export function HomeShortcutOffer({persist=true,presentation='inline',...props}:Props&{persist?:boolean;presentation?:'inline'|'sheet'}){
 const {status,request,confirmed}=useHomeShortcut(props),[eligible]=useState(()=>mayOffer(persist)),[dismissed,setDismissed]=useState(false);
 const show=eligible&&!dismissed&&(!persist||!confirmed)&&(status==='missed'||status==='unknown');
 useEffect(()=>{if(show&&persist)save(offerKey)},[show,persist]);
 if(!show)return null;
 return <HomeShortcutPrompt presentation={presentation} request={request} onDismiss={()=>setDismissed(true)}/>;
}
// Both entry points share exactly the same sheet, artwork and native action.
function HomeShortcutPrompt({presentation,request,onDismiss}:{presentation:'inline'|'sheet';request:()=>boolean;onDismiss:()=>void}){
 const [failed,setFailed]=useState(false);
 const title=trUi('Твоё караоке всегда под рукой');
 const actions=<><p className="metadata">{trUi('Добавь AnyMinus на главный экран телефона, чтобы открывать его одним нажатием.')}</p>{presentation==='sheet'&&<HomeShortcutIllustration/>}<Button variant="secondary" onClick={()=>{if(request())onDismiss();else setFailed(true)}}>{trUi('Добавить на экран')}</Button><Button variant="secondary" onClick={onDismiss}>{trUi('Позже')}</Button>{failed&&<p role="status" className="metadata">{trUi('Не удалось открыть добавление ярлыка. Попробуй ещё раз.')}</p>}</>;
 if(presentation==='sheet')return <BottomSheet label={title} onClose={onDismiss}><h2>{title}</h2>{actions}</BottomSheet>;
 return <section className="home-shortcut-prompt" aria-label={title}><strong>{title}</strong>{actions}</section>
}
