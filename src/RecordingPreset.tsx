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
export function RecordingPresetShare({values,disabled,telegramMode}:{values:Values;disabled:boolean;telegramMode:'checking'|'mini'|'browser'}){
 const [open,setOpen]=useState(false),[status,setStatus]=useState('');
 let payload='';try{payload=encodeRecordingPreset({...values,version,channel:anyminusChannel})}catch{}
 const path=payload?recordingPresetPath(payload):'';
 const currentUrl=()=>path?appShareUrl(path,telegramMode,location.href):null;
 const url=currentUrl();
 const telegram=payload&&anyminusChannel==='production'?miniAppRecordingPresetUrl(payload):null;
 const browser=appShareTarget(telegramMode,location.href)==='browser';
 async function copy(value:string|null){if(!value){setStatus(trUi('Не удалось подготовить ссылку.'));return}try{await navigator.clipboard.writeText(value);setStatus(trUi('Ссылка скопирована'))}catch{setStatus(trUi('Не удалось скопировать ссылку. Выделите её вручную.'))}}
 async function share(){const value=currentUrl();if(!value){setStatus(trUi('Не удалось подготовить ссылку.'));return}if(!navigator.share){await copy(value);return}try{await navigator.share({title:trUi('Настройки звука видеозаписи'),url:value})}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))await copy(currentUrl())}}
 return <div className="audio-setting-item"><Button variant="secondary" disabled={disabled||!url} onClick={()=>{setOpen(v=>!v);setStatus('')}} aria-expanded={open}><Share2 size={18}/>{trUi('Поделиться настройками звука')}</Button>{open&&<div className="audio-advanced-body"><p>{trUi('Получатель сможет применить настройки только в той же версии приложения.')}</p><p className="metadata">v{version}</p><ShareLinkField url={url} label={trUi('Ссылка на настройки звука')}/><Button variant="primary" disabled={!url} onClick={()=>void share()}><Share2 size={18}/>{trUi('Поделиться')}</Button><Button variant="secondary" disabled={!url} onClick={()=>void copy(currentUrl())}><Copy size={18}/>{trUi('Копировать ссылку')}</Button>{browser&&telegram&&<><input className="share-link" aria-label={trUi('Ссылка на настройки для Telegram')} value={telegram} readOnly onFocus={e=>e.currentTarget.select()}/><Button variant="secondary" onClick={()=>void copy(telegram)}><Copy size={18}/>{trUi('Копировать ссылку для Telegram')}</Button></>}<p role="status">{status}</p></div>}</div>
}
function applyPreset(p:Preset,token:string|null){
 const patch:Partial<RecordingAudioProfile>={levels:p.levels,effects:p.effects,sync:p.sync,carplaySync:p.carplaySync,monitorBoost:p.monitorBoost,smart:p.smart,smartLatency:p.smartLatency,hifi:p.hifi==='music'?'standard':p.hifi,mastering:p.mastering,vocalMonitorVolume:p.vocalMonitorVolume,vocalMonitorPreferred:p.vocalMonitorPreferred};
 // Queue an explicit patch; never import identity, audio devices, permissions or files.
 if(token){if(!queueRecordingPatch(token,patch))throw Error('Account unavailable')}
 else{saveRecordingLevels(p.levels);saveVoiceEffects(p.effects);saveSync(p.sync,'standard');saveSync(p.carplaySync,'carplay-native-close');saveMonitorBoost(p.monitorBoost);saveSmartVocal(p.smart);saveSmartLatency(p.smartLatency);saveHiFiMode(p.hifi==='music'?'standard':p.hifi);saveMastering(p.mastering);saveGuestMonitor(p.vocalMonitorVolume,p.vocalMonitorPreferred)}
 setMusicSessionOverride(p.hifi==='music');saveMasterTarget(p.masterTarget);saveBleedMode(p.bleed);
}
export function RecordingPresetImport({token,ready,onApplied}:{token:string|null;ready:boolean;onApplied:()=>void}){
 const [hash,setHash]=useState(()=>location.hash),[error,setError]=useState('');
 useEffect(()=>{const change=()=>{setHash(location.hash);setError('')};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);
 if(!hash.startsWith('#/recording-preset?')||!ready)return null;
 const p=readRecordingPresetHash(hash) as Preset|null,match=compatibleRecordingPreset(p,version,anyminusChannel);
 const close=()=>{location.hash='#/home';setHash('#/home')};
 const yes=()=>{if(!p||!compatibleRecordingPreset(p,version,anyminusChannel)||location.hash!==hash)return;try{applyPreset(p,token);close();onApplied()}catch{setError(trUi('Не удалось применить настройки звука.'))}};
 const label=trUi('Применить настройки звука?');
 return <BottomSheet label={label} onClose={close}><h2>{label}</h2>{!p?<p role="alert">{trUi('Ссылка на настройки повреждена или недействительна.')}</p>:<><p>{trUi('Версия отправителя')}: {p.version}</p><p>{trUi('Ваша версия')}: {version}</p>{!match?<p role="alert">{trUi('Версии приложения не совпадают. Настройки не будут применены. Обновите приложение или попросите новую ссылку.')}</p>:<><p>{trUi('Текущие настройки звука видеозаписи будут заменены.')}</p><dl><dt>{trUi('Музыка в записи')}</dt><dd>{p.levels.music}%</dd><dt>{trUi('Голос в записи')}</dt><dd>{p.levels.voice}%</dd><dt>{trUi('Эхо')}</dt><dd>{p.effects.echo}%</dd><dt>{trUi('Реверберация')}</dt><dd>{p.effects.reverb}%</dd><dt>{trUi('Усиление голоса')}</dt><dd>+{p.effects.boostDb} dB</dd><dt>{trUi('Целевая громкость видео')}</dt><dd>{p.mastering?p.masterTarget+' LUFS':trUi('Выкл.')}</dd><dt>{trUi('Режим звука при записи')}</dt><dd>{trUi(hifiLabels[p.hifi])}</dd></dl><p className="metadata">{trUi('Мониторинг микрофона не включается автоматически.')}</p>{error&&<p role="alert">{error}</p>}<Button variant="primary" onClick={yes}>{trUi('Да')}</Button></>}</>}<Button variant="secondary" onClick={close}>{trUi(match?'Нет':'Закрыть')}</Button></BottomSheet>
}
