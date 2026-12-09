import {useLayoutEffect,useRef,useState,type PointerEvent,type KeyboardEvent} from 'react';
import {Minus,Plus,RotateCcw} from 'lucide-react';
import {Button,IconButton} from './design-system';
import {t as trUi} from '../../../i18n.mjs';
import {avatarCrop,transformAvatarCrop,encodeAvatar} from '../../../profileIdentity.mjs';
type Crop={zoom:number;x:number;y:number};
type Point={x:number;y:number};
const initial:Crop={zoom:1,x:.5,y:.5};
const midpoint=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const origin={x:0,y:0};
export function AvatarCropEditor({source,onConfirm,onCancel}:{source:HTMLImageElement;onConfirm:(avatar:string)=>void;onCancel:()=>void}){
 const [crop,setCrop]=useState<Crop>(initial),[error,setError]=useState('');
 const current=useRef(crop),stage=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),points=useRef(new Map<number,Point>());
 const w=source.naturalWidth,h=source.naturalHeight;
 const update=(from:Point,to:Point,factor=1)=>{const next=transformAvatarCrop(w,h,current.current,from,to,factor);current.current=next;setCrop(next);setError('')};
 const zoom=(factor:number)=>update(origin,origin,factor);
 const reset=()=>{current.current=initial;setCrop(initial);setError('')};
 function normalized(clientX:number,clientY:number){
  const r=stage.current!.getBoundingClientRect(),side=r.width*.8;
  return {x:(clientX-r.left-r.width/2)/side,y:(clientY-r.top-r.height/2)/side};
 }
 useLayoutEffect(()=>{
  const el=canvas.current;if(!el)return;const ctx=el.getContext('2d',{alpha:false});if(!ctx)return;
  const c=avatarCrop(w,h,crop.zoom,crop.x,crop.y),side=el.width*.8,scale=side/c.side;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,el.width,el.height);
  ctx.drawImage(source,el.width*.1-c.sx*scale,el.height*.1-c.sy*scale,w*scale,h*scale);
 },[source,w,h,crop]);
 useLayoutEffect(()=>{
  stage.current?.focus({preventScroll:true});
  const el=stage.current;if(!el)return;
  const wheel=(e:WheelEvent)=>{e.preventDefault();const p=normalized(e.clientX,e.clientY);update(p,p,Math.exp(-Math.max(-100,Math.min(100,e.deltaY))*.006))};
  el.addEventListener('wheel',wheel,{passive:false});return()=>{el.removeEventListener('wheel',wheel);points.current.clear()};
 },[source]);
 function down(e:PointerEvent<HTMLDivElement>){
  if(e.pointerType==='mouse'&&e.button!==0||points.current.size>=2)return;
  e.preventDefault();try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}points.current.set(e.pointerId,normalized(e.clientX,e.clientY));
 }
 function move(e:PointerEvent<HTMLDivElement>){
  const old=points.current.get(e.pointerId);if(!old)return;e.preventDefault();
  const next=normalized(e.clientX,e.clientY),other=[...points.current].find(([id])=>id!==e.pointerId)?.[1];
  points.current.set(e.pointerId,next);
  if(other){const before=distance(old,other),after=distance(next,other);if(before>.005&&after>.005)update(midpoint(old,other),midpoint(next,other),after/before)}
  else update(old,next);
 }
 function end(e:PointerEvent<HTMLDivElement>){points.current.delete(e.pointerId)}
 function key(e:KeyboardEvent<HTMLDivElement>){
  const moves:Record<string,Point>={ArrowLeft:{x:-.06,y:0},ArrowRight:{x:.06,y:0},ArrowUp:{x:0,y:-.06},ArrowDown:{x:0,y:.06}};
  if(e.key==='+'||e.key==='='){e.preventDefault();zoom(1.2)}
  else if(e.key==='-'){e.preventDefault();zoom(1/1.2)}
  else if(moves[e.key]){e.preventDefault();update(origin,moves[e.key])}
  else if(e.key==='Home'){e.preventDefault();reset()}
 }
 function confirm(){try{const c=current.current;onConfirm(encodeAvatar(source,w,h,c.zoom,c.x,c.y))}catch{setError(trUi('Не удалось обработать фото'))}}
 return <div className="ds-avatar-crop">
  <h2>{trUi('Кадрирование фото')}</h2>
  <div ref={stage} className="ds-avatar-crop-stage" data-no-edge-back data-zoom={crop.zoom.toFixed(3)} data-crop-x={crop.x.toFixed(4)} data-crop-y={crop.y.toFixed(4)} role="group" aria-label={trUi('Область кадрирования фото')} tabIndex={0} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={key}>
   <canvas ref={canvas} width={640} height={640} aria-hidden="true"/>
   <span className="ds-avatar-crop-mask" aria-hidden="true"/>
  </div>
  <p className="metadata ds-avatar-crop-hint">{trUi('Перемещайте фото пальцем и меняйте масштаб двумя пальцами.')}</p>
  <div className="ds-avatar-crop-tools">
   <IconButton label={trUi('Уменьшить фото')} disabled={crop.zoom<=1.0001} onClick={()=>zoom(1/1.25)}><Minus/></IconButton>
   <IconButton label={trUi('Сбросить кадр')} onClick={reset}><RotateCcw/></IconButton>
   <IconButton label={trUi('Увеличить фото')} disabled={crop.zoom>=4.9999} onClick={()=>zoom(1.25)}><Plus/></IconButton>
  </div>
  {error&&<p role="alert" className="metadata">{error}</p>}
  <Button variant="primary" onClick={confirm}>{trUi('Использовать фото')}</Button>
  <Button variant="secondary" onClick={onCancel}>{trUi('Отмена')}</Button>
 </div>
}
