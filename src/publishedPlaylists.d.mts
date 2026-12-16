export type PublishedPlaylist = { id: string; title: string; trackIds: string[]; coverUrl?: string; complete?: true; musicCount?: number };
export type CollectionAudience='all'|'cis'|'international';
export type ContentPreference='auto'|'cis'|'international';
export type ManagedPublishedPlaylist = PublishedPlaylist & { visible: boolean; audience?: CollectionAudience };
export type SharedPlaylistMutation = { action:'delete' } | { action:'set-visibility';visible:boolean } | {action:'move';direction:'up'|'down'} | {action:'set-audience';audience:CollectionAudience};
export type PublishedRevision = number;
export type PlaylistAdminAction = 'publish' | 'unpublish';
export type PlaylistRequest = (path: string, init?: RequestInit) => Promise<Response>;
export type PublishedManagement =
  | { status: 'denied' }
  | { status: 'ready'; revision: PublishedRevision; playlists: ManagedPublishedPlaylist[]; ownPublications?: Array<{playlistId:string;publicId:string;providerPlaylistId?:string}> };

export function parsePublishedPlaylists(value: unknown): PublishedPlaylist[];
export function fetchPublishedPlaylists(request: PlaylistRequest, signal?: AbortSignal, preference?:ContentPreference, hint?:'cis'): Promise<PublishedPlaylist[]>;
export function fetchPublishedManagement(request: PlaylistRequest, signal?: AbortSignal): Promise<PublishedManagement>;
export function changePublishedPlaylists(request: PlaylistRequest, revision: PublishedRevision, action: PlaylistAdminAction, id: string, signal?: AbortSignal, providerPlaylistId?: string): Promise<'denied' | 'conflict' | 'capacity' | 'noReady' | Extract<PublishedManagement, { status: 'ready' }>>;
export function publicPlaylistUuid(id: unknown): string | null;
export function featuredPlaylistId(id: unknown): string | null;

export function personalHomePlaylists<T extends {id:string}>(items: readonly T[], ownPublications: ReadonlyArray<{playlistId:string;publicId:string}> | undefined, featured: ReadonlyArray<{id:string}>): T[];

export function externalPublicationPhase<T>(lifetime:AbortSignal,phase:'draft'|'revision'|'publish'|'readback',limitMs:number,run:(signal:AbortSignal)=>Promise<T>):Promise<T>;
export function waitForPublishedDraft(account:{getStatus:()=>string;subscribeConfirmed:(listener:()=>void)=>()=>void;subscribeStatus:(listener:()=>void)=>()=>void},confirmed:()=>boolean,signal:AbortSignal):Promise<void>;

export function publishProviderPlaylist(request:PlaylistRequest,providerPlaylistId:string,signal?:AbortSignal,existingPublicId?:string):Promise<'denied'|'limited'|'conflict'|'rejected'|{status:'pending';retryAfterMs:number}|{status:'published';publicId:string}>;
export function delayProviderPublication(ms:number,signal:AbortSignal):Promise<void>;

export function publishProviderUntilSettled(request:PlaylistRequest,providerPlaylistId:string,signal:AbortSignal,existingPublicId?:string):Promise<'denied'|'limited'|'conflict'|'rejected'|{status:'pending'}|{status:'published';publicId:string}>;
export function readProviderPublication(request:PlaylistRequest,providerPlaylistId:string,signal?:AbortSignal,existingPublicId?:string):Promise<{status:'published';publicId:string}|null>;
export function changeSharedPlaylist(request:PlaylistRequest,revision:PublishedRevision,id:string,operation:SharedPlaylistMutation,signal?:AbortSignal):Promise<'denied' | 'conflict' | Extract<PublishedManagement, {status:'ready'}>>;

export function normalizeContentPreference(value:unknown):ContentPreference;
export function contentAudienceHint(zone:unknown,languages:readonly unknown[]):'cis'|undefined;
