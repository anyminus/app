import test from 'node:test';
import assert from 'node:assert/strict';
import {session,metricRows,trackId,seconds,API} from '../public/panel/performance/metrics.js';
test('canonical session invalidation never falls back to legacy',()=>{const now=Date.now(),token='a'.repeat(43),valid=JSON.stringify({token,expiresAt:new Date(now+60000).toISOString()});assert.equal(session(null,valid,now).token,token);assert.equal(session('{"signedOut":true}',valid,now),null);assert.equal(session(valid,null,now+60001),null)});
test('invalid rows and unmeasured values do not become zero',()=>{const row={stage:'source',samples:3,mean_ms:100,p95_ms:200};assert.deepEqual(metricRows([row,{...row,samples:0},{...row,mean_ms:null},{...row,stage:'__proto__'}]),[row]);assert.equal(seconds(null),'—');assert.equal(trackId('1&x=2'),null);assert.equal(trackId('123'),'123');assert.equal(new URL(API).pathname,'/admin/v1/pipeline')});
