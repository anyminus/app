// Local permission and identity for opt-in guest visit measurement only.
const key='anyminus:guest-visit-consent-v1';
const guestId=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function readGuestVisit(storage){
 try{const data=JSON.parse(storage.getItem(key)||'null');return data?.allowed===true&&typeof data.visitId==='string'&&guestId.test(data.visitId)&&typeof data.accepted==='boolean'?{allowed:true,visitId:data.visitId,accepted:data.accepted}:null;}catch{return null;}
}
export function setGuestVisitConsent(storage,allowed,createId){
 try{
  if(!allowed){storage.removeItem(key);return true;}
  if(readGuestVisit(storage))return true;
  const visitId=createId();
  if(typeof visitId!=='string'||!guestId.test(visitId))return false;
  storage.setItem(key,JSON.stringify({allowed:true,visitId,accepted:false}));return true;
 }catch{return false;}
}
export function acceptGuestVisit(storage,visitId){
 const state=readGuestVisit(storage);
 if(!state||state.visitId!==visitId||state.accepted)return false;
 try{storage.setItem(key,JSON.stringify({...state,accepted:true}));return true;}catch{return false;}
}
export function canReportGuestVisit({feature,mode,busy,authenticated,state}){
 return feature===true&&(mode==='browser'||mode==='mini')&&busy===false&&authenticated===false&&state?.allowed===true&&state.accepted===false;
}
