import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlaybackOccurrence} from '../src/playbackAnalytics.mjs';
import {practiceKey,parsePractice,practiceSummary,recordPractice,setPracticeEnabled,collectPractice,readPractice} from '../src/localPractice.mjs';
const now=Date.parse('2026-12-06T10:00:00Z');
const enabled=()=>parsePractice('{"enabled":true}');
const event=(playbackId='id',trackId='42',kind='complete',mode='karaoke')=>({playbackId,trackId,kind,mode});
test('practice is opt-in; starts, original playback, legacy history and duplicates never count',()=>{
 const off=parsePractice(null);
 assert.equal(recordPractice(off,event(),now),off);
 const on=enabled();
 assert.equal(recordPractice(on,event('start','42','start'),now),on);
 assert.equal(recordPractice(on,event('orig','42','complete','original'),now),on);
 assert.deepEqual(parsePractice('{"enabled":true,"events":[{"id":"42","startedAt":"2026-12-06"}]}').events,[]);
 const next=recordPractice(on,event(),now,'UTC');
 assert.equal(recordPractice(next,event(),now+1000),next);
 assert.equal(practiceSummary(next,now,'UTC').uniqueSongs,1);
 assert.deepEqual(next.earned,['first-song']);
});
test('uses the existing qualified coverage; forward seeks and repeated portions cannot count',()=>{
 let state=enabled();
 const t=createPlaybackOccurrence('karaoke','42',e=>{state=recordPractice(state,e,now,'UTC')},()=> 'qualified');
 t.resume(0,0);t.sample(19,20,1,1000);assert.equal(state.events.length,0);
 t.discontinuity();t.resume(0,2000);
 for(let i=1;i<=8;i++)t.sample(i,20,1,2000+i*1000);
 t.discontinuity();t.resume(0,11000);
 for(let i=1;i<=8;i++)t.sample(i,20,1,11000+i*1000);
 assert.equal(state.events.length,0);
 for(let i=9;i<=14;i++)t.sample(i,20,1,11000+i*1000);
 assert.equal(state.events.length,1);
});
test('weekly activity follows local Monday; expired detail does not erase a milestone',()=>{
 const mondayUTC=Date.parse('2026-11-29T23:30:00Z');
 let state=recordPractice(enabled(),event(),mondayUTC,'Europe/Prague');
 assert.equal(practiceSummary(state,now,'Europe/Prague').weeklyActiveDays,1);
 assert.equal(practiceSummary(state,now,'UTC').weeklyActiveDays,0);
 state=recordPractice(state,event('later','43'),now+95*86400000,'UTC');
 assert.equal(state.events.length,1);
 assert.deepEqual(state.earned,['first-song']);
 assert.equal(parsePractice('{"enabled":true,"goal":8}').goal,4);
});
test('guest and account scopes are distinct; opting out removes only the current scope',()=>{
 const prior=globalThis.localStorage;
 const memory=new Map();globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 try{
  const guest=practiceKey('guest'),one=practiceKey('00000000-0000-4000-8000-000000000099'),two=practiceKey('00000000-0000-4000-8000-000000000100');
  assert.equal(practiceKey(null),null);assert.equal(practiceKey('anything'),null);
  assert.ok(setPracticeEnabled(guest,true));assert.ok(setPracticeEnabled(one,true));
  collectPractice(one,event());collectPractice(two,event());
  assert.equal(parsePractice(readPractice(one)).events.length,1);
  assert.equal(parsePractice(readPractice(guest)).events.length,0);
  assert.equal(readPractice(two),null);
  assert.ok(setPracticeEnabled(one,false));
  assert.ok(parsePractice(readPractice(guest)).enabled);assert.equal(readPractice(one),null);
 }finally{if(prior===undefined)delete globalThis.localStorage;else globalThis.localStorage=prior}
});
