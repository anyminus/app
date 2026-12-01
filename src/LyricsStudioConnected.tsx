import {useEffect,useState} from 'react';
import {Button} from './design-system';
import {t as trUi} from './i18n.mjs';
import {origin} from './catalog';
import {LyricsStudio,type Revision,type StudioLine,type StudioPatch} from './LyricsStudio';
import {applySeed,makeSeed} from './lyrics-revisions.mjs';
type Envelope={baseHash:string;durationMs:number;lines:StudioLine[];revisions:Revision[];requested:boolean};
type WireRevision={id:string;parentId:string;seed:StudioPatch[];complete:boolean;submitted:boolean};
type Props={trackId:string;pairId:string;accountId:string;getToken:()=>string|null;title:string;positionMs:number;playing:boolean;readPositionMs:()=>number;onSeek:(ms:number)=>void|Promise<void>;onToggle:()=>void|Promise<void>;onPause:()=>void;onClose:()=>void};
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function decode(value:unknown):Envelope{
 const p=value as {baseHash:string;durationMs:number;lines:StudioLine[];revisions:WireRevision[];requested:boolean};
 if(!p||!(/^[0-9a-f]{64}$/.test(p.baseHash))||!Number.isSafeInteger(p.durationMs)||p.durationMs<=0||!Array.isArray(p.lines)||!p.lines.length||p.lines.length>1000||!Array.isArray(p.revisions)||p.revisions.length>50||typeof p.requested!=='boolean')throw Error('invalid studio response');
 makeSeed(p.lines,p.lines,p.durationMs);
 const byId=new Map<string,Revision>();
 const pending=new Map<string,WireRevision>();
 for(const r of p.revisions){if(!r||!idPattern.test(r.id)||pending.has(r.id)||typeof r.complete!=='boolean'||typeof r.submitted!=='boolean'||!Array.isArray(r.seed))throw Error('invalid revision');pending.set(r.id,r);}
 while(pending.size){
  let progress=false;
  for(const [id,r] of pending){
   const parent=r.parentId==='base'?p.lines:byId.get(r.parentId)?.lines;
   if(!parent)continue;
   const lines=applySeed(parent,r.seed,p.durationMs) as StudioLine[];
   if(lines.every(l=>l.startMs!==null)!==r.complete)throw Error('invalid completeness');
   byId.set(id,{id,parentId:r.parentId,seed:r.seed,lines,submitted:r.submitted});pending.delete(id);progress=true;
  }
  if(!progress)throw Error('invalid revision ancestry');
 }
 return {...p,revisions:p.revisions.map(r=>byId.get(r.id)!)};
}
export function LyricsStudioConnected(p:Props){
 const [state,setState]=useState<Envelope|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const url=new URL('/v1/lyrics-studio',origin);url.searchParams.set('pairId',p.pairId);url.searchParams.set('trackId',p.trackId);const endpoint=url.href;
 async function call(body?:Record<string,unknown>,signal?:AbortSignal){const token=p.getToken();if(!token)throw Error('authentication required');const r=await fetch(endpoint,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:signal??AbortSignal.timeout(20000),cache:'no-store'});if(!r.ok)throw Error('studio HTTP '+r.status);return await r.json();}
 useEffect(()=>{const c=new AbortController();const timeout=window.setTimeout(()=>c.abort(),20000);let active=true;setError(false);setState(null);void call(undefined,c.signal).then(raw=>{if(active)setState(decode(raw));}).catch(()=>{if(active)setError(true);}).finally(()=>clearTimeout(timeout));return()=>{active=false;c.abort();clearTimeout(timeout)};},[endpoint,p.accountId,retry]);
 if(!state)return <section className="lyrics-studio"><Button variant="secondary" onClick={p.onClose}>{trUi('Закончить редактирование')}</Button><p role="status">{trUi(error?'Редактор пока недоступен.':'Загружаем версии текста…')}</p>{error&&<Button onClick={()=>setRetry(r=>r+1)}>{trUi('Повторить')}</Button>}</section>;
 return <LyricsStudio key={state.baseHash} title={p.title} durationMs={state.durationMs} source={state.lines} positionMs={p.positionMs} playing={p.playing} readPositionMs={p.readPositionMs} onSeek={p.onSeek} onToggle={p.onToggle} onPause={p.onPause} onClose={p.onClose} initialVersions={state.revisions} initialRequested={state.requested} draftKey={'anyminus:lyrics-draft:'+p.accountId+':'+p.pairId+':'+state.baseHash} onSave={async r=>{const res=await call({action:'save',baseHash:state.baseHash,id:r.id,parentId:r.parentId,seed:r.seed});if(!Array.isArray(res.revisions)||!res.revisions.some((v:WireRevision)=>v.id===r.id))throw Error('save not confirmed');}} onSubmit={async id=>{const res=await call({action:'submit',baseHash:state.baseHash,id});if(!Array.isArray(res.revisions)||!res.revisions.some((v:WireRevision)=>v.id===id&&v.submitted))throw Error('submission not confirmed');}} onRequest={async()=>{const res=await call({action:'request',baseHash:state.baseHash});if(res.requested!==true)throw Error('request not confirmed');}}/>;
}
