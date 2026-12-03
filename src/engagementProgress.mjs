// Pure presentation calculation over account-scoped, accepted completion events.
// Not authoritative for rewards; no storage, network, or audio side effects.
// Legacy startedAt history is intentionally not accepted as a completion.
/** @param {unknown} events @param {{asOf?:string,timeZone?:string,weeklyGoal?:number}} options */
export function summarizeEngagement(events, options = {}) {
 const {asOf, timeZone="UTC", weeklyGoal=4}=options;
 const now=typeof asOf==="string"?Date.parse(asOf):NaN;
 if(!Number.isFinite(now))throw new RangeError("asOf must be a valid date");
 if(!Number.isInteger(weeklyGoal)||weeklyGoal<1||weeklyGoal>7)throw new RangeError("weeklyGoal must be 1..7");
 const format=new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit"});
 const day=(stamp)=>{const p=Object.fromEntries(format.formatToParts(stamp).map(({type,value})=>[type,value]));return Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day))/86400000};
 const today=day(now), monday=today-((new Date(today*86400000).getUTCDay()+6)%7);
 const unique=new Map(), conflicts=new Set();
 for(const e of Array.isArray(events)?events:[]){
  if(!e||e.mode!=="karaoke"||e.kind!=="complete"||typeof e.playbackId!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(e.playbackId)||typeof e.trackId!=="string"||!/^[0-9]{1,20}$/.test(e.trackId)||typeof e.completedAt!=="string"||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(e.completedAt))continue;
  const stamp=Date.parse(e.completedAt);if(!Number.isFinite(stamp)||stamp>now)continue;
  const prev=unique.get(e.playbackId);
  if(prev&&(prev.trackId!==e.trackId||prev.stamp!==stamp))conflicts.add(e.playbackId);
  else if(!prev)unique.set(e.playbackId,{trackId:e.trackId,stamp});
 }
 const records=[...unique].filter(([id])=>!conflicts.has(id)).map(([,entry])=>entry);
 const songs=new Set(records.map(e=>e.trackId)),days=new Set(records.map(e=>day(e.stamp)));
 const week=Array.from({length:7},(_,i)=>days.has(monday+i));
 const activeDays=week.filter(Boolean).length;
 const achievements=[["first-song",records.length>=1],["ten-songs",songs.size>=10],["fifty-songs",songs.size>=50],["ten-active-days",days.size>=10]].filter(([,earned])=>earned).map(([id])=>id);
 return {completedPerformances:records.length,uniqueSongs:songs.size,activeDays:days.size,week,weeklyActiveDays:activeDays,weeklyGoal,weeklyGoalReached:activeDays>=weeklyGoal,achievements};
}
