import type {AudioOutputMode} from './audioOutputMode';
export type AudioRouteSample={mode:AudioOutputMode;profile:string;session:string|null;contextState:string|null;sampleRate:number|null;baseMs:number|null;outputMs:number|null;sinkKind:string|null;playing:boolean;native:boolean;pitch?:number;requestedSpeed?:number;nativeRate?:number|null;nativePitchFactor?:number|null};
type Sample=AudioRouteSample&{carPlayLabel:boolean;outputCount:number|null;outputLabelsVisible:boolean;deviceChanged:boolean;clockRatio:number|null};
type Entry={at:string;kind:string;sample?:Sample;answer?:boolean;reason?:string};
const enabledKey='anyminus:route-diagnostics-enabled-v1',logKey='anyminus:route-diagnostics-log-v1';
let enabledMemory=false,entries:Entry[]=[];let last:Sample|null=null,lastDeviceChange=0;
export function routeDiagnosticsEnabled(){try{return localStorage.getItem(enabledKey)==='true'}catch{return enabledMemory}}
export function setRouteDiagnostics(value:boolean){enabledMemory=value;try{localStorage.setItem(enabledKey,String(value))}catch{}window.dispatchEvent(new Event('anyminus-route-diagnostics'))}
function readLog():Entry[]{try{const a=JSON.parse(localStorage.getItem(logKey)||'[]');return Array.isArray(a)?a.slice(-240):[]}catch{return entries}}
function add(entry:Omit<Entry,'at'>){if(!routeDiagnosticsEnabled())return;entries=[...readLog(),{at:new Date().toISOString(),...entry}].slice(-240);try{localStorage.setItem(logKey,JSON.stringify(entries))}catch{}}
export function clearRouteLog(){entries=[];last=null;try{localStorage.removeItem(logKey)}catch{}}
export function routeReport(){return JSON.stringify({schema:1,version:__ANYMINUS_VERSION__,samples:readLog()},null,2)}
export function noteDeviceChange(){lastDeviceChange=Date.now();add({kind:'devicechange'})}
export async function outputEvidence(){try{const d=await navigator.mediaDevices?.enumerateDevices?.();const outputs=d?.filter(x=>x.kind==='audiooutput');return {outputCount:outputs?.length??null,outputLabelsVisible:!!outputs?.some(x=>x.label.trim()),carPlayLabel:!!outputs?.some(x=>/\bcar\s*play\b/i.test(x.label))}}catch{return {outputCount:null,outputLabelsVisible:false,carPlayLabel:false}}}
export function observeRoute(sample:AudioRouteSample,devices:{outputCount:number|null;outputLabelsVisible:boolean;carPlayLabel:boolean},clockRatio:number|null,log=true){
 const value:Sample={...sample,...devices,deviceChanged:Date.now()-lastDeviceChange<15000,clockRatio};last=value;if(log)add({kind:'sample',sample:value});return value;
}
export function noteAutoRoute(reason:string,enabled:boolean){add({kind:'auto-route',reason,answer:enabled,...(last?{sample:last}:{})})}
export function noteMiniLifecycle(reason:'mini-detected'|'activated'|'session-restored'|'session-unavailable'|'position-restored'|'output-position-restored'){add({kind:'mini-lifecycle',reason})}
export function markStutter(){add({kind:'audible-stutter',...(last?{sample:last}:{})})}
