import {Fragment,useLayoutEffect,useRef,type RefObject} from 'react';
import {plainLyricScrollTarget} from './lyrics.mjs';

// Preserve the original pre-wrap paragraph and whitespace; mark logical lines for measurement.
export function PlainLyrics({text}:{text:string}){
 return <p className="plain-lyrics"><span className="plain-lyric-position" aria-hidden="true" hidden/>{text.split(/\r\n|\r|\n/).map((line,i)=><Fragment key={i}>{i>0?'\n':null}<span data-plain-line={line.trim()?'':undefined}>{line}</span></Fragment>)}</p>
}
type Options={viewport:RefObject<HTMLDivElement|null>;text:string;enabled:boolean;autoScroll?:boolean;duration:number;position:number;playing:boolean;seekRevision:number;readPosition?:()=>number};
export function usePlainLyricScroll({viewport,text,enabled,autoScroll=true,duration,position,playing,seekRevision,readPosition}:Options){
 const latest=useRef({position,playing,readPosition});latest.current={position,playing,readPosition};
 const controller=useRef<((seeked:boolean)=>void)|null>(null),priorSeek=useRef(seekRevision);
 useLayoutEffect(()=>{
  const el=viewport.current;if(!enabled||!text||duration<=0||!el)return;
  const paragraph=el.querySelector<HTMLElement>('.plain-lyrics'),marker=paragraph?.querySelector<HTMLElement>('.plain-lyric-position');if(!paragraph||!marker)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let centers:number[]=[],bottoms:number[]=[],marked=-1,height=0,maxScroll=0,frame=0,holdUntil=0,manual=false,lastWritten=el.scrollTop,lastFrame=0,disposed=false,touching=false;
  const measure=()=>{
   height=el.clientHeight;
   const origin=el.getBoundingClientRect().top+el.clientTop-el.scrollTop;
   const lines=Array.from(paragraph.querySelectorAll<HTMLElement>('[data-plain-line]'));
   // Place the first logical line at the viewport center at scrollTop=0.
   // Recompute from the unpadded geometry after viewport/font/mixer changes.
   const first=lines[0]?.getBoundingClientRect(),padding=parseFloat(getComputedStyle(paragraph).paddingTop)||0;
   if(first&&height>0){const start=Math.max(0,padding+height/2-(first.top+first.height/2-origin));if(Math.abs(start-padding)>.25)paragraph.style.setProperty('--plain-lyric-start-space',start.toFixed(2)+'px');}
   maxScroll=Math.max(0,el.scrollHeight-height);
   const paragraphTop=paragraph.getBoundingClientRect().top,rows=lines.map(line=>line.getBoundingClientRect());
   centers=rows.map(r=>r.top+r.height/2-origin);bottoms=rows.map(r=>r.bottom-paragraphTop);marked=-1;
  };
  const read=()=>latest.current.readPosition?.()??latest.current.position;
  const target=()=>plainLyricScrollTarget(centers,read(),duration,height,maxScroll,reduced.matches);
  // Interpolate between measured row bottoms using the same fractional line index as auto-scroll.
  const updateMarker=()=>{const position=read();if(!bottoms.length||!Number.isFinite(position)){marker.hidden=true;return;}const cursor=Math.min(bottoms.length-1,Math.max(0,Math.min(1,position/duration))*bottoms.length),index=Math.floor(cursor),a=bottoms[index],b=bottoms[Math.min(index+1,bottoms.length-1)];const y=reduced.matches?a:a+(b-a)*(cursor-index);marker.style.top=y.toFixed(2)+'px';if(index!==marked){marked=index;marker.dataset.line=String(index);}marker.hidden=false;};
  const write=(value:number)=>{if(!autoScroll)return;if(Math.abs(el.scrollTop-value)>.25)el.scrollTop=value;lastWritten=el.scrollTop};
  const markManual=()=>{manual=true;holdUntil=performance.now()+5000};
  const scroll=()=>{if(Math.abs(el.scrollTop-lastWritten)>1){markManual();lastWritten=el.scrollTop}};
  const touchStart=()=>{touching=true;markManual()};
  const touchEnd=()=>{touching=false;markManual()};
  const key=(e:KeyboardEvent)=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))markManual()};
  const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;lastFrame=0};
  const tick=(now:number)=>{frame=0;if(disposed||!latest.current.playing)return;
   const dt=lastFrame?Math.min(100,now-lastFrame):16;lastFrame=now;
   updateMarker();if(autoScroll&&!touching&&now>=holdUntil){const y=target();
    if(manual&&!reduced.matches&&Math.abs(y-el.scrollTop)>1){const delta=y-el.scrollTop;write(el.scrollTop+Math.sign(delta)*Math.min(Math.abs(delta),Math.max(1,Math.abs(delta)*(1-Math.exp(-dt/350))),dt*.8))}
    else{manual=false;write(y)}
   }
   frame=requestAnimationFrame(tick);
  };
  const schedule=()=>{if(!frame&&latest.current.playing)frame=requestAnimationFrame(tick)};
  const sync=(seeked:boolean)=>{if(seeked){manual=false;holdUntil=0;touching=false;measure();write(target())}else if(!latest.current.playing&&!manual&&!touching)write(target());updateMarker();if(latest.current.playing)schedule();else stop()};
  const resize=()=>{if(disposed)return;measure();updateMarker();if(!manual&&!touching)write(target())};
  measure();updateMarker();write(target());controller.current=sync;schedule();
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize);observer?.observe(el);observer?.observe(paragraph);
  void document.fonts?.ready.then(resize);
  el.addEventListener('scroll',scroll,{passive:true});el.addEventListener('wheel',markManual,{passive:true});el.addEventListener('touchstart',touchStart,{passive:true});el.addEventListener('touchend',touchEnd,{passive:true});el.addEventListener('touchcancel',touchEnd,{passive:true});el.addEventListener('keydown',key);
  return()=>{disposed=true;marker.hidden=true;delete marker.dataset.line;paragraph.style.removeProperty('--plain-lyric-start-space');stop();observer?.disconnect();controller.current=null;el.removeEventListener('scroll',scroll);el.removeEventListener('wheel',markManual);el.removeEventListener('touchstart',touchStart);el.removeEventListener('touchend',touchEnd);el.removeEventListener('touchcancel',touchEnd);el.removeEventListener('keydown',key)};
 },[viewport,text,enabled,autoScroll,duration]);
 useLayoutEffect(()=>{const seeked=priorSeek.current!==seekRevision;priorSeek.current=seekRevision;controller.current?.(seeked)},[position,playing,seekRevision]);
}
