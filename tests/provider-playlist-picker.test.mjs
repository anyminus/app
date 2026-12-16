import test from 'node:test';
import assert from 'node:assert/strict';
import { getProviderPlaylist, searchProviderPlaylists } from '../src/providerPlaylistPicker.mjs';
const id = 'ym-42-10';
const title = 'Новогодние песни';
const response = (payload, status = 200) => Response.json(payload, { status });

test('search sends only explicit trimmed text; exposes candidates without tracks', async () => {
  const request = async (path, init) => {
    assert.equal(path, '/v1/playlists/provider/search');
    assert.equal(init.method, 'POST');
    assert.equal(init.cache, 'no-store');
    assert.deepEqual(JSON.parse(init.body), { query: 'новогодние' });
    return response({ playlists: [{ id, title, trackCount: 60, trackIds: ['123'] }] });
  };
  assert.deepEqual(await searchProviderPlaylists(request, ' новогодние '), { state: 'ok', playlists: [{ id, title, trackCount: 60 }] });
});

test('detail reads only the server-projected ready IDs, keeps order, and reports total music', async () => {
  const request = async (path, init) => {
    assert.equal(path, '/v1/playlists/provider/detail');
    assert.deepEqual(JSON.parse(init.body), { id });
    return response({ playlist: { id, title, trackIds: ['32', '11'], owner: 'private' }, musicCount: 58 });
  };
  assert.deepEqual(await getProviderPlaylist(request, id), { state: 'ok', playlist: { id, title, trackIds: ['32', '11'] }, musicCount: 58 });
});

test('empty ready subset is valid, but unknown/malformed match is not treated as empty', async () => {
  assert.deepEqual(await getProviderPlaylist(async () => response({ playlist: { id, title, trackIds: [] }, musicCount: 24 }), id),
    { state: 'ok', playlist: { id, title, trackIds: [] }, musicCount: 24 });
  for (const payload of [
    { playlist: { id, title, trackIds: ['123', '123'] }, musicCount: 5 },
    { playlist: { id: 'ym-11-8', title, trackIds: [] }, musicCount: 0 },
    { playlist: { id, title, trackIds: ['123'] }, musicCount: 0 },
    { playlist: { id, title, trackIds: ['not-ready-id'] }, musicCount: 5 },
  ]) assert.deepEqual(await getProviderPlaylist(async () => response(payload), id), { state: 'unknown' });
});

test('invalid input issues no request; limits, denial and errors are never replayed', async () => {
  let calls = 0;
  let status = 429;
  const request = async () => { calls++; return response({}, status); };
  assert.deepEqual(await searchProviderPlaylists(request, 'x'), { state: 'invalid' });
  assert.deepEqual(await getProviderPlaylist(request, 'https://other.invalid'), { state: 'invalid' });
  assert.equal(calls, 0);
  assert.deepEqual(await searchProviderPlaylists(request, 'yo'), { state: 'limited' });
  status = 403;
  assert.deepEqual(await getProviderPlaylist(request, id), { state: 'denied' });
  status = 503;
  assert.deepEqual(await getProviderPlaylist(request, id), { state: 'error' });
  assert.equal(calls, 3);
});


test('an omitted provider count is not presented as zero or discarded',async()=>{
  assert.deepEqual(await searchProviderPlaylists(async()=>response({playlists:[{id,title,trackCount:null}]}),'новогодние'),{state:'ok',playlists:[{id,title,trackCount:null}]});
});
