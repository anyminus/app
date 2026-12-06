import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readGuestVisit,setGuestVisitConsent,acceptGuestVisit,canReportGuestVisit} from '../src/guestVisit.mjs';
const id='b0f8ff35-1df6-42e1-84a8-721ab031a174';
function storage(){const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};}
test('does not create a visit ID without explicit permission; uses one UUID thereafter',()=>{
 const x=storage();assert.equal(readGuestVisit(x),null);let created=0;const gen=()=>{created++;return id};
 setGuestVisitConsent(x,false,gen);assert.equal(created,0);
 assert.equal(setGuestVisitConsent(x,true,gen),true);assert.equal(setGuestVisitConsent(x,true,gen),true);
 assert.deepEqual(readGuestVisit(x),{allowed:true,visitId:id,accepted:false});assert.equal(created,1);
});
test('a late confirmation cannot restore permission or mark a different ID as reported',()=>{
 const x=storage();setGuestVisitConsent(x,true,()=>id);
 assert.equal(acceptGuestVisit(x,'114'),false);assert.equal(acceptGuestVisit(x,id),true);assert.equal(readGuestVisit(x).accepted,true);
 setGuestVisitConsent(x,false,()=>id);assert.equal(acceptGuestVisit(x,id),false);assert.equal(readGuestVisit(x),null);
});
test('no tracking while auth is pending, authenticated, or build feature is disabled',()=>{
 const x=storage();setGuestVisitConsent(x,true,()=>id);const options={feature:true,mode:'browser',busy:false,authenticated:false,state:readGuestVisit(x)};
 assert.equal(canReportGuestVisit(options),true);
 for(const change of [{feature:false},{mode:'checking'},{busy:true},{authenticated:true},{state:null},{state:{accepted:true,allowed:true}}])assert.equal(canReportGuestVisit({...options,...change}),false);
});
