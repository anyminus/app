import {api} from './catalog';
type Event={playbackId:string;trackId:string;mode:'original'|'karaoke';kind:'start'|'complete'};
type PendingEvent={event:Event;token:string|null};
const pending:PendingEvent[]=[];
let timer:ReturnType<typeof setTimeout>|undefined,flushing=false,delay=1000;
let tokenProvider:()=>string|null=()=>null;
export function setAnalyticsTokenProvider(provider:()=>string|null){tokenProvider=provider;return()=>{if(tokenProvider===provider)tokenProvider=()=>null}}
function schedule(ms:number){if(timer!==undefined||flushing||!pending.length)return;timer=setTimeout(()=>{timer=undefined;void flush()},ms)}
async function flush(){
 if(flushing||!pending.length)return;
 flushing=true;
 const captured=pending[0]!.token;
 const batch=pending.slice(0,20).filter((_,i,items)=>items.slice(0,i+1).every(item=>item.token===captured));
 const signal=AbortSignal.timeout(15000);
 try{
  const token=captured??(await api.auth(signal)).accessToken;
  await api.analytics(batch.map(item=>item.event),token,signal);
  pending.splice(0,batch.length);delay=1000;
 }catch(e){
  const status=typeof e==='object'&&e&&'status' in e?Number(e.status):0;
  if(status===400||status===404||(status===401&&captured!==null)){pending.splice(0,batch.length);delay=1000}
  else {if(status===401)api.invalidateAuth();delay=Math.min(60000,Math.max(5000,delay*2,typeof e==='object'&&e&&'retryAfter' in e?Number(e.retryAfter)||0:0))}
 }finally{flushing=false;schedule(delay)}
}
export function enqueuePlaybackEvent(event:Event){if(pending.length>=100)return;pending.push({event,token:tokenProvider()});schedule(1000)}
if(typeof window!=='undefined')window.addEventListener('online',()=>{if(timer!==undefined){clearTimeout(timer);timer=undefined}schedule(1000)});
