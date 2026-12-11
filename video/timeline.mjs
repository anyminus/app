// Single source of truth for the owner-approved slow edition.
export const FPS=60;
export const BPM=152;
export const TRANSITION_FRAMES=Math.round(FPS*.25);
export const SPEED_FACTOR=3;
export const CUTS=Object.freeze([0,24,48,74,96,122,144,168,192,216,242,266,312,360].map(n=>n*SPEED_FACTOR*FPS/24));
export const FRAMES=CUTS.at(-1);
export const DURATION=FRAMES/FPS;
export const SHOTS=CUTS.length-1;
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export const smoothstep=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
if(DURATION!==45||FRAMES!==2700||SHOTS!==13||CUTS.some((n,i)=>!Number.isInteger(n)||(i&&n<=CUTS[i-1])))throw Error('Invalid timeline');
