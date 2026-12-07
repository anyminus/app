import test from 'node:test';
import assert from 'node:assert/strict';
import {plan2,schedule2,evaluate2,stretch,scaledMatch,arrivalSlope,summarize2} from '../public/latency-lab/stage2.mjs';
test('stage2 complete randomized blocks and isolated windows',()=>{
 const order=schedule2(3,()=>.42);assert.equal(order.length,30);
 for(let b=1;b<=3;b++)assert.equal(new Set(order.filter(r=>r.block===b).map(r=>r.mode+':'+r.warmupMs)).size,10);
 for(const pattern of ['same','mixed']){const p=plan2(4000,pattern);assert.equal(p.references.length,7);assert.equal(p.patterns[0],pattern);for(let i=1;i<7;i++)assert(p.offsets[i]>p.offsets[i-1]+p.maxLag+Math.ceil(p.references[i-1].length*1.06));}
});
test('scaled correlation measures compressed and stretched chirps',()=>{
 const rate=4000,p=plan2(rate,'mixed');
 for(const scale of [.95,1,1.05]){const r=p.references[2],buf=new Float32Array(p.count),wave=stretch(r,scale);buf.set(wave,p.offsets[2]+400);const got=scaledMatch(buf,r,p.offsets[2],p.maxLag,rate);assert.equal(got.hit?.waveformScale,scale);assert.equal(got.hit?.lagMs,100);}
 assert.equal(scaledMatch(new Float32Array(p.count),p.references[0],p.offsets[0],p.maxLag,rate).hit,null);
});
test('stage2 preserves signed drift and measures holdout separately',()=>{
 const rate=4000,p=plan2(rate,'same'),buf=new Float32Array(p.count);
 p.references.forEach((r,i)=>buf.set(stretch(r,.95),p.offsets[i]+Math.round((350-i*45)*rate/1000)));
 const x=evaluate2(buf,p,rate);assert.equal(x.control.scaled?.lagMs,80);assert(Math.abs(x.wholeRunSlopePct+5)<.01);assert.equal(x.groups.same.medianWaveformScale,.95);assert.equal(x.groups.same.tripleScaled.valid,false);assert.equal(x.groups.same.singleScaled.errorMs,270);
 assert.equal(arrivalSlope([null], [0],rate),null);
});
test('stage2 candidate selection rejects incomplete or excessive errors',()=>{
 const rows=schedule2(3,()=>.42).map(r=>({...r,groups:{same:{singleScaled:{valid:true,errorMs:r.warmupMs===0?11:3}}}}));
 assert.equal(summarize2(rows.slice(1),3).fastestObserved,null);assert.equal(summarize2(rows,3).fastestObserved.warmupMs,1000);
 assert.equal(summarize2(rows.map(r=>({...r,groups:{}})),3).fastestObserved,null);
});
