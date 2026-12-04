/** Verified audio does not by itself make a song available for singing.
 * Keep the existing readiness gate and distinguish a source failure from an unknown status.
 * @param {{state:string,lyricsFormat?:string|null,karaokeAvailable?:boolean,karaokeUnavailableReason?:string,lyricsPreparationState?:string}} job
 * @param {{providerLyricsFormat?:string|null,lyricsFormat?:string|null}} track
 * @returns {'ready'|'lyrics_pending'|'lyrics_failed'|'lyrics_review'|'lyrics_unknown'|null}
 */
export function orderReadinessPhase(job,track){
 if(job.state!=='ready')return null;
 const blocked=job.karaokeAvailable===false||job.lyricsFormat==='TEXT'||job.lyricsFormat==='NONE'||job.lyricsFormat===null||
  (track.providerLyricsFormat==='TEXT'&&job.lyricsFormat!=='LRC')||
  ((track.lyricsFormat==='TEXT'||track.lyricsFormat===null)&&job.lyricsFormat!=='LRC');
 if(!blocked)return 'ready';
 if(job.karaokeUnavailableReason==='lyrics_quality_review')return 'lyrics_review';
 if(job.karaokeUnavailableReason==='lyrics_quality_blocked'||job.lyricsPreparationState==='failed')return 'lyrics_failed';
 if(job.lyricsPreparationState==='pending'||job.karaokeUnavailableReason==='lyrics_generation_pending')return 'lyrics_pending';
 return 'lyrics_unknown';
}
