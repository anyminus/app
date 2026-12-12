// The server owns ranking and readiness. Fail closed if its contract changes.
const TRACK=/^\d{1,20}$/u;
const PAIR=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;
export const RADIO_EXCLUDE_LIMIT=30;
export const RADIO_DELAY_MS=3500;
export const RADIO_PAGE_LIMIT=10;
export const isRadioCursor=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,128}$/u.test(value);

export function nextReadyTrack(items,current,visited){
 if(!Array.isArray(items))return null;
 return items.find(item=>item&&typeof item.providerTrackId==='string'&&TRACK.test(item.providerTrackId)&&item.providerTrackId!==current&&!visited.has(item.providerTrackId)&&
   typeof item.pairOperationId==='string'&&PAIR.test(item.pairOperationId)&&item.karaokeAvailable===true)||null;
}

export function radioExclusions(visited,current){
 return [...visited].filter(id=>id!==current&&typeof id==='string'&&TRACK.test(id)).slice(-RADIO_EXCLUDE_LIMIT);
}

// Deliberately independent of the derived "song ended" view, which is also
// reached by a paused seek to the end or an explicit link at the end.
export function createNaturalFinish(){
 let armed=false;
 return {
  arm(){armed=true},
  invalidate(){armed=false},
  consume(eligible){
   const natural=armed&&eligible;
   armed=false;
   return natural;
  }
 };
}

// Follow the exact ranked cursor sequence. Changing exclusions between pages
// would invalidate the server cursor; the complete client history remains local.
/** @param {{current:string,visited:Set<string>,load:(cursor:string|null)=>Promise<{items:any[],nextCursor:string|null}>,signal:AbortSignal,startCursor?:string|null,seen?:Set<string>,maxPages?:number}} options */
export async function scanReadyRadio({current,visited,load,signal,startCursor=null,seen=new Set(),maxPages=RADIO_PAGE_LIMIT}){
 const seenCursors=new Set(seen);
 let cursor=startCursor;
 for(let page=0;page<maxPages;page++){
  if(signal.aborted)throw signal.reason;
  if(cursor!==null){
   if(!isRadioCursor(cursor)||seenCursors.has(cursor))throw Error('invalid ready recommendation cursor');
   seenCursors.add(cursor);
  }
  const response=await load(cursor);
  if(signal.aborted)throw signal.reason;
  const track=nextReadyTrack(response.items,current,visited);
  if(track)return {track,nextCursor:null,seenCursors};
  const next=response.nextCursor;
  if(next===null)return {track:null,nextCursor:null,seenCursors};
  if(!isRadioCursor(next)||seenCursors.has(next)||next===cursor)throw Error('invalid ready recommendation cursor');
  cursor=next;
 }
 return {track:null,nextCursor:cursor,seenCursors};
}
