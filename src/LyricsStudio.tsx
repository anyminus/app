import {useEffect,useRef,useState} from 'react';
import {Button,Slider} from './design-system';
import {t as trUi} from './i18n.mjs';
import {applySeed,editLine,makeSeed,exportLrc} from './lyrics-revisions.mjs';
import './lyrics-studio.css';

export type StudioLine={id:string;text:string;startMs:number|null};
export type StudioPatch={lineId:string;previousStartMs:number|null;newStartMs:number|null;deltaMs:number|null};
type Revision={id:string;parentId:string;seed:StudioPatch[];lines:StudioLine[]};
type Props={title:string;durationMs:number;source:StudioLine[];positionMs:number;playing:boolean;readPositionMs:()=>number;onSeek:(ms:number)=>void|Promise<void>;onToggle:()=>void|Promise<void>;onPause:()=>void;onSave?:(revision:Revision,lrc:string|null)=>void|Promise<void>};
const stamp=(ms:number|null)=>ms===null?'—':String(Math.floor(ms/60000)).padStart(2,'0')+':'+(ms%60000/1000).toFixed(3).padStart(6,'0');

// Parent must key the editor by immutable audio/text revision; it owns the transport.
export function LyricsStudio({title,durationMs,source,positionMs,playing,readPositionMs,onSeek,onToggle,onPause,onSave}:Props){
 const [versions,setVersions]=useState<Revision[]>([]);
 const [parentId,setParentId]=useState('base');
 const parent=versions.find(v=>v.id===parentId)?.lines??source;
 const [lines,setLines]=useState<StudioLine[]>(()=>source.map(l=>({...l})));
 const [selection,setSelection]=useState(0),[step,setStep]=useState(100),[history,setHistory]=useState<StudioLine[][]>([]),[future,setFuture]=useState<StudioLine[][]>([]),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 const [loop,setLoop]=useState<{from:number;to:number}|null>(null);
 const seeking=useRef(false),savingLock=useRef(false);
 const line=lines[selection],changed=makeSeed(parent,lines,durationMs),complete=lines.every(l=>l.startMs!==null);
 useEffect(()=>{if(!loop||!playing||positionMs<loop.to||seeking.current)return;seeking.current=true;Promise.resolve(onSeek(loop.from)).catch(()=>{setLoop(null);setError(trUi('Не удалось перемотать аудио'));}).finally(()=>{seeking.current=false;});},[loop,playing,positionMs,onSeek]);
 function replace(next:StudioLine[]){setHistory(h=>[...h,lines]);setFuture([]);setLines(next);setError('');}
 function mark(ms:number,advance=false){try{replace(editLine(lines,line.id,Math.round(ms),durationMs));if(advance)setSelection(i=>Math.min(lines.length-1,i+1));}catch{setError(trUi('Таймкод должен быть в пределах песни и соседних строк.'));}}
 function choose(i:number){setLoop(null);setSelection(i);const at=lines[i].startMs;if(at!==null)void onSeek(Math.max(0,at-1000));}
 function open(id:string){if(changed.length&&!window.confirm(trUi('Отбросить несохранённые изменения?')))return;const revision=versions.find(v=>v.id===id);onPause();setLoop(null);setParentId(id);setLines((revision?.lines??source).map(l=>({...l})));setHistory([]);setFuture([]);setError('');}
 async function save(){if(savingLock.current||!changed.length)return;savingLock.current=true;setSaving(true);try{const revision={id:crypto.randomUUID(),parentId,seed:changed,lines:applySeed(parent,changed,durationMs)};await onSave?.(revision,complete?exportLrc(lines,durationMs):null);setVersions(v=>[...v,revision]);setParentId(revision.id);setHistory([]);setFuture([]);setError('');}catch{setError(trUi('Не удалось сохранить версию'));}finally{savingLock.current=false;setSaving(false);}}
 return <section className="lyrics-studio" aria-label={trUi('Редактор синхронизации')}>
  <strong>{title}</strong><p className="metadata">{trUi('Размечено')}: {lines.filter(l=>l.startMs!==null).length}/{lines.length} · {trUi('Правки')}: {changed.length}</p>
  <div className="lyrics-studio-transport"><Button variant="secondary" onClick={()=>void onToggle()}>{trUi(playing?'Пауза':'Воспроизвести')}</Button><span>{stamp(positionMs)}</span><Slider min={0} max={Math.max(0,durationMs-1)} step={10} value={Math.min(positionMs,durationMs-1)} aria-label={trUi('Позиция песни')} onChange={e=>{setLoop(null);void onSeek(Number(e.target.value))}}/></div>
  <div className="lyrics-studio-lines" role="group" aria-label={trUi('Строки песни')}>{lines.map((l,i)=><button type="button" className={'secondary lyrics-studio-line'+(i===selection?' active':'')} key={l.id} aria-pressed={i===selection} onClick={()=>choose(i)}><span>{stamp(l.startMs)}</span><span>{l.text}</span>{l.startMs!==source[i].startMs&&<small>Δ {l.startMs===null||source[i].startMs===null?'—':l.startMs-source[i].startMs!} ms</small>}</button>)}</div>
  <label>{trUi('Шаг')} <select value={step} onChange={e=>setStep(Number(e.target.value))}>{[50,100,500].map(n=><option key={n} value={n}>{n} ms</option>)}</select></label>
  <div className="lyrics-studio-actions"><Button variant="secondary" disabled={line.startMs===null} onClick={()=>mark(line.startMs!-step)}>{trUi('Раньше')}</Button><Button variant="secondary" disabled={line.startMs===null} onClick={()=>mark(line.startMs!+step)}>{trUi('Позже')}</Button><Button onClick={()=>mark(readPositionMs(),true)}>{trUi('Начало строки')}</Button><Button variant="secondary" disabled={line.startMs===null} onClick={()=>{if(loop){setLoop(null);return}const from=Math.max(0,line.startMs!-1000),to=Math.min(durationMs,Math.max(line.startMs!+1000,Math.min(lines[selection+1]?.startMs??line.startMs!+3000,line.startMs!+8000)));setLoop({from,to});void onSeek(from);}}>{trUi(loop?'Отключить повтор':'Повтор фрагмента')}</Button>
  <Button variant="secondary" disabled={!history.length} onClick={()=>{setFuture(f=>[lines,...f]);setLines(history[history.length-1]);setHistory(h=>h.slice(0,-1));setError('')}}>{trUi('Отменить')}</Button><Button variant="secondary" disabled={!future.length} onClick={()=>{setHistory(h=>[...h,lines]);setLines(future[0]);setFuture(f=>f.slice(1));setError('')}}>{trUi('Повторить')}</Button><Button variant="secondary" onClick={()=>{try{replace(editLine(lines,line.id,parent[selection].startMs,durationMs))}catch{setError(trUi('Сначала исправьте соседние строки'))}}}>{trUi('Сбросить строку')}</Button></div>
  {error&&<p role="alert">{error}</p>}
  <Button busy={saving} disabled={!changed.length} onClick={()=>void save()}>{trUi(complete?'Сохранить версию':'Сохранить черновик')}</Button>
  <label>{trUi('История версий')} <select value={parentId} onChange={e=>open(e.target.value)}><option value="base">{trUi('Исходник')}</option>{versions.map((v,i)=><option key={v.id} value={v.id}>V{i+1}</option>)}</select></label>
  <p className="metadata">{trUi('Экспериментальный редактор. Версии сохраняются только в текущем сеансе.')}</p>
 </section>;
}
