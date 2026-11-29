import {BottomSheet,Button,IconButton} from './design-system';
import {X} from 'lucide-react';
import {t as trUi} from './i18n.mjs';

// Self-reported only: both answers currently follow the same capture path.
// Do not persist, transmit or use the answer to choose an audio route.
export function HeadphoneSurvey({onClose,onAnswer}:{onClose:()=>void;onAnswer:(headphones:boolean)=>void}){
 const question=trUi('Вы записываетесь в наушниках?');
 return <BottomSheet label={question} onClose={onClose}><div className="sheet-title"><h2>{question}</h2><IconButton label={trUi('Закрыть')} onClick={onClose}><X size={20} aria-hidden="true"/></IconButton></div><div className="ds-headphone-survey-actions"><Button variant="secondary" onClick={()=>onAnswer(true)}>{trUi('Да')}</Button><Button variant="secondary" onClick={()=>onAnswer(false)}>{trUi('Нет')}</Button></div></BottomSheet>;
}
