export const experimentalOutputModes=['carplay-native-close','carplay-native-44','carplay-session-reset','carplay-web-44','carplay-buffer','carplay-aac-48','carplay-aac-44'] as const;
type ExperimentalMode=typeof experimentalOutputModes[number];
export type AudioOutputMode='auto'|'standard'|'carplay'|ExperimentalMode;
export const audioOutputKey='anyminus:audio-output-mode';
const experimentKey='anyminus:carplay-experiment-device-v2';
const isExperiment=(value:unknown):value is ExperimentalMode=>experimentalOutputModes.some(mode=>mode===value);
export const isNativeMode=(mode:AudioOutputMode)=>mode==='carplay-native-close'||mode==='carplay-native-44'||mode==='carplay-aac-48'||mode==='carplay-aac-44';
export const isAacMode=(mode:AudioOutputMode)=>mode==='carplay-aac-48'||mode==='carplay-aac-44';
export const outputSampleRate=(mode:AudioOutputMode)=>mode==='carplay-native-44'||mode==='carplay-web-44'||mode==='carplay-aac-44'?44100:mode==='carplay-native-close'||mode==='carplay-aac-48'?48000:undefined;
let memoryMode:AudioOutputMode='auto',memoryExperiment:ExperimentalMode|null=null;
let activeStorage:Pick<Storage,'getItem'|'setItem'>|undefined;
export const isCarPlayMode=(mode:AudioOutputMode)=>mode==='carplay'||isExperiment(mode);
function localExperiment(){try{const value=localStorage.getItem(experimentKey);return isExperiment(value)?value:null}catch{return memoryExperiment}}
export function activateAudioOutputStorage(storage:Pick<Storage,'getItem'|'setItem'>){activeStorage=storage;memoryMode='auto';return readAudioOutputMode()}
export function readAudioOutputMode():AudioOutputMode{const exp=localExperiment();if(exp)return exp;try{const value=(activeStorage??localStorage).getItem(audioOutputKey);if(value==='auto'||value==='standard'||value==='carplay')return value;}catch{}return isExperiment(memoryMode)?'auto':memoryMode;}
export function saveAudioOutputMode(value:string,storage:Pick<Storage,'setItem'>=activeStorage??localStorage):AudioOutputMode{
 const mode:AudioOutputMode=isExperiment(value)||value==='standard'||value==='carplay'?value:'auto';
 memoryExperiment=isExperiment(mode)?mode:null;
 try{if(memoryExperiment)localStorage.setItem(experimentKey,memoryExperiment);else localStorage.removeItem(experimentKey);localStorage.removeItem('anyminus:carplay-hifi-device-v1');localStorage.removeItem('anyminus:carplay-native-device-v1')}catch{}
 memoryMode=mode;
 if(!isExperiment(mode))try{storage.setItem(audioOutputKey,mode)}catch{}
 return mode;
}
export function audioSessionAvailable(){try{return !!(navigator as Navigator&{audioSession?:{type:string}}).audioSession}catch{return false}}
