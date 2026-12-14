import {keepUiWords} from '../../../titleTypography.mjs';
import {useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import {CircleHelp,ChevronLeft,X} from 'lucide-react';
import {t as trUi} from '../../../i18n.mjs';
import {bubbleBounds,placeHelpBubble,helpAnchorRect,type BubblePlacement} from '../../../helpBubble';
const STEPS=[
  {
    "id": "cover",
    "selector": ".karaoke-cover",
    "title": "Фон из обложки",
    "message": "Нажмите на обложку, чтобы изменить фон плеера."
  },
  {
    "id": "artist",
    "selector": ".karaoke-heading",
    "title": "Исполнитель",
    "message": "Нажмите на имя исполнителя, чтобы найти другие его песни."
  },
  {
    "id": "lyrics",
    "selector": ".karaoke-lyrics",
    "title": "Текст песни",
    "message": "Нажмите на строку, чтобы перейти к ней. Цифры показывают время до начала пения или следующего куплета."
  },
  {
    "id": "quality",
    "selector": ".karaoke-report-action",
    "title": "Сообщить о проблеме караоке",
    "message": "Нажмите на треугольник, если заметили ошибку в тексте, синхронизации или звуке. Оцените караоке и отправьте отзыв в поддержку."
  },
  {
    "id": "transport",
    "selector": ".play-main",
    "title": "Управление воспроизведением",
    "message": "Центральная кнопка запускает песню или ставит её на паузу, а ползунок перематывает к любому моменту."
  },
  {
    "id": "next",
    "selector": ".karaoke-next-action",
    "title": "Следующее караоке",
    "message": "Нажмите кнопку справа от воспроизведения, чтобы перейти к следующему готовому караоке."
  },
  {
    "id": "focus",
    "selector": ".transport-left .icon-button",
    "title": "Показать микшер",
    "message": "Нажмите на микрофон, чтобы скрыть микшер и оставить больше места для текста. Повторное нажатие вернёт настройки."
  },
  {
    "id": "mixer",
    "selector": ".karaoke-mix-tools .mixer",
    "title": "Микшер",
    "message": "Настройте громкость музыки и голоса артиста отдельно. Нажмите на иконку дорожки, чтобы отключить или вернуть её звук."
  },
  {
    "id": "pitch",
    "selector": ".karaoke-mix-tools .karaoke-pitch",
    "title": "Тональность и скорость",
    "message": "Подберите тональность под свой голос или измените скорость песни. Эти параметры регулируются независимо."
  },
  {
    "id": "video",
    "selector": ".video-karaoke-trigger",
    "title": "Записать видео",
    "message": "Запишите исполнение с любого момента песни. Перед записью настройте звук, текст и маску. После записи можно сохранить видео и отдельные дорожки музыки и голоса."
  }
] as const;
type Step=typeof STEPS[number];
type Props={hasCover:boolean;timed:boolean;pitchAvailable:boolean;mixerExpanded:boolean;onMixer:(open:boolean)=>void};
type GroupRect={left:number;top:number;width:number;height:number};
type Position=BubblePlacement&{helpTop:number;helpRight:number;group?:GroupRect};
export function PlayerCoach({hasCover,timed,pitchAvailable,mixerExpanded,onMixer}:Props){
 const host=useRef<HTMLDivElement>(null),panel=useRef<HTMLElement>(null),help=useRef<HTMLButtonElement>(null);
 const [tour,setTour]=useState<readonly Step[]>([]),[index,setIndex]=useState(0),[position,setPosition]=useState<Position|null>(null);
 const step=tour[index];const mixer=step?.id==='mixer'||step?.id==='pitch';
 useLayoutEffect(()=>{onMixer(mixer);return()=>onMixer(false)},[mixer,onMixer]);
 function start(){
  const root=host.current?.closest('.karaoke-screen');
  const items=STEPS.filter(s=>s.id==='cover'?hasCover:s.id==='lyrics'?timed:s.id==='pitch'?pitchAvailable:s.id==='video'||s.id==='quality'||s.id==='next'?!!root?.querySelector(s.selector+':not(:disabled)'):true);
  setIndex(0);setTour(items);
 }
 function close(){setTour([]);setIndex(0);requestAnimationFrame(()=>help.current?.focus({preventScroll:true}))}
 useLayoutEffect(()=>{
  const root=host.current?.closest<HTMLElement>('.karaoke-screen'),lyrics=root?.querySelector<HTMLElement>('.karaoke-lyrics');if(!root||!lyrics)return;
  let targets:HTMLElement[]=[];
  function bind(){const next=step?step.id==='pitch'?Array.from(root!.querySelectorAll<HTMLElement>(step.selector)):[step.id==='lyrics'?root!.querySelector<HTMLElement>('.lyric.current')??root!.querySelector<HTMLElement>(step.selector):root!.querySelector<HTMLElement>(step.selector)].filter((el):el is HTMLElement=>!!el):[];if(next.length===targets.length&&next.every((el,i)=>el===targets[i]))return;targets.forEach(el=>el.removeAttribute('data-player-coach-target'));targets=next;targets.forEach(el=>el.setAttribute('data-player-coach-target',step?.id==='pitch'?'group':'true'))}
  function measure(){
   bind();const r=root!.getBoundingClientRect(),l=lyrics!.getBoundingClientRect(),bounds=bubbleBounds(root!);
   const content=panel.current?.querySelector<HTMLElement>('.help-bubble-body');
   const rects=targets.map(helpAnchorRect);
   const anchor=rects.length>1?new DOMRect(Math.min(...rects.map(v=>v.left)),Math.min(...rects.map(v=>v.top)),Math.max(...rects.map(v=>v.right))-Math.min(...rects.map(v=>v.left)),Math.max(...rects.map(v=>v.bottom))-Math.min(...rects.map(v=>v.top))):rects[0]??l;
   const group=step?.id==='pitch'&&rects.length===2?{left:anchor.left-r.left,top:anchor.top-r.top,width:anchor.width,height:anchor.height}:undefined;
   const p=placeHelpBubble(anchor,bounds,(content?.scrollHeight??150)+2);
   const next:Position={...p,left:p.left-r.left,top:p.top-r.top,helpTop:l.top-r.top+3,helpRight:r.right-l.right+3,group};
   setPosition(prev=>prev&&JSON.stringify(prev.group)===JSON.stringify(next.group)&&prev.side===next.side&&prev.showArrow===next.showArrow&&Math.abs(prev.left-next.left)<.5&&Math.abs(prev.top-next.top)<.5&&Math.abs(prev.width-next.width)<.5&&Math.abs(prev.maxHeight-next.maxHeight)<.5&&Math.abs(prev.arrow-next.arrow)<.5&&Math.abs(prev.helpTop-next.helpTop)<.5&&Math.abs(prev.helpRight-next.helpRight)<.5?prev:next);
  }
  measure();const observer=new ResizeObserver(measure);observer.observe(root);observer.observe(lyrics);if(panel.current)observer.observe(panel.current);
  const frame=requestAnimationFrame(measure);const tracking=step?window.setInterval(measure,120):undefined;window.addEventListener('resize',measure);window.addEventListener('scroll',measure,true);window.visualViewport?.addEventListener('resize',measure);
  return()=>{cancelAnimationFrame(frame);window.clearInterval(tracking);observer.disconnect();window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure,true);window.visualViewport?.removeEventListener('resize',measure);targets.forEach(el=>el.removeAttribute('data-player-coach-target'))};
 },[step?.id,mixerExpanded,!!step]);
 useLayoutEffect(()=>{if(!step)return;function key(e:KeyboardEvent){if(e.key==='Escape'){e.preventDefault();close()}}window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[step?.id]);
 return <div ref={host} className={"player-coach-layer"+(step?" player-coach-active":"")}>
  {step?.id==='pitch'&&position?.group&&<div aria-hidden="true" className="player-coach-group-outline" style={position.group}/> }
  {!step&&position&&<button ref={help} type="button" className="player-coach-help" aria-label={trUi('Подсказки плеера')} title={trUi('Подсказки плеера')} style={{top:position.helpTop,right:position.helpRight}} onClick={start}><CircleHelp size={21}/></button>}
  {step&&position&&<aside ref={panel} className="player-coach-panel help-bubble" data-am-edge-block data-side={position.side} data-arrow={String(position.showArrow)} aria-label={trUi('Подсказки плеера')} data-step={step.id} style={{left:position.left,top:position.top,width:position.width,maxHeight:position.maxHeight,'--bubble-arrow':position.arrow+'px'} as CSSProperties}>
   <div className="help-bubble-tail" aria-hidden="true"/><div className="help-bubble-body">
   <div className="player-coach-heading"><span>{trUi('Подсказки плеера')} · {index+1}/{tour.length}</span><button type="button" aria-label={trUi('Закрыть подсказки')} onClick={close}><X size={18}/></button></div>
   <strong>{keepUiWords(trUi(step.title))}</strong><p role="status">{keepUiWords(trUi(step.message))}</p>
   <div className="player-coach-dots" aria-hidden="true">{tour.map((s,i)=><i key={s.id} className={i===index?'active':undefined}/>)}</div>
   <div className="player-coach-actions">{index>0&&<button type="button" aria-label={trUi('Предыдущая подсказка')} onClick={()=>setIndex(n=>n-1)}><ChevronLeft size={20}/></button>}<button type="button" onClick={close}>{keepUiWords(trUi('Пропустить обучение'))}</button><button type="button" className="player-coach-next" onClick={()=>index===tour.length-1?close():setIndex(n=>n+1)}>{trUi(index===tour.length-1?'Завершить обучение':'Далее')}</button></div>
  </div></aside>}
 </div>
}
