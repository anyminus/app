export type AudioOutputMode='auto'|'standard'|'carplay-native-close';
export const audioOutputKey='anyminus:audio-output-mode';
const experimentKey='anyminus:carplay-experiment-device-v2';
const retiredModes=['carplay','carplay-native-close','carplay-native-44','carplay-session-reset','carplay-web-44','carplay-buffer','carplay-aac-48','carplay-aac-44'];
export const isNativeMode=(mode:AudioOutputMode)=>mode==='carplay-native-close';
let memoryMode:AudioOutputMode='auto',memoryNative=false;
let activeStorage:Pick<Storage,'getItem'|'setItem'>|undefined;
export const isCarPlayMode=(mode:AudioOutputMode)=>isNativeMode(mode);
function localNative(){try{return retiredModes.includes(localStorage.getItem(experimentKey)??'')}catch{return memoryNative}}
export function activateAudioOutputStorage(storage:Pick<Storage,'getItem'|'setItem'>){activeStorage=storage;memoryMode='auto';return readAudioOutputMode()}
export function readAudioOutputMode():AudioOutputMode{if(localNative())return 'carplay-native-close';try{const value=(activeStorage??localStorage).getItem(audioOutputKey);if(value==='carplay'||value==='carplay-native-close')return 'carplay-native-close';if(value==='auto'||value==='standard')return value;}catch{}return memoryMode==='carplay-native-close'?'auto':memoryMode;}
export function saveAudioOutputMode(value:string,storage:Pick<Storage,'setItem'>=activeStorage??localStorage):AudioOutputMode{
 const mode:AudioOutputMode=retiredModes.includes(value)?'carplay-native-close':value==='standard'?value:'auto';
 memoryNative=isNativeMode(mode);
 try{if(memoryNative)localStorage.setItem(experimentKey,'carplay-native-close');else localStorage.removeItem(experimentKey);localStorage.removeItem('anyminus:carplay-hifi-device-v1');localStorage.removeItem('anyminus:carplay-native-device-v1')}catch{}
 memoryMode=mode;
 if(!memoryNative)try{storage.setItem(audioOutputKey,mode)}catch{}
 return mode;
}
export function audioSessionAvailable(){try{return !!(navigator as Navigator&{audioSession?:{type:string}}).audioSession}catch{return false}}
