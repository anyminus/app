import {useEffect,useRef,useState,type RefObject} from 'react';
const threshold=64;
const excluded='input,textarea,select,[contenteditable="true"],[role="slider"],[draggable="true"],[data-no-pull-refresh],.tab-bar,.original-mini-player,.modal-backdrop,.artist-rail,.karaoke-screen,.video-capture-panel,.video-result-panel';
const modal='dialog[open],[role="dialog"][aria-modal="true"],.modal-backdrop,.portrait-notice,.karaoke-screen,.video-capture-panel,.video-result-panel';
type Drag={id:number;x:number;y:number;active:boolean;distance:number;hash:string};
export type PullState={distance:number;refreshing:boolean};
const idle:PullState={distance:0,refreshing:false};
export function usePullRefresh(root:RefObject<HTMLDivElement|null>,enabled:boolean,routeKey:string,onRefresh:()=>void){
 const latest=useRef(onRefresh);latest.current=onRefresh;
 const [state,setState]=useState<PullState>(idle);
 useEffect(()=>{
  const app=root.current;if(!app||!enabled){setState(idle);return}
  let drag:Drag|null=null,timer=0,refreshing=false,suppressUntil=0;
  const blocked=()=>!!document.querySelector(modal)||document.body.classList.contains('karaoke-open');
  function reset(){drag=null;window.clearTimeout(timer);timer=0;refreshing=false;setState(idle)}
  function start(e:TouchEvent){
   if(refreshing)return;drag=null;if(e.touches.length!==1||blocked()||window.scrollY>1||e.defaultPrevented){reset();return}
   const target=e.target;if(!(target instanceof Element)||target.closest(excluded)||!app!.querySelector(':scope > .content')?.contains(target))return;
   for(let p:Element|null=target;p&&p!==app;p=p.parentElement){if(p instanceof HTMLElement&&p.scrollTop>1)return}
   const t=e.touches[0];drag={id:t.identifier,x:t.clientX,y:t.clientY,active:false,distance:0,hash:location.hash};
  }
  function move(e:TouchEvent){
   const d=drag;if(!d||refreshing)return;
   if(e.touches.length!==1||blocked()||location.hash!==d.hash||e.defaultPrevented||!e.cancelable){reset();return}
   const t=Array.from(e.touches).find(t=>t.identifier===d.id);if(!t){reset();return}
   const dy=t.clientY-d.y,dx=Math.abs(t.clientX-d.x);
   if(!d.active){if(dy< -8||(dx>10&&dx>=Math.abs(dy))||window.scrollY>1){reset();return}if(dy<10||dy<dx*1.5)return;d.active=true}
   e.preventDefault();d.distance=Math.min(96,Math.max(0,dy*.5));setState({distance:d.distance,refreshing:false});
  }
  function end(e:TouchEvent){
   const d=drag;if(!d||!Array.from(e.changedTouches).some(t=>t.identifier===d.id))return;
   drag=null;if(!d.active){reset();return}
   if(e.cancelable)e.preventDefault();suppressUntil=performance.now()+350;
   if(d.distance<threshold||blocked()||location.hash!==d.hash){reset();return}
   refreshing=true;setState({distance:threshold,refreshing:true});timer=window.setTimeout(()=>{if(!blocked()&&location.hash===d.hash)latest.current();else reset()},180);
  }
  function click(e:MouseEvent){if(performance.now()<suppressUntil){e.preventDefault();e.stopPropagation()}}
  app.addEventListener('touchstart',start,{passive:true});app.addEventListener('touchmove',move,{passive:false});app.addEventListener('touchend',end,{passive:false});app.addEventListener('touchcancel',reset,{passive:true});app.addEventListener('click',click,true);
  window.addEventListener('hashchange',reset);window.addEventListener('resize',reset);
  return()=>{window.clearTimeout(timer);app.removeEventListener('touchstart',start);app.removeEventListener('touchmove',move);app.removeEventListener('touchend',end);app.removeEventListener('touchcancel',reset);app.removeEventListener('click',click,true);window.removeEventListener('hashchange',reset);window.removeEventListener('resize',reset)};
 },[root,enabled,routeKey]);
 return enabled?state:idle;
}
