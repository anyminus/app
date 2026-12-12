import test from 'node:test';
import assert from 'node:assert/strict';
import {createNaturalFinish,nextReadyTrack,radioExclusions,RADIO_EXCLUDE_LIMIT} from '../src/readyRadio.mjs';

const pair='00000000-0000-4000-8000-000000000001';
const row=(providerTrackId,overrides={})=>({providerTrackId,pairOperationId:pair,karaokeAvailable:true,...overrides});
test('ready radio does not widen catalog eligibility, repeat, or reorder server ranking',()=>{
 const seen=new Set(['103','109']);
 const ranked=[row('101'),row('102',{karaokeAvailable:undefined}),row('104',{pairOperationId:null}),
   row('oops'),row('103'),row('105'),row('106')];
 assert.equal(nextReadyTrack(ranked,'101',seen)?.providerTrackId,'105');
 seen.add('105');assert.equal(nextReadyTrack(ranked,'101',seen)?.providerTrackId,'106');
 seen.add('106');assert.equal(nextReadyTrack(ranked,'101',seen),null);
 assert.equal(nextReadyTrack({items:ranked},'101',new Set()),null);
});
test('session has no UI repeat even when backend exclusion is bounded',()=>{
 const visited=new Set(Array.from({length:RADIO_EXCLUDE_LIMIT+3},(_,i)=>String(i+1)));
 assert.equal(radioExclusions(visited,'1').length,RADIO_EXCLUDE_LIMIT);
 assert.equal(nextReadyTrack([row('1'),row('2'),row('99')],'3',visited)?.providerTrackId,'99');
});
test('completion is single-use, must be armed by playback and drains after pause or seek',()=>{
 const end=createNaturalFinish();
 assert.equal(end.consume(true),false);
 end.arm();assert.equal(end.consume(true),true);assert.equal(end.consume(true),false);
 end.arm();end.invalidate();assert.equal(end.consume(true),false);
 end.arm();assert.equal(end.consume(false),false);assert.equal(end.consume(true),false);
});
