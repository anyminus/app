import {Bell,Check} from 'lucide-react';
import {Button} from './design-system';
import {t as trUi} from '../../../i18n.mjs';
export function LyricsRequestAction({requested,onToggle,onOpenRequests}:{requested:boolean;onToggle:()=>void;onOpenRequests:()=>void}){
 return <div className="ds-lyrics-request">{requested?<><span className="ds-lyrics-request-status" role="status"><Check size={16} aria-hidden="true"/>{trUi('Заявка сохранена')}</span><button type="button" className="ds-lyrics-request-profile" onClick={onOpenRequests}>{trUi('Все заявки на тексты — в профиле')}</button><button type="button" className="ds-lyrics-request-cancel" onClick={onToggle}>{trUi('Отменить заявку')}</button></>:<Button variant="secondary" className="lyric-subscribe" onClick={onToggle}><Bell size={18} aria-hidden="true"/>{trUi('Запросить текст')}</Button>}</div>;
}
