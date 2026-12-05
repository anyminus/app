import {useEffect,useRef,type RefObject} from 'react';

// Native touch events keep vertical scrolling and existing range controls
// untouched until we have positively identified a rightward edge gesture.
const blocked='dialog[open], [role="dialog"][aria-modal="true"], .modal-backdrop, .video-capture-panel, .video-result-panel, .player-coach-panel';
const interactive='input,textarea,select,[contenteditable="true"],[role="slider"],[draggable="true"],[data-no-edge-back],.karaoke-timeline,.karaoke-mix-tools,.original-mini-player,.tab-bar';
type Drag={id:number;x:number;y:number;start:number;dx:number;active:boolean;surface:HTMLElement;width:number;hash:string};
export function useEdgeBack(root:RefObject<HTMLDivElement|null>,enabled:boolean,onBack:()=>void,routeKey:string,showPreview?:(app:HTMLDivElement)=>HTMLElement|null){
 const latest=useRef(onBack);latest.current=onBack;const previewFactory=useRef(showPreview);previewFactory.current=showPreview;
 useEffect(()=>{
  const app=root.current;if(!app||!enabled)return;
  let drag:Drag|null=null,timer=0,animation:HTMLElement|null=null,preview:HTMLElement|null=null,suppressUntil=0;
  const reduce=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isBlocked=()=>!!document.querySelector(blocked);
  function clear(){
   window.clearTimeout(timer);timer=0;drag=null;
   if(animation){animation.classList.remove('edge-back-surface','edge-back-settling');animation.style.removeProperty('--edge-back-x');animation=null}
   preview?.remove();preview=null;app!.removeAttribute('data-edge-dragging');
  }
  function moveSurface(surface:HTMLElement,x:number){animation=surface;surface.classList.add('edge-back-surface');surface.style.setProperty('--edge-back-x',x+'px');app!.setAttribute('data-edge-dragging','true')}
  function settle(commit:boolean){
   const d=drag;drag=null;if(!d?.active){clear();return}
   const surface=d.surface;const duration=reduce()||!preview?0:180;
   // A cold deep link has no previous viewport; don't expose a blank panel.
   if(preview){surface.classList.add('edge-back-settling');moveSurface(surface,commit?d.width:0)}
   suppressUntil=performance.now()+duration+250;
   timer=window.setTimeout(()=>{const navigate=commit&&location.hash===d.hash&&!isBlocked();clear();if(navigate)latest.current()},duration);
  }
  function start(e:TouchEvent){
   if(timer||e.touches.length!==1||isBlocked()||e.defaultPrevented)return;
   const target=e.target;if(!(target instanceof Element)||target.closest(interactive))return;
   const t=e.touches[0],rect=app!.getBoundingClientRect();
   if(t.clientX<rect.left||t.clientX-rect.left>30)return;
   const surface=app!.querySelector<HTMLElement>('.karaoke-screen')??app!.querySelector<HTMLElement>(':scope > .content');
   if(!surface||!surface.contains(target))return;
   const r=surface.getBoundingClientRect();
   if(t.clientY<r.top||t.clientY>r.bottom||r.width<100)return;
   drag={id:t.identifier,x:t.clientX,y:t.clientY,start:performance.now(),dx:0,active:false,surface,width:r.width,hash:location.hash};
  }
  function move(e:TouchEvent){
   const d=drag;if(!d)return;
   if(e.touches.length!==1||isBlocked()||location.hash!==d.hash){settle(false);return}
   const t=Array.from(e.touches).find(t=>t.identifier===d.id);if(!t){settle(false);return}
   const dx=t.clientX-d.x,dy=t.clientY-d.y;
   if(!d.active){
    if(Math.abs(dy)>12&&Math.abs(dy)>=Math.abs(dx)||dx < -10){clear();return}
    if(dx<10||dx<Math.abs(dy)*1.5)return;
    // If the browser or Telegram has already taken the gesture, do not
    // perform an additional application navigation.
    if(!e.cancelable){clear();return}
    d.active=true;preview=previewFactory.current?.(app!)??null;
   }
   if(!e.cancelable){settle(false);return}
   e.preventDefault();d.dx=Math.max(0,Math.min(d.width,dx));if(preview)moveSurface(d.surface,d.dx);
  }
  function end(e:TouchEvent){
   const d=drag;if(!d||!Array.from(e.changedTouches).some(t=>t.identifier===d.id))return;
   if(d.active&&e.cancelable)e.preventDefault();
   const velocity=d.dx/Math.max(1,performance.now()-d.start);
   settle(d.active&&(d.dx>=d.width*.32||(d.dx>=64&&velocity>=.55)));
  }
  function cancel(){settle(false)}
  function click(e:MouseEvent){if(performance.now()<suppressUntil){e.preventDefault();e.stopPropagation()}}
  app.addEventListener('touchstart',start,{passive:true});
  app.addEventListener('touchmove',move,{passive:false});
  app.addEventListener('touchend',end,{passive:false});
  app.addEventListener('touchcancel',cancel,{passive:true});
  app.addEventListener('click',click,true);
  window.addEventListener('hashchange',clear);window.addEventListener('resize',clear);
  return()=>{clear();app.removeEventListener('touchstart',start);app.removeEventListener('touchmove',move);app.removeEventListener('touchend',end);app.removeEventListener('touchcancel',cancel);app.removeEventListener('click',click,true);window.removeEventListener('hashchange',clear);window.removeEventListener('resize',clear)};
 },[root,enabled,routeKey]);
}
