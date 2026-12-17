import React from 'react';
import {AbsoluteFill,Audio,Composition,Img,registerRoot,staticFile,useCurrentFrame} from 'remotion';

const W=1080,H=1920,FPS=30,N=540;
const C={ground:'#101019',ink:'#f7f4ff',muted:'#c0b9d1',accent:'#c5a5ff',pink:'#f194ca',line:'#39334d',card:'#1b1929'};
const clip=x=>Math.max(0,Math.min(1,x));
const ease=x=>1-Math.pow(1-clip(x),3);
const go=(t,a,b)=>ease((t-a)/(b-a));
const mix=(a,b,p)=>a+(b-a)*p;
const pulse=t=>Math.exp(-((t%0.5)*12));
const pos=(x,y,w,h)=>({position:'absolute',left:x,top:y,width:w,height:h});
const font='Arial, Helvetica, sans-serif';
const copy=(text,y,size=76,color=C.ink)=> <div style={{...pos(76,y,928,undefined),textAlign:'center',fontSize:size,fontWeight:500,letterSpacing:'-0.045em',lineHeight:1.04,color,whiteSpace:'pre-line'}}>{text}</div>;
const mark=(x,y,w)=> <Img src={staticFile('logo-v1.2.svg')} style={{...pos(x,y,w,w),objectFit:'contain'}}/>;
const label=(s,x,y,w)=> <div style={{...pos(x,y,w,undefined),fontSize:25,fontWeight:600,letterSpacing:4,color:C.muted}}>{s}</div>;
function wave(t,cy,color,amp,opacity=1){
 const points=Array.from({length:121},(_,i)=>{const x=i*9;const u=x/W;const env=Math.sin(Math.PI*u)**.6;const y=cy+amp*env*(.60*Math.sin(u*24-t*8)+.24*Math.sin(u*55-t*13)+.16*Math.sin(u*97+t*7));return (i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}).join(' ');
 return <path d={points} fill="none" stroke={color} strokeWidth="5" opacity={opacity} strokeLinecap="round"/>;
}
function Mixer({t,gain}){
 const x=86,y=854,w=908;
 return <div style={{...pos(x,y,w,454),borderRadius:42,background:C.card,border:'2px solid '+C.line,padding:'38px 44px',boxSizing:'border-box'}}>
 {[[ 'Музыка',100,C.accent],['Голос артиста',gain,C.pink]].map(([name,value,color],i)=><div key={name} style={{marginBottom:48}}>
 <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:40,letterSpacing:'-.025em'}}><span>{name}</span><span style={{fontVariantNumeric:'tabular-nums',color}}>{Math.round(value)}%</span></div>
 <div style={{display:'flex',alignItems:'center',gap:23,marginTop:30}}><svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true"><path d="M5 18H14L26 8V40L14 30H5Z" fill={color}/>{value>1?<path d="M32 15Q43 24 32 33" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round"/>:<path d="M32 18L43 30M43 18L32 30" stroke={color} strokeWidth="3" strokeLinecap="round"/>}</svg><div style={{height:12,background:'#433b53',borderRadius:8,flex:1,position:'relative'}}><div style={{height:12,width:value+'%',background:color,borderRadius:8}}/><div style={{position:'absolute',left:value+'%',top:'50%',transform:'translate(-50%,-50%)',width:32,height:32,borderRadius:'50%',background:color}}/></div></div></div>)}
 </div>;
}
function Play({t,y=1430}){return <div style={{...pos(444,y,192,192),borderRadius:'50%',background:C.accent,display:'grid',placeItems:'center',boxShadow:'0 0 '+(30+18*pulse(t))+'px #c5a5ff28'}}><svg width="68" height="68" viewBox="0 0 68 68"><rect x="14" y="12" width="13" height="44" rx="4" fill={C.ground}/><rect x="41" y="12" width="13" height="44" rx="4" fill={C.ground}/></svg></div>}
const words=['Слышишь, город не спит','Мы поём до утра','Эта ночь для двоих','И у каждого свой звук','Слышишь, город не спит'];
function Lyrics({t}){
 const step=clip((t-5)/6)*3;const i=Math.min(3,Math.floor(step));const q=step-i;const progress=go(t,5,11);
 return <>
 {label('КАРАОКЕ',86,410,600)}
 <div style={{...pos(86,462,908,undefined),fontSize:47,fontWeight:600}}>Город не спит</div>
 <div style={{...pos(86,526,908,undefined),fontSize:27,color:C.muted}}>Демонстрационная песня</div>
 <div style={{...pos(86,663,908,510),overflow:'hidden',maskImage:'linear-gradient(transparent,#000 15%,#000 85%,transparent)'}}>
 {[-1,0,1,2].map(j=>{const k=i+j;const active=j===0;const top=166+j*149-38*go(q,.75,1);const text=words[(k+words.length)%words.length];return <div key={k} style={{...pos(0,top,908,130),fontSize:active?64:48,fontWeight:active?650:400,lineHeight:1.1,letterSpacing:'-.035em',color:active?C.ink:'#898199',opacity:j===2?.35:1,display:'flex',alignItems:'center'}}>{text}</div>})}
 </div>
 <div style={{...pos(88,1240,904,12),background:'#433b53',borderRadius:12}}><div style={{height:'100%',width:(18+54*progress)+'%',borderRadius:12,background:C.accent}}/></div>
 <div style={{...pos(88,1281,904,undefined),display:'flex',justifyContent:'space-between',fontSize:27,color:C.muted,fontVariantNumeric:'tabular-nums'}}><span>0:{String(Math.floor(12+(t-5)*2)).padStart(2,'0')}</span><span>2:36</span></div>
 <Play t={t}/>
 </>;
}
function Promo(){
 const f=useCurrentFrame(),t=f/FPS;
 const gain=100*(1-go(t,1.05,2.1));
 const tail=t>=14, bg=tail?C.ground:'radial-gradient(ellipse at 48% 48%, #271b42 0%, #171321 42%, #101019 77%)';
 const curtain=go(t,10.75,11.25);
 const final=go(t,14,14.55);
 return <AbsoluteFill style={{background:bg,color:C.ink,fontFamily:font,overflow:'hidden'}}>
 <Audio src={staticFile('your-turn.wav')}/>
 {!tail&&<>{mark(80,100,96)}<div style={{...pos(194,130,650,undefined),fontSize:36,fontWeight:600,letterSpacing:'-.03em'}}>AnyMinus</div></>}
 {t<5&&<>
 {copy(t<2.5?'Убери голос артиста':'Теперь поёшь ты',346,78)}
 <svg width={W} height={H} style={{position:'absolute',inset:0}}>{wave(t,628,C.accent,100+18*pulse(t))}{wave(t,628,C.pink,112*gain/100,.88*gain/100)}</svg>
 <div style={{...pos(86,742,908,undefined),display:'flex',justifyContent:'space-between',fontSize:28,color:C.muted}}><span style={{color:C.accent}}>Музыка</span><span style={{color:C.pink,opacity:.35+.65*gain/100}}>Голос артиста</span></div>
 <Mixer t={t} gain={gain}/>
 <div style={{...pos(86,1430,908,undefined),fontSize:36,color:C.muted,textAlign:'center'}}>Оставь музыку. Добавь свой голос.</div>
 </>}
 {t>=5&&t<11.25&&<div style={{position:'absolute',inset:0,clipPath:'inset(0 0 '+(curtain*100)+'% 0)'}}>
 {copy('Пой любимые песни',270,72)}
 <Lyrics t={t}/>
 </div>}
 {t>=10.75&&t<14&&<div style={{position:'absolute',inset:0,clipPath:'inset('+((1-curtain)*100)+'% 0 0 0)',background:'radial-gradient(ellipse at center,#2f2050,#101019 68%)'}}>
 <svg width={W} height={H} style={{position:'absolute',inset:0}}>{[0,1,2,3].map((j)=><g key={j}>{wave(t,960+(j-1.5)*92,C.accent,75+18*pulse(t),.13+j*.11)}</g>)}</svg>
 <div style={{...pos(80,785,920,undefined),textAlign:'center',fontSize:104,fontWeight:500,lineHeight:1.05,letterSpacing:'-.05em',transform:'translateY('+mix(55,0,go(t,11,11.55))+'px)',opacity:go(t,11,11.4)}}>Твой голос.<br/>Твоя сцена.</div>
 </div>}
 {tail&&<div style={{position:'absolute',inset:0,opacity:final}}>
 {mark(350,550,380)}
 {copy('AnyMinus',974,96)}
 {copy('Караоке в Telegram',1116,44,C.muted)}
 <div style={{...pos(160,1290,760,126),borderRadius:63,background:C.accent,color:C.ground,display:'grid',placeItems:'center',fontSize:50,fontWeight:650}}>Начать петь</div>
 {copy('@anyminusbot',1464,38,C.muted)}
 </div>}
 </AbsoluteFill>;
}
registerRoot(()=> <Composition id="YourTurn" component={Promo} width={W} height={H} fps={FPS} durationInFrames={N}/>);
