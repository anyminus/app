import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {House,Pause,Play} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsLink} from '../../design-system';
import shortcutAnimation from '../../brand/home-shortcut-animation-v1.gif';
import shortcutPoster from '../../brand/home-shortcut-poster-v1.jpg';
import {t as trUi} from '../../i18n.mjs';
import {enqueueShortcutEvent,type ShortcutPlacement} from '../../analytics';
import {observeShortcutStatus} from '../../shortcutObservation.mjs';
import {HomeShortcutPrompt} from '../../HomeShortcut';
// The approved illustration is decorative; the dialog text and native button explain the action.
function HomeShortcutIllustration(){
 const [paused,setPaused]=useState(false);
 const [reducedMotion,setReducedMotion]=useState(()=>typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{
  if(typeof window.matchMedia!=='function')return;
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>setReducedMotion(preference.matches);
  update();preference.addEventListener('change',update);
  return()=>preference.removeEventListener('change',update);
 },[]);
 return <div className="home-shortcut-illustration">
  <picture>
   <img src={paused||reducedMotion?shortcutPoster:shortcutAnimation} alt="" width={358} height={358} decoding="async"/>
  </picture>
  <IconButton className="home-shortcut-motion-control" label={trUi(paused?'Продолжить анимацию':'Приостановить анимацию')} onClick={()=>setPaused(v=>!v)}>{paused?<Play size={18}/>:<Pause size={18}/>}</IconButton>
 </div>;
}
export function renderDefaultProfileHomeShortcut({visible,show,open,request,close,telemetry}:{visible:boolean;show:()=>void;open:boolean;request:()=>boolean;close:()=>void;telemetry:boolean}){if(!visible)return null;return <><SettingsLink icon={<House size={20}/>} label={trUi('Добавить на главный экран')} onClick={show}/>{open&&<HomeShortcutPrompt presentation="sheet" placement="profile" telemetry={telemetry} request={request} onDismiss={close}/>}</>}
export function renderDefaultHomeShortcutPrompt({presentation,title,add,later,close,failed}:{presentation:'inline'|'sheet';title:string;add:()=>void;later:()=>void;close:()=>void;failed:boolean}){
 const actions=<><p className="metadata">{trUi('Добавь AnyMinus на главный экран телефона, чтобы открывать его одним нажатием.')}</p>{presentation==='sheet'&&<HomeShortcutIllustration/>}<Button variant="secondary" onClick={add}>{trUi('Добавить на экран')}</Button><Button variant="secondary" onClick={later}>{trUi('Позже')}</Button>{failed&&<p role="status" className="metadata">{trUi('Не удалось открыть добавление ярлыка. Попробуй ещё раз.')}</p>}</>;
 if(presentation==='sheet')return <BottomSheet label={title} onClose={close}><h2>{title}</h2>{actions}</BottomSheet>;
 return <section className="home-shortcut-prompt" aria-label={title}><strong>{title}</strong>{actions}</section>
}
