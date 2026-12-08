// Three distinguishable acoustic chirps. All times use the render sample clock.
// Different sweeps allow overlapping lag-search windows without matching another signal.
export function probeSamples(rate,index=0,seconds=.12){
 const n=Math.round(rate*seconds),a=new Float32Array(n);
 for(let j=0;j<n;j++){
  const t=j/rate;let phase;
  if(index===0)phase=450*t+540*t*t/seconds;
  else if(index===1)phase=1530*t-540*t*t/seconds;
  else{const half=seconds/2;if(t<=half)phase=450*t+540*t*t/half;else{const u=t-half;phase=990*half+1530*u-540*u*u/half}}
  a[j]=.13*Math.sin(2*Math.PI*phase)*Math.sin(Math.PI*j/(n-1))**2;
 }
 return a;
}
// 120 ms chirps, 20 ms silent gaps, and the original two-second lag search.
export function probePlan(rate){
 const references=[0,1,2].map(index=>probeSamples(rate,index));
 const offsets=references.map((_,i)=>Math.round(rate*.15)+i*(references[0].length+Math.round(rate*.02)));
 const maxLag=Math.floor(rate*2),count=offsets[2]+maxLag+references[2].length+32;
 return {references,offsets,count,maxLag};
}
export function detectProbe(samples,reference,offset,maxLag){
 let energy=0;for(const x of reference)energy+=x*x;
 if(!energy||offset<0||offset+maxLag+reference.length>samples.length)return null;
 let best=0,bestLag=0,second=0;const scores=new Float32Array(maxLag+1);
 for(let lag=0;lag<=maxLag;lag++){let dot=0,power=0;for(let j=0;j<reference.length;j++){const x=samples[offset+lag+j];dot+=x*reference[j];power+=x*x}
 const score=power/reference.length>=1e-8?Math.abs(dot)/Math.sqrt(power*energy):0;scores[lag]=score;if(score>best){best=score;bestLag=lag}}
 for(let j=0;j<scores.length;j++)if(Math.abs(j-bestLag)>reference.length/4)second=Math.max(second,scores[j]);
 return best>=.38&&best>=second*1.18?{lag:bestLag,confidence:best}:null;
}
export function analyzeLatency(samples,references,offsets,rate){
 if(references.length!==3||offsets.length!==3)return {reading:null,details:{status:'rejected',reason:'invalid-plan',hits:[],spreadMs:null}};
 const maxLag=Math.floor(rate*2),hits=offsets.map((offset,i)=>detectProbe(samples,references[i],offset,maxLag));
 const reportHits=hits.map(h=>h?{lagMs:h.lag*1000/rate,confidence:h.confidence}:null);
 if(hits.some(h=>!h))return {reading:null,details:{status:'rejected',reason:'missing-or-ambiguous-signal',hits:reportHits,spreadMs:null}};
 const lags=hits.map(h=>h.lag),spreadMs=(Math.max(...lags)-Math.min(...lags))*1000/rate;
 if(spreadMs>25)return {reading:null,details:{status:'rejected',reason:'inconsistent-signal-delays',hits:reportHits,spreadMs}};
 return {reading:{ms:Math.round(lags.reduce((sum,lag)=>sum+lag,0)*1000/(3*rate)),confidence:Math.min(...hits.map(h=>h.confidence))},details:{status:'measured',reason:null,hits:reportHits,spreadMs}};
}
export function estimateLatency(samples,references,offsets,rate){return analyzeLatency(samples,references,offsets,rate).reading;}

// Verified pair (2026-12-08). The original triple remains available for
// historical laboratory comparisons; production uses this isolated pair.
// The same chirp is repeated only AFTER the complete preceding search window.
export const verifiedWarmupMs=2000;
export const verifiedPairToleranceMs=10;
export const speakerProbeRangeMs=600;
export const extendedProbeRangeMs=2000;
export function verifiedPairPlan(rate,maxLagMs=speakerProbeRangeMs){
 if(!Number.isFinite(rate)||rate<=0||![speakerProbeRangeMs,extendedProbeRangeMs].includes(maxLagMs))throw Error('invalid verified probe plan');
 const reference=probeSamples(rate,0),references=[reference,reference];
 const maxLag=Math.floor(rate*maxLagMs/1000);
 // Stage 2 used 900 ms onset spacing / 600 ms search. Extend the
 // onset spacing for long routes, retaining at least 130 ms guard time.
 const spacing=Math.max(Math.round(rate*.9),maxLag+reference.length+Math.ceil(rate*.13));
 const offsets=[Math.round(rate*.15),Math.round(rate*.15)+spacing];
 return {references,offsets,maxLag,count:offsets[1]+maxLag+reference.length+32,spacingMs:spacing*1000/rate,maxLagMs};
}
export function analyzeVerifiedPair(samples,plan,rate){
 const hits=plan.offsets.map((offset,i)=>detectProbe(samples,plan.references[i],offset,plan.maxLag));
 const reportHits=hits.map(h=>h?{lagMs:h.lag*1000/rate,confidence:h.confidence}:null);
 if(hits.length!==2||hits.some(h=>!h))return {reading:null,details:{status:'rejected',reason:'missing-or-ambiguous-signal',hits:reportHits,spreadMs:null}};
 const a=hits[0],b=hits[1],spreadMs=Math.abs(a.lag-b.lag)*1000/rate;
 if(spreadMs>verifiedPairToleranceMs)return {reading:null,details:{status:'rejected',reason:'inconsistent-signal-delays',hits:reportHits,spreadMs}};
 return {reading:{ms:Math.round((a.lag+b.lag)*500/rate),confidence:Math.min(a.confidence,b.confidence)},details:{status:'measured',reason:null,hits:reportHits,spreadMs}};
}
