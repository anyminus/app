import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button} from './design-system';
import {LyricsStudio,type StudioLine} from './LyricsStudio';
import {validProposalLines} from './lyrics-revisions.mjs';
import {api} from './catalog';
import {validPairId} from './api.mjs';
import {t} from './i18n.mjs';
type Envelope={title:string;durationMs:number;source:StudioLine[]};
type Props={revisionId:string;pairId:string;trackId:string;accountId?:string;getToken:()=>string|null;onClose:()=>void};
export function LyricsStudioConnected(p:Props){
 const [doc,setDoc]=useState<Envelope|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [role,setRole]=useState<'vocals'|'instrumental'>('vocals'),[url,setUrl]=useState(''),[audioReady,setAudioReady]=useState(false),[loadingAudio,setLoadingAudio]=useState(false),[audioError,setAudioError]=useState(false),[position,setPosition]=useState(0),[playing,setPlaying]=useState(false);
 const media=useRef<HTMLAudioElement>(null),load=useRef<AbortController|null>(null),blob=useRef(''),seekAfter=useRef(0),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;load.current?.abort();media.current?.pause();if(blob.current)URL.revokeObjectURL(blob.current)}},[]);
 useEffect(()=>{const c=new AbortController();setDoc(null);setError(false);const token=p.getToken();if(!token){setError(true);return}void api.qualityEditor(p.revisionId,token,AbortSignal.any([c.signal,AbortSignal.timeout(20000)])).then(raw=>{
  if(c.signal.aborted)return;const q=raw?.revision,duration=q?.durationMs;
  if(q?.id!==p.revisionId||q.pairId!==p.pairId||q.trackId!==p.trackId||q.active!==true||!validPairId(q.id)||!Array.isArray(raw?.lyrics?.lines)||!Number.isSafeInteger(duration)||typeof raw.title!=='string')throw Error('invalid revision');
  const source=raw.lyrics.lines.map((l:{text:string;startMs:number},i:number)=>({id:'line-'+i,text:l.text,startMs:l.startMs}));
  if(!validProposalLines(source,duration))throw Error('invalid lines');setDoc({title:raw.title,durationMs:duration,source});
 }).catch(()=>{if(!c.signal.aborted)setError(true)});return()=>c.abort()},[p.revisionId,p.pairId,p.trackId,p.accountId,retry]);
 async function prepare(next:'vocals'|'instrumental'){if(loadingAudio)return;const token=p.getToken();if(!token){setAudioError(true);return}load.current?.abort();const c=new AbortController();load.current=c;seekAfter.current=Math.round((media.current?.currentTime??position/1000)*1000);media.current?.pause();setPlaying(false);setAudioReady(false);setRole(next);setLoadingAudio(true);setAudioError(false);setUrl('');if(blob.current){URL.revokeObjectURL(blob.current);blob.current=''}
  try{const data=await api.qualityEditorMedia(p.revisionId,next,token,AbortSignal.any([c.signal,AbortSignal.timeout(60000)]));if(!alive.current||c.signal.aborted)return;if(!(data instanceof Blob))throw Error('invalid media');blob.current=URL.createObjectURL(data);setUrl(blob.current)}catch{if(alive.current&&!c.signal.aborted)setAudioError(true)}finally{if(alive.current&&!c.signal.aborted)setLoadingAudio(false)}
 }
 const seek=(ms:number)=>{const a=media.current;if(!a||!audioReady||!doc)return;a.currentTime=Math.max(0,Math.min(ms,doc.durationMs-1))/1000;setPosition(Math.round(a.currentTime*1000))};
 const pause=()=>media.current?.pause();
 function toggle(){const a=media.current;if(!a||!audioReady)return;if(a.paused)void a.play().catch(()=>setAudioError(true));else a.pause()}
 const draftKey=p.accountId?'anyminus:lyrics-quality-draft:'+p.accountId+':'+p.revisionId:undefined;
 return <BottomSheet label={t('Редактор синхронизации')} onClose={()=>{pause();p.onClose()}}><div className="lyrics-studio-sheet">
 {!doc?<><p role="status">{t(error?'Редактор пока недоступен.':'Загружаем версии текста…')}</p>{error&&<Button onClick={()=>setRetry(r=>r+1)}>{t('Повторить')}</Button>}<Button variant="secondary" onClick={p.onClose}>{t('Закрыть')}</Button></>:<>
 <audio ref={media} src={url||undefined} preload="metadata" onLoadedMetadata={()=>{const a=media.current;if(!a||!Number.isFinite(a.duration)||Math.abs(a.duration*1000-doc.durationMs)>2000){setAudioError(true);return}a.currentTime=Math.min(Math.max(0,seekAfter.current/1000),Math.max(0,a.duration-.01));setPosition(Math.round(a.currentTime*1000));setAudioReady(true)}} onTimeUpdate={()=>setPosition(Math.round((media.current?.currentTime??0)*1000))} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>{if(url){setAudioReady(false);setAudioError(true)}}}/>
 <LyricsStudio key={p.revisionId} title={doc.title} durationMs={doc.durationMs} source={doc.source} positionMs={position} playing={playing} audioReady={audioReady} readPositionMs={()=>Math.round((media.current?.currentTime??position/1000)*1000)} onSeek={seek} onToggle={toggle} onPause={pause} draftKey={draftKey} onClose={p.onClose}
 previewControls={<div className="lyrics-studio-actions"><Button variant="secondary" aria-pressed={role==='vocals'&&audioReady} busy={loadingAudio&&role==='vocals'} disabled={loadingAudio} onClick={()=>void prepare('vocals')}>{t('Голос артиста')}</Button><Button variant="secondary" aria-pressed={role==='instrumental'&&audioReady} busy={loadingAudio&&role==='instrumental'} disabled={loadingAudio} onClick={()=>void prepare('instrumental')}>{t('Музыка')}</Button>{audioError&&<p role="alert">{t('Не удалось загрузить дорожки')}</p>}</div>}
 onPropose={async(lines,idempotencyKey)=>{const token=p.getToken();if(!token)throw Error('auth');const res=await api.qualityPropose({generatedResultId:p.revisionId,idempotencyKey,edit:{mode:'lines',lines:lines.map(({text,startMs})=>({text,startMs}))}},token,AbortSignal.timeout(20000));if(res?.accepted!==true||!validPairId(res.proposalId))throw Error('proposal not confirmed')}}/></>}
 </div></BottomSheet>
}
