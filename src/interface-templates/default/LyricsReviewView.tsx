import {reviewConnectionCopy,type ReviewConnection} from '../../lyricsReviewConnection';
import {useEffect,useState} from 'react';
import {t} from '../../i18n.mjs';
import {reviewIndex,type reviewDetail,type reviewQueue} from '../../lyrics-review.mjs';
import {Button,ErrorState,LoadingState} from './components/design-system';
import './styles/lyrics-review.css';
type Props={
 list:ReturnType<typeof reviewQueue>|null; selected:string|null; select:(id:string|null)=>void;
 detail:ReturnType<typeof reviewDetail>|null;audio:string;status:'loading'|'ready'|'error'|ReviewConnection;error:boolean;busy:boolean;
 filter:'all'|'favorites';setFilter:(v:'all'|'favorites')=>void;reload:()=>void;next:()=>void;
 decide:(kind:'publish'|'rework',reason:string)=>void; notice:'publish'|'rework'|null;
}
const names:Record<string,string>={pilot:'Тестовый фрагмент',needs_source:'Нет подтверждённого текста',processing:'Готовятся таймкоды',ready:'На прослушивание',rework:'На доработке',published:'Опубликовано'};
const playable=new Set(['pilot','ready','rework']);
function ReviewPlayer({item,detail,audio,busy,error,decide}:{item:NonNullable<Props['list']>['items'][number];detail:Props['detail'];audio:string;busy:boolean;error:boolean;decide:Props['decide']}){
 const [mode,setMode]=useState<'draft'|'existing'>('draft'),[time,setTime]=useState(0);
 const [heard,setHeard]=useState(false),[prompt,setPrompt]=useState<'publish'|'rework'|null>(null),[reason,setReason]=useState('');
 useEffect(()=>{setHeard(false);setPrompt(null);setReason('');setTime(0)},[detail?.version,audio]);
 const rows=detail?.[mode]??[];const at=reviewIndex(rows,time);
 return <section aria-label={t('Прослушивание')} className="settings-group am-lyrics-review__player">
  <div className="am-lyrics-review__identity"><h2>{item.title}</h2>{item.artist&&<p className="metadata">{item.artist}</p>}</div>
  {detail?.existing.length?<div className="am-lyrics-review__switch" role="group" aria-label={t('Версия таймкодов')}>
   <Button variant={mode==='draft'?'primary':'secondary'} aria-pressed={mode==='draft'} onClick={()=>setMode('draft')}>{t('Новые таймкоды')}</Button>
   <Button variant={mode==='existing'?'primary':'secondary'} aria-pressed={mode==='existing'} onClick={()=>setMode('existing')}>{t('Как в приложении')}</Button>
  </div>:null}
  {audio?<audio src={audio} controls playsInline preload="metadata" className="am-lyrics-review__audio" aria-label={t('Вокал')} onPlaying={()=>setHeard(true)} onTimeUpdate={e=>setTime(Math.floor(e.currentTarget.currentTime*1000))} onSeeked={e=>setTime(Math.floor(e.currentTarget.currentTime*1000))}/>:!error?<LoadingState>{t('Загрузка вокала…')}</LoadingState>:null}
  {detail&&<div aria-label={t('Таймкоды')} className="am-lyrics-review__lines"><p className="metadata">{rows[at-1]?.text??''}</p><p><strong>{rows[at]?.text??t('До первой строки')}</strong></p><p className="metadata">{rows[at+1]?.text??''}</p></div>}
  {item.phase==='pilot'&&<p className="metadata">{t('Тестовый фрагмент. Не заменяет таймкоды песни.')}</p>}
  {detail&&(detail.canPublish||detail.canRework)&&<div>
   {detail.canPublish&&<Button variant="primary" disabled={!heard||busy} onClick={()=>setPrompt('publish')}>{t('Опубликовать для всех')}</Button>}
   {detail.canRework&&<Button variant="secondary" disabled={!heard||busy} onClick={()=>setPrompt('rework')}>{t('Оставить на доработку')}</Button>}
   {prompt&&<section aria-label={t('Подтверждение решения')}><p>{t(prompt==='publish'?'Эта версия станет доступна всем.':'Что нужно исправить?')}</p>
    {prompt==='rework'&&<textarea value={reason} onChange={e=>setReason(e.target.value)} aria-label={t('Что нужно исправить?')} maxLength={2000}/>}
    <Button variant="primary" disabled={busy||(prompt==='rework'&&!reason.trim())} onClick={()=>decide(prompt,reason)}>{t('Подтвердить')}</Button>
    <Button variant="secondary" disabled={busy} onClick={()=>setPrompt(null)}>{t('Отмена')}</Button>
   </section>}
  </div>}
 </section>
}
export function LyricsReviewView(props:Props){
 const {list,status,filter,setFilter,select,selected,detail,audio,error,busy,reload,next,decide,notice}=props;
 const item=list?.items.find(x=>x.id===selected);
 if(status==='denied'||status==='session'||status==='unavailable')return <><ErrorState>{t(reviewConnectionCopy[status])}</ErrorState><Button variant="secondary" onClick={reload}>{t('Повторить')}</Button></>;
 if(status==='slow'||status==='offline'||status==='unreachable'||status==='checking')return <LoadingState>{t(reviewConnectionCopy[status])}</LoadingState>;
 return <section className="ds-profile am-lyrics-review">
  <p className="metadata">{t('Черновики видны только тебе. Для всех открываются после проверки.')}</p>
  {notice&&<p role="status">{t(notice==='publish'?'Версия опубликована':'Версия оставлена на доработку')}</p>}
  <div className="am-lyrics-review__switch" role="group" aria-label={t('Фильтр песен')}>
   <Button variant={filter==='all'?'primary':'secondary'} aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>{t('Все')}</Button>
   <Button variant={filter==='favorites'?'primary':'secondary'} aria-pressed={filter==='favorites'} onClick={()=>setFilter('favorites')}>{t('Любимое')}</Button>
  </div>
  {status==='loading'&&<LoadingState>{t('Загрузка…')}</LoadingState>}
  {(status==='error'||error)&&<><ErrorState>{t('Не удалось загрузить данные. При конфликте открой актуальную версию заново.')}</ErrorState><Button variant="secondary" onClick={reload}>{t('Повторить')}</Button></>}
  {item?<><Button className="am-lyrics-review__back" variant="secondary" onClick={()=>select(null)}>{t('К списку песен')}</Button><ReviewPlayer key={item.id} item={item} detail={detail} audio={audio} error={error} busy={busy} decide={decide}/></>:<>
   {list?.items.map(x=><article className="am-lyrics-review__row" key={x.id}><div className="am-lyrics-review__identity"><strong>{x.title}</strong>{x.artist&&<p className="metadata">{x.artist}</p>}<p className="metadata">{t(names[x.phase])}</p></div>{playable.has(x.phase)&&<Button className="am-lyrics-review__listen" variant="secondary" onClick={()=>select(x.id)}>{t('Послушать')}</Button>}</article>)}
   {status==='ready'&&!list?.items.length&&<p>{t('Пока нет песен на проверку')}</p>}
   {list?.next&&<Button variant="secondary" onClick={next}>{t('Показать ещё')}</Button>}
  </>}
 </section>
}
