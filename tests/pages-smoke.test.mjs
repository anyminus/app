import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyProduction,entryAssets} from '../scripts/pages-smoke.mjs';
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
