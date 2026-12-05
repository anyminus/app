import {BottomSheet,Button} from './design-system';
import {t as trUi} from './i18n.mjs';

// A capture session requires an explicit answer. Backdrop, Escape and native
// Telegram Back must not dismiss the question or enter capture without a preset.
export function HeadphoneSurvey({onAnswer,disabled=false}:{onAnswer:(headphones:boolean)=>void;disabled?:boolean;onClose?:()=>void}){
 const question=trUi('Вы записываетесь в наушниках?');
 return <BottomSheet label={question} onClose={()=>{}}><div className="sheet-title"><h2>{question}</h2></div><div className="ds-headphone-survey-actions"><Button variant="secondary" disabled={disabled} onClick={()=>onAnswer(true)}>{trUi('Да')}</Button><Button variant="secondary" disabled={disabled} onClick={()=>onAnswer(false)}>{trUi('Нет')}</Button></div></BottomSheet>;
}
