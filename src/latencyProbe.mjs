// Matched filter for two acoustic probes. All times use the render sample clock.
export function probeSamples(rate,seconds=.12){
 const n=Math.round(rate*seconds),a=new Float32Array(n);
 for(let j=0;j<n;j++){const t=j/rate;a[j]=.13*Math.sin(2*Math.PI*(450*t+4500*t*t))*Math.sin(Math.PI*j/(n-1))**2}
 return a;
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
export function estimateLatency(samples,reference,offsets,rate){
 const maxLag=Math.floor(rate*2);const hits=offsets.map(offset=>detectProbe(samples,reference,offset,maxLag));
 if(hits.length!==2||hits.some(h=>!h))return null;
 const a=hits[0],b=hits[1];if(Math.abs(a.lag-b.lag)*1000/rate>25)return null;
 return {ms:Math.round((a.lag+b.lag)*500/rate),confidence:Math.min(a.confidence,b.confidence)};
}
