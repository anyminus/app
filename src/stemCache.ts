// Origin-local compressed media cache; never stores credentials or signed URLs.
// v2 separates metadata from Blob payloads to avoid reading hundreds of MB
// on each checkpoint or profile visit. Existing v1 entries are migrated in place.
import {stemCacheBudget} from './stemCacheBudget.mjs';
export const STEM_LIMIT=50_000_000;
const ESTIMATE_FRESH_MS=30_000, ESTIMATE_DEADLINE_MS=150;
let limitSample:{at:number;promise:Promise<number>}|undefined;
function readCacheLimit(){
 const now=Date.now();
 if(limitSample&&now-limitSample.at>=0&&now-limitSample.at<ESTIMATE_FRESH_MS)return limitSample.promise;
 // Only writes/settings sample storage. Never delay restoring a cached stem,
 // request persistent storage, or report a browser estimate to the server.
 const promise=new Promise<number>(resolve=>{
  const fallback=()=>resolve(stemCacheBudget(null));
  const timer=window.setTimeout(fallback,ESTIMATE_DEADLINE_MS);
  try{
   const storage=navigator.storage;
   if(!storage?.estimate){clearTimeout(timer);fallback();return}
   void Promise.resolve(storage.estimate()).then(stemCacheBudget).then(resolve,fallback).finally(()=>clearTimeout(timer));
  }catch{clearTimeout(timer);fallback()}
 });
 limitSample={at:now,promise};
 return promise;
}
const MAX_ENTRIES=512, DB='anyminus-stems-v1', STORE='stems', META='metadata', VERSION=2;
type Entry={key:string;data:Blob;total:number|null;done:boolean;used:number};
type Metadata={key:string;size:number;total:number|null;done:boolean;used:number};
const validKey=(key:string)=>{try{const u=new URL(key);return u.protocol==='https:'&&!u.search&&!u.hash&&!u.username&&!u.password&&/^\/demo\/catalog\/media\/[0-9a-f-]{36}\/(?:instrumental|vocals)$/i.test(u.pathname)}catch{return false}};
const validMeta=(e:Metadata,now:number)=>!!e&&validKey(e.key)&&Number.isSafeInteger(e.size)&&e.size>0&&e.size<=STEM_LIMIT&&Number.isFinite(e.used)&&e.used<=now+60_000&&(e.total===null||Number.isSafeInteger(e.total)&&e.total>=e.size&&e.total<=STEM_LIMIT)&&(!e.done||e.total===e.size);
const meta=(e:Entry):Metadata=>({key:e.key,size:e.data.size,total:e.total,done:e.done,used:e.used});
const valid=(e:Entry,now:number)=>!!e&&e.data instanceof Blob&&validMeta(meta(e),now);
let dbPromise:Promise<IDBDatabase|null>|null=null;
function openCache(){
 if(dbPromise)return dbPromise;
 const opening=new Promise<IDBDatabase|null>(resolve=>{
  let settled=false;const finish=(db:IDBDatabase|null)=>{if(settled){db?.close();return}settled=true;clearTimeout(timer);resolve(db)};
  const timer=window.setTimeout(()=>finish(null),12000);
  try{
   const req=indexedDB.open(DB,VERSION);
   req.onupgradeneeded=()=>{
    const db=req.result,tx=req.transaction!;
    const store=db.objectStoreNames.contains(STORE)?tx.objectStore(STORE):db.createObjectStore(STORE,{keyPath:'key'});
    if(!db.objectStoreNames.contains(META)){
     const metadata=db.createObjectStore(META,{keyPath:'key'});
     const cursor=store.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;const e=c.value as Entry;if(valid(e,Date.now()))metadata.put(meta(e));else c.delete();c.continue()};
    }
   };
   req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();dbPromise=null};db.onclose=()=>{dbPromise=null};finish(db)};
   req.onerror=()=>finish(null);req.onblocked=()=>finish(null);
  }catch{finish(null)}
 });
 dbPromise=opening;
 void opening.then(db=>{if(!db&&dbPromise===opening)dbPromise=null});
 return opening;
}
async function transact<T>(fallback:T,work:(store:IDBObjectStore,metadata:IDBObjectStore,set:(v:T)=>void)=>void,onQuota?:()=>void):Promise<T>{
 const db=await openCache();if(!db)return fallback;
 return new Promise<T>(resolve=>{
  let tx:IDBTransaction;try{tx=db.transaction([STORE,META],'readwrite')}catch{dbPromise=null;resolve(fallback);return}
  let result=fallback;const timer=window.setTimeout(()=>{try{tx.abort()}catch{}},20000);
  tx.oncomplete=()=>{clearTimeout(timer);resolve(result)};tx.onabort=()=>{if(tx.error?.name==='QuotaExceededError')onQuota?.();clearTimeout(timer);resolve(fallback)};
  tx.onerror=event=>{const target=event.target as IDBRequest|null;if(target?.error?.name==='QuotaExceededError')onQuota?.()};
  try{work(tx.objectStore(STORE),tx.objectStore(META),v=>{result=v})}catch(error){if(error instanceof DOMException&&error.name==='QuotaExceededError')onQuota?.();try{tx.abort()}catch{clearTimeout(timer);resolve(fallback)}}
 });
}
function erase(store:IDBObjectStore,metadata:IDBObjectStore,key:string){store.delete(key);metadata.delete(key)}
function trim(store:IDBObjectStore,metadata:IDBObjectStore,entries:Metadata[],now:number,limit:number,keep?:string){
 const live:Metadata[]=[];for(const entry of entries){if(validMeta(entry,now))live.push(entry);else erase(store,metadata,entry.key)}
 live.sort((a,b)=>b.used-a.used);
 if(keep){const at=live.findIndex(e=>e.key===keep);if(at>0)live.unshift(...live.splice(at,1))}
 let bytes=0,count=0,complete=0;for(const entry of live){if(count>=MAX_ENTRIES||bytes+entry.size>limit){erase(store,metadata,entry.key);continue}bytes+=entry.size;count++;if(entry.done)complete++}
 return {bytes,count,complete,available:true,limit};
}
export async function readStem(key:string):Promise<Entry|null>{
 if(!validKey(key))return null;
 return transact<Entry|null>(null,(store,metadata,set)=>{const request=store.get(key);request.onsuccess=()=>{const entry=request.result as Entry|undefined;if(!entry){metadata.delete(key);return}const now=Date.now();if(!valid(entry,now)){erase(store,metadata,key);return}entry.used=now;metadata.put(meta(entry));set(entry)}});
}
export async function writeStem(key:string,parts:Uint8Array<ArrayBuffer>[],total:number|null,done:boolean):Promise<boolean>{
 if(!validKey(key)||!parts.length)return false;
 const size=parts.reduce((sum,part)=>sum+part.byteLength,0);
 if(!Number.isSafeInteger(size)||size<=0||size>STEM_LIMIT)return false;
 const limit=await readCacheLimit();
 if(size>limit)return false;
 let data:Blob;try{data=new Blob(parts)}catch{return false}
 const entry:Entry={key,data,total,done,used:Date.now()};if(!valid(entry,entry.used))return false;
 if(data.size!==size)return false;
 // Trim using metadata only, before writing the payload. A quota error can
 // retry once after freeing least-recently-used entries, keeping the new stem.
 let quotaExceeded=false;
 const save=(cap:number)=>transact(false,(store,metadata,set)=>{const request=metadata.getAll();request.onsuccess=()=>{
  const all=request.result as Metadata[],old=all.find(e=>e.key===key);
  if(old&&validMeta(old,entry.used)&&(old.done||old.size>data.size)&&(!done||old.done)){
   if(old.size>cap){trim(store,metadata,all,entry.used,cap);return}
   old.used=entry.used;metadata.put(old);trim(store,metadata,all,entry.used,cap,key);
  }else{const next=meta(entry);trim(store,metadata,[...all.filter(e=>e.key!==key),next],entry.used,cap,key);store.put(entry);metadata.put(next)}
  set(true);
 }},()=>{quotaExceeded=true});
 if(await save(limit))return true;
 // A transient IndexedDB failure must never cause a destructive retry.
 if(!quotaExceeded)return false;
 limitSample=undefined;
 // A newly reported pressure limit can make a retry pointless; if so, do not evict.
 const retryLimit=await readCacheLimit();
 if(data.size>retryLimit)return false;
 const freed=await transact(false,(store,metadata,set)=>{const req=metadata.getAll();req.onsuccess=()=>{
  const candidates=(req.result as Metadata[]).filter(e=>e.key!==key&&validMeta(e,Date.now())).sort((a,b)=>a.used-b.used);
  let bytes=0;for(const e of candidates){erase(store,metadata,e.key);bytes+=e.size;if(bytes>=data.size)break}set(bytes>0);
 }});
 return freed?save(retryLimit):false;
}
export async function removeStem(key:string){await transact(false,(store,metadata,set)=>{erase(store,metadata,key);set(true)})}
export async function cacheStats(){
 const limit=await readCacheLimit();
 return transact({bytes:0,count:0,complete:0,available:false,limit:0},(store,metadata,set)=>{const req=metadata.getAll();req.onsuccess=()=>set(trim(store,metadata,req.result as Metadata[],Date.now(),limit))});
}
export async function clearStemCache(){const ok=await transact(false,(store,metadata,set)=>{store.clear();metadata.clear();set(true)});if(ok)limitSample=undefined;return ok;}
