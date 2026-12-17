import fs from 'node:fs';
const sr=48000,sec=18,n=sr*sec,channels=2,b=Buffer.alloc(44+n*channels*2);
b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*4,40);
const hz=m=>440*2**((m-69)/12),tau=2*Math.PI,roots=[45,41,48,43],melody=[69,72,76,74,72,69,67,69,65,69,72,74,72,69,67,64];
const cl=x=>Math.max(0,Math.min(1,x)),env=(x,a,d)=> (1-Math.exp(-x*a))*Math.exp(-x*d);
for(let i=0;i<n;i++){
 const t=i/sr,q=t%.5,e=t%.25,k=Math.floor(t/.5),a=Math.floor(t/.25),bar=Math.floor(k/4),root=roots[bar%4],p=hz(melody[a%16]);
 const kick=.21*Math.sin(tau*(49*q+2.4*(1-Math.exp(-q*28))))*env(q,340,19);
 const bass=.13*(Math.sin(tau*hz(root)*t)+.19*Math.sin(tau*hz(root)*2*t))*env(q,100,3.8);
 const chord=[0,7,12].reduce((s,z)=>s+Math.sin(tau*hz(root+12+z)*t),0)*.024*env(t%2,16,1.7);
 const voice=.095*(Math.sin(tau*p*t)+.32*Math.sin(tau*p*2*t)+.09*Math.sin(tau*p*3*t))*env(e,80,5)*(1-cl((t-1.05)/1.05));
 const lift=t>=5?.068*Math.sin(tau*hz(melody[(a+2)%16]+12)*t)*env(e,70,7):0;
 const hat=.026*Math.sin(i*12.9898)*Math.sin(i*78.233)*env(e,500,65);
 const decay=cl((sec-t)/.8)*cl(t/.025),end=t>=14?cl((18-t)/2):1;
 const mid=(kick+bass+chord+voice+lift+hat)*decay*end;
 const side=.017*Math.sin(tau*hz(root+19)*t+.8)*env(t%2,20,2)*decay*end;
 for(let c=0;c<2;c++)b.writeInt16LE(Math.round(Math.max(-.99,Math.min(.99,mid+(c?side:-side)))*32767),44+i*4+c*2);
}
fs.mkdirSync('public',{recursive:true});fs.writeFileSync('public/your-turn.wav',b);
