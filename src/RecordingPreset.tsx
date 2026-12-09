import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {renderDefaultRecordingPresetShare} from './interface-templates/default/RecordingPresetShareView';
import {renderDefaultRecordingPresetImport} from './interface-templates/default/RecordingPresetImportView';
import {useEffect,useState} from 'react';
import {Button,BottomSheet} from './design-system';
import {t as trUi} from './i18n.mjs';
import {appShareUrl,appShareTarget,miniAppRecordingPresetUrl} from './miniAppLinks.mjs';
import {ShareLinkField} from './ShareLinkField';
import {anyminusChannel} from '../package.json';
import {encodeRecordingPreset,readRecordingPresetHash,compatibleRecordingPreset,recordingPresetPath} from './recordingPresetModel.mjs';
import {readAccountRecording,queueRecordingPatch,saveGuestMonitor,type RecordingAudioProfile} from './recordingAccount';
import {saveRecordingLevels,saveVoiceEffects,saveSync,saveMonitorBoost,type RecordingLevels,type VoiceEffects,type SyncSettings} from './recordingSync';
import {saveHiFiMode,setMusicSessionOverride,hifiLabels,type HiFiMode} from './hiFiCapture';
import {saveMastering,saveMasterTarget} from './smartMastering';
import {saveSmartVocal,type SmartVocalSettings} from './smartVocal';
import {saveSmartLatency} from './smartLatency';
import {saveBleedMode,type BleedMode} from './musicBleed';
import {Share2,Copy} from 'lucide-react';
type Values={levels:RecordingLevels;effects:VoiceEffects;sync:SyncSettings;carplaySync:SyncSettings;monitorBoost:boolean;smart:SmartVocalSettings;smartLatency:boolean;hifi:HiFiMode;mastering:boolean;masterTarget:number;bleed:BleedMode;vocalMonitorVolume:number;vocalMonitorPreferred:boolean};
type Preset=Values&{version:string;channel:string};
const version=__ANYMINUS_VERSION__;
function useRecordingPresetShareController({values,disabled,telegramMode}:{values:Values;disabled:boolean;telegramMode:'checking'|'mini'|'browser'}){
 const [open,setOpen]=useState(false),[status,setStatus]=useState('');
 let payload='';try{payload=encodeRecordingPreset({...values,version,channel:anyminusChannel})}catch{}
 const path=payload?recordingPresetPath(payload):'';
 const currentUrl=()=>path?appShareUrl(path,telegramMode,location.href):null;
 const url=currentUrl();
 const telegram=payload&&anyminusChannel==='production'?miniAppRecordingPresetUrl(payload):null;
 const browser=appShareTarget(telegramMode,location.href)==='browser';
 async function copy(value:string|null){if(!value){setStatus(trUi('Не удалось подготовить ссылку.'));return}try{await navigator.clipboard.writeText(value);setStatus(trUi('Ссылка скопирована'))}catch{setStatus(trUi('Не удалось скопировать ссылку. Выделите её вручную.'))}}
 async function share(){const value=currentUrl();if(!value){setStatus(trUi('Не удалось подготовить ссылку.'));return}if(!navigator.share){await copy(value);return}try{await navigator.share({title:trUi('Настройки звука видеозаписи'),url:value})}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))await copy(currentUrl())}}
 return {disabled,url,open,setOpen,setStatus,version,share,copy,currentUrl,browser,telegram,status};
}
export type RecordingPresetShareViewModel=ReturnType<typeof useRecordingPresetShareController>;
export function RecordingPresetShare(props:Parameters<typeof useRecordingPresetShareController>[0]){
 const templateId=useInterfaceTemplateId();const model=useRecordingPresetShareController(props);
 return resolveInterfaceView(templateId,{default:renderDefaultRecordingPresetShare})(model);
}
function applyPreset(p:Preset,token:string|null){
 const patch:Partial<RecordingAudioProfile>={levels:p.levels,effects:p.effects,sync:p.sync,carplaySync:p.carplaySync,monitorBoost:p.monitorBoost,smart:p.smart,smartLatency:p.smartLatency,hifi:p.hifi==='music'?'standard':p.hifi,mastering:p.mastering,vocalMonitorVolume:p.vocalMonitorVolume,vocalMonitorPreferred:p.vocalMonitorPreferred};
 // Queue an explicit patch; never import identity, audio devices, permissions or files.
 if(token){if(!queueRecordingPatch(token,patch))throw Error('Account unavailable')}
 else{saveRecordingLevels(p.levels);saveVoiceEffects(p.effects);saveSync(p.sync,'standard');saveSync(p.carplaySync,'carplay-native-close');saveMonitorBoost(p.monitorBoost);saveSmartVocal(p.smart);saveSmartLatency(p.smartLatency);saveHiFiMode(p.hifi==='music'?'standard':p.hifi);saveMastering(p.mastering);saveGuestMonitor(p.vocalMonitorVolume,p.vocalMonitorPreferred)}
 setMusicSessionOverride(p.hifi==='music');saveMasterTarget(p.masterTarget);saveBleedMode(p.bleed);
}
function useRecordingPresetImportController({token,ready,onApplied}:{token:string|null;ready:boolean;onApplied:()=>void}){
 const [hash,setHash]=useState(()=>location.hash),[error,setError]=useState('');
 useEffect(()=>{const change=()=>{setHash(location.hash);setError('')};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);
 if(!hash.startsWith('#/recording-preset?')||!ready)return null;
 const p=readRecordingPresetHash(hash) as Preset|null,match=compatibleRecordingPreset(p,version,anyminusChannel);
 const close=()=>{location.hash='#/home';setHash('#/home')};
 const yes=()=>{if(!p||!compatibleRecordingPreset(p,version,anyminusChannel)||location.hash!==hash)return;try{applyPreset(p,token);close();onApplied()}catch{setError(trUi('Не удалось применить настройки звука.'))}};
 const label=trUi('Применить настройки звука?');
 return {label,close,p,version,match,error,yes};
}
export type RecordingPresetImportViewModel=NonNullable<ReturnType<typeof useRecordingPresetImportController>>;
export function RecordingPresetImport(props:Parameters<typeof useRecordingPresetImportController>[0]){
 const templateId=useInterfaceTemplateId();const model=useRecordingPresetImportController(props);
 if(!model)return null;
 return resolveInterfaceView(templateId,{default:renderDefaultRecordingPresetImport})(model);
}
