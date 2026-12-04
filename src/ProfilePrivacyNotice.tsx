import {useState} from 'react';
import {ShieldCheck,X} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsLink} from './design-system';
import {t as trUi} from './i18n.mjs';

// Informational, not an opt-in or a claim that every metric is active.
export function ProfilePrivacyNotice({onSupport}:{onSupport:()=>void}){
 const [open,setOpen]=useState(false);
 const title=trUi('Конфиденциальность и приглашения');
 return <><SettingsLink icon={<ShieldCheck size={20}/>} label={title} onClick={()=>setOpen(true)}/>{open&&<BottomSheet label={title} onClose={()=>setOpen(false)}><div className="sheet-title"><h2>{title}</h2><IconButton label={trUi('Закрыть')} onClick={()=>setOpen(false)}><X/></IconButton></div><strong>{trUi('Как учитываются приглашения')}</strong><p className="metadata">{trUi("При использовании ссылки с кодом приглашения AnyMinus может учитывать отправку, переходы, входы через Telegram, исполнение караоке и создание записи аккаунта. Это помогает понять, как находят приложение.")}</p><p className="metadata">{trUi("Для учёта используются идентификаторы Telegram или записи аккаунта и код приглашения. Содержимое чатов, контакты и записи голоса или видео не собираются для этой статистики.")}</p><p className="metadata">{trUi("Связанные с аккаунтом записи хранятся до 60 дней; изолированные резервные копии — ещё до 30 дней. Обезличенные месячные итоги — до 12 месяцев.")}</p><p className="metadata">{trUi("Запросить удаление связанных записей можно через поддержку. Обычная ссылка без кода не содержит реферального идентификатора. Добровольная статистика рекламного сайта настраивается отдельно на самом сайте.")}</p><Button variant="secondary" onClick={()=>{setOpen(false);onSupport()}}>{trUi('Написать в поддержку')}</Button></BottomSheet>}</>;
}
