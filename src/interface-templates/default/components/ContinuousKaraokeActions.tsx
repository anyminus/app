import {SkipForward} from 'lucide-react';
import {Button,Switch} from './design-system';
import {t as trUi} from '../../../i18n.mjs';

type Props={enabled:boolean;onChange:(value:boolean)=>void;state:{phase:string;track?:{title:string}};message?:string|null;onNext:()=>void;onCancel:()=>void};
export function ContinuousKaraokeActions({enabled,onChange,state,message,onNext,onCancel}:Props){
 const waiting=state.phase==='next'&&state.track;
 const label=trUi('Непрерывное караоке');
 return <section className="settings-group" aria-label={trUi('Что спеть дальше')}>
  <label className="setting-row"><span>{label}</span><Switch role="switch" aria-label={label} checked={enabled} onChange={event=>onChange(event.target.checked)}/></label>
  {waiting&&<p role="status" className="metadata">{trUi('Далее')}: <strong>{waiting.title}</strong></p>}
  {message&&<p className="metadata" role="status">{message}</p>}
  <Button variant="secondary" disabled={state.phase==='loading'} onClick={onNext}><SkipForward size={18}/>{trUi('Далее')}</Button>
  {waiting&&<button type="button" className="text-button" onClick={onCancel}>{trUi('Отменить автопереход')}</button>}
 </section>;
}
