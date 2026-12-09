import {useEffect,useRef,useState,type RefObject} from 'react';
import {X} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsRow,Switch} from '../../design-system';
import {t as trUi} from '../../i18n.mjs';
import type {RemoteAudio} from '../../RemoteAudio';
import {routeDiagnosticsEnabled,setRouteDiagnostics,routeReport,clearRouteLog,observeRoute,outputEvidence,noteDeviceChange,noteAutoRoute} from '../../routeDiagnostics';
import {createAutoRouteDetector} from '../../routeEvidence.mjs';
import type {RouteDiagnosticsSettingsViewModel} from '../../RouteDiagnostics';
export function renderDefaultRouteDiagnosticsSettings(model:RouteDiagnosticsSettingsViewModel){
 const {title,enabled,setEnabled,report,setReport,copied,setCopied}=model;
 return <div className="route-diagnostics-settings"><SettingsRow><span>{title}</span><Switch checked={enabled} onChange={e=>{setRouteDiagnostics(e.target.checked);setEnabled(e.target.checked)}}/></SettingsRow><p className="metadata">{trUi('Сохраняет параметры аудиовыхода локально. Без микрофона и отправки на сервер.')}</p><div className="ds-headphone-survey-actions"><Button variant="secondary" onClick={()=>{setCopied(false);setReport(routeReport())}}>{trUi('Отчёт диагностики')}</Button><Button variant="secondary" onClick={()=>{clearRouteLog();setReport(null)}}>{trUi('Очистить отчёт')}</Button></div>{report!==null&&<BottomSheet label={trUi('Отчёт диагностики')} onClose={()=>setReport(null)}><div className="sheet-title"><h2>{trUi('Отчёт диагностики')}</h2><IconButton label={trUi('Закрыть')} onClick={()=>setReport(null)}><X size={20}/></IconButton></div><textarea aria-label={trUi('Отчёт диагностики')} className="route-diagnostics-report" readOnly value={report} onFocus={e=>e.target.select()}/><Button onClick={()=>void navigator.clipboard?.writeText(report).then(()=>setCopied(true)).catch(()=>{})}>{trUi(copied?'Скопировано':'Копировать')}</Button></BottomSheet>}</div>
}
