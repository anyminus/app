// Shared by the foreground notification hook and the lazily loaded song screen.
let healthy=false;
export const KARAOKE_STATUS_HINT='anyminus:karaoke-status-hint';
export function notificationSocketHealthy(){return healthy}
export function setNotificationSocketHealthy(value:boolean){healthy=value}
export function wakeKaraokeStatus(trackId:string){window.dispatchEvent(new CustomEvent(KARAOKE_STATUS_HINT,{detail:trackId}))}
