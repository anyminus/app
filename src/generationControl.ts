import {useCallback,useEffect,useRef,useState} from 'react';
type State={enabled:boolean;revision:number};
function parse(value:unknown):State|null{
 if(!value||typeof value!=='object')return null;
 const x=value as Record<string,unknown>;
 return typeof x.enabled==='boolean'&&typeof x.revision==='number'&&Number.isSafeInteger(x.revision)&&x.revision>=0?{enabled:x.enabled,revision:x.revision}:null;
}
export function useGenerationControl(origin:string,read:(signal:AbortSignal)=>Promise<unknown>){
 const [state,setState]=useState<State|null>(null);
 const trigger=useRef<()=>void>(()=>{});
 const invalidate=useCallback(()=>{setState(null);trigger.current()},[]);
 useEffect(()=>{
  let stopped=false,socket:WebSocket|null=null,request:AbortController|null=null,revision=-1,retryAt=0,lastMessage=0,connected=false;
  function accept(value:unknown){
   const next=parse(value);if(!next||stopped||next.revision<revision)return;
   revision=next.revision;setState(next);
  }
  async function refresh(){
   request?.abort();const c=new AbortController();request=c;
   const timeout=setTimeout(()=>c.abort(),7000);
   try{const x=await read(c.signal);if(!stopped&&!c.signal.aborted&&request===c){if(!parse(x)){if(!connected)setState(null)}else accept(x)}}
   catch{if(!stopped&&request===c&&!connected)setState(null)}
   finally{clearTimeout(timeout);if(request===c)request=null}
  }
  function connect(){
   if(stopped||document.visibilityState==='hidden'||socket||Date.now()<retryAt)return;
   try{
    const url=new URL('/demo/generation/ws',origin);url.protocol='wss:';
    const ws=new WebSocket(url);socket=ws;lastMessage=Date.now();
    ws.onmessage=e=>{if(stopped||socket!==ws)return;lastMessage=Date.now();if(e.data==='pong')return;try{const x=JSON.parse(String(e.data));if(x.type==='generation.state'&&parse(x)){connected=true;accept(x)}}catch{}};
    ws.onopen=()=>{lastMessage=Date.now()};
    ws.onerror=()=>{try{ws.close()}catch{}};
    ws.onclose=()=>{if(stopped||socket!==ws)return;socket=null;connected=false;retryAt=Date.now()+10000;if(document.visibilityState!=='hidden')void refresh()};
   }catch{retryAt=Date.now()+10000}
  }
  function visible(){if(document.visibilityState==='visible'){void refresh();connect()}}
  trigger.current=()=>{request?.abort();void refresh();if(socket){try{socket.send('ping')}catch{}}else connect()};
  void refresh();connect();
  const interval=window.setInterval(()=>{
   if(document.visibilityState==='hidden')return;
   if(!connected)void refresh();
   if(socket&&Date.now()-lastMessage>40000){try{socket.close()}catch{}}
   else if(socket?.readyState===WebSocket.OPEN){try{socket.send('ping')}catch{}}
   connect();
  },10000);
  document.addEventListener('visibilitychange',visible);window.addEventListener('focus',visible);window.addEventListener('online',visible);
  return()=>{stopped=true;trigger.current=()=>{};request?.abort();window.clearInterval(interval);document.removeEventListener('visibilitychange',visible);window.removeEventListener('focus',visible);window.removeEventListener('online',visible);try{socket?.close()}catch{}};
 },[origin,read]);
 return {enabled:state?.enabled===true,known:state!==null,invalidate};
}
