const externalId=/^[A-Za-z0-9_:-]{1,100}$/;
const signedTicket=/^[\x21-\x7e]{8,4096}$/;
const coverHosts=new Set(['avatars.yandex.net','avatars.mds.yandex.net','avatars-fast.yandex.net']);
function exactHttps(value){
 if(typeof value!=='string'||value.length>512||!value.startsWith('https://')||/[\\\s]/.test(value))return null;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash?u:null}catch{return null}
}
export function trustedCover(value){
 const u=exactHttps(value);
 return u&&coverHosts.has(u.hostname)&&/^\/get-music-(?:content|misc|user-playlist|playlist)\/[A-Za-z0-9._~/-]+\/200x200$/.test(u.pathname)&&/^https:\/\/[^/]+\/(?!.*\/(?:\.|\.\.)\/)/.test(value)?u.href:null;
}
export function trustedExternalArtwork(value,workerOrigin,id){
 const u=exactHttps(value);
 const match=u?.pathname.match(/^\/demo\/playlists\/external\/artwork\/(?:winter|rock|quiet|default|v2\/(?:new-year|winter|dance|kids|quiet|rock|romance|retro|summer|folk|default))\/(ym-\d{1,20}-\d{1,20})\.svg$/);
 return u&&u.origin===workerOrigin&&match?.[1]===id?u.href:null;
}
export function parseExternalCandidates(payload,workerOrigin=''){
 if(!Array.isArray(payload?.playlists))return [];
 const seen=new Set(),out=[];
 for(const item of payload.playlists.slice(0,20)){
  if(!item||typeof item.id!=='string'||!externalId.test(item.id)||seen.has(item.id)||typeof item.title!=='string'||item.title.length>200||/[\p{Cc}\p{Cf}]/u.test(item.title)||!item.title.trim()||typeof item.ticket!=='string'||!signedTicket.test(item.ticket))continue;
  const coverUrl=trustedCover(item.coverUrl),artworkUrl=trustedExternalArtwork(item.themedArtworkUrl,workerOrigin,item.id)??trustedExternalArtwork(item.artworkUrl,workerOrigin,item.id);
  seen.add(item.id);out.push({id:item.id,title:item.title.normalize('NFC').trim(),ticket:item.ticket,...(coverUrl&&{coverUrl}),...(artworkUrl&&{artworkUrl})});
 }
 return out;
}
// Network failures or unknown content never mean this is a podcast/book.
export function visibleExternalPlaylists(rows){return rows.filter(row=>row.status!=='not_music')}
export function parseExternalCheck(payload){
 if(payload?.status==='music'){
  const n=payload.musicCount;
  const coverUrl=trustedCover(payload.coverUrl);
  return {status:'music',...(Number.isSafeInteger(n)&&n>0?{musicCount:n}:{}),...(coverUrl?{coverUrl}:{})};
 }
 return {status:payload?.status==='not_music'?'not_music':'unconfirmed'};
}
export function externalRetryAfter(value,now=Date.now()){
 if(value===null)return 1500;
 const raw=value.trim();
 if(/^\d+$/.test(raw))return Math.max(Number(raw)*1000,500);
 const n=Date.parse(raw)-now;
 return Number.isFinite(n)?Math.max(n,500):1500;
}
// Strict serial scheduler, cancellation owned by the active render's controller.
// A server cooldown blocks all pending checks, not just the item that received it.
export function makeExternalCheckQueue({inspect,update,signal,wait,maxRetryMs=15000}){
 const queued=new Map(),claimed=new Set();
 let running=false,halted=false;
 async function drain(){
  if(running||halted||signal.aborted)return;
  running=true;
  try{
   while(queued.size&&!signal.aborted){
    const [id,item]=queued.entries().next().value;
    queued.delete(id);
    let result=await inspect(item);
    if(signal.aborted)return;
    if(result.retryAfter!==undefined){
     if(result.retryAfter<=maxRetryMs){
      await wait(result.retryAfter,signal);
      if(signal.aborted)return;
      result=await inspect(item);
      if(signal.aborted)return;
     }
     if(result.retryAfter!==undefined){
      halted=true;queued.clear();update(null,{status:'unconfirmed'});return;
     }
    }
    update(id,result);
   }
  }finally{running=false}
 }
 return (items,priority=false)=>{
  if(halted||signal.aborted)return;
  const accepted=[];
  for(const item of items){
   if(!claimed.has(item.id)){claimed.add(item.id);accepted.push([item.id,item])}
   else if(priority&&queued.has(item.id)){queued.delete(item.id);accepted.push([item.id,item])}
  }
  if(priority&&accepted.length){const rest=[...queued];queued.clear();for(const pair of [...accepted,...rest])queued.set(...pair)}
  else for(const pair of accepted)queued.set(...pair);
  void drain();
 };
}
