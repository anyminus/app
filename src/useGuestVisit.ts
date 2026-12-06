import {useCallback,useEffect,useState} from 'react';
import {acceptGuestVisit,canReportGuestVisit,readGuestVisit,setGuestVisitConsent} from './guestVisit.mjs';
function local(){
 try{return window.localStorage}catch{return null}
}
function snapshot(){
 const x=local();
 return x?readGuestVisit(x):null;
}
type Report=(visitId:string,signal:AbortSignal,maySend:()=>boolean)=>Promise<{accepted?:boolean}>;
const feature=import.meta.env.VITE_GUEST_VISIT_NOTICES_ENABLED==='true';
export function useGuestVisit(settings:{mode:string;busy:boolean;authenticated:boolean;report:Report}){
 const [state,setState]=useState(snapshot),[failed,setFailed]=useState(false);
 const {mode,busy,authenticated,report}=settings;
 const setAllowed=useCallback((allow:boolean)=>{
  if(!feature)return;
  const storage=local();
  const saved=!!storage&&setGuestVisitConsent(storage,allow,()=>crypto.randomUUID());
  setFailed(!saved);
  if(saved)setState(snapshot());
 },[]);
 useEffect(()=>{
  if(!feature)return;
  const update=()=>setState(snapshot());
  window.addEventListener('storage',update);
  return()=>window.removeEventListener('storage',update);
 },[]);
 const eligible=canReportGuestVisit({feature,mode,busy,authenticated,state});
 const id=state?.visitId;
 useEffect(()=>{
  if(!eligible||!id)return;
  const c=new AbortController();
  const maySend=()=>!c.signal.aborted&&!document.hidden&&snapshot()?.visitId===id&&snapshot()?.accepted===false;
  let started=false;
  const start=()=>{
   if(started||!maySend())return;
   started=true;
   void report(id,c.signal,maySend).then(value=>{
    if(value?.accepted!==true||!maySend())return;
    const storage=local();
    if(storage&&acceptGuestVisit(storage,id))setState(snapshot());
   }).catch(()=>{});
  };
  const timer=window.setTimeout(start,250);
  document.addEventListener('visibilitychange',start);
  return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',start);c.abort()};
 },[eligible,id,report]);
 return {visible:feature&&!busy&&!authenticated&&mode!=='checking',allowed:state?.allowed===true,failed,setAllowed};
}
