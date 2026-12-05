import type {Ref} from 'react';
import {CirclePlus,Download,Share2,Settings,X} from 'lucide-react';
import {AppBrandIcon,Button,IconButton} from './design-system';
import {t as trUi} from './i18n.mjs';
type Props={url:string;filename:string;mini:boolean;admin:boolean;busy:boolean;storyBusy:boolean;storyProgress?:number|null;storyStage?:string;storyHint?:string;storyPremiumBlocked?:boolean;onDismissStoryHint?:()=>void;onCancelStory?:()=>void;hint:string;warning?:string;videoRef?:Ref<HTMLVideoElement>;onClose:()=>void;onAdmin:()=>void;onSave:()=>void;onShare:()=>void;onStory:()=>void};
export function RecordingResultScreen({url,filename,mini,admin,busy,storyBusy,storyProgress,storyStage,storyHint,storyPremiumBlocked=false,onDismissStoryHint,onCancelStory,hint,warning,videoRef,onClose,onAdmin,onSave,onShare,onStory}:Props){
 const premiumHint=storyHint===trUi('Функция доступна только с подпиской Telegram Premium.');
 return <section className="recording-result-screen" aria-label={trUi('Видео готово!')}>
  <header className="recording-result-heading"><IconButton label={trUi('Закрыть')} disabled={busy} onClick={onClose}><X size={24} aria-hidden="true"/></IconButton><h1>{trUi('Видео готово!')}</h1>{admin?<IconButton label={trUi('Технические параметры записи')} disabled={busy||storyBusy} onClick={onAdmin}><Settings size={23} aria-hidden="true"/></IconButton>:<span aria-hidden="true"/>}</header>
  <div className="recording-result-preview"><video ref={videoRef} src={url} controls playsInline preload="metadata" disablePictureInPicture aria-label={trUi('Записанное видео')}/></div>
  <div className="recording-result-footer"><div className="recording-story-action">{premiumHint&&<div className="help-bubble recording-story-premium-bubble" data-side="top"><div className="help-bubble-tail" aria-hidden="true"/><div className="help-bubble-body"><span role="status" id="recording-story-premium-hint">{storyHint}</span><IconButton label={trUi('Закрыть подсказку')} onClick={onDismissStoryHint}><X size={18} aria-hidden="true"/></IconButton></div></div>}<Button variant="primary" busy={storyBusy} disabled={busy} aria-disabled={storyPremiumBlocked||undefined} aria-describedby={premiumHint?'recording-story-premium-hint':undefined} onClick={onStory}><CirclePlus size={22} aria-hidden="true"/>{trUi(storyBusy?'Готовим видео для Stories…':'Опубликовать в Stories')}</Button></div>
   {storyBusy&&<div className="recording-story-progress" role="status"><div><span>{storyStage||trUi('Готовим видео для Stories…')}</span>{storyProgress!=null&&<strong>{storyProgress}%</strong>}</div><progress aria-label={storyStage||trUi('Готовим видео для Stories…')} max={100} value={storyProgress??undefined}/><button type="button" onClick={onCancelStory}>{trUi('Отменить передачу')}</button></div>}
   {storyHint&&!premiumHint&&<p className="recording-result-status" role="status">{storyHint}</p>}
   <div className="recording-result-secondary">{mini?<Button variant="secondary" disabled={busy} onClick={onSave}><Download size={19} aria-hidden="true"/>{trUi('Сохранить видео')}</Button>:<a className="recording-result-save" href={url} download={filename} aria-disabled={busy} onClick={event=>{if(busy)event.preventDefault()}}><Download size={19} aria-hidden="true"/>{trUi('Сохранить видео')}</a>}<Button variant="secondary" disabled={busy} onClick={onShare}><Share2 size={19} aria-hidden="true"/>{trUi(busy&&!storyBusy?'Открыто меню отправки…':'Поделиться')}</Button></div>
   {hint&&<p className="recording-result-status" role="status">{hint}</p>}{warning&&<p className="recording-result-status" role="status">{warning}</p>}
   <div className="recording-result-brand"><AppBrandIcon size={22}/><span>AnyMinus Karaoke</span></div>
  </div>
 </section>;
}
