import test from 'node:test';
import assert from 'node:assert/strict';
import { changePublishedPlaylists, externalPublicationPhase, waitForPublishedDraft, publishProviderUntilSettled, readProviderPublication } from '../src/publishedPlaylists.mjs';

test('verified external publication sends only source ID and handles 429 without replay', async()=>{
 let calls=0;
 const request=async(_path,init)=>{
  calls++;
  assert.deepEqual(JSON.parse(init.body),{action:'publish',revision:2,playlistId:'draft',providerPlaylistId:'ym-7-8'});
  return Response.json({}, {status:429,headers:{'retry-after':'60'}});
 };
 await assert.rejects(changePublishedPlaylists(request,2,'publish','draft',undefined,'ym-7-8'),{status:429});
 await assert.rejects(changePublishedPlaylists(request,2,'publish','draft',undefined,'https://provider.test'));
 assert.equal(calls,1);
});

test('profile confirmation does not poll and observes canonical acknowledgement even without a status change',async()=>{
 const status=new Set(),confirmed=new Set();
 const subscribe=set=>listener=>{set.add(listener);return()=>set.delete(listener)};
 const account={getStatus:()=> 'saving',subscribeConfirmed:subscribe(confirmed),subscribeStatus:subscribe(status)};
 let saved=false;
 const done=waitForPublishedDraft(account,()=>saved,new AbortController().signal);
 saved=true;for(const listener of confirmed)listener();
 await done;
 assert.equal(status.size,0);
 assert.equal(confirmed.size,0);
});

test('POST phase timeout does not abort bounded independent readback',async()=>{
 const lifetime=new AbortController();
 let postCalls=0,readCalls=0;
 await assert.rejects(externalPublicationPhase(lifetime.signal,'publish',4,signal=>{
  postCalls++;
  return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
 }), /timeout/);
 assert.equal(lifetime.signal.aborted,false);
 const receipt=await externalPublicationPhase(lifetime.signal,'readback',100,async signal=>{
  readCalls++;
  assert.equal(signal.aborted,false);
  return {confirmed:true};
 });
 assert.deepEqual(receipt,{confirmed:true});
 assert.equal(postCalls,1);
 assert.equal(readCalls,1);
 assert.equal(performance.getEntriesByName('anyminus.external-publication.publish').length,1);
});

test('direct publication retries only confirmed 202 with identical body and no revision',async()=>{
 const source='ym-7-8',id='22000000-0000-4000-8000-000000000002',calls=[];
 const response=await publishProviderUntilSettled(async(path,init)=>{
  calls.push([path,JSON.parse(init.body)]);
  return calls.length===1?Response.json({publication:{status:'pending',providerPlaylistId:source}},{status:202,headers:{'retry-after':'0'}}):
   Response.json({publication:{status:'published',providerPlaylistId:source,publicId:id,musicCount:149}});
 },source,new AbortController().signal);
 assert.deepEqual(response,{status:'published',publicId:id});
 assert.deepEqual(calls,Array.from({length:2},()=>['/v1/playlists/published',{action:'publish-provider',providerPlaylistId:source}]));
});

test('direct publication does not repeat 503; receipt requires exact provider ID',async()=>{
 const source='ym-7-8',own='11000000-0000-4000-8000-000000000001',id='22000000-0000-4000-8000-000000000002';
 let writes=0,reads=0;
 const request=async(_path,init)=>{
  if(init.method==='POST'){writes++;return Response.json({}, {status:503})}
  reads++;
  return Response.json({revision:2,playlists:[{id,title:'Same',trackIds:['1']}],
   ownPublications:[{playlistId:own, publicId:id,providerPlaylistId:source}]});
 };
 await assert.rejects(publishProviderUntilSettled(request,source,new AbortController().signal));
 assert.equal(writes,1);
 assert.equal(reads,0);
 assert.equal(await readProviderPublication(request,'ym-7-9'),null);
 assert.deepEqual(await readProviderPublication(request,source),{status:'published',publicId:id});
});
