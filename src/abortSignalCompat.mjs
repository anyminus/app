// iOS 15 WebKit has AbortController, but not these newer static methods.
export function installAbortSignalCompat(target=AbortSignal){
 if(typeof target.timeout!=='function')Object.defineProperty(target,'timeout',{configurable:true,writable:true,value(ms){
  const controller=new AbortController();
  setTimeout(()=>controller.abort(new DOMException('The operation timed out','TimeoutError')),ms);
  return controller.signal;
 }});
 if(typeof target.any!=='function')Object.defineProperty(target,'any',{configurable:true,writable:true,value(signals){
  const controller=new AbortController();const sources=[...new Set(signals)];
  const already=sources.find(signal=>signal.aborted);
  if(already){controller.abort(already.reason);return controller.signal}
  const listeners=new Map();
  const finish=signal=>{for(const [source,listener] of listeners)source.removeEventListener('abort',listener);listeners.clear();controller.abort(signal.reason)};
  for(const source of sources){const listener=()=>finish(source);listeners.set(source,listener);source.addEventListener('abort',listener,{once:true})}
  return controller.signal;
 }});
}
