import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {House,Pause,Play} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsLink} from './design-system';
import shortcutAnimation from './brand/home-shortcut-animation-v1.gif';
import shortcutPoster from './brand/home-shortcut-poster-v1.jpg';
import {t as trUi} from './i18n.mjs';
import {enqueueShortcutEvent,type ShortcutPlacement} from './analytics';
import {observeShortcutStatus} from './shortcutObservation.mjs';

export type HomeScreenStatus='unsupported'|'unknown'|'added'|'missed';
type Status=HomeScreenStatus|'checking';
export type HomeShortcutSdk={isVersionAtLeast?:(version:string)=>boolean;checkHomeScreenStatus?:(callback:(status:HomeScreenStatus)=>void)=>void;addToHomeScreen?:()=>void;onEvent?:(event:string,callback:()=>void)=>void;offEvent?:(event:string,callback:()=>void)=>void};
type Props={mode:'mini'|'checking'|'browser';sdk?:HomeShortcutSdk};
// Owner-requested global reminder reset for acceptance of the full-width illustration.
// Recheck native installation rather than relying on a previous campaign's suppression marker.
const offerKey='anyminus:home-shortcut-offer-v5',addedKey='anyminus:home-shortcut-confirmed-v4';
const memory=new Set<string>();
const observationKey='anyminus:home-shortcut-observation-v1';
let observation:{previous:'added'|'missed'|null;everAdded:boolean}={previous:null,everAdded:false};
let observationLoaded=false;
let lastStatus:HomeScreenStatus|null=null;
function reportStatus(status:HomeScreenStatus){
 if(!observationLoaded){observationLoaded=true;try{const x=JSON.parse(localStorage.getItem(observationKey)||'null');if(x&&(x.previous==='added'||x.previous==='missed')&&typeof x.everAdded==='boolean')observation=x}catch{}}
 if(lastStatus!==status){lastStatus=status;enqueueShortcutEvent(('status_'+status) as 'status_added'|'status_missed'|'status_unknown'|'status_unsupported','device')}
 const next=observeShortcutStatus(observation.previous,observation.everAdded,status);
 for(const event of next.events)enqueueShortcutEvent(event as 'observed_install'|'observed_reinstall'|'observed_removal','device');
 if(next.previous!==observation.previous||next.everAdded!==observation.everAdded){observation={previous:next.previous as 'added'|'missed'|null,everAdded:next.everAdded};try{localStorage.setItem(observationKey,JSON.stringify(observation))}catch{}}
}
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
  const update=(value:HomeScreenStatus)=>{if(!sdk)reportStatus(value);setStatus(value)};
  const added=()=>{sequence++;window.clearTimeout(timeout);if(active){if(!sdk)enqueueShortcutEvent('native_added','device');confirm();update('added')}};
  const failed=()=>{if(active&&!sdk)enqueueShortcutEvent('native_failed','device')};
  function unbind(){try{bound?.offEvent?.('homeScreenAdded',added);bound?.offEvent?.('homeScreenFailed',failed);bound?.offEvent?.('activated',check)}catch{}bound=undefined}
  function check(){
   if(!active)return;
   window.clearTimeout(timeout);window.clearTimeout(probe);
   const id=++sequence,app=sdk??native();
   setStatus('checking');
   if(!supported(app)){
    if(!app?.checkHomeScreenStatus&&attempt++<20&&!sdk){probe=window.setTimeout(check,250);return}
    update('unsupported');return
   }
   if(bound!==app){unbind();if(app.onEvent&&app.offEvent){bound=app;try{app.onEvent('homeScreenAdded',added);app.onEvent('homeScreenFailed',failed);app.onEvent('activated',check)}catch{unbind()}}}
   timeout=window.setTimeout(()=>{if(active&&id===sequence){sequence++;update('unknown')}},2500);
   try{app.checkHomeScreenStatus(value=>{if(active&&id===sequence){window.clearTimeout(timeout);if(value==='added')confirm();update(validStatus(value)?value:'unknown')}})}
   catch{window.clearTimeout(timeout);if(active&&id===sequence)update('unknown')}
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
 return <><SettingsLink icon={<House size={20}/>} label={trUi('Добавить на главный экран')} onClick={()=>{if(!props.sdk)enqueueShortcutEvent('profile_opened','profile');setOpen(true)}}/>{open&&<HomeShortcutPrompt presentation="sheet" placement="profile" telemetry={!props.sdk} request={request} onDismiss={()=>setOpen(false)}/>}</>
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
 useEffect(()=>{if(show&&persist){save(offerKey);if(!props.sdk)enqueueShortcutEvent('offer_shown',presentation==='sheet'?'exit':'completion')}},[show,persist,props.sdk,presentation]);
 if(!show)return null;
 return <HomeShortcutPrompt presentation={presentation} placement={presentation==='sheet'?'exit':'completion'} telemetry={persist&&!props.sdk} request={request} onDismiss={()=>setDismissed(true)}/>;
}
// Both entry points share exactly the same sheet, artwork and native action.
function HomeShortcutPrompt({presentation,placement,telemetry,request,onDismiss}:{presentation:'inline'|'sheet';placement:ShortcutPlacement;telemetry:boolean;request:()=>boolean;onDismiss:()=>void}){
 const [failed,setFailed]=useState(false);
 const title=trUi('Твоё караоке всегда под рукой');
 const actions=<><p className="metadata">{trUi('Добавь AnyMinus на главный экран телефона, чтобы открывать его одним нажатием.')}</p>{presentation==='sheet'&&<HomeShortcutIllustration/>}<Button variant="secondary" onClick={()=>{if(telemetry)enqueueShortcutEvent('add_requested',placement);if(request())onDismiss();else{if(telemetry)enqueueShortcutEvent('request_error',placement);setFailed(true)}}}>{trUi('Добавить на экран')}</Button><Button variant="secondary" onClick={()=>{if(telemetry)enqueueShortcutEvent('later',placement);onDismiss()}}>{trUi('Позже')}</Button>{failed&&<p role="status" className="metadata">{trUi('Не удалось открыть добавление ярлыка. Попробуй ещё раз.')}</p>}</>;
 if(presentation==='sheet')return <BottomSheet label={title} onClose={()=>{if(telemetry)enqueueShortcutEvent('dismissed',placement);onDismiss()}}><h2>{title}</h2>{actions}</BottomSheet>;
 return <section className="home-shortcut-prompt" aria-label={title}><strong>{title}</strong>{actions}</section>
}
