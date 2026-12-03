import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button,DialogHeading,ErrorState} from './design-system';
import {t} from './i18n.mjs';
import './lyrics-quality-feedback.css';

export type LyricsQualityIdentity={generatedResultId:string;feedbackRequired:boolean};
type FeedbackBody={generatedResultId:string;pairOperationId:string;idempotencyKey:string;rating:number;reasons:string[];comment:string;positionMs:number|null};
type Props={quality:LyricsQualityIdentity;pairId:string;title:string;artist:string;getPosition:()=>number;getToken:()=>string|null;onLogin:()=>void;onEdit?:()=>void;send:(body:FeedbackBody,token:string,signal:AbortSignal)=>Promise<{accepted:boolean}>};
const ratings=['Непригодно для караоке','Петь неудобно','Заметные ошибки','Незначительные ошибки','Идеально'];
const reasonLabels=[['wrong_words','Неверные слова'],['missing_lines','Пропущенные строки'],['extra_lines','Лишние строки'],['text_ahead','Текст опережает музыку'],['text_behind','Текст отстаёт от музыки'],['other','Другая ошибка']];
export function LyricsQualityFeedback({quality,pairId,title,artist,getPosition,getToken,onLogin,onEdit,send}:Props){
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
 return <><button type="button" className={'text-button lyrics-quality-action'+(quality.feedbackRequired?' is-required':'')} onClick={show}>{label}</button>{open&&<BottomSheet label={label} onClose={close} onSubmit={e=>{e.preventDefault();void submit()}}>
 <DialogHeading title={label} closeLabel={t('Закрыть')} onClose={close}/><p className="metadata">{title} · {artist}</p>
 {sent?<p role="status">{t('Спасибо! Оценка принята.')}</p>:<div className="lyrics-quality-form">
 <fieldset disabled={busy}><legend>{t('Оцените качество синхронизации')}</legend>{ratings.map((name,i)=><label key={name}><input type="radio" name="lyrics-quality-rating" checked={rating===i+1} onChange={()=>{edit();setRating(i+1)}}/>{i+1} — {t(name)}</label>)}</fieldset>
 <fieldset disabled={busy}><legend>{t('Что нужно исправить?')}</legend>{reasonLabels.map(([code,name])=><label key={code}><input type="checkbox" checked={reasons.includes(code)} onChange={e=>{edit();setReasons(old=>e.target.checked?[...old,code]:old.filter(x=>x!==code))}}/>{t(name)}</label>)}</fieldset>
 <label>{t('Комментарий')}<textarea value={comment} maxLength={2000} disabled={busy} rows={2} onChange={e=>{edit();setComment(e.target.value)}}/></label>
 {position!==null&&<p className="metadata">{t('Позиция песни')}: {Math.floor(position/60000)}:{String(Math.floor(position/1000)%60).padStart(2,'0')}</p>}
 {error&&<ErrorState inline>{error}</ErrorState>}
 <Button type="submit" disabled={!rating||busy} busy={busy}>{t('Отправить оценку')}</Button></div>}
 {onEdit&&!busy&&<Button variant="secondary" onClick={()=>{close();onEdit()}}>{t('Исправить текст и таймкоды')}</Button>}
 </BottomSheet>}</>;
}
