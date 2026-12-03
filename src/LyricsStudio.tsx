import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState,LoadingState} from './design-system';
import {decodeStudio,validStudioLines,studioProposal,offsetStudio,insertStudioLine} from './lyrics-studio.mjs';
import {t} from './i18n.mjs';
import './lyrics-studio.css';
type Line={text:string;startMs:number};
type Role='vocals'|'instrumental';
type Draft={lines:Line[];key:string|null};
type Props={revisionId:string;pairId:string;trackId:string;accountId:string;title:string;artist:string;getToken:()=>string|null;onClose:()=>void;load:(id:string,token:string,signal:AbortSignal)=>Promise<unknown>;loadMedia:(id:string,role:Role,token:string,signal:AbortSignal)=>Promise<Blob>;send:(body:{generatedResultId:string;idempotencyKey:string;edit:{mode:string;lines:Line[]}},token:string,signal:AbortSignal)=>Promise<{accepted:boolean;proposalId?:string}>};
export function LyricsStudio({revisionId,pairId,trackId,accountId,title,artist,getToken,onClose,load,loadMedia,send}:Props){
 const [base,setBase]=useState<Line[]>([]),[lines,setLines]=useState<Line[]>([]),[duration,setDuration]=useState(0),[selected,setSelected]=useState(0),[step,setStep]=useState(100),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false),[stored,setStored]=useState(true);
 const [audioUrl,setAudioUrl]=useState(''),[mediaBusy,setMediaBusy]=useState(false),[mediaError,setMediaError]=useState(''),[role,setRole]=useState<Role>('vocals'),[rate,setRate]=useState(1);
 const audio=useRef<HTMLAudioElement>(null),request=useRef<AbortController|null>(null),mediaRequest=useRef<AbortController|null>(null),objectUrl=useRef(''),key=useRef<string|null>(null),undo=useRef<Line[][]>([]),redo=useRef<Line[][]>([]);
 const storageKey='anyminus:lyrics-draft-v1:'+accountId+':'+revisionId;
 function persist(value:Line[],id:string|null){try{localStorage.setItem(storageKey,JSON.stringify({lines:value,key:id}));setStored(true)}catch{setStored(false)}}
 function restore(value:Line[]){try{const d=JSON.parse(localStorage.getItem(storageKey)??'null') as Draft|null;if(d&&Array.isArray(d.lines)&&d.lines.length>0&&d.lines.length<=1000&&d.lines.every(l=>typeof l?.text==='string'&&l.text.length<=4096&&Number.isSafeInteger(l.startMs))){key.current=typeof d.key==='string'&&/^[0-9a-f-]{36}$/i.test(d.key)?d.key:null;return d.lines}}catch{setStored(false)}return value}
 useEffect(()=>{const c=new AbortController();const token=getToken();if(!token){setError(t('Войдите через Telegram снова'));setLoading(false);return}
  void load(revisionId,token,AbortSignal.any([c.signal,AbortSignal.timeout(20000)])).then(raw=>{if(c.signal.aborted||getToken()!==token)return;const data=decodeStudio(raw,revisionId,pairId,trackId);setBase(data.lines);setDuration(data.durationMs);setLines(restore(data.lines))}).catch(()=>{if(!c.signal.aborted)setError(t('Не удалось открыть редактор.'))}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return()=>{c.abort();request.current?.abort();mediaRequest.current?.abort();audio.current?.pause();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current)};
 },[revisionId,pairId,trackId,accountId]);
 function apply(next:Line[],history=true){if(busy||sent||next===lines)return;if(history){undo.current=[...undo.current.slice(-29),lines];redo.current=[]}key.current=null;setLines(next);setSelected(i=>Math.min(i,next.length-1));persist(next,null);setError('')}
 function patch(value:Partial<Line>){apply(lines.map((l,i)=>i===selected?{...l,...value}:l))}
 function choose(i:number){setSelected(i);const a=audio.current;if(a&&a.readyState>=1)a.currentTime=Math.max(0,Math.min(a.duration,(lines[i].startMs-500)/1000))}
 function goBack(){const next=undo.current.pop();if(next){redo.current.push(lines);apply(next,false)}}
 function goForward(){const next=redo.current.pop();if(next){undo.current.push(lines);apply(next,false)}}
 async function preview(nextRole:Role){if(mediaRequest.current||!getToken())return;const token=getToken()!,c=new AbortController();mediaRequest.current=c;setMediaBusy(true);setMediaError('');audio.current?.pause();
  try{const blob=await loadMedia(revisionId,nextRole,token,AbortSignal.any([c.signal,AbortSignal.timeout(90000)]));if(c.signal.aborted||getToken()!==token)return;if(!(blob instanceof Blob)||!blob.size)throw Error('empty media');if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current=URL.createObjectURL(blob);setRole(nextRole);setAudioUrl(objectUrl.current)}
  catch{if(!c.signal.aborted)setMediaError(t('Не удалось загрузить дорожку для проверки.'))}
  finally{if(mediaRequest.current===c){mediaRequest.current=null;if(!c.signal.aborted)setMediaBusy(false)}}
 }
 async function submit(){const edit=studioProposal(lines,base,duration),token=getToken();if(!edit||!token||request.current||sent)return;const c=new AbortController();request.current=c;setBusy(true);setError('');const id=key.current??crypto.randomUUID();key.current=id;persist(lines,id);
  try{const response=await send({generatedResultId:revisionId,idempotencyKey:id,edit},token,AbortSignal.any([c.signal,AbortSignal.timeout(20000)]));if(c.signal.aborted||getToken()!==token)return;if(response?.accepted!==true||typeof response.proposalId!=='string')throw Error('not accepted');setSent(true);try{localStorage.removeItem(storageKey)}catch{}}
  catch(e){if(!c.signal.aborted)setError(t(e instanceof Error&&'status' in e&&e.status===409?'Версия текста изменилась.':'Не удалось отправить правки.'))}
  finally{if(request.current===c){request.current=null;if(!c.signal.aborted)setBusy(false)}}
 }
 const valid=validStudioLines(lines,duration),changed=JSON.stringify(lines)!==JSON.stringify(base),current=lines[selected];
 const label=t('Исправить текст и таймкоды');
 return <BottomSheet label={label} onClose={()=>{if(!busy)onClose()}}><DialogHeading title={label} closeLabel={t('Закрыть')} onClose={()=>{if(!busy)onClose()}}/><p className="metadata">{title} · {artist}</p>
 {loading?<LoadingState inline>{t('Загрузка текста…')}</LoadingState>:sent?<p role="status">{t('Правки отправлены на проверку.')}</p>:current?<div className="lyrics-studio">
 <p className="metadata">{t('Черновик')} · {stored?t('Сохраняется на устройстве'):t('Черновик доступен только в этой сессии')}</p>
 <div className="lyrics-studio-row"><Button variant="secondary" disabled={mediaBusy||busy} onClick={()=>void preview('vocals')}>{t('Вокал')}</Button><Button variant="secondary" disabled={mediaBusy||busy} onClick={()=>void preview('instrumental')}>{t('Музыка')}</Button></div>
 {mediaBusy&&<LoadingState inline>{t('Загрузка дорожек')}</LoadingState>}{mediaError&&<ErrorState inline>{mediaError}</ErrorState>}
 {audioUrl&&<><audio key={audioUrl} ref={audio} src={audioUrl} controls preload="metadata" aria-label={t(role==='vocals'?'Вокал':'Музыка')} onLoadedMetadata={()=>{const a=audio.current;if(a){a.playbackRate=rate;a.currentTime=Math.max(0,Math.min(a.duration,(current.startMs-500)/1000))}}}/><label>{t('Скорость')} <select value={rate} onChange={e=>{const r=Number(e.target.value);setRate(r);if(audio.current)audio.current.playbackRate=r}}><option value={.75}>0.75×</option><option value={1}>1×</option></select></label></>}
 <div className="lyrics-studio-lines" role="list" aria-label={t('Текст песни')}>{lines.map((l,i)=><div role="listitem" key={i}><button type="button" className="lyrics-studio-line" aria-pressed={i===selected} onClick={()=>choose(i)}><span>{(l.startMs/1000).toFixed(3)}</span><span>{l.text||'…'}</span></button></div>)}</div>
 <label>{t('Текст строки')}<textarea value={current.text} maxLength={4096} rows={2} disabled={busy} onChange={e=>patch({text:e.target.value})}/></label>
 <label>{t('Таймкод, мс')}<input type="number" step={1} value={current.startMs} disabled={busy} onChange={e=>{const n=Number(e.target.value);if(Number.isSafeInteger(n))patch({startMs:n})}}/></label>
 <div className="lyrics-studio-row"><select aria-label={t('Шаг, мс')} value={step} onChange={e=>setStep(Number(e.target.value))}>{[50,100,500].map(n=><option key={n}>{n}</option>)}</select><Button variant="secondary" disabled={busy} onClick={()=>patch({startMs:current.startMs-step})}>{t('Раньше')}</Button><Button variant="secondary" disabled={busy} onClick={()=>patch({startMs:current.startMs+step})}>{t('Позже')}</Button></div>
 <Button variant="secondary" disabled={!audioUrl||busy} onClick={()=>{const a=audio.current;if(a&&a.readyState>=1)patch({startMs:Math.round(a.currentTime*1000)})}}>{t('Начало здесь')}</Button>
 <div className="lyrics-studio-row"><Button variant="secondary" disabled={busy||lines.length>=1000} onClick={()=>apply(insertStudioLine(lines,selected,duration))}>{t('Добавить строку')}</Button><Button variant="secondary" disabled={busy||lines.length<=1} onClick={()=>apply(lines.filter((_,i)=>i!==selected))}>{t('Удалить строку')}</Button></div>
 <div className="lyrics-studio-row"><Button variant="secondary" disabled={busy} onClick={()=>apply(offsetStudio(lines,-step))}>{t('Все строки')} −{step}</Button><Button variant="secondary" disabled={busy} onClick={()=>apply(offsetStudio(lines,step))}>{t('Все строки')} +{step}</Button></div>
 <div className="lyrics-studio-row"><Button variant="secondary" disabled={busy||!undo.current.length} onClick={goBack}>{t('Отменить правку')}</Button><Button variant="secondary" disabled={busy||!redo.current.length} onClick={goForward}>{t('Вернуть правку')}</Button></div>
 {!valid&&<ErrorState inline>{t('Проверьте текст и порядок таймкодов.')}</ErrorState>}
 {error&&<ErrorState inline>{error}</ErrorState>}
 <Button disabled={!changed||!studioProposal(lines,base,duration)||busy} busy={busy} onClick={()=>void submit()}>{t('Отправить на проверку')}</Button>
 </div>:<ErrorState inline>{error||t('Не удалось открыть редактор.')}</ErrorState>}
 </BottomSheet>;
}
