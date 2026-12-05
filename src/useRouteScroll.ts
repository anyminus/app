import {useCallback,useLayoutEffect,useRef,type RefObject} from 'react';

// Session-local offsets only: no account storage, DOM snapshots or retained players.
const MAX_ENTRIES=64;
const RESTORE_MS=6000;
type Current={key:string;hash:string;restorable:boolean;pending:boolean};
export function useRouteScroll(root:RefObject<HTMLDivElement|null>,key:string,restorable:boolean){
 const positions=useRef(new Map<string,number>());
 const current=useRef<Current|null>(null);
 const save=useCallback(()=>{
  const c=current.current;if(!c||!c.restorable||c.pending||location.hash!==c.hash||document.body.classList.contains('karaoke-open'))return;
  const map=positions.current;map.delete(c.key);map.set(c.key,Math.max(0,window.scrollY));
  if(map.size>MAX_ENTRIES){const oldest=map.keys().next().value;if(oldest!==undefined)map.delete(oldest)}
 },[]);
 useLayoutEffect(()=>{
  const previous=window.history.scrollRestoration;
  window.history.scrollRestoration='manual';
  return()=>{window.history.scrollRestoration=previous};
 },[]);
 useLayoutEffect(()=>{
  const c:Current={key,hash:location.hash,restorable,pending:true};current.current=c;
  const target=restorable?(positions.current.get(key)??0):0;
  let observer:ResizeObserver|undefined,frame=0,timer=0,done=false;
  const stop=()=>{done=true;c.pending=false;observer?.disconnect();cancelAnimationFrame(frame);clearTimeout(timer)};
  const maxScroll=()=>Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
  const apply=(final=false)=>{
   if(done)return;
   if(location.hash!==c.hash){stop();return}
   // The karaoke screen manages its own lyrics scroll and viewport.
   if(document.body.classList.contains('karaoke-open')){if(final||!restorable)stop();return}
   if(target<=maxScroll()+1||final){window.scrollTo(0,Math.min(target,maxScroll()));stop();return}
  };
  const tryFrame=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>apply())};
  const cancel=()=>{if(c.pending)stop()};
  window.addEventListener('scroll',save,{passive:true});
  window.addEventListener('touchstart',cancel,{passive:true});
  window.addEventListener('pointerdown',cancel,{passive:true});
  window.addEventListener('wheel',cancel,{passive:true});
  window.addEventListener('keydown',cancel);
  if(!document.body.classList.contains('karaoke-open'))window.scrollTo(0,0);
  // Wait until the next frame (and async list growth) rather than restoring
  // against the old route's height or the initial skeleton.
  if(typeof ResizeObserver!=='undefined'&&root.current){observer=new ResizeObserver(tryFrame);observer.observe(root.current)}
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>apply())});
  timer=window.setTimeout(()=>apply(true),RESTORE_MS);
  return()=>{stop();window.removeEventListener('scroll',save);window.removeEventListener('touchstart',cancel);window.removeEventListener('pointerdown',cancel);window.removeEventListener('wheel',cancel);window.removeEventListener('keydown',cancel)};
 },[root,key,restorable,save]);
 return save;
}
