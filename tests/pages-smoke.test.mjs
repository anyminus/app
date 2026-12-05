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
