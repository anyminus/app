import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyProduction,entryAssets,observePublishedBuild,announcePublishedBuild} from '../scripts/pages-smoke.mjs';
const files={'version.json':JSON.stringify({version:'0.8.8+10.1',channel:'production'}),'index.html':'<script src="./assets/index-a.js"></script><link href="./assets/index-b.css">','./assets/index-a.js':'js','./assets/index-b.css':'css'};
const local=p=>Buffer.from(files[p]);
const remote=overrides=>async p=>Buffer.from(overrides[p]??files[p]);
test('smoke verifies candidate bytes and accepts a retry of the original artifact',async()=>{
 assert.equal(await verifyProduction(local,remote({}),'10','2'),'0.8.8+10.1');
 for(const path of Object.keys(files))await assert.rejects(verifyProduction(local,remote({[path]:path==='version.json'?JSON.stringify({version:'0.8.8+9.1',channel:'production'}):'different'}),'10','1'));
 await assert.rejects(verifyProduction(local,remote({}),'11','1'));
 assert.throws(()=>entryAssets('<script src="./assets/index.js"></script>'));
});

test('publisher identity is requested only from the runtime endpoint for the release audience',async()=>{
 const {pagesPublisherToken}=await import('../scripts/pages-smoke.mjs');
 const environment={ACTIONS_ID_TOKEN_REQUEST_URL:'https://oidc.example/token?runtime=1',ACTIONS_ID_TOKEN_REQUEST_TOKEN:'redacted-fixture'};
 const token=await pagesPublisherToken(environment,async(url,init)=>{
  assert.equal(url.searchParams.get('audience'),'anyminus:production-pages-update:v1');
  assert.equal(url.searchParams.get('runtime'),'1');
  assert.equal(init.headers.authorization,'Bearer redacted-fixture');
  assert.equal(init.redirect,'error');
  return Response.json({value:'test.signed.claims'});
 });
 assert.equal(token,'test.signed.claims');
 await assert.rejects(pagesPublisherToken({},()=>{throw Error('must not fetch')}),/credentials unavailable/);
});

test('release observer accepts URL-safe Worker tickets and waits for the exact subscribed build',async()=>{
 const version='0.8.8+100.1', ticket='eyJ2IjoxLCJpZHMiOltdfQ.S9-_jX0NH2';
 let socket;
 class WorkerSocket extends EventTarget{
  constructor(url,options){
   super();socket=this;
   assert.equal(url.protocol,'wss:');
   assert.equal(url.pathname,'/demo/notifications/ws');
   assert.deepEqual(options,{protocols:['anyminus.ready.v1',ticket],headers:{origin:'https://anyminus.github.io'}});
   queueMicrotask(()=>this.frame({v:1,type:'subscribed'}));
  }
  frame(data){this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}))}
  close(){this.dispatchEvent(new Event('close'))}
 }
 const observer=await observePublishedBuild(version,{Socket:WorkerSocket,fetcher:async(url,request)=>{
  assert.equal(url.pathname,'/demo/notifications/ticket');
  assert.equal(request.headers.origin,'https://anyminus.github.io');
  assert.deepEqual(JSON.parse(request.body),{trackIds:[],appUpdates:true});
  return Response.json({ticket});
 }});
 try{
  let received=false;const wait=observer.wait().then(()=>{received=true});
  socket.frame({v:1,type:'app.updated',version:'0.8.8+99.1'});
  await new Promise(resolve=>setTimeout(resolve,150));
  assert.equal(received,false);
  socket.frame({v:1,type:'app.updated',version});
  await wait;assert.equal(received,true);
 }finally{observer.close()}
});
test('release observer rejects malformed or oversized tickets before opening a socket',async()=>{
 class NeverSocket{constructor(){assert.fail('Socket opened with invalid ticket')}}
 for(const ticket of ['a\\w.b','a.b\n','a..b','a.b.c','.b','a.','a.b=','a.'+'x'.repeat(2200)]){
  await assert.rejects(observePublishedBuild('0.8.8+100.1',{Socket:NeverSocket,fetcher:async()=>Response.json({ticket})}),/Invalid release observer ticket/);
 }
});

test('release publication reports safe Worker failure categories without leaking response data',async()=>{
 const version='0.8.8+100.1',token='t'.repeat(40);
 for(const code of ['pages_oidc_keys_unavailable','app_update_manifest_unavailable','notifications_unavailable']){
  await assert.rejects(announcePublishedBuild(version,token,async()=>Response.json({error:{code,retryable:true},detail:'secret fixture'},{status:503})),error=>error.message==='Release socket publication HTTP 503 ('+code+')');
 }
 await assert.rejects(announcePublishedBuild(version,token,async()=>Response.json({error:'secret fixture'},{status:503})),error=>error.message==='Release socket publication HTTP 503');
 await assert.rejects(announcePublishedBuild(version,token,async()=>new Response('secret fixture',{status:502})),error=>error.message==='Release socket publication HTTP 502');
 await announcePublishedBuild(version,token,async()=>Response.json({published:true,version}));
});
