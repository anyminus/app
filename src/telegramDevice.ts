// Separate key per login mode. The private key cannot be exported; the
// renewal credential is not accepted as an API bearer.
export type DeviceMode='mini'|'browser';
export type DeviceSession={renewalToken:string;expires:number;key:CryptoKey;subject:string;name:string;photoUrl?:string;signature?:string;generation?:string};
export function telegramSubject(token:string):string|null{try{const p=JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/')));return p.aud==='anyminus-telegram-session'&&typeof p.sub==='string'&&/^[1-9][0-9]{0,18}$/.test(p.sub)?p.sub:null}catch{return null}}
export function base64url(b:ArrayBuffer){return btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
function db():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open('anyminus-telegram-device-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('sessions');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Device storage blocked'))})}
async function operation(mode:DeviceMode,action:'get'|'put'|'delete',record?:DeviceSession):Promise<unknown>{const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('sessions',action==='get'?'readonly':'readwrite'),store=tx.objectStore('sessions');const req=action==='get'?store.get(mode):action==='put'?store.put(record,mode):store.delete(mode);tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{d.close()}}
export async function readDevice(mode:DeviceMode):Promise<DeviceSession|null>{try{const x=await operation(mode,'get') as DeviceSession|undefined;return x&&(mode!=='browser'||(!browserCleanupPending()&&browserGeneration()!=='unavailable'&&(x.generation??'')===browserGeneration()))&&Number.isFinite(x.expires)&&x.expires>Date.now()&&typeof x.renewalToken==='string'&&x.renewalToken.length<=4096&&x.key?.type==='private'&&!x.key.extractable&&typeof x.subject==='string'&&typeof x.name==='string'?x:null}catch{return null}}
export async function saveDevice(mode:DeviceMode,record:DeviceSession):Promise<boolean>{try{if(mode==='browser'&&(browserCleanupPending()||browserGeneration()==='unavailable'||record.generation!==browserGeneration()))return false;await operation(mode,'put',record);return true}catch{return false}}
export async function deleteDevice(mode:DeviceMode){try{await operation(mode,'delete');return true}catch{return false}}
export async function deviceProof(record:DeviceSession){const at=Math.floor(Date.now()/1000);const proof=base64url(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},record.key,new TextEncoder().encode('anyminus-renew-v1\n'+record.renewalToken+'\n'+at)));return {renewalToken:record.renewalToken,at,proof}}

// A logout generation invalidates stale tab snapshots and late device writes.
// Only a random identifier and cleanup status are shared, never account data.
export const browserLogoutKey='anyminus:browser-logout-v1';
export function browserGeneration(){
 try{return localStorage.getItem(browserLogoutKey)??''}catch{return 'unavailable'}
}
export function browserCleanupPending(){return browserGeneration().startsWith('pending:')}
export function beginBrowserLogout(){
 const marker='pending:'+crypto.randomUUID();
 try{localStorage.setItem(browserLogoutKey,marker)}catch{/* Still attempt physical removal. */}
 return marker;
}
export async function finishBrowserLogout(marker:string){
 if(!await deleteDevice('browser'))return false;
 try{
  if(browserGeneration()===marker)localStorage.setItem(browserLogoutKey,'done:'+marker.slice(8));
  return !browserCleanupPending();
 }catch{return false}
}
