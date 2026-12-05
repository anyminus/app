/** Only a visible, fully ready notice can acknowledge an actual request.
 * @param {any} notice
 * @param {boolean} visible
 * @param {boolean|undefined} nativeActive
 */
export function foregroundOrderReceipt(notice,visible,nativeActive){
 if(!visible||nativeActive===false||notice?.state!=='ready'||!/^\d{1,20}$/.test(notice.track?.providerTrackId??'')||!Number.isSafeInteger(notice.requestedAt)||notice.requestedAt<0||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(notice.track?.pairOperationId??'')||notice.track?.lyricsFormat!=='LRC'||notice.track?.karaokeAvailable===false)return null;
 return {trackId:notice.track.providerTrackId,requestedAt:notice.requestedAt,pairOperationId:notice.track.pairOperationId};
}
