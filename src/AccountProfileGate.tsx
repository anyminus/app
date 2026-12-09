import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {renderDefaultAccountSyncStatus} from './interface-templates/default/AccountSyncStatusView';
import {Button} from './design-system';
import {createContext,useContext,useEffect,useState,useSyncExternalStore,type ReactNode} from 'react';
import {t as trUi} from './i18n.mjs';
import {AccountProfileStore,openAccountProfile,ProfileStorageContext,useProfileStorage,guestProfileStorage} from './profileStorage';
type GateState={ready:boolean;pending:boolean;error:boolean;retry:()=>void;logout:()=>void};
const GateContext=createContext<GateState>({ready:false,pending:false,error:false,retry:()=>{},logout:()=>{}});
export const useAccountProfileGate=()=>useContext(GateContext);
export function AccountProfileGate({token,onLogout,children}:{token:string|null;onLogout:()=>void;children:ReactNode}){
 const [attempt,setAttempt]=useState(0),[result,setResult]=useState<{token:string;store:AccountProfileStore|null;error:boolean}|null>(null);
 useEffect(()=>{
  if(!token){setResult(null);return}
  const c=new AbortController();let opened:AccountProfileStore|null=null,disposed=false;setResult(null);
  const timer=setTimeout(()=>c.abort(),20000);
  void openAccountProfile(token,c.signal).then(s=>{if(c.signal.aborted||disposed){s.dispose();return}opened=s;setResult({token,store:s,error:false})}).catch(()=>{if(!disposed)setResult({token,store:null,error:true})}).finally(()=>clearTimeout(timer));
  return()=>{disposed=true;c.abort();clearTimeout(timer);opened?.dispose()};
 },[token,attempt]);
 // Never render an old account's storage for a different token. Keep the
 // public application mounted while the verified profile is opening.
 const current=token&&result?.token===token?result:null;
 const store=current?.store??null,error=!!current?.error;
 return <GateContext.Provider value={{ready:!!store,pending:!!token&&!store&&!error,error,retry:()=>setAttempt(n=>n+1),logout:onLogout}}><ProfileStorageContext.Provider value={store??guestProfileStorage}>{children}</ProfileStorageContext.Provider></GateContext.Provider>;
}
export function AccountSyncStatus(){const templateId=useInterfaceTemplateId();const scope=useProfileStorage(),gate=useAccountProfileGate();const store=scope instanceof AccountProfileStore?scope:null;const status=useSyncExternalStore(store?store.subscribeStatus:()=>()=>{},store?store.getStatus:()=>null,store?store.getStatus:()=>null);return resolveInterfaceView(templateId,{default:renderDefaultAccountSyncStatus})({hasStore:!!store,status,gate,retry:()=>store?.retry(),resolve:(keepLocal:boolean)=>store?.resolve(keepLocal)});}
