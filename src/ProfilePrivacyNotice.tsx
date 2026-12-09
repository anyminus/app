import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {renderDefaultProfilePrivacyNotice} from './interface-templates/default/ProfilePrivacyNoticeView';
import {GuestVisitPreference} from './GuestVisitPreference';
import {useEffect,useState} from 'react';
import {api} from './catalog';
import {ShieldCheck,X} from 'lucide-react';
import {BottomSheet,Button,IconButton,SettingsLink} from './design-system';
import {t as trUi} from './i18n.mjs';

// Informational, not an opt-in or a claim that every metric is active.
function useProfilePrivacyNoticeController({onSupport,getToken,guestVisit}:{onSupport:()=>void;getToken?:()=>string|null;guestVisit?:{visible:boolean;allowed:boolean;failed:boolean;setAllowed:(allowed:boolean)=>void}}){
 const [open,setOpen]=useState(false),[consent,setConsent]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const token=getToken?.()??null;
 useEffect(()=>{if(!open||!token){setConsent(null);setBusy(false);setError(false);return}const c=new AbortController();setBusy(true);setError(false);setConsent(null);void api.productConsent(token,undefined,c.signal).then(x=>{if(!c.signal.aborted&&typeof x?.enabled==='boolean')setConsent(x.enabled)}).catch(()=>{if(!c.signal.aborted)setError(true)}).finally(()=>{if(!c.signal.aborted)setBusy(false)});return()=>c.abort()},[open,token]);
 async function updateConsent(){if(!token||consent===null||busy)return;setBusy(true);setError(false);try{const x=await api.productConsent(token,!consent,AbortSignal.timeout(10000));if(getToken?.()===token&&typeof x?.enabled==='boolean')setConsent(x.enabled)}catch{setError(true)}finally{setBusy(false)}}
 const title=trUi('Конфиденциальность и приглашения');
 return {title,setOpen,open,guestVisit,token,busy,error,consent,updateConsent,onSupport};
}
export type ProfilePrivacyNoticeViewModel=ReturnType<typeof useProfilePrivacyNoticeController>;
export function ProfilePrivacyNotice(props:Parameters<typeof useProfilePrivacyNoticeController>[0]){
 const templateId=useInterfaceTemplateId();
 const model=useProfilePrivacyNoticeController(props);
 return resolveInterfaceView(templateId,{default:renderDefaultProfilePrivacyNotice})(model);
}
