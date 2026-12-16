import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changePublishedPlaylists, fetchPublishedManagement, fetchPublishedPlaylists,
  parsePublishedPlaylists, featuredPlaylistId, publicPlaylistUuid, personalHomePlaylists,
} from '../src/publishedPlaylists.mjs';

const row = { id: 'public-id', title: 'Новогодние песни', trackIds: ['12', '34'] };
const data = { revision: 3, playlists: [row] };
const response = (body, status = 200) => Response.json(body, { status });

test('public endpoint projects only display fields and keeps first track order', async () => {
  const request = async (path, init) => {
    assert.equal(path, '/demo/playlists/public');
    assert.equal(init?.method, undefined);
    assert.equal(init?.headers, undefined);
    return response({ playlists: [{ ...row, trackIds: ['12', '34', '12'], ownerId: 'private', secret: 'private' }] });
  };
  assert.deepEqual(await fetchPublishedPlaylists(request), [row]);
});

test('rejects invalid and duplicate published rows', () => {
  assert.throws(() => parsePublishedPlaylists({ playlists: [row, row] }));
  assert.throws(() => parsePublishedPlaylists({ playlists: [{ ...row, trackIds: [null] }] }));
  assert.throws(() => parsePublishedPlaylists({ playlists: [{ ...row, title: '  ' }] }));
  assert.throws(() => parsePublishedPlaylists({}));
});

test('protected GET keeps revision opaque to caller and does not cache', async () => {
  const request = async (path, init) => {
    assert.equal(path, '/v1/playlists/published');
    assert.equal(init.cache, 'no-store');
    return response(data);
  };
  assert.deepEqual(await fetchPublishedManagement(request), { status: 'ready', ...data });
  assert.deepEqual(await fetchPublishedManagement(async () => response({}, 403)), { status: 'denied' });
  await assert.rejects(() => fetchPublishedManagement(async () => response({ ...data, revision: -1 })));
});

test('publishing sends only the local playlist id and provided revision', async () => {
  const request = async (path, init) => {
    assert.equal(path, '/v1/playlists/published');
    assert.equal(init.method, 'POST');
    assert.equal(init.cache, 'no-store');
    assert.deepEqual(JSON.parse(init.body), { action: 'publish', revision: 2, playlistId: 'local-id' });
    return response(data);
  };
  assert.deepEqual(await changePublishedPlaylists(request, 2, 'publish', 'local-id'), { status: 'ready', ...data });
});

test('unpublishing sends only the public id; conflicts are never replayed', async () => {
  let calls = 0;
  const request = async (_path, init) => {
    calls++;
    assert.deepEqual(JSON.parse(init.body), { action: 'unpublish', revision: 3, id: 'public-id' });
    return response({}, 409);
  };
  assert.equal(await changePublishedPlaylists(request, 3, 'unpublish', 'public-id'), 'conflict');
  assert.equal(calls, 1);
});

test('denied POST and failed network leave no automatic resend', async () => {
  let calls = 0;
  const request = async () => {
    calls++;
    return response({}, 401);
  };
  assert.equal(await changePublishedPlaylists(request, 3, 'unpublish', 'public-id'), 'denied');
  await assert.rejects(() => changePublishedPlaylists(async () => {
    calls++;
    throw new Error('network');
  }, 3, 'unpublish', 'public-id'));
  assert.equal(calls, 2);
});

test('featured IDs are parsed only within their namespace', () => {
  const id = '11111111-2222-4333-8444-555555555555';
  assert.equal(publicPlaylistUuid(id), id);
  assert.equal(featuredPlaylistId('public-' + id), id);
  assert.equal(featuredPlaylistId(id), null);
  assert.equal(featuredPlaylistId('public-ym-77-4'), null);
});
test('capacity and absence of ready songs are not revision conflicts', async () => {
  const request = async () => response({error:'playlist_capacity'}, 409);
  assert.equal(await changePublishedPlaylists(request, 3, 'publish', 'local-id'), 'capacity');
  assert.equal(await changePublishedPlaylists(async () => response({}, 422), 3, 'publish', 'local-id'), 'noReady');
});

test('personal home deduplicates by mapped IDs only when the public row is present', () => {
  const privateRows = [{id:'local-a', name:'same'}, {id:'local-b', name:'same'}];
  const featured = [{id:'public-a', title:'renamed'}];
  const links = [{playlistId:'local-a', publicId:'public-a'}, {playlistId:'local-b', publicId:'removed'}];
  assert.deepEqual(personalHomePlaylists(privateRows, links, featured), [privateRows[1]]);
  assert.deepEqual(personalHomePlaylists(privateRows, undefined, featured), privateRows);
  assert.deepEqual(personalHomePlaylists(privateRows, links, []), privateRows);
  assert.equal(privateRows.length, 2);
});
