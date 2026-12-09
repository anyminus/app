import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {renderDefaultLyricsQualityFeedback} from './interface-templates/default/LyricsQualityFeedbackView';
import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState} from './design-system';
import {t} from './i18n.mjs';

export type LyricsQualityIdentity={generatedResultId:string;feedbackRequired:boolean};
type FeedbackBody={generatedResultId:string;pairOperationId:string;idempotencyKey:string;rating:number;reasons:string[];comment:string;positionMs:number|null};
type Props={quality:LyricsQualityIdentity;pairId:string;title:string;artist:string;getPosition:()=>number;getToken:()=>string|null;onLogin:()=>void;send:(body:FeedbackBody,token:string,signal:AbortSignal)=>Promise<{accepted:boolean}>};
const ratings=['Непригодно для караоке','Петь неудобно','Заметные ошибки','Незначительные ошибки','Идеально'];
const reasonLabels=[['wrong_words','Неверные слова'],['missing_lines','Пропущенные строки'],['extra_lines','Лишние строки'],['text_ahead','Текст опережает музыку'],['text_behind','Текст отстаёт от музыки'],['other','Другая ошибка']];
function useLyricsQualityFeedbackController({quality,pairId,title,artist,getPosition,getToken,onLogin,send}:Props){
 const [open,setOpen]=useState(false),[rating,setRating]=useState(0),[reasons,setReasons]=useState<string[]>([]),[comment,setComment]=useState(''),[position,setPosition]=useState<number|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false);
 const pending=useRef<FeedbackBody|null>(null),request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 function edit(){pending.current=null;setError('');setSent(false)}
 function show(){if(!getToken()){onLogin();return}if(!pending.current){const at=getPosition();setPosition(Number.isFinite(at)?Math.max(0,Math.round(at)):null)}setOpen(true)}
 async function submit(){if(request.current||rating<1||rating>5||sent)return;const token=getToken();if(!token){onLogin();return}
  const body=pending.current??{generatedResultId:quality.generatedResultId,pairOperationId:pairId,idempotencyKey:crypto.randomUUID(),rating,reasons:[...reasons],comment:comment.trim(),positionMs:position};
  pending.current=body;const c=new AbortController();request.current=c;setBusy(true);setError('');
  try{const response=await send(body,token,AbortSignal.any([c.signal,AbortSignal.timeout(20000)]));if(c.signal.aborted)return;if(response?.accepted!==true)throw Error('not_accepted');setSent(true);pending.current=null}
  catch{if(!c.signal.aborted)setError(t('Не удалось отправить оценку. Повторите попытку.'))}
  finally{if(request.current===c){request.current=null;if(!c.signal.aborted)setBusy(false)}}
 }
 function close(){if(busy)return;setOpen(false);if(sent){setRating(0);setReasons([]);setComment('');setSent(false);setError('')}}
 const label=t(quality.feedbackRequired?'Оценить синхронизацию':'Сообщить об ошибке текста');
 return {quality,show,label,open,close,sent,busy,submit,title,artist,rating,edit,setRating,reasons,setReasons,comment,setComment,position,error,ratings,reasonLabels};
}
export type LyricsQualityFeedbackViewModel=ReturnType<typeof useLyricsQualityFeedbackController>;
export function LyricsQualityFeedback(props:Parameters<typeof useLyricsQualityFeedbackController>[0]){
 const templateId=useInterfaceTemplateId();
 const model=useLyricsQualityFeedbackController(props);
 return resolveInterfaceView(templateId,{default:renderDefaultLyricsQualityFeedback})(model);
}
