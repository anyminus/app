import {useState} from 'react';
import {countdownPopContinuous,countdownPopDigits,COUNTDOWN_POP_DELAY} from './countdownPop.mjs';
import './countdownPop.css';

// Only current digits are text; the outgoing ghost is decorative.
export function CountdownPop({value,revision,animate}:{value:number;revision:number;animate:boolean}){
 const [last,setLast]=useState<{value:number;revision:number;animate:boolean;previous:number|null}>({value,revision,animate,previous:null});
 let current=last;
 if(last.value!==value||last.revision!==revision||last.animate!==animate){
  current={value,revision,animate,previous:animate&&last.animate&&last.revision===revision&&countdownPopContinuous(last.value,value)?last.value:null};
  setLast(current);
 }
 return <span className="countdown-pop-group">{countdownPopDigits(value,current.previous).map(({digit,old,changed,delay},i)=><span className="countdown-pop-slot" key={i}>
  {changed&&old!==null&&<span key={'old-'+value} className="countdown-pop-old" aria-hidden="true" data-digit={old} style={{animationDelay:delay+'ms'}}/>}
  <span key={digit} className={'countdown-pop-digit'+(changed?' countdown-pop-enter':'')} style={changed?{animationDelay:(delay+COUNTDOWN_POP_DELAY)+'ms'}:undefined}>{digit}</span>
 </span>)}</span>;
}
