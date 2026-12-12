import {routeDiagnosticsSettingsViews,playerRouteDiagnosticsViews} from './interface-templates/registries/RouteDiagnostics';
import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {useState} from 'react';
import {t as trUi} from './i18n.mjs';
import {routeDiagnosticsEnabled,setRouteDiagnostics,routeReport,clearRouteLog} from './routeDiagnostics';
import type {useKaraokeOutputRoute} from './useKaraokeOutputRoute';
function useRouteDiagnosticsSettingsController(){
 const [enabled,setEnabled]=useState(routeDiagnosticsEnabled),[report,setReport]=useState<string|null>(null),[copied,setCopied]=useState(false);
 const title=trUi('Диагностика CarPlay');
 const changeEnabled=(value:boolean)=>{setRouteDiagnostics(value);setEnabled(value)};
 const openReport=()=>{setCopied(false);setReport(routeReport())};
 const clearReport=()=>{clearRouteLog();setReport(null)};
 const copyReport=()=>{if(report!==null)void navigator.clipboard?.writeText(report).then(()=>setCopied(true)).catch(()=>{})};
 return {changeEnabled,openReport,clearReport,copyReport,title,enabled,setEnabled,report,setReport,copied,setCopied};
}
export type RouteDiagnosticsSettingsViewModel=ReturnType<typeof useRouteDiagnosticsSettingsController>;
export function RouteDiagnosticsSettings(){
 const templateId=useInterfaceTemplateId();const model=useRouteDiagnosticsSettingsController();
 return resolveInterfaceView(templateId,routeDiagnosticsSettingsViews)(model);
}
export type PlayerRouteDiagnosticsViewModel=ReturnType<typeof useKaraokeOutputRoute>;
export function PlayerRouteDiagnostics(model:PlayerRouteDiagnosticsViewModel){
 const templateId=useInterfaceTemplateId();
 return resolveInterfaceView(templateId,playerRouteDiagnosticsViews)(model);
}
