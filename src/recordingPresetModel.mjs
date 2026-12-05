// Compact, versioned public preferences only. Never accepts arbitrary keys.
const prefix='rp1_';
const versionPattern=/^\d{1,10}\.\d{1,10}\.\d{1,10}(?:\+\d{1,15}\.\d{1,15})?$/;
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const bool=v=>typeof v==='boolean';
const syncMode=v=>['auto','manual','off'].includes(v);
export function decodeRecordingPreset(value){
 if(typeof value!=='string'||value.length>512||!/^rp1_[A-Za-z0-9_-]+$/.test(value))return null;
 try{
  const b=value.slice(prefix.length).replaceAll('-','+').replaceAll('_','/');const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(b+'='.repeat((4-b.length%4)%4)),x=>x.charCodeAt(0))));
  if(!Array.isArray(p)||p.length!==21)return null;
  const [version,channel,music,voice,boostDb,echo,reverb,sm,sd,cm,cd,monitorBoost,enabled,offsetDb,smartLatency,hifi,mastering,masterTarget,bleed,vocalMonitorVolume,vocalMonitorPreferred]=p;
  if(typeof version!=='string'||!versionPattern.test(version)||!['production','experimental'].includes(channel)||![music,voice,echo,reverb,vocalMonitorVolume].every(v=>integer(v,0,100))||!integer(boostDb,0,12)||!syncMode(sm)||!syncMode(cm)||![sd,cd].every(v=>integer(v,0,500)&&v%10===0)||![monitorBoost,enabled,smartLatency,mastering,vocalMonitorPreferred].every(bool)||!integer(offsetDb,-6,6)||!['standard','rebuild','stream','auto','reset','music'].includes(hifi)||!integer(masterTarget,-24,-8)||!['off','system','anyminus'].includes(bleed))return null;
  return {version,channel,levels:{music,voice},effects:{boostDb,echo,reverb},sync:{mode:sm,manualMs:sd},carplaySync:{mode:cm,manualMs:cd},monitorBoost,smart:{enabled,offsetDb},smartLatency,hifi,mastering,masterTarget,bleed,vocalMonitorVolume,vocalMonitorPreferred};
 }catch{return null}
}
export function encodeRecordingPreset(p){
 const arr=[p.version,p.channel,p.levels.music,p.levels.voice,p.effects.boostDb,p.effects.echo,p.effects.reverb,p.sync.mode,p.sync.manualMs,p.carplaySync.mode,p.carplaySync.manualMs,p.monitorBoost,p.smart.enabled,p.smart.offsetDb,p.smartLatency,p.hifi,p.mastering,p.masterTarget,p.bleed,p.vocalMonitorVolume,p.vocalMonitorPreferred];
 const payload=prefix+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(arr)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 if(!decodeRecordingPreset(payload))throw Error('Invalid recording preset');return payload;
}
export function compatibleRecordingPreset(p,version,channel){return !!p&&p.version===version&&p.channel===channel}
export function recordingPresetPath(payload){return '/recording-preset?data='+payload}
export function readRecordingPresetHash(hash){if(typeof hash!=='string'||!hash.startsWith('#/recording-preset?'))return null;const q=new URLSearchParams(hash.slice(hash.indexOf('?')+1));return decodeRecordingPreset(q.get('data'))}
