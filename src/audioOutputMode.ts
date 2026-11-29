export type AudioOutputMode='auto'|'standard'|'carplay'|'carplay-hifi';
export const audioOutputKey='anyminus:audio-output-mode';
// Experimental hardware route is device-local; the server's existing profile
// enum and other devices' saved settings remain unchanged.
const hiFiKey='anyminus:carplay-hifi-device-v1';
let memoryMode:AudioOutputMode='auto',memoryHiFi=false;
let activeStorage:Pick<Storage,'getItem'|'setItem'>|undefined;
export const isCarPlayMode=(mode:AudioOutputMode)=>mode==='carplay'||mode==='carplay-hifi';
function localHiFi(){try{return localStorage.getItem(hiFiKey)==='true'}catch{return memoryHiFi}}
export function activateAudioOutputStorage(storage:Pick<Storage,'getItem'|'setItem'>){activeStorage=storage;memoryMode='auto';return readAudioOutputMode()}
export function readAudioOutputMode():AudioOutputMode{if(localHiFi())return 'carplay-hifi';try{const value=(activeStorage??localStorage).getItem(audioOutputKey);if(value==='auto'||value==='standard'||value==='carplay')return value;}catch{}return memoryMode==='carplay-hifi'?'auto':memoryMode;}
export function saveAudioOutputMode(value:string,storage:Pick<Storage,'setItem'>=activeStorage??localStorage):AudioOutputMode{
 const mode:AudioOutputMode=value==='standard'||value==='carplay'||value==='carplay-hifi'?value:'auto';
 memoryHiFi=mode==='carplay-hifi';try{if(memoryHiFi)localStorage.setItem(hiFiKey,'true');else localStorage.removeItem(hiFiKey)}catch{}
 memoryMode=mode;
 if(mode!=='carplay-hifi')try{storage.setItem(audioOutputKey,mode)}catch{}
 return mode;
}
export function audioSessionAvailable(){try{return !!(navigator as Navigator&{audioSession?:{type:string}}).audioSession}catch{return false}}
