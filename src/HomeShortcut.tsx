import {useEffect,useState} from 'react';
import {House} from 'lucide-react';
import {Button,SettingsLink} from './design-system';
import {t as trUi} from './i18n.mjs';

export type HomeScreenStatus='unsupported'|'unknown'|'added'|'missed';
type Status=HomeScreenStatus|'checking';
export type HomeShortcutSdk={isVersionAtLeast?:(version:string)=>boolean;checkHomeScreenStatus?:(callback:(status:HomeScreenStatus)=>void)=>void;addToHomeScreen?:()=>void;onEvent?:(event:string,callback:()=>void)=>void;offEvent?:(event:string,callback:()=>void)=>void};
type Props={mode:'mini'|'checking'|'browser';sdk?:HomeShortcutSdk};
const offerKey='anyminus:home-shortcut-offer-v1';
function native():HomeShortcutSdk|undefined{return (window as Window & {Telegram?:{WebApp?:HomeShortcutSdk}}).Telegram?.WebApp}
function supported(app:HomeShortcutSdk|undefined):app is HomeShortcutSdk & Required<Pick<HomeShortcutSdk,'checkHomeScreenStatus'|'addToHomeScreen'>>{
 try{return !!app&&typeof app.checkHomeScreenStatus==='function'&&typeof app.addToHomeScreen==='function'&&(!app.isVersionAtLeast||app.isVersionAtLeast('8.0'))}catch{return false}
}
function validStatus(value:unknown):value is HomeScreenStatus{return value==='unsupported'||value==='unknown'||value==='added'||value==='missed'}
function useHomeShortcut({mode,sdk}:Props){
 const [status,setStatus]=useState<Status>('checking');
 useEffect(()=>{
  if(mode!=='mini'){setStatus('unsupported');return}
  let active=true,sequence=0,timeout=0,probe=0,attempt=0,bound:HomeShortcutSdk|undefined;
  const added=()=>{sequence++;window.clearTimeout(timeout);if(active)setStatus('added')};
  function unbind(){try{bound?.offEvent?.('homeScreenAdded',added);bound?.offEvent?.('activated',check)}catch{}bound=undefined}
  function check(){
   if(!active)return;
   window.clearTimeout(timeout);window.clearTimeout(probe);
   const id=++sequence,app=sdk??native();
   if(!supported(app)){
    if(!app?.checkHomeScreenStatus&&attempt++<20&&!sdk){probe=window.setTimeout(check,250);return}
    setStatus('unsupported');return
   }
   if(bound!==app){unbind();if(app.onEvent&&app.offEvent){bound=app;try{app.onEvent('homeScreenAdded',added);app.onEvent('activated',check)}catch{unbind()}}}
   timeout=window.setTimeout(()=>{if(active&&id===sequence){sequence++;setStatus('unsupported')}},2500);
   try{app.checkHomeScreenStatus(value=>{if(active&&id===sequence){window.clearTimeout(timeout);setStatus(validStatus(value)?value:'unsupported')}})}
   catch{window.clearTimeout(timeout);if(active&&id===sequence)setStatus('unsupported')}
  }
  const visible=()=>{if(document.visibilityState==='visible')check()};
  check();window.addEventListener('focus',check);document.addEventListener('visibilitychange',visible);
  return()=>{active=false;sequence++;window.clearTimeout(timeout);window.clearTimeout(probe);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',visible);unbind()};
 },[mode,sdk]);
 function request(){
  const app=sdk??native();
  if(mode!=='mini'||(status!=='missed'&&status!=='unknown')||!supported(app))return false;
  try{app.addToHomeScreen();return true}catch{return false}
 }
 return {status:mode==='mini'?status:'unsupported',request};
}
export function ProfileHomeShortcut(props:Props){
 const {status,request}=useHomeShortcut(props),[failed,setFailed]=useState(false);
 if(status!=='missed'&&status!=='unknown')return null;
 return <><SettingsLink icon={<House size={20}/>} label={trUi('Добавить на главный экран')} onClick={()=>setFailed(!request())}/>{failed&&<p className="metadata" role="status">{trUi('Не удалось открыть добавление ярлыка. Попробуй ещё раз.')}</p>}</>
}
function mayOffer(persist:boolean){if(!persist)return true;try{return localStorage.getItem(offerKey)!=='1'}catch{return false}}
export function HomeShortcutOffer({persist=true,...props}:Props&{persist?:boolean}){
 const {status,request}=useHomeShortcut(props),[eligible]=useState(()=>mayOffer(persist)),[dismissed,setDismissed]=useState(false),[failed,setFailed]=useState(false);
 const show=eligible&&!dismissed&&status==='missed';
 useEffect(()=>{if(show&&persist){try{localStorage.setItem(offerKey,'1')}catch{setDismissed(true)}}},[show,persist]);
 if(!show)return null;
 const title=trUi('Твоё караоке всегда под рукой');
 return <section className="home-shortcut-prompt" aria-label={title}><strong>{title}</strong><p className="metadata">{trUi('Добавь AnyMinus на главный экран телефона, чтобы открывать его одним нажатием.')}</p><Button variant="secondary" onClick={()=>{if(request())setDismissed(true);else setFailed(true)}}>{trUi('Добавить на экран')}</Button><Button variant="secondary" onClick={()=>setDismissed(true)}>{trUi('Позже')}</Button>{failed&&<p role="status" className="metadata">{trUi('Не удалось открыть добавление ярлыка. Попробуй ещё раз.')}</p>}</section>
}
