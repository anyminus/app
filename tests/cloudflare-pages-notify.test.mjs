import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyMirror} from '../scripts/cloudflare-pages-notify.mjs';

const sha='a'.repeat(40);
const live={schemaVersion:1,channel:'production',version:'0.9.2',originBuild:sha};
function fetcher(value=live,badAsset=false){
 return async url=>{
  assert.equal(url.origin,'https://anyminus.pages.dev');
  if(url.pathname==='/version.json')return Response.json(value);
  if(url.pathname==='/')return new Response('<script src="./assets/index.js"></script><link href="./assets/index.css">');
  return new Response('asset',{headers:{'content-type':badAsset?'text/html':url.pathname.endsWith('.js')?'application/javascript':'text/css'}});
 };
}
test('Cloudflare verifies deploy revision even if the product version has not changed',async()=>{
 assert.equal(await verifyMirror(sha,fetcher()),'0.9.2');
 await assert.rejects(verifyMirror(sha,fetcher({...live,originBuild:'b'.repeat(40)})),/not live/);
 await assert.rejects(verifyMirror(sha,fetcher({...live,channel:'preview'})),/not live/);
 await assert.rejects(verifyMirror(sha,fetcher(live,true)),/asset is not ready/);
});
