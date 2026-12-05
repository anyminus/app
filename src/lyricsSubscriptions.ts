import type {LiveTrack} from './catalog';
// Legacy wire key/state retained to preserve old requests and server compatibility.
// This is a passive request list; no polling, playback tickets or notification delivery.
export type LyricsSubscription={track:LiveTrack;state:'waiting'|'ready'};
export type LyricsSubscriptions=Record<string,LyricsSubscription>;
