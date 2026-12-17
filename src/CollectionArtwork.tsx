import {useId} from 'react';
import {collectionArtwork} from './collectionArtwork.mjs';

function Motif({theme}:{theme:string}) {
  switch(theme) {
    case 'best': return <><path d="M-32-37H32V-12C32 8 18 20 0 20S-32 8-32-12Z" fill="currentColor"/><path d="M-32-30H-49V-18C-49-2-41 4-24 5M32-30H49V-18C49-2 41 4 24 5M0 20V37M-21 45H21" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><path d="m0-26 5 10 11 2-8 8 2 11L0 0-10 5l2-11-8-8 11-2Z" fill="#38234d"/></>;
    case 'winter': return <><g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">{[0,60,120].map(a=><g key={a} transform={'rotate('+a+')'}><path d="M0-48V48M-13-34 0-21 13-34M-13 34 0 21 13 34"/></g>)}</g><circle r="8" fill="currentColor"/></>;
    case 'tree': return <><path d="M0-51 26-18H15L36 8H23L46 36H-46L-23 8H-36L-15-18H-26Z" fill="currentColor"/><path d="M-7 36H7V49H-7Z" fill="currentColor"/><path d="m-23 12 16 6 24-9M-14-12 17-5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8"/><circle cx="-19" cy="26" r="3" fill="#ffe0a2"/><circle cx="13" cy="22" r="3" fill="#ffe0a2"/></>;
    case 'ornament': return <><path d="M0-56V-37M-8-35h16v9H-8Z" stroke="currentColor" strokeWidth="4" fill="none"/><circle r="31" cy="7" fill="currentColor"/><path d="M-27 4Q0 24 27 4M-23-8Q0 9 23-8" stroke="#fff" strokeWidth="3" fill="none" opacity=".7"/><path d="M-20-9Q-14-17-4-19" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round"/></>;
    case 'drums': return <><ellipse cx="10" cy="-35" rx="40" ry="9" fill="currentColor"/><path d="M10-44v6M10-26V25M-4 42 10 25 25 42" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round"/><path d="M-42-2H7V28Q-18 40-42 28Z" fill="currentColor"/><ellipse cx="-17" cy="-2" rx="25" ry="9" fill="#e5cfff"/><path d="M-35 5v22M-2 5v22" stroke="#392d4b" strokeWidth="3"/></>;
    case 'lightning': return <path d="M7-50-31 6H-5L-13 50 34-12H7Z" fill="currentColor"/>;
    case 'city': return <><path d="M-49 37V-7H-32V-24H-15V37M-11 37V-38H12V37M17 37V-9H29V-24H45V37M-53 40H53" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round"/><path d="M0-38V-58M-29 4V14M-29 21V27M0-24V-13M0-5V6M0 14V25M33-3V7M33 15V25" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/></>;
    case 'love': return <><path d="M0 43-42 4C-72-26-26-58 0-28 26-58 72-26 42 4Z" fill="currentColor"/><path d="M-35-12C-38-25-24-34-15-26" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8"/></>;
    case 'rock': return <><path d="M-9-5C-21-19-40-11-36 4-55 13-50 37-30 47-11 57 9 44 7 28 20 20 16 4 4 2L38-35 45-31 57-46 46-57 32-44 34-40Z" fill="currentColor"/><path d="m-23 27 60-65M-32 34l9 9M-12 15l8 8" stroke="#412632" strokeWidth="4" strokeLinecap="round"/></>;
    case 'party': return <><circle r="42" fill="currentColor"/><g stroke="#4b326c" fill="none" strokeWidth="3" opacity=".8"><ellipse rx="23" ry="42"/><ellipse rx="8" ry="42"/><path d="M-40-13H40M-42 0H42M-40 13H40M-30-29H30M-30 29H30"/></g><path d="M0-42V-60" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/></>;
    case 'summer': return <><circle r="27" cy="-8" fill="currentColor"/><g stroke="currentColor" strokeWidth="5" strokeLinecap="round">{[0,45,90,135,180,225,270,315].map(a=><path key={a} transform={'translate(0 -8) rotate('+a+')'} d="M0-36V-48"/>)}</g><path d="M-52 37Q-39 24-26 37T0 37T26 37T52 37" stroke="currentColor" fill="none" strokeWidth="5" strokeLinecap="round"/></>;
    case 'retro': case 'vinyl': return <><circle r="49" fill="currentColor"/><g fill="none" stroke="#392d4b" strokeWidth="2" opacity=".65">{[25,32,39,45].map(r=><circle key={r} r={r}/>)}</g><circle r="17" fill="#392d4b"/><circle r="4" fill="currentColor"/><path d="M-35-23A42 42 0 0 1-12-40M23 35A42 42 0 0 0 40 12" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".7"/></>;
    case 'headphones': return <><path d="M-42 12V-4a42 42 0 0 1 84 0v16" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round"/><rect x="-47" y="0" width="21" height="43" rx="8" fill="currentColor"/><rect x="26" y="0" width="21" height="43" rx="8" fill="currentColor"/></>;
    case 'star': return <><path d="m0-51 15 33 36 4-27 25 7 36L0 29-31 47l7-36-27-25 36-4Z" fill="currentColor"/><path d="M0-33 10-10 34-7" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8"/></>;
    case 'notes': return <><path d="M-17 30V-30L42-44V12M-17-12 42-26" fill="none" stroke="currentColor" strokeWidth="10" strokeLinejoin="round"/><ellipse cx="-34" cy="33" rx="19" ry="13" transform="rotate(-20 -34 33)" fill="currentColor"/><ellipse cx="25" cy="15" rx="19" ry="13" transform="rotate(-20 25 15)" fill="currentColor"/></>;
    default: return <><rect x="-20" y="-49" width="40" height="71" rx="20" fill="currentColor"/><path d="M-33 1V5a33 33 0 0 0 66 0V1M0 38V51M-22 51H22" stroke="currentColor" strokeWidth="6" fill="none" strokeLinecap="round"/><path d="M-9-29H9M-9-17H9M-9-5H9" stroke="#392d4b" strokeWidth="3" strokeLinecap="round"/></>;
  }
}

export function CollectionArtwork({id,title}:{id:string;title:string}) {
  const gradient = useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const a = collectionArtwork(id,title);
  return <svg className="collection-card-generated" data-artwork-theme={a.theme} data-artwork-seed={a.seed} data-artwork-motifs={[a.theme,...a.motifs].join(' ')}
    viewBox="0 0 388 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"
    style={{position:'absolute',inset:0,width:'100%',height:'100%',display:'block'}}>
    <defs>
      <linearGradient id={gradient+'bg'} x1="0%" y1="100%" x2="100%" y2="0%"><stop stopColor={a.dark}/><stop offset="1" stopColor={a.base}/></linearGradient>
    </defs>
    <rect width="388" height="200" fill={'url(#'+gradient+'bg)'}/>
    {a.layout===0?<><circle cx={a.x} cy={a.y} r="92" fill={a.accent} opacity=".10"/><circle cx={a.x} cy={a.y} r="76" fill="none" stroke={a.accent} opacity=".24"/><circle cx={a.x} cy={a.y} r="66" fill="none" stroke={a.accent} opacity=".16"/></>:a.layout===1?<><path d="M133 0H388V200H320Z" fill={a.accent} opacity=".12"/><path d="M215 0H234L388 148V174Z" fill={a.accent} opacity=".12"/><path d="M162 0H166L388 197V200H383Z" fill={a.accent} opacity=".26"/></>:<><path d="M142 0H388V200H346C311 111 251 69 142 0Z" fill={a.accent} opacity=".12"/><path d="M183 0C292 54 359 118 388 183" fill="none" stroke={a.accent} strokeWidth="2" opacity=".3"/></>}
    {a.rays.map((p,i)=><path key={i} d={'M'+p.x+' '+(p.y-p.r)+'l'+p.r/2+' '+p.r/2+' '+p.r/2+' '+p.r/2+' '+(-p.r/2)+' '+p.r/2+' '+(-p.r/2)+' '+p.r/2+' '+(-p.r/2)+' '+(-p.r/2)+' '+(-p.r/2)+' '+(-p.r/2)+' '+p.r/2+' '+(-p.r/2)+'Z'} fill={a.accent} opacity={i%2?.28:.65}/>)}
    <g opacity=".72" color={a.motifs[0]==='best'?'#ffe0a2':a.accent} transform={'translate('+(a.x-116)+' '+(a.y-15)+') rotate('+(-a.rotation-9)+') scale(.67)'}><Motif theme={a.motifs[0]}/></g>
    <g opacity=".83" color={a.motifs[1]==='best'?'#ffe0a2':a.accent} transform={'translate('+(a.x+55)+' '+(a.y+27)+') rotate('+(a.rotation+8)+') scale(.47)'}><Motif theme={a.motifs[1]}/></g>
    {a.motifs[2]&&<g opacity=".74" color={a.accent} transform={'translate('+(a.x-70)+' '+(a.y-48)+') scale(.38)'}><Motif theme={a.motifs[2]}/></g>}
    <g transform={'translate('+a.x+' '+a.y+') rotate('+a.rotation+') scale('+a.scale+')'} color={a.theme==='best'?'#ffe0a2':a.accent}>
      <g transform="translate(4 5)" opacity=".23" color="#0b081b"><Motif theme={a.theme}/></g>
      <Motif theme={a.theme}/>
    </g>
    <path d="M0 153H388V200H0Z" fill={a.dark} opacity=".15"/>
  </svg>;
}
