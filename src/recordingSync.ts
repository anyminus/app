import {t as trUi} from './i18n.mjs';
import {readAudioOutputMode,isCarPlayMode,type AudioOutputMode} from './audioOutputMode';
export type SyncMode='auto'|'manual'|'off';
export type SyncSettings={mode:SyncMode;manualMs:number};
export type AudioDiagnostics={micLabel:string;inputMs:number|null;baseMs:number|null;outputMs:number|null;sampleRate:number|null;micRate:number|null;channels:number|null;sinkId:string|null;outputMode?:AudioOutputMode};
export const defaultSync:SyncSettings={mode:'auto',manualMs:150};
const validMs=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?Math.round(value*1000):null;
export function boundedDelay(ms:number){return Number.isFinite(ms)?Math.max(0,Math.min(500,Math.round(ms/10)*10)):0;}
export function readAudioDiagnostics(ctx:AudioContext|null,track?:MediaStreamTrack,outputMode:AudioOutputMode='standard'):AudioDiagnostics{
 let s:MediaTrackSettings&{latency?:number}={};try{s=track?.getSettings()??{};}catch{}
 const sink=(ctx as (AudioContext&{sinkId?:unknown})|null)?.sinkId;
 return {outputMode,micLabel:track?.label||trUi('Не определён'),inputMs:validMs(s.latency),baseMs:validMs(ctx?.baseLatency),outputMs:validMs(ctx?.outputLatency),sampleRate:ctx?.sampleRate??null,micRate:s.sampleRate??null,channels:s.channelCount??null,sinkId:typeof sink==='string'&&sink!==''&&sink!=='default'&&sink!=='communications'?sink:null};
}
export const defaultCarPlayDelay=300;
export function usesCarPlayEstimate(info:AudioDiagnostics){return (info.outputMode!==undefined&&isCarPlayMode(info.outputMode))&&(info.outputMs===null||info.outputMs<40);}
export function resolveDelay(settings:SyncSettings,info:AudioDiagnostics){
 if(settings.mode==='off')return 0;
 if(settings.mode==='manual')return boundedDelay(settings.manualMs);
 // A known output estimate is necessary; neither mic type nor device name
 // proves that headphones are in use. Ignore very small estimates.
 // Explicitly selected compatibility mode is not proof of physical CarPlay.
 // A tiny/missing estimate in this mode may omit transport latency; use the
 // user's saved calibration, never present it as a measured route delay.
 if(usesCarPlayEstimate(info))return boundedDelay(settings.manualMs);
 if(info.outputMs===null||info.outputMs===0)return 0;
 const total=info.outputMs+(info.baseMs??0)+(info.inputMs??0);
 return total<40?0:boundedDelay(total);
}
// Experimental residual correction from the owner's CarPlay listening comparison.
export const carPlayResidualCorrectionMs=60;
export function resolveRecordingDelay(settings:SyncSettings,info:AudioDiagnostics,calibration:{ms:number;confidence:number}|null,voiceActive:boolean,boostListening:boolean){
 const processingAllowanceMs=calibration?((voiceActive?6:0)+(boostListening?6:0)):0;
 const baseDelayMs=calibration?Math.min(2000,calibration.ms+processingAllowanceMs):resolveDelay(settings,info);
 const correctionMs=settings.mode==='auto'&&isCarPlayMode(info.outputMode??'standard')?carPlayResidualCorrectionMs:0;
 const source=calibration?'acoustic':settings.mode==='off'?'off':settings.mode==='manual'?'manual':usesCarPlayEstimate(info)?'carplay-estimate':info.outputMs===null||info.outputMs===0?'unavailable':'browser-estimate';
 return {source,baseDelayMs,processingAllowanceMs,correctionMs,delayMs:baseDelayMs+correctionMs,voiceRelativeOffsetMs:-correctionMs};
}
const syncKey=(mode:AudioOutputMode)=>isCarPlayMode(mode)?'anyminus.video.sync.carplay.v1':'anyminus.video.sync.v1';
export function loadSync(mode=readAudioOutputMode()):SyncSettings{try{const s=JSON.parse(localStorage.getItem(syncKey(mode))??'null');if(s&&['auto','manual','off'].includes(s.mode)&&typeof s.manualMs==='number'&&Number.isFinite(s.manualMs))return {mode:s.mode,manualMs:boundedDelay(s.manualMs)};}catch{}return {...defaultSync,manualMs:isCarPlayMode(mode)?defaultCarPlayDelay:defaultSync.manualMs};}
export function saveSync(settings:SyncSettings,mode=readAudioOutputMode()){try{localStorage.setItem(syncKey(mode),JSON.stringify(settings));}catch{}}
export type ClockSample={time:number;position:number;revision:number};
export function delayedClock(history:ClockSample[],sample:ClockSample,delayMs:number){
 if(!delayMs){history.length=0;return sample;}
 history.push(sample);const target=sample.time-delayMs;
 while(history.length>1&&history[1].time<=target)history.shift();
 const a=history[0],b=history[1];
 if(!b||a.time>=target||a.revision!==b.revision)return a;
 const f=Math.max(0,Math.min(1,(target-a.time)/(b.time-a.time||1)));
 return {...a,position:a.position+(b.position-a.position)*f};
}

export type RecordingLevels={music:number;voice:number};
export const defaultRecordingLevels:RecordingLevels={music:70,voice:100};
export function boundedLevel(value:unknown,fallback:number){return typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):fallback;}
export function recordingGains(levels:RecordingLevels){
 // Independent recording faders. Preserve accompaniment at unity when set to 100%.
 // Voice at 100% is unity; separate microphone calibration and peak protection handle input sensitivity.
 return {music:boundedLevel(levels.music,70)/100,voice:boundedLevel(levels.voice,100)/100};
}
const recordingLevelsKey='anyminus.video.levels.v1';
export function loadRecordingLevels():RecordingLevels{try{const v=JSON.parse(localStorage.getItem(recordingLevelsKey)??'null');if(v)return {music:boundedLevel(v.music,70),voice:boundedLevel(v.voice,100)};const old=JSON.parse(localStorage.getItem('anyminus:prototype:recording-levels-hq-v1')??'null');if(old){const next={music:boundedLevel(old.music,70),voice:boundedLevel(old.voice,100)};saveRecordingLevels(next);return next;}return {...defaultRecordingLevels};}catch{}return {...defaultRecordingLevels};}
export function saveRecordingLevels(value:RecordingLevels){try{localStorage.setItem(recordingLevelsKey,JSON.stringify(value));}catch{}}

export const monitorBoostGain=Math.pow(10,3/20);
const monitorBoostKey='anyminus.video.monitor-boost.v1';
export function loadMonitorBoost(){try{return localStorage.getItem(monitorBoostKey)==='true'}catch{return false}}
export function saveMonitorBoost(value:boolean){try{localStorage.setItem(monitorBoostKey,String(value))}catch{}}

export type VoiceEffects={boostDb:number;echo:number;reverb:number};
export const defaultVoiceEffects:VoiceEffects={boostDb:3,echo:10,reverb:10};
// Only the explicitly specified take parameters are overridden. Echo/reverb and output routing remain independent.
export function headphoneRecordingPreset(headphones:boolean,effects:VoiceEffects){return {levels:{music:headphones?80:100,voice:100},effects:{...effects,boostDb:headphones?0:3},smart:{enabled:true,offsetDb:0},mastering:false,smartLatency:true};}
export function boundedVoiceEffects(value:Partial<VoiceEffects>|null|undefined):VoiceEffects{return {boostDb:typeof value?.boostDb==='number'&&Number.isFinite(value.boostDb)?Math.max(0,Math.min(12,Math.round(value.boostDb))):0,echo:boundedLevel(value?.echo,0),reverb:boundedLevel(value?.reverb,0)};}
const voiceEffectsKey='anyminus.video.voice-effects.v1';
export function loadVoiceEffects():VoiceEffects{try{return boundedVoiceEffects(JSON.parse(localStorage.getItem(voiceEffectsKey)??'null')??defaultVoiceEffects)}catch{return {...defaultVoiceEffects}}}
export function saveVoiceEffects(value:VoiceEffects){try{localStorage.setItem(voiceEffectsKey,JSON.stringify(boundedVoiceEffects(value)))}catch{}}
