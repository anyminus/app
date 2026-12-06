import {useState} from 'react';
import {countdownDigits,isCountdownStep} from './countdownMotion.mjs';

type Props={value:number;playing:boolean;revision:number};
type Step={value:number;playing:boolean;revision:number;previous:number|null;animate:boolean};
export function CountdownNumber({value,playing,revision}:Props){
 const [step,setStep]=useState<Step>(()=>({value,playing,revision,previous:null,animate:playing}));
 // React retries this render before committing children: no one-frame stale digit.
 if(step.value!==value||step.playing!==playing||step.revision!==revision){
  const animate=playing&&step.playing&&step.revision===revision&&step.value!==value&&isCountdownStep(step.value,value);
  setStep({value,playing,revision,previous:animate?step.value:null,animate});
 }
 return <span className="countdown-pop" data-animate={step.animate?'true':'false'} key={step.value+':'+step.revision}>
  {countdownDigits(step.value,step.previous,step.animate).map((part,i)=><span className={'countdown-digit'+(part.changed?' countdown-digit-changed':'')} key={i} style={{'--countdown-stagger':part.delay+'ms'} as React.CSSProperties}>
   {part.old!==null&&<span className="countdown-digit-old" data-old={part.old} aria-hidden="true"/>}
   <span className="countdown-digit-new">{part.digit}</span>
  </span>)}
 </span>;
}
