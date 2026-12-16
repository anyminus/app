import {trustedCover} from './externalPlaylistDiscovery.mjs';

const adminPath = '/v1/playlists/published';
const publicPath = '/demo/playlists/public';
const isId = (value) => typeof value === 'string' && value.trim().length > 0;
const isRevision = (value) => Number.isSafeInteger(value) && value >= 0;

export function parsePublishedPlaylists(value) {
  if (!Array.isArray(value?.playlists)) throw new Error('Invalid playlist list');
  const seen = new Set();
  return value.playlists.map((row) => {
    if (!isId(row?.id) || !isId(row?.title) || seen.has(row.id)
      || !Array.isArray(row.trackIds) || !row.trackIds.every(isId)) {
      throw new Error('Invalid published playlist');
    }
    seen.add(row.id);
    // Never propagate fields outside the public display contract.
    const coverUrl=trustedCover(row.coverUrl);
    const sourceBacked=row.complete===true&&Number.isSafeInteger(row.musicCount)&&row.musicCount>=row.trackIds.length&&row.musicCount<=2000;
    return { id: row.id, title: row.title, ...(sourceBacked?{complete:true,musicCount:row.musicCount}:{}), trackIds: [...new Set(row.trackIds)], ...(coverUrl?{coverUrl}:{}) };
  });
}
export async function fetchPublishedPlaylists(request, signal) {
  const response = await request(publicPath, { signal });
  if (!response.ok) throw new Error('Unavailable');
  return parsePublishedPlaylists(await response.json());
}
export async function fetchPublishedManagement(request, signal) {
  const response = await request(adminPath, { signal, cache: 'no-store' });
  if (response.status === 401 || response.status === 403) return { status: 'denied' };
  if (!response.ok) throw new Error('Unavailable');
  return parseManagement(await response.json());
}
function parseManagement(data) {
  if (!isRevision(data?.revision)) throw new Error('Invalid revision');
  const playlists = parsePublishedPlaylists(data);
  const own = data.ownPublications;
  if (own === undefined) return { status: 'ready', revision: data.revision, playlists };
  if (!Array.isArray(own) || own.length > 100) throw new Error('Invalid owned publication list');
  const publicIds = new Set(playlists.map(row => row.id)), seen = new Set(), seenPublic = new Set();
  const ownPublications = own.map(row => {
    const playlistId = publicPlaylistUuid(row?.playlistId), publicId = publicPlaylistUuid(row?.publicId);
    if (!playlistId || !publicId || !publicIds.has(publicId) || seen.has(playlistId) || seenPublic.has(publicId)) throw new Error('Invalid owned publication');
    seen.add(playlistId);
    seenPublic.add(publicId);
    return { playlistId, publicId };
  });
  return { status: 'ready', revision: data.revision, playlists, ownPublications };
}
export async function changePublishedPlaylists(request, revision, action, id, signal) {
  if (!isRevision(revision) || !isId(id) || !['publish', 'unpublish'].includes(action)) {
    throw new Error('Invalid playlist action');
  }
  const payload = { action, revision, [action === 'publish' ? 'playlistId' : 'id']: id };
  const response = await request(adminPath, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    cache: 'no-store', signal, body: JSON.stringify(payload),
  });
  if (response.status === 401 || response.status === 403) return 'denied';
  if (response.status === 422) return 'noReady';
  if (response.status === 409) {
    const data = await response.json().catch(() => null);
    return data?.error === 'playlist_capacity' || data?.code === 'playlist_capacity' ? 'capacity' : 'conflict';
  }
  if (!response.ok) throw new Error('Unavailable');
  return parseManagement(await response.json());
}

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export function publicPlaylistUuid(id) {
  return typeof id === 'string' && uuid.test(id) ? id : null;
}
export function featuredPlaylistId(id) {
  return typeof id === 'string' && id.startsWith('public-') ? publicPlaylistUuid(id.slice(7)) : null;
}

/** Hide only private rows proven to have an active public counterpart on this shelf. */
export function personalHomePlaylists(items, ownPublications, featured) {
  const featuredIds = new Set(featured.map(row => row.id));
  const sources = new Set((ownPublications ?? []).filter(link => featuredIds.has(link.publicId)).map(link => link.playlistId));
  return items.filter(row => !sources.has(row.id));
}
