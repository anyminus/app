import {Button} from './design-system';
import {t as trUi} from './i18n.mjs';
import './lyrics-comparison.css';
type Line={text:string;startMs:number;endMs:number|null};
export type Comparison={aligned:Line[];audioOnly:Line[]};
export type ComparisonMode='aligned'|'audioOnly';
export function LyricsComparison({comparison,mode,onMode,status,onRetry}:{comparison:Comparison|null;mode:ComparisonMode;onMode:(value:ComparisonMode)=>void;status:'loading'|'error'|'missing'|'ready';onRetry:()=>void}){
 return <section className="lyrics-comparison" aria-label={trUi('Сравнение LRC')}>
 {comparison?<div className="lyrics-comparison-switch" role="group" aria-label={trUi('Версия LRC')}><Button variant={mode==='aligned'?'primary':'secondary'} aria-pressed={mode==='aligned'} onClick={()=>onMode('aligned')}>{trUi('По тексту')} · {comparison.aligned.length}</Button><Button variant={mode==='audioOnly'?'primary':'secondary'} aria-pressed={mode==='audioOnly'} onClick={()=>onMode('audioOnly')}>{trUi('Только аудио')} · {comparison.audioOnly.length}</Button></div>:status==='error'?<div className="lyrics-comparison-heading"><span role="alert">{trUi('Не удалось загрузить тестовые LRC')}</span><Button variant="secondary" onClick={onRetry}>{trUi('Повторить')}</Button></div>:<p className="metadata" role="status">{trUi(status==='missing'?'Откройте новую тестовую ссылку':'Загружаем обе версии LRC…')}</p>}
 </section>
}
