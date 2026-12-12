// The server owns ranking and readiness. Fail closed if its contract changes.
const TRACK=/^\d{1,20}$/u;
const PAIR=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;
export const RADIO_EXCLUDE_LIMIT=30;
export const RADIO_DELAY_MS=3500;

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
