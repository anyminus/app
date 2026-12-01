// Conservative thumbnail-based scrim. No audio, no continuous raster work.
const lum=rgb=>rgb.map(v=>{const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0);
export function contrastRatio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
/** @param {boolean} light @param {ArrayLike<number>} [pixels] */
export function coverScrim(light,pixels){
 const base=light?[248,247,252]:[16,16,25],colors=light?[[27,23,39],[98,65,200],[101,97,118]]:[[247,246,252],[197,180,255],[168,166,188]];
 const edge=light?[255,255,255]:[0,0,0];
 if(!pixels||pixels.length<4||pixels.length%4!==0)edge.fill(light?0:255);
 else for(let i=0;i<pixels.length;i+=4){for(let c=0;c<3;c++){const a=pixels[i+3]/255;const p=pixels[i+c]*a+base[c]*(1-a);edge[c]=light?Math.min(edge[c],p):Math.max(edge[c],p)}}
 // The sample may omit a highlight/shadow. Add a conservative 32-channel margin.
 for(let c=0;c<3;c++)edge[c]=Math.max(0,Math.min(255,edge[c]+(light?-32:32)));
 for(let n=light?76:63;n<=100;n++){const alpha=n/100;const bg=base.map((v,c)=>v+(edge[c]-v)*.9*(1-alpha));if(colors.every(fg=>contrastRatio(fg,bg)>=4.5))return alpha}
 return 1;
}
