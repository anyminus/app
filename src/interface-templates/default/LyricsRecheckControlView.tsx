import {BottomSheet,Button,DialogHeading,ErrorState} from './components/design-system';
import {t} from '../../i18n.mjs';
import type {LyricsRecheckControlViewModel} from '../../LyricsRecheckControl';
export function renderDefaultLyricsRecheckControl(model:LyricsRecheckControlViewModel){
 const {data,denied,statusFailed,setOpen,preview,clearPreview,open,close,busy,listen,act,queued,error}=model;
 if(denied||(!data&&!statusFailed))return null;
 const label=t('Перепроверить таймкоды');
 return <>
  <button type="button" className="text-button lyrics-quality-action" onClick={()=>setOpen(true)}>{label}</button>
  {preview&&<button type="button" className="text-button lyrics-quality-action" onClick={clearPreview}>{t('Выйти из предпросмотра')}</button>}
  {open&&<BottomSheet label={label} onClose={close}>
   <DialogHeading title={label} closeLabel={t('Закрыть')} onClose={close}/>
   <div className="lyrics-quality-form">
    {data?<><p className="metadata">{t('Активно для всех')}: {t(data.selection.version==='corrected'?'Исправленная версия':'Исходная версия')}</p>
    {data.verification&&<div className="lyrics-quality-form">
      <strong>{t(data.verification.verdict==='consistent'?'Таймкоды подтверждены второй моделью':data.verification.verdict==='mismatch'?'Обнаружены расхождения таймкодов':'Требуется ручная проверка таймкодов')}</strong>
      <p className="metadata">{t('Язык распознавания')}: {data.verification.language.toUpperCase()} · {Math.round(data.verification.languageProbability*100)}%</p>
      <p className="metadata">{t('Покрытие исходного текста')}: {data.verification.wordCoverage}% · {t('Покрытие распознанных слов')}: {data.verification.recognizedCoverage}%</p>
      <p className="metadata">{t('Сопоставлено строк')}: {data.verification.matchedLines}/{data.verification.matchedLines+data.verification.missingLines}</p>
      {data.verification.medianMs!==null&&<p className="metadata">{t('Медианное отклонение')}: {data.verification.medianMs} ms · P90: {data.verification.p90Ms??'—'} ms · Max: {data.verification.maxMs??'—'} ms</p>}
    </div>}
    {data.state==='ready'?<>
      <Button type="button" disabled={busy} onClick={()=>listen('original')}>{t('Прослушать исходную')}</Button>
      <Button type="button" disabled={busy} onClick={()=>listen('corrected')}>{t('Прослушать исправленную')}</Button>
      {data.canSelect&&<Button type="button" disabled={busy} onClick={()=>void act(data.selection.version==='corrected'?'use-original':'use-corrected')}>{t(data.selection.version==='corrected'?'Вернуть исходную всем':'Применить исправленную для всех')}</Button>}
    </>:<><p>{t(!data.canStart?'Надёжная новая версия не сформирована. Исходная версия сохранена.':queued?'Запрос принят. Исходная версия остаётся активной.':'В работе используется текущий текст и уже готовая дорожка голоса.')}</p>
      {!queued&&data.canStart&&<Button type="button" disabled={busy} onClick={()=>void act('start')}>{t('Отправить на перепроверку')}</Button>}
    </>}</>:<ErrorState inline>{t('Не удалось проверить доступность повторной синхронизации.')}</ErrorState>}
    {error&&data&&<ErrorState inline>{t('Не удалось обновить таймкоды. Обновите статус и повторите попытку.')}</ErrorState>}
    <Button type="button" disabled={busy} onClick={()=>void act('refresh')}>{t('Обновить статус')}</Button>
   </div>
  </BottomSheet>}
 </>;
}
