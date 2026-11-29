import {useProfileStorage,type ProfileStorage} from './profileStorage';
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import {CircleHelp,ChevronLeft,X} from 'lucide-react';
import {t as trUi} from './i18n.mjs';

const KEY='anyminus:player-coach-v1';
const COVER_KEY='anyminus:cover-background-coach-v1';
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
    "id": "plain",
    "selector": ".karaoke-lyrics",
    "title": "Текст песни",
    "message": "Если текст без таймкодов, прокручивайте его вручную."
  },
  {
    "id": "transport",
    "selector": ".karaoke-transport",
    "title": "Управление воспроизведением",
    "message": "Запускайте и ставьте песню на паузу центральной кнопкой. Стрелки перемещают на 10 секунд."
  },
  {
    "id": "timeline",
    "selector": ".karaoke-timeline",
    "title": "Позиция песни",
    "message": "Передвигайте ползунок, чтобы перейти к любому моменту песни."
  },
  {
    "id": "focus",
    "selector": ".transport-right .icon-button:last-child",
    "title": "Показать микшер",
    "message": "Нажмите на микрофон, чтобы скрыть микшер и оставить больше места для текста. Повторное нажатие вернёт настройки."
  },
  {
    "id": "mixer",
    "selector": ".karaoke-mix-tools .mixer",
    "title": "Микшер",
    "message": "Настройте громкость музыки и голоса артиста отдельно. Нажмите на иконку дорожки, чтобы выключить или вернуть её звук."
  },
  {
    "id": "mixer-music",
    "selector": ".mixer .gain:nth-child(2)",
    "title": "Музыка",
    "message": "Ползунок меняет громкость музыки. Нажмите на ноту, чтобы выключить или вернуть звук."
  },
  {
    "id": "mixer-vocal",
    "selector": ".mixer .gain:nth-child(3)",
    "title": "Голос артиста",
    "message": "Оставьте немного оригинального вокала для подсказки или отключите его полностью."
  },
  {
    "id": "pitch",
    "selector": ".karaoke-pitch:not(.karaoke-speed)",
    "title": "Тональность",
    "message": "Кнопками + и − подберите тональность под свой голос, не меняя скорость песни."
  },
  {
    "id": "speed",
    "selector": ".karaoke-speed",
    "title": "Скорость",
    "message": "Замедлите сложный фрагмент или ускорьте песню. Тональность при этом сохраняется."
  },
  {
    "id": "favorite",
    "selector": ".transport-left .icon-button:nth-child(2)",
    "title": "Любимое",
    "message": "Нажмите на сердечко, чтобы добавить песню в любимое или убрать её оттуда."
  },
  {
    "id": "share",
    "selector": ".transport-left .icon-button:first-child",
    "title": "Поделиться песней",
    "message": "Отправьте другу ссылку на песню с текущими настройками плеера."
  },
  {
    "id": "video",
    "selector": ".video-karaoke-trigger",
    "title": "Записать видео",
    "message": "Запишите своё исполнение с камерой и микрофоном. Можно начать запись с текущего места песни."
  },
  {
    "id": "video-options",
    "selector": ".coach-video-preview .video-capture-options",
    "title": "Оформление видео",
    "message": "Включите текст песни и маску из нот по желанию. Сейчас камера выключена."
  },
  {
    "id": "video-settings-button",
    "selector": ".coach-video-preview .coach-settings-trigger",
    "title": "Настройки звука",
    "message": "Откройте настройки перед записью, чтобы настроить звук именно для видео."
  },
  {
    "id": "video-levels",
    "selector": "#video-sync-settings .video-recording-levels",
    "title": "Громкость в записи",
    "message": "Эти ползунки задают баланс музыки и вашего голоса в файле независимо от громкости прослушивания."
  },
  {
    "id": "video-delay",
    "selector": "#video-sync-settings .video-sync-compensation",
    "title": "Компенсация задержки",
    "message": "Если голос в видео отстаёт, увеличьте задержку музыки вручную или используйте автоматическую оценку."
  },
  {
    "id": "video-effects",
    "selector": "#video-sync-settings .video-voice-effects",
    "title": "Эффекты голоса",
    "message": "Усиление, эхо и реверберация меняют звучание вашего записанного вокала."
  },
  {
    "id": "video-monitor",
    "selector": "#video-sync-settings [data-coach-audio=monitor]",
    "title": "Vocal Monitoring",
    "message": "Слышите свой голос в наушниках во время пения. Не включайте мониторинг через динамики."
  },
  {
    "id": "video-hifi",
    "selector": "#video-sync-settings .hifi-panel",
    "title": "Hi-Fi Audio Capture",
    "message": "Попробуйте другой режим аудиовыхода, если при записи меняется качество музыки."
  },
  {
    "id": "video-mastering",
    "selector": "#video-sync-settings [data-coach-audio=mastering]",
    "title": "Smart Mastering",
    "message": "После записи автоматически выравнивает общую громкость видео, если включён."
  },
  {
    "id": "video-latency",
    "selector": "#video-sync-settings .smart-latency-panel",
    "title": "Smart Latency",
    "message": "Два сигнала перед записью помогают измерить задержку. В наушниках используйте обычную компенсацию."
  },
  {
    "id": "video-smart",
    "selector": "#video-sync-settings [data-coach-audio=smart]",
    "title": "Smart Vocal Mix",
    "message": "Автоматически регулирует громкость вашего голоса относительно музыки."
  },
  {
    "id": "video-boost",
    "selector": "#video-sync-settings [data-coach-audio=boost]",
    "title": "Компенсировать приглушение музыки",
    "message": "Добавляет 3 дБ только при прослушивании во время записи. Системное приглушение может сохраниться."
  },
  {
    "id": "video-start",
    "selector": ".coach-video-preview .video-karaoke-start",
    "title": "Начать запись",
    "message": "Запись можно начать с текущего места песни. Камера и микрофон включаются только после разрешения."
  },
  {
    "id": "video-result",
    "selector": ".coach-video-result",
    "title": "Сохранить видео",
    "message": "После остановки можно просмотреть, скачать и отправить видео, а также отдельно прослушать и скачать музыку и вокал. Файлы остаются на устройстве."
  },
  {
    "id": "back",
    "selector": ".karaoke-header>.icon-button:first-child",
    "title": "Назад",
    "message": "Вернитесь к списку песен, чтобы выбрать следующее караоке."
  }
] as const;
type StepId=typeof STEPS[number]['id'];
type Saved={seen:StepId[];skipped:boolean};
function read(storage:ProfileStorage):Saved{
 let memory:Saved={seen:[],skipped:false};
 try{const raw=JSON.parse(storage.getItem(KEY)||'null');if(raw&&Array.isArray(raw.seen))memory={seen:raw.seen.filter((id:unknown)=>STEPS.some(s=>s.id===id)),skipped:raw.skipped===true};
 if(storage.getItem(COVER_KEY)==='true'&&!memory.seen.includes('cover'))memory={...memory,seen:[...memory.seen,'cover']};
 }catch{/* storage is optional */}
 return memory;
}
function persist(value:Saved,storage:ProfileStorage){try{storage.setItem(KEY,JSON.stringify(value))}catch{}}
export type CoachStage='preview'|'settings'|'result'|null;
type Props={onDemo:(stage:CoachStage,mixer:boolean)=>void;ready:boolean;playing:boolean;recording:boolean;coverCoachVisible:boolean;hasCover:boolean;timed:boolean;plain:boolean;pitchAvailable:boolean;focus:boolean;ended:boolean};
type Geometry={left:number;top:number;width:number;maxHeight:number;helpTop:number;helpRight:number};
export function PlayerCoach({ready,playing,recording,coverCoachVisible,hasCover,timed,plain,pitchAvailable,focus,ended,onDemo}:Props){
 const storage=useProfileStorage();
 const host=useRef<HTMLDivElement>(null),panel=useRef<HTMLElement>(null);
 const [saved,setSaved]=useState(()=>read(storage)),[manual,setManual]=useState(false),[manualIndex,setManualIndex]=useState(0),[closed,setClosed]=useState(false);
 const [hintSeen,setHintSeen]=useState(()=>{try{return storage.getItem('anyminus:player-coach-invite-v1')==='true'||saved.skipped||saved.seen.some(id=>id!=='cover')}catch{return false}});
 function dismissHint(){storage.setItem('anyminus:player-coach-invite-v1','true');setHintSeen(true)}
 const [geometry,setGeometry]=useState<Geometry|null>(null),[targetAvailable,setTargetAvailable]=useState(false),[videoAvailable,setVideoAvailable]=useState(false);
 const eligible=ready&&!recording&&!ended;
 const steps=STEPS.filter(step=>step.id==='cover'?hasCover:step.id==='lyrics'?timed:step.id==='plain'?plain&&!timed:step.id==='pitch'||step.id==='speed'?pitchAvailable:step.id.startsWith('video')?videoAvailable:true);
 const active=manual?steps[Math.min(manualIndex,steps.length-1)]:undefined;
 const id=active?.id;
 const stage:CoachStage=id==='video-result'?'result':id==='video-options'||id==='video-settings-button'||id==='video-start'?'preview':id?.startsWith('video-')?'settings':null;
 const mixerDemo=!!id&&['mixer','mixer-music','mixer-vocal','pitch','speed'].includes(id);
 useLayoutEffect(()=>{onDemo(eligible&&manual?stage:null,eligible&&manual&&mixerDemo)},[eligible,manual,stage,mixerDemo,onDemo]);
 const visible=eligible&&!!active&&!coverCoachVisible;
 function update(value:Saved){persist(value,storage);setSaved(value)}
 function mark(id:StepId){if(!saved.seen.includes(id))update({...saved,seen:[...saved.seen,id]})}
 function next(){if(!active)return;mark(active.id);if(manual){if(manualIndex>=steps.length-1){setManual(false);setClosed(true)}else setManualIndex(n=>n+1)}}
 function close(){setManual(false);setClosed(true)}
 function skip(){update({...saved,skipped:true});close()}
 function restart(){dismissHint();setManualIndex(0);setManual(true);setClosed(false)}
 useLayoutEffect(()=>{
  if(!eligible)return;
  const root=host.current?.closest<HTMLElement>('.karaoke-screen');if(!root)return;
  const check=()=>{const button=root.querySelector<HTMLButtonElement>('.video-karaoke-trigger');setVideoAvailable(!!button&&!button.disabled)};
  check();const observer=new MutationObserver(check);observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled']});return()=>observer.disconnect();
 },[eligible]);
 useLayoutEffect(()=>{
  if(!eligible)return;
  const root=host.current?.closest<HTMLElement>('.karaoke-screen');if(!root)return;
  let target:HTMLElement|null=null;
  function bind(){const next=visible&&active?root!.querySelector<HTMLElement>(active.selector):null;if(next===target)return;target?.removeAttribute('data-player-coach-target');target=next;target?.setAttribute('data-player-coach-target','true');if(target?.closest('#video-sync-settings'))target.scrollIntoView({block:'center'});setTargetAvailable(!!target)}
  bind();if(!visible)setTargetAvailable(false);
  function measure(){
   if(!root)return;const r=root.getBoundingClientRect(),lyrics=root.querySelector('.karaoke-lyrics')?.getBoundingClientRect(),b=target?.getBoundingClientRect();
   if(!lyrics)return;
   const left=Math.max(8,lyrics.left-r.left),right=Math.min(r.width-8,lyrics.right-r.left),available=Math.max(0,right-left);
   const width=Math.min(available,320),height=Math.min(panel.current?.offsetHeight??150,Math.max(0,lyrics.height-8));
   const anchor=b?b.top-r.top:lyrics.top-r.top;
   // The recording trigger can sit above the song header in Telegram fullscreen. Keep every tip below native chrome, inside the lyrics viewport.
   const safeTop=Math.max(4,(root.querySelector('.karaoke-header')?.getBoundingClientRect().top??r.top)-r.top+4),safeBottom=r.height-10;
   const demo=!!target?.closest('.coach-video-preview,.coach-video-result,.video-settings-dialog');
   const maxHeight=demo?Math.max(0,safeBottom-safeTop):Math.max(0,lyrics.height-8);
   const tipHeight=Math.min(panel.current?.offsetHeight??150,maxHeight);
   const top=demo?Math.max(safeTop,Math.min(safeBottom-tipHeight,b&&b.top-r.top-tipHeight-10>=safeTop?b.top-r.top-tipHeight-10:(b?.bottom??r.top)-r.top+10)):Math.max(lyrics.top-r.top+4,Math.min(lyrics.bottom-r.top-height-4,anchor-height-10));
   setGeometry({left:left+(available-width)/2,top,width,maxHeight,helpTop:lyrics.top-r.top+3,helpRight:r.right-lyrics.right+3});
  }
  measure();const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(measure);observer?.observe(root);const lyrics=root.querySelector('.karaoke-lyrics');if(lyrics)observer?.observe(lyrics);if(panel.current)observer?.observe(panel.current);if(target)observer?.observe(target);const targetObserver=new MutationObserver(records=>{if(records.some(record=>!host.current?.contains(record.target))){bind();measure()}});targetObserver.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
  const viewportObserver=new MutationObserver(measure);viewportObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-telegram-fullscreen','style']});
  window.addEventListener('resize',measure);return()=>{observer?.disconnect();targetObserver.disconnect();viewportObserver.disconnect();window.removeEventListener('resize',measure);target?.removeAttribute('data-player-coach-target')};
 },[eligible,visible,active?.id,focus,stage]);
 useEffect(()=>{if(recording||ended)setManual(false)},[recording,ended]);
 const index=active?steps.findIndex(step=>step.id===active.id):-1;
 const last=manual?index===steps.length-1:!steps.some(step=>step.id!=='cover'&&step.id!==active?.id&&!saved.seen.includes(step.id));
 return <div ref={host} className="player-coach-layer">
 {eligible&&geometry&&!manual&&!coverCoachVisible&&<button type="button" className="player-coach-help" aria-label={trUi('Подсказки плеера')} title={trUi('Подсказки плеера')} style={{top:geometry.helpTop,right:geometry.helpRight}} onClick={restart}><CircleHelp size={21}/></button>}
 {eligible&&geometry&&!manual&&!hintSeen&&!coverCoachVisible&&<aside className="player-coach-invite" style={{top:geometry.helpTop+42,right:geometry.helpRight}}><p>{trUi('Нажмите на знак вопроса, чтобы познакомиться с функциями плеера.')}</p><button type="button" onClick={dismissHint}>{trUi('Понятно')}</button></aside>}
 {visible&&active&&geometry&&<aside ref={panel} className="player-coach-panel" aria-label={trUi('Подсказки плеера')} data-step={active.id} style={{left:geometry.left,top:geometry.top,width:geometry.width,maxHeight:geometry.maxHeight} as CSSProperties}>
 <div className="player-coach-heading"><span>{trUi('Подсказки плеера')} · {index+1}/{steps.length}</span><button type="button" aria-label={trUi('Закрыть подсказки')} onClick={close}><X size={18}/></button></div>
 <strong>{trUi(active.title)}</strong><p role="status">{trUi(active.message)}</p>
 <div className="player-coach-actions">{manual&&index>0&&<button type="button" aria-label={trUi('Предыдущая подсказка')} onClick={()=>setManualIndex(n=>n-1)}><ChevronLeft size={20}/></button>}<button type="button" onClick={skip}>{trUi('Пропустить обучение')}</button><button type="button" className="player-coach-next" onClick={next}>{trUi(last?'Завершить обучение':'Далее')}</button></div>
 </aside>}
 </div>
}
