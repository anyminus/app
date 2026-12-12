// Display-only contracts. Every data read and decision is authorized by the server.
const track=/^\d{1,20}$/u;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;
const phases=['pilot','needs_source','processing','ready','rework','published'];
const strictString=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
export function isReviewId(id){return typeof id==='string'&&(uuid.test(id)||/^pilot-\d{1,20}$/u.test(id))}
/** @typedef {{id:string,trackId:string,title:string,artist:string,phase:string,favorite:boolean}} ReviewRow */
/** @param {any} value @returns {{next:string|null,items:ReviewRow[],prepareAvailable?:boolean}} */
export function reviewQueue(value){
 if(!value||!Array.isArray(value.items)||value.items.length>50||(value.next!==null&&!strictString(value.next,350)))throw Error('invalid review queue');
 const seen=new Set();
 return {next:value.next,...(value.prepareAvailable===true?{prepareAvailable:true}:{}),items:value.items.map(x=>{
  if(!x||!isReviewId(x.id)||!track.test(x.trackId)||typeof x.trackId!=='string'||!strictString(x.title,400)||typeof x.artist!=='string'||x.artist.length>400||!phases.includes(x.phase)||seen.has(x.id)||typeof x.favorite!=='boolean'||(x.phase==='pilot')!==(x.id==='pilot-'+x.trackId))throw Error('invalid review queue row');
  seen.add(x.id);return {id:x.id,trackId:x.trackId,title:x.title,artist:x.artist,phase:x.phase,favorite:x.favorite};
 })};
}
function lines(value,duration){
 if(!Array.isArray(value)||value.length>1000)throw Error('invalid review lines');
 let previous=-1;
 return value.map(x=>{
  if(!x||!strictString(x.text,10000)||!Number.isSafeInteger(x.startMs)||x.startMs<=previous||x.startMs>=duration||x.startMs<0)throw Error('invalid review line');
  previous=x.startMs;return {text:x.text,startMs:previous};
 });
}
export function reviewDetail(value,id){
 if(!value||!isReviewId(id)||value.id!==id||!Number.isSafeInteger(value.durationMs)||value.durationMs<1||value.durationMs>900000||typeof value.canPublish!=='boolean'||typeof value.canRework!=='boolean'||!Number.isSafeInteger(value.version)||value.version<0||(id.startsWith('pilot-')&&(value.canPublish||value.canRework)))throw Error('invalid review detail');
 const draft=lines(value.draft,value.durationMs),existing=lines(value.existing,value.durationMs);
 if(!draft.length)throw Error('empty review');
 return {id,durationMs:value.durationMs,draft,existing,canPublish:value.canPublish,canRework:value.canRework,version:value.version};
}
export function reviewIndex(rows,ms){
 let lo=0,hi=rows.length;
 while(lo<hi){const middle=(hi+lo)>>>1;if(rows[middle].startMs<=ms)lo=middle+1;else hi=middle}
 return lo-1;
}
export function reviewDecision(detail,action,reason=''){
 const cleaned=typeof reason==='string'?reason.trim():'';
 if(!detail||!isReviewId(detail.id)||detail.id.startsWith('pilot-')||!Number.isSafeInteger(detail.version)||detail.version<0||cleaned.length>2000||(action==='publish'?!detail.canPublish:action==='rework'?(!detail.canRework||!cleaned):true))throw Error('invalid review decision');
 return {id:detail.id,version:detail.version,action,...(action==='rework'?{reason:cleaned}:{})};
}
