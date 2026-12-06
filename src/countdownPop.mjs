// Number pop-in adapted from transitions.dev (Jakub Antalik), https://github.com/Jakubantalik/transitions.dev/blob/0216a76779c8832d94ccc70de281a8314280a74a/skills/transitions-dev/02-number-pop-in.md. Free transition license; https://transitions.dev/terms.html.
// Shared sampled spring curve for DOM and existing canvas cadence.
export const COUNTDOWN_POP_DURATION=600,COUNTDOWN_POP_EXIT=155,COUNTDOWN_POP_DELAY=50;
const incoming=[[0.52,0.7,0,1],[0.51632,0.7,0.059,1],[0.4736,0.7,0.245,1],[0.3685,0.7,0.525,1],[0.20612,0.7624,0.794,0.9],[0.07032,0.8824,0.959,0.75],[0.004125,0.9901,1,0.6],[-0.02425,1.02133,1,0.45],[-0.034,1.02991,1,0.3],[-0.02975,1.0261,1,0.15],[-0.01825,1.01605,1,0],[-0.00625,1.00549,1,0],[0.002375,0.99793,1,0],[0.00625,0.99445,1,0],[0.006375,0.99439,1,0],[0.004375,0.99616,1,0],[0.002,0.99829,1,0],[0.00025,0.99979,1,0],[-0.0005,1.00039,1,0],[-0.000375,1.00033,1,0],[0,1,1,0]];
const outgoing=[[0,1,1,0],[-0.00468,0.9973,1,0.009],[-0.021840000000000002,0.9874,1,0.042],[-0.05824,0.9664,1,0.112],[-0.13104000000000002,0.9244,1,0.252],[-0.26,0.85,0.833,0.5],[-0.38896000000000003,0.7756000000000001,0.42,0.748],[-0.46176,0.7336,0.187,0.888],[-0.49816,0.7126,0.069,0.958],[-0.51532,0.7027,0.015,0.991],[-0.52,0.7,0,1]];
/** @param {number} elapsed @param {boolean} [old] */
export function countdownPopFrame(elapsed,old=false){
 const samples=old?outgoing:incoming,duration=old?COUNTDOWN_POP_EXIT:COUNTDOWN_POP_DURATION;
 const t=Math.max(0,Math.min(1,elapsed/duration))*(samples.length-1);
 const i=Math.floor(t),f=t-i,a=samples[i],b=samples[Math.min(i+1,samples.length-1)];
 const v=a.map((n,j)=>n+(b[j]-n)*f);
 return {offset:v[0],scale:v[1],alpha:v[2],blur:v[3]};
}
/** @param {number|null} previous @param {number|null} value */
export function countdownPopContinuous(previous,value){return previous!==null&&value!==null&&previous===value+1;}
/** @param {number} value @param {number|null} previous */
export function countdownPopDigits(value,previous){
 const fresh=String(value),old=previous===null?'':String(previous);
 return Array.from(fresh,(digit,i)=>{
  const fromEnd=fresh.length-1-i,prior=old[old.length-1-fromEnd],changed=previous!==null&&digit!==prior;
  return {digit,old:changed?prior??null:null,changed,delay:fresh.length===1?0:fromEnd===0?80:fromEnd===1?40:0};
 });
}
