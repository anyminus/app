const searchPath = '/v1/playlists/provider/search';
const detailPath = '/v1/playlists/provider/detail';
const providerId = /^ym-\d{1,20}-\d{1,20}$/;
const trackId = /^\d{1,20}$/;
const title = (x) => typeof x === 'string' && x.length <= 200 && !!x.trim() && !/[\p{Cc}\p{Cf}]/u.test(x);
const count = (x) => Number.isSafeInteger(x) && x >= 0;

export async function searchProviderPlaylists(request, query, signal) {
  const clean = typeof query === 'string' ? query.trim() : '';
  if (clean.length < 2 || clean.length > 160) return { state: 'invalid' };
  const result = await post(request, searchPath, { query: clean }, signal);
  if (result.state !== 'ok') return result;
  const rows = result.data?.playlists;
  if (!Array.isArray(rows) || rows.length > 100) return { state: 'unknown' };
  const seen = new Set();
  for (const row of rows) {
    if (typeof row?.id !== 'string' || !providerId.test(row.id) || !title(row.title) || (row.trackCount !== null && !count(row.trackCount)) || seen.has(row.id)) return { state: 'unknown' };
    seen.add(row.id);
  }
  return { state: 'ok', playlists: rows.map(row => ({ id: row.id, title: row.title, trackCount: row.trackCount })) };
}

export async function getProviderPlaylist(request, id, signal) {
  if (typeof id !== 'string' || !providerId.test(id)) return { state: 'invalid' };
  const result = await post(request, detailPath, { id }, signal);
  if (result.state !== 'ok') return result;
  const { playlist: row, musicCount } = result.data ?? {};
  const ids = row?.trackIds;
  if (row?.id !== id || !title(row.title) || !count(musicCount) || !Array.isArray(ids)
    || ids.length > 1000 || ids.length > musicCount || !ids.every(x => typeof x === 'string' && trackId.test(x))
    || new Set(ids).size !== ids.length) return { state: 'unknown' };
  return { state: 'ok', playlist: { id, title: row.title, trackIds: [...ids] }, musicCount };
}

async function post(request, path, body, signal) {
  try {
    const response = await request(path, { method: 'POST', cache: 'no-store', signal,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (response.status === 401 || response.status === 403) return { state: 'denied' };
    if (response.status === 429) return { state: 'limited' };
    if (response.status === 404 || response.status === 422) return { state: 'unknown' };
    if (!response.ok) return { state: 'error' };
    return { state: 'ok', data: await response.json() };
  } catch {
    return { state: 'error' };
  }
}
