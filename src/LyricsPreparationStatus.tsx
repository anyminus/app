import {Bell,RefreshCw} from 'lucide-react';
import {Button,LoadingState} from './design-system';
import {t as trUi} from './i18n.mjs';
export type LyricsCheckPhase='checking'|'paused'|'failed'|'review';
export function LyricsPreparationStatus({phase,busy=false,onCheck}:{phase:LyricsCheckPhase;busy?:boolean;onCheck:()=>void}){
 return <>{phase==='checking'?<><LoadingState inline>{trUi('Проверяем готовность текста…')}</LoadingState><div className="karaoke-wait-note"><Bell size={18} aria-hidden="true"/><div><strong>{trUi('Не обязательно ждать здесь')}</strong><p>{trUi('Можно выбрать другую песню и вернуться позже.')}</p></div></div></>:<><p className="metadata" role="status">{trUi(phase==='review'?'Текст на проверке':phase==='failed'?'Не удалось подготовить текст':'Текст пока не готов')}</p><p className="metadata">{trUi('Можно выбрать другую песню и вернуться позже.')}</p><Button variant="secondary" disabled={busy} onClick={onCheck}><RefreshCw size={18}/>{trUi('Проверить готовность текста')}</Button></>}</>
}

export type ExternalLyricsBetaState='checking'|'found'|'not_found'|'unavailable'|'disabled';
export function ExternalLyricsBetaNotice({state,onRetry}:{state:ExternalLyricsBetaState;onRetry:()=>void}){
 return <><p className="metadata">{trUi('Бета-функция: в Яндекс Музыке нет текста. Создание возможно только при наличии текста в другом источнике. Возможны ошибки синхронизации.')}</p>{state==='checking'?<LoadingState inline>{trUi('Ищем текст в других источниках…')}</LoadingState>:<p className="metadata" role="status">{trUi(state==='found'?'Текст найден. Можно создать караоке.':state==='not_found'?'Текст не найден. Создание караоке пока недоступно.':state==='disabled'?'Создание караоке для песен без текста пока недоступно.':'Не удалось проверить сторонние источники. Попробуйте ещё раз.')}</p>}{(state==='not_found'||state==='unavailable')&&<Button variant="secondary" onClick={onRetry}><RefreshCw size={18}/>{trUi('Повторить поиск текста')}</Button>}</>
}
