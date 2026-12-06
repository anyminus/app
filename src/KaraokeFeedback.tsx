import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {TriangleAlert,Star,Check,Plus,ChevronRight,Timer} from 'lucide-react';
import {BottomSheet,Button,ErrorState,IconButton,Switch} from './design-system';
import {t} from './i18n.mjs';
import {keepUiWords} from './titleTypography.mjs';
import {Artwork} from './components';
import './lyrics-quality-feedback.css';

export type KaraokeFeedbackBody={trackId:string;pairId:string;idempotencyKey:string;rating:number;reasons:string[];comment:string;positionMs:number|null};
type Props={trackId:string;pairId:string;title:string;artist:string;getPosition:()=>number;getToken:()=>string|null;onLogin:()=>void;send:(body:KaraokeFeedbackBody,token:string,signal:AbortSignal)=>Promise<unknown>};
const ratings=['Непригодно для караоке','Петь неудобно','Заметные ошибки','Незначительные ошибки','Идеально'];
const reasonsList:readonly (readonly [string,string,string?])[]=[['wrong_words','Неверные слова'],['missing_lines','Пропущенные строки','Пропущены строки'],['extra_lines','Лишние строки'],['text_ahead','Текст опережает музыку','Текст опережает'],['text_behind','Текст отстаёт от музыки','Текст отстаёт'],['bad_audio','Проблема со звуком'],['other','Другая ошибка']];
export function KaraokeFeedback({trackId,pairId,title,artist,getPosition,getToken,onLogin,send}:Props){
 const [open,setOpen]=useState(false),[rating,setRating]=useState(0),[reasons,setReasons]=useState<string[]>([]),[comment,setComment]=useState(''),[commentOpen,setCommentOpen]=useState(false),[position,setPosition]=useState<number|null>(null),[includePosition,setIncludePosition]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false);
 const flight=useRef<AbortController|null>(null),pending=useRef<KaraokeFeedbackBody|null>(null);
 const successFooter=useRef<HTMLDivElement>(null);
 useEffect(()=>()=>flight.current?.abort(),[]);
 // React can reuse the submit button when switching to the receipt. Focus
 // explicitly after the confirmed response is committed and the busy guard clears.
 useLayoutEffect(()=>{
  if(open&&sent&&!busy)successFooter.current?.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});
 },[open,sent,busy]);
 const showReasons=rating>0&&rating<5;
 const label=t('Сообщить о проблеме караоке');
 function show(){if(!getToken()){onLogin();return}const at=getPosition();if(!pending.current)setPosition(Number.isFinite(at)?Math.max(0,Math.round(at)):null);setOpen(true)}
 function edited(){pending.current=null;setError('')}
 function close(){if(busy)return;setOpen(false);if(sent){setSent(false);setRating(0);setReasons([]);setComment('');setCommentOpen(false);setIncludePosition(false)}}
 async function submit(){
  if(flight.current||rating<1||sent)return;
  const token=getToken();if(!token){onLogin();return}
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
 return <>
  <IconButton className="karaoke-report-action" label={label} onClick={show}><TriangleAlert size={21} aria-hidden="true"/></IconButton>
  {open&&<BottomSheet label={label} onClose={close} onSubmit={e=>{e.preventDefault();void submit()}}>
   <div className="karaoke-feedback-sheet">
    <div className="ds-dialog-heading"><strong>{keepUiWords(t('Качество караоке'))}</strong></div>
    <div className="karaoke-feedback-song"><Artwork title={title} color="#7961bd" trackId={trackId}/><p className="metadata">{title} · {artist}</p></div>
    {sent?<>
     <p className="karaoke-feedback-success" role="status">{keepUiWords(t('Спасибо за обратную связь! Служба поддержки обязательно проверит информацию.'))}</p>
     <div className="karaoke-feedback-footer" ref={successFooter}><Button onClick={close}>{t('Закрыть')}</Button></div>
    </>:<>
     <div className="karaoke-feedback-scroll">
      <div className="karaoke-feedback-rating-group">
      <fieldset className="karaoke-feedback-rating" disabled={busy}><legend>{t('Оцените качество караоке')}</legend>
       <div className="karaoke-feedback-stars">{[1,2,3,4,5].map(n=><label key={n} className={rating>=n?'is-filled':''}><input type="radio" name="karaoke-support-rating" aria-label={n+' ★'} checked={rating===n} onChange={()=>{edited();setRating(n);if(n===5)setReasons([])}}/><Star size={30} strokeWidth={1.7} fill={rating>=n?'currentColor':'none'} aria-hidden="true"/></label>)}</div>
       <p className="metadata" aria-live="polite">{t(rating?ratings[rating-1]!:'Выберите оценку')}</p>
      </fieldset>
      <div className={'karaoke-feedback-reasons-wrap'+(showReasons?' is-visible':'')} aria-hidden={!showReasons}>
       <div className="karaoke-feedback-reasons-inner">
      <fieldset className="karaoke-feedback-reasons" disabled={busy||!showReasons}><legend>{t('Что нужно исправить?')}</legend>
       <div className="karaoke-feedback-chips">{reasonsList.map(([key,name,short])=><label key={key} className={reasons.includes(key)?'is-selected':''}><input type="checkbox" aria-label={t(name)} checked={reasons.includes(key)} onChange={e=>{edited();setReasons(old=>e.target.checked?[...old,key]:old.filter(x=>x!==key))}}/>{reasons.includes(key)&&<Check size={15} aria-hidden="true"/>}<span>{t(short??name)}</span></label>)}</div>
      </fieldset>
       </div>
      </div>
      </div>
      <div className="karaoke-feedback-options">
       <button type="button" className="karaoke-feedback-option" aria-expanded={commentOpen} aria-controls="karaoke-feedback-comment" disabled={busy} onClick={()=>setCommentOpen(v=>!v)}><Plus size={20} aria-hidden="true"/><span>{t('Добавить комментарий')}</span><ChevronRight size={18} aria-hidden="true" className={commentOpen?'is-expanded':''}/></button>
       <div id="karaoke-feedback-comment" hidden={!commentOpen}><textarea aria-label={t('Комментарий')} maxLength={1000} disabled={busy} rows={2} value={comment} onChange={e=>{edited();setComment(e.target.value)}}/></div>
       {position!==null&&<label className="karaoke-feedback-option karaoke-report-position"><Timer size={20} aria-hidden="true"/><span>{t('Приложить позицию песни')}</span><strong>{Math.floor(position/60000)}:{String(Math.floor(position/1000)%60).padStart(2,'0')}</strong><Switch checked={includePosition} disabled={busy} onChange={e=>{edited();setIncludePosition(e.target.checked)}}/></label>}
      </div>
      {error&&<ErrorState inline>{error}</ErrorState>}
     </div>
     <div className="karaoke-feedback-footer"><Button type="submit" disabled={!rating||busy} busy={busy}>{t('Отправить в поддержку')}</Button><p className="metadata">{keepUiWords(t('Обращение увидят сотрудники поддержки AnyMinus в Telegram.'))}</p><Button variant="secondary" disabled={busy} onClick={close}>{t('Закрыть')}</Button></div>
    </>}
   </div>
  </BottomSheet>}
 </>;
}
