import {useEffect,useRef,useState} from 'react';
import {api} from './catalog';
import {defaultVoiceEffects,type RecordingLevels,type VoiceEffects,type SyncSettings} from './recordingSync';
export type RecordingAudioProfile={levels:RecordingLevels;effects:VoiceEffects;sync:SyncSettings;carplaySync:SyncSettings;monitorBoost:boolean;smart:{enabled:boolean;offsetDb:number};smartLatency:boolean;hifi:'standard'|'rebuild'|'stream'|'auto'|'reset';mastering:boolean;vocalMonitorVolume:number;vocalMonitorPreferred:boolean;maskEnabled:boolean;includeLyrics:boolean};
// Owner decision: temporarily disable face masks for every recording. Keep the implementation and stored preference for restoration.
export const VIDEO_MASK_ENABLED: boolean = false;
export const recordingDefaults:RecordingAudioProfile={levels:{music:70,voice:100},effects:{...defaultVoiceEffects},sync:{mode:'auto',manualMs:150},carplaySync:{mode:'auto',manualMs:300},monitorBoost:false,smart:{enabled:true,offsetDb:2},smartLatency:false,hifi:'standard',mastering:false,vocalMonitorVolume:25,vocalMonitorPreferred:false,maskEnabled:false,includeLyrics:true};
type Patch=Partial<RecordingAudioProfile>;
type Cache={settings:Patch;pending:Patch};
type Status='guest'|'loading'|'saving'|'saved'|'local';
type Queue={cache:Cache;token:string;timer?:number;busy:boolean;notify?:(status:Status)=>void;version:number};
const empty=():Cache=>({settings:{},pending:{}});
function key(token:string){try{const part=token.split('.')[1].replaceAll('-','+').replaceAll('_','/');const sub=JSON.parse(atob(part)).sub;return typeof sub==='string'&&/^[1-9][0-9]{0,18}$/.test(sub)?'anyminus:recording-account-v1:'+sub:null}catch{return null}}
function read(id:string):Cache{try{const x=JSON.parse(localStorage.getItem(id)??'null');if(x?.settings&&x?.pending)return x}catch{}return empty()}
function write(id:string,value:Cache){try{localStorage.setItem(id,JSON.stringify(value))}catch{}}
const queues=new Map<string,Queue>();
function queue(token:string){const id=key(token);if(!id)return null;let q=queues.get(id);if(!q){q={cache:read(id),token,busy:false,version:0};queues.set(id,q)}q.token=token;return {id,q}}
function schedule(id:string,q:Queue){clearTimeout(q.timer);q.timer=window.setTimeout(()=>void flush(id,q),300)}
async function flush(id:string,q:Queue){
 if(q.busy||!Object.keys(q.cache.pending).length)return;
 q.busy=true;const patch={...q.cache.pending};q.notify?.('saving');const controller=new AbortController(),timer=window.setTimeout(()=>controller.abort(),10000);
 try{
  const response=await api.recordingAudioPreferences(q.token,patch,controller.signal);
  if(!response?.settings||typeof response.settings!=='object')throw Error('Invalid preferences');
  const pending={...q.cache.pending};
  for(const k of Object.keys(patch) as (keyof Patch)[])if(JSON.stringify(pending[k])===JSON.stringify(patch[k]))delete pending[k];
  q.cache={settings:{maskEnabled:q.cache.settings.maskEnabled,includeLyrics:q.cache.settings.includeLyrics,...response.settings,...pending},pending};q.version++;write(id,q.cache);q.notify?.(Object.keys(pending).length?'saving':'saved');
 }catch{q.notify?.('local');return}
 finally{clearTimeout(timer);q.busy=false}
 if(Object.keys(q.cache.pending).length)schedule(id,q);
}
export function readAccountRecording(token:string|null|undefined):RecordingAudioProfile|null{
 if(!token)return null;const entry=queue(token);const value={...recordingDefaults,...entry?.q.cache.settings,...entry?.q.cache.pending};return {...value,maskEnabled:VIDEO_MASK_ENABLED&&value.maskEnabled===true,includeLyrics:value.includeLyrics!==false};
}
export function readGuestVideoOptions(){try{const x=JSON.parse(localStorage.getItem('anyminus:recording-video-options-v1')??'null');return {maskEnabled:VIDEO_MASK_ENABLED&&x?.maskEnabled===true,includeLyrics:x?.includeLyrics!==false}}catch{return {maskEnabled:false,includeLyrics:true}}}
export function saveGuestVideoOptions(value:{maskEnabled?:boolean;includeLyrics?:boolean}){try{localStorage.setItem('anyminus:recording-video-options-v1',JSON.stringify({...readGuestVideoOptions(),...value}))}catch{}}
export function readGuestMonitor(){try{const x=JSON.parse(localStorage.getItem('anyminus:recording-monitor-v1')??'null');return {volume:typeof x?.volume==='number'&&Number.isFinite(x.volume)?Math.max(0,Math.min(100,Math.round(x.volume))):25,preferred:x?.preferred===true}}catch{return {volume:25,preferred:false}}}
export function saveGuestMonitor(volume:number,preferred:boolean){try{localStorage.setItem('anyminus:recording-monitor-v1',JSON.stringify({volume,preferred}))}catch{}}
export function queueRecordingPatch(token:string,value:Patch){const entry=queue(token);if(!entry)return false;const {id,q}=entry;q.cache.settings={...q.cache.settings,...value};q.cache.pending={...q.cache.pending,...value};q.version++;write(id,q.cache);q.notify?.('saving');schedule(id,q);return true}
export function useRecordingAccount(token:string|null|undefined,hydrate:(value:RecordingAudioProfile)=>void){
 const [status,setStatus]=useState<Status>(token?'loading':'guest'),hydrateRef=useRef(hydrate);hydrateRef.current=hydrate;
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  if(!token){setStatus('guest');return}
  const entry=queue(token);if(!entry){setStatus('local');return}
  const {id,q}=entry;let active=true;const controller=new AbortController(),timer=window.setTimeout(()=>controller.abort(),10000);
  const notify=(value:Status)=>{if(active)setStatus(value)};q.notify=notify;setStatus('loading');
  const load=async()=>{try{
    if(q.busy){setStatus('saving');return}
    const version=q.version;
    const response=await api.recordingAudioPreferences(token,null,controller.signal);
    if(!active)return;if(!response?.settings||typeof response.settings!=='object')throw Error('Invalid preferences');
    if(q.version===version)q.cache.settings={maskEnabled:q.cache.settings.maskEnabled,includeLyrics:q.cache.settings.includeLyrics,...response.settings,...q.cache.pending};
    write(id,q.cache);hydrateRef.current({...recordingDefaults,...q.cache.settings,maskEnabled:VIDEO_MASK_ENABLED&&q.cache.settings.maskEnabled===true,includeLyrics:q.cache.settings.includeLyrics!==false});
    setStatus(Object.keys(q.cache.pending).length?'saving':'saved');
    if(Object.keys(q.cache.pending).length)schedule(id,q);
   }catch{if(active){setStatus('local');if(Object.keys(q.cache.pending).length)schedule(id,q)}}finally{clearTimeout(timer)}};
  void load();const online=()=>{if(active)setRetry(n=>n+1)};window.addEventListener('online',online);
  return()=>{active=false;controller.abort();clearTimeout(timer);window.removeEventListener('online',online);if(q.notify===notify)q.notify=undefined};
 },[token,retry]);
 function patch(value:Patch){if(!token)return false;const entry=queue(token);if(!entry){setStatus('local');return true}const {id,q}=entry;q.cache.settings={...q.cache.settings,...value};q.cache.pending={...q.cache.pending,...value};write(id,q.cache);setStatus('saving');schedule(id,q);return true}
 return {status,patch,retry:()=>setRetry(n=>n+1)};
}
