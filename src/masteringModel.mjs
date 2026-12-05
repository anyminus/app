// Stereo/mono gated K-weighted loudness (BS.1770-style 400 ms blocks,
// 100 ms hop, absolute -70 LUFS gate and relative -10 LU gate).
// Peak guard uses samples and a 4x cubic intersample estimate with 2 dB margin; not a certified true-peak meter.
const db=x=>10*Math.log10(Math.max(x,1e-20));
const loudness=p=>-.691+db(p);
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function biquad(b,a){let z1=0,z2=0;return x=>{const y=b[0]*x+z1;z1=b[1]*x-a[1]*y+z2;z2=b[2]*x-a[2]*y;return y}}
function kFilter(rate){
 // ITU-R BS.1770 reference K-weighting parameters, bilinear transform.
 const f=1681.974450955533,q=.7071752369554196,k=Math.tan(Math.PI*f/rate),vh=10**(3.999843853973347/20),vb=vh**.4996667741545416,a0=1+k/q+k*k;
 const shelf=biquad([(vh+vb*k/q+k*k)/a0,2*(k*k-vh)/a0,(vh-vb*k/q+k*k)/a0],[1,2*(k*k-1)/a0,(1-k/q+k*k)/a0]);
 const r=Math.tan(Math.PI*38.13547087602444/rate),den=1+r/.5003270373238773+r*r;
 const hp=biquad([1,-2,1],[1,2*(r*r-1)/den,(1-r/.5003270373238773+r*r)/den]);
 return x=>hp(shelf(x));
}
export const defaultMasterTarget=-14;
export function boundedMasterTarget(value){return typeof value==='number'&&Number.isFinite(value)?Math.max(-24,Math.min(-8,Math.round(value))):defaultMasterTarget}
export function createMasterMeter(rate,channels,target=defaultMasterTarget){
 target=boundedMasterTarget(target);
 if(!Number.isFinite(rate)||rate<8000||rate>192000||![1,2].includes(channels))throw Error('Unsupported mastering audio format');
 const hop=Math.round(rate*.1),filters=Array.from({length:channels},()=>kFilter(rate)),blocks=[],recent=[];
 let peak=0,interPeak=0,total=0,count=0,frames=0;
 const history=Array.from({length:channels},()=>[0,0,0]);
 return {push(planes){
  if(planes.length!==channels||planes.some(x=>x.length!==planes[0].length))throw Error('Invalid audio planes');
  for(let j=0;j<planes[0].length;j++){
   let power=0;for(let c=0;c<channels;c++){const x=planes[c][j];if(!Number.isFinite(x))throw Error('Invalid PCM');peak=Math.max(peak,Math.abs(x));const h=history[c];if(frames>=3){const [a,b,d]=h;for(const t of [.25,.5,.75]){const v=.5*((2*b)+(-a+d)*t+(2*a-5*b+4*d-x)*t*t+(-a+3*b-3*d+x)*t*t*t);interPeak=Math.max(interPeak,Math.abs(v))}}h[0]=h[1];h[1]=h[2];h[2]=x;const y=filters[c](x);power+=y*y}
   total+=power;count++;frames++;
   if(count===hop){recent.push(total/count);if(recent.length>4)recent.shift();if(recent.length===4)blocks.push(mean(recent));total=0;count=0}
  }
 },finish(){
  if(!blocks.length&&frames>0){const partial=recent.map(x=>x*hop).reduce((a,b)=>a+b,0)+total;blocks.push(partial/frames)}
  const absolute=blocks.filter(x=>loudness(x)>=-70);
  if(!absolute.length||peak===0)return {lufs:null,peakDb:peak?20*Math.log10(peak):null,gainDb:0,estimatedLufs:null,limited:false};
  const relative=loudness(mean(absolute))-10,gated=absolute.filter(x=>loudness(x)>=relative),lufs=loudness(mean(gated));
  const peakDb=20*Math.log10(peak),desired=target-lufs;
  const gainDb=Math.min(12,desired,-2-20*Math.log10(Math.max(peak,interPeak)));
  return {lufs,peakDb,gainDb,estimatedLufs:lufs+gainDb,limited:gainDb<desired-.1};
 }};
}
