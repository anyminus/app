import {BottomSheet,Button} from './design-system';
import {t as trUi} from '../../../i18n.mjs';
import {appleMobileDevice} from '../../../appleMobileDevice';

// A capture session requires an explicit answer. Backdrop, Escape and native
// Telegram Back must not dismiss the question or enter capture without a preset.
export function HeadphoneSurvey({onAnswer,disabled=false}:{onAnswer:(headphones:boolean)=>void;disabled?:boolean;onClose?:()=>void}){
 const question=trUi('Вы в наушниках?');
 const device=appleMobileDevice();
 const showNotice=device==='iPhone'||device==='iPad';
 return <BottomSheet label={question} onClose={()=>{}}><div className="sheet-title ds-headphone-survey-heading"><h2>{question}</h2></div>{showNotice&&<p className="ds-headphone-survey-copy">{trUi(device==='iPad'?'Не переживайте, во время записи на iPad музыка может звучать чуть хуже обычного. В готовом видео звук будет чистым и красивым. А вы — как всегда, великолепны! ❤️':'Не переживайте, во время записи на iPhone музыка может звучать чуть хуже обычного. В готовом видео звук будет чистым и красивым. А вы — как всегда, великолепны! ❤️')}</p>}<div className="ds-headphone-survey-actions"><Button variant="secondary" disabled={disabled} onClick={()=>onAnswer(true)}>{trUi('Да')}</Button><Button variant="secondary" disabled={disabled} onClick={()=>onAnswer(false)}>{trUi('Нет')}</Button></div></BottomSheet>;
}
