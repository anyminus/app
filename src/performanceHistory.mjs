/** @typedef {{trackId:string, startedAt:string|null}} PerformanceEntry */
const validId=value=>typeof value==='string'&&/^[0-9]{1,20}$/.test(value);
/** @param {unknown} value @returns {PerformanceEntry[]} */
export function normalizePerformanceHistory(value){
 if(!Array.isArray(value))return [];
 return value.flatMap(entry=>{
  if(validId(entry))return [{trackId:entry,startedAt:null}];
  if(!entry||typeof entry!=='object'||!validId(entry.trackId))return [];
  const ts=typeof entry.startedAt==='string'?Date.parse(entry.startedAt):NaN;
  return [{trackId:entry.trackId,startedAt:Number.isFinite(ts)?new Date(ts).toISOString():null}];
 });
}
/** @param {unknown} old @param {string} trackId @param {string} startedAt */
export function appendPerformance(old,trackId,startedAt){return normalizePerformanceHistory([{trackId,startedAt},...normalizePerformanceHistory(old)])}
/** @param {string} stamp @param {string} lang */
export function formatPerformanceTime(stamp,lang){try{return new Intl.DateTimeFormat(lang,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(stamp))}catch{return stamp}}
