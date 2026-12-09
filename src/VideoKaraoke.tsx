import {tryOpenExternalInMiniApp} from './miniAppLinks.mjs';
import {videoKaraokeViews} from './interface-templates/registries/VideoKaraoke';
import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {type SocialPlatform} from './design-system';
import {api,origin} from './catalog';
import {nativeShareClient,normalizePreparedShare,supportsPreparedShare} from './shareReferral.mjs';
import {prepareStoryFile} from './storyCompression';
import {desktopRecordingClient,nativeRecordingDownloadSupported,normalizeRecordingDownload,nativeRecordingStorySupported,normalizeRecordingStory,recordingStoryAllowed,requestRecordingStory,storyMaxBytes} from './recordingStory.mjs';
import {getLanguage} from './i18n.mjs';
import {t as trUi} from './i18n.mjs';
import {useEffect,useImperativeHandle,useLayoutEffect,useRef,useState,type RefObject,type Ref,type CSSProperties} from 'react';
import {Video,Download} from 'lucide-react';
import {readAccountRecording,useRecordingAccount,readGuestMonitor,saveGuestMonitor,readGuestVideoOptions,saveGuestVideoOptions,VIDEO_MASK_ENABLED} from './recordingAccount';
import {readAudioOutputMode,isCarPlayMode} from './audioOutputMode';
import {outputEvidence} from './routeDiagnostics';
import {RemoteAudio,playbackSession} from './RemoteAudio';
import {loadHiFiMode,saveHiFiMode,musicSessionOverride,setMusicSessionOverride,type HiFiMode} from './hiFiCapture';
import {loadMastering,saveMastering,loadMasterTarget,saveMasterTarget,masterRecording,type MasteringStats} from './smartMastering';
import {loadSmartLatency,saveSmartLatency} from './smartLatency';
import {loadSmartVocal,saveSmartVocal,type SmartVocalSettings,type SmartVocalReading} from './smartVocal';
import {loadSync,saveSync,loadMonitorBoost,saveMonitorBoost,delayedClock,loadRecordingLevels,saveRecordingLevels,loadVoiceEffects,saveVoiceEffects,boundedVoiceEffects,headphoneRecordingPreset,type VoiceEffects,type RecordingLevels,type SyncSettings,type AudioDiagnostics,type ClockSample} from './recordingSync';
import {drawKaraokeFrame,overlaySupported,resetVideoMotion,type TimedLine,type CameraLayout} from './videoOverlay';
import {createFaceMask,type FaceMask,type MaskStatus} from './faceMask';
import {VIDEO_CAPTURE_RATIO,portraitCaptureSize} from './videoCapturePolicy';
import {startStemCapture,type StemKind} from './recordingStems';
import {loadBleedMode,saveBleedMode,micPreferences,type BleedMode} from './musicBleed';
const noVideoLyrics:readonly TimedLine[]=[];
type TakeReport={originMs:number;initial:Record<string,unknown>;events:{atMs:number;kind:string;value:unknown}[];droppedEvents:number;finished?:boolean};
function microphoneReport(track?:MediaStreamTrack){
 let s:MediaTrackSettings&{latency?:number}={};try{s=track?.getSettings()??{}}catch{}
 const label=track?.label??'';
 return {present:!!track,kindHint:/car\s*play/i.test(label)?'carplay':/bluetooth/i.test(label)?'bluetooth':/headset|headphone|airpods/i.test(label)?'headset':/built.in|iphone|ipad/i.test(label)?'built-in':null,sampleRate:s.sampleRate??null,sampleSize:s.sampleSize??null,channels:s.channelCount??null,latencyMs:typeof s.latency==='number'&&Number.isFinite(s.latency)?s.latency*1000:null,echoCancellation:s.echoCancellation??null,noiseSuppression:s.noiseSuppression??null,autoGainControl:s.autoGainControl??null,muted:track?.muted??null,readyState:track?.readyState??null};
}
type Phase='idle'|'permission'|'preview'|'starting'|'recording'|'finishing'|'result';
export type VideoTransport={toggle:()=>void};
export type VideoControlState={phase:Phase;blocked:boolean};
type Props={trackId:string;accountToken?:string|null;telegramMode:'checking'|'mini'|'browser';triggerHost:HTMLDivElement|null;closeHost:HTMLDivElement|null;ref:Ref<VideoTransport>;onTransportReady:(ready:boolean)=>void;onRecordControl:(state:VideoControlState)=>void;audio:RefObject<RemoteAudio|null>;lyrics:readonly TimedLine[];seekRevision:RefObject<number>;playing:boolean;title:string;artist:string;disabled:boolean;onMode:(active:boolean)=>void;onPrepare:()=>Promise<void>;onStart:()=>Promise<boolean|undefined>;onStop:()=>void;onShareSong?:(file:File)=>void};
type Facing='user'|'environment';
const opposite=(facing:Facing):Facing=>facing==='user'?'environment':'user';
type CaptureProfile={fps:number;width:number;height:number;bitrate:number};
const standardProfile:CaptureProfile={fps:30,width:1280,height:720,bitrate:2800000};
const mp4=['video/mp4;codecs=avc1,mp4a.40.2','video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4'];
function appleMobile(){return /iPhone|iPad|iPod/i.test(navigator.platform)||(/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1)||(/Apple/i.test(navigator.vendor)&&/iPhone|iPad|iPod/i.test(navigator.userAgent));}
function requestedProfile():CaptureProfile{
 if(appleMobile())return {...standardProfile};
 const memory=(navigator as Navigator&{deviceMemory?:number}).deviceMemory;
 const cores=navigator.hardwareConcurrency;
 const constrained=(typeof memory==='number'&&memory<=3)||(cores>0&&cores<=4);
 return constrained?{fps:24,width:960,height:540,bitrate:1600000}:{...standardProfile};
}
function cameraProfile(track:MediaStreamTrack,requested:CaptureProfile):CaptureProfile{
 if(appleMobile())return requested;
 let settings:MediaTrackSettings={},capabilities:MediaTrackCapabilities={};
 try{settings=track.getSettings();}catch{}
 try{capabilities=track.getCapabilities?.()??{};}catch{}
 const rates=[settings.frameRate,capabilities.frameRate?.max].filter((v):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0);
 const fps=Math.max(1,Math.min(requested.fps,...rates));
 const actualPixels=(settings.width||requested.width)*(settings.height||requested.height);
 const pixels=Math.min(actualPixels,requested.width*requested.height);
 const bitrate=Math.round(Math.max(500000,Math.min(requested.bitrate,2800000*pixels/(1280*720)*fps/30))/1000)*1000;
 return {...requested,fps,bitrate};
}
const voiceProcessingKeys=['echoCancellation','noiseSuppression','autoGainControl'] as const;
// A plain false is an ideal constraint. If a browser reports it ignored
// that request, try an exact false on the affected track only.
async function verifyMicrophone(track:MediaStreamTrack,mode:BleedMode){
 const wanted=micPreferences(mode);
 const enabled=()=>{try{const settings=track.getSettings();return voiceProcessingKeys.filter(key=>typeof settings[key]==='boolean'&&settings[key]!==wanted[key]);}catch{return [];}};
 const initial=enabled();if(!initial.length)return false;
 let timer:number|undefined;
 try{const constraints=Object.fromEntries(initial.map(key=>[key,{exact:wanted[key]}])) as MediaTrackConstraints;
  await Promise.race([track.applyConstraints(constraints),new Promise<void>(resolve=>{timer=window.setTimeout(resolve,1500)})]);
 }catch{/* Some platforms cannot disable voice processing. */}finally{clearTimeout(timer)}
 return enabled().length>0;
}
function mp4Available(){try{return typeof MediaRecorder==='function'&&(typeof MediaRecorder.isTypeSupported!=='function'||mp4.some(type=>MediaRecorder.isTypeSupported(type)));}catch{return false;}}
function canShareFile(file:File){try{return typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[file]});}catch{return false;}}
const webm=['video/webm;codecs=vp8,opus','video/webm'];
// Feature detection, not a phone model or OS allowlist.
function basicSupport(){
 return window.isSecureContext&&typeof navigator.mediaDevices?.getUserMedia==='function'&&typeof MediaRecorder==='function'&&typeof MediaStream==='function'&&typeof AudioContext==='function'&&typeof AudioContext.prototype.createMediaStreamDestination==='function'&&typeof AudioContext.prototype.createMediaStreamSource==='function'&&typeof HTMLVideoElement.prototype.play==='function';
}
// Android Chromium generally prefers WebM; Safari can use MP4. A positive
// isTypeSupported does not guarantee available hardware/resources at start().
function desktopRecording(mode:Props['telegramMode']){return mode==='mini'&&!appleMobile()&&desktopRecordingClient(nativeShareClient(),navigator.platform,navigator.userAgent)}
function startRecorder(stream:MediaStream,overlay:boolean,profile:CaptureProfile,desktop:boolean){
 let last:unknown;
 for(const mimeType of (appleMobile()?mp4:[...(!desktop&&(overlay||/Android/i.test(navigator.userAgent))?[...webm,...mp4]:[...mp4,...webm]),''])){
  try{
   if(mimeType&&typeof MediaRecorder.isTypeSupported==='function'&&!MediaRecorder.isTypeSupported(mimeType))continue;
   const recorder=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:profile.bitrate,audioBitsPerSecond:256000});
   recorder.start(1000);if(recorder.state!=='recording')throw Error(trUi('Кодировщик не запустился'));return recorder;
  }catch(e){last=e;}
 }
 throw Error((appleMobile()?trUi('Не удалось запустить MP4 на iPhone/iPad: '):trUi('Не удалось запустить кодирование видео: '))+(last instanceof Error?last.message:trUi('нет доступного формата')));
}
function useVideoKaraokeController(props:Props){
 const frameStyle={'--camera-ratio':VIDEO_CAPTURE_RATIO} as CSSProperties;
 const recordingStartedAt=useRef<number|undefined>(undefined);
 const takeReport=useRef<TakeReport|null>(null),headphoneAnswer=useRef<boolean|null>(null),beforeCaptureRoute=useRef<ReturnType<RemoteAudio['recordingPlaybackSnapshot']>|null>(null),lastSmartReading=useRef<SmartVocalReading|null>(null),reportTextArea=useRef<HTMLTextAreaElement|null>(null);
 function noteTake(kind:string,value:unknown){const take=takeReport.current;if(!take||take.finished)return;if(take.events.length>=1000){const index=take.events.findIndex(e=>e.kind==='sample'||e.kind==='settings');if(index<0){take.droppedEvents++;if(kind==='sample'||kind==='settings')return;take.events.shift();}else{take.events.splice(index,1);take.droppedEvents++;}}take.events.push({atMs:Math.round(performance.now()-take.originMs),kind,value});}
 function noteOutputEvidence(){const take=takeReport.current;if(!take)return;void outputEvidence().then(evidence=>{if(takeReport.current===take)noteTake('output-evidence',evidence)}).catch(()=>{});}
 const [phase,setPhase]=useState<Phase>('idle'),[error,setError]=useState(''),[result,setResult]=useState<{url:string;file:File}|null>(null);
 const [viewOpen,setViewOpen]=useState(false);
 const [surveyOpen,setSurveyOpen]=useState(false);
 const [stemFiles,setStemFiles]=useState<{kind:StemKind;url:string;file:File}[]>([]),[stemsPending,setStemsPending]=useState(false);
 const stemTake=useRef<ReturnType<typeof startStemCapture>|null>(null),stemUrls=useRef<string[]>([]),stemVersion=useRef(0),stemPlayers=useRef<Partial<Record<StemKind,HTMLAudioElement>>>({});
 function releaseMediaElement(element:HTMLMediaElement|null|undefined){if(!element)return;element.pause();element.removeAttribute('src');element.srcObject=null;element.load();}
 function clearStems(){stemVersion.current++;stemTake.current?.discard();stemTake.current=null;for(const player of Object.values(stemPlayers.current))releaseMediaElement(player);for(const u of stemUrls.current)URL.revokeObjectURL(u);stemUrls.current=[];if(mounted.current){setStemFiles([]);setStemsPending(false)}}
 function pauseStems(except?:StemKind){for(const [kind,player] of Object.entries(stemPlayers.current))if(kind!==except)player?.pause()}
 function finishStems(){const take=stemTake.current;if(!take)return;take.stop();const version=stemVersion.current;setStemsPending(true);void take.done.then(files=>{if(!mounted.current||version!==stemVersion.current||stemTake.current!==take)return;stemTake.current=null;const rows=files.flatMap(f=>{if(!f)return [];try{const url=URL.createObjectURL(f.file);stemUrls.current.push(url);return [{...f,url}]}catch{return []}});setStemFiles(rows);setStemsPending(false)})}
 const viewer=useRef<HTMLDialogElement|null>(null),viewButton=useRef<HTMLButtonElement|null>(null);
 const [accountInitial]=useState(()=>readAccountRecording(props.accountToken));
 const syncField=isCarPlayMode(readAudioOutputMode())?'carplaySync':'sync';
 const [levels,setLevels]=useState<RecordingLevels>(()=>accountInitial?.levels??loadRecordingLevels());
 const [monitorBoost,setMonitorBoost]=useState(()=>accountInitial?.monitorBoost??loadMonitorBoost());
 const [mastering,setMastering]=useState(()=>accountInitial?.mastering??loadMastering()),[masterProgress,setMasterProgress]=useState<number|null>(null),[masterStats,setMasterStats]=useState<MasteringStats|null>(null),[masterMessage,setMasterMessage]=useState('');
 const [masterTarget,setMasterTarget]=useState(loadMasterTarget);
 const masterTargetTake=useRef(masterTarget);
 function updateMasterTarget(value:number){setMasterTarget(value);saveMasterTarget(value)}
 const masterTake=useRef(false),masterAbort=useRef<AbortController|null>(null);
 function updateMastering(value:boolean){setMastering(value);if(!account.patch({mastering:value}))saveMastering(value)}
 function cancelMastering(){masterAbort.current?.abort();masterAbort.current=null;setMasterProgress(null);setMasterMessage(trUi('Сохранена исходная запись.'))}
 // Deliberately do not remember the enabled flag: headphone routing can change.
 const [vocalMonitor,setVocalMonitor]=useState(false),[vocalMonitorVolume,setVocalMonitorVolume]=useState(()=>accountInitial?.vocalMonitorVolume??readGuestMonitor().volume),[vocalMonitorPreferred,setVocalMonitorPreferred]=useState(()=>accountInitial?.vocalMonitorPreferred??readGuestMonitor().preferred);
 function applyVocalMonitor(enabled:boolean,volume:number,persist=false){
  if(persist){setVocalMonitorPreferred(enabled);if(!account.patch({vocalMonitorPreferred:enabled,vocalMonitorVolume:volume}))saveGuestMonitor(volume,enabled)}
  try{const current=mix.current;if(current&&enabled&&!current.setVocalMonitor(true,volume,()=>setVocalMonitor(false))){setVocalMonitor(false);return}if(current&&!enabled)current.setVocalMonitor(false,volume);setVocalMonitor(enabled);setVocalMonitorVolume(volume)}
  catch{mix.current?.setVocalMonitor(false,0);setVocalMonitor(false);setError(trUi('Не удалось включить мониторинг голоса.'))}
 }
 const [hifi,setHiFi]=useState<HiFiMode>(()=>musicSessionOverride()?'music':accountInitial?.hifi??loadHiFiMode()),[activeHiFi,setActiveHiFi]=useState<HiFiMode>('standard'),[sessionType,setSessionType]=useState<string|null>(null);
 function updateHiFi(mode:HiFiMode){setHiFi(mode);setMusicSessionOverride(mode==='music');if(mode!=='music'&&!account.patch({hifi:mode}))saveHiFiMode(mode)}
 const [voiceEffects,setVoiceEffects]=useState<VoiceEffects>(()=>accountInitial?.effects??loadVoiceEffects());
 const [smartLatency,setSmartLatency]=useState(()=>accountInitial?.smartLatency??loadSmartLatency()),[latencyState,setLatencyState]=useState<'idle'|'measuring'|'measured'|'fallback'>('idle');
 function updateSmartLatency(value:boolean){setSmartLatency(value);if(!account.patch({smartLatency:value}))saveSmartLatency(value);setLatencyState('idle')}
 const [smart,setSmart]=useState<SmartVocalSettings>(()=>accountInitial?.smart??loadSmartVocal()),[smartReading,setSmartReading]=useState<SmartVocalReading|null>(null);
 function updateSmart(next:SmartVocalSettings){setSmart(next);if(!account.patch({smart:next}))saveSmartVocal(next);mix.current?.setSmartVocal(next);}
 const meter=(db:number)=>Math.max(0,Math.min(100,(db+60)/60*100));
 function updateVoiceEffects(value:VoiceEffects){const next=boundedVoiceEffects(value);try{mix.current?.setVoiceEffects(next);setVoiceEffects(next);if(!account.patch({effects:next}))saveVoiceEffects(next)}catch{setError(trUi('Не удалось изменить эффекты голоса.'))}}
 function updateMonitorBoost(value:boolean){try{mix.current?.setMonitorBoost(value);setMonitorBoost(value);if(!account.patch({monitorBoost:value}))saveMonitorBoost(value)}catch{setError(trUi('Не удалось изменить усиление прослушивания.'))}}
 function updateLevels(value:RecordingLevels){setLevels(value);if(!account.patch({levels:value}))saveRecordingLevels(value);mix.current?.setLevels(value);}
 const [micProcessingWarning,setMicProcessingWarning]=useState(false);
 const [bleedMode,setBleedMode]=useState(loadBleedMode),[bleedWarning,setBleedWarning]=useState('');const capturedBleed=useRef<BleedMode>('off');
 function updateBleed(mode:BleedMode){setBleedMode(mode);saveBleedMode(mode);setBleedWarning('')}
 const settingsDialog=useRef<HTMLDialogElement|null>(null);
 const [syncOpen,setSyncOpen]=useState(false),[syncSettings,setSyncSettings]=useState<SyncSettings>(()=>accountInitial?.[syncField]??loadSync());
 const [diagnostics,setDiagnostics]=useState<AudioDiagnostics|null>(null),[outputName,setOutputName]=useState(trUi('Не определён браузером')),[appliedDelay,setAppliedDelay]=useState(0);
 const clockHistory=useRef<ClockSample[]>([]),recordDelay=useRef(0),tailTimer=useRef<number|undefined>(undefined);
 useLayoutEffect(()=>{const dialog=settingsDialog.current;if(!syncOpen||!dialog)return;if(!dialog.open){dialog.showModal();dialog.focus({preventScroll:true})}return()=>{if(dialog.open)dialog.close()}},[syncOpen]);
 function updateSync(value:SyncSettings){setSyncSettings(value);if(!account.patch({[syncField]:value}))saveSync(value);}
 function refreshDiagnostics(){const audio=latest.current.audio.current,track=camera.current?.getAudioTracks()[0];if(!audio||!track)return;setDiagnostics(audio.recordingDiagnostics(track));}
 useEffect(()=>{if(phase!=='preview')return;refreshDiagnostics();const refresh=()=>refreshDiagnostics();const timer=window.setInterval(refresh,1000);navigator.mediaDevices?.addEventListener?.('devicechange',refresh);return()=>{clearInterval(timer);navigator.mediaDevices?.removeEventListener?.('devicechange',refresh);};},[phase]);
 useEffect(()=>{let live=true;setOutputName(trUi('Не определён браузером'));const id=diagnostics?.sinkId;if(id&&syncOpen){void navigator.mediaDevices?.enumerateDevices?.().then(devices=>{if(live)setOutputName(devices.find(device=>device.kind==='audiooutput'&&device.deviceId===id)?.label||trUi('Системное устройство'));}).catch(()=>{});}return()=>{live=false};},[diagnostics?.sinkId,syncOpen]);
 const videoOnlyPreview=useRef<MediaStream|null>(null);
 const [facing,setFacing]=useState<Facing>('user'),[pipOn,setPipOn]=useState(false),[cameraChanging,setCameraChanging]=useState(false);
 const [dualCandidate,setDualCandidate]=useState(false),[dualRejected,setDualRejected]=useState(false);
 const dualAvailable=!appleMobile()&&dualCandidate&&!dualRejected;
 const cameraFacing=useRef<Facing>('user'),secondaryCamera=useRef<MediaStream|null>(null),pipPreview=useRef<HTMLVideoElement|null>(null),changingCamera=useRef(false),fixedCanvas=useRef<{width:number;height:number}|undefined>(undefined);
 const setPrimaryFacing=(value:Facing)=>{cameraFacing.current=value;setFacing(value)};
 function attachVideo(element:HTMLVideoElement|null,stream:MediaStream|null){if(element&&element.srcObject!==stream){element.srcObject=stream;if(stream)void element.play().catch(()=>{});}}
 function cameraLayout():CameraLayout{return {mirror:cameraFacing.current==='user',fixedSize:fixedCanvas.current??portraitCaptureSize(profile.current),pip:secondaryCamera.current&&pipPreview.current?{video:pipPreview.current,mirror:cameraFacing.current==='environment'}:undefined};}
 function primaryMask(){return cameraFacing.current==='user'?faceMask.current?.draw:undefined;}
 function detachSecondary(){secondaryCamera.current?.getTracks().forEach(t=>t.stop());secondaryCamera.current=null;attachVideo(pipPreview.current,null);setPipOn(false);}
 function watchPrimary(track:MediaStreamTrack,stream:MediaStream){track.addEventListener('ended',()=>{if(!mounted.current||camera.current!==stream||!stream.getTracks().includes(track)||(track.kind==='video'&&changingCamera.current))return;if(recorder.current)finish(trUi('Камера или микрофон отключились.'));else{cancel();setError(trUi('Камера или микрофон отключились.'));}},{once:true});}
 async function requestFacing(value:Facing){const requested=requestedProfile();const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{exact:value},width:{ideal:requested.width},height:{ideal:requested.height},frameRate:{ideal:requested.fps,max:requested.fps}}});const track=stream.getVideoTracks()[0];if(!track||track.readyState!=='live'||(track.getSettings().facingMode&&track.getSettings().facingMode!==value)){stream.getTracks().forEach(t=>t.stop());throw Error('Camera facing unavailable');}return stream;}
 function installPrimary(stream:MediaStream,next:MediaStream,value:Facing){const track=next.getVideoTracks()[0];for(const old of stream.getVideoTracks())stream.removeTrack(old);stream.addTrack(track);watchPrimary(track,stream);videoOnlyPreview.current=new MediaStream([track]);setPrimaryFacing(value);attachVideo(preview.current,videoOnlyPreview.current);}
 async function waitCameraFrame(video:HTMLVideoElement|null,track:MediaStreamTrack,valid:()=>boolean){const deadline=performance.now()+2200;while(valid()&&performance.now()<deadline){if(track.readyState!=='live')return false;if(!track.muted&&video&&video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0)return true;await new Promise<void>(resolve=>window.setTimeout(resolve,60));}return false;}
 async function recoverPrimary(stream:MediaStream,value:Facing,valid:()=>boolean){if(!valid())return;try{for(const t of stream.getVideoTracks()){stream.removeTrack(t);t.stop();}const recovered=await requestFacing(value);if(!valid()){recovered.getTracks().forEach(t=>t.stop());return;}installPrimary(stream,recovered,value);if(!await waitCameraFrame(preview.current,recovered.getVideoTracks()[0],valid))throw Error('No recovered frame');}catch{if(!valid())return;if(recorder.current)finish(trUi('Камера отключилась. Запись сохранена.'));else{cancel();setError(trUi('Камера отключилась. Повторите запись.'));}}}
 async function flipCamera(){
  const stream=camera.current;if(!stream||changingCamera.current||!(phase==='preview'||phase==='recording'))return;
  const id=generation.current,valid=()=>mounted.current&&generation.current===id&&camera.current===stream&&!finalizing.current&&!document.hidden,oldFacing=cameraFacing.current,nextFacing=opposite(oldFacing);
  changingCamera.current=true;setCameraChanging(true);setError('');
  try{
   if(secondaryCamera.current){const old=stream.getVideoTracks()[0],next=secondaryCamera.current;const nextTrack=next.getVideoTracks()[0];if(!old||!nextTrack||nextTrack.readyState!=='live')throw Error('Secondary camera unavailable');
    secondaryCamera.current=new MediaStream([old]);installPrimary(stream,next,nextFacing);attachVideo(pipPreview.current,secondaryCamera.current);
   }else{
    for(const t of stream.getVideoTracks()){stream.removeTrack(t);t.stop();}
    const next=await requestFacing(nextFacing);if(!valid()){next.getTracks().forEach(t=>t.stop());return;}installPrimary(stream,next,nextFacing);
    if(!await waitCameraFrame(preview.current,next.getVideoTracks()[0],valid))throw Error('Camera frame unavailable');
   }
  }catch{if(!valid())return;detachSecondary();await recoverPrimary(stream,oldFacing,valid);if(valid()&&!finalizing.current)setError(trUi('Не удалось переключить камеру.'));}
  finally{if(camera.current===stream){changingCamera.current=false;setCameraChanging(false);}}
 }
 async function toggleDualCamera(){
  const stream=camera.current;if(!stream||changingCamera.current||!(phase==='preview'||phase==='recording'))return;
  if(secondaryCamera.current){detachSecondary();return;}
  // WebKit on iPhone/iPad cannot reliably keep two capture devices active.
  // Never probe the second camera there during a live recording: it may end the first track.
  if(!dualAvailable)return;
  const id=generation.current,value=cameraFacing.current,primary=stream.getVideoTracks()[0],valid=()=>mounted.current&&generation.current===id&&camera.current===stream&&!finalizing.current&&!document.hidden;
  changingCamera.current=true;setCameraChanging(true);setError('');
  try{
   const next=await requestFacing(opposite(value));if(!valid()){next.getTracks().forEach(t=>t.stop());return;}const track=next.getVideoTracks()[0];
   if(primary?.getSettings().deviceId&&primary.getSettings().deviceId===track.getSettings().deviceId){next.getTracks().forEach(t=>t.stop());throw Error('Same camera');}
   secondaryCamera.current=next;attachVideo(pipPreview.current,next);setPipOn(true);
   if(!await waitCameraFrame(pipPreview.current,track,valid)||!primary||primary.readyState!=='live'||primary.muted)throw Error('Dual camera unavailable');
  }catch{if(!valid())return;setDualRejected(true);detachSecondary();if(!primary||primary.readyState!=='live'||primary.muted)await recoverPrimary(stream,value,valid);if(valid()&&!finalizing.current)setError(trUi('Две камеры одновременно недоступны на этом устройстве.'));}
  finally{if(camera.current===stream){changingCamera.current=false;setCameraChanging(false);}}
 }
 const [sharing,setSharing]=useState(false),[shareHint,setShareHint]=useState(''),[socialTarget,setSocialTarget]=useState<SocialPlatform|null>(null);const shareBusy=useRef(false),shareAttempt=useRef(0),videoShareAbort=useRef<AbortController|null>(null);const [videoShareBusy,setVideoShareBusy]=useState(false),[downloadBusy,setDownloadBusy]=useState(false),[downloadConsent,setDownloadConsent]=useState<File|null>(null);
 const [resultAdminToken,setResultAdminToken]=useState<string|null>(null),[adminResultOpen,setAdminResultOpen]=useState(false),[storyBusy,setStoryBusy]=useState(false);const storyAbort=useRef<AbortController|null>(null);const storyCache=useRef<{file:File;token:string;media?:{url:string;expiresAt:number};link?:string;readyFile?:File}|null>(null);const [storyProgress,setStoryProgress]=useState<number|null>(null),[storyStage,setStoryStage]=useState(''),[storyHint,setStoryHint]=useState('');
 const resultAdmin=!!props.accountToken&&resultAdminToken===props.accountToken;
 const storyAccount=useRef({token:props.accountToken,admin:resultAdmin});storyAccount.current={token:props.accountToken,admin:resultAdmin};
 useEffect(()=>{setResultAdminToken(null);setAdminResultOpen(false);const token=props.accountToken;if(phase!=='result'||!token)return;const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),8000);void api.recordingStoryAccess(token,controller.signal).then(value=>{if(!controller.signal.aborted&&value?.admin===true)setResultAdminToken(token)}).catch(()=>{}).finally(()=>clearTimeout(timer));return()=>{clearTimeout(timer);controller.abort();}},[phase,props.accountToken]);
 const [maskPreference,setMaskEnabled]=useState(()=>accountInitial?.maskEnabled??readGuestVideoOptions().maskEnabled),[maskStatus,setMaskStatus]=useState<MaskStatus>('loading');
 const maskEnabled=VIDEO_MASK_ENABLED&&maskPreference;
 const maskLabel=maskStatus==='loading'?'Загрузка маски…':maskStatus==='searching'?'Маска: поиск лица…':maskStatus==='eyes'?'Маска: глаза найдены':maskStatus==='face'?'Маска: лицо найдено (приближённо)':'Маска недоступна. Запись без маски.';
 const faceMask=useRef<FaceMask|null>(null);
 const maskActive=phase==='preview'||phase==='starting'||phase==='recording'||phase==='finishing';
 useEffect(()=>{if(!maskEnabled||!maskActive)return;const mask=createFaceMask(setMaskStatus);faceMask.current=mask;return()=>{mask.dispose();if(faceMask.current===mask)faceMask.current=null;};},[maskEnabled,maskActive]);
 const [includeLyrics,setIncludeLyrics]=useState(()=>accountInitial?.includeLyrics??readGuestVideoOptions().includeLyrics);
 function updateVideoOptions(value:{maskEnabled?:boolean;includeLyrics?:boolean}){if(value.maskEnabled!==undefined)setMaskEnabled(value.maskEnabled);if(value.includeLyrics!==undefined)setIncludeLyrics(value.includeLyrics);if(!account.patch(value))saveGuestVideoOptions(value)}const recordLyrics=useRef(false);const [unsupported,setUnsupported]=useState(false);const apple=appleMobile(),missingMP4=apple&&!mp4Available(),missingCanvas=!overlaySupported();const supported=basicSupport()&&!unsupported&&!missingMP4&&!missingCanvas;
 const displayCanvas=useRef<HTMLCanvasElement|null>(null);
 const previewResult=useRef<HTMLVideoElement|null>(null),resultThumb=useRef<HTMLVideoElement|null>(null);const canvas=useRef<HTMLCanvasElement|null>(null),canvasStream=useRef<MediaStream|null>(null);
 const finishTimer=useRef<number|undefined>(undefined),finalizing=useRef(false),captureUsed=useRef(false);
 const canIncludeLyrics=props.lyrics.length>0;
 const showOverlay=!missingCanvas;
 const visibleLyrics=(p:Props,previewPhase:boolean)=>(previewPhase?includeLyrics:recordLyrics.current)?p.lyrics:noVideoLyrics;
 const profile=useRef<CaptureProfile>(standardProfile);
 const latest=useRef(props);latest.current=props;
 const mounted=useRef(false),generation=useRef(0),camera=useRef<MediaStream|null>(null),preview=useRef<HTMLVideoElement|null>(null),recorder=useRef<MediaRecorder|null>(null),mix=useRef<Awaited<ReturnType<RemoteAudio['createRecordingMix']>>|null>(null),url=useRef(''),chunks=useRef<Blob[]>([]),bytes=useRef(0),stopReason=useRef(''),starting=useRef(false);
 const account=useRecordingAccount(props.accountToken,value=>{if(phase!=='idle'&&phase!=='permission'&&phase!=='preview')return;setMaskEnabled(value.maskEnabled);setIncludeLyrics(value.includeLyrics);if(phase==='idle'){setLevels(value.levels);setVoiceEffects(value.effects);setSmart(value.smart);setSmartLatency(value.smartLatency);setMastering(value.mastering);}setMonitorBoost(value.monitorBoost);setSyncSettings(value[syncField]);setHiFi(musicSessionOverride()?'music':value.hifi);setVocalMonitorVolume(value.vocalMonitorVolume);setVocalMonitorPreferred(value.vocalMonitorPreferred);});
 function takeSettingsSnapshot(){return {recordingLevels:{...levels},voiceEffects:{...voiceEffects},smartVocal:{...smart},smartLatency,mastering,masterTargetLufs:masterTarget,monitorBoost,vocalMonitor,vocalMonitorVolume,vocalMonitorPreferred,bleedMode,requestedHiFi:hifi,sync:{...syncSettings},syncField,includeLyrics:recordLyrics.current,maskEnabled,headphonesAnswer:headphoneAnswer.current};}
 function recordingSnapshot(){return {playback:latest.current.audio.current?.recordingPlaybackSnapshot()??null,microphone:microphoneReport(camera.current?.getAudioTracks()[0]),smartVocalReading:lastSmartReading.current,seekRevision:latest.current.seekRevision.current,playing:latest.current.playing};}
 useEffect(()=>{if(phase!=='recording')return;noteTake('settings',takeSettingsSnapshot());},[phase,levels,voiceEffects,smart,smartLatency,mastering,masterTarget,monitorBoost,vocalMonitor,vocalMonitorVolume,vocalMonitorPreferred,bleedMode,hifi,syncSettings,includeLyrics,maskEnabled]);
 useEffect(()=>{if(phase!=='recording')return;const sample=()=>noteTake('sample',recordingSnapshot()),change=()=>{noteTake('devicechange',recordingSnapshot());noteOutputEvidence()};sample();const timer=window.setInterval(sample,2000);navigator.mediaDevices?.addEventListener?.('devicechange',change);return()=>{clearInterval(timer);navigator.mediaDevices?.removeEventListener?.('devicechange',change);};},[phase]);
 function recordingReportText(){const take=takeReport.current;if(!take||!result)return '';return JSON.stringify({schema:1,...take.initial,events:take.events,droppedEvents:take.droppedEvents,files:{video:{name:result.file.name,mimeType:result.file.type,sizeBytes:result.file.size},stems:stemFiles.map(({kind,file})=>({kind,name:file.name,mimeType:file.type,sizeBytes:file.size})),stemsPending},mastering:{requested:masterTake.current,targetLufs:masterTargetTake.current,stats:masterStats,message:masterMessage||null}},null,2);}
 async function saveDiagnosticReport(){if(!resultAdmin||!adminResultOpen||!result)return;const value=recordingReportText();if(!value)return;const file=new File([value],result.file.name.replace(/\.[^.]+$/,'')+'-diagnostics.json',{type:'application/json'});if(props.telegramMode==='mini'){await saveLocalFile(file);return;}const href=URL.createObjectURL(file),link=document.createElement('a');link.href=href;link.download=file.name;link.click();window.setTimeout(()=>URL.revokeObjectURL(href),1000);}
 async function copyDiagnosticReport(){if(!resultAdmin||!adminResultOpen)return;try{await navigator.clipboard.writeText(recordingReportText());setShareHint(trUi('Отчёт скопирован'));}catch{reportTextArea.current?.focus();reportTextArea.current?.select();setShareHint(trUi('Не удалось скопировать отчёт. Выделите текст вручную.'));}}
 function releaseCanvas(){fixedCanvas.current=undefined;resetVideoMotion(canvas.current);resetVideoMotion(displayCanvas.current);canvasStream.current?.getTracks().forEach(t=>t.stop());canvasStream.current=null;}
 function release(){if(mounted.current)setVocalMonitor(false);clearTimeout(tailTimer.current);tailTimer.current=undefined;clockHistory.current=[];recordDelay.current=0;releaseCanvas();const hadMix=!!mix.current;mix.current?.close();mix.current=null;const stream=camera.current;camera.current=null;videoOnlyPreview.current=null;secondaryCamera.current?.getTracks().forEach(t=>t.stop());secondaryCamera.current=null;attachVideo(pipPreview.current,null);changingCamera.current=false;if(mounted.current){setPipOn(false);setCameraChanging(false);}if(preview.current)preview.current.srcObject=null;stream?.getTracks().forEach(t=>t.stop());const audio=latest.current.audio.current;if(audio)audio.restorePlaybackSession();else playbackSession();if((hadMix||stream)&&appleMobile())audio?.resetMediaOutput();}
 function closeViewer(){previewResult.current?.pause();setViewOpen(false);}
 useEffect(()=>{if(!viewOpen)return;const dialog=viewer.current;if(!dialog)return;dialog.showModal();return()=>{previewResult.current?.pause();if(dialog.open)dialog.close();viewButton.current?.focus();};},[viewOpen]);
 function clearResult(){takeReport.current=null;lastSmartReading.current=null;videoShareAbort.current?.abort();videoShareAbort.current=null;setVideoShareBusy(false);setDownloadBusy(false);setDownloadConsent(null);storyAbort.current?.abort();storyAbort.current=null;storyCache.current=null;setStoryBusy(false);setStoryProgress(null);setStoryStage('');setStoryHint('');setAdminResultOpen(false);releaseMediaElement(previewResult.current);releaseMediaElement(resultThumb.current);clearStems();masterAbort.current?.abort();masterAbort.current=null;setMasterProgress(null);setMasterStats(null);setMasterMessage('');closeViewer();shareAttempt.current++;shareBusy.current=false;setSharing(false);setShareHint('');setSocialTarget(null);if(url.current)URL.revokeObjectURL(url.current);url.current='';setResult(null);}
 function complete(r:MediaRecorder,timedOut=false){
  if(recorder.current!==r)return;
  clearTimeout(finishTimer.current);clearTimeout(tailTimer.current);tailTimer.current=undefined;finishTimer.current=undefined;finalizing.current=false;recorder.current=null;
  r.ondataavailable=null;r.onstop=null;r.onerror=null;
  const type=(chunks.current.find(b=>b.type)?.type||r.mimeType||'').split(';')[0].trim().toLowerCase(),parts=chunks.current;chunks.current=[];bytes.current=0;
  noteTake('recorder-stop',{mimeType:r.mimeType,audioBitsPerSecond:r.audioBitsPerSecond,videoBitsPerSecond:r.videoBitsPerSecond,timedOut,interrupted:!!stopReason.current,durationSinceRecorderStartMs:recordingStartedAt.current===undefined?null:Math.round(performance.now()-recordingStartedAt.current),snapshot:recordingSnapshot()});if(takeReport.current)takeReport.current.finished=true;
   stemTake.current?.stop();latest.current.onStop();release();if(!mounted.current)return;
  recordLyrics.current=false;setSyncOpen(false);latest.current.onMode(false);setError(stopReason.current);
  if(!parts.length){clearStems();setPhase('idle');setError(timedOut?trUi('Браузер не завершил запись. Начните новый дубль.'):stopReason.current||trUi('Видео не записалось. Попробуйте снова.'));return;}
  if(type!=='video/mp4'&&type!=='video/webm'){clearStems();setPhase('idle');setError(trUi('Не удалось определить формат записанного видео.'));return;}
  if(timedOut)setError(trUi('Сохранена доступная часть записи. Браузер не завершил файл — он может не открываться. Можно начать новый дубль.'));
  else if(appleMobile()&&type!=='video/mp4')setError(trUi('Браузер неожиданно вернул WebM вместо MP4. Этот файл можно сохранить для конвертации, но он может не открываться на iPhone.'));
  try{const file=new File(parts,'AnyMinus-'+Date.now()+(type==='video/mp4'?'.mp4':'.webm'),{type});url.current=URL.createObjectURL(file);setResult({url:url.current,file});finishStems();setPhase('result');if(masterTake.current&&!timedOut){const controller=new AbortController();masterAbort.current=controller;setMasterProgress(0);void masterRecording(file,controller.signal,value=>{if(mounted.current&&masterAbort.current===controller)setMasterProgress(value)},masterTargetTake.current).then(out=>{if(!mounted.current||masterAbort.current!==controller)return;masterAbort.current=null;if(out.file!==file){const next=URL.createObjectURL(out.file);URL.revokeObjectURL(url.current);url.current=next;setResult({url:next,file:out.file})}setMasterStats(out.stats);setMasterMessage(trUi(out.unchanged?'Мастеринг: коррекция не требуется.':'Мастеринг завершён.'));setMasterProgress(null)}).catch(()=>{if(!mounted.current||masterAbort.current!==controller)return;masterAbort.current=null;setMasterProgress(null);setMasterMessage(trUi('Мастеринг недоступен. Сохранена исходная запись.'))})}}
  catch{clearStems();setPhase('idle');setError(trUi('Не удалось создать видеофайл. Начните новый дубль.'));}
 }
 function finish(reason=''){
  const r=recorder.current;if(!r)return;if(reason&&!stopReason.current)stopReason.current=reason;
  if(finalizing.current){if(reason&&tailTimer.current!==undefined){clearTimeout(tailTimer.current);tailTimer.current=undefined;try{stemTake.current?.stop();if(r.state!=='inactive')r.stop();}catch{complete(r,true);}}return;}
  noteTake('stop-request',{interrupted:!!reason,snapshot:recordingSnapshot()});finalizing.current=true;mix.current?.setVocalMonitor(false,0);setVocalMonitor(false);setSyncOpen(false);setPhase('finishing');latest.current.onStop();
  const stop=()=>{tailTimer.current=undefined;if(recorder.current!==r)return;try{stemTake.current?.stop();if(r.state!=='inactive')r.stop();}catch{complete(r,true);}};
  // Keep the recorder open for the delayed music tail on normal stop.
  const tail=!reason&&!document.hidden&&r.state==='recording'?recordDelay.current:0;
  finishTimer.current=window.setTimeout(()=>{if(recorder.current!==r)return;stop();complete(r,true);},5000+tail);
  if(tail>0)tailTimer.current=window.setTimeout(stop,tail+40);else stop();
 }
 function cancel(){setSurveyOpen(false);setSyncOpen(false);if(recorder.current){finish(trUi('Запись остановлена.'));return;}clearTimeout(finishTimer.current);finalizing.current=false;recordLyrics.current=false;generation.current++;starting.current=false;clearStems();release();latest.current.onMode(false);setPhase('idle');}
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;videoShareAbort.current?.abort();storyAbort.current?.abort();clearStems();masterAbort.current?.abort();masterAbort.current=null;generation.current++;clearTimeout(finishTimer.current);clearTimeout(tailTimer.current);const r=recorder.current;recorder.current=null;if(r){r.ondataavailable=null;r.onstop=null;r.onerror=null;try{if(r.state!=='inactive')r.stop();}catch{}}release();if(url.current)URL.revokeObjectURL(url.current);}},[]);
 useImperativeHandle(props.ref,()=>({toggle:()=>{if(phase==='preview')void start();else if(phase==='recording')finish();}}));
 useLayoutEffect(()=>{latest.current.onTransportReady(phase==='preview'||phase==='recording');},[phase]);
 useLayoutEffect(()=>{latest.current.onRecordControl({phase,blocked:phase==='preview'?account.status==='loading'||cameraChanging:phase!=='recording'});},[phase,account.status,cameraChanging]);
 useEffect(()=>{const video=preview.current,stream=videoOnlyPreview.current;if(video&&stream&&video.srcObject!==stream){video.srcObject=stream;void video.play().catch(()=>{});}},[phase]);
 useEffect(()=>{if(phase==='recording'&&!props.playing)finish();},[phase,props.playing]);
 // enumerateDevices is only a candidate check, not proof of simultaneous capture.
 // Do not open a second camera just to probe: that could interrupt recording.
 const cameraActive=phase==='preview'||phase==='recording'||phase==='starting'||phase==='finishing';
 useEffect(()=>{
  if(!cameraActive||appleMobile()){setDualCandidate(false);return;}
  const media=navigator.mediaDevices;if(!media?.enumerateDevices||!media.getUserMedia){setDualCandidate(false);return;}
  let live=true,revision=0;
  const refresh=async()=>{const id=++revision;try{const devices=await media.enumerateDevices();if(live&&id===revision)setDualCandidate(devices.filter(d=>d.kind==='videoinput').length>=2);}catch{if(live&&id===revision)setDualCandidate(false);}};
  void refresh();media.addEventListener?.('devicechange',refresh);return()=>{live=false;media.removeEventListener?.('devicechange',refresh);};
 },[cameraActive]);
 useEffect(()=>{if(!pipOn||!(phase==='preview'||phase==='recording'))return;let invalidSince=0;const timer=window.setInterval(()=>{if(changingCamera.current)return;const track=secondaryCamera.current?.getVideoTracks()[0];if(track?.readyState==='live'&&!track.muted){invalidSince=0;return;}if(!invalidSince)invalidSince=performance.now();if(performance.now()-invalidSince>1000){setDualRejected(true);detachSecondary();setError(trUi('Вторая камера отключилась.'));}},300);return()=>clearInterval(timer);},[pipOn,phase]);
 useEffect(()=>{
  if(!showOverlay||!(phase==='preview'||phase==='starting'||phase==='recording'||phase==='finishing')){resetVideoMotion(canvas.current);return;}
  let raf=0,nextFrame=0,nextDisplay=0;const period=1000/profile.current.fps;const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  // Keep an absolute cadence instead of accumulating rAF quantization error.
  function tick(now:number){
   const cv=canvas.current,vid=preview.current,p=latest.current;
   if(vid&&cv&&now+1>=nextFrame){nextFrame=nextFrame===0?now+period:nextFrame+Math.max(1,Math.floor((now+1-nextFrame)/period)+1)*period;try{const sample=delayedClock(clockHistory.current,{time:now,position:p.audio.current?.position??0,revision:p.seekRevision.current},phase==='preview'?0:recordDelay.current);drawKaraokeFrame(cv,vid,visibleLyrics(p,phase==='preview'),sample.position,{title:p.title,artist:p.artist},undefined,sample.revision,now,(p.playing||phase==='finishing')&&!reduced.matches,p.audio.current?.speed??1,primaryMask(),undefined,cameraLayout());}catch{/* temporary missing camera frame */}}
   const screen=displayCanvas.current,displayPeriod=1000/60;
   if(screen&&vid&&now+1>=nextDisplay){nextDisplay=nextDisplay===0?now+displayPeriod:nextDisplay+Math.max(1,Math.floor((now+1-nextDisplay)/displayPeriod)+1)*displayPeriod;try{const box=screen.getBoundingClientRect(),root=screen.closest('[data-am-surface="player"]'),top=root?.querySelector('[data-am-video-boundary="top"]')?.getBoundingClientRect(),dock=root?.querySelector('[data-am-video-boundary="bottom"]')?.getBoundingClientRect();if(box.width>0&&box.height>0)drawKaraokeFrame(screen,vid,p.lyrics,p.audio.current?.position??0,{title:p.title,artist:p.artist},undefined,p.seekRevision.current,now,(p.playing||phase==='finishing')&&!reduced.matches,p.audio.current?.speed??1,primaryMask(),{width:box.width,height:box.height,top:Math.max(0,(top?.bottom??box.top)-box.top),bottom:Math.max(0,box.bottom-(dock?.top??box.bottom))},cameraLayout());}catch{/* temporary missing camera frame */}}
   raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
 },[showOverlay,phase,includeLyrics]);
 useEffect(()=>{const hidden=()=>{if(!document.hidden)return;setSurveyOpen(false);if(recorder.current)finish(trUi('Запись остановлена: приложение свернули.'));else if(camera.current){cancel();setError(trUi('Камера отключена: приложение свернули.'));}};document.addEventListener('visibilitychange',hidden);return()=>document.removeEventListener('visibilitychange',hidden);},[]);
 async function enable(){
  setError('');setMicProcessingWarning(false);setBleedWarning('');setSyncOpen(false);setDiagnostics(null);setAppliedDelay(0);clearResult();if(!supported){setError(trUi('Ваш телефон или браузер не поддерживает видеокараоке. Откройте AnyMinus в актуальном Chrome или Safari.'));return;}
  beforeCaptureRoute.current=props.audio.current?.recordingPlaybackSnapshot()??null;const id=++generation.current;setLatencyState('idle');setPrimaryFacing('user');setPhase('permission');props.onMode(true);
  try{await props.onPrepare();if(!mounted.current||generation.current!==id)return;playbackSession(hifi==='auto'||hifi==='reset'||hifi==='music'?'auto':'play-and-record');
   let stream:MediaStream;const requested=requestedProfile();
   // Music capture rather than voice-call processing. These are preferences;
   // browsers may ignore unsupported constraints or impose OS audio routing.
   const audioConstraints=micPreferences(bleedMode);capturedBleed.current=bleedMode;
   try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:requested.width},height:{ideal:requested.height},frameRate:{ideal:requested.fps,max:requested.fps}},audio:audioConstraints});}
   catch(e){if(!(e instanceof DOMException)||!['OverconstrainedError','NotSupportedError','TypeError'].includes(e.name))throw e;if(!mounted.current||generation.current!==id)return;stream=await navigator.mediaDevices.getUserMedia({video:true,audio:audioConstraints});}
   if(!stream.getVideoTracks().some(t=>t.readyState==='live')||!stream.getAudioTracks().some(t=>t.readyState==='live')){stream.getTracks().forEach(t=>t.stop());throw new DOMException('Camera or microphone unavailable','NotFoundError');}
   if(!mounted.current||generation.current!==id||document.hidden){stream.getTracks().forEach(t=>t.stop());if(mounted.current&&generation.current===id)cancel();return;}camera.current=stream;const actualFacing=stream.getVideoTracks()[0].getSettings().facingMode;setPrimaryFacing(actualFacing==='environment'?'environment':'user');profile.current=cameraProfile(stream.getVideoTracks()[0],requested);
   videoOnlyPreview.current=new MediaStream(stream.getVideoTracks());
   for(const t of stream.getTracks())watchPrimary(t,stream);
   const processing=await verifyMicrophone(stream.getAudioTracks().find(t=>t.readyState==='live')!,bleedMode);
   if(!mounted.current||generation.current!==id||camera.current!==stream)return;
   setMicProcessingWarning(processing);setPhase('preview');
  }catch(e){if(!mounted.current||generation.current!==id)return;cancel();const name=e instanceof Error?e.name:'';
   if(name==='NotSupportedError'||name==='NotFoundError'){setUnsupported(true);setError(trUi('Ваш телефон или браузер не поддерживает видеокараоке: камера или микрофон недоступны.'));}
   else if(name==='NotAllowedError'||name==='SecurityError')setError(trUi('Разрешите доступ к камере и микрофону.'));else if(name==='NotReadableError'||name==='AbortError')setError(trUi('Камера или микрофон заняты либо недоступны. Закройте другие приложения и повторите.'));else setError(trUi('Не удалось включить камеру или микрофон. Попробуйте открыть сайт в Chrome или Safari.'));}
 }
 async function start(){
  if(changingCamera.current||account.status==='loading'||props.disabled||!camera.current||!props.audio.current||recorder.current||starting.current)return;starting.current=true;masterTake.current=mastering;masterTargetTake.current=masterTarget;const id=generation.current;const source=camera.current;recordLyrics.current=includeLyrics&&canIncludeLyrics;setError('');setPhase('starting');chunks.current=[];bytes.current=0;stopReason.current='';
  try{
   if(apple&&captureUsed.current){props.audio.current.markOutputStalled(false);}
   const track=source.getAudioTracks().find(t=>t.readyState==='live');if(!track)throw Error(trUi('Микрофон отключён'));
   setBleedWarning('');const changed=capturedBleed.current!==bleedMode;
   if(changed){try{await track.applyConstraints(micPreferences(bleedMode));capturedBleed.current=bleedMode}catch{/* verify actual settings below */}}
   if(bleedMode!=='off'||changed){const mismatch=await verifyMicrophone(track,bleedMode);if(!mounted.current||generation.current!==id||camera.current!==source)return;setMicProcessingWarning(mismatch);
    const actual=track.getSettings().echoCancellation;
    if(bleedMode==='anyminus'&&actual===true)throw Error(trUi('Не удалось выключить системное эхоподавление. Выберите системный режим или Выкл.'));
    if(bleedMode==='system'&&actual!==true)setBleedWarning(trUi('Браузер не подтвердил системное эхоподавление.'));
    if(bleedMode==='anyminus'&&actual===undefined)setBleedWarning(trUi('Браузер не сообщает состояние системного эхоподавления.'));
   }
   lastSmartReading.current=null;takeReport.current={originMs:performance.now(),initial:{version:__ANYMINUS_VERSION__,createdAt:new Date().toISOString(),environment:{appleMobile:apple,platform:navigator.platform,userAgent:navigator.userAgent.slice(0,300),telegramMode:props.telegramMode},song:{title:props.title,artist:props.artist},beforeCaptureRoute:beforeCaptureRoute.current,requestedOutputMode:readAudioOutputMode(),initialSettings:takeSettingsSnapshot(),initialMicrophone:microphoneReport(track),requestedCaptureProfile:{...profile.current}},events:[],droppedEvents:0};noteTake('prepare-start',recordingSnapshot());noteOutputEvidence();
   setSmartReading(null);setLatencyState(smartLatency?'measuring':'idle');const prepared=await props.audio.current.createRecordingMix(source,syncSettings,levels,monitorBoost,voiceEffects,smart,reading=>{if(mounted.current&&generation.current===id&&camera.current===source){lastSmartReading.current=reading;setSmartReading(reading)}},smartLatency,hifi,bleedMode,()=>{if(mounted.current&&generation.current===id){noteTake('music-bleed-fallback',null);setBleedWarning(trUi('Подавление музыки AnyMinus прервалось. Запись продолжается без него.'))}});
   if(!mounted.current||generation.current!==id||camera.current!==source){prepared.close();return;}mix.current=prepared;setActiveHiFi(prepared.hifi);setSessionType(prepared.sessionType);setLatencyState(smartLatency?(prepared.calibration?'measured':'fallback'):'idle');captureUsed.current=true;recordDelay.current=prepared.delayMs;clockHistory.current=[];setAppliedDelay(prepared.delayMs);setDiagnostics(prepared.diagnostics);setSyncOpen(false);
   const d=prepared.diagnostics,safeDiagnostics={inputMs:d.inputMs,baseMs:d.baseMs,outputMs:d.outputMs,sampleRate:d.sampleRate,micRate:d.micRate,channels:d.channels,outputMode:d.outputMode};
   noteTake('calibration',{reading:prepared.calibration,probeDetails:prepared.probeDetails,delay:prepared.delayBreakdown,clocks:{displayLyricsDelayMs:0,recordedLyricsDelayMs:prepared.delayMs,recordedMusicDelayMs:prepared.delayMs,extraVoiceDelayMs:0},physicalCarPlay:'not-verified',browserDiagnostics:safeDiagnostics,requestedHiFi:hifi,activeHiFi:prepared.hifi,audioSession:prepared.sessionType,monitorPath:prepared.monitorPath,dsp:prepared.dsp,microphone:microphoneReport(track),playback:props.audio.current?.recordingPlaybackSnapshot()??null});
   let videoTracks:MediaStreamTrack[];
   {
    const cv=canvas.current,vid=preview.current;
    if(!cv||!vid)throw Error(trUi('Предпросмотр камеры недоступен.'));
    // Permission resolution is not proof that a decoded camera frame exists.
    const deadline=performance.now()+2500;
    while(!drawKaraokeFrame(cv,vid,visibleLyrics(latest.current,false),props.audio.current?.position??0,{title:latest.current.title,artist:latest.current.artist},undefined,latest.current.seekRevision.current,performance.now(),false,props.audio.current?.speed??1,primaryMask(),undefined,cameraLayout())){
     if(!mounted.current||generation.current!==id||camera.current!==source)return;
     if(performance.now()>=deadline)throw Error(trUi('Камера не передала первый кадр. Повторите запуск записи.'));
     await new Promise<void>(resolve=>window.setTimeout(resolve,50));
    }
    if(!mounted.current||generation.current!==id||camera.current!==source)return;
    try{fixedCanvas.current={width:cv.width,height:cv.height};canvasStream.current=cv.captureStream(profile.current.fps);videoTracks=canvasStream.current.getVideoTracks();if(!videoTracks.some(t=>t.readyState==='live'))throw Error('Canvas track unavailable');drawKaraokeFrame(cv,vid,visibleLyrics(latest.current,false),props.audio.current?.position??0,{title:latest.current.title,artist:latest.current.artist},undefined,latest.current.seekRevision.current,performance.now(),false,props.audio.current?.speed??1,primaryMask(),undefined,cameraLayout());}
    catch{releaseCanvas();throw Error(trUi('Не удалось создать видеопоток с оформлением. Повторите запись.'));}
    for(const track of videoTracks)track.addEventListener('ended',()=>{if(mounted.current&&recorder.current?.state==='recording')finish(trUi('Видеопоток с текстом прерван.'));},{once:true});
   }
   const stream=new MediaStream([...videoTracks,...prepared.stream.getAudioTracks()]);
   let r:MediaRecorder;try{r=startRecorder(stream,true,profile.current,desktopRecording(props.telegramMode));}catch(e){if(apple){cancel();setUnsupported(true);setError(trUi('На этом iPhone/iPad не удалось запустить запись MP4. Видеокараоке недоступно в текущем браузере.'));return;}throw e;}recordingStartedAt.current=performance.now();recorder.current=r;
   noteTake('recorder-start',{mimeType:r.mimeType,audioBitsPerSecond:r.audioBitsPerSecond,videoBitsPerSecond:r.videoBitsPerSecond,canvasSize:fixedCanvas.current??null,captureProfile:{...profile.current},snapshot:recordingSnapshot()});
   try{stemTake.current=startStemCapture(prepared.musicStream,prepared.voiceStream,apple);noteTake('stem-recorders',stemTake.current.metadata.map(item=>item?{kind:item.kind,mimeType:item.mimeType,audioBitsPerSecond:item.audioBitsPerSecond,offsetFromVideoStartMs:Math.round(item.startedAt-(recordingStartedAt.current??item.startedAt))}:null))}catch{noteTake('stem-recorders',null)/* Video remains available even if audio-only encoding fails. */}
   r.ondataavailable=e=>{if(recorder.current===r&&e.data.size){chunks.current.push(e.data);bytes.current+=e.data.size;if(bytes.current>=180*1024*1024&&r.state==='recording')finish(trUi('Достигнут предел размера записи.'));}};
   r.onerror=e=>{const detail=(e as Event&{error?:DOMException}).error;stopReason.current=trUi('Ошибка записи видео')+(detail?': '+detail.name+' — '+detail.message:'.');finish(stopReason.current);};
   r.onstop=()=>complete(r);
   const ok=await props.onStart();if(!mounted.current||recorder.current!==r||finalizing.current)return;if(!ok||r.state!=='recording'){finish(trUi('Не удалось запустить музыку. Начните новый дубль.'));return;}noteTake('playback-start-confirmed',recordingSnapshot());if(vocalMonitor)applyVocalMonitor(true,vocalMonitorVolume);setPhase('recording');
   }catch(e){if(!mounted.current||generation.current!==id)return;const r=recorder.current;if(r){finish(trUi('Не удалось начать запись.'));return;}takeReport.current=null;recorder.current=null;releaseCanvas();mix.current?.close();mix.current=null;recordDelay.current=0;clockHistory.current=[];recordLyrics.current=false;setVocalMonitor(false);setPhase('preview');setError(e instanceof Error?e.name+': '+e.message:trUi('Не удалось начать запись. Повторите попытку.'));}finally{if(generation.current===id)starting.current=false;}
 }
 function restoreAfterFileSheet(){
  // Discard the OS media decoder's playback state, but retain source URLs for
  // deliberate playback/download of the result. Do not start playback here.
  for(const media of [previewResult.current,resultThumb.current,...Object.values(stemPlayers.current)])if(media){media.pause();media.preload='none';media.load();}
  if(appleMobile()||props.telegramMode==='mini')latest.current.audio.current?.resetMediaOutput();
 }
 function offerDesktopDownload(file:File){
  if(storyAbort.current){setShareHint(trUi('Дождитесь завершения подготовки Stories или отмените передачу.'));return}
  if(file!==result?.file||!nativeRecordingDownloadSupported(nativeShareClient())){setShareHint(trUi('Сохранение файлов недоступно в этой версии Telegram. Обновите Telegram и повторите.'));return}
  if(!props.accountToken){setShareHint(trUi('Для скачивания видео войдите в Telegram.'));return}
  if(file.size>storyMaxBytes){setShareHint(trUi('Оригинал больше 30 МБ. Скачивание через Telegram недоступно для этого файла.'));return}
  setDownloadConsent(file);
 }
 async function downloadDesktopVideo(file:File){
  setDownloadConsent(null);
  const token=props.accountToken,ext=file.type==='video/mp4'?'mp4':file.type==='video/webm'?'webm':null;
  if(!token||!ext||!result||result.file!==file||shareBusy.current||storyAbort.current||!nativeRecordingDownloadSupported(nativeShareClient())||file.size>storyMaxBytes)return;
  const controller=new AbortController();videoShareAbort.current=controller;const attempt=++shareAttempt.current;
  const current=()=>mounted.current&&videoShareAbort.current===controller&&shareAttempt.current===attempt&&!controller.signal.aborted&&latest.current.accountToken===token;
  shareBusy.current=true;setSharing(true);setDownloadBusy(true);setShareHint(trUi('Загружаем видео…'));
  const timer=window.setTimeout(()=>controller.abort(new DOMException('Timeout','TimeoutError')),180000);
  try{
   const value=await api.recordingDownloadUpload(file,token,controller.signal,(p:number)=>{if(current())setShareHint(trUi('Загружаем видео…')+' '+p+'%')});
   if(!current())return;
   const media=normalizeRecordingDownload(value,origin,ext),native=nativeShareClient();
   if(!media||!nativeRecordingDownloadSupported(native)||document.hidden)throw Error('Download unavailable');
   const accepted=await new Promise<boolean|null>((resolve,reject)=>{
    const abort=()=>{cleanup();reject(controller.signal.reason)};
    const timeout=window.setTimeout(()=>{cleanup();resolve(null)},60000);
    function cleanup(){clearTimeout(timeout);controller.signal.removeEventListener('abort',abort)}
    controller.signal.addEventListener('abort',abort,{once:true});
    if(controller.signal.aborted){abort();return}
    try{native!.downloadFile!({url:media,file_name:file.name},ok=>{cleanup();resolve(typeof ok==='boolean'?ok:null)})}catch(e){cleanup();reject(e)}
   });
   if(current())setShareHint(trUi(accepted===true?'Запрошено скачивание видео. Проверьте папку загрузок.':accepted===false?'Скачивание отменено.':'Не удалось подтвердить скачивание видео. Повторите попытку.'));
  }catch{if(mounted.current&&videoShareAbort.current===controller&&latest.current.accountToken===token)setShareHint(trUi(controller.signal.aborted&&controller.signal.reason?.name!=='TimeoutError'?'Скачивание отменено.':'Не удалось подготовить скачивание. Оригинал остаётся в приложении.'))}
  finally{clearTimeout(timer);if(videoShareAbort.current===controller){videoShareAbort.current=null;shareBusy.current=false;if(mounted.current){setSharing(false);setDownloadBusy(false)}}}
 }
 async function saveLocalFile(file:File){
  if(shareBusy.current||downloadConsent)return;
  setSocialTarget(null);previewResult.current?.pause();resultThumb.current?.pause();pauseStems();
  // Never substitute the desktop share menu for Save, or upload without consent.
  const picker=(window as Window&{showSaveFilePicker?:(options:{suggestedName:string})=>Promise<{createWritable:()=>Promise<{write:(data:File)=>Promise<void>;close:()=>Promise<void>}>}>}).showSaveFilePicker;
  const desktop=desktopRecording(props.telegramMode);
  if(desktop&&(!picker||window.top!==window.self)){offerDesktopDownload(file);return}
  if(!picker&&!canShareFile(file)){setShareHint(trUi('Сохранение файлов недоступно в этой версии Telegram. Обновите Telegram и повторите.'));return;}
  shareBusy.current=true;setSharing(true);setShareHint(desktop?'':trUi('Выберите «Сохранить в Файлы» в системном меню.'));
  const attempt=++shareAttempt.current;
  try{
   if(!desktop&&canShareFile(file)){await navigator.share({files:[file]});}
   else if(picker){const handle=await picker.call(window,{suggestedName:file.name});const writable=await handle.createWritable();await writable.write(file);await writable.close();}
  }catch(e){if(mounted.current&&shareAttempt.current===attempt&&!(e instanceof DOMException&&e.name==='AbortError')){if(desktop)offerDesktopDownload(file);else setShareHint(trUi('Не удалось открыть сохранение файла. Повторите попытку.'));}}
  finally{if(mounted.current&&shareAttempt.current===attempt){restoreAfterFileSheet();shareBusy.current=false;setSharing(false);}}
 }
 async function sharePreparedVideo(){
  if(!result||shareBusy.current||storyAbort.current||downloadConsent)return;
  const token=props.accountToken,file=result.file,native=nativeShareClient(),trackId=props.trackId;
  if(!token||!native||!supportsPreparedShare(native)){setShareHint(trUi('Для отправки видео войдите в Telegram. Оригинал можно сохранить.'));return}
  const controller=new AbortController();videoShareAbort.current=controller;const attempt=++shareAttempt.current;
  const current=()=>mounted.current&&videoShareAbort.current===controller&&shareAttempt.current===attempt&&!controller.signal.aborted&&latest.current.accountToken===token;
  shareBusy.current=true;setSharing(true);setVideoShareBusy(true);setSocialTarget(null);setShareHint(trUi('Готовим видео для отправки…'));previewResult.current?.pause();resultThumb.current?.pause();pauseStems();
  const timer=window.setTimeout(()=>controller.abort(new DOMException('Timeout','TimeoutError')),300000);
  let stage:'compress'|'upload'|'dialog'='compress';
  try{
   const cache=storyCache.current?.file===file&&storyCache.current.token===token?storyCache.current:{file,token};storyCache.current=cache;
   const preparedFile=cache.readyFile??await prepareStoryFile(file,controller.signal,p=>{if(current())setShareHint(trUi('Готовим видео для отправки…')+' '+p+'%')},desktopRecording(props.telegramMode));
   if(!current())return;cache.readyFile=preparedFile;
   stage='upload';
   setShareHint(trUi('Отправляем видео в Telegram…'));
   const value=await api.recordingVideoSharePrepare(preparedFile,{requestId:crypto.randomUUID(),trackId,locale:getLanguage()},token,controller.signal,(p:number)=>{if(current())setShareHint(trUi('Отправляем видео в Telegram…')+' '+p+'%')});
   if(!current())return;
   const prepared=normalizePreparedShare(value,trackId),sdk=nativeShareClient();
   stage='dialog';
   if(!prepared?.messageId||!supportsPreparedShare(sdk)||document.hidden)throw Error('Prepared video unavailable');
   setShareHint(trUi('Выберите чат в Telegram.'));
   const sent=await new Promise<boolean|null>((resolve,reject)=>{
    const abort=()=>{cleanup();reject(controller.signal.reason)};
    const timeout=window.setTimeout(()=>{cleanup();resolve(null)},60000);
    function cleanup(){clearTimeout(timeout);controller.signal.removeEventListener('abort',abort)}
    controller.signal.addEventListener('abort',abort,{once:true});
    if(controller.signal.aborted){abort();return}
    try{sdk!.shareMessage!(prepared.messageId!,(ok)=>{cleanup();resolve(typeof ok==='boolean'?ok:null)})}catch(e){cleanup();reject(e)}
   });
   if(!current())return;
   if(sent!==null){setShareHint(trUi(sent?'Видео отправлено.':'Отправка отменена. Оригинал сохранён.'));void api.shareResult(prepared.code,sent?'sent':'failed',token,controller.signal).catch(()=>{})}
   else setShareHint(trUi('Не удалось подтвердить отправку. Оригинал сохранён.'));
  }catch(cause){if(mounted.current&&videoShareAbort.current===controller&&latest.current.accountToken===token){
   if(controller.signal.aborted&&controller.signal.reason?.name!=='TimeoutError')setShareHint(trUi('Отправка отменена. Оригинал сохранён.'));
   else{
    const err=cause as {status?:number;apiCode?:string}|null;
    const code=controller.signal.aborted?'timeout':stage==='compress'?'video_codec':stage==='dialog'?'native_dialog':err?.apiCode&&/^[a-z_]{1,64}$/.test(err.apiCode)?err.apiCode:typeof err?.status==='number'?(err.status===0?'network':'http_'+err.status):'upload';
    const label=stage==='compress'?'Не удалось подготовить формат видео. Оригинал можно сохранить.':stage==='dialog'?'Telegram не открыл выбор чата. Оригинал можно сохранить.':'Не удалось передать видео. Повторите попытку или сохраните оригинал.';
    setShareHint(trUi(label)+' ('+code+')');
   }
  }}
  finally{clearTimeout(timer);if(videoShareAbort.current===controller){videoShareAbort.current=null;shareBusy.current=false;if(mounted.current){setSharing(false);setVideoShareBusy(false)}}}
 }
 async function share(target?:SocialPlatform){
  if(!result||shareBusy.current||downloadConsent)return;
  if(!target&&props.telegramMode==='mini'&&supportsPreparedShare(nativeShareClient())){if(storyAbort.current){setShareHint(trUi('Дождитесь завершения подготовки Stories или отмените передачу.'));return}await sharePreparedVideo();return}
  setSocialTarget(target??null);
  const socialHint=(key:string)=>trUi(key).replace('{platform}',target??'');
  if((apple&&result.file.type!=='video/mp4')||!canShareFile(result.file)){setShareHint(target?socialHint('Сохраните видео, откройте {platform} и выберите файл для публикации.'):trUi('Отправка этого формата недоступна. Сохраните видео и прикрепите его в мессенджере.'));return;}
  const player=previewResult.current;player?.pause();resultThumb.current?.pause();pauseStems();shareBusy.current=true;setSharing(true);setShareHint(target?socialHint('Выберите {platform} в системном меню, если приложение доступно. Иначе сохраните видео и загрузите его вручную.'):trUi('Если отправка зависнет, закройте системное окно и прикрепите сохранённый файл в Telegram.'));
  const attempt=++shareAttempt.current;
  try{await navigator.share({files:[result.file]});}
  catch(e){if(mounted.current&&shareAttempt.current===attempt&&!(e instanceof DOMException&&e.name==='AbortError'))setShareHint(target?socialHint('Сохраните видео, откройте {platform} и выберите файл для публикации.'):trUi('Не удалось передать файл. Сохраните видео и прикрепите его в мессенджере.'));}
  finally{if(mounted.current&&shareAttempt.current===attempt){restoreAfterFileSheet();shareBusy.current=false;setSharing(false);}}
 }
 function cancelStory(){
  const controller=storyAbort.current;if(!controller)return;storyAbort.current=null;controller.abort();setStoryBusy(false);setStoryProgress(null);setStoryStage('');setStoryHint(trUi('Передача отменена. Оригинал сохранён.'));
 }
 async function publishRecordingStory(){
  if(!result||storyAbort.current||shareBusy.current||downloadConsent)return;
  const token=props.accountToken,native=nativeShareClient(),file=result.file;
  if(props.telegramMode==='mini'&&!recordingStoryAllowed(native,resultAdmin)){setStoryHint(trUi('Функция доступна подписчикам Telegram Premium'));return}
  if(props.telegramMode!=='mini'||!nativeRecordingStorySupported(native)){setStoryHint(trUi('Откройте AnyMinus в актуальном Telegram или сохраните видео для Stories.'));return}
  if(!token){setStoryHint(trUi('Для Stories войдите в аккаунт Telegram. Видео можно сохранить.'));return}
  const controller=new AbortController();storyAbort.current=controller;setStoryBusy(true);setStoryHint('');setStoryProgress(null);setStoryStage(trUi('Готовим видео для Stories…'));
  const timer=window.setTimeout(()=>controller.abort(),300000);
  const current=()=>mounted.current&&storyAbort.current===controller&&!controller.signal.aborted&&storyAccount.current.token===token;
  const cache=storyCache.current?.file===file&&storyCache.current.token===token?storyCache.current:{file,token};storyCache.current=cache;
  try{
   const linkTask=cache.link?Promise.resolve(cache.link):api.sharePrepare({requestId:crypto.randomUUID(),placement:'video_result',locale:getLanguage(),trackId:props.trackId},token,controller.signal).then(value=>{const prepared=normalizePreparedShare(value,props.trackId);if(!prepared||!current())throw Error('Invitation unavailable');cache.link=prepared.url;return prepared.url});
   const mediaTask=(async()=>{
    if(cache.media&&cache.media.expiresAt>Date.now()+60000&&normalizeRecordingStory(cache.media,origin))return cache.media;
    const compress=desktopRecording(props.telegramMode)||file.type!=='video/mp4'||file.size>storyMaxBytes;
    if(compress&&!cache.readyFile){setStoryStage(trUi('Сжимаем видео…'));setStoryProgress(0)}
    const prepared=cache.readyFile??await prepareStoryFile(file,controller.signal,p=>{if(current())setStoryProgress(p)},desktopRecording(props.telegramMode));
    if(!current())throw Error('Cancelled');cache.readyFile=prepared;
    setStoryStage(trUi('Загружаем видео…'));setStoryProgress(0);
    const media=await api.recordingStoryUpload(prepared,token,controller.signal,(p:number)=>{if(current())setStoryProgress(p)});
    if(!current()||!normalizeRecordingStory(media,origin))throw Error('Invalid story media');cache.media=media;return media;
   })();
   const [link,media]=await Promise.all([linkTask,mediaTask]);
   if(!current())return;
   // Do not launch another native sheet while the user is saving/sharing or the app is hidden.
   if(shareBusy.current||document.hidden){setStoryHint(trUi('Видео готово для Stories. Нажмите кнопку ещё раз.'));return}
   const currentNative=nativeShareClient();
   if(!recordingStoryAllowed(currentNative,storyAccount.current.admin)){setStoryHint(trUi('Функция доступна подписчикам Telegram Premium'));return}
   resultThumb.current?.pause();previewResult.current?.pause();pauseStems();
   if(!requestRecordingStory(currentNative,media,origin,link,Date.now(),storyAccount.current.admin))throw Error('Story editor unavailable');
   cache.link=undefined;setStoryHint(trUi('Запрошено открытие редактора истории. Публикация не подтверждена.'));
  }catch{if(mounted.current&&storyAbort.current===controller)setStoryHint(trUi('Не удалось подготовить Stories. Повторите попытку или сохраните видео.'));controller.abort()}
  finally{clearTimeout(timer);if(storyAbort.current===controller){storyAbort.current=null;if(mounted.current){setStoryBusy(false);setStoryProgress(null);setStoryStage('')}}}
 }
 const active=phase==='preview'||phase==='starting'||phase==='recording'||phase==='finishing';
 // The route-dependent preset is for this take, not a permanent profile override.
 function answerHeadphones(headphones:boolean){
  if(phase!=='idle'||!surveyOpen||latest.current.disabled||!supported||document.hidden||account.status==='loading')return;
  headphoneAnswer.current=headphones;const preset=headphoneRecordingPreset(headphones,voiceEffects);
  setLevels(preset.levels);setVoiceEffects(preset.effects);setSmart(preset.smart);setMastering(preset.mastering);setSmartLatency(preset.smartLatency);setSurveyOpen(false);
  void enable();
 }
 const openSurvey=()=>{if(!latest.current.disabled&&supported&&!document.hidden)setSurveyOpen(true)};
 const forceFinish=()=>{const r=recorder.current;if(r){try{if(r.state!=='inactive')r.stop();}catch{}complete(r,true)}};
 const cancelVideoTransfer=()=>videoShareAbort.current?.abort();
 const closeResult=()=>{clearResult();setPhase('idle');setError('')};
 const openAdminResult=()=>{resultThumb.current?.pause();setShareHint('');setAdminResultOpen(true)};
 const closeAdminResult=()=>{previewResult.current?.pause();pauseStems();setSocialTarget(null);setShareHint('');setAdminResultOpen(false)};
 const shareSong=(file:File)=>{previewResult.current?.pause();pauseStems();props.onShareSong?.(file)};
 const attachStemPlayer=(kind:StemKind,el:HTMLAudioElement|null)=>{if(el)stemPlayers.current[kind]=el;else delete stemPlayers.current[kind]};
 const hasTakeReport=!!takeReport.current;
 const getPresetValues=()=>({levels,effects:voiceEffects,sync:syncField==='sync'?syncSettings:readAccountRecording(props.accountToken)?.sync??loadSync('standard'),carplaySync:syncField==='carplaySync'?syncSettings:readAccountRecording(props.accountToken)?.carplaySync??loadSync('carplay-native-close'),monitorBoost,smart,smartLatency,hifi,mastering,masterTarget,bleed:bleedMode,vocalMonitorVolume,vocalMonitorPreferred});
 const storyPremiumBlocked=props.telegramMode==='mini'&&!recordingStoryAllowed(nativeShareClient(),resultAdmin);
 const canShareRecording=(file:File)=>props.telegramMode==='mini'&&supportsPreparedShare(nativeShareClient())||(!apple||file.type==='video/mp4')&&canShareFile(file);
 const openSocialExternal=(href:string)=>tryOpenExternalInMiniApp(href,props.telegramMode??'browser');
 return {storyPremiumBlocked,canShareRecording,openSocialExternal,props,frameStyle,recordingStartedAt,reportTextArea,phase,error,result,viewOpen,setViewOpen,surveyOpen,stemFiles,stemsPending,pauseStems,viewer,viewButton,levels,monitorBoost,mastering,masterProgress,masterStats,masterMessage,masterTarget,updateMasterTarget,updateMastering,cancelMastering,vocalMonitor,vocalMonitorVolume,vocalMonitorPreferred,applyVocalMonitor,hifi,activeHiFi,sessionType,updateHiFi,voiceEffects,smartLatency,latencyState,updateSmartLatency,smart,smartReading,updateSmart,meter,updateVoiceEffects,updateMonitorBoost,updateLevels,micProcessingWarning,bleedMode,bleedWarning,updateBleed,settingsDialog,syncOpen,setSyncOpen,syncSettings,diagnostics,outputName,appliedDelay,updateSync,refreshDiagnostics,facing,pipOn,cameraChanging,dualAvailable,pipPreview,flipCamera,toggleDualCamera,sharing,shareHint,socialTarget,videoShareBusy,downloadBusy,downloadConsent,setDownloadConsent,adminResultOpen,storyBusy,storyProgress,storyStage,storyHint,setStoryHint,resultAdmin,maskStatus,maskEnabled,maskLabel,includeLyrics,updateVideoOptions,apple,supported,missingMP4,missingCanvas,displayCanvas,previewResult,resultThumb,canvas,canIncludeLyrics,showOverlay,preview,account,recordingReportText,saveDiagnosticReport,copyDiagnosticReport,closeViewer,cancel,downloadDesktopVideo,saveLocalFile,share,cancelStory,publishRecordingStory,active,answerHeadphones,opposite,canShareFile,appleMobile,desktopRecording,openSurvey,forceFinish,cancelVideoTransfer,closeResult,openAdminResult,closeAdminResult,shareSong,attachStemPlayer,hasTakeReport,getPresetValues};
}
export type VideoKaraokeViewModel=ReturnType<typeof useVideoKaraokeController>;
export function VideoKaraoke(props:Props){
 const templateId=useInterfaceTemplateId();
 const model=useVideoKaraokeController(props);
 return resolveInterfaceView(templateId,videoKaraokeViews)(model);
}
