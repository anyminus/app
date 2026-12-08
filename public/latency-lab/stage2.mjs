import {probeSamples,detectProbe} from './probe.mjs';
export const WARMUPS=[0,1000,2000,3000,5000],MODES=['continuous','resume'];
export const SCALE_FACTORS=Array.from({length:13},(_,i)=>(94+i)/100);
export const LIMITS={maxErrorMs:10,maxSpreadMs:25,minRepeats:3,maxLagMs:600,spacingMs:900};
export const PROBE_REVISION='1ebb86ab9a15295de329baa4282aa0e9d0371989';
export const LAB_REVISION='2.0';
export function schedule2(repeats,random=Math.random){
 if(![1,3,5].includes(repeats))throw Error('invalid repeats');
 const out=[];
 for(let block=1;block<=repeats;block++){
  const batch=WARMUPS.flatMap(warmupMs=>MODES.map(mode=>({block,warmupMs,mode,firstPattern:(block+WARMUPS.indexOf(warmupMs)+MODES.indexOf(mode))%2?'same':'mixed'})));
  for(let i=batch.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[batch[i],batch[j]]=[batch[j],batch[i]];}
  out.push(...batch);
 }
 return out;
}
export function plan2(rate,firstPattern){
 if(!Number.isFinite(rate)||rate<3000||rate>6000||!['same','mixed'].includes(firstPattern))throw Error('invalid plan');
 const patterns=firstPattern==='same'?['same','mixed']:['mixed','same'];
 const types=patterns.flatMap(x=>x==='same'?[0,0,0]:[0,1,2]);
 types.push(0);
 const references=types.map(i=>probeSamples(rate,i)),offsets=types.map((_,i)=>Math.round(rate*(.15+i*LIMITS.spacingMs/1000)));
 const maxLag=Math.floor(rate*LIMITS.maxLagMs/1000);
 return {patterns,types,references,offsets,maxLag,count:offsets.at(-1)+maxLag+Math.ceil(references[0].length*1.06)+32};
}
export function stretch(reference,scale){
 const n=Math.max(2,Math.round(reference.length*scale)),out=new Float32Array(n);
 for(let i=0;i<n;i++){const j=i/scale,k=Math.floor(j),f=j-k;out[i]=(reference[k]??0)*(1-f)+(reference[k+1]??0)*f;}
 return out;
}
export function scaledMatch(samples,reference,offset,maxLag,rate){
 const maxN=Math.ceil(reference.length*1.06),end=offset+maxLag+maxN;
 if(offset<0||end>samples.length)return {hit:null,reason:'invalid-window',peaks:[]};
 const segment=samples.subarray(offset,end),power=new Float64Array(segment.length+1);
 for(let i=0;i<segment.length;i++)power[i+1]=power[i]+segment[i]*segment[i];
 const scores=new Float32Array(maxLag+1),scales=new Float32Array(maxLag+1),peaks=[];
 let best=0,bestLag=0,bestScale=1;
 for(const scale of SCALE_FACTORS){
  const r=stretch(reference,scale);let energy=0;for(const x of r)energy+=x*x;
  let peak=0,peakLag=0;
  for(let lag=0;lag<=maxLag;lag++){
   const p=power[lag+r.length]-power[lag];if(p/r.length<1e-8)continue;
   let dot=0;for(let j=0;j<r.length;j++)dot+=segment[lag+j]*r[j];
   const score=Math.abs(dot)/Math.sqrt(p*energy);
   if(score>scores[lag]){scores[lag]=score;scales[lag]=scale;}
   if(score>peak){peak=score;peakLag=lag;}
   if(score>best){best=score;bestLag=lag;bestScale=scale;}
  }
  peaks.push({scale,lagMs:peakLag*1000/rate,confidence:peak});
 }
 let second=0,secondLag=0;
 for(let lag=0;lag<scores.length;lag++)if(Math.abs(lag-bestLag)>reference.length/4&&scores[lag]>second){second=scores[lag];secondLag=lag;}
 const bestCandidate={lagMs:bestLag*1000/rate,confidence:best,waveformScale:bestScale,secondConfidence:second,secondLagMs:secondLag*1000/rate,peakRatio:second>0?best/second:null};
 const reason=best<.38?'low-confidence':best<second*1.18?'ambiguous-peak':null;
 return {hit:reason?null:bestCandidate,reason,bestCandidate,peaks};
}
const median=values=>{const a=values.filter(Number.isFinite).sort((a,b)=>a-b);if(!a.length)return null;const i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
export function arrivalSlope(hits,offsets,rate){
 const pairs=hits.flatMap((h,i)=>h&&Number.isFinite(h.lagMs)?[[offsets[i]*1000/rate,h.lagMs]]:[]);
 if(pairs.length<2)return null;
 const x=pairs.reduce((s,p)=>s+p[0],0)/pairs.length,y=pairs.reduce((s,p)=>s+p[1],0)/pairs.length;
 const denominator=pairs.reduce((s,p)=>s+(p[0]-x)**2,0);
 return denominator?100*pairs.reduce((s,p)=>s+(p[0]-x)*(p[1]-y),0)/denominator:null;
}
export function candidate(hits,control,count){
 const list=hits.slice(0,count);
 if(list.length!==count||list.some(h=>!h)||!control)return {delayMs:null,errorMs:null,spreadMs:null,valid:false,reason:'missing-signal-or-control'};
 const lags=list.map(h=>h.lagMs),spreadMs=Math.max(...lags)-Math.min(...lags),delayMs=lags.reduce((s,x)=>s+x,0)/count;
 return {delayMs,errorMs:delayMs-control.lagMs,spreadMs,valid:spreadMs<=LIMITS.maxSpreadMs,reason:spreadMs>LIMITS.maxSpreadMs?'unstable-delay':null};
}
export function evaluate2(samples,p,rate){
 const signals=p.references.map((r,i)=>{
  const raw=detectProbe(samples,r,p.offsets[i],p.maxLag);
  const nominal=raw?{lagMs:raw.lag*1000/rate,confidence:raw.confidence}:null;
  return {index:i,kind:p.types[i],offsetMs:p.offsets[i]*1000/rate,nominal,scaled:scaledMatch(samples,r,p.offsets[i],p.maxLag,rate)};
 });
 const control=signals.at(-1),groups={};
 for(let i=0;i<2;i++){
  const pattern=p.patterns[i],part=signals.slice(i*3,i*3+3),offsets=p.offsets.slice(i*3,i*3+3),nominal=part.map(s=>s.nominal),scaled=part.map(s=>s.scaled.hit);
  groups[pattern]={nominalSlopePct:arrivalSlope(nominal,offsets,rate),scaledSlopePct:arrivalSlope(scaled,offsets,rate),medianWaveformScale:median(scaled.map(s=>s?.waveformScale)),singleNominal:candidate(nominal,control.nominal,1),tripleNominal:candidate(nominal,control.nominal,3),singleScaled:candidate(scaled,control.scaled.hit,1),tripleScaled:candidate(scaled,control.scaled.hit,3)};
 }
 return {signals,control: {nominal:control.nominal,scaled:control.scaled.hit},groups,wholeRunSlopePct:arrivalSlope(signals.map(s=>s.scaled.hit),p.offsets,rate)};
}
export function summarize2(rows,repeats){
 const groups=WARMUPS.flatMap(warmupMs=>MODES.map(mode=>{
  const all=rows.filter(r=>r.warmupMs===warmupMs&&r.mode===mode),metrics={};
  for(const pattern of ['same','mixed'])for(const method of ['singleNominal','tripleNominal','singleScaled','tripleScaled']){
   const key=pattern+'/'+method,valid=all.map(r=>r.groups?.[pattern]?.[method]).filter(x=>x?.valid&&Number.isFinite(x.errorMs)),errors=valid.map(x=>Math.abs(x.errorMs)),maxErrorMs=errors.length?Math.max(...errors):null;
   metrics[key]={valid:valid.length,total:all.length,medianErrorMs:median(errors),maxErrorMs,eligible:repeats>=LIMITS.minRepeats&&all.length===repeats&&valid.length===repeats&&maxErrorMs<=LIMITS.maxErrorMs};
  }
  return {warmupMs,mode,total:all.length,controlValid:all.filter(r=>r.control?.scaled).length,medianControlMs:median(all.map(r=>r.control?.scaled?.lagMs)),medianSlopePct:median(all.map(r=>r.wholeRunSlopePct)),medianWaveformScale:median(all.flatMap(r=>(r.signals??[]).map(s=>s.scaled?.hit?.waveformScale))),metrics};
 }));
 // Continuous results are established-session observations, not a cold-start recommendation.
 const candidates=groups.flatMap(g=>Object.entries(g.metrics).filter(([,m])=>m.eligible).map(([method,m])=>({warmupMs:g.warmupMs,mode:g.mode,method,...m,nominalDurationMs:g.warmupMs+(method.includes('triple')?2*LIMITS.spacingMs:0)+120})));
 candidates.sort((a,b)=>a.nominalDurationMs-b.nominalDurationMs||a.maxErrorMs-b.maxErrorMs);
 const complete=rows.length===WARMUPS.length*MODES.length*repeats;
 return {groups,candidates:complete?candidates:[],fastestObserved:complete?candidates[0]??null:null};
}
