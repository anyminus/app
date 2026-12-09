import {useEffect,useRef,useState,type RefObject} from 'react';
import {X} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsRow,Switch} from '../../design-system';
import {t as trUi} from '../../i18n.mjs';
import type {RemoteAudio} from '../../RemoteAudio';
import {routeDiagnosticsEnabled,setRouteDiagnostics,routeReport,clearRouteLog,observeRoute,outputEvidence,noteDeviceChange,noteAutoRoute} from '../../routeDiagnostics';
import {createAutoRouteDetector} from '../../routeEvidence.mjs';
import type {PlayerRouteDiagnosticsViewModel} from '../../RouteDiagnostics';
export function renderDefaultPlayerRouteDiagnostics(model:PlayerRouteDiagnosticsViewModel){
 const {ready,blocked,status}=model;
 if(!ready||blocked)return null;
 return status?<p className="metadata" role="status">{trUi(status)}</p>:null;
}
