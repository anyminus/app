import {summarizeEngagement} from './engagementProgress.mjs';

const prefix='anyminus:local-practice-v1:';
const changed='anyminus:local-practice-changed';
const maxRecords=1500, windowMs=90*86400000;
const milestones=['first-song','ten-songs','fifty-songs','ten-active-days'];
export function practiceKey(accountId) {
 if(accountId==='guest'||(typeof accountId==='string'&&/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(accountId)))return prefix+accountId.toLowerCase();
 return null;
}
const initial=()=>({enabled:false,goal:4,events:[],earned:[]});
export function parsePractice(raw){
 try{
  const v=JSON.parse(raw);
  if(!v||v.enabled!==true)return initial();
  const events=Array.isArray(v.events)?v.events.slice(-maxRecords).filter(e=>e&&typeof e.playbackId==='string'&&/^[\w-]{1,128}$/.test(e.playbackId)&&typeof e.trackId==='string'&&/^\d{1,20}$/.test(e.trackId)&&typeof e.completedAt==='string'&&e.completedAt.length<=32&&Number.isFinite(Date.parse(e.completedAt))).map(e=>({playbackId:e.playbackId,trackId:e.trackId,completedAt:e.completedAt,mode:'karaoke',kind:'complete'})):[];
  return {enabled:true,goal:Number.isInteger(v.goal)&&v.goal>=1&&v.goal<=7?v.goal:4,events,earned:Array.isArray(v.earned)?milestones.filter(id=>v.earned.includes(id)):[]};
 }catch{return initial()}
}
export function readPractice(key){
 if(!key)return null;
 try{return localStorage.getItem(key)}catch{return null}
}
export function listenPractice(key,listener){
 if(!key)return ()=>{};
 const local=e=>{if(e.detail===key)listener()};
 const remote=e=>{if(e.key===key||e.key===null)listener()};
 window.addEventListener(changed,local);window.addEventListener('storage',remote);
 return ()=>{window.removeEventListener(changed,local);window.removeEventListener('storage',remote)};
}
function write(key,value){
 if(!key)return false;
 try{
  if(value===null)localStorage.removeItem(key);
  else localStorage.setItem(key,JSON.stringify(value));
 }catch{return false}
 try{window.dispatchEvent(new CustomEvent(changed,{detail:key}))}catch{/* the local write succeeded */}
 return true;
}
export function setPracticeEnabled(key,enabled){return write(key,enabled?{...initial(),enabled:true}:null)}
export function setPracticeGoal(key,goal){
 const old=parsePractice(readPractice(key));
 return old.enabled&&Number.isInteger(goal)&&goal>=1&&goal<=7&&write(key,{...old,goal});
}
export function practiceSummary(state,now=Date.now(),timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'){
 const events=state.events.filter(e=>Date.parse(e.completedAt)>=now-windowMs);
 const progress=summarizeEngagement(events,{asOf:new Date(now).toISOString(),timeZone,weeklyGoal:state.goal});
 return {...progress,achievements:milestones.filter(id=>state.earned.includes(id)||progress.achievements.includes(id))};
}
export function recordPractice(state,event,now=Date.now(),timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'){
 if(!state.enabled||event?.mode!=='karaoke'||event?.kind!=='complete'||!/^\d{1,20}$/.test(event.trackId)||!/^[\w-]{1,128}$/.test(event.playbackId)||typeof event.trackId!=='string'||typeof event.playbackId!=='string'||!Number.isFinite(now)||now<0)return state;
 if(state.events.some(x=>x.playbackId===event.playbackId))return state;
 const events=[...state.events.filter(e=>Date.parse(e.completedAt)>=now-windowMs&&Date.parse(e.completedAt)<=now),{playbackId:event.playbackId,trackId:event.trackId,mode:'karaoke',kind:'complete',completedAt:new Date(now).toISOString()}].slice(-maxRecords);
 const next={...state,events};
 return {...next,earned:practiceSummary(next,now,timeZone).achievements};
}
export function collectPractice(key,event){
 const state=parsePractice(readPractice(key)),next=recordPractice(state,event);
 if(next!==state)write(key,next);
}
