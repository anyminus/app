import {useEffect,useRef,useState} from 'react';
import {TriangleAlert} from 'lucide-react';
import {BottomSheet,Button,DialogHeading,ErrorState,IconButton} from './design-system';
import {t} from './i18n.mjs';
import './lyrics-quality-feedback.css';

export type KaraokeFeedbackBody={trackId:string;pairId:string;idempotencyKey:string;rating:number;reasons:string[];comment:string;positionMs:number|null};
type Props={trackId:string;pairId:string;title:string;artist:string;getPosition:()=>number;getToken:()=>string|null;onLogin:()=>void;send:(body:KaraokeFeedbackBody,token:string,signal:AbortSignal)=>Promise<unknown>};
const reasonsList=[['wrong_words','Неверные слова'],['missing_lines','Пропущенные строки'],['extra_lines','Лишние строки'],['text_ahead','Текст опережает музыку'],['text_behind','Текст отстаёт от музыки'],['bad_audio','Проблема со звуком'],['other','Другая ошибка']] as const;
export function KaraokeFeedback({trackId,pairId,title,artist,getPosition,getToken,onLogin,send}:Props){
 const [open,setOpen]=useState(false),[rating,setRating]=useState(0),[reasons,setReasons]=useState<string[]>([]),[comment,setComment]=useState(''),[position,setPosition]=useState<number|null>(null),[includePosition,setIncludePosition]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[number,setNumber]=useState<number|null>(null);
 const flight=useRef<AbortController|null>(null),pending=useRef<KaraokeFeedbackBody|null>(null);
 useEffect(()=>()=>flight.current?.abort(),[]);
 const label=t('Сообщить о проблеме караоке');
 function show(){if(!getToken()){onLogin();return}const at=getPosition();if(!pending.current)setPosition(Number.isFinite(at)?Math.max(0,Math.round(at)):null);setOpen(true)}
 function edited(){pending.current=null;setError('')}
 function close(){if(busy)return;setOpen(false);if(number!==null){setNumber(null);setRating(0);setReasons([]);setComment('');setIncludePosition(false)}}
 async function submit(){
  if(flight.current||rating<1||number!==null)return;
  const token=getToken();if(!token){onLogin();return}
  const body=pending.current??{trackId,pairId,idempotencyKey:crypto.randomUUID(),rating,reasons:[...reasons],comment:comment.trim(),positionMs:includePosition?position:null};
  pending.current=body;
  const c=new AbortController();flight.current=c;setBusy(true);setError('');
  try{
   const result=await send(body,token,AbortSignal.any([c.signal,AbortSignal.timeout(15000)])) as {accepted?:unknown;number?:unknown}|null;
   if(c.signal.aborted)return;
   if(result?.accepted!==true||typeof result.number!=='number'||!Number.isSafeInteger(result.number)||result.number<1)throw Error('unconfirmed');
   pending.current=null;setNumber(result.number);
  }catch(cause){
   if(!c.signal.aborted){
    const status=(cause as {status?:number})?.status;
    setError(t(status===429?'Слишком много обращений. Попробуйте позже.':status===409?'Доставка не подтверждена. При необходимости напишите в бот поддержки.':'Не удалось подтвердить отправку в поддержку.'));
   }
  }finally{if(flight.current===c){flight.current=null;if(!c.signal.aborted)setBusy(false)}}
 }
 return <>
  <IconButton className="karaoke-report-action" label={label} onClick={show}><TriangleAlert size={20} aria-hidden="true"/></IconButton>
  {open&&<BottomSheet label={label} onClose={close} onSubmit={e=>{e.preventDefault();void submit()}}>
   <DialogHeading title={label} closeLabel={t('Закрыть')} onClose={close}/>
   <p className="metadata">{title} · {artist}</p>
   {number!==null?<p role="status">{t('Обращение отправлено в поддержку')}: #{number}</p>:<div className="lyrics-quality-form">
    <fieldset disabled={busy}><legend>{t('Оцените качество караоке')}</legend>{[5,4,3,2,1].map(n=><label key={n}><input type="radio" name="karaoke-support-rating" checked={rating===n} onChange={()=>{edited();setRating(n)}}/>{n} ★</label>)}</fieldset>
    <fieldset disabled={busy}><legend>{t('Что нужно исправить?')}</legend>{reasonsList.map(([key,name])=><label key={key}><input type="checkbox" checked={reasons.includes(key)} onChange={e=>{edited();setReasons(old=>e.target.checked?[...old,key]:old.filter(x=>x!==key))}}/>{t(name)}</label>)}</fieldset>
    <label>{t('Комментарий')}<textarea maxLength={1000} disabled={busy} rows={2} value={comment} onChange={e=>{edited();setComment(e.target.value)}}/></label>
    {position!==null&&<label className="karaoke-report-position"><input type="checkbox" disabled={busy} checked={includePosition} onChange={e=>{edited();setIncludePosition(e.target.checked)}}/>{t('Приложить позицию песни')}: {Math.floor(position/60000)}:{String(Math.floor(position/1000)%60).padStart(2,'0')}</label>}
    <p className="metadata">{t('Обращение увидят сотрудники поддержки AnyMinus в Telegram.')}</p>
    {error&&<ErrorState inline>{error}</ErrorState>}
    <Button type="submit" disabled={!rating||busy} busy={busy}>{t('Отправить в поддержку')}</Button>
   </div>}
  </BottomSheet>}
 </>;
}
