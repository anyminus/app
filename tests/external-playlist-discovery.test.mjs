import test from 'node:test';
import assert from 'node:assert/strict';
import {externalRetryAfter,makeExternalCheckQueue,parseExternalCandidates,parseExternalCheck,visibleExternalPlaylists} from '../src/externalPlaylistDiscovery.mjs';

const item=id=>({id,title:'Зимние песни '+id,ticket:'some.ticket-'+id});
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('external candidates only contain deduplicated clean display metadata and opaque tickets',()=>{
 const first=item('ym-7-8');
 assert.deepEqual(parseExternalCandidates({playlists:[{...first,title:'  '+first.title+'  ',trackIds:['1'],published:true},first,{...item('bad'),ticket:'bad ticket'},{...item('bad-two'),title:'\u202eSpoof'},item('ym:7:9')]}),[first,item('ym:7:9')]);
 assert.equal(parseExternalCandidates({playlists:Array.from({length:25},(_,i)=>item('ym-'+i))}).length,20);
 assert.deepEqual(parseExternalCandidates({playlist:null}),[]);
 assert.deepEqual(parseExternalCheck({status:'music',musicCount:3,trackIds:['1']}),{status:'music',musicCount:3});
 assert.deepEqual(parseExternalCheck({status:'not_music'}),{status:'not_music'});
 assert.deepEqual(parseExternalCheck({status:'surprise'}),{status:'unconfirmed'});
 assert.deepEqual(parseExternalCheck({status:'music',musicCount:-1}),{status:'music'});
});

test('long SDK titles remain visible and verified check can supply a cover',()=>{
 const origin='https://worker.example', id='ym-7-8', coverUrl='https://avatars.yandex.net/get-music-content/123/abc/200x200';
 const artworkUrl=origin+'/demo/playlists/external/artwork/v2/new-year/'+id+'.svg';
 const row={...item(id),title:'Р'.repeat(190),artworkUrl};
 assert.deepEqual(parseExternalCandidates({playlists:[{...row,artworkUrl:origin+'/demo/playlists/external/artwork/winter/'+id+'.svg',themedArtworkUrl:artworkUrl}]},origin),[row]);
 assert.deepEqual(parseExternalCheck({status:'music',musicCount:3,coverUrl}),{status:'music',musicCount:3,coverUrl});
 assert.deepEqual(parseExternalCheck({status:'music',coverUrl:coverUrl+'?private=1'}),{status:'music'});
});
 
test('serial check queue prevents fan-out and prioritizes an explicitly clicked waiting item',async()=>{
 const signal=new AbortController().signal;
 const starts=[],updates=[],pending=[];
 const push=makeExternalCheckQueue({signal,wait:async()=>{},update:(id,v)=>updates.push([id,v.status]),inspect:value=>new Promise(resolve=>{starts.push(value.id);pending.push(resolve)})});
 push([item('a'),item('b'),item('c')]);
 push([item('c')],true);
 assert.deepEqual(starts,['a']);
 pending.shift()({status:'music'});await flush();
 assert.deepEqual(starts,['a','c']);
 pending.shift()({status:'not_music'});await flush();
 assert.deepEqual(starts,['a','c','b']);
 pending.shift()({status:'unconfirmed'});await flush();
 assert.deepEqual(updates,[['a','music'],['c','not_music'],['b','unconfirmed']]);
});

test('429 retry blocks other checks, is attempted at most once and respects active-query cancellation',async()=>{
 let release;
 const starts=[],updates=[],delays=[],controller=new AbortController();
 const push=makeExternalCheckQueue({signal:controller.signal,update:(id,v)=>updates.push([id,v.status]),inspect:async value=>{starts.push(value.id);return {retryAfter:3000}},wait:ms=>new Promise(resolve=>{delays.push(ms);release=resolve})});
 push([item('a'),item('b')]);await flush();
 assert.deepEqual(starts,['a']);assert.deepEqual(delays,[3000]);
 release();await flush();
 assert.deepEqual(starts,['a','a']);assert.deepEqual(updates,[[null,'unconfirmed']]);
 push([item('c')]);await flush();assert.deepEqual(starts,['a','a']);

 let cancelRelease;
 const secondStarts=[];
 const second=makeExternalCheckQueue({signal:controller.signal,update:()=>assert.fail('stale update'),inspect:async value=>{secondStarts.push(value.id);return {retryAfter:1000}},wait:()=>new Promise(resolve=>{cancelRelease=resolve})});
 second([item('z')]);await flush();controller.abort();cancelRelease();await flush();assert.deepEqual(secondStarts,['z']);
});

test('Retry-After supports seconds and dates; long server cooldown does not schedule other candidates',async()=>{
 assert.equal(externalRetryAfter('3'),3000);
 assert.equal(externalRetryAfter('Thu, 01 Jan 1970 00:00:20 GMT',1000),19000);
 assert.equal(externalRetryAfter(null),1500);
 assert.ok(externalRetryAfter('1000000000')>15000);
 let inspected=0,result;
 const push=makeExternalCheckQueue({signal:new AbortController().signal,wait:()=>assert.fail('outside visible retry budget'),inspect:async()=>{inspected++;return {retryAfter:30000}},update:(id,status)=>{result=[id,status]}});
 push([item('a'),item('b')]);await flush();assert.equal(inspected,1);assert.deepEqual(result,[null,{status:'unconfirmed'}]);
});

test('image URLs must be the canonical provider cover or exact worker artwork for the candidate',()=>{
 const first=item('ym-7-8');
 const worker='https://search.anyminus.example';
 const coverUrl='https://avatars.yandex.net/get-music-user-playlist/13/art/200x200';
 const artworkUrl=worker+'/demo/playlists/external/artwork/winter/ym-7-8.svg';
 const read=(cover,art)=>parseExternalCandidates({playlists:[{...first,coverUrl:cover,artworkUrl:art}]},worker)[0];
 assert.deepEqual(read(coverUrl,artworkUrl),{...first,coverUrl,artworkUrl});
 assert.deepEqual(read(coverUrl.replace('avatars.yandex.net','avatars.yandex.net.other.test'),artworkUrl.replace('ym-7-8','ym-7-9')),first);
 assert.deepEqual(read(coverUrl+'?id=private',artworkUrl.replace(worker,'https://other.example')),first);
 assert.deepEqual(read(coverUrl.replace('200x200','orig'),artworkUrl+'#fake'),first);
});

test('only positive non-music classification hides a search card',()=>{
 const rows=['pending','music','not_music','unconfirmed','pending'].map((status,i)=>({...item(String(i)),status}));
 assert.deepEqual(visibleExternalPlaylists(rows).map(row=>row.id),['0','1','3','4']);
 assert.equal(rows.length,5);
});
