import {useEffect,useRef,useState,type RefObject} from 'react';
import {X} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsRow,Switch} from './design-system';
import {t as trUi} from './i18n.mjs';
import type {RemoteAudio} from './RemoteAudio';
import {routeDiagnosticsEnabled,setRouteDiagnostics,routeReport,clearRouteLog,observeRoute,outputEvidence,noteDeviceChange,noteAutoRoute,markStutter} from './routeDiagnostics';
import {createAutoRouteDetector} from './routeEvidence.mjs';
export function RouteDiagnosticsSettings(){
 const [enabled,setEnabled]=useState(routeDiagnosticsEnabled),[report,setReport]=useState<string|null>(null),[copied,setCopied]=useState(false);
 const title=trUi('Диагностика CarPlay');
 return <div className="route-diagnostics-settings"><SettingsRow><span>{title}</span><Switch checked={enabled} onChange={e=>{setRouteDiagnostics(e.target.checked);setEnabled(e.target.checked)}}/></SettingsRow><p className="metadata">{trUi('Сохраняет параметры аудиовыхода локально. Без микрофона и отправки на сервер.')}</p><div className="ds-headphone-survey-actions"><Button variant="secondary" onClick={()=>{setCopied(false);setReport(routeReport())}}>{trUi('Отчёт диагностики')}</Button><Button variant="secondary" onClick={()=>{clearRouteLog();setReport(null)}}>{trUi('Очистить отчёт')}</Button></div>{report!==null&&<BottomSheet label={trUi('Отчёт диагностики')} onClose={()=>setReport(null)}><div className="sheet-title"><h2>{trUi('Отчёт диагностики')}</h2><IconButton label={trUi('Закрыть')} onClick={()=>setReport(null)}><X size={20}/></IconButton></div><textarea aria-label={trUi('Отчёт диагностики')} className="route-diagnostics-report" readOnly value={report} onFocus={e=>e.target.select()}/><Button onClick={()=>void navigator.clipboard?.writeText(report).then(()=>setCopied(true)).catch(()=>{})}>{trUi(copied?'Скопировано':'Копировать')}</Button></BottomSheet>}</div>
}
export function PlayerRouteDiagnostics({audio,playing,ready,blocked,onAutoRoute}:{audio:RefObject<RemoteAudio|null>;playing:boolean;ready:boolean;blocked:boolean;onAutoRoute:(compatibility:boolean)=>void}){
 const [enabled,setEnabled]=useState(routeDiagnosticsEnabled),[status,setStatus]=useState<string|null>(null);
 const applyRoute=useRef(onAutoRoute);applyRoute.current=onAutoRoute;
 const detector=useRef(createAutoRouteDetector()),owner=useRef<RemoteAudio|null>(null),lastNative=useRef(false);
 const [marked,setMarked]=useState(false);const lastClock=useRef<{at:number;position:number;speed:number;pitch:number}|null>(null);
 useEffect(()=>{const changed=()=>setEnabled(routeDiagnosticsEnabled());window.addEventListener('anyminus-route-diagnostics',changed);return()=>window.removeEventListener('anyminus-route-diagnostics',changed)},[]);
 useEffect(()=>{if(!status)return;const timer=window.setTimeout(()=>setStatus(null),3500);return()=>clearTimeout(timer)},[status]);
 useEffect(()=>{
  if(!ready||!playing||blocked)return;
  let stopped=false,busy=false;lastClock.current=null;
  const sample=async()=>{if(stopped||busy||document.hidden||!audio.current?.playing||audio.current.nativeUpdating)return;
   const a=audio.current;busy=true;try{
    const devices=await outputEvidence();if(stopped||audio.current!==a||!a.playing||document.hidden)return;
    if(owner.current!==a){owner.current=a;detector.current.reset();lastNative.current=a.autoRouteCompatibility;lastClock.current=null;}
    if(lastNative.current!==a.autoRouteCompatibility){lastNative.current=a.autoRouteCompatibility;setStatus(a.autoRouteCompatibility?'Режим CarPlay активирован':'Обычный режим воспроизведения восстановлен');lastClock.current=null;}
    const now=performance.now(),position=a.position,speed=a.speed,pitch=a.pitch,prev=lastClock.current;lastClock.current={at:now,position,speed,pitch};
    const elapsed=prev?(now-prev.at)/1000:0,delta=prev?position-prev.position:0;
    const ratio=prev&&elapsed>.3&&elapsed<5&&prev.speed===speed&&prev.pitch===pitch&&delta>=0&&delta<elapsed*speed*2?Math.round(delta/(elapsed*speed)*100)/100:null;
    const value=observeRoute(a.routeSample(),devices,ratio),reason=detector.current.sample(value,now);
    if(reason){const next=reason!=='carplay-output-name-lost';if(a.autoRouteCompatibility!==next){noteAutoRoute(reason,next);applyRoute.current(next);}}
   }finally{busy=false}
  };
  const device=()=>{noteDeviceChange();void sample()};navigator.mediaDevices?.addEventListener?.('devicechange',device);
  const timer=window.setInterval(()=>void sample(),2000);void sample();
  return()=>{stopped=true;clearInterval(timer);navigator.mediaDevices?.removeEventListener?.('devicechange',device)};
 },[audio,playing,ready,blocked]);
 if(!ready||blocked)return null;
 return <>{status&&<p className="metadata" role="status">{trUi(status)}</p>}{(enabled||(playing&&audio.current?.routeSample().mode==='auto'&&!audio.current?.autoRouteCompatibility))&&<div className="route-diagnostics-controls ds-headphone-survey-actions"><Button variant="secondary" onClick={()=>{markStutter();setMarked(true);const a=audio.current;if(a?.routeSample().mode==='auto'&&!a.autoRouteCompatibility&&a.playing){noteAutoRoute('reported-audible-stutter',true);applyRoute.current(true)}}}>{trUi(marked?'Сбой отмечен':'Отметить заикание')}</Button></div>}</>
}
