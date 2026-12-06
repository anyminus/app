import {useLayoutEffect,useRef,type MouseEvent,type PointerEvent} from 'react';
import './swipe-dismiss.css';
type Direction='up'|'down';
type Drag={id:number;x:number;y:number;start:number;panel:HTMLElement;active:boolean;rejected:boolean;distance:number};
const motion=220;
const sign=(direction:Direction)=>direction==='up'?-1:1;

// Opt-in informational surfaces only. No global listeners or React renders per frame.
export function useSwipeDismiss(direction:Direction,onDismiss:(()=>void)|undefined){
 const latest=useRef(onDismiss);latest.current=onDismiss;
 const drag=useRef<Drag|null>(null),settling=useRef<HTMLElement|null>(null),timer=useRef(0),suppressUntil=useRef(0);
 const enabled=!!onDismiss;
 function reduced(){return window.matchMedia('(prefers-reduced-motion: reduce)').matches}
 function clearPanel(panel:HTMLElement){panel.classList.remove('is-swipe-dragging','is-swipe-settling','is-swipe-exiting');panel.style.removeProperty('--ds-dismiss-y')}
 function reset(){window.clearTimeout(timer.current);timer.current=0;if(drag.current)clearPanel(drag.current.panel);if(settling.current)clearPanel(settling.current);drag.current=null;settling.current=null}
 useLayoutEffect(()=>()=>reset(),[enabled,direction]);
 function settle(d:Drag,commit:boolean){
  drag.current=null;suppressUntil.current=performance.now()+motion+400;
  const panel=d.panel;panel.classList.remove('is-swipe-dragging');
  if(reduced()){clearPanel(panel);if(commit)latest.current?.();return}
  settling.current=panel;panel.classList.add('is-swipe-settling');
  if(commit){
   panel.classList.add('is-swipe-exiting');
   const rect=panel.getBoundingClientRect();
   const distance=direction==='up'?rect.bottom+d.distance+16:window.innerHeight-rect.top+d.distance+16;
   panel.style.setProperty('--ds-dismiss-y',sign(direction)*Math.max(d.distance,distance)+'px');
  }else panel.style.setProperty('--ds-dismiss-y','0px');
  timer.current=window.setTimeout(()=>{timer.current=0;settling.current=null;clearPanel(panel);if(commit)latest.current?.()},motion);
 }
 function pointerDown(e:PointerEvent<HTMLElement>){
  if(!enabled||e.button!==0)return;
  if(!e.isPrimary){const d=drag.current;if(d)settle(d,false);return}
  if(timer.current)return;
  if(drag.current)reset();
  suppressUntil.current=0;
  drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),panel:e.currentTarget,active:false,rejected:false,distance:0};
 }
 function pointerMove(e:PointerEvent<HTMLElement>){
  const d=drag.current;if(!d||e.pointerId!==d.id||d.rejected)return;
  const dx=e.clientX-d.x,dy=sign(direction)*(e.clientY-d.y);
  if(!d.active){
   if(Math.abs(dx)>10&&Math.abs(dx)>=Math.abs(dy)||dy<-10){d.rejected=true;return}
   if(dy<8||dy<Math.abs(dx)*1.3)return;
   d.active=true;d.panel.classList.add('is-swipe-dragging');
   try{d.panel.setPointerCapture(d.id)}catch{/* Older WebKit may cancel a pointer instead. */}
  }
  d.distance=Math.max(0,dy);
  d.panel.style.setProperty('--ds-dismiss-y',sign(direction)*d.distance+'px');
  if(e.cancelable)e.preventDefault();
 }
 function pointerUp(e:PointerEvent<HTMLElement>){
  const d=drag.current;if(!d||e.pointerId!==d.id)return;
  if(!d.active){drag.current=null;if(d.rejected||Math.hypot(e.clientX-d.x,e.clientY-d.y)>10)suppressUntil.current=performance.now()+400;return}
  const distance=Math.max(0,sign(direction)*(e.clientY-d.y));
  const velocity=distance/Math.max(1,performance.now()-d.start);
  settle(d,distance>=80||(distance>=36&&velocity>=.65));
 }
 function pointerCancel(e:PointerEvent<HTMLElement>){
  // Implicit touch capture moves from the touched child to the panel on drag.
  if(e.type==='lostpointercapture'&&e.target!==e.currentTarget)return;
  const d=drag.current;if(d&&e.pointerId===d.id){if(d.active)settle(d,false);else drag.current=null}
 }
 function pointerLeave(e:PointerEvent<HTMLElement>){
  const d=drag.current;if(d&&e.pointerId===d.id&&!d.active&&e.pointerType==='mouse'){drag.current=null;suppressUntil.current=performance.now()+400}
 }
 function clickCapture(e:MouseEvent<HTMLElement>){
  if(timer.current||e.detail!==0&&performance.now()<suppressUntil.current){e.preventDefault();e.stopPropagation()}
 }
 return enabled?{onPointerDown:pointerDown,onPointerMove:pointerMove,onPointerUp:pointerUp,onPointerCancel:pointerCancel,onPointerLeave:pointerLeave,onLostPointerCapture:pointerCancel,onClickCapture:clickCapture}:{};
}
