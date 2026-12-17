import {useEffect,useState,useRef} from 'react';
import {Copy,Play,Pause,LoaderCircle} from 'lucide-react';
import {Button,ErrorState,LoadingState,SettingsRow,Switch} from './design-system';
import {t as trUi} from './i18n.mjs';
import type {PlaylistRequest} from './publishedPlaylists.mjs';
import {isTrackId,type LiveTrack} from './catalog';
import type {OriginalPlayer} from './OriginalPlayer';
import {formatTime} from './model.mjs';
import './trackAliasAdmin.css';

export function TrackIdCopy({id}:{id:string}){
 const [copied,setCopied]=useState(false);
 const ref=useRef<HTMLSpanElement>(null);
 async function copy(){
  try{await navigator.clipboard.writeText(id);setCopied(true)}
  catch{const selection=window.getSelection();if(selection&&ref.current){const range=document.createRange();range.selectNodeContents(ref.current);selection.removeAllRanges();selection.addRange(range)}}
 }
 return <button type="button" className="track-id-copy" aria-label={trUi('Скопировать Track ID')+' '+id} title={trUi('Скопировать Track ID')} onClick={()=>void copy()}><span>ID <span ref={ref}>{id}</span></span><Copy size={12}/>{copied&&<span role="status">{trUi('ID скопирован')}</span>}</button>;
}
type Alias={source:string;target:string;enabled:boolean;updatedAt:string;origin?:'automatic'|'manual'};
type Snapshot={revision:number;rows:Alias[]};
function parse(v:unknown):Snapshot{
 if(!v||typeof v!=='object')throw Error('invalid aliases');
 const s=v as Snapshot;
 if(!Number.isSafeInteger(s.revision)||s.revision<0||!Array.isArray(s.rows)||s.rows.length>20000||s.rows.some(r=>!r||!isTrackId(r.source)||!isTrackId(r.target)||typeof r.enabled!=='boolean'||(r.origin!==undefined&&r.origin!=='automatic'&&r.origin!=='manual')))throw Error('invalid aliases');
 return s;
}
export function TrackAliasAdmin({request,original,cache}:{request:PlaylistRequest;original:OriginalPlayer;cache:Record<string,LiveTrack>}){
 const [previewSlot,setPreviewSlot]=useState<string|null>(null);
 const [section,setSection]=useState<'manual'|'automatic'>('automatic');
 const [limit,setLimit]=useState(30);
 const close=original.close;
 // Reuse the one existing audio element; comparison never opens a track route.
 useEffect(()=>{close();return close},[close]);
 function preview(id:string,slot:string,label:string){
  if(!isTrackId(id))return;
  const same=original.active.current?.providerTrackId===id;
  if(same&&previewSlot!==slot){
   setPreviewSlot(slot);if(!original.playing&&!original.waiting)void original.play();return;
  }
  setPreviewSlot(slot);
  const known=cache[id];
  const exact=known?.providerTrackId===id&&!known.metadataUnavailable?known:undefined;
  original.toggle({providerTrackId:id,title:exact?.title||label,artist:exact?.artist||'',durationMs:exact?.durationMs??null,pairOperationId:null,coverUrl:exact?.coverUrl});
 }
 function activePreview(id:string,slot:string){return previewSlot===slot&&original.track?.providerTrackId===id}
 function previewButton(id:string,slot:string,label:string){
  const active=activePreview(id,slot),playing=active&&(original.playing||original.waiting);
  return <button type="button" className="track-alias-play" aria-label={trUi(playing?'Пауза оригинала':'Слушать оригинал')+': '+id} disabled={!isTrackId(id)} onClick={()=>preview(id,slot,label)}>{playing&&original.waiting?<LoaderCircle size={20} aria-hidden="true"/>:playing?<Pause size={20} fill="currentColor" aria-hidden="true"/>:<Play size={20} fill="currentColor" aria-hidden="true"/>}</button>;
 }
 function progress(id:string,slot:string){
  if(!activePreview(id,slot))return null;
  return <div className="track-alias-progress">{original.duration>0&&<><input aria-label={trUi('Позиция оригинала')+': '+id} type="range" min={0} max={original.duration} step={0.1} value={Math.min(original.duration,original.position)} onChange={e=>original.seek(Number(e.target.value))}/><span className="metadata">{formatTime(original.position)} / {formatTime(original.duration)}</span></>}{original.error&&<p className="metadata" role="status">{original.error}</p>}</div>;
 }
 function stopDraft(slot:string){if(previewSlot===slot){close();setPreviewSlot(null)}}
 function savedTrack(id:string,slot:string,label:string){
  const track=cache[id];
  return <div className="track-alias-record"><div className="track-alias-record-main">{previewButton(id,slot,label)}<div className="track-alias-record-text"><span className="metadata">{label}</span>{track?.providerTrackId===id&&!track.metadataUnavailable&&track.title&&<strong>{track.title}</strong>}<TrackIdCopy id={id}/></div></div>{progress(id,slot)}</div>;
 }
 const [state,setState]=useState<Snapshot|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [source,setSource]=useState(''),[target,setTarget]=useState(''),[confirmed,setConfirmed]=useState(false),[retry,setRetry]=useState(0);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>{
  const c=new AbortController();active.current=c;setState(null);setError('');setBusy(false);
  void request('/v1/track-aliases',{signal:c.signal}).then(async r=>{if(!r.ok)throw Error('unavailable');const next=parse(await r.json());if(!c.signal.aborted)setState(next)}).catch(()=>{if(!c.signal.aborted)setError(trUi('Не удалось загрузить список.'))});
  return()=>{active.current?.abort();active.current=null};
 },[request,retry]);
 async function mutate(action:'set'|'disable',id:string){
  if(!state||busy)return;
  const c=new AbortController();active.current?.abort();active.current=c;setBusy(true);setError('');
  try{
   const body=action==='set'?{action,source:id,target,revision:state.revision,confirmed:true}:{action,source:id,revision:state.revision};
   const r=await request('/v1/track-aliases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:c.signal});
   if(!r.ok){if(!c.signal.aborted)setError(trUi(r.status===409?'Список изменился. Обновите его перед повтором.':'Не удалось сохранить соответствие. Проверьте ID и наличие готового караоке.'));return}
   const next=parse(await r.json());if(c.signal.aborted)return;
   setState(next);setConfirmed(false);if(action==='set'){if(previewSlot?.startsWith('draft:')){close();setPreviewSlot(null)}setSource('');setTarget('')}
  }catch{if(!c.signal.aborted)setError(trUi('Не удалось сохранить соответствие. Проверьте ID и наличие готового караоке.'))}
  finally{if(!c.signal.aborted)setBusy(false)}
 }
 const manual=state?.rows.filter(row=>row.origin!=='automatic')??[],automatic=state?.rows.filter(row=>row.origin==='automatic')??[];
 const visible=section==='automatic'?automatic:manual;
 function selectSection(next:'automatic'|'manual'){if(next===section)return;close();setPreviewSlot(null);setSection(next);setLimit(30)}
 return <section className="section track-alias-admin">
  <div className="chips track-alias-tabs" role="group" aria-label={trUi('Тип соответствия')}>
   <button type="button" className={section==='automatic'?'selected':''} aria-pressed={section==='automatic'} disabled={busy} onClick={()=>selectSection('automatic')}>{trUi('Автоматические')}{state?' · '+automatic.length:''}</button>
   <button type="button" className={section==='manual'?'selected':''} aria-pressed={section==='manual'} disabled={busy} onClick={()=>selectSection('manual')}>{trUi('Ручные')}{state?' · '+manual.length:''}</button>
  </div>
  {section==='manual'&&<form onSubmit={e=>{e.preventDefault();if(isTrackId(source)&&isTrackId(target)&&source!==target&&confirmed)void mutate('set',source)}}>
   <div className="track-alias-draft"><label htmlFor="alias-source">{trUi('Исходный Track ID')}</label><div className="track-alias-field"><input id="alias-source" inputMode="numeric" pattern="[0-9]{1,20}" value={source} maxLength={20} onChange={e=>{stopDraft('draft:source');setSource(e.target.value.replace(/\D/g,''));setConfirmed(false)}}/>{previewButton(source,'draft:source',trUi('Исходная запись'))}</div>{progress(source,'draft:source')}</div>
   <div className="track-alias-draft"><label htmlFor="alias-target">{trUi('Заменяющий Track ID')}</label><div className="track-alias-field"><input id="alias-target" inputMode="numeric" pattern="[0-9]{1,20}" value={target} maxLength={20} onChange={e=>{stopDraft('draft:target');setTarget(e.target.value.replace(/\D/g,''));setConfirmed(false)}}/>{previewButton(target,'draft:target',trUi('Заменяющая запись'))}</div>{progress(target,'draft:target')}</div>
   <SettingsRow><span>{trUi('Подтверждаю, что это одна и та же аудиозапись')}</span><Switch checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/></SettingsRow>
   <Button variant="primary" type="submit" disabled={!state||busy||!isTrackId(source)||!isTrackId(target)||source===target||!confirmed}>{trUi('Сохранить соответствие')}</Button>
  </form>}
  {state&&!error&&<Button variant="secondary" disabled={busy} onClick={()=>setRetry(x=>x+1)}>{trUi('Обновить список')}</Button>}
  {error&&<><ErrorState>{error}</ErrorState><Button variant="secondary" disabled={busy} onClick={()=>setRetry(x=>x+1)}>{trUi('Обновить список')}</Button></>}
  {!state&&!error&&<LoadingState>{trUi('Загрузка…')}</LoadingState>}
  {state&&!visible.length&&<p className="metadata">{trUi(section==='automatic'?'Нет автоматических соответствий':'Нет ручных соответствий')}</p>}
  {state&&visible.slice(0,limit).map(row=><article key={row.source} className="track-alias-row" aria-label={row.source+' → '+row.target}><div className="track-alias-status"><span className="track-alias-dot" data-enabled={row.enabled}/><span className="metadata">{trUi(row.enabled?'Активно':'Отключено')}</span></div>{savedTrack(row.source,row.source+':source',trUi('Исходная запись'))}{savedTrack(row.target,row.source+':target',trUi('Заменяющая запись'))}{row.enabled&&<button type="button" className="text-button track-alias-disable" disabled={busy} onClick={()=>void mutate('disable',row.source)}>{trUi('Отключить соответствие')}</button>}</article>)}
  {visible.length>limit&&<Button variant="secondary" onClick={()=>setLimit(n=>n+30)}>{trUi('Загрузить ещё')}</Button>}
 </section>;
}
