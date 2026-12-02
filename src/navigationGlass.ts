import {useLayoutEffect,useRef} from 'react';

// 30fps reference: roughly 230ms travel, followed by elastic shape recovery.
// No layout reads per frame, and no animation loop when stationary.
const DURATION=570;
type Lens={index:number;sx:number;sy:number;glass:number};
const rest=(index:number):Lens=>({index,sx:1,sy:1,glass:0});
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const ease=(t:number)=>t*t*(3-2*t);
function sample(start:Lens,target:number,elapsed:number):Lens{
 const distance=target-start.index;
 const travel=Math.min(265,205+Math.abs(distance)*20);
 const u=Math.min(1,elapsed/travel),index=mix(start.index,target,1-Math.pow(1-u,2.4));
 const t=Math.min(1,elapsed/DURATION),stretch=1.19+Math.min(.10,Math.abs(distance)*.035);
 const shapes=[[0,start.sx,start.sy,start.glass],[.11,1.09,1.12,.88],[.32,stretch,1.12,1],[.46,1.20,1.19,1],[.61,.91,1.34,.88],[.75,.96,1.15,.59],[.90,1.025,.98,.17],[1,1,1,0]];
 const right=shapes.findIndex(k=>k[0]>=t),a=shapes[Math.max(0,right-1)],b=shapes[Math.max(0,right)];
 const f=ease(a===b?0:(t-a[0])/(b[0]-a[0]));
 return {index,sx:mix(a[1],b[1],f),sy:mix(a[2],b[2],f),glass:mix(a[3],b[3],f)};
}
export function useNavigationGlass(activeIndex:number,count:number){
 const nav=useRef<HTMLElement>(null),pill=useRef<HTMLSpanElement>(null),fill=useRef<HTMLSpanElement>(null),glass=useRef<HTMLSpanElement>(null),glyphs=useRef<HTMLSpanElement>(null);
 const previous=useRef({index:activeIndex,count}),live=useRef<Lens>(rest(activeIndex));
 useLayoutEffect(()=>{
  const prior=previous.current;previous.current={index:activeIndex,count};
  const bar=nav.current,p=pill.current,f=fill.current,g=glass.current,layer=glyphs.current;
  if(!bar||!p||!f||!g||!layer||activeIndex<0){live.current=rest(activeIndex);return}
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf=0,stopped=false;
  const clear=()=>{
   stopped=true;cancelAnimationFrame(raf);live.current=rest(activeIndex);delete bar.dataset.lensMoving;
   p.style.removeProperty('transform');f.style.removeProperty('transform');f.style.removeProperty('opacity');
   g.style.removeProperty('transform');g.style.removeProperty('opacity');layer.style.removeProperty('clip-path');layer.style.removeProperty('opacity');
  };
  if(prior.index===activeIndex||prior.count!==count||prior.index<0||media.matches){clear();return}
  const width=bar.clientWidth,height=bar.clientHeight,cell=(width-6)/count-2,cellHeight=height-8;
  if(cell<=0||cellHeight<=0){clear();return}
  const box=bar.getBoundingClientRect(),source=Array.from(bar.querySelectorAll<HTMLSpanElement>('button .ds-nav-indicator'));
  // Copy decorative glyphs only; never duplicate labels or interactive controls.
  const copies=Array.from(layer.querySelectorAll<HTMLSpanElement>('[data-lens-glyph]')).flatMap((copy,i)=>{
   const icon=source[i];if(!icon)return [];
   const r=icon.getBoundingClientRect(),x=r.left-box.left-bar.clientLeft,y=r.top-box.top-bar.clientTop;
   Object.assign(copy.style,{left:x+'px',top:y+'px',width:r.width+'px',height:r.height+'px'});
   return [{copy,center:x+r.width/2}];
  });
  const start={...live.current},t0=performance.now();bar.dataset.lensMoving='true';
  const draw=(s:Lens)=>{
   live.current=s;
   const shift=s.index*(cell+2),cx=4+cell/2+shift,cy=height/2,w=cell*s.sx,h=cellHeight*s.sy;
   const transform='translate3d('+shift+'px,0,0)',scale='scale('+s.sx+','+s.sy+')';
   p.style.transform=transform;f.style.transform=scale;f.style.opacity=String(1-.80*s.glass);
   g.style.transform=transform+' '+scale;g.style.opacity=String(s.glass);
   layer.style.clipPath='inset('+(cy-h/2)+'px '+(width-cx-w/2)+'px '+(height-cy-h/2)+'px '+(cx-w/2)+'px round 999px)';
   layer.style.opacity=String(s.glass);
   for(const {copy,center} of copies){
    const edge=Math.max(-1,Math.min(1,(center-cx)/(w/2))),proximity=Math.max(0,1-Math.abs(edge));
    const scale=1+s.glass*(.09+.13*proximity);
    copy.style.transform='translate3d('+edge*4*s.glass+'px,0,0) scale('+scale+')';
    copy.style.setProperty('--ds-glass-fringe',String(Math.abs(edge)*s.glass));
   }
  };
  const tick=(now:number)=>{if(stopped)return;if(media.matches||now-t0>=DURATION){clear();return}draw(sample(start,activeIndex,Math.max(0,now-t0)));raf=requestAnimationFrame(tick)};
  // Rapid taps continue from the current lens, rather than resetting to a tab.
  draw(start);raf=requestAnimationFrame(tick);
  const onResize=()=>clear(),onMotion=()=>{if(media.matches)clear()};
  window.addEventListener('resize',onResize);media.addEventListener?.('change',onMotion);
  return ()=>{stopped=true;cancelAnimationFrame(raf);window.removeEventListener('resize',onResize);media.removeEventListener?.('change',onMotion)};
 },[activeIndex,count]);
 return {nav,pill,fill,glass,glyphs};
}
