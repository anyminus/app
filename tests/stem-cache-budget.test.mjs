import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stemCacheBudget,STEM_CACHE_FALLBACK_BYTES,STEM_CACHE_MAX_BYTES} from '../src/stemCacheBudget.mjs';

test('adaptive cache scales with reported origin quota and stays below 1 GB',()=>{
 for(const [quota,expected] of [[600_000_000,60_000_000],[2_500_000_000,250_000_000],[8_000_000_000,800_000_000],[12_000_000_000,STEM_CACHE_MAX_BYTES],[1e12,STEM_CACHE_MAX_BYTES]]){
  assert.equal(stemCacheBudget({quota,usage:12_000_000}),expected);
 }
});

test('adaptive cache preserves headroom and can disable writes under pressure',()=>{
 const quota=1_000_000_000;
 assert.equal(stemCacheBudget({quota,usage:927_100_000}),22_000_000);
 assert.equal(stemCacheBudget({quota,usage:950_000_000}),0);
 assert.equal(stemCacheBudget({quota,usage:1_001_000_000}),0);
 assert.equal(stemCacheBudget({quota:0,usage:0}),0);
 // On a large origin, reserve is bounded at 250 MB rather than several GB.
 assert.equal(stemCacheBudget({quota:20_000_000_000,usage:19_700_000_000}),50_000_000);
});

test('missing or invalid browser estimates retain the conservative fallback',()=>{
 for(const invalid of [undefined,null,{}, {quota:1_000_000_000},{quota:Infinity,usage:0},{quota:1,usage:NaN},{quota:-1,usage:0},{quota:1,usage:-2}]){
  assert.equal(stemCacheBudget(invalid),STEM_CACHE_FALLBACK_BYTES);
 }
});
