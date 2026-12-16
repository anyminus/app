import type { PlaylistRequest } from './publishedPlaylists.mjs';
export type ProviderPreview = { id: string; title: string; trackCount: number | null };
export type ProviderDraft = { title: string; trackIds: string[] };
export type ProviderFailure = { state: 'denied' | 'limited' | 'unknown' | 'error' | 'invalid' };
export function searchProviderPlaylists(request: PlaylistRequest, query: string, signal?: AbortSignal): Promise<ProviderFailure | { state:'ok'; playlists: ProviderPreview[] }>;
export function getProviderPlaylist(request: PlaylistRequest, id: string, signal?: AbortSignal): Promise<ProviderFailure | { state:'ok'; playlist: ProviderDraft & {id:string}; musicCount:number }>;
