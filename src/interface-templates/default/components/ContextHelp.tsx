import {keepUiWords} from '../../../titleTypography.mjs';
import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {bubbleBounds,placeHelpBubble,helpAnchorRect} from '../../../helpBubble';
import {CircleHelp,X} from 'lucide-react';
import {Button,IconButton,NativeDialog} from './design-system';
import {t as trUi} from '../../../i18n.mjs';
const help={
  "mixer": {
    "title": "Микшер",
    "body": "Управляйте громкостью музыки и оригинального голоса исполнителя независимо друг от друга."
  },
  "music": {
    "title": "Музыка",
    "body": "Регулируйте громкость сопровождения. Нажмите на ноту, чтобы отключить или вернуть звук."
  },
  "artist": {
    "title": "Голос артиста",
    "body": "Оставьте немного голоса исполнителя для подсказки при пении или отключите его полностью."
  },
  "pitch": {
    "title": "Тональность",
    "body": "Подстройте высоту музыки под свой голос. Один шаг — один полутон. Скорость не меняется."
  },
  "speed": {
    "title": "Скорость",
    "body": "Замедлите песню, чтобы разучить сложные фрагменты, или ускорьте её. Тональность сохраняется."
  },
  "cover": {
    "title": "Фон из обложки",
    "body": "Нажмите на обложку, чтобы включить или выключить размытый фон плеера."
  },
  "video": {
    "title": "Записать видео",
    "body": "Запишите своё исполнение на камеру с любого момента песни. После записи можно сохранить видео и отдельно музыку и вокал. Файлы остаются на устройстве."
  },
  "lyrics": {
    "title": "Текст на видео",
    "body": "Добавляет синхронизированный текст песни поверх видео, если доступны таймкоды."
  },
  "mask": {
    "title": "Маска: ноты",
    "body": "Отслеживает лицо и накладывает музыкальные ноты на область глаз."
  },
  "levels": {
    "title": "Громкость в записи",
    "body": "Настройте баланс музыки и микрофона в файле. Эти настройки не меняют громкость прослушивания."
  },
  "recordMusic": {
    "title": "Музыка в записи",
    "body": "Громкость музыкального сопровождения в записанном видео и отдельной дорожке."
  },
  "recordVoice": {
    "title": "Голос в записи",
    "body": "Громкость вашего записанного голоса относительно музыки."
  },
  "delay": {
    "title": "Компенсация задержки",
    "body": "Синхронизирует голос с музыкой. Если голос в видео отстаёт, увеличьте задержку музыки вручную или используйте автоматическую оценку."
  },
  "diagnostics": {
    "title": "Параметры аудиоустройств",
    "body": "Показывает доступные браузеру сведения о микрофоне, аудиовыходе и задержке. Некоторые устройства не сообщают эти данные."
  },
  "effects": {
    "title": "Эффекты голоса",
    "body": "Усиление, эхо и реверберация меняют звучание записанного голоса, а при мониторинге — голос в наушниках."
  },
  "boostDb": {
    "title": "Усиление голоса",
    "body": "Делает записанный голос громче. Слишком сильное усиление может увеличить фоновый шум."
  },
  "echo": {
    "title": "Эхо",
    "body": "Добавляет затухающие повторы голоса."
  },
  "reverb": {
    "title": "Реверберация",
    "body": "Добавляет ощущение пространства, как при пении в зале."
  },
  "monitor": {
    "title": "Vocal Monitoring",
    "body": "Позволяет слышать собственный голос с эффектами во время пения. Используйте только в наушниках, чтобы избежать обратной связи."
  },
  "monitorVolume": {
    "title": "Громкость своего голоса",
    "body": "Регулирует громкость собственного голоса в наушниках, не меняя громкость записи."
  },
  "hifi": {
    "title": "Hi-Fi Audio Capture",
    "body": "Начните со стандартного режима. Если возникают проблемы, попробуйте новый аудиодвижок. Качество зависит от устройства; режим применяется при начале записи."
  },
  "master": {
    "title": "Smart Mastering",
    "body": "После записи автоматически корректирует общую громкость видео до выбранной цели в LUFS (по умолчанию −14). Защита от перегрузки может ограничить усиление."
  },
  "latency": {
    "title": "Smart Latency",
    "body": "Перед записью аудиотракт прогревается, затем звучат два контрольных сигнала. При необходимости измерение повторится. Не пойте до окончания проверки."
  },
  "smart": {
    "title": "Smart Vocal Mix",
    "body": "Плавно балансирует голос относительно музыки. Базовое усиление микрофона и мягкое сжатие остаются активными даже при выключении."
  },
  "offset": {
    "title": "Вокал относительно музыки",
    "body": "Задаёт, насколько громче или тише должен звучать ваш голос относительно музыки при автоматическом сведении."
  },
  "advanced": {"title":"Дополнительные настройки","body":"Здесь находятся ручная компенсация задержки, диагностика устройств, режим аудиовыхода и компенсация приглушения музыки. Меняйте их только при необходимости."},
  "duck": {
    "title": "Компенсировать приглушение музыки",
    "body": "Усиливает музыку на 3 дБ только при прослушивании во время записи. Системное приглушение может сохраниться."
  }
} as const;
const audioModes=[["Стандартный","Обычный аудиовыход без принудительной пересборки. Базовый режим совместимости."],["Новый аудиодвижок","Пересоздаёт аудиовыход перед записью. Попробуйте при заикании или ухудшении звука."],["MediaStream (Hi-Fi)","Воспроизводит музыку через отдельный медиапоток. При отсутствии поддержки возвращается к стандартному выводу."],["Автоаудиосессия","Просит систему автоматически выбрать тип аудиосессии, если браузер поддерживает эту функцию."],["Сброс аудиосессии","Сбрасывает тип аудиосессии и пересоздаёт выход перед записью. Попробуйте при нестабильной работе звука."]] as const;
export type HelpTopic=keyof typeof help;
export function ContextHelp({topic,label,quiet=false}:{topic:HelpTopic;label?:string;quiet?:boolean}){
 const [open,setOpen]=useState(false),button=useRef<HTMLButtonElement>(null),dialog=useRef<HTMLDialogElement>(null);
 const item=help[topic],title=trUi(item.title);
 useLayoutEffect(()=>{
  const d=dialog.current,anchor=button.current;if(!open||!d||!anchor)return;
  const root=anchor.closest<HTMLElement>('.karaoke-screen')??anchor.closest<HTMLElement>('.app')??document.body;
  d.showModal();
  const content=d.querySelector<HTMLElement>('.context-help-content')!;
  function measure(){
   if(!d||!anchor)return;
   const b=bubbleBounds(root);d.style.width=Math.min(300,Math.max(1,b.right-b.left))+'px';
   const p=placeHelpBubble(helpAnchorRect(anchor),b,content.scrollHeight+2);
   Object.assign(d.style,{left:p.left+'px',top:p.top+'px',width:p.width+'px',maxHeight:p.maxHeight+'px'});
   d.style.setProperty('--bubble-arrow',p.arrow+'px');d.dataset.side=p.side;d.dataset.arrow=String(p.showArrow);
  }
  measure();d.focus({preventScroll:true});const observer=new ResizeObserver(measure);observer.observe(content);observer.observe(root);observer.observe(anchor);
  window.addEventListener('resize',measure);window.addEventListener('scroll',measure,true);window.visualViewport?.addEventListener('resize',measure);window.visualViewport?.addEventListener('scroll',measure);
  return()=>{observer.disconnect();window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure,true);window.visualViewport?.removeEventListener('resize',measure);window.visualViewport?.removeEventListener('scroll',measure);if(d.open)d.close();if(anchor.isConnected)anchor.focus({preventScroll:true})};
 },[open]);
 const host=button.current?.closest('.karaoke-screen')??button.current?.closest('.app')??document.body;
 return <><button ref={button} type="button" className={quiet?"context-help-quiet":label===undefined?"context-help-button":"context-help-label"} aria-label={trUi('Справка: ')+(topic==='video'?trUi('Видеокараоке'):title)} aria-haspopup="dialog" aria-expanded={open} onClick={e=>{e.preventDefault();e.stopPropagation();setOpen(true)}}>{quiet?<CircleHelp aria-hidden="true" size={13}/>:label===undefined?<CircleHelp aria-hidden="true" size={16}/>:label}</button>{open&&createPortal(<NativeDialog dialogRef={dialog} className="context-help-dialog help-bubble" tabIndex={-1} label={title} onDismiss={()=>setOpen(false)}><div className="help-bubble-tail" aria-hidden="true"/><div className="context-help-content help-bubble-body"><header><strong>{keepUiWords(title)}</strong><IconButton className="context-help-close" label={trUi('Закрыть подсказку')} onClick={()=>setOpen(false)}><X size={20} aria-hidden="true"/></IconButton></header><p>{keepUiWords(trUi(item.body))}</p>{topic==='hifi'&&<dl className="help-mode-list">{audioModes.map(([name,description])=><div key={name}><dt>{keepUiWords(trUi(name))}</dt><dd>{keepUiWords(trUi(description))}</dd></div>)}</dl>}<Button variant="secondary" className="context-help-ok" onClick={()=>setOpen(false)}>{trUi('Понятно')}</Button></div></NativeDialog>,host)}</>;
}

/** Visible, localized copy for recording settings; the existing detailed help remains available. */
export function SettingDescription({topic,id}:{topic:HelpTopic;id?:string}){
 return <span id={id} className="audio-setting-description">{keepUiWords(trUi(help[topic].body))}</span>;
}
export function InlineSettingHelp({topic,label,descriptionId}:{topic:HelpTopic;label:string;descriptionId?:string}){
 return <span className="audio-setting-copy"><ContextHelp topic={topic} label={label}/><SettingDescription topic={topic} id={descriptionId}/></span>;
}
