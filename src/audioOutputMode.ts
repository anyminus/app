export type AudioOutputMode='auto'|'standard'|'carplay';
export const audioOutputKey='anyminus:audio-output-mode';
let memoryMode:AudioOutputMode='auto';
let activeStorage:Pick<Storage,'getItem'|'setItem'>|undefined;
export function activateAudioOutputStorage(storage:Pick<Storage,'getItem'|'setItem'>){activeStorage=storage;memoryMode='auto';return readAudioOutputMode()}
export function readAudioOutputMode():AudioOutputMode{try{const value=(activeStorage??localStorage).getItem(audioOutputKey);if(value==='auto'||value==='standard'||value==='carplay')return value;}catch{}return memoryMode;}
export function saveAudioOutputMode(value:string,storage:Pick<Storage,'setItem'>=activeStorage??localStorage):AudioOutputMode{const mode:AudioOutputMode=value==='standard'||value==='carplay'?value:'auto';memoryMode=mode;try{storage.setItem(audioOutputKey,mode)}catch{}return mode;}
export function audioSessionAvailable(){try{return !!(navigator as Navigator&{audioSession?:{type:string}}).audioSession}catch{return false}}
