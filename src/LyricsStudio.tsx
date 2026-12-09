import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {renderDefaultLyricsStudio} from './interface-templates/default/LyricsStudioView';
import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState,LoadingState} from './design-system';
import {decodeStudio,validStudioLines,studioProposal,offsetStudio,insertStudioLine,validStudioPosition,splitStudioLine,mergeStudioLines,studioLoop} from './lyrics-studio.mjs';
import {t} from './i18n.mjs';
type Line={text:string;startMs:number};
type Role='vocals'|'instrumental';
type Draft={lines:Line[];key:string|null};
type Props={revisionId:string;pairId:string;trackId:string;accountId:string;title:string;artist:string;getToken:()=>string|null;onClose:()=>void;load:(id:string,token:string,signal:AbortSignal)=>Promise<unknown>;loadMedia:(id:string,role:Role,token:string,signal:AbortSignal)=>Promise<Blob>;send:(body:{generatedResultId:string;idempotencyKey:string;edit:{mode:string;lines:Line[]}},token:string,signal:AbortSignal)=>Promise<{accepted:boolean;proposalId?:string}>};
function useLyricsStudioController({revisionId,pairId,trackId,accountId,title,artist,getToken,onClose,load,loadMedia,send}:Props){
 const [base,setBase]=useState<Line[]>([]),[lines,setLines]=useState<Line[]>([]),[duration,setDuration]=useState(0),[selected,setSelected]=useState(0),[step,setStep]=useState(100),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false),[stored,setStored]=useState(true);
 const [audioUrl,setAudioUrl]=useState(''),[mediaBusy,setMediaBusy]=useState(false),[mediaError,setMediaError]=useState(''),[role,setRole]=useState<Role>('vocals'),[rate,setRate]=useState(1),[audioReady,setAudioReady]=useState(false),[loop,setLoop]=useState<{from:number;to:number}|null>(null),[retry,setRetry]=useState(0);
 const audio=useRef<HTMLAudioElement>(null),request=useRef<AbortController|null>(null),mediaRequest=useRef<AbortController|null>(null),objectUrl=useRef(''),key=useRef<string|null>(null),undo=useRef<Line[][]>([]),redo=useRef<Line[][]>([]);
 const storageKey='anyminus:lyrics-draft-v1:'+accountId+':'+revisionId;
 function persist(value:Line[],id:string|null){try{localStorage.setItem(storageKey,JSON.stringify({lines:value,key:id}));setStored(true)}catch{setStored(false)}}
 function restore(value:Line[]){try{const d=JSON.parse(localStorage.getItem(storageKey)??'null') as Draft|null;if(d&&Array.isArray(d.lines)&&d.lines.length>0&&d.lines.length<=1000&&d.lines.every(l=>typeof l?.text==='string'&&l.text.length<=4096&&Number.isSafeInteger(l.startMs))){key.current=typeof d.key==='string'&&/^[0-9a-f-]{36}$/i.test(d.key)?d.key:null;return d.lines}}catch{setStored(false)}return value}
 useEffect(()=>{setLoading(true);setError('');const c=new AbortController();const token=getToken();if(!token){setError(t('Войдите через Telegram снова'));setLoading(false);return}
  void load(revisionId,token,AbortSignal.any([c.signal,AbortSignal.timeout(20000)])).then(raw=>{if(c.signal.aborted||getToken()!==token)return;const data=decodeStudio(raw,revisionId,pairId,trackId);setBase(data.lines);setDuration(data.durationMs);setLines(restore(data.lines))}).catch(()=>{if(!c.signal.aborted)setError(t('Не удалось открыть редактор.'))}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return()=>{c.abort();request.current?.abort();mediaRequest.current?.abort();audio.current?.pause();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current)};
 },[revisionId,pairId,trackId,accountId,retry]);
 function apply(next:Line[],history=true){if(busy||sent||next===lines)return;if(history){undo.current=[...undo.current.slice(-29),lines];redo.current=[]}key.current=null;setLoop(null);setLines(next);setSelected(i=>Math.min(i,next.length-1));persist(next,null);setError('')}
 function patch(value:Partial<Line>){apply(lines.map((l,i)=>i===selected?{...l,...value}:l))}
 function mark(n:number){if(!validStudioPosition(lines,selected,n,duration)){setError(t('Таймкод должен быть в пределах песни и соседних строк.'));return}patch({startMs:n})}
 function choose(i:number){setLoop(null);setSelected(i);const a=audio.current;if(a&&a.readyState>=1)a.currentTime=Math.max(0,Math.min(a.duration,(lines[i].startMs-500)/1000))}
 function goBack(){const next=undo.current.pop();if(next){redo.current.push(lines);apply(next,false)}}
 function goForward(){const next=redo.current.pop();if(next){undo.current.push(lines);apply(next,false)}}
 function insert(split=false){const next=split?splitStudioLine(lines,selected,duration):insertStudioLine(lines,selected,duration);if(next===lines){setError(t('Невозможно добавить строку между этими таймкодами.'));return}apply(next);setSelected(selected+1)}
 function mergeNext(){const next=mergeStudioLines(lines,selected);if(next===lines){setError(t('Проверьте текст и порядок таймкодов.'));return}apply(next)}
 function shift(n:number){const next=offsetStudio(lines,n);if(!validStudioLines(next,duration)){setError(t('Таймкод должен быть в пределах песни и соседних строк.'));return}apply(next)}
 async function preview(nextRole:Role){if(mediaRequest.current||!getToken())return;const token=getToken()!,c=new AbortController();mediaRequest.current=c;setMediaBusy(true);setMediaError('');setAudioReady(false);setLoop(null);audio.current?.pause();setAudioUrl('');if(objectUrl.current){URL.revokeObjectURL(objectUrl.current);objectUrl.current=''}
  try{const blob=await loadMedia(revisionId,nextRole,token,AbortSignal.any([c.signal,AbortSignal.timeout(90000)]));if(c.signal.aborted||getToken()!==token)return;if(!(blob instanceof Blob)||!blob.size)throw Error('empty media');if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current=URL.createObjectURL(blob);setRole(nextRole);setAudioUrl(objectUrl.current)}
  catch{if(!c.signal.aborted)setMediaError(t('Не удалось загрузить дорожку для проверки.'))}
  finally{if(mediaRequest.current===c){mediaRequest.current=null;if(!c.signal.aborted)setMediaBusy(false)}}
 }
 async function submit(){const edit=studioProposal(lines,base,duration),token=getToken();if(!edit||!token||request.current||sent)return;const c=new AbortController();request.current=c;audio.current?.pause();setLoop(null);setBusy(true);setError('');const id=key.current??crypto.randomUUID();key.current=id;persist(lines,id);
  try{const response=await send({generatedResultId:revisionId,idempotencyKey:id,edit},token,AbortSignal.any([c.signal,AbortSignal.timeout(20000)]));if(c.signal.aborted||getToken()!==token)return;if(response?.accepted!==true||typeof response.proposalId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(response.proposalId))throw Error('not accepted');setSent(true);try{localStorage.removeItem(storageKey)}catch{}}
  catch(e){if(!c.signal.aborted)setError(t(e instanceof Error&&'status' in e&&e.status===409?'Версия текста изменилась.':'Не удалось отправить правки.'))}
  finally{if(request.current===c){request.current=null;if(!c.signal.aborted)setBusy(false)}}
 }
 const valid=validStudioLines(lines,duration),changed=JSON.stringify(lines)!==JSON.stringify(base),current=lines[selected];
 function close(){if(busy)return;if(changed&&!sent&&!stored&&!window.confirm(t('Отбросить несохранённые изменения?')))return;audio.current?.pause();onClose()}
 const label=t('Исправить текст и таймкоды');
 const onMediaMetadata=()=>{const a=audio.current;if(a&&current){if(!Number.isFinite(a.duration)||Math.abs(a.duration*1000-duration)>2000){a.pause();setAudioReady(false);setMediaError(t('Не удалось загрузить дорожку для проверки.'));return}a.playbackRate=rate;a.currentTime=Math.max(0,Math.min(a.duration,(current.startMs-500)/1000));setAudioReady(true)}};
 const onMediaTime=()=>{const a=audio.current;if(loop&&a&&!a.paused&&a.currentTime*1000>=loop.to)a.currentTime=loop.from/1000};
 const onMediaError=()=>{setAudioReady(false);setMediaError(t('Не удалось загрузить дорожку для проверки.'))};
 const changeRate=(r:number)=>{setRate(r);if(audio.current)audio.current.playbackRate=r};
 const markHere=()=>{const a=audio.current;if(a&&a.readyState>=1)mark(Math.round(a.currentTime*1000))};
 const toggleLoop=()=>{if(loop){setLoop(null);return}const next=studioLoop(lines,selected,duration),a=audio.current;if(next&&a){setLoop(next);a.currentTime=next.from/1000;void a.play().catch(()=>{setLoop(null);setMediaError(t('Не удалось загрузить дорожку для проверки.'))})}};
 const canUndo=undo.current.length>0;
 const canRedo=redo.current.length>0;
 const canSubmit=changed&&!!studioProposal(lines,base,duration)&&!busy;
 return {onMediaMetadata,onMediaTime,onMediaError,changeRate,markHere,toggleLoop,canUndo,canRedo,canSubmit,label,close,sent,busy,title,artist,loading,current,stored,mediaBusy,preview,mediaError,audioUrl,audio,role,duration,setAudioReady,setMediaError,rate,setRate,loop,lines,selected,choose,patch,mark,step,setStep,audioReady,setLoop,insert,mergeNext,apply,shift,undo,redo,goBack,goForward,valid,error,changed,base,submit,setRetry};
}
export type LyricsStudioViewModel=ReturnType<typeof useLyricsStudioController>;
export function LyricsStudio(props:Parameters<typeof useLyricsStudioController>[0]){
 const templateId=useInterfaceTemplateId();
 const model=useLyricsStudioController(props);
 return resolveInterfaceView(templateId,{default:renderDefaultLyricsStudio})(model);
}
