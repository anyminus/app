import {useEffect,useState} from 'react';
import {api} from './catalog';
export function useProfileAvatar({photoUrl,token}:{photoUrl?:string;token?:string}){
 const [failed,setFailed]=useState(false),[fallback,setFallback]=useState<string|undefined>();
 useEffect(()=>{setFailed(false);setFallback(undefined)},[photoUrl,token]);
 useEffect(()=>{
  if(!token||(photoUrl&&!failed))return;
  const c=new AbortController();let live=true;const timer=window.setTimeout(()=>c.abort(),10000);
  void api.profileAvatar(token,c.signal).then(result=>{if(live&&!c.signal.aborted&&typeof result?.photo==='string'&&result.photo.length<=175000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(result.photo))setFallback(result.photo)}).catch(()=>{}).finally(()=>clearTimeout(timer));
  return()=>{live=false;c.abort();clearTimeout(timer)};
 },[token,photoUrl,failed]);
 const source=!failed&&photoUrl?photoUrl:fallback;
 return {source,onError:()=>{if(source===fallback)setFallback(undefined);else setFailed(true)}};
}
