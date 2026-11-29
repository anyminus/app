export const bleedModes=['off','system','anyminus'] as const;
export type BleedMode=typeof bleedModes[number];
const key='anyminus:recording-bleed-mode-v1';
export function loadBleedMode():BleedMode{try{const v=localStorage.getItem(key);return v==='system'||v==='anyminus'?v:'off'}catch{return 'off'}}
export function saveBleedMode(mode:BleedMode){try{localStorage.setItem(key,mode)}catch{}}
export const micPreferences=(mode:BleedMode)=>({echoCancellation:mode==='system',noiseSuppression:false,autoGainControl:false});
export async function attachMusicBleed(ctx:AudioContext,mic:AudioNode,reference:AudioNode){
 if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')throw Error('AudioWorklet unavailable');
 let timer:number|undefined;
 try{await Promise.race([ctx.audioWorklet.addModule(new URL('./music-bleed-worklet.js',document.baseURI).href),new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(Error('Echo cancellation initialization timeout')),3000)})])}finally{clearTimeout(timer)}
 const node=new AudioWorkletNode(ctx,'anyminus-music-bleed',{numberOfInputs:2,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit',channelInterpretation:'speakers'});
 const close=()=>{node.onprocessorerror=null;try{mic.disconnect(node)}catch{}try{reference.disconnect(node)}catch{}node.disconnect();node.port.close()};
 try{mic.connect(node,0,0);reference.connect(node,0,1);return {node,close}}catch(e){close();throw e}
}
