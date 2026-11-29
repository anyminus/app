export type AudioOutputMode='auto'|'standard'|'carplay'|'carplay-hifi'|'carplay-native';
export const audioOutputKey='anyminus:audio-output-mode';
// Experimental hardware route is device-local; the server's existing profile
// enum and other devices' saved settings remain unchanged.
const hiFiKey='anyminus:carplay-hifi-device-v1',nativeKey='anyminus:carplay-native-device-v1';
let memoryMode:AudioOutputMode='auto',memoryHiFi=false,memoryNative=false;
let activeStorage:Pick<Storage,'getItem'|'setItem'>|undefined;
export const isCarPlayMode=(mode:AudioOutputMode)=>mode==='carplay'||mode==='carplay-hifi'||mode==='carplay-native';
function localHiFi(){try{return localStorage.getItem(hiFiKey)==='true'}catch{return memoryHiFi}}
export function activateAudioOutputStorage(storage:Pick<Storage,'getItem'|'setItem'>){activeStorage=storage;memoryMode='auto';return readAudioOutputMode()}
function localNative(){try{return localStorage.getItem(nativeKey)==='true'}catch{return memoryNative}}
export function readAudioOutputMode():AudioOutputMode{if(localNative())return 'carplay-native';if(localHiFi())return 'carplay-hifi';try{const value=(activeStorage??localStorage).getItem(audioOutputKey);if(value==='auto'||value==='standard'||value==='carplay')return value;}catch{}return memoryMode==='carplay-hifi'||memoryMode==='carplay-native'?'auto':memoryMode;}
export function saveAudioOutputMode(value:string,storage:Pick<Storage,'setItem'>=activeStorage??localStorage):AudioOutputMode{
 const mode:AudioOutputMode=value==='standard'||value==='carplay'||value==='carplay-hifi'||value==='carplay-native'?value:'auto';
 memoryHiFi=mode==='carplay-hifi';memoryNative=mode==='carplay-native';try{if(memoryHiFi)localStorage.setItem(hiFiKey,'true');else localStorage.removeItem(hiFiKey);if(memoryNative)localStorage.setItem(nativeKey,'true');else localStorage.removeItem(nativeKey)}catch{}
 memoryMode=mode;
 if(mode!=='carplay-hifi'&&mode!=='carplay-native')try{storage.setItem(audioOutputKey,mode)}catch{}
 return mode;
}
export function audioSessionAvailable(){try{return !!(navigator as Navigator&{audioSession?:{type:string}}).audioSession}catch{return false}}
