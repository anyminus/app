import {useEffect,useRef,useState} from 'react';
import {TriangleAlert,Star,Check,Plus,ChevronRight,Timer} from 'lucide-react';
import {BottomSheet,Button,ErrorState,IconButton,Switch} from '../../design-system';
import {t} from '../../i18n.mjs';
import {keepUiWords} from '../../titleTypography.mjs';
import {Artwork} from '../../components';
import type {KaraokeFeedbackViewModel} from '../../KaraokeFeedback';
export function renderDefaultKaraokeFeedback(model:KaraokeFeedbackViewModel){
 const {label,show,open,close,sent,busy,submit,title,artist,trackId,rating,setRating,edited,setReasons,reasons,showReasons,commentOpen,setCommentOpen,comment,setComment,position,includePosition,setIncludePosition,error,ratings,reasonsList}=model;
 return <>
  <IconButton className="karaoke-report-action" label={label} onClick={show}><TriangleAlert size={21} aria-hidden="true"/></IconButton>
  {open&&<BottomSheet label={label} onClose={close} dismissLabel={sent&&!busy?t('Закрыть'):undefined} onSubmit={e=>{e.preventDefault();void submit()}}>
   <div className="karaoke-feedback-sheet">
    {sent?<div className="karaoke-feedback-receipt">
     <span className="karaoke-feedback-receipt-icon" aria-hidden="true"><Check size={30}/></span>
     <p className="karaoke-feedback-success" role="status"><strong>{keepUiWords(t('Спасибо за обратную связь!'))}</strong>{' '}<span>{keepUiWords(t('Служба поддержки обязательно проверит информацию.'))}</span></p>
    </div>:<>
     <div className="ds-dialog-heading"><strong>{keepUiWords(t('Качество караоке'))}</strong></div>
     <div className="karaoke-feedback-song"><Artwork title={title} color="#7961bd" trackId={trackId}/><p className="metadata">{title} · {artist}</p></div>
     <div className="karaoke-feedback-scroll">
      <div className="karaoke-feedback-rating-group">
      <fieldset className="karaoke-feedback-rating" disabled={busy}><legend>{t('Оцените качество караоке')}</legend>
       <div className="karaoke-feedback-stars">{[1,2,3,4,5].map(n=><label key={n} className={rating>=n?'is-filled':''}><input type="radio" name="karaoke-support-rating" aria-label={n+' ★'} checked={rating===n} onChange={()=>{edited();setRating(n);if(n===5)setReasons([])}}/><Star size={30} strokeWidth={1.7} fill={rating>=n?'currentColor':'none'} aria-hidden="true"/></label>)}</div>
       <p className="metadata" aria-live="polite">{t(rating?ratings[rating-1]!:'Выберите оценку')}</p>
      </fieldset>
      <div className={'karaoke-feedback-reasons-wrap'+(showReasons?' is-visible':'')} aria-hidden={!showReasons}>
       <div className="karaoke-feedback-reasons-inner">
      <fieldset className="karaoke-feedback-reasons" disabled={busy||!showReasons}><legend>{t('Что нужно исправить?')}</legend>
       <div className="karaoke-feedback-chips">{reasonsList.map(([key,name,short])=><label key={key} className={reasons.includes(key)?'is-selected':''}><input type="checkbox" aria-label={t(name)} checked={reasons.includes(key)} onChange={e=>{edited();setReasons(old=>e.target.checked?[...old,key]:old.filter(x=>x!==key))}}/>{reasons.includes(key)&&<Check size={15} aria-hidden="true"/>}<span>{t(short??name)}</span></label>)}</div>
      </fieldset>
       </div>
      </div>
      </div>
      <div className="karaoke-feedback-options">
       <button type="button" className="karaoke-feedback-option" aria-expanded={commentOpen} aria-controls="karaoke-feedback-comment" disabled={busy} onClick={()=>setCommentOpen(v=>!v)}><Plus size={20} aria-hidden="true"/><span>{t('Добавить комментарий')}</span><ChevronRight size={18} aria-hidden="true" className={commentOpen?'is-expanded':''}/></button>
       <div id="karaoke-feedback-comment" hidden={!commentOpen}><textarea aria-label={t('Комментарий')} maxLength={1000} disabled={busy} rows={2} value={comment} onChange={e=>{edited();setComment(e.target.value)}}/></div>
       {position!==null&&<label className="karaoke-feedback-option karaoke-report-position"><Timer size={20} aria-hidden="true"/><span>{t('Приложить позицию песни')}</span><strong>{Math.floor(position/60000)}:{String(Math.floor(position/1000)%60).padStart(2,'0')}</strong><Switch checked={includePosition} disabled={busy} onChange={e=>{edited();setIncludePosition(e.target.checked)}}/></label>}
      </div>
      {error&&<ErrorState inline>{error}</ErrorState>}
     </div>
     <div className="karaoke-feedback-footer"><Button type="submit" disabled={!rating||busy} busy={busy}>{t('Отправить в поддержку')}</Button><p className="metadata">{keepUiWords(t('Обращение увидят сотрудники поддержки AnyMinus в Telegram.'))}</p><Button variant="secondary" disabled={busy} onClick={close}>{t('Закрыть')}</Button></div>
    </>}
   </div>
  </BottomSheet>}
 </>;
}
