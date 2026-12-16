export type PublishedPlaylist = { id: string; title: string; trackIds: string[]; coverUrl?: string; complete?: true; musicCount?: number };
export type PublishedRevision = number;
export type PlaylistAdminAction = 'publish' | 'unpublish';
export type PlaylistRequest = (path: string, init?: RequestInit) => Promise<Response>;
export type PublishedManagement =
  | { status: 'denied' }
  | { status: 'ready'; revision: PublishedRevision; playlists: PublishedPlaylist[]; ownPublications?: Array<{playlistId:string;publicId:string}> };

export function parsePublishedPlaylists(value: unknown): PublishedPlaylist[];
export function fetchPublishedPlaylists(request: PlaylistRequest, signal?: AbortSignal): Promise<PublishedPlaylist[]>;
export function fetchPublishedManagement(request: PlaylistRequest, signal?: AbortSignal): Promise<PublishedManagement>;
export function changePublishedPlaylists(request: PlaylistRequest, revision: PublishedRevision, action: PlaylistAdminAction, id: string, signal?: AbortSignal): Promise<'denied' | 'conflict' | 'capacity' | 'noReady' | Extract<PublishedManagement, { status: 'ready' }>>;
export function publicPlaylistUuid(id: unknown): string | null;
export function featuredPlaylistId(id: unknown): string | null;

export function personalHomePlaylists<T extends {id:string}>(items: readonly T[], ownPublications: ReadonlyArray<{playlistId:string;publicId:string}> | undefined, featured: ReadonlyArray<{id:string}>): T[];
