import type {ReactNode} from 'react';
import {useReadyRadio} from './useReadyRadio';
import {createNaturalFinish} from './readyRadio.mjs';
import {matchFullReviewAudio} from './fullLyricsReview.mjs';
import {liveCatalogViews} from './interface-templates/registries/LiveCatalog';
import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {collectPractice,parsePractice,readPractice} from './localPractice.mjs';
import {type RecheckLine} from './LyricsRecheckControl';
import {type LyricsQualityIdentity} from './LyricsQualityFeedback';
import {type Comparison,type ComparisonMode} from './LyricsComparison';
import {comparisonEnabled,comparisonAccessKey,fetchComparison} from './lyrics-comparison.mjs';
import {type ExternalLyricsBetaState,type LyricsCheckPhase} from './LyricsPreparationStatus';
import {AccountProfileStore,useProfileStorage} from './profileStorage';
import {t as trUi} from './i18n.mjs';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {normalizeJob,mediaUrl,providerLyricsHint,canRetryKaraoke,submitKaraoke,ApiError} from './api.mjs';
import {generationFailureDelay} from './generation-availability.mjs';
import {api,origin,coverFor,originalCoverFor,type LiveTrack} from './catalog';
import {RemoteAudio} from './RemoteAudio';
import {noteAutoRoute,noteMiniLifecycle} from './routeDiagnostics';
import {takeMiniPlayback,saveMiniPlayback,clearMiniPlayback} from './miniPlaybackRecovery';
import {StemDownload,waitForForeground,type DownloadProgress} from './stemDownload';
import {type VideoTransport,type VideoControlState} from './VideoKaraoke';
import {useSystemMedia,useKaraokeWakeLock} from './useSystemMedia';
import {useKaraokeOutputRoute} from './useKaraokeOutputRoute';
import {createPlaybackOccurrence} from './playbackAnalytics.mjs';
import {createOutputWatchdog} from './adaptiveAudio.mjs';
import {enqueuePlaybackEvent} from './analytics';
import {normalizeStoredLyrics,retryLyricsStatus,lyricScrollEase,introCountdown,interludeCountdown,externalLyricsBetaState} from './lyrics.mjs';
import {effectiveVolume} from './mixer.mjs';
import type {PlaybackSettings} from './sharedPlayback.mjs';
import {readSongPlayback,saveSongPlayback} from './songPlayback.mjs';
type Job={state:string;processingStarted?:boolean;stage?:string;pairOperationId:string|null;retryable:boolean;karaokeAvailable?:boolean;externalLyricsEligible?:boolean;qualityEditorRevisionId?:string;karaokeUnavailableReason?:LiveTrack['karaokeUnavailableReason'];jobId?:string;lyricsPreparationState?:'pending'|'failed'|'unknown';lyricsFormat?:LiveTrack['lyricsFormat']};
type Line={text:string;startMs:number;endMs:number|null};
type PrivateReview={trackId:string;pairId:string;durationMs:number;draft:Line[];existing:Line[];toolbar:ReactNode;onHeard:()=>void};
type Radio={enabled:boolean;setEnabled:(v:boolean)=>void;read:(exclude:string[],signal:AbortSignal,cursor:string|null)=>Promise<{items:LiveTrack[];nextCursor:string|null}>;visited:()=>Set<string>;open:(next:LiveTrack)=>void;previous?:(current:string)=>boolean};
type Props={developerMode?:boolean;radio?:Radio;privateReview?:PrivateReview;creationEnabled?:boolean;creationUnavailable?:boolean;onCreationUnavailable?:(delay:number)=>void;onCreationPaused?:()=>void;onOriginal?:()=>void;originalPlaying?:boolean;originalActive?:boolean;onKaraokeStart?:()=>void;recordingAccountToken?:string|null;practiceScope?:string|null;telegramAuthorized:boolean;telegramBusy:boolean;telegramMode?:'checking'|'mini'|'browser';telegramError:string;getTelegramToken:()=>string|null;onTelegramLogin:()=>void;onTelegramLogout:()=>void;lyricsSubscribed:boolean;onToggleLyricsSubscription:()=>void;onOpenLyricsRequests:()=>void;onLyricsAvailable:(format:'TEXT'|'LRC'|'NONE',pair:string)=>void;onProviderLyricsResolved?:(format:'TEXT'|'LRC'|'NONE')=>void;onBack:()=>void;nativeBack?:boolean;track:LiveTrack;takeLaunch:(id:string)=>{id:string;audio:RemoteAudio|null}|null;onReady:(pair:string,format?:LiveTrack['lyricsFormat'])=>void;onNotReady?:()=>void;onReadinessObserved?:(track:LiveTrack)=>void;onKaraokeRequested?:(track:LiveTrack)=>void;liked:boolean;onLike:()=>void;onShare:(settings:PlaybackSettings,time?:number)=>void;onShareAfterSong?:()=>void;onShareAfterVideo?:(file:File)=>void;initialPlayback?:PlaybackSettings;initialTime?:number;onArtist:(credit?:{author_id:string;name:string})=>void;onSearch:()=>void;onPlayed:()=>void;font:number;autoScroll:boolean;brightBackground?:boolean;onToggleBrightBackground?:()=>void;rememberSongPlayback?:boolean};
// Only verified Telegram sessions can submit creation requests.
const TELEGRAM_CREATION_REQUIRED=true;
const statusText:Record<string,string>={none:'Караоке ещё не создано',queued:'В очереди',running:'Обработка дорожек',ready:'Караоке в базе',failed:'Обработка не удалась'};
function validMediaTicket(value:unknown):string|undefined{return typeof value==='string'&&value.length<=8192&&/^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/.test(value)?value:undefined;}
function useLiveCatalogController({developerMode=false,radio,privateReview,creationEnabled=true,creationUnavailable=false,onCreationUnavailable,onCreationPaused,onOriginal,originalPlaying,originalActive,onKaraokeStart,recordingAccountToken,practiceScope,telegramAuthorized,telegramBusy,telegramMode='browser',telegramError,getTelegramToken,onTelegramLogin,lyricsSubscribed,onToggleLyricsSubscription,onOpenLyricsRequests,onLyricsAvailable,onProviderLyricsResolved,onBack,nativeBack=false,track:selected,takeLaunch,onReady,onNotReady,onReadinessObserved,onKaraokeRequested,liked,onLike,onShare,onShareAfterSong,onShareAfterVideo,onArtist,onSearch,onPlayed,font,autoScroll,brightBackground=true,onToggleBrightBackground,initialPlayback,initialTime,rememberSongPlayback=true}:Props){
 const profileStorage=useProfileStorage();
 const recoveryRoute=useRef(location.hash);
 const naturalFinish=useRef(createNaturalFinish());
 const restoredAt=useRef<number|null|undefined>(undefined);
 const [studio,setStudio]=useState<{revision:string;pair:string}|null>(null);
 const studioAccount=profileStorage instanceof AccountProfileStore?profileStorage.accountId:null;
 const historyRecorded=useRef(false);
 const [shortcutEligible,setShortcutEligible]=useState(false);
 const practice=useRef<{key:string;id:string}|null>(null);
 const activePracticeScope=useRef<string|null>(null);
 activePracticeScope.current=practiceScope??null;
 const analytics=useRef(createPlaybackOccurrence('karaoke',selected.providerTrackId,(event:Parameters<typeof enqueuePlaybackEvent>[0])=>{
  if(privateReview)return;
  enqueuePlaybackEvent(event);
  const key=activePracticeScope.current;
  if(event.kind==='start'){
   practice.current=key&&parsePractice(readPractice(key)).enabled?{key,id:event.playbackId}:null;
  }else if(practice.current?.key===key&&practice.current?.id===event.playbackId){
   collectPractice(key,event);
  }
 }));
 function recordPlayback(){const a=audio.current;if(privateReview){if(a?.playing)privateReview.onHeard();return}if(a?.playing)analytics.current.resume(a.position);if(!historyRecorded.current){historyRecorded.current=true;onPlayed()}}
 const [startingPlayback]=useState(()=>readSongPlayback(selected.providerTrackId,rememberSongPlayback,initialPlayback,profileStorage));
 const [songSettings,setSongSettings]=useState(startingPlayback);
 const songSettingsRef=useRef(songSettings);
 function updateSongSettings(patch:Partial<PlaybackSettings>,persist=true){
   const next={...songSettingsRef.current,...patch};songSettingsRef.current=next;setSongSettings(next);
   if(persist&&!privateReview)saveSongPlayback(selected.providerTrackId,rememberSongPlayback,next,profileStorage);
 }
 const mixer={music:songSettings.music,vocals:songSettings.vocals,musicMuted:songSettings.musicMuted,vocalsMuted:songSettings.vocalsMuted,onMusic:(music:number)=>updateSongSettings({music}),onVocals:(vocals:number)=>updateSongSettings({vocals}),onToggleMusic:()=>updateSongSettings({musicMuted:!songSettingsRef.current.musicMuted}),onToggleVocals:()=>updateSongSettings({vocalsMuted:!songSettingsRef.current.vocalsMuted})};
 const mediaTicket=useRef<string|undefined>(undefined);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [job,setJob]=useState<Job|null>(()=>selected.pairOperationId?{state:'ready',pairOperationId:selected.pairOperationId,retryable:false,lyricsFormat:selected.lyricsFormat,karaokeAvailable:selected.karaokeAvailable,karaokeUnavailableReason:selected.karaokeUnavailableReason,qualityEditorRevisionId:selected.qualityEditorRevisionId,externalLyricsEligible:selected.externalLyricsEligible}:null);const [resolvedFormat,setResolvedFormat]=useState<LiveTrack['lyricsFormat']>(selected.lyricsFormat);const alignmentGate=useRef(selected.karaokeAvailable===false||!!selected.karaokeUnavailableReason||selected.lyricsFormat==='TEXT'||selected.lyricsFormat===null||(selected.lyricsFormat!=='LRC'&&selected.providerLyricsFormat==='TEXT'));const [waitingForLyrics,setWaitingForLyrics]=useState(!!selected.pairOperationId&&alignmentGate.current);const [alignmentMissing,setAlignmentMissing]=useState(false);const alignmentAttempts=useRef(0);const [alignmentPhase,setAlignmentPhase]=useState<LyricsCheckPhase>('checking');const [externalPreflight,setExternalPreflight]=useState<ExternalLyricsBetaState>('checking');const externalEligible=externalPreflight==='found';const [preflightRetry,setPreflightRetry]=useState(0);const [previewFormat,setPreviewFormat]=useState<LiveTrack['providerLyricsFormat']>(selected.providerLyricsFormat);const [previewChecking,setPreviewChecking]=useState(!selected.pairOperationId&&(!selected.providerLyricsFormat||selected.providerLyricsFormat==='NONE'));const [quality,setQuality]=useState<LyricsQualityIdentity|null>(null);const [providerLyrics,setLyrics]=useState<Line[]>([]);const [lyricState,setLyricState]=useState('');const [canSubscribe,setCanSubscribe]=useState(false);const [lyricPair,setLyricPair]=useState('');const [lyricRetry,setLyricRetry]=useState(0);const [lyricLoading,setLyricLoading]=useState(false);const [position,setPosition]=useState(0);const [length,setLength]=useState(0);const [playing,setPlaying]=useState(false);const [playerReady,setPlayerReady]=useState(false);const [loadingAudio,setLoadingAudio]=useState(false);
 type LookupState='idle'|'searching'|'candidate_found'|'existing_text'|'no_candidate'|'unavailable'|'limited';
 const lookupTrackId=selected.providerTrackId;
 const lookupRequest=useRef<AbortController|null>(null);
 const [verifiedLookupHint,setVerifiedLookupHint]=useState<string|null>(null);
 const [lookupResult,setLookupResult]=useState<{id:string;state:LookupState}|null>(null);
 const mayFindLyrics=!!api&&!privateReview&&!selected.pairOperationId&&selected.lyricsFormat!=='LRC'
  &&(selected.providerLyricsFormat==='NONE'||(selected.providerLyricsFormat===undefined&&verifiedLookupHint===lookupTrackId))
  &&(!job||job.state==='none'||job.state==='failed');
 const lookupState:LookupState=lookupResult?.id===lookupTrackId?lookupResult.state:'idle';
 useLayoutEffect(()=>{setLookupResult(null);return()=>{lookupRequest.current?.abort();lookupRequest.current=null}},[lookupTrackId,mayFindLyrics]);
 async function findLyrics(){
  if(!api||!mayFindLyrics||lookupRequest.current)return;
  const client=api,controller=new AbortController();
  lookupRequest.current=controller;
  setLookupResult({id:lookupTrackId,state:'searching'});
  const timer=setTimeout(()=>{if(lookupRequest.current===controller){lookupRequest.current=null;setLookupResult({id:lookupTrackId,state:'unavailable'});controller.abort();}},15000);
  try{
   const key=await session(controller.signal);
   const state=await client.lyricsLookup(lookupTrackId,key,controller.signal);
   if(lookupRequest.current===controller&&!controller.signal.aborted)setLookupResult({id:lookupTrackId,state});
  }catch(error){
   if(lookupRequest.current===controller&&!controller.signal.aborted)
    setLookupResult({id:lookupTrackId,state:error instanceof ApiError&&error.status===429?'limited':'unavailable'});
  }finally{clearTimeout(timer);if(lookupRequest.current===controller)lookupRequest.current=null;}
 }
 const comparisonModeEnabled=!!privateReview||comparisonEnabled(location.hash,selected.providerTrackId);
 const [comparison,setComparison]=useState<Comparison|null>(null),[comparisonMode,setComparisonMode]=useState<ComparisonMode>('aligned');
 const [recheckPreview,setRecheckPreview]=useState<RecheckLine[]|null>(null);
 const [downloadProgress,setDownloadProgress]=useState<DownloadProgress|null>(null);const partialDownload=useRef<StemDownload|null>(null);
 const previewAccess=comparisonModeEnabled?comparisonAccessKey(location.hash):null;
 const [comparisonStatus,setComparisonStatus]=useState<'loading'|'error'|'missing'|'ready'>('loading');
 const [comparisonRetry,setComparisonRetry]=useState(0);
 useEffect(()=>{
  if(privateReview||!comparisonModeEnabled||!playerReady||length<=0)return;
  if(!previewAccess){setComparison(null);setComparisonStatus('missing');return}
  const c=new AbortController();let disposed=false;
  setComparisonStatus('loading');
  const timer=window.setTimeout(()=>c.abort(),30000);
  void fetchComparison(previewAccess,selected.providerTrackId,Math.round(length*1000),c.signal).then(value=>{if(!disposed){setComparison(value);setComparisonMode('aligned');setComparisonStatus('ready')}}).catch(()=>{if(!disposed)setComparisonStatus('error')}).finally(()=>clearTimeout(timer));
  return()=>{disposed=true;clearTimeout(timer);c.abort()};
 },[privateReview,comparisonModeEnabled,previewAccess,playerReady,length,selected.providerTrackId,comparisonRetry]);
 const [coachMixer,setCoachMixer]=useState(false);
 const [videoMode,setVideoMode]=useState(false);const [videoControl,setVideoControl]=useState<VideoControlState>({phase:'idle',blocked:true});const videoAccount=useRef(recordingAccountToken);if(!videoMode)videoAccount.current=recordingAccountToken;const videoLock=useRef(false);const videoTransport=useRef<VideoTransport|null>(null);const [videoTransportReady,setVideoTransportReady]=useState(false);const videoSeekReady=useRef(false);const seekEpoch=useRef(0);const videoSeekRevision=useRef(0);const seekPending=useRef(0);
 const lyrics=privateReview?(comparisonMode==='aligned'||!privateReview.existing.length?privateReview.draft:privateReview.existing):comparisonModeEnabled&&comparison?comparison[comparisonMode]:!videoMode&&recheckPreview?recheckPreview:providerLyrics;
 const [pitch,setPitch]=useState(startingPlayback.pitch);const [speed,setSpeed]=useState(startingPlayback.speed);const [pitchBusy,setPitchBusy]=useState(false);const [pitchAvailable,setPitchAvailable]=useState(false);const pitchLock=useRef(false);const routeHandoff=useRef(false);
 const token=useRef<{value:string;expires:number}|null>(null);const audio=useRef<RemoteAudio|null>(null);const selectionAbort=useRef<AbortController|null>(null);const polling=useRef<number>(0);const playLock=useRef(false);const selectionVersion=useRef(0);const opening=useRef(false);const recoveringPlayback=useRef(false);const mixerRef=useRef(mixer);mixerRef.current=mixer;
 const canRadioAdvance=()=>playerReady&&!loadingAudio&&!privateReview&&!comparisonModeEnabled&&!studio&&!videoLock.current&&videoControl.phase==='idle'&&!pitchLock.current&&seekPending.current===0&&!document.hidden&&location.hash===recoveryRoute.current;
 const radioController=useReadyRadio(radio&& !privateReview?{...radio,trackId:selected.providerTrackId,playing,canAdvance:canRadioAdvance}:null);
 const suspendRadio=()=>{naturalFinish.current.invalidate();radioController.cancel()};
 const setRadioEnabled=(on:boolean)=>{if(!on)radioController.cancel();radio?.setEnabled(on)};
 function showError(e:unknown){if(e instanceof Error&&'apiCode' in e){if(e.apiCode==='karaoke_generation_paused'){onCreationPaused?.();setError(trUi('Создание караоке временно приостановлено'));return}if(e.apiCode==='external_lyrics_not_found'||e.apiCode==='external_lyrics_beta_disabled'||e.apiCode==='external_lyrics_unavailable'||e.apiCode==='lyrics_preflight_unavailable'){setExternalPreflight(e.apiCode==='external_lyrics_not_found'?'not_found':e.apiCode==='external_lyrics_beta_disabled'?'disabled':'unavailable');if(previewFormat==='NONE'){setError('')}else{setError(trUi('Не удалось проверить возможность создания караоке. Попробуйте ещё раз.'))}return}}if(e instanceof Error&&'status' in e&&e.status===401){token.current=null;api.invalidateAuth()}setError(e instanceof Error?e.message+('apiCode' in e&&typeof e.apiCode==='string'?' ('+e.apiCode+')':''):trUi('API недоступен'));}
 useEffect(()=>()=>{selectionVersion.current++;selectionAbort.current?.abort();clearTimeout(polling.current);audio.current?.dispose();token.current=null},[]);
 async function session(signal:AbortSignal){if(!api)throw Error(trUi('Нет API'));const authenticated=getTelegramToken();if(authenticated)return authenticated;if(token.current&&token.current.expires>Date.now()+30000)return token.current.value;const r=await api.auth(signal);if(typeof r.accessToken!=='string'||!Number.isFinite(r.expiresIn)||r.expiresIn<=0)throw Error(trUi('Некорректный ответ авторизации'));token.current={value:r.accessToken,expires:Date.now()+r.expiresIn*1000};return token.current.value;}
 function warmAudio(){if(audio.current)return audio.current;if(originalActive)return null;const a=new RemoteAudio();try{a.prepare();audio.current=a;return a}catch{a.dispose();return null}}
 function releaseAudio(){audio.current?.dispose();audio.current=null}
 function checkedJob(payload:unknown):Job{const next=normalizeJob(payload);if(next.state==='ready'&&!next.pairOperationId)throw Error(trUi('API не вернул идентификатор готового караоке'));return next}
 async function acceptJob(next:Job,t:LiveTrack,key:string,c:AbortController,version:number,keepQueued=false){
 if(c.signal.aborted||version!==selectionVersion.current)return;
 if(keepQueued&&next.state==='none'){poll(t,key,c,version);return}
 if(next.state!=='ready'&&t.pairOperationId){onNotReady?.();setResolvedFormat(undefined);setWaitingForLyrics(false);setAlignmentMissing(false);alignmentGate.current=t.providerLyricsFormat==='TEXT';setLyrics([]);setQuality(null);setLyricPair('');mediaTicket.current=undefined;partialDownload.current=null;setDownloadProgress(null);}
 setJob(next);setError('');
 if(next.state==='ready'&&next.pairOperationId){
  const pair=next.pairOperationId,format=next.lyricsFormat!==undefined?next.lyricsFormat:(t.pairOperationId===pair?t.lyricsFormat:undefined);
  setResolvedFormat(format);
  onReadinessObserved?.({...t,pairOperationId:pair,lyricsFormat:format,readyObserved:true,karaokeAvailable:next.karaokeAvailable,karaokeUnavailableReason:next.karaokeUnavailableReason,qualityEditorRevisionId:next.qualityEditorRevisionId,externalLyricsEligible:next.externalLyricsEligible??t.externalLyricsEligible});
  if(next.karaokeAvailable===false||next.karaokeUnavailableReason){setPlayerReady(false);setPlaying(false);setQuality(null);setLyrics([]);setLyricPair('');alignmentGate.current=true;setWaitingForLyrics(true);setAlignmentMissing(false);releaseAudio();if(next.karaokeUnavailableReason==='lyrics_generation_pending'){alignmentAttempts.current++;setAlignmentPhase(alignmentAttempts.current<10?'checking':'paused');if(alignmentAttempts.current<10)poll(t,key,c,version,15000);}else setAlignmentPhase('review');return}
  // The exact stored pair is already usable; provider TEXT is not a second readiness gate.
  if(next.lyricsFormat==='LRC'&&pair===t.pairOperationId&&!next.lyricsPreparationState){
   alignmentGate.current=false;setWaitingForLyrics(false);setAlignmentMissing(false);
   onReady(pair,'LRC');await openPlayer(pair,audio.current);return;
  }
  if(alignmentGate.current||format==='TEXT'||format===null||(format!=='LRC'&&(t.providerLyricsFormat==='TEXT'||previewFormat==='TEXT'))){
   alignmentGate.current=true;setWaitingForLyrics(true);setAlignmentMissing(false);setAlignmentPhase('checking');
   releaseAudio();onKaraokeRequested?.({...t,pairOperationId:pair,lyricsFormat:format});
   alignmentAttempts.current++;
   try{
    const playback=await api.playback(pair,t.providerTrackId,key,AbortSignal.any([c.signal,AbortSignal.timeout(25000)]));
    if(playback.pairOperationId!==pair)throw Error(trUi('Дорожки изменились. Повторите загрузку.'));
    const payload=await api.storedLyrics(pair,undefined,AbortSignal.any([c.signal,AbortSignal.timeout(25000)]),validMediaTicket(playback.mediaTicket));
    if(c.signal.aborted||version!==selectionVersion.current)return;
    const verified=normalizeStoredLyrics(payload,Math.round(playback.durationSeconds*1000));
    if(verified.lines.length){
     setLyrics(verified.lines);setQuality(verified.quality??null);setResolvedFormat('LRC');setWaitingForLyrics(false);alignmentGate.current=false;
     onLyricsAvailable('LRC',pair);onReady(pair,'LRC');await openPlayer(pair);return;
    }
    if(verified.state==='absent'){setAlignmentMissing(true);setResolvedFormat('NONE');onLyricsAvailable('NONE',pair);return}
    if(verified.state==='pending_alignment'){setResolvedFormat('TEXT');onLyricsAvailable('TEXT',pair)}
   }catch(e){if(c.signal.aborted||version!==selectionVersion.current)return;if(e instanceof Error&&(('lyricsPreparationState' in e&&e.lyricsPreparationState==='review')||('apiCode' in e&&e.apiCode==='lyrics_quality_review'))){setAlignmentPhase('review');return}if(e instanceof Error&&'lyricsPreparationState' in e&&e.lyricsPreparationState==='failed'){setAlignmentPhase('failed');return}const status=e instanceof Error&&'status' in e?Number(e.status):0;if(!retryLyricsStatus(status)){setAlignmentPhase('paused');showError(e);return}}
   if(alignmentAttempts.current<10)poll(t,key,c,version,15000);else setAlignmentPhase('paused');
   return;
  }
  onReady(pair,next.lyricsFormat);await openPlayer(pair,audio.current)
 }
 else if(next.state==='queued'||next.state==='running')poll(t,key,c,version);
 else releaseAudio();
 }
 async function getStatus(rejectedPair?:string){if(!api||!selected)return;alignmentAttempts.current=0;setAlignmentMissing(false);setAlignmentPhase('checking');const version=selectionVersion.current;const c=new AbortController();selectionAbort.current?.abort();clearTimeout(polling.current);selectionAbort.current=c;setBusy(true);setError('');try{const key=await session(c.signal);const next=checkedJob(await api.status(selected.providerTrackId,key,AbortSignal.any([c.signal,AbortSignal.timeout(25000)])));if(!c.signal.aborted&&version===selectionVersion.current&&rejectedPair&&next.state==='ready'&&next.pairOperationId===rejectedPair)throw Error('API HTTP 404');if(!c.signal.aborted&&version===selectionVersion.current&&(next.state==='queued'||next.state==='running'))onKaraokeRequested?.(selected);await acceptJob(next,selected,key,c,version)}catch(e){if(!c.signal.aborted&&version===selectionVersion.current){releaseAudio();setAlignmentPhase('paused');showError(e)}}finally{if(version===selectionVersion.current)setBusy(false)}}
 function poll(t:LiveTrack,key:string,c:AbortController,version:number,delay=3000){clearTimeout(polling.current);polling.current=window.setTimeout(async()=>{try{const next=checkedJob(await api.status(t.providerTrackId,key,AbortSignal.any([c.signal,AbortSignal.timeout(25000)])));await acceptJob(next,t,key,c,version,true)}catch(e){if(!c.signal.aborted&&version===selectionVersion.current){setAlignmentPhase('paused');showError(e)}}},delay)}
 async function enqueue(){if(!creationEnabled||!api||!selected||busy||previewChecking||!previewFormat||(previewFormat==='NONE'&&!externalEligible)||playLock.current||!(job?.state==='none'||canRetryKaraoke(job)))return;const telegramToken=getTelegramToken();if(TELEGRAM_CREATION_REQUIRED&&!telegramToken){onTelegramLogin();return}if(previewFormat==='TEXT'||previewFormat==='NONE')alignmentGate.current=true;else warmAudio();const version=selectionVersion.current;playLock.current=true;const c=new AbortController();selectionAbort.current?.abort();clearTimeout(polling.current);selectionAbort.current=c;setBusy(true);setError('');try{const key=telegramToken??await session(c.signal);let t={...selected,providerLyricsFormat:previewFormat??selected.providerLyricsFormat};if(!t.durationMs&&!(job?.state==='failed'&&job.jobId)){const meta=await api.metadata(t.providerTrackId,key,c.signal);t={...t,durationMs:meta.durationMs,title:meta.title,artist:meta.artist,providerLyricsFormat:providerLyricsHint(meta)??t.providerLyricsFormat};}const existing=checkedJob(await api.status(t.providerTrackId,key,c.signal));if((telegramToken!==null&&getTelegramToken()!==key)||(TELEGRAM_CREATION_REQUIRED&&!getTelegramToken()))throw Error(trUi('Войдите через Telegram снова'));let next=existing;if(t.providerLyricsFormat==='NONE'&&!externalEligible){releaseAudio();setJob(existing);return}if(existing.state==='none'||canRetryKaraoke(existing)){next=await submitKaraoke(api,existing,t,key,c.signal)}if(next.state==='queued'||next.state==='running')onKaraokeRequested?.(t);await acceptJob(next,t,key,c,version)}catch(e){if(!c.signal.aborted&&version===selectionVersion.current){releaseAudio();const delay=generationFailureDelay(e);if(delay&&onCreationUnavailable){onCreationUnavailable(delay);setError('')}else showError(e)}}finally{playLock.current=false;if(version===selectionVersion.current)setBusy(false)}}
 async function openPlayer(pairId=job?.pairOperationId,warmed:RemoteAudio|null=null){if(!api||!selected||!pairId||opening.current){warmed?.dispose();return}onKaraokeStart?.();opening.current=true;let recheck=false;const version=selectionVersion.current;setLoadingAudio(true);setDownloadProgress(partialDownload.current?.snapshot('connecting')??null);setError('');const c=new AbortController();selectionAbort.current?.abort();selectionAbort.current=c;const a=warmed||new RemoteAudio();if(audio.current!==a)audio.current?.dispose();audio.current=a;try{a.prepare();const requestPlayback=()=>{
 const ownerToken=getTelegramToken();
 if(privateReview&&(!ownerToken||privateReview.trackId!==selected.providerTrackId||privateReview.pairId!==pairId))throw Error(trUi('Не удалось проверить доступ. Попробуйте ещё раз.'));
 return api.playback(pairId,selected.providerTrackId,ownerToken??token.current?.value,c.signal);
 };
 await waitForForeground(c.signal);const r=await requestPlayback();const pair=r.pairOperationId;if(privateReview)matchFullReviewAudio(privateReview,{trackId:selected.providerTrackId,pairId:pair,durationMs:Math.round(r.durationSeconds*1000)});const urls=[mediaUrl(origin,pair,'instrumental',r.instrumental),mediaUrl(origin,pair,'vocals',r.vocals)];
 const download=partialDownload.current?.matches(urls)?partialDownload.current:new StemDownload(urls);partialDownload.current=download;download.setMediaTicket(r.mediaTicket);mediaTicket.current=validMediaTicket(r.mediaTicket);
 const refresh=async()=>{const next=await requestPlayback();if(next.pairOperationId!==pair||next.durationSeconds!==r.durationSeconds||mediaUrl(origin,pair,'instrumental',next.instrumental)!==urls[0]||mediaUrl(origin,pair,'vocals',next.vocals)!==urls[1])throw Error(trUi('Дорожки изменились. Повторите загрузку.'));download.setMediaTicket(next.mediaTicket);mediaTicket.current=validMediaTicket(next.mediaTicket);};
 await a.load(urls,r.durationSeconds,c.signal,download,progress=>{if(version===selectionVersion.current&&!c.signal.aborted)setDownloadProgress(progress)},refresh);partialDownload.current=null;if(version!==selectionVersion.current||c.signal.aborted){a.dispose();return;}if(startingPlayback.pitch!==0||startingPlayback.speed!==1){try{await a.configureInitialPlayback(startingPlayback.pitch,startingPlayback.speed)}catch{if(version===selectionVersion.current&&!c.signal.aborted)setError(trUi('Не удалось применить настройки тональности и скорости. Используется исходное звучание.'))}}if(version!==selectionVersion.current||c.signal.aborted){a.dispose();return;}const m=mixerRef.current;a.setVolumes(effectiveVolume(m.music,m.musicMuted),effectiveVolume(m.vocals,m.vocalsMuted));if(restoredAt.current===undefined)restoredAt.current=telegramMode==='mini'&&initialTime===undefined&&!comparisonModeEnabled?takeMiniPlayback(selected.providerTrackId,pair,recoveryRoute.current):null;const restored=restoredAt.current;restoredAt.current=null;const start=Math.max(0,Math.min(a.length,initialTime??restored??0));await a.seek(start);if(version!==selectionVersion.current||c.signal.aborted){a.dispose();return;}setLength(a.length);setPitch(a.pitch);setSpeed(a.speed);updateSongSettings({pitch:a.pitch,speed:a.speed},false);setPitchAvailable(a.pitchSupported);setPlayerReady(true);setPosition(start);setLyricPair(pair);onReady(pair);try{if(restored!==null){noteMiniLifecycle('position-restored');setPlaying(false);return}if(start>=a.length){setPlaying(false);return}await waitForForeground(c.signal,false);if(version!==selectionVersion.current||c.signal.aborted){a.dispose();return;}await a.play();if(version!==selectionVersion.current||c.signal.aborted){a.dispose();return}setPlaying(a.playing);if(a.playing){naturalFinish.current.arm();recordPlayback()}}catch(e){if(version===selectionVersion.current&&!c.signal.aborted){setPlaying(false);showError(e)}}}catch(e){a.dispose();if(!c.signal.aborted&&version===selectionVersion.current){if(!privateReview&&!recoveringPlayback.current&&e instanceof Error&&'status' in e&&e.status===404&&'path' in e&&e.path==='/demo/catalog/playback'){recheck=true;}else if(e instanceof Error&&'apiCode' in e&&e.apiCode==='lyrics_quality_review'){alignmentGate.current=true;setWaitingForLyrics(true);setAlignmentMissing(false);setAlignmentPhase('review');setError('');}else showError(e)}}finally{opening.current=false;if(version===selectionVersion.current)setLoadingAudio(false)}if(recheck&&!c.signal.aborted&&version===selectionVersion.current){recoveringPlayback.current=true;try{await getStatus(pairId)}finally{recoveringPlayback.current=false}}}
 // Read only: SDK NONE needs a fresh external-text preflight before creation.
 useEffect(()=>{
  if(selected.pairOperationId||job?.state==='ready'||job?.state==='queued'||job?.state==='running'){setPreviewChecking(false);return}
  if(selected.providerLyricsFormat==='TEXT'||selected.providerLyricsFormat==='LRC'){setPreviewFormat(selected.providerLyricsFormat);setPreviewChecking(false);return}
  if(!job||!(job.state==='none'||job.state==='failed'))return;
  const c=new AbortController();let disposed=false;
  setExternalPreflight('checking');setPreviewChecking(true);
  const deadline=window.setTimeout(()=>{c.abort();if(!disposed){setExternalPreflight('unavailable');setPreviewChecking(false)}},55000);
  void (async()=>{try{
   const key=await session(c.signal);const meta=await api.lyricsPreflight(selected.providerTrackId,key,c.signal);
   if(disposed||c.signal.aborted)return;
   if(meta?.providerTrackId!==selected.providerTrackId)throw Error('track identity');
   setVerifiedLookupHint(meta.providerLyricsFormat==='NONE'?selected.providerTrackId:null);
   const format=meta.providerLyricsFormat==='LRC'||meta.providerLyricsFormat==='TEXT'||meta.providerLyricsFormat==='NONE'?meta.providerLyricsFormat:providerLyricsHint(meta);
   if(format){setPreviewFormat(format);if(format!=='NONE'||selected.providerLyricsFormat==='NONE')onProviderLyricsResolved?.(format)}
   if(format==='NONE'){
    setExternalPreflight(externalLyricsBetaState(meta));
   }else if(!format){setPreviewFormat(undefined);setExternalPreflight('unavailable')}
  }catch{if(!disposed)setExternalPreflight('unavailable')}finally{clearTimeout(deadline);if(!disposed)setPreviewChecking(false)}})();
  return()=>{disposed=true;c.abort();clearTimeout(deadline)};
 },[selected.providerTrackId,selected.pairOperationId,selected.providerLyricsFormat,job?.state,preflightRetry]);
 // Consume only an explicit click's launch intent, after StrictMode's first cleanup.
 useEffect(()=>{const timer=window.setTimeout(()=>{const launch=takeLaunch(selected.providerTrackId);if(launch)audio.current=launch.audio;if(selected.pairOperationId&&!alignmentGate.current)void openPlayer(selected.pairOperationId,audio.current);else void getStatus()},0);return()=>clearTimeout(timer)},[selected.providerTrackId,takeLaunch]);
 useEffect(()=>{
 if(privateReview||!playerReady||!lyricPair)return;
 let disposed=false;let timer:number|undefined;let controller:AbortController|null=null;let attempts=0;
 async function load(){attempts++;controller=new AbortController();const c=controller;const deadline=window.setTimeout(()=>c.abort(),18000);setLyricLoading(true);
 let retryable=false;
 try{if(mediaTicket.current&&attempts>1){const refreshed=await api!.playback(lyricPair,selected.providerTrackId,getTelegramToken()??token.current?.value,c.signal);if(refreshed.pairOperationId!==lyricPair)throw Error(trUi('Дорожки изменились. Повторите загрузку.'));mediaTicket.current=validMediaTicket(refreshed.mediaTicket);}const payload=await api!.storedLyrics(lyricPair,undefined,c.signal,mediaTicket.current);if(disposed)return;const result=normalizeStoredLyrics(payload,Math.round(length*1000));
 setQuality(result.quality??null);
 if(result.lines.length){setLyrics(result.lines);setLyricState('');setCanSubscribe(false);setResolvedFormat('LRC');onLyricsAvailable('LRC',lyricPair);}
 else if(result.state==='pending_alignment'){retryable=true;setCanSubscribe(false);setLyricState(trUi(attempts<10?'Синхронизируем текст…':'Текст пока не готов'));}
 else if(result.state==='absent'){setResolvedFormat('NONE');onLyricsAvailable('NONE',lyricPair);setCanSubscribe(true);setLyricState(trUi('Текст отсутствует в базе'));}
 else if(result.state==='transient_error'){retryable=true;setCanSubscribe(false);setLyricState(trUi('Текст пока не готов'));}
 else {retryable=true;setLyricState(trUi('Текст пока не готов'));}
 }catch(e){if(disposed)return;setQuality(null);const status=e instanceof Error&&'status' in e?Number(e.status):c.signal.aborted?408:0;retryable=retryLyricsStatus(status);const pending=e instanceof Error&&'lyricsProvenance' in e&&e.lyricsProvenance==='pending';setCanSubscribe(false);setLyricState(pending?trUi('Текст пока не готов'):status===401||status===403?trUi('Нет доступа к тексту (HTTP ')+status+trUi('). Откройте караоке заново.'):status===404?trUi('Не удалось найти текст (HTTP 404)'):status===0?(e instanceof ApiError?e.message:trUi('Не удалось связаться с сервером. Повторите запрос.')):status===408?trUi('Время ожидания текста истекло'):trUi('Не удалось проверить наличие текста (HTTP ')+status+')');}
 finally{clearTimeout(deadline);if(!disposed){setLyricLoading(false);if(retryable&&attempts<10)timer=window.setTimeout(()=>void load(),15000);}}
 }
 setLyricState('');setCanSubscribe(false);void load();
 return()=>{disposed=true;controller?.abort();clearTimeout(timer);};
 },[playerReady,lyricPair,selected.providerTrackId,length,lyricRetry]);
 useEffect(()=>{audio.current?.setVolumes(effectiveVolume(mixer.music,mixer.musicMuted),effectiveVolume(mixer.vocals,mixer.vocalsMuted))},[mixer.music,mixer.vocals,mixer.musicMuted,mixer.vocalsMuted]);
 useEffect(()=>{
  if(telegramMode!=='mini'||!playerReady||!lyricPair||comparisonModeEnabled||studio)return;
  const route=recoveryRoute.current;
  let snapshot:{at:number;epoch:number;seek:number}|null=null;
  const save=()=>{const a=audio.current;if(!a||videoLock.current||seekPending.current>0||pitchLock.current)return;saveMiniPlayback(route,selected.providerTrackId,lyricPair,a.position)};
  const suspend=()=>{const a=audio.current;if(!a||videoLock.current||seekPending.current>0||pitchLock.current)return;snapshot={at:a.position,epoch:seekEpoch.current,seek:videoSeekRevision.current};save()};
  const resume=()=>{const a=audio.current;if(!a||!snapshot||document.hidden||videoLock.current||pitchLock.current||seekPending.current>0)return;const value=snapshot;if(value.epoch!==seekEpoch.current||value.seek!==videoSeekRevision.current){snapshot=null;return}if(value.at-a.position>1){snapshot=null;a.cancelAutoRoute();a.markOutputStalled(false);setPlaying(false);void seek(value.at);noteMiniLifecycle('output-position-restored')}else if(a.position>=value.at)snapshot=null};
  const visibility=()=>{if(document.hidden)suspend();else resume()};
  const timer=window.setInterval(()=>{if(!document.hidden)save()},5000);
  document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',suspend);window.addEventListener('pageshow',resume);window.addEventListener('anyminus:telegram-deactivated',suspend);window.addEventListener('anyminus:telegram-resume',resume);
  save();return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',suspend);window.removeEventListener('pageshow',resume);window.removeEventListener('anyminus:telegram-deactivated',suspend);window.removeEventListener('anyminus:telegram-resume',resume);if(location.hash!==route)clearMiniPlayback(route)};
 },[telegramMode,playerReady,lyricPair,comparisonModeEnabled,studio,selected.providerTrackId]);
 useEffect(()=>{if(!playing)return;const watchdog=createOutputWatchdog();let interruptedAt:number|null=null;const t=setInterval(()=>{const a=audio.current;if(!a)return;const now=performance.now(),position=a.position;if(document.hidden&&!videoLock.current){analytics.current.discontinuity();watchdog.reset();interruptedAt=null;return}setPosition(position);if(pitchLock.current||seekPending.current>0||a.nativeUpdating){analytics.current.discontinuity();watchdog.reset();interruptedAt=null;return}if(a.playing&&!a.interrupted)analytics.current.sample(position,a.length,a.speed,now);else analytics.current.discontinuity();if(a.interrupted){watchdog.reset();if(a.automaticRouteMonitoring&&!videoLock.current&&!document.hidden){interruptedAt??=now;if(now-interruptedAt<1000)return;}naturalFinish.current.invalidate();a.markOutputStalled(false);setPlaying(false);setError(trUi('Воспроизведение прервано системой. Нажмите воспроизведение ещё раз.'));}else if(position>=a.length){interruptedAt=null;const finished=naturalFinish.current.consume(a.length>0&&!videoLock.current&&!pitchLock.current&&seekPending.current===0&&location.hash===recoveryRoute.current);a.pause();setPlaying(false);if(analytics.current.hasCompleted()&&!videoLock.current)setShortcutEligible(true);if(finished)radioController.start(true)}else if((interruptedAt=null,watchdog.sample(position,now,!document.hidden&&a.playing,a.automaticRouteMonitoring?400:640))){if(a.automaticRouteMonitoring&&!videoLock.current&&!document.hidden){noteAutoRoute('clock-watchdog-stall',true);void applyAutoRoute(true);return}naturalFinish.current.invalidate();a.markOutputStalled(false);analytics.current.discontinuity();setPlaying(false);setError(trUi('Аудиовыход остановился. Нажмите воспроизведение ещё раз.'));}},80);return()=>{clearInterval(t);analytics.current.discontinuity()}},[playing]);
 let active=-1;for(let i=0;i<lyrics.length;i++)if(lyrics[i].startMs<=position*1000)active=i;
 const songEnded=playerReady&&!playing&&length>0&&position>=length-.001;
 const seekHintAvailable=!songEnded&&lyrics.length>0&&(!videoMode||videoTransportReady);
 const seekHintVisible=seekHintAvailable&&position*1000<lyrics[0].startMs+5000;
 const introRemaining=playerReady?introCountdown(lyrics[0]?.startMs,position,speed):null;
 const interludeRemaining=playerReady&&!songEnded?interludeCountdown(lyrics,active,position,speed):null;
 const inInterlude=interludeRemaining!==null;
 const lyricRef=useRef<HTMLDivElement>(null);
 const [focus,setFocus]=useState(()=>{try{return profileStorage.getItem('anyminus:karaoke-mixer-collapsed')==='true'}catch{return false}});
 const mixerExpanded=!focus||(!videoMode&&coachMixer);
 function toggleMixerFocus(){const next=!focus;setFocus(next);try{profileStorage.setItem('anyminus:karaoke-mixer-collapsed',String(next))}catch{/* storage unavailable */}}
 const [videoTriggerHost,setVideoTriggerHost]=useState<HTMLDivElement|null>(null);const [videoCloseHost,setVideoCloseHost]=useState<HTMLDivElement|null>(null);
 const [coverSource,setCoverSource]=useState<string|null>(null);
 const [loadedBackground,setLoadedBackground]=useState<string|null>(null);
 const [originalFailed,setOriginalFailed]=useState(false);
 const backgroundSource=coverSource?(originalFailed?coverSource:originalCoverFor(selected.providerTrackId)??coverSource):null;
 const backgroundVisible=brightBackground&&playerReady&&!loadingAudio&&!!backgroundSource&&loadedBackground===backgroundSource;
 // Lock the page itself. Only the independent lyrics viewport may scroll.
 const playerVisible=job?.karaokeAvailable!==false&&(playerReady||loadingAudio||(job?.state==='ready'&&!waitingForLyrics&&!alignmentGate.current));useLayoutEffect(()=>{if(!playerVisible)return;document.body.classList.add('karaoke-open');window.scrollTo(0,0);return()=>document.body.classList.remove('karaoke-open')},[playerVisible]);
 const lyricFrame=useRef<number|null>(null);
 function stopLyricMotion(){if(lyricFrame.current!==null){cancelAnimationFrame(lyricFrame.current);lyricFrame.current=null}}
 function centerLine(smooth:boolean){
   if(songEnded)return;
   stopLyricMotion();
   const viewport=lyricRef.current,line=viewport?.querySelector<HTMLElement>('[data-active="true"]')??viewport?.querySelector<HTMLElement>('[data-lyric-preview="true"]');
   if(!viewport)return;
   if(!line)return;
   // Font-size animation changes wrapping and row heights. Recompute the
   // target as the active line grows and the previous line shrinks.
   const target=()=>{
     const available=viewport.clientHeight;
     const row=line.getBoundingClientRect();
     // When a very long lyric exceeds the stage, show its first line instead
     // of centering on the middle of the wrapped text. It remains scrollable.
     // A presentation may place the active lyric higher in its own viewport.
     // Default remains centered; over-height rows still start at their first line.
     const layoutAnchor=Number.parseFloat(getComputedStyle(viewport).getPropertyValue('--am-lyric-anchor'));
     const fraction=Number.isFinite(layoutAnchor)?Math.max(0,Math.min(1,layoutAnchor)):0.5;
     const delta=row.top-viewport.getBoundingClientRect().top-Math.max(0,available-row.height)*fraction;
     return Math.max(0,Math.min(viewport.scrollHeight-available,viewport.scrollTop+delta));
   };
   const from=viewport.scrollTop;
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
   if(!smooth||reduced.matches){viewport.scrollTop=target();return}
   const duration=500;
   let started:number|null=null;
   const tick=(now:number)=>{
     if(!viewport.isConnected||reduced.matches){lyricFrame.current=null;if(viewport.isConnected)viewport.scrollTop=target();return}
     if(started===null)started=now;
     const progress=Math.min(1,(now-started)/duration);
     viewport.scrollTop=from+(target()-from)*lyricScrollEase(progress);
     if(progress<1)lyricFrame.current=requestAnimationFrame(tick);
     else{viewport.scrollTop=target();lyricFrame.current=null}
   };
   lyricFrame.current=requestAnimationFrame(tick);
 }
 useLayoutEffect(()=>{if(playerReady&&autoScroll&&lyrics.length)centerLine(false);else stopLyricMotion()},[playerReady,focus,lyrics,autoScroll,font]);
 useEffect(()=>{if(playerReady&&autoScroll&&lyrics.length)centerLine(true);return stopLyricMotion},[active,inInterlude,playerReady,autoScroll,lyrics.length]);
 useEffect(()=>{
   const el=lyricRef.current;if(!playerReady||!autoScroll||!lyrics.length||!el)return;
   let width=el.clientWidth,height=el.clientHeight;
   const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(()=>{if(width===el.clientWidth&&height===el.clientHeight)return;width=el.clientWidth;height=el.clientHeight;centerLine(false)});
   observer?.observe(el);
   el.addEventListener('wheel',stopLyricMotion,{passive:true});el.addEventListener('touchstart',stopLyricMotion,{passive:true});
   return()=>{observer?.disconnect();el.removeEventListener('wheel',stopLyricMotion);el.removeEventListener('touchstart',stopLyricMotion);stopLyricMotion()};
 },[playerReady,autoScroll,lyrics.length]);
 // Use the same two-stem clock for the screen and operating-system controls.
 async function changeAudio(value:number,kind:'pitch'|'speed'){const a=audio.current;if(!a||!playerReady||pitchLock.current||(videoLock.current&&!videoSeekReady.current)||!pitchAvailable)return;pitchLock.current=true;setPitchBusy(true);const version=selectionVersion.current;
  try{await seekQueue.current;if(audio.current!==a||version!==selectionVersion.current||(videoLock.current&&!videoSeekReady.current))return;if(kind==='pitch')await a.setPitch(value);else await a.setSpeed(value);if(audio.current!==a||version!==selectionVersion.current)return;setPitch(a.pitch);setSpeed(a.speed);updateSongSettings({pitch:a.pitch,speed:a.speed});setPosition(a.position);setPlaying(a.playing);setError('')}
  catch(e){if(audio.current===a&&version===selectionVersion.current){setPitch(a.pitch);setSpeed(a.speed);updateSongSettings({pitch:a.pitch,speed:a.speed},false);setPosition(a.position);setPlaying(a.playing);showError(e)}}
  finally{pitchLock.current=false;if(version===selectionVersion.current)setPitchBusy(false)}
 }
 async function applyAutoRoute(compatibility:boolean){const a=audio.current;if(!a||!playerReady||loadingAudio||pitchLock.current||videoLock.current||a.autoRouteCompatibility===compatibility)return;
  const version=selectionVersion.current,epoch=seekEpoch.current;pitchLock.current=true;routeHandoff.current=true;setPitchBusy(true);analytics.current.discontinuity();
  try{await seekQueue.current;if(audio.current!==a||version!==selectionVersion.current||epoch!==seekEpoch.current||videoLock.current)return;await a.applyAutoCarPlay(compatibility);if(audio.current!==a||version!==selectionVersion.current||epoch!==seekEpoch.current)return;setPosition(a.position);setPlaying(a.playing);setError('');if(a.playing)analytics.current.resume(a.position)}catch(e){if(audio.current===a&&version===selectionVersion.current&&epoch===seekEpoch.current){setPosition(a.position);setPlaying(a.playing);showError(e)}}finally{routeHandoff.current=false;pitchLock.current=false;if(version===selectionVersion.current)setPitchBusy(false)}
 }
 async function startPlayback(){radioController.cancel();const a=audio.current;if(!a||!playerReady||loadingAudio||pitchLock.current||studio)return;try{if(a.playing)return true;if(a.length>0&&a.position>=a.length-.001){historyRecorded.current=false;analytics.current.reset();setShortcutEligible(false)}const version=selectionVersion.current;const m=mixerRef.current;a.setVolumes(effectiveVolume(m.music,m.musicMuted),effectiveVolume(m.vocals,m.vocalsMuted));await a.play(true);if(audio.current!==a||version!==selectionVersion.current)return;setError('');setPlaying(a.playing);setPosition(a.position);if(a.playing){naturalFinish.current.arm();recordPlayback()}return !!a.playing}catch(e){if(audio.current===a){setPlaying(false);showError(e)}return false}}
 function pausePlayback(){naturalFinish.current.invalidate();radioController.cancel();analytics.current.discontinuity();routeHandoff.current=false;seekEpoch.current++;const a=audio.current;if(!a)return;a.cancelAutoRoute();a.pause();setPosition(a.position);setPlaying(false);if(telegramMode==='mini'&&lyricPair&&!videoLock.current&&!comparisonModeEnabled)saveMiniPlayback(recoveryRoute.current,selected.providerTrackId,lyricPair,a.position)}
 function shareCurrent(){const m=mixerRef.current,a=audio.current;onShare({music:m.music,vocals:m.vocals,musicMuted:m.musicMuted,vocalsMuted:m.vocalsMuted,pitch:playerReady&&a?a.pitch:pitch,speed:playerReady&&a?a.speed:speed},playerReady&&a?Math.floor(a.position):undefined)}
 async function toggle(){if(pitchLock.current)return;if(videoLock.current){videoTransport.current?.toggle();return;}if(playing)pausePlayback();else await startPlayback()}
 const seekQueue=useRef<Promise<void>>(Promise.resolve());
 function seek(n:number){const a=audio.current;if(!a||!playerReady||pitchLock.current||(videoLock.current&&!videoSeekReady.current)||!Number.isFinite(n))return Promise.resolve();naturalFinish.current.invalidate();radioController.cancel();const version=selectionVersion.current,epoch=seekEpoch.current;const target=Math.max(0,Math.min(a.length,n));const valid=()=>audio.current===a&&version===selectionVersion.current&&epoch===seekEpoch.current&&(!videoLock.current||videoSeekReady.current);analytics.current.discontinuity();seekPending.current++;const task=async()=>{try{if(!valid())return;videoSeekRevision.current++;const restarting=a.length>0&&a.position>=a.length-.001&&target<a.length-.001;await a.seek(target);if(!valid())return;if(a.playing&&target<a.length-.001)naturalFinish.current.arm();if(restarting){historyRecorded.current=false;analytics.current.reset();setShortcutEligible(false);if(a.playing)recordPlayback()}setPosition(a.position);setPlaying(a.playing);if(telegramMode==='mini'&&lyricPair&&!videoLock.current&&!comparisonModeEnabled)saveMiniPlayback(recoveryRoute.current,selected.providerTrackId,lyricPair,a.position);if('mediaSession' in navigator)try{navigator.mediaSession.playbackState=a.playing?'playing':'paused';navigator.mediaSession.setPositionState({duration:a.length,playbackRate:a.speed,position:a.position})}catch{}}catch(e){if(valid()){setPosition(a.position);setPlaying(a.playing);showError(e)}}finally{seekPending.current--}};seekQueue.current=seekQueue.current.then(task,task);return seekQueue.current}
 useKaraokeWakeLock(playerReady&&!studio&&playing);
 const systemTrackNavigation=!!radio&&!privateReview&&!comparisonModeEnabled&&!studio&&!videoMode;
 useSystemMedia({ready:playerReady&&!loadingAudio&&!studio,title:selected.title,artist:selected.artist,artwork:coverFor(selected.providerTrackId,selected.coverUrl),playing,length,position,speed,play:()=>{if(!videoLock.current)void startPlayback()},pause:pausePlayback,seek:n=>void seek(n),currentTime:()=>audio.current?.position??0,isPlaying:()=>!!audio.current?.playing||routeHandoff.current,allowOutputLossPause:()=>!videoLock.current&&!routeHandoff.current,allowInterruptionPause:()=>!videoLock.current&&!routeHandoff.current,next:systemTrackNavigation?()=>{if(canRadioAdvance())radioController.start(false)}:undefined,previous:systemTrackNavigation?()=>{if(!canRadioAdvance())return;suspendRadio();if(!radio?.previous?.(selected.providerTrackId))void seek(0)}:undefined});
 function openStudio(revision:string,pair:string){if(!getTelegramToken()){onTelegramLogin();return}if(!studioAccount||videoMode||comparisonModeEnabled)return;pausePlayback();onKaraokeStart?.();setStudio({revision,pair})}
 // Preserve the dock's grid footprint and diagnostics while initial media/lyrics load.
 // A returned lyrics status/error must still allow the user to pause or recover.
 const controlsReady=playerReady&&!loadingAudio&&(lyrics.length>0||songEnded||videoMode||!!lyricState||!!error);
 const prepareVideoPlayback=async()=>{const a=audio.current;if(!a)throw Error(trUi("Аудио не готово"));const at=a.position,version=selectionVersion.current;pausePlayback();await seekQueue.current;if(audio.current!==a||version!==selectionVersion.current||!videoLock.current)return;await a.seek(at);if(audio.current!==a||version!==selectionVersion.current||!videoLock.current)return;a.prepareRecordingOutput();setPosition(a.position);setError('')};
 const updateVideoMode=(v:boolean)=>{videoLock.current=v;if(v)suspendRadio();setVideoMode(v);if(!v){videoSeekReady.current=false;seekEpoch.current++;setVideoTransportReady(false)}};
 const updateVideoTransportReady=(v:boolean)=>{videoSeekReady.current=v;setVideoTransportReady(v)};
 const getPlaybackPositionMs=()=>Math.max(0,Math.min(Math.round(length*1000),Math.round((audio.current?.position??position)*1000)));
 const lyricsQualityEditor:typeof api.lyricsQualityEditor=(...args)=>api.lyricsQualityEditor(...args);
 const lyricsQualityEditorAudio:typeof api.lyricsQualityEditorAudio=(...args)=>api.lyricsQualityEditorAudio(...args);
 const lyricsQualityPropose:typeof api.lyricsQualityPropose=(...args)=>api.lyricsQualityPropose(...args);
 const lyricsQualityFeedback:typeof api.lyricsQualityFeedback=(...args)=>api.lyricsQualityFeedback(...args);
 const karaokeFeedback:typeof api.karaokeFeedback=(...args)=>api.karaokeFeedback(...args);
 const lrcRecheckStatus=(key:string,signal:AbortSignal)=>api.lrcRecheckStatus({trackId:selected.providerTrackId,pairId:lyricPair!},key,signal);
 const lrcRecheckStart=(key:string,signal:AbortSignal)=>api.lrcRecheckStart({trackId:selected.providerTrackId,pairId:lyricPair!},key,signal);
 const lrcRecheckSelect=(key:string,expectedRevision:string|null,resultSha:string|null,signal:AbortSignal)=>api.lrcRecheckSelect({trackId:selected.providerTrackId,pairId:lyricPair!,expectedRevision,resultSha},key,signal);
 const hasCatalogApi=!!api;
 const outputRoute=useKaraokeOutputRoute({audio,playing,ready:playerVisible&&playerReady&&!loadingAudio,blocked:videoMode||pitchBusy,isSeeking:()=>seekPending.current>0,onAutoRoute:compatibility=>void applyAutoRoute(compatibility)});
 return {mayFindLyrics,lookupState,findLyrics,developerMode,radio:radio&&!privateReview?{...radioController,enabled:radio.enabled,setEnabled:setRadioEnabled,suspend:suspendRadio,available:playerReady&&!loadingAudio&&!comparisonModeEnabled&&!studio&&!videoMode&&videoControl.phase==='idle'}:null,privateReview,lyricsQualityEditor,lyricsQualityEditorAudio,lyricsQualityPropose,lyricsQualityFeedback,karaokeFeedback,lrcRecheckStatus,lrcRecheckStart,lrcRecheckSelect,hasCatalogApi,creationEnabled,creationUnavailable,onOriginal,originalPlaying,telegramAuthorized,telegramBusy,telegramMode,telegramError,getTelegramToken,onTelegramLogin,lyricsSubscribed,onToggleLyricsSubscription,onOpenLyricsRequests,onBack,nativeBack,selected,liked,onLike,onShareAfterSong,onShareAfterVideo,onArtist,onSearch,font,brightBackground,onToggleBrightBackground,recordingAccountToken,studio,setStudio,studioAccount,shortcutEligible,mixer,error,busy,job,resolvedFormat,waitingForLyrics,alignmentMissing,alignmentPhase,externalPreflight,externalEligible,setPreflightRetry,previewFormat,previewChecking,quality,providerLyrics,setLyrics,lyricState,canSubscribe,lyricPair,setLyricRetry,lyricLoading,position,length,playing,playerReady,loadingAudio,comparisonModeEnabled,comparison,comparisonMode,setComparisonMode,setRecheckPreview,downloadProgress,comparisonStatus,setComparisonRetry,coachMixer,setCoachMixer,videoMode,videoControl,setVideoControl,videoAccount,videoTransport,videoTransportReady,videoSeekRevision,lyrics,pitch,speed,pitchBusy,pitchAvailable,audio,warmAudio,getStatus,enqueue,openPlayer,active,songEnded,seekHintAvailable,seekHintVisible,introRemaining,interludeRemaining,lyricRef,focus,mixerExpanded,toggleMixerFocus,videoTriggerHost,setVideoTriggerHost,videoCloseHost,setVideoCloseHost,coverSource,setCoverSource,setLoadedBackground,setOriginalFailed,backgroundSource,backgroundVisible,playerVisible,changeAudio,outputRoute,startPlayback,pausePlayback,shareCurrent,toggle,seek,openStudio,controlsReady,prepareVideoPlayback,updateVideoMode,updateVideoTransportReady,getPlaybackPositionMs,statusText,telegramCreationRequired:TELEGRAM_CREATION_REQUIRED};
}
export type LiveCatalogViewModel=ReturnType<typeof useLiveCatalogController>;
export function LiveCatalog(props:Props){
 const templateId=useInterfaceTemplateId();
 const model=useLiveCatalogController(props);
 const View=resolveInterfaceView(templateId,liveCatalogViews);return <View {...model}/>;
}
