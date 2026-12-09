import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState,LoadingState} from '../../design-system';
import {t} from '../../i18n.mjs';
import type {LyricsStudioViewModel} from '../../LyricsStudio';
export function renderDefaultLyricsStudio(model:LyricsStudioViewModel){
 const {onMediaMetadata,onMediaTime,onMediaError,changeRate,markHere,toggleLoop,canUndo,canRedo,canSubmit,label,close,sent,busy,title,artist,loading,current,stored,mediaBusy,preview,mediaError,audioUrl,audio,role,duration,setAudioReady,setMediaError,rate,setRate,loop,lines,selected,choose,patch,mark,step,setStep,audioReady,setLoop,insert,mergeNext,apply,shift,undo,redo,goBack,goForward,valid,error,changed,base,submit,setRetry}=model;
 return <BottomSheet label={label} onClose={close} dismissLabel={sent&&!busy?t('Закончить редактирование'):undefined}>{!sent&&<DialogHeading title={label} closeLabel={t('Закрыть')} onClose={close}/>} <p className="metadata">{title} · {artist}</p>
 {loading?<LoadingState inline>{t('Загрузка текста…')}</LoadingState>:sent?<p role="status">{t('Правки отправлены на проверку.')}</p>:current?<div className="lyrics-studio">
 <p className="metadata">{t('Черновик')} · {stored?t('Сохраняется на устройстве'):t('Черновик доступен только в этой сессии')}</p>
 <div className="lyrics-studio-row"><Button variant="secondary" disabled={mediaBusy||busy} onClick={()=>void preview('vocals')}>{t('Вокал')}</Button><Button variant="secondary" disabled={mediaBusy||busy} onClick={()=>void preview('instrumental')}>{t('Музыка')}</Button></div>
 {mediaBusy&&<LoadingState inline>{t('Загрузка дорожек')}</LoadingState>}{mediaError&&<ErrorState inline>{mediaError}</ErrorState>}
 {audioUrl&&<><audio key={audioUrl} ref={audio} src={audioUrl} controls preload="metadata" aria-label={t(role==='vocals'?'Вокал':'Музыка')} onLoadedMetadata={onMediaMetadata} onTimeUpdate={onMediaTime} onError={onMediaError}/><label>{t('Скорость')} <select value={rate} onChange={e=>changeRate(Number(e.target.value))}><option value={.75}>0.75×</option><option value={1}>1×</option></select></label></>}
 <div className="lyrics-studio-lines" role="list" aria-label={t('Текст песни')}>{lines.map((l,i)=><div role="listitem" key={i}><button type="button" className="lyrics-studio-line" aria-pressed={i===selected} onClick={()=>choose(i)}><span>{(l.startMs/1000).toFixed(3)}</span><span>{l.text||'…'}</span></button></div>)}</div>
 <label>{t('Текст строки')}<textarea value={current.text} maxLength={4096} rows={2} disabled={busy} onChange={e=>patch({text:e.target.value.replace(/[\r\n]/gu,' ')})}/></label>
 <label>{t('Таймкод, мс')}<input type="number" step={1} value={current.startMs} disabled={busy} onChange={e=>{const n=Number(e.target.value);if(e.target.value.trim()&&Number.isSafeInteger(n))mark(n)}}/></label>
 <div className="lyrics-studio-row"><select aria-label={t('Шаг, мс')} value={step} onChange={e=>setStep(Number(e.target.value))}>{[50,100,500].map(n=><option key={n}>{n}</option>)}</select><Button variant="secondary" disabled={busy} onClick={()=>mark(current.startMs-step)}>{t('Раньше')}</Button><Button variant="secondary" disabled={busy} onClick={()=>mark(current.startMs+step)}>{t('Позже')}</Button></div>
 <div className="lyrics-studio-row"><Button variant="secondary" disabled={!audioReady||busy} onClick={markHere}>{t('Начало здесь')}</Button><Button variant="secondary" disabled={!audioReady||busy} onClick={toggleLoop}>{t(loop?'Отключить повтор':'Повтор фрагмента')}</Button></div>
 <div className="lyrics-studio-row"><Button variant="secondary" disabled={busy||lines.length>=1000} onClick={()=>insert()}>{t('Добавить строку')}</Button><Button variant="secondary" disabled={busy||lines.length>=1000} onClick={()=>insert(true)}>{t('Разделить строку')}</Button><Button variant="secondary" disabled={busy||selected>=lines.length-1} onClick={mergeNext}>{t('Объединить со следующей')}</Button><Button variant="secondary" disabled={busy||lines.length<=1} onClick={()=>apply(lines.filter((_,i)=>i!==selected))}>{t('Удалить строку')}</Button></div>
 <div className="lyrics-studio-row"><Button variant="secondary" disabled={busy} onClick={()=>shift(-step)}>{t('Все строки')} −{step}</Button><Button variant="secondary" disabled={busy} onClick={()=>shift(step)}>{t('Все строки')} +{step}</Button></div>
 <div className="lyrics-studio-row"><Button variant="secondary" disabled={busy||!canUndo} onClick={goBack}>{t('Отменить правку')}</Button><Button variant="secondary" disabled={busy||!canRedo} onClick={goForward}>{t('Вернуть правку')}</Button></div>
 {!valid&&<ErrorState inline>{t('Проверьте текст и порядок таймкодов.')}</ErrorState>}
 {error&&<ErrorState inline>{error}</ErrorState>}
 <Button disabled={!canSubmit} busy={busy} onClick={()=>void submit()}>{t('Отправить на проверку')}</Button>
 </div>:<><ErrorState inline>{error||t('Не удалось открыть редактор.')}</ErrorState><Button variant="secondary" onClick={()=>setRetry(n=>n+1)}>{t('Повторить')}</Button></>}
 </BottomSheet>;
}
