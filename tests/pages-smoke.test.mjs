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

test('publication smoke reports only allowlisted error categories',async()=>{
 const version='0.8.8+100.1', token='mock-credential-never-print-0123456789';
 for(const [status,code,expected] of [
  [503,'pages_oidc_keys_unavailable','Release socket publication HTTP 503 (pages_oidc_keys_unavailable)'],
  [503,'app_update_manifest_invalid','Release socket publication HTTP 503 (app_update_manifest_invalid)'],
  [401,token,'Release socket publication HTTP 401'],
 ]){
  await assert.rejects(announcePublishedBuild(version,token,async()=>Response.json({error:{code},debug:token},{status})),
   error=>error.message===expected);
 }
 await assert.rejects(announcePublishedBuild(version,token,async()=>new Response(token,{status:503})),
  {message:'Release socket publication HTTP 503'});
 await announcePublishedBuild(version,token,async()=>Response.json({published:true,version}));
});

test('Cloudflare smoke binds live production to the exact source SHA and checks both entry types',async()=>{
 const {verifyCloudflare,fetchPublishedFile}=await import('../scripts/pages-smoke.mjs');
 const sha='a'.repeat(40),version='0.9.3',manifest={schemaVersion:1,version,channel:'production',originBuild:sha};
 const html='<script src="./assets/index-a.js"></script><link href="./assets/index-b.css">';
 const fixtures={'version.json':JSON.stringify(manifest),'index.html':html,'./assets/index-a.js':'export {};','./assets/index-b.css':'body {}'};
 const types={'version.json':'application/json','index.html':'text/html','./assets/index-a.js':'text/javascript','./assets/index-b.css':'text/css'};
 const remote=(overrides={},media={},statuses={})=>path=>fetchPublishedFile('cloudflare-pages',path,'test',async(url,init)=>{
  assert.equal(url.origin,'https://anyminus.pages.dev');assert.equal(url.searchParams.get('_build'),'test');
  assert.equal(url.pathname,path==='index.html'?'/':new URL(path,'https://anyminus.pages.dev/').pathname);
  assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');
  assert.equal(init.headers['Cache-Control'],'no-cache');
  return new Response(overrides[path]??fixtures[path],{status:statuses[path]??200,headers:{'content-type':media[path]??types[path]}});
 });
 const receipt=await verifyCloudflare(remote(),sha,version);
 assert.equal(receipt.sha,sha);assert.equal(receipt.version,version);assert.equal(receipt.mode,'origin-build-and-live-assets');
 assert.deepEqual(receipt.assets.map(a=>a.path),['./assets/index-a.js','./assets/index-b.css']);
 assert.ok(receipt.assets.every(a=>/^[a-f0-9]{64}$/.test(a.sha256)));
 for(const patch of [{originBuild:'b'.repeat(40)},{originBuild:undefined},{version:'0.9.2'},{channel:'experimental'},{schemaVersion:2}]){
  await assert.rejects(verifyCloudflare(remote({'version.json':JSON.stringify({...manifest,...patch})}),sha,version),/Expected Cloudflare SHA/);
 }
 await assert.rejects(verifyCloudflare(remote({'index.html':'<html></html>'}),sha,version),/Missing compiled JS\/CSS/);
 await assert.rejects(verifyCloudflare(remote({}, {'./assets/index-a.js':'text/html'}),sha,version),/Unexpected media type/);
 await assert.rejects(verifyCloudflare(remote({'./assets/index-a.js':'<!DOCTYPE html><html>'}),sha,version),/HTML fallback/);
 await assert.rejects(verifyCloudflare(remote({'./assets/index-b.css':''}),sha,version),/Empty production response/);
 await assert.rejects(verifyCloudflare(remote({}, {}, {'./assets/index-b.css':404}),sha,version),/HTTP 404/);
 await assert.rejects(verifyCloudflare(remote({}, {}, {'./assets/index-b.css':206}),sha,version),/HTTP 206/);
 await assert.rejects(verifyCloudflare(remote({'version.json':'<html>'}),sha,version),/Invalid Cloudflare version manifest JSON/);
 let manifests=0;
 const stable=remote();
 await assert.rejects(verifyCloudflare(path=>path==='version.json'&&++manifests>1?Buffer.from('changed'):stable(path),sha,version),/publication changed/);
 await assert.rejects(fetchPublishedFile('cloudflare-pages','https://other.invalid/app.js','test',()=>assert.fail('External fetch')),/Invalid production verification path/);
 await assert.rejects(fetchPublishedFile('cloudflare-pages','./assets/../escape.js','test',()=>assert.fail('Escaping fetch')),/Invalid production verification path/);
});
test('Cloudflare production verification uses a read-only push workflow, without a second build',async()=>{
 const {readFileSync}=await import('node:fs');
 const workflow=readFileSync(new URL('../.github/workflows/production-verify.yml',import.meta.url),'utf8');
 assert.match(workflow,/push:\s+branches: \[cloudflare-pages\]/);
 assert.match(workflow,/contents: read/);
 assert.match(workflow,/test "\$GITHUB_REF" = refs\/heads\/cloudflare-pages/);
 assert.match(workflow,/node scripts\/pages-smoke\.mjs --cloudflare/);
 assert.doesNotMatch(workflow,/npm (?:install|ci|run build)|deploy-pages|pull_request_target|id-token: write/);
});
