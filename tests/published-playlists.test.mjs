import test from 'node:test';
import assert from 'node:assert/strict';
import {
  contentAudienceHint, changePublishedPlaylists, changeSharedPlaylist, fetchPublishedManagement, fetchPublishedPlaylists,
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

test('moving a shared collection sends a bounded direction and revision, preserves returned order and never retries conflicts',async()=>{
 const id='22000000-0000-4000-8000-000000000002',other='22000000-0000-4000-8000-000000000003';
 const calls=[];
 const reply={revision:4,playlists:[{...row,id:other},{...row,id,visible:false}]};
 const request=async(path,init)=>{
  assert.equal(path,'/v1/playlists/published');
  assert.equal(init.method,'POST');
  calls.push(JSON.parse(init.body));
  return calls.length===1?response(reply):response({},409);
 };
 const result=await changeSharedPlaylist(request,3,id,{action:'move',direction:'down'});
 assert.deepEqual(result.playlists.map(item=>[item.id,item.visible]),[[other,true],[id,false]]);
 assert.equal(await changeSharedPlaylist(request,4,id,{action:'move',direction:'up'}),'conflict');
 await assert.rejects(()=>changeSharedPlaylist(request,4,id,{action:'move',direction:'sideways'}));
 assert.deepEqual(calls,[{action:'move',revision:3,id,direction:'down'},{action:'move',revision:4,id,direction:'up'}]);
});

test('regional home sends only a coarse hint, keeps direct collection lookup unchanged',async()=>{
 assert.equal(contentAudienceHint('Europe/Moscow',['en-US']),'cis');
 assert.equal(contentAudienceHint('Europe/Berlin',['ru']),'cis');
 assert.equal(contentAudienceHint('America/New_York',['en-US']),undefined);
 const paths=[];
 const req=async path=>{paths.push(path);return response(data)};
 await fetchPublishedPlaylists(req,undefined,'auto','cis');
 await fetchPublishedPlaylists(req,undefined,'international');
 await fetchPublishedPlaylists(req);
 assert.deepEqual(paths,['/demo/playlists/public?audience=auto&hint=cis','/demo/playlists/public?audience=international','/demo/playlists/public']);
 const id='22000000-0000-4000-8000-000000000002';
 const result=await changeSharedPlaylist(async(_path,init)=>{
  assert.deepEqual(JSON.parse(init.body),{action:'set-audience',revision:3,id,audience:'cis'});
  return response({revision:4,playlists:[{...row,id,audience:'cis'}]});
 },3,id,{action:'set-audience',audience:'cis'});
 assert.equal(result.playlists[0].audience,'cis');
});
