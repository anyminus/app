import {readReviewWithReconnect,reviewFailure,type ReviewConnection} from './lyricsReviewConnection';
import {useEffect,useRef,useState} from 'react';
import {api,type LiveTrack} from './catalog';
import {normalizeTracks} from './api.mjs';
import {fullReviewDetail,fullReviewDecision,matchesFullReviewDecisionReceipt} from './fullLyricsReview.mjs';
import {FullLyricsReviewPlayer} from './FullLyricsReviewPlayer';
import {reviewDecision,reviewDetail,reviewQueue} from './lyrics-review.mjs';
import {LyricsReviewView} from './interface-templates/default/LyricsReviewView';

export function LyricsReview({token,recheck}:{token:string;recheck:()=>void}){
 const [pending,setPending]=useState<{id:string;trackId:string;title:string;artist:string}[]>([]);
 const [pendingReload,setPendingReload]=useState(0);
 const [jobs,setJobs]=useState<{id:string;trackId:string;status:string;title?:string;artist?:string}[]>([]);
 const [jobsLoading,setJobsLoading]=useState(true);
 const [jobsError,setJobsError]=useState(false);
 useEffect(()=>{
  const c=new AbortController();
  setJobs([]);setJobsLoading(true);setJobsError(false);
  void (async()=>{
   let cursor:{before:string;beforeId:string}|null=null;
   const seen=new Set<string>();
   do{
    const page=await api.lyricsReviewJobs(cursor?.before,cursor?.beforeId,token,c.signal);
    if(c.signal.aborted)return;
    if(!Array.isArray(page?.items))throw Error('invalid jobs');
    const items=page.items.filter((r:any)=>typeof r?.id==='string'&&typeof r.trackId==='string'&&['processing','awaiting_revision','failed'].includes(r.status));
    setJobs(prev=>[...prev,...items.filter((r:{id:string})=>!prev.some(p=>p.id===r.id))]);
    const next=page.next;
    if(next&&(typeof next.before!=='string'||typeof next.beforeId!=='string'||seen.has(next.beforeId)))throw Error('invalid jobs cursor');
    if(next)seen.add(next.beforeId);
    cursor=next??null;
   }while(cursor&&!c.signal.aborted);
  })().catch(()=>{if(!c.signal.aborted)setJobsError(true)}).finally(()=>{if(!c.signal.aborted)setJobsLoading(false)});
  return()=>c.abort();
 },[token,pendingReload]);
 const [reworkReason,setReworkReason]=useState('');
 const [reworkOpen,setReworkOpen]=useState(false);
 const [pendingConfirm,setPendingConfirm]=useState(false);
 const [pendingPublishBusy,setPendingPublishBusy]=useState(false);
 const [pendingPublishNotice,setPendingPublishNotice]=useState('');
 const pendingWrite=useRef(false);
 const [pendingSelected,setPendingSelected]=useState<string|null>(null);
 const [pendingDetail,setPendingDetail]=useState<{id:string;title:string;artist:string;version:number;canPublish:boolean;lines:{text:string;startMs:number}[]}|null>(null);
 const [pendingMusic,setPendingMusic]=useState('');
 const musicRef=useRef<HTMLAudioElement>(null);
 const [pendingAudio,setPendingAudio]=useState('');
 const [pendingAudioError,setPendingAudioError]=useState(false);
 const [pendingAudioBusy,setPendingAudioBusy]=useState(false);
 const [pendingPlayedMs,setPendingPlayedMs]=useState(0);
 useEffect(()=>{
  setPendingAudio('');setPendingMusic('');setPendingAudioError(false);setPendingAudioBusy(false);setPendingPlayedMs(0);
  if(!pendingSelected||pendingDetail?.id!==pendingSelected)return;
  const c=new AbortController();let object='',musicObject='';
  setPendingAudioBusy(true);
  void Promise.all([api.lyricsQualityReviewAudio(pendingSelected,token,c.signal),api.lyricsQualityReviewInstrumental(pendingSelected,token,c.signal)]).then(([blob,music])=>{
   if(c.signal.aborted)return;
   if(!(blob instanceof Blob)||!blob.size||!(music instanceof Blob)||!music.size)throw Error('invalid review audio');
   object=URL.createObjectURL(blob);musicObject=URL.createObjectURL(music);setPendingAudio(object);setPendingMusic(musicObject);
  }).catch(()=>{if(!c.signal.aborted)setPendingAudioError(true)}).finally(()=>{if(!c.signal.aborted)setPendingAudioBusy(false)});
  return()=>{c.abort();if(object)URL.revokeObjectURL(object);if(musicObject)URL.revokeObjectURL(musicObject)};
 },[pendingSelected,pendingDetail,token]);
 const [pendingDetailError,setPendingDetailError]=useState(false);
 useEffect(()=>{
  setPendingDetail(null);setPendingDetailError(false);setPendingConfirm(false);setReworkOpen(false);setReworkReason('');
  if(!pendingSelected)return;
  const c=new AbortController();
  void api.lyricsQualityReview(pendingSelected,token,c.signal).then(raw=>{
   if(c.signal.aborted)return;
   if(raw?.revision?.id!==pendingSelected||typeof raw.title!=='string'||typeof raw.artist!=='string'||!Array.isArray(raw.lyrics?.lines)||!raw.lyrics.lines.every((line:{text?:unknown;startMs?:unknown})=>typeof line?.text==='string'&&typeof line.startMs==='number'&&Number.isFinite(line.startMs)))throw Error('invalid pending revision');
   if(!Number.isSafeInteger(raw.revision.version)||raw.revision.version<0)throw Error('invalid revision version');
   setPendingDetail({id:pendingSelected,title:raw.title,artist:raw.artist,version:raw.revision.version,canPublish:raw.canPublishPending===true,lines:raw.lyrics.lines});
  }).catch(()=>{if(!c.signal.aborted)setPendingDetailError(true)});
  return()=>c.abort();
 },[pendingSelected,token]);
 const [pendingError,setPendingError]=useState(false);
 const [pendingLoading,setPendingLoading]=useState(true);
 useEffect(()=>{
  const c=new AbortController();
  setPending([]);setPendingError(false);setPendingLoading(true);
  void (async()=>{
   let cursor:{before:string;beforeId:string}|null=null;
   do{
    const page=await api.lyricsReviewPending(cursor?.before,cursor?.beforeId,token,c.signal);
    if(c.signal.aborted)return;
    if(!Array.isArray(page?.items))throw Error('invalid pending queue');
    const items=page.items.filter((r:unknown):r is {id:string;trackId:string;title:string;artist:string}=>!!r&&typeof r==='object'&&'id' in r&&typeof r.id==='string'&&'trackId' in r&&typeof r.trackId==='string'&&'title' in r&&typeof r.title==='string'&&!!r.title.trim()&&'artist' in r&&typeof r.artist==='string');
    setPending(prev=>[...prev,...items.filter((r:{id:string;trackId:string;title:string;artist:string})=>!prev.some(p=>p.id===r.id))]);
    const next=page.next;
    if(next&&(typeof next.before!=='string'||typeof next.beforeId!=='string'||next.beforeId===cursor?.beforeId))throw Error('invalid pending cursor');
    cursor=next??null;
   }while(cursor&&!c.signal.aborted);
  })().catch(()=>{if(!c.signal.aborted)setPendingError(true)}).finally(()=>{if(!c.signal.aborted)setPendingLoading(false)});
  return()=>c.abort();
 },[token,pendingReload]);
 async function publishPending(){
  if(pendingWrite.current||!pendingSelected||pendingDetail?.id!==pendingSelected||!pendingDetail.canPublish||!pendingConfirm||!pendingAudio||!pendingMusic)return;
  const id=pendingSelected,version=pendingDetail.version;
  pendingWrite.current=true;setPendingPublishBusy(true);setPendingConfirm(false);setPendingPublishNotice('');
  try{
   const receipt=await api.lyricsQualityPublishPending({generatedResultId:id,reviewVersion:version},token,AbortSignal.timeout(20000));
   if(receipt?.accepted!==true)throw Error('publication unconfirmed');
   const latest=await api.lyricsQualityReview(id,token,AbortSignal.timeout(20000));
   if(latest?.revision?.id!==id||latest.revision.publishedBefore!==true||latest.revision.version<=version)throw Error('publication readback unconfirmed');
   setPendingSelected(null);setPendingPublishNotice('Караоке опубликовано.');setPendingReload(v=>v+1);
  }catch{
   setPendingDetail(prev=>prev?{...prev,canPublish:false}:prev);
   setPendingPublishNotice('Публикация не подтверждена. Обновите очередь перед повторной попыткой.');
  }finally{pendingWrite.current=false;setPendingPublishBusy(false)}
 }
 async function reworkPending(){
  if(pendingWrite.current||!pendingSelected||pendingDetail?.id!==pendingSelected||!reworkReason.trim())return;
  const id=pendingSelected,version=pendingDetail.version;
  pendingWrite.current=true;setPendingPublishBusy(true);setPendingPublishNotice('');
  try{
   const receipt=await api.lyricsQualityDecide({generatedResultId:id,reviewVersion:version,verdict:'needs_rework',reason:reworkReason.trim()},token,AbortSignal.timeout(20000));
   if(receipt?.accepted!==true)throw Error('rework unconfirmed');
   const latest=await api.lyricsQualityReview(id,token,AbortSignal.timeout(20000));
   if(latest?.revision?.id!==id||latest.revision.version<=version||latest.revision.state!=='needs_rework')throw Error('rework readback unconfirmed');
   setPendingSelected(null);setPendingPublishNotice('Отмечено: требуется доработка.');setPendingReload(v=>v+1);
  }catch{setPendingPublishNotice('Доработка не подтверждена. Обновите очередь.');setPendingDetail(null);setPendingSelected(null);setPendingReload(v=>v+1)}
  finally{pendingWrite.current=false;setPendingPublishBusy(false)}
 }
 const [list,setList]=useState<ReturnType<typeof reviewQueue>|null>(null);
 const [selected,setSelected]=useState<string|null>(null);
 const [detail,setDetail]=useState<ReturnType<typeof reviewDetail>|null>(null);
 const [audio,setAudio]=useState('');
 const [full,setFull]=useState<{detail:ReturnType<typeof fullReviewDetail>;track:LiveTrack}|null>(null);
 const [status,setStatus]=useState<'loading'|'ready'|'error'|ReviewConnection>('loading');
 const [busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[filter,setFilter]=useState<'all'|'favorites'>('all');
 const [error,setError]=useState(false),[notice,setNotice]=useState<'publish'|'rework'|null>(null);
 const action=useRef<AbortController|null>(null),more=useRef<AbortController|null>(null);
 useEffect(()=>{
  setStatus('loading');setList(null);setSelected(null);setError(false);
  const c=new AbortController();
  const load=(signal:AbortSignal)=>api.lyricsReviewQueue(filter,null,token,signal);
  const progress=(state:ReviewConnection)=>{if(!c.signal.aborted)setStatus(state)};
  void readReviewWithReconnect(load,c.signal,progress).then(async value=>{
   if(c.signal.aborted)return;
   let queue=reviewQueue(value);
   if(queue.prepareAvailable){
    // User already opened the owner-only review. Admit only the server-pinned
    // pair of private drafts, never trigger generation or publication here.
    const receipt=await api.lyricsReviewPrepare(token,c.signal);
    if(receipt?.prepared!==true||receipt.count!==2)throw Error('draft preparation unconfirmed');
    if(c.signal.aborted)return;
    queue=reviewQueue(await readReviewWithReconnect(load,c.signal,progress));
    if(queue.prepareAvailable)throw Error('draft registration unavailable');
   }
   if(!c.signal.aborted){setList(queue);setStatus('ready')}
  }).catch(e=>{if(!c.signal.aborted)setStatus(reviewFailure(e))});
  return()=>{c.abort();more.current?.abort();more.current=null;action.current?.abort();action.current=null};
 },[token,retry,filter]);
 useEffect(()=>{
  setDetail(null);setFull(null);setAudio('');setError(false);
  if(!selected)return;
  const c=new AbortController();let object='';
  const current=list?.items.find(row=>row.id===selected);
  if(!current)return;
  void api.lyricsReviewDetail(selected,token,c.signal).then(async value=>{
   if(current.phase!=='pilot'){
    const draft=fullReviewDetail(value,selected,current.trackId);
    const raw=await api.catalogTrack(current.trackId,c.signal);
    if(c.signal.aborted)return;
    const track=(normalizeTracks(raw,true) as LiveTrack[]).find(x=>x.providerTrackId===draft.trackId&&x.pairOperationId===draft.pairId&&x.karaokeAvailable!==false&&x.lyricsFormat==='LRC');
    if(!track)throw Error('review media not available');
    setFull({detail:draft,track});return;
   }
   const d=reviewDetail(value,selected);if(c.signal.aborted)return;
   setDetail(d);return api.lyricsReviewAudio(selected,token,c.signal)
  }).then(blob=>{if(!blob||c.signal.aborted)return;object=URL.createObjectURL(blob);setAudio(object)}).catch(()=>{if(!c.signal.aborted)setError(true)});
  return()=>{c.abort();if(object)URL.revokeObjectURL(object);action.current?.abort();action.current=null;setBusy(false)};
 },[selected,token]);
 async function next(){
  if(!list?.next||more.current)return;
  const c=new AbortController();more.current=c;
  try{
   const next=reviewQueue(await api.lyricsReviewQueue(filter,list.next,token,c.signal));
   if(!c.signal.aborted)setList(prev=>{
    if(!prev||prev.next===next.next)return prev;
    const ids=new Set(prev.items.map(x=>x.id));return {next:next.next,items:[...prev.items,...next.items.filter(x=>!ids.has(x.id))]};
   });
  }catch{if(!c.signal.aborted)setError(true)}finally{if(more.current===c)more.current=null}
 }
 async function decide(kind:'publish'|'rework',reason:string){
  if(action.current||(!audio&&full?.detail.id!==selected))return;
  const c=new AbortController();action.current=c;setBusy(true);setError(false);
  try{
   const fullDetail=full?.detail.id===selected?full.detail:null;
   const exact=fullDetail?fullReviewDecision(fullDetail,kind,reason):null;
   const cmd=exact??reviewDecision(detail,kind,reason);
   const v=await api.lyricsReviewDecision(cmd,token,c.signal);
   if(exact?!matchesFullReviewDecisionReceipt(v,exact):v?.accepted!==true)throw Error('unconfirmed decision');
   if(!c.signal.aborted){setNotice(kind);setRetry(v=>v+1)}
  }catch{if(!c.signal.aborted)setError(true)}finally{if(action.current===c){setBusy(false);action.current=null}}
 }
 if(full&&full.detail.id===selected)return <FullLyricsReviewPlayer key={full.detail.id+':'+full.detail.version} {...full} token={token} busy={busy} error={error} onBack={()=>setSelected(null)} onDecision={decide}/>;
 return <><section aria-label="Караоке без исходного текста">
  <h2>Караоке без исходного текста</h2>
  {pendingPublishNotice&&<p role="status">{pendingPublishNotice}</p>}
  <button type="button" disabled={pendingPublishBusy} onClick={()=>{setPendingSelected(null);setPendingReload(v=>v+1)}}>Обновить очередь</button>
  {pendingLoading&&<p role="status">Загрузка очереди…</p>}
  {!pendingLoading&&!jobsLoading&&!jobsError&&!pendingError&&!pending.length&&!jobs.length&&<p>Нет песен на проверке.</p>}
  {pendingError&&<p role="alert">Не удалось загрузить очередь проверки.</p>}
  {pending.map(row=><div key={row.id}><button type="button" className="text-button" disabled={pendingPublishBusy} onClick={()=>{setPendingPublishNotice('');setPendingSelected(row.id)}}>{row.title}</button><p className="metadata">{row.artist} · Текст на проверке</p></div>)}
 {jobsLoading&&<p role="status">Загрузка заданий обработки…</p>}
 {jobsError&&<p role="alert">Не удалось загрузить задания обработки.</p>}
 {jobs.filter(row=>!pending.some(p=>p.trackId===row.trackId)).map(row=><div key={row.id}><p>{row.title||'Трек '+row.trackId}</p><p className="metadata">{row.artist?row.artist+' · ':''}{row.status==='failed'?'Ошибка обработки':row.status==='awaiting_revision'?'Ожидает регистрации ревизии':'Текст обрабатывается'}</p></div>)}
 {pendingSelected&&<div>
  <button type="button" disabled={pendingPublishBusy} onClick={()=>setPendingSelected(null)}>Назад</button>
  {pendingDetailError?<p role="alert">Не удалось открыть ревизию.</p>:pendingDetail?.id===pendingSelected?<><h3>{pendingDetail.title}</h3><p>{pendingDetail.artist}</p>{pendingAudioBusy&&<p>Загрузка вокала…</p>}{pendingAudioError&&<p role="alert">Не удалось загрузить вокал.</p>}{pendingAudio&&<audio controls src={pendingAudio} aria-label="Вокал" style={{width:'100%'}} onPlay={e=>{const m=musicRef.current,v=e.currentTarget;if(m){m.currentTime=v.currentTime;void m.play().catch(()=>{setPendingAudioError(true);v.pause()})}}} onPause={()=>musicRef.current?.pause()} onEnded={()=>musicRef.current?.pause()} onSeeking={e=>{if(musicRef.current)musicRef.current.currentTime=e.currentTarget.currentTime}} onTimeUpdate={e=>{setPendingPlayedMs(e.currentTarget.currentTime*1000);const m=musicRef.current;if(m&&Math.abs(m.currentTime-e.currentTarget.currentTime)>0.25)m.currentTime=e.currentTarget.currentTime}}/>}{pendingMusic&&<audio ref={musicRef} src={pendingMusic} preload="auto"/>}<ol>{pendingDetail.lines.map((line,i)=><li key={i} aria-current={pendingAudio&&line.startMs<=pendingPlayedMs&&(i===pendingDetail.lines.length-1||pendingDetail.lines[i+1].startMs>pendingPlayedMs)?'true':undefined}><span className="metadata">{Math.floor(line.startMs/60000)}:{String(Math.floor(line.startMs/1000)%60).padStart(2,'0')} </span>{line.text}</li>)}</ol>{reworkOpen?<div><label>Причина доработки<textarea value={reworkReason} maxLength={2000} onChange={e=>setReworkReason(e.target.value)}/></label><button type="button" disabled={pendingPublishBusy||!reworkReason.trim()} onClick={()=>void reworkPending()}>Подтвердить доработку</button><button type="button" disabled={pendingPublishBusy} onClick={()=>setReworkOpen(false)}>Отмена</button></div>:<button type="button" disabled={pendingPublishBusy} onClick={()=>{setPendingConfirm(false);setReworkOpen(true)}}>На доработку</button>}{!reworkOpen&&pendingDetail.canPublish&&pendingAudio&&pendingMusic&&(pendingConfirm?<div><p>Караоке станет доступно всем пользователям.</p><button type="button" disabled={pendingPublishBusy} onClick={()=>void publishPending()}>Подтвердить публикацию</button><button type="button" onClick={()=>setPendingConfirm(false)}>Отмена</button></div>:<button type="button" disabled={pendingPublishBusy} onClick={()=>setPendingConfirm(true)}>Опубликовать для всех</button>)}</>:<p>Загрузка…</p>}
 </div>}
 </section><LyricsReviewView list={list} selected={selected} select={id=>{setNotice(null);setSelected(id)}} detail={detail?.id===selected?detail:null} audio={detail?.id===selected?audio:''} status={status} error={error} busy={busy} filter={filter} setFilter={v=>{setNotice(null);setFilter(v)}} reload={()=>{if(status==='session'||status==='denied')recheck();else setRetry(v=>v+1)}} next={next} decide={decide} notice={notice}/></>;
}
