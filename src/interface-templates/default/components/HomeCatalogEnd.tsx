import {useEffect,useRef} from 'react';

// Invisible list-end marker; intersection handles touch, keyboard and restored
// scroll positions. A viewport check covers older WebViews without IO.
export function HomeCatalogEnd({onReach}:{onReach?:()=>void}){
 const ref=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el||!onReach)return;
  const check=()=>{
   if(document.visibilityState==='hidden')return;
   const bounds=el.getBoundingClientRect();
   if(bounds.top<=window.innerHeight+120&&bounds.bottom>=0)onReach();
  };
  let observer:IntersectionObserver|undefined;
  if(typeof IntersectionObserver!=='undefined'){
   observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))check()},{rootMargin:'0px 0px 120px 0px'});
   observer.observe(el);
  }else{
   window.addEventListener('scroll',check,{passive:true,capture:true});
   window.addEventListener('resize',check);
   check();
  }
  document.addEventListener('visibilitychange',check);
  return()=>{observer?.disconnect();window.removeEventListener('scroll',check,true);window.removeEventListener('resize',check);document.removeEventListener('visibilitychange',check)};
 },[onReach]);
 return <span ref={ref} data-home-catalog-end aria-hidden="true" style={{display:'block',height:1,pointerEvents:'none'}}/>;
}
