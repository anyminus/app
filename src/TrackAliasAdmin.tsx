import {useEffect,useState,useRef} from 'react';
import {Copy,ArrowRight} from 'lucide-react';
import {Button,ErrorState,LoadingState,SettingsRow,Switch} from './design-system';
import {t as trUi} from './i18n.mjs';
import type {PlaylistRequest} from './publishedPlaylists.mjs';
import {isTrackId} from './catalog';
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
type Alias={source:string;target:string;enabled:boolean;updatedAt:string};
type Snapshot={revision:number;rows:Alias[]};
function parse(v:unknown):Snapshot{
 if(!v||typeof v!=='object')throw Error('invalid aliases');
 const s=v as Snapshot;
 if(!Number.isSafeInteger(s.revision)||s.revision<0||!Array.isArray(s.rows)||s.rows.length>20000||s.rows.some(r=>!r||!isTrackId(r.source)||!isTrackId(r.target)||typeof r.enabled!=='boolean'))throw Error('invalid aliases');
 return s;
}
export function TrackAliasAdmin({request,onOpen}:{request:PlaylistRequest;onOpen:(id:string)=>void}){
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
   setState(next);setConfirmed(false);if(action==='set'){setSource('');setTarget('')}
  }catch{if(!c.signal.aborted)setError(trUi('Не удалось сохранить соответствие. Проверьте ID и наличие готового караоке.'))}
  finally{if(!c.signal.aborted)setBusy(false)}
 }
 return <section className="section track-alias-admin">
  <form onSubmit={e=>{e.preventDefault();if(isTrackId(source)&&isTrackId(target)&&source!==target&&confirmed)void mutate('set',source)}}>
   <label>{trUi('Исходный Track ID')}<input inputMode="numeric" pattern="[0-9]{1,20}" value={source} maxLength={20} onChange={e=>{setSource(e.target.value.replace(/\D/g,''));setConfirmed(false)}}/></label>
   <label>{trUi('Заменяющий Track ID')}<input inputMode="numeric" pattern="[0-9]{1,20}" value={target} maxLength={20} onChange={e=>{setTarget(e.target.value.replace(/\D/g,''));setConfirmed(false)}}/></label>
   <SettingsRow><span>{trUi('Подтверждаю, что это одна и та же аудиозапись')}</span><Switch checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/></SettingsRow>
   <Button variant="primary" type="submit" disabled={!state||busy||!isTrackId(source)||!isTrackId(target)||source===target||!confirmed}>{trUi('Сохранить соответствие')}</Button>
  </form>
  {error&&<><ErrorState>{error}</ErrorState><Button variant="secondary" disabled={busy} onClick={()=>setRetry(x=>x+1)}>{trUi('Обновить список')}</Button></>}
  {!state&&!error&&<LoadingState>{trUi('Загрузка…')}</LoadingState>}
  {state&&!state.rows.length&&<p className="metadata">{trUi('Нет соответствий')}</p>}
  {state?.rows.map(row=><article key={row.source} className="track-alias-row"><div className="track-alias-pair"><button type="button" className="text-button" onClick={()=>onOpen(row.source)}>{row.source}</button><ArrowRight size={16}/><button type="button" className="text-button" onClick={()=>onOpen(row.target)}>{row.target}</button></div><div className="track-alias-pair"><TrackIdCopy id={row.source}/><TrackIdCopy id={row.target}/></div>{row.enabled?<Button variant="secondary" disabled={busy} onClick={()=>void mutate('disable',row.source)}>{trUi('Отключить соответствие')}</Button>:<span className="metadata">{trUi('Отключено')}</span>}</article>)}
 </section>;
}
