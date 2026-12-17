import {useEffect,useState} from 'react';
import {api} from './catalog';
import {subscribeKaraokeStarts} from './analytics';
import {t as trUi} from './i18n.mjs';

type Props={kind:'collection'|'karaoke';id:string;token:string;refresh?:boolean};
type Receipt={kind:Props['kind'];id:string;token:string;count:string};
// Mounted only inside the server-confirmed developer mode; no public fetch or persistent storage.
export function DeveloperUsageCount({kind,id,token,refresh=false}:Props){
 const [revision,setRevision]=useState(0);
 const [receipt,setReceipt]=useState<Receipt|null>(null);
 useEffect(()=>{
  if(kind!=='karaoke')return;
  return subscribeKaraokeStarts(trackId=>{if(trackId===id)setRevision(value=>value+1)});
 },[kind,id]);
 useEffect(()=>{
  const controller=new AbortController();
  const timer=window.setTimeout(()=>controller.abort(),6000);
  void api.developerUsageCount(kind,id,token,controller.signal).then((value:unknown)=>{
   if(controller.signal.aborted)return;
   const count=value&&typeof value==='object'&&'count' in value?value.count:null;
   setReceipt(typeof count==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(count)?{kind,id,token,count}:null);
  }).catch(()=>{if(!controller.signal.aborted)setReceipt(null)}).finally(()=>clearTimeout(timer));
  return()=>{clearTimeout(timer);controller.abort()};
 },[kind,id,token,refresh,revision]);
 const count=receipt?.id===id&&receipt.kind===kind&&receipt.token===token?receipt.count:'—';
 return <span className={'developer-usage-count '+(kind==='karaoke'?'metadata developer-karaoke-count':'')} data-usage-kind={kind}>{trUi(kind==='collection'?'Просмотров:':'Запусков караоке:')} {count}</span>;
}
