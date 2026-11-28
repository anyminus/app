import {useEffect,useState} from 'react';
import {useProfileStorage} from './profileStorage';
const KEY='anyminus:cover-background-coach-v1';
export function useCoverCoach(eligible:boolean){
 const storage=useProfileStorage();
 const [dismissed,setDismissed]=useState(()=>storage.getItem(KEY)==='true');
 const visible=eligible&&!dismissed;
 function dismiss(){storage.setItem(KEY,'true');setDismissed(true)}
 useEffect(()=>{if(!visible)return;storage.setItem(KEY,'true');const timeout=window.setTimeout(()=>setDismissed(true),10000);return()=>window.clearTimeout(timeout)},[visible,storage]);
 return {visible,dismiss};
}
