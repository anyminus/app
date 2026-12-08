import {probeSamples,analyzeLatency,detectProbe} from './probe.mjs';
export const GAPS=[20,150,300,500,650,1000];
export const WARMUPS=[0,1000];
export const PROBE_REVISION='1ebb86ab9a15295de329baa4282aa0e9d0371989';
export const LIMITS={medianErrorMs:15,maxErrorMs:25,minRepeats:3};
export function plan(rate,gapMs){
 if(!GAPS.includes(gapMs)||!Number.isFinite(rate)||rate<3000||rate>6000)throw Error('invalid plan');
 const references=[0,1,2].map(i=>probeSamples(rate,i)),control=probeSamples(rate,0);
 const maxLag=Math.floor(rate*2),offsets=references.map((_,i)=>Math.round(rate*.15)+i*(references[0].length+Math.round(rate*gapMs/1000)));
 // Same held-out control time for every gap; beyond every candidate's search window.
 const controlOffset=Math.round(rate*.15)+2*(references[0].length+Math.round(rate))+references[0].length+maxLag+Math.round(rate*.15);
 const count=controlOffset+maxLag+control.length+32;
 return {references,offsets,control,controlOffset,maxLag,count};
}
export function schedule(repeats,random=Math.random){
 if(![1,3,5].includes(repeats))throw Error('invalid repeat count');
 const trials=[];
 for(let block=1;block<=repeats;block++){
  const batch=GAPS.flatMap(gapMs=>WARMUPS.map(warmupMs=>({block,gapMs,warmupMs})));
  for(let i=batch.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[batch[i],batch[j]]=[batch[j],batch[i]];}
  trials.push(...batch);
 }
 return trials;
}
export function evaluate(samples,p,rate){
 const test=analyzeLatency(samples,p.references,p.offsets,rate);
 const hit=detectProbe(samples,p.control,p.controlOffset,p.maxLag);
 const control=hit?{ms:hit.lag*1000/rate,confidence:hit.confidence}:null;
 const errorMs=test.reading&&control?test.reading.ms-control.ms:null;
 return {reading:test.reading,details:test.details,control,errorMs};
}
const median=values=>{if(!values.length)return null;const a=[...values].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
export function summarize(rows,repeats){
 const groups=GAPS.flatMap(gapMs=>WARMUPS.map(warmupMs=>{
  const all=rows.filter(r=>r.gapMs===gapMs&&r.warmupMs===warmupMs);
  const valid=all.filter(r=>Number.isFinite(r.errorMs)&&r.details?.status==='measured');
  const errors=valid.map(r=>Math.abs(r.errorMs)),spreads=valid.map(r=>r.details.spreadMs).filter(Number.isFinite);
  const medianErrorMs=median(errors),maxErrorMs=errors.length?Math.max(...errors):null;
  const eligible=repeats>=LIMITS.minRepeats&&all.length===repeats&&valid.length===repeats&&medianErrorMs<=LIMITS.medianErrorMs&&maxErrorMs<=LIMITS.maxErrorMs;
  return {gapMs,warmupMs,total:all.length,valid:valid.length,medianErrorMs,maxErrorMs,medianSpreadMs:median(spreads),medianDelayMs:median(valid.map(r=>r.reading.ms)),eligible};
 }));
 const winner=groups.filter(g=>g.eligible).sort((a,b)=>(a.gapMs*2+a.warmupMs)-(b.gapMs*2+b.warmupMs)||a.medianErrorMs-b.medianErrorMs||a.maxErrorMs-b.maxErrorMs)[0]??null;
 return {groups,winner:rows.length===GAPS.length*WARMUPS.length*repeats?winner:null};
}
