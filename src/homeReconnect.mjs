// A single foreground recovery loop for an idempotent home-catalog read.
// A browser online event is a wakeup, not proof that the server is reachable.
const backoff = [1000, 2000, 4000, 8000, 15000, 30000];
const cancelled = () => new DOMException('Aborted', 'AbortError');
/**
 * @template T
 * @param {(signal:AbortSignal)=>Promise<T>} read
 * @param {{signal:AbortSignal, retryable:(error:any)=>boolean, timeoutError:()=>Error, offlineError:()=>Error, onSlow?:()=>void, onWaiting?:(error:any)=>void, timeoutMs?:number, slowMs?:number, delays?:number[], minGap?:number, random?:()=>number, host?:Window, page?:Document}} options
 * @returns {Promise<T>}
 */
export async function readHomeWithReconnect(read, options) {
 const {signal,retryable,timeoutError,offlineError,onSlow,onWaiting,timeoutMs=12000,slowMs=5000,delays=backoff,minGap=250,random=Math.random,host=window,page=document}=options;
 let wake=0, notify=()=>{}, interrupt=()=>{}, failures=0;
 const visible=()=>!page.hidden;
 const onWake=()=>{wake++;notify()};
 const onOffline=()=>{interrupt(offlineError());notify()};
 const onVisibility=()=>{if(!visible())interrupt(null);else onWake();notify()};
 const onAbort=()=>{interrupt(signal.reason??cancelled());notify()};
 const wakeEvents=['online','focus','pageshow','anyminus:telegram-resume'];
 for(const event of wakeEvents)host.addEventListener(event,onWake);
 host.addEventListener('offline',onOffline);
 page.addEventListener('visibilitychange',onVisibility);
 signal.addEventListener('abort',onAbort,{once:true});
 // The hard deadline (e.g. Retry-After) must never be bypassed by focus/online.
 const wait=(due,hard,revision)=>new Promise((resolve,reject)=>{
  let timer;
  const finish=(error)=>{clearTimeout(timer);notify=()=>{};if(error)reject(error);else resolve(undefined)};
  const check=()=>{clearTimeout(timer);if(signal.aborted){finish(signal.reason??cancelled());return}if(!visible())return;
   const target=wake!==revision?hard:Math.max(hard,due);const left=target-Date.now();if(left<=0)finish();else timer=setTimeout(check,left);
  };
  notify=check;check();
 });
 try{
  let due=0,hard=0,revision=wake;
  for(;;){
   await wait(due,hard,revision);
   if(signal.aborted)throw signal.reason??cancelled();
   if(!visible())continue;
   revision=wake;
   const child=new AbortController();let interrupted=false,interruption=null,timer,slowTimer;
   let rejectInterrupt;
   const abortPromise=new Promise((_,reject)=>{rejectInterrupt=reject});
   interrupt=error=>{if(interrupted)return;interrupted=true;interruption=error;child.abort();rejectInterrupt(error??cancelled())};
   timer=setTimeout(()=>interrupt(timeoutError()),timeoutMs);
   if(failures===0&&onSlow)slowTimer=setTimeout(onSlow,slowMs);
   try{
    const result=await Promise.race([Promise.resolve().then(()=>{if(child.signal.aborted)throw cancelled();return read(child.signal)}),abortPromise]);
    if(signal.aborted)throw signal.reason??cancelled();
    return result;
   }catch(error){
    if(signal.aborted)throw signal.reason??cancelled();
    if(interrupted&&interruption===null){due=hard=0;continue}
    const failure=interrupted?interruption:error;
    if(!retryable(failure))throw failure;
    onWaiting?.(failure);
    const now=Date.now();const base=delays[Math.min(failures,delays.length-1)];failures++;
    const delay=Math.max(minGap,Math.min(30000,Math.round(base*(0.9+random()*0.2))));
    const retryAfter=Number(failure?.retryAfter);const serverDelay=Number.isFinite(retryAfter)&&retryAfter>0?retryAfter:0;
    hard=now+Math.max(minGap,serverDelay);due=now+delay;
   }finally{clearTimeout(timer);clearTimeout(slowTimer);interrupt=()=>{}}
  }
 }finally{
  notify=()=>{};interrupt=()=>{};
  for(const event of wakeEvents)host.removeEventListener(event,onWake);
  host.removeEventListener('offline',onOffline);
  page.removeEventListener('visibilitychange',onVisibility);
  signal.removeEventListener('abort',onAbort);
 }
}
