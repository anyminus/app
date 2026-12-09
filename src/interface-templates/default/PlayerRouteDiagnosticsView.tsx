import {t as trUi} from '../../i18n.mjs';
import type {PlayerRouteDiagnosticsViewModel} from '../../RouteDiagnostics';
export function renderDefaultPlayerRouteDiagnostics(model:PlayerRouteDiagnosticsViewModel){
 const {ready,blocked,status}=model;
 if(!ready||blocked)return null;
 return status?<p className="metadata" role="status">{trUi(status)}</p>:null;
}
