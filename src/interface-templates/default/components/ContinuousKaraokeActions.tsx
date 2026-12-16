import {SkipForward} from 'lucide-react';
import {Switch} from './design-system';
import {t as trUi} from '../../../i18n.mjs';

type Props={enabled:boolean;onChange:(value:boolean)=>void;state:{phase:string;track?:{title:string}};message?:string|null;onNext:()=>void;onCancel:()=>void};
export function ContinuousKaraokeActions({enabled,onChange,state,message,onNext,onCancel}:Props){
 const waiting=state.phase==='next'&&state.track;
 const label=trUi('Непрерывное караоке');
 const nextLabel=trUi('Дальше');
 return <section className="karaoke-next-card" aria-label={trUi('Что спеть дальше')}>
  <div className="karaoke-next-row">
   <div className="karaoke-next-copy" role="status"><span className="metadata">{trUi('Следующая песня')}</span>{waiting&&<strong className="karaoke-next-title">{waiting.title}</strong>}</div>
   <button type="button" className="karaoke-next-trigger" aria-label={nextLabel} title={nextLabel} disabled={state.phase==='loading'} onClick={onNext}><span>{nextLabel}</span><SkipForward size={16} fill="currentColor" aria-hidden="true"/></button>
  </div>
  <label className="setting-row"><span>{label}</span><Switch role="switch" aria-label={label} checked={enabled} onChange={event=>onChange(event.target.checked)}/></label>
  {message&&<p className="metadata karaoke-next-message" role="status">{message}</p>}
  {waiting&&<button type="button" className="text-button karaoke-next-cancel" onClick={onCancel}>{trUi('Отменить автопереход')}</button>}
 </section>;
}
