import {useEffect,useRef,useState,type RefObject} from 'react';
import {X} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsRow,Switch} from './design-system';
import {t as trUi} from './i18n.mjs';
import type {RemoteAudio} from './RemoteAudio';
import {routeDiagnosticsEnabled,setRouteDiagnostics,routeReport,clearRouteLog,observeRoute,outputEvidence,noteDeviceChange,noteAutoRoute} from './routeDiagnostics';
import {createAutoRouteDetector} from './routeEvidence.mjs';
export function RouteDiagnosticsSettings(){
 const [enabled,setEnabled]=useState(routeDiagnosticsEnabled),[report,setReport]=useState<string|null>(null),[copied,setCopied]=useState(false);
 const title=trUi('Диагностика CarPlay');
 return <div className="route-diagnostics-settings"><SettingsRow><span>{title}</span><Switch checked={enabled} onChange={e=>{setRouteDiagnostics(e.target.checked);setEnabled(e.target.checked)}}/></SettingsRow><p className="metadata">{trUi('Сохраняет параметры аудиовыхода локально. Без микрофона и отправки на сервер.')}</p><div className="ds-headphone-survey-actions"><Button variant="secondary" onClick={()=>{setCopied(false);setReport(routeReport())}}>{trUi('Отчёт диагностики')}</Button><Button variant="secondary" onClick={()=>{clearRouteLog();setReport(null)}}>{trUi('Очистить отчёт')}</Button></div>{report!==null&&<BottomSheet label={trUi('Отчёт диагностики')} onClose={()=>setReport(null)}><div className="sheet-title"><h2>{trUi('Отчёт диагностики')}</h2><IconButton label={trUi('Закрыть')} onClick={()=>setReport(null)}><X size={20}/></IconButton></div><textarea aria-label={trUi('Отчёт диагностики')} className="route-diagnostics-report" readOnly value={report} onFocus={e=>e.target.select()}/><Button onClick={()=>void navigator.clipboard?.writeText(report).then(()=>setCopied(true)).catch(()=>{})}>{trUi(copied?'Скопировано':'Копировать')}</Button></BottomSheet>}</div>
}
export function PlayerRouteDiagnostics({audio,playing,ready,blocked,isSeeking,onAutoRoute}:{audio:RefObject<RemoteAudio|null>;playing:boolean;ready:boolean;blocked:boolean;isSeeking:()=>boolean;onAutoRoute:(compatibility:boolean)=>void}){
 const [status,setStatus]=useState<string|null>(null);
 const applyRoute=useRef(onAutoRoute);applyRoute.current=onAutoRoute;const seeking=useRef(isSeeking);seeking.current=isSeeking;
 const detector=useRef(createAutoRouteDetector()),owner=useRef<RemoteAudio|null>(null),lastNative=useRef(false);
 const lastClock=useRef<{at:number;position:number;speed:number;pitch:number}|null>(null);
 useEffect(()=>{if(!status)return;const timer=window.setTimeout(()=>setStatus(null),3500);return()=>clearTimeout(timer)},[status]);
 useEffect(()=>{
  if(!ready||!playing||blocked)return;
  let stopped=false,busy=false,queued=false,revision=0,lastLog=-Infinity,lastDevice=-Infinity,deviceAt=-Infinity;
  const empty={outputCount:null,outputLabelsVisible:false,carPlayLabel:false};
  let devices:Awaited<ReturnType<typeof outputEvidence>>=empty;
  lastClock.current=null;detector.current.suspend();
  const refreshDevices=async()=>{if(stopped||document.hidden)return;if(busy){queued=true;return}busy=true;
   try{const value=await outputEvidence();if(!stopped&&!document.hidden){devices=value;deviceAt=performance.now();revision++}}
   finally{busy=false;if(queued&&!stopped){queued=false;void refreshDevices()}}
  };
  const reset=()=>{lastClock.current=null;detector.current.suspend()};
  const sample=()=>{
   const a=audio.current;if(stopped||document.hidden||!a||(!a.playing&&!a.interrupted)||a.nativeUpdating||seeking.current()){reset();return}
   if(owner.current!==a){owner.current=a;detector.current.reset();lastNative.current=a.autoRouteCompatibility;lastClock.current=null;}
   if(lastNative.current!==a.autoRouteCompatibility){lastNative.current=a.autoRouteCompatibility;setStatus(a.autoRouteCompatibility?'Режим CarPlay активирован':'Обычный режим воспроизведения восстановлен');lastClock.current=null;detector.current.suspend();}
   const now=performance.now(),log=now-lastLog>=2000;
   if(!a.automaticRouteMonitoring&&!a.autoRouteCompatibility&&!log)return;
   const position=a.position,speed=a.speed,pitch=a.pitch,prev=lastClock.current;lastClock.current={at:now,position,speed,pitch};
   const elapsed=prev?(now-prev.at)/1000:0,delta=prev?position-prev.position:0;
   const ratio=prev&&elapsed>=.2&&elapsed<=1&&prev.speed===speed&&prev.pitch===pitch&&delta>=0&&delta<elapsed*speed*2?Math.round(delta/(elapsed*speed)*100)/100:null;
   if(log)lastLog=now;
   const known=now-deviceAt<=4500?devices:empty;
   const value=observeRoute(a.routeSample(),known,ratio,log);
   const reason=detector.current.sample({...value,playing:a.playing||a.interrupted,interrupted:a.interrupted&&!value.native,recentDeviceChange:now-lastDevice<=1500,deviceRevision:revision},now);
   if(reason){const next=reason!=='carplay-output-name-lost';if(a.autoRouteCompatibility!==next){noteAutoRoute(reason,next);applyRoute.current(next);}}
  };
  const device=()=>{lastDevice=performance.now();devices=empty;deviceAt=-Infinity;revision++;noteDeviceChange();void refreshDevices()};
  const visibility=()=>{reset();devices=empty;deviceAt=-Infinity;revision++;if(!document.hidden)void refreshDevices()};
  navigator.mediaDevices?.addEventListener?.('devicechange',device);document.addEventListener('visibilitychange',visibility);
  const timer=window.setInterval(sample,250),deviceTimer=window.setInterval(()=>void refreshDevices(),2000);
  void refreshDevices();sample();
  return()=>{stopped=true;clearInterval(timer);clearInterval(deviceTimer);navigator.mediaDevices?.removeEventListener?.('devicechange',device);document.removeEventListener('visibilitychange',visibility);reset()};
 },[audio,playing,ready,blocked]);
 if(!ready||blocked)return null;
 return status?<p className="metadata" role="status">{trUi(status)}</p>:null;
}
