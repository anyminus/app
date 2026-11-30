import React from 'react';
import {Campaign,campaignModes} from './campaign.jsx';
import {AbsoluteFill,Composition,Img,staticFile,useCurrentFrame,useVideoConfig,interpolate,Easing,spring,registerRoot} from 'remotion';

const modes=['LiquidRibbon','SonicPulse','LightFlow','InfiniteWave','CinematicReveal'];
const ease=Easing.bezier(.22,1,.36,1);
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'};
const ramp=(f,a,b)=>interpolate(f,[a,b],[0,1],{...clamp,easing:ease});
const mark=()=>staticFile('logo-v1.2.svg');
function Motion({mode}) {
 const f=useCurrentFrame(), {width:w,height:h,fps,durationInFrames:n}=useVideoConfig();
 const loop=mode==='InfiniteWave', t=loop?2*Math.PI*f/n:2*Math.PI*f/100;
 const intro=loop?1:ramp(f,5,62), text=loop?1:ramp(f,80,120);
 const pop=loop?1:spring({frame:Math.max(0,f-5),fps,config:{damping:20,stiffness:70,mass:.9}});
 const size=Math.min(w*.72,h*.46);
 const cy=h*.44;
 const pulse=mode==='SonicPulse'?1+0.045*Math.sin(t*3)*Math.sin(t):1;
 const scale=loop?1+.035*Math.sin(t):mode==='CinematicReveal'? .72+.28*intro:mode==='SonicPulse'?(.83+.17*pop)*pulse: .94+.06*intro;
 const reveal=mode==='LiquidRibbon'? 'inset(0 '+(100*(1-intro))+'% 0 0 round 20px)':undefined;
 const line=(j)=>{const a=[]; for(let x=-100;x<=w+100;x+=18){let y=h*(.59+j*.008)+Math.sin(x/w*5.9+t+j*.075)*h*.055+Math.sin(x/w*11-t+j*.12)*h*.016;a.push((a.length?'L':'M')+x.toFixed(1)+' '+y.toFixed(1));}return a.join(' ');};
 const waveOpacity=loop?.72:mode==='SonicPulse'?.65:mode==='InfiniteWave'?.7:mode==='LightFlow'?.25:.42;
 const sheen=mode==='LightFlow'||mode==='CinematicReveal';
 const sweep=(f-22)/85*170-35;
 return <AbsoluteFill style={{background:'#08060f',overflow:'hidden',fontFamily:'Arial, sans-serif'}}>
  <AbsoluteFill style={{background:'radial-gradient(ellipse at '+(50+12*Math.sin(t))+'% 46%, #41104b 0%, #180d32 33%, #08060f 71%)',opacity:.88}}/>
  <svg width={w} height={h} style={{position:'absolute',inset:0,opacity:waveOpacity}}><defs><linearGradient id="wave"><stop stopColor="#ffad50"/><stop offset=".46" stopColor="#ff299f"/><stop offset="1" stopColor="#7134fc"/></linearGradient></defs>{Array.from({length:25},(_,j)=><path key={j} d={line(j)} stroke="url(#wave)" fill="none" strokeWidth={j===0?2.4:1.1} opacity={.15+.65*Math.sin((j+1)/26*Math.PI)}/>)}</svg>
  {mode==='SonicPulse'&&[0,1,2].map(i=>{let q=((f+i*26)%78)/78;return <div key={i} style={{position:'absolute',left:w/2,top:cy,width:size*(.8+q),height:size*(.8+q),border:'2px solid #b854ff',borderRadius:'50%',opacity:(1-q)*.32,transform:'translate(-50%,-50%)'}}/>;})}
  <div style={{position:'absolute',left:w/2,top:cy,width:size,height:size*550/820,transform:'translate(-50%,-50%) scale('+scale+')',opacity:mode==='LiquidRibbon'?1:intro,clipPath:reveal}}>
    <Img src={mark()} style={{width:'100%',height:'100%',objectFit:'contain',filter:mode==='SonicPulse'?'drop-shadow(0 0 '+(20+12*Math.sin(t*3))+'px #d32efb99)':'drop-shadow(0 18px 48px #9c27e855)'}}/>
    {sheen&&<div style={{position:'absolute',inset:0,maskImage:'url('+mark()+')',maskSize:'contain',maskRepeat:'no-repeat',WebkitMaskImage:'url('+mark()+')',WebkitMaskSize:'contain',WebkitMaskRepeat:'no-repeat',background:'linear-gradient(115deg, transparent '+(sweep-15)+'%, #ffffff88 '+sweep+'%, transparent '+(sweep+15)+'%)',mixBlendMode:'screen'}}/>}
  </div>
  <div style={{position:'absolute',left:0,right:0,top:cy+size*.42,opacity:text,transform:'translateY('+((1-text)*20)+'px)',textAlign:'center',color:'#fff'}}>
   <div style={{fontSize:Math.min(w*.088,h*.095),fontWeight:700,letterSpacing:'-0.055em'}}>Anyminus</div>
   <div style={{fontSize:Math.min(w*.029,h*.034),fontWeight:500,letterSpacing:'.36em',marginTop:8,color:'#e9caff'}}>KARAOKE</div>
   <div style={{fontSize:Math.min(w*.028,h*.028),marginTop:Math.min(w,h)*.05,color:'#d3c8e1',letterSpacing:'.045em'}}>Your voice. Your stage.</div>
  </div>
 </AbsoluteFill>;
}
function Root(){return <>{modes.flatMap(mode=>['Vertical','Wide'].map(format=><Composition key={mode+format} id={mode+'-'+format} component={Motion} defaultProps={{mode}} durationInFrames={180} fps={30} width={format==='Vertical'?1080:1920} height={format==='Vertical'?1920:1080}/>))}{campaignModes.map(mode=><Composition key={mode} id={mode+'-Vertical'} component={Campaign} defaultProps={{mode}} durationInFrames={360} fps={30} width={1080} height={1920}/>)}</>;}
registerRoot(Root);
