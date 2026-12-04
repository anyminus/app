/** Keep completed requests in the list while dismissing only the selected notifications.
 * Match the request timestamp, so a newer request for the same track is never swallowed.
 * @template {{state:string,requestedAt:number,seen?:boolean}} T
 * @param {Record<string,T>} entries
 * @param {ReadonlyArray<{track:{providerTrackId:string},requestedAt:number}>} notices
 * @returns {Record<string,T>}
 */
export function markReadyNoticesRead(entries,notices){
 let next=entries;
 for(const n of notices){
  const id=n.track.providerTrackId,current=next[id];
  if(current?.state==='ready'&&current.requestedAt===n.requestedAt&&!current.seen){
   if(next===entries)next={...entries};
   next[id]={...current,seen:true};
  }
 }
 return next;
}
