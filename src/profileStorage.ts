import {mergeKaraokeOrders} from './mergeKaraokeOrders.mjs';
import {createContext,useContext,useCallback,useMemo,useRef,useSyncExternalStore} from 'react';
import type {SetStateAction} from 'react';
import {api} from './catalog';

const profileKeys=new Set(['real-favorites','real-history','real-playlists','real-favorite-playlists','external-favorite-playlists','search-history-v1','lyrics-subscriptions','karaoke-notifications','theme','name','font','autoscroll','bright-player-background','remember-song-playback','artist-tabs-v1','language','audio-output-mode','karaoke-mixer-collapsed','player-coach-v1','cover-background-coach-v1'].map(k=>'anyminus:'+k));
export const isProfileKey=(k:string)=>profileKeys.has(k)||/^anyminus:song-playback-v1:[0-9]{1,20}$/.test(k);
type Values=Record<string,string>;
type Edits=Record<string,{before:string|null;value:string|null}>;
type Envelope={exists:boolean;accountId:string;revision:number;values:Values;created:boolean;conflict:boolean};
type SyncStatus='saved'|'saving'|'offline'|'conflict';
type Listener=()=>void;
export interface ProfileStorage {
 getItem(key:string):string|null;
 setItem(key:string,value:string):void;
 removeItem(key:string):void;
 subscribe(key:string,listener:Listener):()=>void;
}
class GuestStorage implements ProfileStorage {
 private fallback=new Map<string,string|null>();
 private listeners=new Map<string,Set<Listener>>();
 getItem(key:string){if(this.fallback.has(key))return this.fallback.get(key)??null;try{return localStorage.getItem(key)}catch{return null}}
 setItem(key:string,value:string){if(this.getItem(key)===value)return;try{localStorage.setItem(key,value);this.fallback.delete(key)}catch{this.fallback.set(key,value)}this.emit(key)}
 removeItem(key:string){try{localStorage.removeItem(key);this.fallback.delete(key)}catch{this.fallback.set(key,null)}this.emit(key)}
 keys(){let keys:string[]=[];try{keys=Object.keys(localStorage)}catch{}return [...new Set([...keys,...this.fallback.keys()])]}
 subscribe(key:string,listener:Listener){let set=this.listeners.get(key);if(!set){set=new Set();this.listeners.set(key,set)}set.add(listener);return()=>{set?.delete(listener)}}
 private emit(key:string){for(const f of this.listeners.get(key)??[])f()}
}
export const guestProfileStorage=new GuestStorage();
function snapshotGuest(){
 const values:Values={};for(const k of guestProfileStorage.keys())if(isProfileKey(k)){const v=guestProfileStorage.getItem(k);if(v!==null)values[k]=v}
 const recording:Record<string,unknown>={},recordingSource:Values={};
 const fields:Record<string,string>={'anyminus.video.levels.v1':'levels','anyminus.video.voice-effects.v1':'effects','anyminus.video.sync.v1':'sync','anyminus.video.sync.carplay.v1':'carplaySync','anyminus.video.monitor-boost.v1':'monitorBoost','anyminus:prototype:smart-vocal-v1':'smart','anyminus:prototype:smart-latency-v1':'smartLatency','anyminus:prototype:hifi-output-v1':'hifi','anyminus:prototype:smart-mastering-v1':'mastering','anyminus:prototype:recording-levels-hq-v1':'levels'};
 for(const [k,field] of Object.entries(fields)){const raw=guestProfileStorage.getItem(k);if(raw===null||Object.hasOwn(recording,field))continue;try{recording[field]=field==='hifi'?raw:JSON.parse(raw);recordingSource[k]=raw}catch{}}
 const videoKey='anyminus:recording-video-options-v1',video=guestProfileStorage.getItem(videoKey);if(video!==null)try{const v=JSON.parse(video);if(typeof v.maskEnabled==='boolean')recording.maskEnabled=v.maskEnabled;if(typeof v.includeLyrics==='boolean')recording.includeLyrics=v.includeLyrics;recordingSource[videoKey]=video}catch{}
 const monitorKey='anyminus:recording-monitor-v1',monitor=guestProfileStorage.getItem(monitorKey);
 if(monitor!==null)try{const m=JSON.parse(monitor);if(typeof m.volume==='number')recording.vocalMonitorVolume=m.volume;if(typeof m.preferred==='boolean')recording.vocalMonitorPreferred=m.preferred;recordingSource[monitorKey]=monitor}catch{}
 return {values,recording,recordingSource};
}
function parseEnvelope(raw:unknown):Envelope{
 if(!raw||typeof raw!=='object')throw Error('profile response');
 const x=raw as Envelope;
 if(typeof x.exists!=='boolean'||typeof x.accountId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x.accountId)||!Number.isSafeInteger(x.revision)||x.revision<(x.exists?1:0)||!x.values||typeof x.values!=='object'||Array.isArray(x.values)||Object.entries(x.values).some(([k,v])=>!isProfileKey(k)||typeof v!=='string')||typeof x.conflict!=='boolean'||typeof x.created!=='boolean')throw Error('invalid profile response');
 return x;
}
function pendingKey(id:string){return 'anyminus:account-pending-v1:'+id}
function readPending(id:string):Edits{try{const raw=JSON.parse(localStorage.getItem(pendingKey(id))??'{}');return Object.fromEntries(Object.entries(raw).filter(([k,v])=>isProfileKey(k)&&v&&typeof v==='object'&&['before','value'].every(f=>(v as Record<string,unknown>)[f]===null||typeof (v as Record<string,unknown>)[f]==='string'))) as Edits}catch{return {}}}
export class AccountProfileStore implements ProfileStorage {
 private base:Values;
 private revision:number;
 readonly accountId:string;
 private pending:Edits;
 private conflictKeys=new Set<string>();
 private listeners=new Map<string,Set<Listener>>();
 private statusListeners=new Set<Listener>();
 private confirmedListeners=new Set<Listener>();
 private status:SyncStatus='saved';
 private stopped=false;private running=false;private timer:ReturnType<typeof setTimeout>|undefined;
 private controller:AbortController|null=null;private delay=1000;
 private foreground=()=>{if(document.visibilityState!=='hidden')void this.sync(true)};
 constructor(private token:string,initial:Envelope){
  this.accountId=initial.accountId;this.base=initial.values;this.revision=initial.revision;this.pending=readPending(this.accountId);
  this.rebase();this.persist();this.updateStatus();if(Object.keys(this.pending).length)this.schedule(100);
  window.addEventListener('online',this.foreground);window.addEventListener('focus',this.foreground);document.addEventListener('visibilitychange',this.foreground);
 }
 getItem(key:string){return isProfileKey(key)?(Object.hasOwn(this.pending,key)?this.pending[key].value:this.base[key]??null):guestProfileStorage.getItem(key)}
 getConfirmedItem(key:string){return !this.stopped&&isProfileKey(key)?this.base[key]??null:null}
 setItem(key:string,value:string){if(this.stopped)return;if(!isProfileKey(key)){guestProfileStorage.setItem(key,value);return}this.edit(key,value)}
 removeItem(key:string){if(this.stopped)return;if(!isProfileKey(key)){guestProfileStorage.removeItem(key);return}this.edit(key,null)}
 private edit(key:string,value:string|null){
  if(this.getItem(key)===value)return;
  const before=Object.hasOwn(this.pending,key)?this.pending[key].before:this.base[key]??null;
  if(value===(this.base[key]??null)&&!this.running)delete this.pending[key];else this.pending[key]={before,value};
  this.rebase();this.persist();this.emit(key);this.updateStatus();this.schedule(350);
 }
 subscribe(key:string,listener:Listener){if(!isProfileKey(key))return guestProfileStorage.subscribe(key,listener);let set=this.listeners.get(key);if(!set){set=new Set();this.listeners.set(key,set)}set.add(listener);return()=>{set?.delete(listener)}}
 private emit(key:string){for(const f of this.listeners.get(key)??[])f()}
 subscribeStatus=(listener:Listener)=>{this.statusListeners.add(listener);return()=>{this.statusListeners.delete(listener)}};
 subscribeConfirmed=(listener:Listener)=>{this.confirmedListeners.add(listener);return()=>{this.confirmedListeners.delete(listener)}};
 getStatus=()=>this.status;
 private setStatus(status:SyncStatus){if(this.status===status)return;this.status=status;for(const f of this.statusListeners)f()}
 private updateStatus(){this.setStatus(this.conflictKeys.size?'conflict':Object.keys(this.pending).length?'saving':'saved')}
 private persist(){try{if(Object.keys(this.pending).length)localStorage.setItem(pendingKey(this.accountId),JSON.stringify(this.pending));else localStorage.removeItem(pendingKey(this.accountId))}catch{/* The in-memory queue still retains changes for the active session. */}}
 private rebase(){
  this.conflictKeys.clear();
  for(const [k,e] of Object.entries(this.pending)){
   const remote=this.base[k]??null;
   // During a request, an edit back to the old value must survive its acknowledgement.
   if(remote===e.value&&!this.running){delete this.pending[k];continue}
   if(remote!==e.before&&remote!==e.value){
    if(k==='anyminus:karaoke-notifications'){
     const merged=mergeKaraokeOrders(e.before,e.value,remote);
     if(merged!==undefined){if(merged===remote&&!this.running)delete this.pending[k];else this.pending[k]={before:remote,value:merged};continue}
    }
    this.conflictKeys.add(k);
   }
  }
 }
 private accept(raw:unknown,sent:Edits|null){
  const next=parseEnvelope(raw);if(!next.exists||next.accountId!==this.accountId||next.revision<this.revision)throw Error('profile identity or revision changed');
  const keys=new Set([...Object.keys(this.base),...Object.keys(next.values),...Object.keys(this.pending)]);
  const previous=new Map([...keys].map(k=>[k,this.getItem(k)]));
  this.base=next.values;this.revision=next.revision;
  if(sent&&!next.conflict){for(const [k,e] of Object.entries(sent)){const p=this.pending[k];if(!p)continue;if(p.value===e.value)delete this.pending[k];else this.pending[k]={before:this.base[k]??null,value:p.value}}}
  this.rebase();this.persist();
  for(const k of keys)if(previous.get(k)!==this.getItem(k))this.emit(k);
  for(const listener of this.confirmedListeners)listener();
 }
 private schedule(ms:number){if(this.stopped||this.timer!==undefined||this.running||!Object.keys(this.pending).some(k=>!this.conflictKeys.has(k)))return;this.timer=setTimeout(()=>{this.timer=undefined;void this.sync(false)},ms)}
 retry=()=>{clearTimeout(this.timer);this.timer=undefined;void this.sync(true)};
 resolve=(useLocal:boolean)=>{
  if(this.stopped)return;
  for(const k of this.conflictKeys){if(useLocal)this.pending[k].before=this.base[k]??null;else{delete this.pending[k];this.emit(k)}}
  this.rebase();this.persist();this.updateStatus();this.schedule(0);
 };
 private async sync(refresh:boolean){
  if(this.stopped||this.running)return;
  clearTimeout(this.timer);this.timer=undefined;
  const eligible=Object.fromEntries(Object.entries(this.pending).filter(([k])=>!this.conflictKeys.has(k))) as Edits;
  if(!refresh&&!Object.keys(eligible).length)return;
  this.running=true;const c=new AbortController();this.controller=c;const timeout=setTimeout(()=>c.abort(),15000);
  let failed=false;
  try{
   if(Object.keys(eligible).length){
    this.setStatus('saving');
    const r=await api.accountProfile(this.token,{action:'patch',revision:this.revision,values:Object.fromEntries(Object.entries(eligible).map(([k,v])=>[k,v.value]))},c.signal);
    if(!this.stopped)this.accept(r,eligible);
   }else if(refresh){const r=await api.accountProfile(this.token,null,c.signal);if(!this.stopped)this.accept(r,null)}
   this.delay=1000;
  }catch{failed=true;this.delay=Math.min(60000,Math.max(5000,this.delay*2));if(!this.stopped)this.setStatus('offline')}
  finally{clearTimeout(timeout);this.running=false;this.controller=null;if(!this.stopped){this.rebase();this.persist();if(!failed)this.updateStatus();this.schedule(failed?this.delay:350)}}
 }
 dispose(){this.stopped=true;clearTimeout(this.timer);this.controller?.abort();this.persist();window.removeEventListener('online',this.foreground);window.removeEventListener('focus',this.foreground);document.removeEventListener('visibilitychange',this.foreground)}
}
export async function openAccountProfile(token:string,signal:AbortSignal){
 let data=parseEnvelope(await api.accountProfile(token,null,signal));if(signal.aborted)throw signal.reason;
 if(!data.exists){
  const first=snapshotGuest();
  const result=parseEnvelope(await api.accountProfile(token,{action:'bootstrap',values:first.values,recording:first.recording},signal));
  if(result.accountId!==data.accountId||!result.exists||signal.aborted)throw Error('profile initialization failed');
  // Only the acknowledged winner consumes the imported guest keys. A returning
  // account never imports, clears or merges the unrelated guest profile.
  if(result.created)for(const [k,v] of Object.entries({...first.values,...first.recordingSource}))if(guestProfileStorage.getItem(k)===v)guestProfileStorage.removeItem(k);
  data=result;
 }
 return new AccountProfileStore(token,data);
}
export const ProfileStorageContext=createContext<ProfileStorage>(guestProfileStorage);
export const useProfileStorage=()=>useContext(ProfileStorageContext);
export function useProfileStored<T>(key:string,initial:T,decode?:(value:T)=>T){
 const storage=useProfileStorage(),full='anyminus:'+key,initialRef=useRef(initial),decodeRef=useRef(decode);decodeRef.current=decode;
 const get=useCallback(()=>storage.getItem(full),[storage,full]),subscribe=useCallback((f:Listener)=>storage.subscribe(full,f),[storage,full]);
 const raw=useSyncExternalStore(subscribe,get,get);
 const parse=useCallback((v:string|null)=>{try{const parsed=v===null?initialRef.current:JSON.parse(v) as T;return decodeRef.current?decodeRef.current(parsed):parsed}catch{return initialRef.current}},[]);
 const value=useMemo(()=>parse(raw),[raw,parse]);
 const set=useCallback((next:SetStateAction<T>)=>{const old=parse(storage.getItem(full)),v=typeof next==='function'?(next as (old:T)=>T)(old):next;if(Object.is(old,v))return;const encoded=JSON.stringify(v);if(encoded!==JSON.stringify(old))storage.setItem(full,encoded)},[storage,full,parse]);
 return [value,set] as const;
}
