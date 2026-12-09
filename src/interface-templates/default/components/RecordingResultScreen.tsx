import {keepUiWords} from '../../../titleTypography.mjs';
import {useEffect,useState,type Ref} from 'react';
import {storyWaitingMessage} from '../../../recordingStory.mjs';
import {CirclePlus,Download,Share2,Settings,X} from 'lucide-react';
import {AppBrandIcon,Button,IconButton} from './design-system';
import {t as trUi} from '../../../i18n.mjs';
function StoryWaitingLine({stage}:{stage:'prepare'|'compress'|'upload'|'almost'|'editor'}){
 const [elapsed,setElapsed]=useState(0);
 useEffect(()=>{const start=Date.now();const timer=window.setInterval(()=>{const next=Date.now()-start;setElapsed(next);if(stage==='editor'&&next>=24000)window.clearInterval(timer)},4000);return()=>window.clearInterval(timer)},[stage]);
 const message=storyWaitingMessage(stage,elapsed);
 const settled=stage==='editor'&&elapsed>=24000;
 return <div className="recording-story-waiting-line" aria-hidden={settled?undefined:true} role={settled?'status':undefined} data-settled={settled}><span key={message}>{keepUiWords(trUi(message))}</span></div>;
}
type Props={url:string;filename:string;mini:boolean;admin:boolean;busy:boolean;videoShareBusy?:boolean;downloadBusy?:boolean;onCancelVideoShare?:()=>void;storyBusy:boolean;storyProgress?:number|null;storyStage?:string;storyHint?:string;storyPremiumBlocked?:boolean;onDismissStoryHint?:()=>void;onCancelStory?:()=>void;hint:string;warning?:string;videoRef?:Ref<HTMLVideoElement>;onClose:()=>void;onAdmin:()=>void;onSave:()=>void;onShare:()=>void;onStory:()=>void};
export function RecordingResultScreen({url,filename,mini,admin,busy,videoShareBusy=false,downloadBusy=false,onCancelVideoShare,storyBusy,storyProgress,storyStage,storyHint,storyPremiumBlocked=false,onDismissStoryHint,onCancelStory,hint,warning,videoRef,onClose,onAdmin,onSave,onShare,onStory}:Props){
 const editorWaiting=!storyBusy&&storyHint===trUi('Запрошено открытие редактора истории. Публикация не подтверждена.');
 const waitingStage=storyStage===trUi('Сжимаем видео…')?'compress':storyStage===trUi('Загружаем видео…')?(storyProgress!=null&&storyProgress>=90?'almost':'upload'):'prepare';
 const premiumHint=storyHint===trUi('Функция доступна подписчикам Telegram Premium');
 const [premiumBefore,premiumAfter]=keepUiWords(trUi('Функция доступна подписчикам Telegram Premium')).split('Telegram Premium');
 return <section className="recording-result-screen" aria-label={trUi('Видео готово!')}>
  <header className="recording-result-heading"><IconButton label={trUi('Закрыть')} disabled={busy} onClick={onClose}><X size={24} aria-hidden="true"/></IconButton><h1>{keepUiWords(trUi('Видео готово!'))}</h1>{admin?<IconButton label={trUi('Технические параметры записи')} disabled={busy||storyBusy} onClick={onAdmin}><Settings size={23} aria-hidden="true"/></IconButton>:<span aria-hidden="true"/>}</header>
  <div className="recording-result-preview"><video ref={videoRef} src={url} controls playsInline preload="metadata" disablePictureInPicture aria-label={trUi('Записанное видео')}/></div>
  <div className="recording-result-footer"><div className="recording-story-action">{premiumHint&&storyPremiumBlocked&&<div className="help-bubble recording-story-premium-bubble" data-side="top"><div className="help-bubble-tail" aria-hidden="true"/><div className="help-bubble-body"><span role="status" id="recording-story-premium-hint">{premiumBefore}<a className="recording-story-premium-link" href="tg://premium_offer">Telegram Premium</a>{premiumAfter}</span><IconButton label={trUi('Закрыть подсказку')} onClick={onDismissStoryHint}><X size={18} aria-hidden="true"/></IconButton></div></div>}<Button variant="primary" busy={storyBusy} disabled={busy} aria-disabled={storyPremiumBlocked||undefined} aria-describedby={premiumHint&&storyPremiumBlocked?'recording-story-premium-hint':undefined} onClick={onStory}><CirclePlus size={22} aria-hidden="true"/>{keepUiWords(trUi(storyBusy?'Готовим видео для Stories…':'Опубликовать в Stories'))}</Button></div>
   {storyBusy&&<div className="recording-story-progress" role="status"><div><span>{keepUiWords(trUi(waitingStage==='compress'?'Готовим твоё выступление…':waitingStage==='upload'||waitingStage==='almost'?'Отправляем видео в Telegram…':'Готовим видео для Stories…'))}</span>{storyProgress!=null&&<strong>{storyProgress}%</strong>}</div><progress aria-label={storyStage||trUi('Готовим видео для Stories…')} max={100} value={storyProgress??undefined}/><StoryWaitingLine key={waitingStage} stage={waitingStage}/><button type="button" onClick={onCancelStory}>{keepUiWords(trUi('Отменить передачу'))}</button></div>}
   {editorWaiting&&<div className="recording-story-editor-wait"><p className="recording-result-status" role="status">{keepUiWords(trUi('Открываем Stories в Telegram…'))}</p><StoryWaitingLine stage="editor"/></div>}
   {storyHint&&!premiumHint&&!editorWaiting&&<p className="recording-result-status" role="status">{keepUiWords(storyHint)}</p>}
   <div className="recording-result-secondary">{mini?<Button variant="secondary" disabled={busy} onClick={onSave}><Download size={19} aria-hidden="true"/>{keepUiWords(trUi('Сохранить видео'))}</Button>:<a className="recording-result-save" href={url} download={filename} aria-disabled={busy} onClick={event=>{if(busy)event.preventDefault()}}><Download size={19} aria-hidden="true"/>{keepUiWords(trUi('Сохранить видео'))}</a>}<Button variant="secondary" disabled={busy} onClick={onShare}><Share2 size={19} aria-hidden="true"/>{trUi(videoShareBusy?'Готовим видео для отправки…':busy&&!storyBusy&&!downloadBusy?'Открыто меню отправки…':'Поделиться')}</Button></div>
   {(videoShareBusy||downloadBusy)&&<button type="button" onClick={onCancelVideoShare}>{keepUiWords(trUi('Отменить передачу'))}</button>}{hint&&<p className="recording-result-status" role="status">{keepUiWords(hint)}</p>}{warning&&<p className="recording-result-status" role="status">{keepUiWords(warning)}</p>}
   <div className="recording-result-brand"><AppBrandIcon size={22}/><span>AnyMinus Karaoke</span></div>
  </div>
 </section>;
}
