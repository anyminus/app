import {validReadyAt} from './readyInbox.mjs';
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const valid=(map)=>record(map)&&Object.entries(map).every(([id,e])=>/^\d{1,20}$/.test(id)&&record(e)&&record(e.track)&&e.track.providerTrackId===id&&['waiting','failed','ready'].includes(e.state)&&typeof e.requestedAt==='number'&&Number.isFinite(e.requestedAt));
const sorted=x=>Array.isArray(x)?x.map(sorted):record(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
const equal=(a,b)=>a===b||JSON.stringify(sorted(a))===JSON.stringify(sorted(b));
/** Merge independently edited orders without overwriting a server-ready state.
 * @param {string|null} before
 * @param {string|null} local
 * @param {string|null} remote
 * @returns {string|undefined} undefined means retain ordinary conflict handling
 */
export function mergeKaraokeOrders(before,local,remote){
 if(local===null||remote===null)return undefined;
 try{
  const b=before===null?{}:JSON.parse(before),l=JSON.parse(local),r=JSON.parse(remote);
  if(![b,l,r].every(valid))return undefined;
  const merged={};
  for(const id of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])){
   const old=b[id],mine=l[id],server=r[id];let next;
   if(equal(mine,old))next=server;
   else if(equal(server,old))next=mine;
   else if(equal(mine,server))next=server;
   else if(!mine)next=server&&old&&server.requestedAt>old.requestedAt?server:undefined;
   else if(!server)next=old&&mine.requestedAt>old.requestedAt?mine:undefined;
   else if(mine.requestedAt!==server.requestedAt)next=mine.requestedAt>server.requestedAt?mine:server;
   else if(server.state==='ready')next=server;
   else if(mine.state==='ready')next=mine;
   else return undefined;
   if(next?.state==='ready'&&[old,mine,server].some(e=>e?.state==='ready'&&e.requestedAt===next.requestedAt&&e.seen===true))next={...next,seen:true};
   if(next?.state==='ready'){const stamp=[old,server,mine].find(e=>e?.state==='ready'&&e.requestedAt===next.requestedAt&&validReadyAt(e.readyAt))?.readyAt;if(stamp!==undefined)next={...next,readyAt:stamp}}
   if(next)merged[id]=next;
  }
  return equal(merged,r)?remote:JSON.stringify(merged);
 }catch{return undefined}
}
