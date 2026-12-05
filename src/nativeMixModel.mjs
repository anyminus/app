// Ordinary stereo PCM WAV. Transpose by interpreting PCM at a changed sample
// rate, and compensate duration with native pitch-preserving playbackRate.
// The encoded file is shorter by factor, so song time advances by
// mediaTime * factor. Compensate with the inverse rate, not factor again.
export const nativePlaybackRate=(speed,factor)=>speed/factor;
export function nativeMixTiming(sampleRate,pitch,speed){
 const rate=Math.round(sampleRate*Math.pow(2,pitch/12)),factor=rate/sampleRate;
 return {sampleRate:rate,factor,playbackRate:nativePlaybackRate(speed,factor)};
}
export function wavHeader(frames,sampleRate){
 const bytes=frames*4;
 if(!Number.isSafeInteger(frames)||frames<1||bytes>0xffffffff-36||!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>192000)throw Error('Invalid PCM dimensions');
 const buffer=new ArrayBuffer(44),v=new DataView(buffer);
 const tag=(n,s)=>{for(let i=0;i<s.length;i++)v.setUint8(n+i,s.charCodeAt(i))};
 tag(0,'RIFF');v.setUint32(4,36+bytes,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,sampleRate,true);v.setUint32(28,sampleRate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,bytes,true);return buffer;
}
export function mixPCM(mL,mR,vL,vR,music,vocals){
 const n=mL.length;if([mR,vL,vR].some(a=>a.length!==n))throw Error('Mismatched PCM chunks');
 const a=Math.max(0,Math.min(1,music/100)),b=Math.max(0,Math.min(1,vocals/100)),headroom=Math.max(1,a+b);
 const out=new ArrayBuffer(n*4),view=new DataView(out);
 const sample=(x,y)=>{const v=Math.max(-1,Math.min(1,(x*a+y*b)/headroom));return Math.round(v*(v<0?32768:32767))};
 for(let i=0;i<n;i++){view.setInt16(i*4,sample(mL[i],vL[i]),true);view.setInt16(i*4+2,sample(mR[i],vR[i]),true)}
 return out;
}
