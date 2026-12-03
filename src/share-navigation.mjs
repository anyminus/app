// Only public artist and track-with-settings navigation is permitted in extended invitations.
// Keep this validation contract identical in client and server; no credentials, arbitrary paths or private playlist IDs.
/** @param {unknown} value @returns {{trackId:string|null}|null} */
export function parseShareNavigation(value){
 if(typeof value!=='string'||value.length>475||!/^am1_[A-Za-z0-9_-]+$/.test(value))return null;
 try{
  const encoded=value.slice(4),base=encoded.replaceAll('-','+').replaceAll('_','/');
  const bytes=Uint8Array.from(atob(base+'='.repeat((4-base.length%4)%4)),c=>c.charCodeAt(0));
  const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  const canonical=btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(p)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  if(canonical!==encoded||!Array.isArray(p))return null;
  const validId=x=>typeof x==='string'&&/^\d{1,20}$/.test(x);
  if(p[0]==='a'&&p.length===3&&typeof p[1]==='string'&&p[1].trim()&&p[1].length<=500&&!/[\x00-\x1f\x7f]/.test(p[1])&&(p[2]===null||validId(p[2])))return {trackId:null};
  if(p[0]!=='t'||p.length!==4||!validId(p[1])||(p[2]===null&&p[3]===null))return null;
  const s=p[2],t=p[3];
  if(t!==null&&(!Number.isInteger(t)||t<0||t>900))return null;
  if(s!==null){
   if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).length!==6)return null;
   if(!Number.isInteger(s.music)||s.music<0||s.music>100||!Number.isInteger(s.vocals)||s.vocals<0||s.vocals>100||typeof s.musicMuted!=='boolean'||typeof s.vocalsMuted!=='boolean'||!Number.isInteger(s.pitch)||s.pitch< -6||s.pitch>6||typeof s.speed!=='number'||!Number.isFinite(s.speed)||s.speed<.5||s.speed>2||Math.abs(s.speed*10-Math.round(s.speed*10))>1e-8)return null;
  }
  return {trackId:p[1]};
 }catch{return null}
}
