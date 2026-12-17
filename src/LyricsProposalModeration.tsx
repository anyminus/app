import {useEffect,useRef,useState} from 'react';
import {ApiError,validPairId} from './api.mjs';
import {api} from './catalog';
import {BottomSheet,Button,DialogHeading,ErrorState,LoadingState} from './design-system';
import {t} from './i18n.mjs';

type ProposalRef={id:string;trackId:string;parentRevision:string};
type Line={text:string;startMs:number};
type Review={id:string;title:string;artist:string;trackId:string;pairId:string;parentRevision:string|null;proposalState:string|null;version:number;durationMs:number;active:boolean;asr:boolean;lines:Line[]};
type Comparison={proposal:Review;parent:Review;canAccept:boolean};
const object=(value:unknown):Record<string,unknown>=>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid review object');
 return value as Record<string,unknown>;
};
function readRevision(raw:unknown,id:string,trackId:string):Review{
 const o=object(raw),r=object(o.revision),l=object(o.lyrics);
 const {durationMs,version,active,pairId,parentRevision,proposalState,textOrigin}=r;
 if(r.id!==id||r.trackId!==trackId||typeof pairId!=='string'||!validPairId(pairId)||
  (parentRevision!==null&&(typeof parentRevision!=='string'||!validPairId(parentRevision)))||
  (proposalState!==null&&proposalState!=='pending'&&proposalState!=='accepted'&&proposalState!=='rejected')||
  typeof version!=='number'||!Number.isSafeInteger(version)||version<0||
  typeof durationMs!=='number'||!Number.isSafeInteger(durationMs)||durationMs<1||
  typeof active!=='boolean'||(textOrigin!=='sdk'&&textOrigin!=='external'&&textOrigin!=='asr')||
  l.format!=='LRC'||l.state!=='available'||!Array.isArray(l.lines)||!l.lines.length||l.lines.length>1000||
  typeof o.title!=='string'||typeof o.artist!=='string')throw Error('invalid review revision');
 let last=-1;
 const lines=l.lines.map(value=>{
  const {text,startMs}=object(value);
  if(typeof text!=='string'||!text.trim()||text.length>4096||typeof startMs!=='number'||!Number.isSafeInteger(startMs)||startMs<=last||startMs>=durationMs)throw Error('invalid review line');
  last=startMs;return {text,startMs};
 });
 return {id,title:o.title,artist:o.artist,trackId,pairId,parentRevision,proposalState,version,durationMs,active,asr:textOrigin==='asr',lines};
}
function deadline(signal:AbortSignal){return AbortSignal.any([signal,AbortSignal.timeout(20000)])}
function clock(ms:number){
 const s=Math.floor(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'.'+String(Math.floor(ms%1000/10)).padStart(2,'0');
}
function failure(e:unknown){
 return e instanceof ApiError&&(e.status===401||e.status===403)?'Сервер не подтвердил доступ главного администратора.':'Не удалось загрузить версии текста.';
}
function readback(revision:Review){
 return revision.proposalState==='accepted'?revision.active?'Принято · активная версия':'Принято':revision.proposalState==='rejected'?'Отклонено':'На модерации';
}

export function LyricsProposalModeration({reference,token,onBack,onClose,onReadback}:{reference:ProposalRef;token:string;onBack:()=>void;onClose:()=>void;onReadback:()=>void}){
 const {id,trackId,parentRevision}=reference;
 const [comparison,setComparison]=useState<Comparison|null>(null);
 const [mode,setMode]=useState<'proposal'|'parent'>('proposal');
 const [initial,setInitial]=useState(true),[reload,setReload]=useState(0);
 const [confirm,setConfirm]=useState(false),[writeBusy,setWriteBusy]=useState(false),[readBusy,setReadBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [audio,setAudio]=useState(''),[audioBusy,setAudioBusy]=useState(false),[audioError,setAudioError]=useState(false);
 const [playedMs,setPlayedMs]=useState(0);
 const operation=useRef<AbortController|null>(null),media=useRef<AbortController|null>(null),mediaUrl=useRef('');
 const player=useRef<HTMLAudioElement>(null);

 useEffect(()=>{
  setInitial(true);setError('');setComparison(null);setConfirm(false);
  const c=new AbortController();
  const signal=deadline(c.signal);
  void Promise.all([api.lyricsQualityReview(id,token,signal),api.lyricsQualityReview(parentRevision,token,signal)]).then(([draft,previous])=>{
   const proposal=readRevision(draft,id,trackId),parent=readRevision(previous,parentRevision,trackId);
   if(proposal.parentRevision!==parent.id||proposal.pairId!==parent.pairId||proposal.durationMs!==parent.durationMs)throw Error('review recording mismatch');
   if(c.signal.aborted)return;
   setComparison({proposal,parent,canAccept:proposal.proposalState==='pending'&&!proposal.active&&!proposal.asr&&parent.active});
  }).catch(e=>{if(!c.signal.aborted)setError(failure(e))}).finally(()=>{if(!c.signal.aborted)setInitial(false)});
  return()=>c.abort();
 },[id,trackId,parentRevision,token,reload]);
 useEffect(()=>()=>{operation.current?.abort();media.current?.abort();if(mediaUrl.current)URL.revokeObjectURL(mediaUrl.current)},[]);

 async function loadAudio(){
  if(!comparison||media.current||audio)return;
  const c=new AbortController();media.current=c;setAudioBusy(true);setAudioError(false);
  try{
   const blob=await api.lyricsQualityReviewAudio(comparison.parent.id,token,deadline(c.signal));
   if(!c.signal.aborted&&blob instanceof Blob&&blob.size>0){
    mediaUrl.current=URL.createObjectURL(blob);setAudio(mediaUrl.current);
   }else if(!c.signal.aborted)throw Error('invalid review audio');
  }catch{if(!c.signal.aborted)setAudioError(true)}
  finally{if(media.current===c){media.current=null;if(!c.signal.aborted)setAudioBusy(false)}}
 }
 function checkAgain(){
  if(operation.current)return;
  setNotice('');setReload(v=>v+1);onReadback();
 }
 async function accept(){
  if(operation.current||!comparison?.canAccept||!confirm)return;
  const c=new AbortController();operation.current=c;
  const {proposal,parent}=comparison;
  setConfirm(false);setError('');setNotice('');setWriteBusy(true);
  setComparison({...comparison,canAccept:false});
  let errorKey='';
  try{
   const receipt=await api.lyricsQualityModerate({generatedResultId:proposal.id,parentReviewVersion:parent.version,accept:true,reason:''},token,deadline(c.signal));
   if(receipt?.accepted!==true)errorKey='Ответ о публикации не подтверждён.';
  }catch(e){
   errorKey=e instanceof ApiError&&e.status===409?'Версия изменилась. Сверяем статус без повторной публикации.':
    e instanceof ApiError&&(e.status===401||e.status===403)?'Сервер не подтвердил доступ главного администратора.':'Ответ о публикации не подтверждён.';
  }finally{if(!c.signal.aborted)setWriteBusy(false)}
  if(c.signal.aborted)return;
  setReadBusy(true);
  try{
   const latest=readRevision(await api.lyricsQualityReview(proposal.id,token,deadline(c.signal)),proposal.id,proposal.trackId);
   if(latest.pairId!==parent.pairId||latest.parentRevision!==parent.id||latest.durationMs!==parent.durationMs)throw Error('review receipt mismatch');
   if(!c.signal.aborted){
    setComparison({proposal:latest,parent,canAccept:false});
    if(latest.proposalState==='accepted'&&latest.active)setNotice('Исправление принято и активно.');
    else if(latest.proposalState==='accepted'||latest.proposalState==='rejected')setNotice(readback(latest));
    else setError(errorKey||'Ответ о публикации не подтверждён.');
   }
  }catch{if(!c.signal.aborted)setError(errorKey||'Ответ о публикации не подтверждён.')}
  finally{if(operation.current===c){operation.current=null;if(!c.signal.aborted){setReadBusy(false);onReadback()}}}
 }
 const busy=writeBusy||readBusy;
 const label=t('Проверка исправления');
 const shown=mode==='parent'?comparison?.parent:comparison?.proposal;
 const active=shown?.lines.reduce((index,line,i)=>line.startMs<=playedMs?i:index,-1);
 return <BottomSheet label={label} onClose={onClose}>
  <DialogHeading title={label} closeLabel={t('Закрыть')} onClose={onClose}/>
  <div className="lyrics-quality-form">
   <Button variant="secondary" disabled={busy} onClick={onBack}>{t('Назад')}</Button>
   {initial&&<LoadingState inline>{t('Загрузка…')}</LoadingState>}
   {comparison&&<>
    <div><strong>{comparison.proposal.title||trackId}</strong>{comparison.proposal.artist&&<p className="metadata">{comparison.proposal.artist}</p>}</div>
    {!audio?<Button variant="secondary" busy={audioBusy} onClick={()=>void loadAudio()}>{t('Загрузить вокал')}</Button>:
     <audio controls preload="metadata" aria-label={t('Вокал')} src={audio} ref={player} style={{width:'100%'}} onTimeUpdate={e=>setPlayedMs(Math.floor(e.currentTarget.currentTime*1000))}/>}
    {audioError&&<ErrorState inline>{t('Не удалось загрузить вокал.')}</ErrorState>}
    <div role="group" aria-label={t('Сравнить версии текста')} style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8}}>
     <Button variant="secondary" aria-pressed={mode==='parent'} onClick={()=>setMode('parent')}>{t('Текущая версия')}</Button>
     <Button variant="secondary" aria-pressed={mode==='proposal'} onClick={()=>setMode('proposal')}>{t('Исправление')}</Button>
    </div>
    <ol aria-label={t(mode==='proposal'?'Исправление':'Текущая версия')} style={{margin:0,paddingInlineStart:'1.4em',maxHeight:'34dvh',overflowY:'auto'}}>
     {shown?.lines.map((line,i)=><li key={line.startMs} aria-current={i===active&&audio?'true':undefined} style={{paddingBlock:4}}>
      <span className="metadata" style={{marginInlineEnd:8}}>{audio?<button type="button" className="text-button" onClick={()=>{if(player.current){player.current.currentTime=line.startMs/1000;setPlayedMs(line.startMs)}}}>{clock(line.startMs)}</button>:clock(line.startMs)}</span>
      <span style={{fontWeight:i===active&&audio?650:undefined}}>{line.text}</span>
     </li>)}
    </ol>
    <p className="metadata">{t(readback(comparison.proposal))}</p>
    {comparison.proposal.proposalState==='pending'&&comparison.proposal.asr&&<p className="metadata">{t('Для публикации нужен подтверждённый текст, а не черновик распознавания.')}</p>}
    {comparison.proposal.proposalState==='pending'&&!comparison.parent.active&&<p className="metadata">{t('Исходная версия больше не активна. Это исправление нельзя опубликовать.')}</p>}
   </>}
   {busy&&<LoadingState inline>{t(writeBusy?'Публикуем исправление…':'Проверяем статус…')}</LoadingState>}
   {notice&&<p role="status">{t(notice)}</p>}
   {error&&<><ErrorState inline>{t(error)}</ErrorState><Button variant="secondary" disabled={busy||initial} onClick={checkAgain}>{t('Обновить статус')}</Button></>}
   {comparison?.canAccept&&!busy&&(confirm?<div style={{display:'grid',gap:8}}>
    <p>{t('Исправление заменит текущий текст и таймкоды у всех пользователей.')}</p>
    <Button onClick={()=>void accept()}>{t('Подтвердить публикацию')}</Button>
    <Button variant="secondary" onClick={()=>setConfirm(false)}>{t('Отмена')}</Button>
   </div>:<Button onClick={()=>setConfirm(true)}>{t('Принять и опубликовать')}</Button>)}
  </div>
 </BottomSheet>;
}
