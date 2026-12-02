import {useLayoutEffect,useRef} from 'react';

// Owner refinement: preserve the glass travel, but settle faster without
// the repeated slowdowns of independent smoothstep segments.
const DURATION=400;
type Lens={index:number;sx:number;sy:number;glass:number};
const rest=(index:number):Lens=>({index,sx:1,sy:1,glass:0});
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
type Shape=[time:number,sx:number,sy:number,glass:number];
// Shape-preserving cubic Hermite interpolation: shared tangent at each knot,
// zero at extrema/endpoints, no overshoot or stop at every intermediate knot.
function interpolate(keys:Shape[],column:1|2|3,elapsed:number){
 const right=keys.findIndex(k=>k[0]>=elapsed);
 if(right<=0)return keys[right===0?0:keys.length-1][column];
 const left=right-1,a=keys[left],b=keys[right],dt=b[0]-a[0],u=(elapsed-a[0])/dt;
 const slope=(i:number)=>(keys[i+1][column]-keys[i][column])/(keys[i+1][0]-keys[i][0]);
 const tangent=(i:number)=>{
  if(i===0||i===keys.length-1)return 0;
  const p=slope(i-1),q=slope(i);
  if(p*q<=0)return 0;
  const h0=keys[i][0]-keys[i-1][0],h1=keys[i+1][0]-keys[i][0],w0=2*h1+h0,w1=h1+2*h0;
  return (w0+w1)/(w0/p+w1/q);
 };
 const u2=u*u,u3=u2*u;
 return (2*u3-3*u2+1)*a[column]+(u3-2*u2+u)*dt*tangent(left)+(-2*u3+3*u2)*b[column]+(u3-u2)*dt*tangent(right);
}
function sample(start:Lens,target:number,elapsed:number):Lens{
 const distance=target-start.index;
 const travel=Math.min(245,190+Math.abs(distance)*18);
 const u=Math.min(1,elapsed/travel),index=mix(start.index,target,1-Math.pow(1-u,2.4));
 const stretch=1.19+Math.min(.10,Math.abs(distance)*.035);
 const shapes:Shape[]=[[0,start.sx,start.sy,start.glass],[45,1.09,1.12,.88],[130,stretch,1.12,1],[190,1.16,1.19,.98],[235,.96,1.27,.76],[300,.99,1.06,.23],[DURATION,1,1,0]];
 return {index,sx:interpolate(shapes,1,elapsed),sy:interpolate(shapes,2,elapsed),glass:interpolate(shapes,3,elapsed)};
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
