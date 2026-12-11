import {writeFileSync} from 'node:fs';
import {DURATION,CUTS,FPS,SPEED_FACTOR} from './timeline.mjs';
const sr=48000,d=DURATION,n=sr*d,b=Buffer.alloc(44+n*4),pi=Math.PI,beat=60/100,cut=CUTS.slice(0,-1).map(x=>x/FPS);let rng=12345;const noise=()=>{rng=(1664525*rng+1013904223)>>>0;return rng/4294967296*2-1};
b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*4,40);
const chords=[[55,65.406,82.407,110],[65.406,82.407,97.999,130.81],[73.416,87.307,110,146.83],[49,61.735,73.416,97.999]], melody=[0,2,3,2,1,0,2,3,0,1,2,3,2,1,0,2];
const clamp=x=>Math.max(0,Math.min(1,x));
function vowel(t){if(t<0||t>=DURATION)return 0;const j=Math.floor(t/beat),p=t%beat,fs=chords[Math.floor(j/4)%4],f=fs[melody[j%16]]*4*(t>=cut[4]&&t<cut[5]?1.12246:1),vib=.019*Math.sin(2*pi*5.2*t),phase=2*pi*f*p+vib*7;let x=0;for(let h=1;h<=9;h++){const hz=h*f,form=.65*Math.exp(-Math.pow((hz-730)/260,2))+.45*Math.exp(-Math.pow((hz-1250)/410,2))+.19*Math.exp(-Math.pow((hz-2480)/540,2));x+=Math.sin(phase*h)*form/h;}return x*clamp(p*30)*clamp((beat-p)*18);}
for(let i=0;i<n;i++){let t=i/sr,j=Math.floor(t/beat),p=t%beat,h=t%(beat/2),r=noise();let kick=.48*Math.sin(2*pi*(52*p+3.4*(1-Math.exp(-p*45))))*Math.exp(-p*19);let sn=(j%2===1?.18:0)*r*Math.exp(-p*28);let hat=.05*r*Math.exp(-h*85);let freq=chords[Math.floor(j/4)%4][0],bass=.19*Math.sin(2*pi*freq*t)*(.2+.8*Math.exp(-p*4))*(1-Math.exp(-p*30));const c=chords[Math.floor(j/4)%4];let lead=0;for(let a of c)lead+=.022*(Math.sin(2*pi*a*4*t)+.3*Math.sin(2*pi*a*6*t))*Math.exp(-h*5)*(1-Math.exp(-h*60));let hit=0;for(let c of cut){let x=t-c;if(x>=0&&x<.15)hit+=.13*Math.sin(2*pi*(43*x+1.5*(1-Math.exp(-x*20))))*Math.exp(-x*27);}
const artist=t<cut[2]?.13:t<cut[3]?.13*(1-clamp((t-cut[2])/(cut[3]-cut[2]))):0;
const user=t>=cut[6]&&t<cut[12]?.15*clamp((t-cut[6])*2):0;
let vocal=vowel(t)*(artist+user),echo=t>=cut[7]&&t<cut[12]?user*(.42*vowel(t-.16)+.22*vowel(t-.31)):0;
let final=t>=cut[12]?.11*(Math.sin(2*pi*440*(t-cut[12]))+Math.sin(2*pi*659.25*(t-cut[12]))*.55)*Math.exp(-(t-cut[12])*.7):0;
let fade=Math.min(1,t*20,(DURATION-t)*2),end=t>=cut[12]?.55:1;
for(let k=0;k<2;k++){let x=Math.tanh(((kick+sn+hat+bass+lead*(k===0?1:.88))*end+hit+vocal+echo*(k===0?1:.73)+final)*1.3)*fade;b.writeInt16LE(Math.round(x*29000),44+i*4+k*2)}}
writeFileSync('video/out/score.wav',b);
