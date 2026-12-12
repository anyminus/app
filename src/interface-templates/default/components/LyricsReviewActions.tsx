import {useState} from 'react';
import {t} from '../../../i18n.mjs';
import {Button,ErrorState} from './design-system';

export function LyricsReviewActions({canPublish,canRework,heard,busy,error,onDecision}:{canPublish:boolean;canRework:boolean;heard:boolean;busy:boolean;error:boolean;onDecision:(action:'publish'|'rework',reason:string)=>void}){
 const [action,setAction]=useState<'publish'|'rework'|null>(null);
 const [reason,setReason]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 return <div>
  <p className="metadata">{t('Черновик')}</p>
  {canPublish&&<Button variant="primary" disabled={!heard||busy} onClick={()=>{setConfirmed(false);setAction('publish')}}>{t('Опубликовать для всех')}</Button>}
  {canRework&&<Button variant="secondary" disabled={busy} onClick={()=>setAction('rework')}>{t('Оставить на доработку')}</Button>}
  {action&&((action==='publish'&&canPublish)||(action==='rework'&&canRework))&&<section aria-label={t('Подтверждение решения')}>
   <p>{t(action==='publish'?'Эта версия станет доступна всем.':'Что нужно исправить?')}</p>
   {action==='publish'&&<label><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)} disabled={busy}/>{t('Я проверил полный черновик')}</label>}
   {action==='rework'&&<textarea value={reason} onChange={e=>setReason(e.target.value)} aria-label={t('Что нужно исправить?')} maxLength={2000}/>}
   <Button variant="primary" disabled={busy||(action==='publish'?(!heard||!confirmed):!reason.trim())} onClick={()=>onDecision(action,reason)}>{t('Подтвердить')}</Button>
   <Button variant="secondary" disabled={busy} onClick={()=>setAction(null)}>{t('Отмена')}</Button>
  </section>}
  {error&&<ErrorState>{t('Не удалось загрузить данные. При конфликте открой актуальную версию заново.')}</ErrorState>}
 </div>;
}
