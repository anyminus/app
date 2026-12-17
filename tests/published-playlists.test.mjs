import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changePublishedPlaylists, changeSharedPlaylist, reorderPublishedPlaylists, fetchPublishedManagement, fetchPublishedPlaylists,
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
  assert.deepEqual(await fetchPublishedManagement(request), { status: 'ready', ...data, playlists:[{...row,visible:true}] });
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
  assert.deepEqual(await changePublishedPlaylists(request, 2, 'publish', 'local-id'), { status: 'ready', ...data, playlists:[{...row,visible:true}] });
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

test('visibility stays private; hide/show/delete have separate signed mutation payloads',async()=>{
 const id='22000000-0000-4000-8000-000000000002',calls=[];
 const managed={...row,id,visible:false};
 const body={revision:3,playlists:[managed]};
 assert.equal(parsePublishedPlaylists(body)[0].visible,undefined);
 const request=async(path,init)=>{
  assert.equal(path,'/v1/playlists/published');
  calls.push(JSON.parse(init.body));
  return response(body);
 };
 assert.equal((await changeSharedPlaylist(request,2,id,{action:'set-visibility',visible:false})).playlists[0].visible,false);
 await changeSharedPlaylist(request,3,id,{action:'set-visibility',visible:true});
 await changeSharedPlaylist(request,4,id,{action:'delete'});
 assert.deepEqual(calls,[
  {action:'set-visibility',revision:2,id,visible:false},
  {action:'set-visibility',revision:3,id,visible:true},
  {action:'delete',revision:4,id},
 ]);
});

import {collectionArtwork} from '../src/collectionArtwork.mjs';
test('collection artwork selects semantic motifs in supported title languages',()=>{
 for(const [title,theme] of [['Лучшее за 2026','best'],['Новогодние песни','winter'],['Лучшее Санкт-Петербург','city'],['Песни о любви','love'],['Русский рок','rock'],['Dance Party','party'],['Summer songs','summer'],['Ретро хиты','retro'],['Christmas','winter'],['Noël','winter']]){
  assert.equal(collectionArtwork('id',title).theme,theme,title);
 }
 assert.notEqual(collectionArtwork('id','Подарок').theme,'rock');
});
test('collection artwork is stable across render order and varies for identical titles with different IDs',()=>{
 const first=collectionArtwork('id-1','Лучшее за 2026');
 collectionArtwork('id-2','Новогоднее');
 assert.deepEqual(collectionArtwork('id-1','  ЛУЧШЕЕ   ЗА 2026 '),first);
 const variants=Array.from({length:100},(_,i)=>collectionArtwork('id-'+i,'Лучшее за 2026'));
 assert.equal(new Set(variants.map(x=>x.seed)).size,100);
 assert.ok(new Set(variants.map(x=>JSON.stringify([x.layout,x.x,x.y,x.rotation,x.rays]))).size===100);
 assert.ok(new Set(variants.map(x=>JSON.stringify([x.dark,x.base,x.accent]))).size>90);
 assert.ok(variants.every(x=>x.theme==='best'&&x.rays.length===7&&x.x>=272&&x.x<=310));
 assert.doesNotThrow(()=>collectionArtwork('id','<script>😀</script>'));
});

test('reordering sends one protected revisioned permutation and confirms the returned order', async () => {
  const a = { ...row, id:'22000000-0000-4000-8000-000000000001', visible:true };
  const b = { ...row, id:'22000000-0000-4000-8000-000000000002', visible:false };
  const ids = [b.id, a.id];
  let calls = 0;
  let mode = 'ok';
  const request = async (path, init) => {
    calls++;
    assert.equal(path, '/v1/playlists/published');
    assert.equal(init.method, 'POST');
    assert.equal(init.cache, 'no-store');
    assert.deepEqual(JSON.parse(init.body), { action:'reorder', revision:3, ids });
    if (mode === 'stale') return response({}, 409);
    if (mode === 'denied') return response({}, 403);
    if (mode === 'offline') throw new Error('offline');
    return response({ revision:4, playlists:mode === 'wrong' ? [a,b] : [b,a] });
  };
  assert.deepEqual(await reorderPublishedPlaylists(request,3,ids), { status:'ready', revision:4, playlists:[b,a] });
  mode = 'stale';
  assert.equal(await reorderPublishedPlaylists(request,3,ids), 'conflict');
  mode = 'denied';
  assert.equal(await reorderPublishedPlaylists(request,3,ids), 'denied');
  mode = 'wrong';
  await assert.rejects(reorderPublishedPlaylists(request,3,ids), /Unconfirmed/);
  mode = 'offline';
  await assert.rejects(reorderPublishedPlaylists(request,3,ids), /offline/);
  await assert.rejects(reorderPublishedPlaylists(request,3,[a.id,a.id]), /Invalid/);
  assert.equal(calls,5);
});

test('regional requests are automatic, while saved collection lookups are unfiltered',async()=>{
 const paths=[];
 const request=async path=>{paths.push(path);return response(data)};
 await fetchPublishedPlaylists(request,undefined,true);
 await fetchPublishedPlaylists(request);
 assert.match(paths[0],/^\/demo\/playlists\/public\?audience=auto(?:&hint=cis)?$/);
 assert.equal(paths[1],'/demo/playlists/public');
 const id='22000000-0000-4000-8000-000000000002';
 const result=await changeSharedPlaylist(async(_path,init)=>{
  assert.deepEqual(JSON.parse(init.body),{action:'set-audience',revision:3,id,audience:'international'});
  return response({revision:4,playlists:[{...row,id,audience:'international'}]});
 },3,id,{action:'set-audience',audience:'international'});
 assert.equal(result.playlists[0].audience,'international');
});
