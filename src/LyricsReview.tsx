import {useEffect,useRef,useState} from 'react';
import {api} from './catalog';
import {reviewDecision,reviewDetail,reviewQueue} from './lyrics-review.mjs';
import {LyricsReviewView} from './interface-templates/default/LyricsReviewView';

export function LyricsReview({token}:{token:string}){
 const [list,setList]=useState<ReturnType<typeof reviewQueue>|null>(null);
 const [selected,setSelected]=useState<string|null>(null);
 const [detail,setDetail]=useState<ReturnType<typeof reviewDetail>|null>(null);
 const [audio,setAudio]=useState('');
 const [status,setStatus]=useState<'loading'|'ready'|'error'|'denied'>('loading');
 const [busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[filter,setFilter]=useState<'all'|'favorites'>('all');
 const [error,setError]=useState(false),[notice,setNotice]=useState<'publish'|'rework'|null>(null);
 const action=useRef<AbortController|null>(null),more=useRef<AbortController|null>(null);
 useEffect(()=>{
  setStatus('loading');setList(null);setSelected(null);setError(false);
  const c=new AbortController();
  void api.lyricsReviewQueue(filter,null,token,c.signal).then(value=>{if(c.signal.aborted)return;setList(reviewQueue(value));setStatus('ready')}).catch(e=>{if(!c.signal.aborted)setStatus(e?.status===403||e?.status===401?'denied':'error')});
  return()=>{c.abort();more.current?.abort();more.current=null;action.current?.abort();action.current=null};
 },[token,retry,filter]);
 useEffect(()=>{
  setDetail(null);setAudio('');setError(false);
  if(!selected)return;
  const c=new AbortController();let object='';
  void api.lyricsReviewDetail(selected,token,c.signal).then(value=>{
   const d=reviewDetail(value,selected);if(c.signal.aborted)return;
   setDetail(d);return api.lyricsReviewAudio(selected,token,c.signal)
  }).then(blob=>{if(!blob||c.signal.aborted)return;object=URL.createObjectURL(blob);setAudio(object)}).catch(()=>{if(!c.signal.aborted)setError(true)});
  return()=>{c.abort();if(object)URL.revokeObjectURL(object);action.current?.abort();action.current=null;setBusy(false)};
 },[selected,token]);
 async function next(){
  if(!list?.next||more.current)return;
  const c=new AbortController();more.current=c;
  try{
   const next=reviewQueue(await api.lyricsReviewQueue(filter,list.next,token,c.signal));
   if(!c.signal.aborted)setList(prev=>{
    if(!prev||prev.next===next.next)return prev;
    const ids=new Set(prev.items.map(x=>x.id));return {next:next.next,items:[...prev.items,...next.items.filter(x=>!ids.has(x.id))]};
   });
  }catch{if(!c.signal.aborted)setError(true)}finally{if(more.current===c)more.current=null}
 }
 async function decide(kind:'publish'|'rework',reason:string){
  if(action.current||!audio)return;
  const c=new AbortController();action.current=c;setBusy(true);setError(false);
  try{
   const cmd=reviewDecision(detail,kind,reason);
   const v=await api.lyricsReviewDecision(cmd,token,c.signal);
   if(v?.accepted!==true)throw Error('unconfirmed decision');
   if(!c.signal.aborted){setNotice(kind);setRetry(v=>v+1)}
  }catch{if(!c.signal.aborted)setError(true)}finally{if(action.current===c){setBusy(false);action.current=null}}
 }
 return <LyricsReviewView list={list} selected={selected} select={id=>{setNotice(null);setSelected(id)}} detail={detail?.id===selected?detail:null} audio={detail?.id===selected?audio:''} status={status} error={error} busy={busy} filter={filter} setFilter={v=>{setNotice(null);setFilter(v)}} reload={()=>setRetry(v=>v+1)} next={next} decide={decide} notice={notice}/>;
}
