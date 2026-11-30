import {Fragment,useLayoutEffect,useRef,type RefObject} from 'react';
import {plainLyricScrollTarget} from './lyrics.mjs';

// Preserve the original pre-wrap paragraph and whitespace; mark logical lines for measurement.
export function PlainLyrics({text}:{text:string}){
 return <p className="plain-lyrics">{text.split(/\r\n|\r|\n/).map((line,i)=><Fragment key={i}>{i>0?'\n':null}<span data-plain-line={line.trim()?'':undefined}>{line}</span></Fragment>)}</p>
}
type Options={viewport:RefObject<HTMLDivElement|null>;text:string;enabled:boolean;duration:number;position:number;playing:boolean;seekRevision:number;readPosition?:()=>number};
export function usePlainLyricScroll({viewport,text,enabled,duration,position,playing,seekRevision,readPosition}:Options){
 const latest=useRef({position,playing,readPosition});latest.current={position,playing,readPosition};
 const controller=useRef<((seeked:boolean)=>void)|null>(null),priorSeek=useRef(seekRevision);
 useLayoutEffect(()=>{
  const el=viewport.current;if(!enabled||!text||duration<=0||!el)return;
  const paragraph=el.querySelector<HTMLElement>('.plain-lyrics');if(!paragraph)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let centers:number[]=[],height=0,maxScroll=0,frame=0,holdUntil=0,manual=false,lastWritten=el.scrollTop,lastFrame=0,disposed=false,touching=false;
  const measure=()=>{const origin=el.getBoundingClientRect().top+el.clientTop-el.scrollTop;height=el.clientHeight;maxScroll=Math.max(0,el.scrollHeight-height);centers=Array.from(paragraph.querySelectorAll<HTMLElement>('[data-plain-line]'),line=>{const r=line.getBoundingClientRect();return r.top+r.height/2-origin});};
  const target=()=>plainLyricScrollTarget(centers,latest.current.readPosition?.()??latest.current.position,duration,height,maxScroll,reduced.matches);
  const write=(value:number)=>{if(Math.abs(el.scrollTop-value)>.25)el.scrollTop=value;lastWritten=el.scrollTop};
  const markManual=()=>{manual=true;holdUntil=performance.now()+5000};
  const scroll=()=>{if(Math.abs(el.scrollTop-lastWritten)>1){markManual();lastWritten=el.scrollTop}};
  const touchStart=()=>{touching=true;markManual()};
  const touchEnd=()=>{touching=false;markManual()};
  const key=(e:KeyboardEvent)=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))markManual()};
  const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;lastFrame=0};
  const tick=(now:number)=>{frame=0;if(disposed||!latest.current.playing)return;
   const dt=lastFrame?Math.min(100,now-lastFrame):16;lastFrame=now;
   if(!touching&&now>=holdUntil){const y=target();
    if(manual&&!reduced.matches&&Math.abs(y-el.scrollTop)>1){const delta=y-el.scrollTop;write(el.scrollTop+Math.sign(delta)*Math.min(Math.abs(delta),Math.max(1,Math.abs(delta)*(1-Math.exp(-dt/350))),dt*.8))}
    else{manual=false;write(y)}
   }
   frame=requestAnimationFrame(tick);
  };
  const schedule=()=>{if(!frame&&latest.current.playing)frame=requestAnimationFrame(tick)};
  const sync=(seeked:boolean)=>{if(seeked){manual=false;holdUntil=0;touching=false;measure();write(target())}else if(!latest.current.playing&&!manual&&!touching)write(target());if(latest.current.playing)schedule();else stop()};
  const resize=()=>{if(disposed)return;measure();if(!manual&&!touching)write(target())};
  measure();write(target());controller.current=sync;schedule();
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize);observer?.observe(el);observer?.observe(paragraph);
  void document.fonts?.ready.then(resize);
  el.addEventListener('scroll',scroll,{passive:true});el.addEventListener('wheel',markManual,{passive:true});el.addEventListener('touchstart',touchStart,{passive:true});el.addEventListener('touchend',touchEnd,{passive:true});el.addEventListener('touchcancel',touchEnd,{passive:true});el.addEventListener('keydown',key);
  return()=>{disposed=true;stop();observer?.disconnect();controller.current=null;el.removeEventListener('scroll',scroll);el.removeEventListener('wheel',markManual);el.removeEventListener('touchstart',touchStart);el.removeEventListener('touchend',touchEnd);el.removeEventListener('touchcancel',touchEnd);el.removeEventListener('keydown',key)};
 },[viewport,text,enabled,duration]);
 useLayoutEffect(()=>{const seeked=priorSeek.current!==seekRevision;priorSeek.current=seekRevision;controller.current?.(seeked)},[position,playing,seekRevision]);
}
