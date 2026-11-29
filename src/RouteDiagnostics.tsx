import {useEffect,useRef,useState,type RefObject} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsRow,Switch} from './design-system';
import {t as trUi} from './i18n.mjs';
import type {RemoteAudio} from './RemoteAudio';
import {routeDiagnosticsEnabled,setRouteDiagnostics,routeReport,clearRouteLog,observeRoute,outputEvidence,noteDeviceChange,answerRoute,markStutter,latencyRoute} from './routeDiagnostics';
function RouteQuestion({onAnswer,onClose,switchOnYes}:{onAnswer:(answer:boolean)=>void;onClose:()=>void;switchOnYes:boolean}){
 const q=trUi('Вы подключены к CarPlay?');
 return <BottomSheet label={q} onClose={onClose}><div className="sheet-title"><h2>{q}</h2><IconButton label={trUi('Закрыть')} onClick={onClose}><X size={20}/></IconButton></div><p className="metadata">{trUi(switchOnYes?'При подтверждении включится совместимость с CarPlay.':'Подтвердите аудиовыход. Режим звука пока не изменится.')}</p><div className="ds-headphone-survey-actions"><Button variant="secondary" onClick={()=>onAnswer(true)}>{trUi('Да')}</Button><Button variant="secondary" onClick={()=>onAnswer(false)}>{trUi('Нет')}</Button></div></BottomSheet>
}
export function RouteDiagnosticsSettings(){
 const [enabled,setEnabled]=useState(routeDiagnosticsEnabled),[report,setReport]=useState<string|null>(null),[copied,setCopied]=useState(false);
 const title=trUi('Диагностика CarPlay');
 return <div className="route-diagnostics-settings"><SettingsRow><span>{title}</span><Switch checked={enabled} onChange={e=>{setRouteDiagnostics(e.target.checked);setEnabled(e.target.checked)}}/></SettingsRow><p className="metadata">{trUi('Сохраняет параметры аудиовыхода локально. Без микрофона и отправки на сервер.')}</p><div className="ds-headphone-survey-actions"><Button variant="secondary" onClick={()=>{setCopied(false);setReport(routeReport())}}>{trUi('Отчёт диагностики')}</Button><Button variant="secondary" onClick={()=>{clearRouteLog();setReport(null)}}>{trUi('Очистить отчёт')}</Button></div>{report!==null&&<BottomSheet label={trUi('Отчёт диагностики')} onClose={()=>setReport(null)}><div className="sheet-title"><h2>{trUi('Отчёт диагностики')}</h2><IconButton label={trUi('Закрыть')} onClick={()=>setReport(null)}><X size={20}/></IconButton></div><textarea aria-label={trUi('Отчёт диагностики')} className="route-diagnostics-report" readOnly value={report} onFocus={e=>e.target.select()}/><Button onClick={()=>void navigator.clipboard?.writeText(report).then(()=>setCopied(true)).catch(()=>{})}>{trUi(copied?'Скопировано':'Копировать')}</Button></BottomSheet>}</div>
}
export function PlayerRouteDiagnostics({audio,playing,ready,blocked,onAutoRoute}:{audio:RefObject<RemoteAudio|null>;playing:boolean;ready:boolean;blocked:boolean;onAutoRoute:(compatibility:boolean)=>void}){
 const [enabled,setEnabled]=useState(routeDiagnosticsEnabled),[question,setQuestion]=useState<string|null>(null);
 const applyRoute=useRef(onAutoRoute);applyRoute.current=onAutoRoute;const manualRoute=useRef<boolean|null>(null);
 const [marked,setMarked]=useState(false);const lastClock=useRef<{at:number;position:number;speed:number;pitch:number}|null>(null);
 useEffect(()=>{const changed=()=>setEnabled(routeDiagnosticsEnabled());window.addEventListener('anyminus-route-diagnostics',changed);return()=>window.removeEventListener('anyminus-route-diagnostics',changed)},[]);
 useEffect(()=>{if(blocked)setQuestion(null)},[blocked]);
 useEffect(()=>{
  if(!ready||!playing||blocked)return;
  let stopped=false,busy=false;lastClock.current=null;
  const sample=async()=>{if(stopped||busy||document.hidden||!audio.current?.playing||audio.current.nativeUpdating)return;
   const a=audio.current;busy=true;try{
    const devices=await outputEvidence();if(stopped||audio.current!==a||!a.playing||document.hidden)return;
    const now=performance.now(),position=a.position,speed=a.speed,pitch=a.pitch,prev=lastClock.current;lastClock.current={at:now,position,speed,pitch};
    const elapsed=prev?(now-prev.at)/1000:0,delta=prev?position-prev.position:0;
    const ratio=prev&&elapsed>.3&&elapsed<5&&prev.speed===speed&&prev.pitch===pitch&&delta>=0&&delta<elapsed*speed*2?Math.round(delta/(elapsed*speed)*100)/100:null;
    const reason=observeRoute(a.routeSample(),devices,ratio);
    if(reason==='auto-low'){setQuestion(old=>old==='high-output-latency'?null:old);if(a.autoRouteCompatibility&&manualRoute.current!==true)applyRoute.current(false);}
    else if(reason==='auto-confirmed'){if(!a.autoRouteCompatibility&&manualRoute.current!==false)applyRoute.current(true);}
    else if(reason)setQuestion(old=>reason==='high-output-latency'?reason:old??reason);
   }finally{busy=false}
  };
  const device=()=>{noteDeviceChange();void sample()};navigator.mediaDevices?.addEventListener?.('devicechange',device);
  const timer=window.setInterval(()=>void sample(),2000);void sample();
  return()=>{stopped=true;clearInterval(timer);navigator.mediaDevices?.removeEventListener?.('devicechange',device)};
 },[audio,playing,ready,blocked]);
 if(!ready||blocked)return null;
 const modal=question?<RouteQuestion switchOnYes={question==='high-output-latency'||(question==='manual'&&audio.current?.routeSample().mode==='auto')} onClose={()=>{if(question==='high-output-latency')latencyRoute.dismiss();setQuestion(null)}} onAnswer={answer=>{answerRoute(answer,question);const a=audio.current;const auto=question==='high-output-latency'&&a&&latencyRoute.answer(answer,a.routeSample());setQuestion(null);if(question==='manual'&&a?.routeSample().mode==='auto'){manualRoute.current=answer;applyRoute.current(answer);}else if(auto&&answer){manualRoute.current=null;applyRoute.current(true)}}}/>:null;
 const host=document.querySelector('.app');
 return <>{enabled&&<div className="route-diagnostics-controls ds-headphone-survey-actions"><Button variant="secondary" onClick={()=>setQuestion('manual')}>{trUi('Указать CarPlay')}</Button><Button variant="secondary" onClick={()=>{markStutter();setMarked(true)}}>{trUi(marked?'Сбой отмечен':'Отметить заикание')}</Button></div>}{modal&&(host?createPortal(modal,host):modal)}</>
}
