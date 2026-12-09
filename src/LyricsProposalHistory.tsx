import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {renderDefaultLyricsProposalHistory} from './interface-templates/default/LyricsProposalHistoryView';
import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState,LoadingState} from './design-system';
import {t} from './i18n.mjs';
import {normalizeProposalHistory} from './lyrics-proposal-history.mjs';
type Proposal=ReturnType<typeof normalizeProposalHistory>[number];
type Props={getToken:()=>string|null;load:(before:string|null,beforeId:string|null,token:string,signal:AbortSignal)=>Promise<unknown>;onClose:()=>void;onTrack:(id:string)=>void;trackTitle:(id:string)=>string};
function useLyricsProposalHistoryController({getToken,load,onClose,onTrack,trackTitle}:Props){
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
 return {label,onClose,busy,loaded,error,rows,trackTitle,onTrack,refresh,more};
}
export type LyricsProposalHistoryViewModel=ReturnType<typeof useLyricsProposalHistoryController>;
export function LyricsProposalHistory(props:Parameters<typeof useLyricsProposalHistoryController>[0]){
 const templateId=useInterfaceTemplateId();
 const model=useLyricsProposalHistoryController(props);
 return resolveInterfaceView(templateId,{default:renderDefaultLyricsProposalHistory})(model);
}
