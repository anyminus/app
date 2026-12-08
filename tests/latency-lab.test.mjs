import test from 'node:test';
import assert from 'node:assert/strict';
import {plan,schedule,evaluate,summarize,GAPS,WARMUPS} from '../public/latency-lab/experiment.mjs';
test('latency lab randomizes complete factorial blocks and preserves control independence',()=>{
 const order=schedule(3,()=>.42);assert.equal(order.length,36);
 for(let b=1;b<=3;b++)assert.equal(new Set(order.filter(r=>r.block===b).map(r=>r.gapMs+':'+r.warmupMs)).size,12);
 for(const gap of GAPS){const p=plan(4000,gap);assert(p.controlOffset>p.offsets[2]+p.references[2].length+p.maxLag);assert.equal(p.controlOffset,plan(4000,20).controlOffset);assert.equal(p.offsets[1]-p.offsets[0]-p.references[0].length,gap*4);}
});
test('latency lab measures known synthetic delay and independent control',()=>{
 for(const gap of GAPS){const p=plan(4000,gap),buf=new Float32Array(p.count);const add=(r,o,lag)=>r.forEach((v,i)=>{buf[o+lag*4+i]+=.3*v;});p.references.forEach((r,i)=>add(r,p.offsets[i],110));add(p.control,p.controlOffset,125);const r=evaluate(buf,p,4000);assert.equal(r.reading?.ms,110);assert.equal(r.control?.ms,125);assert.equal(r.errorMs,-15);const missing=evaluate(new Float32Array(p.count),p,4000);assert.equal(missing.errorMs,null);}
});
test('latency lab never declares winner from incomplete, one-shot or rejected trials',()=>{
 const rows=schedule(3,()=>.42).map(r=>({...r,reading:{ms:110},details:{status:'measured',spreadMs:0},errorMs:r.gapMs===20?30:0}));assert.equal(summarize(rows.slice(1),3).winner,null);assert.equal(summarize(schedule(1,()=>.42).map(r=>({...r,reading:{ms:100},details:{status:'measured',spreadMs:0},errorMs:0})),1).winner,null);
 assert.equal(summarize(rows,3).winner.gapMs,150);assert.equal(summarize(rows.map(r=>({...r,errorMs:null})),3).winner,null);
});
