import {useEffect,useRef} from 'react';

// Observe the actual control or marker, including in older WebViews without IO.
export function useCatalogEnd<T extends HTMLElement>(onReach:(()=>void)|undefined,bottomMargin=0){
 const ref=useRef<T>(null);
 useEffect(()=>{
  const el=ref.current;if(!el||!onReach)return;
  let active=true;
  const check=()=>{
   if(!active||ref.current!==el||document.visibilityState==='hidden')return;
   const bounds=el.getBoundingClientRect();
   if(bounds.top<=window.innerHeight+bottomMargin&&bounds.bottom>=0&&bounds.height>0){
    active=false;
    onReach();
   }
  };
  let observer:IntersectionObserver|undefined;
  if(typeof IntersectionObserver!=='undefined'){
   observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))check()},{rootMargin:`0px 0px ${bottomMargin}px 0px`});
   observer.observe(el);
  }else{
   window.addEventListener('scroll',check,{passive:true,capture:true});
   window.addEventListener('resize',check);
   check();
  }
  document.addEventListener('visibilitychange',check);
  return()=>{active=false;observer?.disconnect();window.removeEventListener('scroll',check,true);window.removeEventListener('resize',check);document.removeEventListener('visibilitychange',check)};
 },[onReach,bottomMargin]);
 return ref;
}

export function HomeCatalogEnd({onReach}:{onReach?:()=>void}){
 const ref=useCatalogEnd<HTMLSpanElement>(onReach,120);
 return <span ref={ref} data-home-catalog-end aria-hidden="true" style={{display:'block',height:1,pointerEvents:'none'}}/>;
}
