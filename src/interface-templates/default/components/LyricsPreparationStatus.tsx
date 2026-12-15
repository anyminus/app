import {Bell,RefreshCw} from 'lucide-react';
import {Button,LoadingState} from './design-system';
import {t as trUi} from '../../../i18n.mjs';
export type LyricsCheckPhase='checking'|'paused'|'failed'|'review';
export function LyricsPreparationStatus({phase,busy=false,onCheck}:{phase:LyricsCheckPhase;busy?:boolean;onCheck:()=>void}){
 return <>{phase==='checking'?<><LoadingState inline>{trUi('Проверяем готовность текста…')}</LoadingState><div className="karaoke-wait-note"><Bell size={18} aria-hidden="true"/><div><strong>{trUi('Не обязательно ждать здесь')}</strong><p>{trUi('Можно выбрать другую песню и вернуться позже.')}</p></div></div></>:<><p className="metadata" role="status">{trUi(phase==='review'?'Текст на проверке':phase==='failed'?'Не удалось подготовить текст':'Текст пока не готов')}</p><p className="metadata">{trUi('Можно выбрать другую песню и вернуться позже.')}</p><Button variant="secondary" disabled={busy} onClick={onCheck}><RefreshCw size={18}/>{trUi('Проверить готовность текста')}</Button></>}</>
}

export type ExternalLyricsBetaState='checking'|'found'|'found_blocked'|'stored'|'not_found'|'unavailable'|'disabled';
const externalLyricsMessage:Record<Exclude<ExternalLyricsBetaState,'checking'>,string>={
 "found": "Создание караоке доступно.",
 "found_blocked": "Текст найден, но создание караоке для этой песни пока недоступно.",
 "stored": "Для этой песни уже есть сохранённый текст или черновик.",
 "not_found": "В подключённых каталогах не найден текст этой версии песни.",
 "disabled": "Создание караоке для этой песни пока недоступно.",
 "unavailable": "Не удалось проверить возможность создания караоке. Попробуйте ещё раз."
};
export function ExternalLyricsBetaNotice({state,onRetry}:{state:ExternalLyricsBetaState;onRetry:()=>void}){
 return <><p className="metadata">{trUi('Бета-функция: создание караоке с помощью нейросетей. Возможны ошибки текста и синхронизации.')}</p>{state==='checking'?<LoadingState inline>{trUi('Проверяем условия для создания караоке-версии этой песни с помощью нейросетей…')}</LoadingState>:<p className="metadata" role="status">{trUi(externalLyricsMessage[state])}</p>}{(state==='not_found'||state==='unavailable')&&<Button variant="secondary" onClick={onRetry}><RefreshCw size={18}/>{trUi('Повторить проверку')}</Button>}</>
}
