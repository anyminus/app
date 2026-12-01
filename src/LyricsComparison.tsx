import {useRef,useState} from 'react';
import {Button} from './design-system';
import {parseComparisonPackage} from './lyrics-comparison.mjs';
import {t as trUi} from './i18n.mjs';
import './lyrics-comparison.css';
type Line={text:string;startMs:number;endMs:number|null};
export type Comparison={aligned:Line[];audioOnly:Line[]};
export type ComparisonMode='aligned'|'audioOnly';
export function LyricsComparison({trackId,durationMs,comparison,mode,onLoad,onMode}:{trackId:string;durationMs:number;comparison:Comparison|null;mode:ComparisonMode;onLoad:(value:Comparison)=>void;onMode:(value:ComparisonMode)=>void}){
 const input=useRef<HTMLInputElement>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(file:File|undefined){if(!file)return;setBusy(true);setError('');try{if(file.size>160000)throw Error();onLoad(parseComparisonPackage(await file.text(),trackId,durationMs));}catch{setError(trUi('Не удалось открыть тестовый пакет LRC'));}finally{setBusy(false);if(input.current)input.current.value='';}}
 return <section className="lyrics-comparison" aria-label={trUi('Сравнение LRC')}>
 <div className="lyrics-comparison-heading"><span>{trUi('Тест LRC · A/B')}</span><button type="button" className="text-button" disabled={busy} onClick={()=>input.current?.click()}>{trUi(comparison?'Заменить пакет':'Открыть пакет')}</button></div>
 <input ref={input} hidden type="file" accept=".json,application/json" aria-label={trUi('Пакет сравнения LRC')} onChange={e=>void load(e.target.files?.[0])}/>
 {comparison?<div className="lyrics-comparison-switch" role="group" aria-label={trUi('Версия LRC')}><Button variant={mode==='aligned'?'primary':'secondary'} aria-pressed={mode==='aligned'} onClick={()=>onMode('aligned')}>{trUi('По тексту')} · {comparison.aligned.length}</Button><Button variant={mode==='audioOnly'?'primary':'secondary'} aria-pressed={mode==='audioOnly'} onClick={()=>onMode('audioOnly')}>{trUi('Только аудио')} · {comparison.audioOnly.length}</Button></div>:<p className="metadata">{trUi('Откройте JSON с двумя версиями LRC. Файл остаётся на устройстве.')}</p>}
 {error&&<p role="alert" className="metadata">{error}</p>}
 </section>
}
