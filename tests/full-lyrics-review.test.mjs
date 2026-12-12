import test from 'node:test';
import assert from 'node:assert/strict';
import {fullReviewDetail,matchFullReviewAudio,fullReviewDecision,matchesFullReviewDecisionReceipt} from '../src/fullLyricsReview.mjs';
const id='11111111-1111-4111-8111-111111111111', pairId='22222222-2222-4222-8222-222222222222', alternatePair='33333333-3333-4333-8333-333333333333';
const payload={kind:'full',ownerReviewRequired:true,id,trackId:'1234',pairId,version:5,durationMs:60000,draft:[{startMs:1500,text:'example'},{startMs:57000,text:'example two'}],existing:[],canPublish:false,canRework:true,resultSha:'a'.repeat(64),sourceSha:'b'.repeat(64),vocalsSha:'c'.repeat(64)};
const detail=(v=payload)=>fullReviewDetail(v,id,'1234');
test('the full player requires a full server detail and exact song, never a clip',()=>{
 assert.throws(()=>fullReviewDetail({...payload,id:'pilot-1234'},'pilot-1234','1234'));
 assert.throws(()=>detail({...payload,trackId:'1235'}));
 assert.throws(()=>detail({...payload,vocalsSha:''}));
 assert.throws(()=>detail({...payload,kind:'pilot'}));
});
test('full player fails closed on a replacement pair or a short clip',()=>{
 assert.equal(matchFullReviewAudio(detail(),payload),true);
 assert.throws(()=>matchFullReviewAudio(detail(),{...payload,pairId:alternatePair}));
 assert.throws(()=>matchFullReviewAudio(detail(),{...payload,durationMs:15000}));
});
test('preview never implies publish permission; rework retains its revision',()=>{
 const preview=detail();
 assert.throws(()=>fullReviewDecision(preview,'publish',''));
 assert.throws(()=>fullReviewDecision(preview,'rework',''));
 assert.deepEqual(fullReviewDecision(preview,'rework',' adjust the first entrance '),{id,version:5,action:'rework',reason:'adjust the first entrance',pairId,resultSha:payload.resultSha});
 const ready=detail({...payload,canPublish:true});
 assert.deepEqual(fullReviewDecision(ready,'publish',''),{id,version:5,action:'publish',pairId,resultSha:payload.resultSha,confirmFullRevision:true});
});

test('full review only accepts a response for the identical revision and version transition',()=>{
 const choice=fullReviewDecision(detail({...payload,canPublish:true}),'publish','');
 const receipt={accepted:true,id,pairId,resultSha:payload.resultSha,version:6,action:'publish'};
 assert.equal(matchesFullReviewDecisionReceipt(receipt,choice),true);
 assert.equal(matchesFullReviewDecisionReceipt({accepted:true},choice),false);
 for(const bad of [{version:5},{resultSha:payload.sourceSha},{action:'rework'},{pairId:alternatePair}])
  assert.equal(matchesFullReviewDecisionReceipt({...receipt,...bad},choice),false);
});
