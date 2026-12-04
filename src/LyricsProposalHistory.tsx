import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState,LoadingState} from './design-system';
import {t} from './i18n.mjs';
import {normalizeProposalHistory} from './lyrics-proposal-history.mjs';
type Proposal=ReturnType<typeof normalizeProposalHistory>[number];
type Props={getToken:()=>string|null;load:(before:string|null,beforeId:string|null,token:string,signal:AbortSignal)=>Promise<unknown>;onClose:()=>void;onTrack:(id:string)=>void;trackTitle:(id:string)=>string};
export function LyricsProposalHistory({getToken,load,onClose,onTrack,trackTitle}:Props){
 const [rows,setRows]=useState<Proposal[]>([]),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[more,setMore]=useState(false),[error,setError]=useState('');
 const request=useRef<AbortController|null>(null);
 async function refresh(append=false){
  if(request.current)return;const token=getToken();if(!token){setError(t('Войдите через Telegram снова'));return}
  const c=new AbortController();request.current=c;setBusy(true);setError('');const last=append?rows.at(-1):undefined;
  try{const data=normalizeProposalHistory(await load(last?.createdAt??null,last?.id??null,token,AbortSignal.any([c.signal,AbortSignal.timeout(20000)])));if(c.signal.aborted||getToken()!==token)return;
   setRows(old=>append?[...old,...data.filter(v=>!old.some(x=>x.id===v.id))]:data);setMore(data.length===50);setLoaded(true);
  }catch{if(!c.signal.aborted)setError(t('Не удалось загрузить историю исправлений.'))}
  finally{if(request.current===c){request.current=null;if(!c.signal.aborted)setBusy(false)}}
 }
 useEffect(()=>{void refresh();return()=>{request.current?.abort();request.current=null}},[]);
 const label=t('Мои исправления текстов');
 return <BottomSheet label={label} onClose={onClose}><DialogHeading title={label} closeLabel={t('Закрыть')} onClose={onClose}/>
 <div style={{maxHeight:'60dvh',overflowY:'auto',display:'grid',gap:12}}>
 {busy&&!loaded&&<LoadingState inline>{t('Загрузка…')}</LoadingState>}{error&&<ErrorState inline>{error}</ErrorState>}
 {loaded&&!rows.length&&<p className="metadata">{t('Отправленных исправлений пока нет.')}</p>}
 {rows.map(v=><div key={v.id} className="setting-row"><div><strong>{trackTitle(v.trackId)}</strong><p className="metadata">{t(v.proposalState==='pending'?'На модерации':v.proposalState==='accepted'?v.active?'Принято · активная версия':'Принято':'Отклонено')} · {new Date(v.createdAt).toLocaleDateString()}</p></div><Button variant="secondary" onClick={()=>onTrack(v.trackId)}>{t('Открыть')}</Button></div>)}
 <Button variant="secondary" disabled={busy} onClick={()=>void refresh()}>{t('Обновить')}</Button>
 {more&&<Button variant="secondary" disabled={busy} onClick={()=>void refresh(true)}>{t('Ещё исправления')}</Button>}
 </div></BottomSheet>
}
