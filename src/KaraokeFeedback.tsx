import {karaokeFeedbackViews} from './interface-templates/registries/KaraokeFeedback';
import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {useContext,useEffect,useRef,useState} from 'react';
import {FeedbackAuthContext} from './feedbackAuth';
import {TriangleAlert,Star,Check,Plus,ChevronRight,Timer} from 'lucide-react';
import {BottomSheet,Button,ErrorState,IconButton,Switch} from './design-system';
import {t} from './i18n.mjs';
import {keepUiWords} from './titleTypography.mjs';
import {Artwork} from './components';

export type KaraokeFeedbackBody={trackId:string;pairId:string;idempotencyKey:string;rating:number;reasons:string[];comment:string;positionMs:number|null};
type Props={trackId:string;pairId:string;title:string;artist:string;getPosition:()=>number;getToken:()=>string|null;onLogin:()=>void;send:(body:KaraokeFeedbackBody,token:string,signal:AbortSignal)=>Promise<unknown>};
const ratings=['Непригодно для караоке','Петь неудобно','Заметные ошибки','Незначительные ошибки','Идеально'];
const reasonsList:readonly (readonly [string,string,string?])[]=[['wrong_words','Неверные слова'],['missing_lines','Пропущенные строки','Пропущены строки'],['extra_lines','Лишние строки'],['text_ahead','Текст опережает музыку','Текст опережает'],['text_behind','Текст отстаёт от музыки','Текст отстаёт'],['bad_audio','Проблема со звуком'],['other','Другая ошибка']];
function useKaraokeFeedbackController({trackId,pairId,title,artist,getPosition,getToken,onLogin,send}:Props){
 const requestAuth=useContext(FeedbackAuthContext);
 function requireAuth(){if(requestAuth)requestAuth(trackId);else onLogin()}
 const [open,setOpen]=useState(false),[rating,setRating]=useState(0),[reasons,setReasons]=useState<string[]>([]),[comment,setComment]=useState(''),[commentOpen,setCommentOpen]=useState(false),[position,setPosition]=useState<number|null>(null),[includePosition,setIncludePosition]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false);
 const flight=useRef<AbortController|null>(null),pending=useRef<KaraokeFeedbackBody|null>(null);
 useEffect(()=>()=>flight.current?.abort(),[]);
 const showReasons=rating>0&&rating<5;
 const label=t('Сообщить о проблеме караоке');
 function show(){if(!getToken()){requireAuth();return}const at=getPosition();if(!pending.current)setPosition(Number.isFinite(at)?Math.max(0,Math.round(at)):null);setOpen(true)}
 function edited(){pending.current=null;setError('')}
 function close(){if(busy)return;setOpen(false);if(sent){setSent(false);setRating(0);setReasons([]);setComment('');setCommentOpen(false);setIncludePosition(false)}}
 async function submit(){
  if(flight.current||rating<1||sent)return;
  const token=getToken();if(!token){setOpen(false);requireAuth();return}
  const body=pending.current??{trackId,pairId,idempotencyKey:crypto.randomUUID(),rating,reasons:showReasons?[...reasons]:[],comment:comment.trim(),positionMs:includePosition?position:null};
  pending.current=body;
  const c=new AbortController();flight.current=c;setBusy(true);setError('');
  try{
   const result=await send(body,token,AbortSignal.any([c.signal,AbortSignal.timeout(15000)])) as {accepted?:unknown;number?:unknown}|null;
   if(c.signal.aborted)return;
   if(result?.accepted!==true||typeof result.number!=='number'||!Number.isSafeInteger(result.number)||result.number<1)throw Error('unconfirmed');
   pending.current=null;setSent(true);
  }catch(cause){
   if(!c.signal.aborted){
    const status=(cause as {status?:number})?.status;
    setError(t(status===429?'Слишком много обращений. Попробуйте позже.':status===409?'Доставка не подтверждена. При необходимости напишите в бот поддержки.':'Не удалось подтвердить отправку в поддержку.'));
   }
  }finally{if(flight.current===c){flight.current=null;if(!c.signal.aborted)setBusy(false)}}
 }
 return {label,show,open,close,sent,busy,submit,title,artist,trackId,rating,setRating,edited,setReasons,reasons,showReasons,commentOpen,setCommentOpen,comment,setComment,position,includePosition,setIncludePosition,error,ratings,reasonsList};
}
export type KaraokeFeedbackViewModel=ReturnType<typeof useKaraokeFeedbackController>;
export function KaraokeFeedback(props:Parameters<typeof useKaraokeFeedbackController>[0]){
 const templateId=useInterfaceTemplateId();
 const model=useKaraokeFeedbackController(props);
 return resolveInterfaceView(templateId,karaokeFeedbackViews)(model);
}
