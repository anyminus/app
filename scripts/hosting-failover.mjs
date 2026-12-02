// Pure routing policy; the independent monitor/router owns persistence and routing.
// An approved fingerprint is recorded only after a successful dual-host parity check.
import {hostingParity} from './check-hosting.mjs';
export const hostingPolicy=Object.freeze({failureRounds:3,reserveReadyRounds:2,recoveryRounds:5,minReserveMs:300000});
export function nextHostingRoute(previous,{primary,reserve,approved,now}){
 if(!Number.isFinite(now))throw Error('A monotonic observation timestamp is required');
 const state=previous??{active:'primary',switchedAt:now,primaryFailures:0,reserveFailures:0,primaryReady:0,reserveReady:0};
 const eligible=probe=>probe?.healthy===true&&!!approved&&hostingParity(probe,approved,approved.version);
 const count=(ok,prior)=>ok?Math.min(hostingPolicy.recoveryRounds,prior+1):0;
 const next={...state,
  primaryFailures:count(primary?.healthy!==true,state.primaryFailures),
  reserveFailures:count(reserve?.healthy!==true,state.reserveFailures),
  primaryReady:count(eligible(primary),state.primaryReady),
  reserveReady:count(eligible(reserve),state.reserveReady)};
 if(state.active==='primary'&&next.primaryFailures>=hostingPolicy.failureRounds&&next.reserveReady>=hostingPolicy.reserveReadyRounds){
  next.active='reserve';next.switchedAt=now;
 }else if(state.active==='reserve'&&(
  next.reserveFailures>=hostingPolicy.failureRounds&&next.primaryReady>=hostingPolicy.reserveReadyRounds||
  next.primaryReady>=hostingPolicy.recoveryRounds&&now-state.switchedAt>=hostingPolicy.minReserveMs)){
  next.active='primary';next.switchedAt=now;
 }
 return next;
}
