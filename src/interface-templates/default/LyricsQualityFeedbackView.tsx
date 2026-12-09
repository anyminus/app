import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState} from '../../design-system';
import {t} from '../../i18n.mjs';
import type {LyricsQualityFeedbackViewModel} from '../../LyricsQualityFeedback';
export function renderDefaultLyricsQualityFeedback(model:LyricsQualityFeedbackViewModel){
 const {quality,show,label,open,close,sent,busy,submit,title,artist,rating,edit,setRating,reasons,setReasons,comment,setComment,position,error,ratings,reasonLabels}=model;
 return <><button type="button" className={'text-button lyrics-quality-action'+(quality.feedbackRequired?' is-required':'')} onClick={show}>{label}</button>{open&&<BottomSheet label={label} onClose={close} dismissLabel={sent&&!busy?t('Закрыть'):undefined} onSubmit={e=>{e.preventDefault();void submit()}}>
 {!sent&&<DialogHeading title={label} closeLabel={t('Закрыть')} onClose={close}/>}<p className="metadata">{title} · {artist}</p>
 {sent?<p role="status">{t('Спасибо! Оценка принята.')}</p>:<div className="lyrics-quality-form">
 <fieldset disabled={busy}><legend>{t('Оцените качество синхронизации')}</legend>{[5,4,3,2,1].map(n=><label key={n}><input type="radio" name="lyrics-quality-rating" checked={rating===n} onChange={()=>{edit();setRating(n)}}/><strong>{n} ★</strong> {t(ratings[n-1]!)}</label>)}</fieldset>
 <fieldset disabled={busy}><legend>{t('Что нужно исправить?')}</legend>{reasonLabels.map(([code,name])=><label key={code}><input type="checkbox" checked={reasons.includes(code)} onChange={e=>{edit();setReasons(old=>e.target.checked?[...old,code]:old.filter(x=>x!==code))}}/>{t(name)}</label>)}</fieldset>
 <label>{t('Комментарий')}<textarea value={comment} maxLength={2000} disabled={busy} rows={2} onChange={e=>{edit();setComment(e.target.value)}}/></label>
 {position!==null&&<p className="metadata">{t('Позиция песни')}: {Math.floor(position/60000)}:{String(Math.floor(position/1000)%60).padStart(2,'0')}</p>}
 {error&&<ErrorState inline>{error}</ErrorState>}
 <Button type="submit" disabled={!rating||busy} busy={busy}>{t('Отправить оценку')}</Button></div>}
 </BottomSheet>}</>;
}
