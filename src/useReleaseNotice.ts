import {useCallback,useState} from 'react';
import {publishedUpgrade,releaseHighlights} from './release-version.mjs';
/** Release notices are pushed over the shared socket. No version.json fetch or timer. */
export function useReleaseNotice(current:string,enabled=true){
 const [available,setAvailable]=useState<{version:string;highlights:string[]}|null>(null),[dismissed,setDismissed]=useState<string|null>(null);
 const receive=useCallback((message:unknown)=>{
  if(!enabled||!message||typeof message!=='object')return;
  const event=message as {v?:unknown;type?:unknown;version?:unknown;highlights?:unknown};
  if(event.v!==1||event.type!=='app.updated')return;
  const payload={schemaVersion:1,version:event.version,highlights:event.highlights};
  const next=publishedUpgrade(current,payload);if(!next)return;
  setAvailable(old=>!old||publishedUpgrade(old.version,payload)?{version:next,highlights:releaseHighlights(payload)}:old);
 },[current,enabled]);
 return {receive,version:available?.version!==dismissed?available?.version??null:null,highlights:available?.highlights??[],dismiss:()=>setDismissed(available?.version??null),reload:()=>window.location.reload()};
}
