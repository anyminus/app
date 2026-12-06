// Number pop-in, adapted from Jakub Antalik / transitions.dev (free transition).
// https://github.com/Jakubantalik/transitions.dev/blob/0216a76779c8832d94ccc70de281a8314280a74a/skills/transitions-dev/02-number-pop-in.md
// License: https://github.com/Jakubantalik/transitions.dev/blob/0216a76779c8832d94ccc70de281a8314280a74a/LICENSE
// Original 5%/10% linear samples; offset is in em, blur is a multiplier.
const enter=[[0,0.52,0.7,0,1],[5,0.51632,0.7,0.059,1],[10,0.4736,0.7,0.245,1],[15,0.3685,0.7,0.525,1],[20,0.20612,0.7624,0.794,0.9],[25,0.07032,0.8824,0.959,0.75],[30,0.00413,0.9901,1,0.6],[35,-0.02425,1.02133,1,0.45],[40,-0.034,1.02991,1,0.3],[45,-0.02975,1.0261,1,0.15],[50,-0.01825,1.01605,1,0],[55,-0.00625,1.00549,1,0],[60,0.00238,0.99793,1,0],[65,0.00625,0.99445,1,0],[70,0.00638,0.99439,1,0],[75,0.00438,0.99616,1,0],[80,0.002,0.99829,1,0],[85,0.00025,0.99979,1,0],[90,-0.0005,1.00039,1,0],[95,-0.00037,1.00033,1,0],[100,0,1,1,0]];
const exit=[[0,0,1,1,0],[10,-0.00468,0.9973,1,0.009],[20,-0.02184,0.9874,1,0.042],[30,-0.05824,0.9664,1,0.112],[40,-0.13104,0.9244,1,0.252],[50,-0.26,0.85,0.833,0.5],[60,-0.38896,0.7756,0.42,0.748],[70,-0.46176,0.7336,0.187,0.888],[80,-0.49816,0.7126,0.069,0.958],[90,-0.51532,0.7027,0.015,0.991],[100,-0.52,0.7,0,1]];
export const COUNTDOWN_ENTER_MS=600, COUNTDOWN_EXIT_MS=155, COUNTDOWN_DELAY_MS=50, COUNTDOWN_STAGGER_MS=40;
/** @param {number|null} previous @param {number|null} next */
export function isCountdownStep(previous,next){return next!==null&&(previous===null||previous===next+1)}
/** @param {number} value @param {number|null} previous @param {boolean} animate */
export function countdownDigits(value,previous,animate){
 const next=String(value),old=previous===null?'':String(previous);
 return [...next].map((digit,i)=>{
  const prior=old[old.length-next.length+i]??null;
  const changed=animate&&digit!==prior;
  const stagger=next.length===1?0:Math.max(0,2-(next.length-1-i));
  return {digit,old:changed?prior:null,changed,delay:stagger*COUNTDOWN_STAGGER_MS};
 });
}
/** @param {'enter'|'exit'} phase @param {number} elapsedMs @param {number} [delay] */
export function sampleCountdownDigit(phase,elapsedMs,delay=0){
 const incoming=phase==='enter',curve=incoming?enter:exit;
 const duration=incoming?COUNTDOWN_ENTER_MS:COUNTDOWN_EXIT_MS;
 const pct=Math.max(0,Math.min(100,(elapsedMs-delay-(incoming?COUNTDOWN_DELAY_MS:0))/duration*100));
 const step=incoming?5:10,i=Math.min(curve.length-2,Math.floor(pct/step));
 const a=curve[i],b=curve[i+1],t=(pct-a[0])/step;
 const v=(/** @type {number} */ k)=>a[k]+(b[k]-a[k])*t;
 return {offset:v(1),scale:v(2),opacity:v(3),blur:v(4)};
}
