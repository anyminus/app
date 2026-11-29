import {routeEvidence,createLatencyRouteDetector} from './routeEvidence.mjs';
import type {AudioOutputMode} from './audioOutputMode';
export type AudioRouteSample={mode:AudioOutputMode;profile:string;session:string|null;contextState:string|null;sampleRate:number|null;baseMs:number|null;outputMs:number|null;sinkKind:string|null;playing:boolean;native:boolean;pitch?:number;requestedSpeed?:number;nativeRate?:number|null;nativePitchFactor?:number|null};
type Sample=AudioRouteSample&{carPlayLabel:boolean;outputCount:number|null;deviceChanged:boolean;clockRatio:number|null};
type Entry={at:string;kind:string;sample?:Sample;answer?:boolean;reason?:string};
const enabledKey='anyminus:route-diagnostics-enabled-v1',logKey='anyminus:route-diagnostics-log-v1';
export const latencyRoute=createLatencyRouteDetector();
let enabledMemory=false,entries:Entry[]=[];let last:Sample|null=null,lastPrompt=0,calibrated=false,lastDeviceChange=0;
export function routeDiagnosticsEnabled(){try{return localStorage.getItem(enabledKey)==='true'}catch{return enabledMemory}}
export function setRouteDiagnostics(value:boolean){enabledMemory=value;try{localStorage.setItem(enabledKey,String(value))}catch{}if(value)calibrated=false;window.dispatchEvent(new Event('anyminus-route-diagnostics'))}
function readLog():Entry[]{try{const a=JSON.parse(localStorage.getItem(logKey)||'[]');return Array.isArray(a)?a.slice(-240):[]}catch{return entries}}
function add(entry:Omit<Entry,'at'>){if(!routeDiagnosticsEnabled())return;entries=[...readLog(),{at:new Date().toISOString(),...entry}].slice(-240);try{localStorage.setItem(logKey,JSON.stringify(entries))}catch{}}
export function clearRouteLog(){entries=[];calibrated=false;last=null;lastPrompt=0;try{localStorage.removeItem(logKey)}catch{}}
export function routeReport(){return JSON.stringify({schema:1,version:__ANYMINUS_VERSION__,samples:readLog()},null,2)}
export function noteDeviceChange(){lastDeviceChange=Date.now();add({kind:'devicechange'})}
export async function outputEvidence(){try{const d=await navigator.mediaDevices?.enumerateDevices?.();const outputs=d?.filter(x=>x.kind==='audiooutput');return {outputCount:outputs?.length??null,carPlayLabel:!!outputs?.some(x=>/\bcar\s*play\b/i.test(x.label))}}catch{return {outputCount:null,carPlayLabel:false}}}
export function observeRoute(sample:AudioRouteSample,devices:{outputCount:number|null;carPlayLabel:boolean},clockRatio:number|null){
 const value:Sample={...sample,...devices,deviceChanged:Date.now()-lastDeviceChange<15000,clockRatio};
 const reason=last?.carPlayLabel&&!value.carPlayLabel&&sample.mode==='auto'&&sample.native?'carplay-output-name-lost':routeEvidence(last,value,value.deviceChanged);last=value;add({kind:'sample',sample:value});
 const decision=latencyRoute.sample(sample,Date.now());
 if(decision==='low'&&!reason)return 'auto-low';
 if(decision==='confirmed')return 'auto-confirmed';
 if(decision==='ask'){lastPrompt=Date.now();calibrated=true;add({kind:'question',reason:'high-output-latency',sample:value});return 'high-output-latency';}
 // In auto mode a high-latency hypothesis must complete its three samples;
 // do not preempt it with a generic calibration or device-name question.
 if(sample.mode==='auto'&&sample.contextState==='running'&&sample.outputMs!==null&&sample.outputMs>=1000)return null;
 // An opt-in first calibration labels the reference route. Later prompts
 // require a plausible change. Automatic mode also asks on strong evidence.
 if(Date.now()-lastPrompt<30000)return null;
 const why=routeDiagnosticsEnabled()&&!calibrated?'calibration':sample.mode==='auto'||routeDiagnosticsEnabled()?reason:null;
 if(!why)return null;lastPrompt=Date.now();calibrated=true;add({kind:'question',reason:why,sample:value});return why;
}
export function answerRoute(answer:boolean,reason:string){add({kind:'answer',answer,reason,...(last?{sample:last}:{})})}
export function markStutter(){add({kind:'audible-stutter',...(last?{sample:last}:{})})}
