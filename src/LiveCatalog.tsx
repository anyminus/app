import {collectPractice,parsePractice,readPractice} from './localPractice.mjs';
import {LyricsRecheckControl,type RecheckLine} from './LyricsRecheckControl';
import {KaraokeFeedback} from './KaraokeFeedback';
import {keepTitleWords} from './titleTypography.mjs';
import {LyricsStudio} from './LyricsStudio';
import {LyricsQualityFeedback,type LyricsQualityIdentity} from './LyricsQualityFeedback';
import {LyricsComparison,type Comparison,type ComparisonMode} from './LyricsComparison';
import {comparisonEnabled,comparisonAccessKey,fetchComparison} from './lyrics-comparison.mjs';
import {SongEndPanel} from './SongEndPanel';
import {HomeShortcutOffer} from './HomeShortcut';
import {LyricsRequestAction} from './LyricsRequestAction';
import {ExternalLyricsBetaNotice,LyricsPreparationStatus,type ExternalLyricsBetaState,type LyricsCheckPhase} from './LyricsPreparationStatus';
import {PlayerCoach} from './PlayerCoach';
import {CountdownPop} from './CountdownPop';
import {AccountProfileStore,useProfileStorage} from './profileStorage';
import {t as trUi} from './i18n.mjs';
import {Fragment,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {usePlayerEdgeBackground} from './playerEdgeBackground';
import {ArrowLeft,Bell,MousePointer2,Heart,Send,Share2,MicVocal,Pause,Play,RefreshCw,Circle,Square} from 'lucide-react';
import {normalizeJob,mediaUrl,providerLyricsHint,canRetryKaraoke,submitKaraoke} from './api.mjs';
import {orderProcessingPhase} from './karaokeOrderState.mjs';
import {generationFailureDelay} from './generation-availability.mjs';
import {api,origin,coverFor,originalCoverFor,type LiveTrack} from './catalog';
import {RemoteAudio} from './RemoteAudio';
import {PlayerRouteDiagnostics} from './RouteDiagnostics';
import {noteAutoRoute,noteMiniLifecycle} from './routeDiagnostics';
import {takeMiniPlayback,saveMiniPlayback,clearMiniPlayback} from './miniPlaybackRecovery';
import {StemDownload,waitForForeground,type DownloadProgress} from './stemDownload';
import {VideoKaraoke,type VideoTransport,type VideoControlState} from './VideoKaraoke';
import {useSystemMedia} from './useSystemMedia';
import {createPlaybackOccurrence} from './playbackAnalytics.mjs';
import {createOutputWatchdog} from './adaptiveAudio.mjs';
import {enqueuePlaybackEvent} from './analytics';
import {normalizeStoredLyrics,retryLyricsStatus,lyricScrollEase,introCountdown,interludeCountdown} from './lyrics.mjs';
import {Mixer,Artwork,IconButton,ArtistLinks,KaraokeReadyStatus,ProviderLyricsStatus} from './components';
import {Button,ScreenHeader,Slider,StepperPanel,LoadingState,ErrorState} from './design-system';
import {effectiveVolume} from './mixer.mjs';
import type {PlaybackSettings} from './sharedPlayback.mjs';
import {readSongPlayback,saveSongPlayback} from './songPlayback.mjs';
import {formatTime} from './model.mjs';
type Job={state:string;processingStarted?:boolean;stage?:string;pairOperationId:string|null;retryable:boolean;karaokeAvailable?:boolean;externalLyricsEligible?:boolean;qualityEditorRevisionId?:string;karaokeUnavailableReason?:LiveTrack['karaokeUnavailableReason'];jobId?:string;lyricsFormat?:LiveTrack['lyricsFormat']};
type Line={text:string;startMs:number;endMs:number|null};
type Props={creationEnabled?:boolean;creationUnavailable?:boolean;onCreationUnavailable?:(delay:number)=>void;onCreationPaused?:()=>void;onOriginal?:()=>void;originalPlaying?:boolean;originalActive?:boolean;onKaraokeStart?:()=>void;recordingAccountToken?:string|null;practiceScope?:string|null;telegramAuthorized:boolean;telegramBusy:boolean;telegramMode?:'checking'|'mini'|'browser';telegramError:string;getTelegramToken:()=>string|null;onTelegramLogin:()=>void;onTelegramLogout:()=>void;lyricsSubscribed:boolean;onToggleLyricsSubscription:()=>void;onOpenLyricsRequests:()=>void;onLyricsAvailable:(format:'TEXT'|'LRC'|'NONE',pair:string)=>void;onProviderLyricsResolved?:(format:'TEXT'|'LRC'|'NONE')=>void;onBack:()=>void;nativeBack?:boolean;track:LiveTrack;takeLaunch:(id:string)=>{id:string;audio:RemoteAudio|null}|null;onReady:(pair:string,format?:LiveTrack['lyricsFormat'])=>void;onNotReady?:()=>void;onReadinessObserved?:(track:LiveTrack)=>void;onKaraokeRequested?:(track:LiveTrack)=>void;liked:boolean;onLike:()=>void;onShare:(settings:PlaybackSettings,time?:number)=>void;onShareAfterSong?:()=>void;onShareAfterVideo?:(file:File)=>void;initialPlayback?:PlaybackSettings;initialTime?:number;onArtist:(credit?:{author_id:string;name:string})=>void;onSearch:()=>void;onPlayed:()=>void;font:number;autoScroll:boolean;brightBackground?:boolean;onToggleBrightBackground?:()=>void;rememberSongPlayback?:boolean};
// Only verified Telegram sessions can submit creation requests.
const TELEGRAM_CREATION_REQUIRED=true;
const statusText:Record<string,string>={none:'Караоке ещё не создано',queued:'В очереди',running:'Обработка дорожек',ready:'Караоке в базе',failed:'Обработка не удалась'};
function validMediaTicket(value:unknown):string|undefined{return typeof value==='string'&&value.length<=8192&&/^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/.test(value)?value:undefined;}
// Keep the decorative exit mounted independently of the audio state, so fast
// playback confirmation cannot truncate it. The gesture starts audio immediately.
function KaraokeResumeOverlay({visible,blocked,onResume}:{visible:boolean;blocked:boolean;onResume:()=>Promise<boolean|undefined>}){
 const [animating,setAnimating]=useState(false),[pending,setPending]=useState(false);
 const attempt=useRef(false),timer=useRef<number|null>(null),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(timer.current!==null)window.clearTimeout(timer.current)}},[]);
 function activate(){
  if(!visible||blocked||attempt.current)return;
  attempt.current=true;setPending(true);
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   setAnimating(true);timer.current=window.setTimeout(()=>{timer.current=null;setAnimating(false)},240);
  }
  void onResume().finally(()=>{attempt.current=false;if(mounted.current)setPending(false)});
 }
 if(!visible&&!animating)return null;
 return <>
  <div className={'karaoke-resume-scrim'+(animating?' is-activating':'')} aria-hidden="true"/>
  <div className={'karaoke-resume-layer'+(animating?' is-activating':'')} aria-hidden={!visible}>
   <button type="button" className="karaoke-resume-overlay" aria-label={trUi("Продолжить воспроизведение")} disabled={blocked||pending||animating||!visible} onClick={activate}><Play fill="currentColor" size={56} aria-hidden="true"/></button>
  </div>
 </>;
}
export function LiveCatalog({creationEnabled=true,creationUnavailable=false,onCreationUnavailable,onCreationPaused,onOriginal,originalPlaying,originalActive,onKaraokeStart,recordingAccountToken,practiceScope,telegramAuthorized,telegramBusy,telegramMode='browser',telegramError,getTelegramToken,onTelegramLogin,lyricsSubscribed,onToggleLyricsSubscription,onOpenLyricsRequests,onLyricsAvailable,onProviderLyricsResolved,onBack,nativeBack=false,track:selected,takeLaunch,onReady,onNotReady,onReadinessObserved,onKaraokeRequested,liked,onLike,onShare,onShareAfterSong,onShareAfterVideo,onArtist,onSearch,onPlayed,font,autoScroll,brightBackground=true,onToggleBrightBackground,initialPlayback,initialTime,rememberSongPlayback=true}:Props){
 const profileStorage=useProfileStorage();
 const recoveryRoute=useRef(location.hash);
 const restoredAt=useRef<number|null|undefined>(undefined);
 const [studio,setStudio]=useState<{revision:string;pair:string}|null>(null);
 const studioAccount=profileStorage instanceof AccountProfileStore?profileStorage.accountId:null;
 const historyRecorded=useRef(false);
 const [shortcutEligible,setShortcutEligible]=useState(false);
 const practice=useRef<{key:string;id:string}|null>(null);
 const activePracticeScope=useRef<string|null>(null);
 activePracticeScope.current=practiceScope??null;
 const analytics=useRef(createPlaybackOccurrence('karaoke',selected.providerTrackId,(event:Parameters<typeof enqueuePlaybackEvent>[0])=>{
  enqueuePlaybackEvent(event);
  const key=activePracticeScope.current;
  if(event.kind==='start'){
   practice.current=key&&parsePractice(readPractice(key)).enabled?{key,id:event.playbackId}:null;
  }else if(practice.current?.key===key&&practice.current?.id===event.playbackId){
   collectPractice(key,event);
  }
 }));
 function recordPlayback(){const a=audio.current;if(a?.playing)analytics.current.resume(a.position);if(!historyRecorded.current){historyRecorded.current=true;onPlayed()}}
 const [startingPlayback]=useState(()=>readSongPlayback(selected.providerTrackId,rememberSongPlayback,initialPlayback,profileStorage));
 const [songSettings,setSongSettings]=useState(startingPlayback);
 const songSettingsRef=useRef(songSettings);
 function updateSongSettings(patch:Partial<PlaybackSettings>,persist=true){
   const next={...songSettingsRef.current,...patch};songSettingsRef.current=next;setSongSettings(next);
   if(persist)saveSongPlayback(selected.providerTrackId,rememberSongPlayback,next,profileStorage);
 }
 const mixer={music:songSettings.music,vocals:songSettings.vocals,musicMuted:songSettings.musicMuted,vocalsMuted:songSettings.vocalsMuted,onMusic:(music:number)=>updateSongSettings({music}),onVocals:(vocals:number)=>updateSongSettings({vocals}),onToggleMusic:()=>updateSongSettings({musicMuted:!songSettingsRef.current.musicMuted}),onToggleVocals:()=>updateSongSettings({vocalsMuted:!songSettingsRef.current.vocalsMuted})};
 const mediaTicket=useRef<string|undefined>(undefined);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [job,setJob]=useState<Job|null>(()=>selected.pairOperationId?{state:'ready',pairOperationId:selected.pairOperationId,retryable:false,lyricsFormat:selected.lyricsFormat,karaokeAvailable:selected.karaokeAvailable,karaokeUnavailableReason:selected.karaokeUnavailableReason,qualityEditorRevisionId:selected.qualityEditorRevisionId,externalLyricsEligible:selected.externalLyricsEligible}:null);const [resolvedFormat,setResolvedFormat]=useState<LiveTrack['lyricsFormat']>(selected.lyricsFormat);const alignmentGate=useRef(selected.karaokeAvailable===false||selected.lyricsFormat==='TEXT'||selected.lyricsFormat===null||(selected.lyricsFormat!=='LRC'&&selected.providerLyricsFormat==='TEXT'));const [waitingForLyrics,setWaitingForLyrics]=useState(!!selected.pairOperationId&&alignmentGate.current);const [alignmentMissing,setAlignmentMissing]=useState(false);const alignmentAttempts=useRef(0);const [alignmentPhase,setAlignmentPhase]=useState<LyricsCheckPhase>('checking');const [externalPreflight,setExternalPreflight]=useState<ExternalLyricsBetaState>('checking');const externalEligible=externalPreflight==='found';const [preflightRetry,setPreflightRetry]=useState(0);const [previewFormat,setPreviewFormat]=useState<LiveTrack['providerLyricsFormat']>(selected.providerLyricsFormat);const [previewChecking,setPreviewChecking]=useState(!selected.pairOperationId&&(!selected.providerLyricsFormat||selected.providerLyricsFormat==='NONE'));const [quality,setQuality]=useState<LyricsQualityIdentity|null>(null);const [providerLyrics,setLyrics]=useState<Line[]>([]);const [lyricState,setLyricState]=useState('');const [canSubscribe,setCanSubscribe]=useState(false);const [lyricPair,setLyricPair]=useState('');const [lyricRetry,setLyricRetry]=useState(0);const [lyricLoading,setLyricLoading]=useState(false);const [position,setPosition]=useState(0);const [length,setLength]=useState(0);const [playing,setPlaying]=useState(false);const [playerReady,setPlayerReady]=useState(false);const [loadingAudio,setLoadingAudio]=useState(false);
 const comparisonModeEnabled=comparisonEnabled(location.hash,selected.providerTrackId);
 const [comparison,setComparison]=useState<Comparison|null>(null),[comparisonMode,setComparisonMode]=useState<ComparisonMode>('aligned');
 const [recheckPreview,setRecheckPreview]=useState<RecheckLine[]|null>(null);
 const [downloadProgress,setDownloadProgress]=useState<DownloadProgress|null>(null);const partialDownload=useRef<StemDownload|null>(null);
 const previewAccess=comparisonModeEnabled?comparisonAccessKey(location.hash):null;
 const [comparisonStatus,setComparisonStatus]=useState<'loading'|'error'|'missing'|'ready'>('loading');
 const [comparisonRetry,setComparisonRetry]=useState(0);
 useEffect(()=>{
  if(!comparisonModeEnabled||!playerReady||length<=0)return;
  if(!previewAccess){setComparison(null);setComparisonStatus('missing');return}
  const c=new AbortController();let disposed=false;
  setComparisonStatus('loading');
  const timer=window.setTimeout(()=>c.abort(),30000);
  void fetchComparison(previewAccess,selected.providerTrackId,Math.round(length*1000),c.signal).then(value=>{if(!disposed){setComparison(value);setComparisonMode('aligned');setComparisonStatus('ready')}}).catch(()=>{if(!disposed)setComparisonStatus('error')}).finally(()=>clearTimeout(timer));
  return()=>{disposed=true;clearTimeout(timer);c.abort()};
 },[comparisonModeEnabled,previewAccess,playerReady,length,selected.providerTrackId,comparisonRetry]);
 const [coachMixer,setCoachMixer]=useState(false);
 const [videoMode,setVideoMode]=useState(false);const [videoControl,setVideoControl]=useState<VideoControlState>({phase:'idle',blocked:true});const videoAccount=useRef(recordingAccountToken);if(!videoMode)videoAccount.current=recordingAccountToken;const videoLock=useRef(false);const videoTransport=useRef<VideoTransport|null>(null);const [videoTransportReady,setVideoTransportReady]=useState(false);const videoSeekReady=useRef(false);const seekEpoch=useRef(0);const videoSeekRevision=useRef(0);const seekPending=useRef(0);
 const lyrics=comparisonModeEnabled&&comparison?comparison[comparisonMode]:!videoMode&&recheckPreview?recheckPreview:providerLyrics;
 const [pitch,setPitch]=useState(startingPlayback.pitch);const [speed,setSpeed]=useState(startingPlayback.speed);const [pitchBusy,setPitchBusy]=useState(false);const [pitchAvailable,setPitchAvailable]=useState(false);const pitchLock=useRef(false);const routeHandoff=useRef(false);
 const token=useRef<{value:string;expires:number}|null>(null);const audio=useRef<RemoteAudio|null>(null);const selectionAbort=useRef<AbortController|null>(null);const polling=useRef<number>(0);const playLock=useRef(false);const selectionVersion=useRef(0);const opening=useRef(false);const recoveringPlayback=useRef(false);const mixerRef=useRef(mixer);mixerRef.current=mixer;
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
  if(next.karaokeAvailable===false){setPlayerReady(false);setPlaying(false);setQuality(null);setLyrics([]);setLyricPair('');alignmentGate.current=true;setWaitingForLyrics(true);setAlignmentMissing(false);releaseAudio();if(next.karaokeUnavailableReason==='lyrics_generation_pending'){alignmentAttempts.current++;setAlignmentPhase(alignmentAttempts.current<10?'checking':'paused');if(alignmentAttempts.current<10)poll(t,key,c,version,15000);}else setAlignmentPhase('review');return}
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
 async function openPlayer(pairId=job?.pairOperationId,warmed:RemoteAudio|null=null){if(!api||!selected||!pairId||opening.current){warmed?.dispose();return}onKaraokeStart?.();opening.current=true;let recheck=false;const version=selectionVersion.current;setLoadingAudio(true);setDownloadProgress(partialDownload.current?.snapshot('connecting')??null);setError('');const c=new AbortController();selectionAbort.current?.abort();selectionAbort.current=c;const a=warmed||new RemoteAudio();if(audio.current!==a)audio.current?.dispose();audio.current=a;try{a.prepare();const requestPlayback=()=>api.playback(pairId,selected.providerTrackId,getTelegramToken()??token.current?.value,c.signal);
 await waitForForeground(c.signal);const r=await requestPlayback();const pair=r.pairOperationId;const urls=[mediaUrl(origin,pair,'instrumental',r.instrumental),mediaUrl(origin,pair,'vocals',r.vocals)];
 const download=partialDownload.current?.matches(urls)?partialDownload.current:new StemDownload(urls);partialDownload.current=download;download.setMediaTicket(r.mediaTicket);mediaTicket.current=validMediaTicket(r.mediaTicket);
 const refresh=async()=>{const next=await requestPlayback();if(next.pairOperationId!==pair||next.durationSeconds!==r.durationSeconds||mediaUrl(origin,pair,'instrumental',next.instrumental)!==urls[0]||mediaUrl(origin,pair,'vocals',next.vocals)!==urls[1])throw Error(trUi('Дорожки изменились. Повторите загрузку.'));download.setMediaTicket(next.mediaTicket);mediaTicket.current=validMediaTicket(next.mediaTicket);};
 await a.load(urls,r.durationSeconds,c.signal,download,progress=>{if(version===selectionVersion.current&&!c.signal.aborted)setDownloadProgress(progress)},refresh);partialDownload.current=null;if(version!==selectionVersion.current||c.signal.aborted){a.dispose();return;}if(startingPlayback.pitch!==0||startingPlayback.speed!==1){try{await a.configureInitialPlayback(startingPlayback.pitch,startingPlayback.speed)}catch{if(version===selectionVersion.current&&!c.signal.aborted)setError(trUi('Не удалось применить настройки тональности и скорости. Используется исходное звучание.'))}}if(version!==selectionVersion.current||c.signal.aborted){a.dispose();return;}const m=mixerRef.current;a.setVolumes(effectiveVolume(m.music,m.musicMuted),effectiveVolume(m.vocals,m.vocalsMuted));if(restoredAt.current===undefined)restoredAt.current=telegramMode==='mini'&&initialTime===undefined&&!comparisonModeEnabled?takeMiniPlayback(selected.providerTrackId,pair,recoveryRoute.current):null;const restored=restoredAt.current;restoredAt.current=null;const start=Math.max(0,Math.min(a.length,initialTime??restored??0));await a.seek(start);if(version!==selectionVersion.current||c.signal.aborted){a.dispose();return;}setLength(a.length);setPitch(a.pitch);setSpeed(a.speed);updateSongSettings({pitch:a.pitch,speed:a.speed},false);setPitchAvailable(a.pitchSupported);setPlayerReady(true);setPosition(start);setLyricPair(pair);onReady(pair);try{if(restored!==null){noteMiniLifecycle('position-restored');setPlaying(false);return}if(start>=a.length){setPlaying(false);return}await a.play();if(version!==selectionVersion.current||c.signal.aborted){a.dispose();return}setPlaying(a.playing);if(a.playing)recordPlayback()}catch(e){if(version===selectionVersion.current&&!c.signal.aborted){setPlaying(false);showError(e)}}}catch(e){a.dispose();if(!c.signal.aborted&&version===selectionVersion.current){if(!recoveringPlayback.current&&e instanceof Error&&'status' in e&&e.status===404&&'path' in e&&e.path==='/demo/catalog/playback'){recheck=true;}else if(e instanceof Error&&'apiCode' in e&&e.apiCode==='lyrics_quality_review'){alignmentGate.current=true;setWaitingForLyrics(true);setAlignmentMissing(false);setAlignmentPhase('review');setError('');}else showError(e)}}finally{opening.current=false;if(version===selectionVersion.current)setLoadingAudio(false)}if(recheck&&!c.signal.aborted&&version===selectionVersion.current){recoveringPlayback.current=true;try{await getStatus(pairId)}finally{recoveringPlayback.current=false}}}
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
   const format=meta.providerLyricsFormat==='LRC'||meta.providerLyricsFormat==='TEXT'||meta.providerLyricsFormat==='NONE'?meta.providerLyricsFormat:providerLyricsHint(meta);
   if(format){setPreviewFormat(format);if(format!=='NONE'||selected.providerLyricsFormat==='NONE')onProviderLyricsResolved?.(format)}
   if(format==='NONE'){
    const state=meta.externalLyricsPreflight;
    setExternalPreflight(state==='found'&&meta.externalLyricsEligible===true?'found':state==='not_found'||state==='disabled'?state:'unavailable');
   }else if(!format){setPreviewFormat(undefined);setExternalPreflight('unavailable')}
  }catch{if(!disposed)setExternalPreflight('unavailable')}finally{clearTimeout(deadline);if(!disposed)setPreviewChecking(false)}})();
  return()=>{disposed=true;c.abort();clearTimeout(deadline)};
 },[selected.providerTrackId,selected.pairOperationId,selected.providerLyricsFormat,job?.state,preflightRetry]);
 // Consume only an explicit click's launch intent, after StrictMode's first cleanup.
 useEffect(()=>{const timer=window.setTimeout(()=>{const launch=takeLaunch(selected.providerTrackId);if(launch)audio.current=launch.audio;if(selected.pairOperationId&&!alignmentGate.current)void openPlayer(selected.pairOperationId,audio.current);else void getStatus()},0);return()=>clearTimeout(timer)},[selected.providerTrackId,takeLaunch]);

 useEffect(()=>{
 if(!playerReady||!lyricPair)return;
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
 }catch(e){if(disposed)return;setQuality(null);const status=e instanceof Error&&'status' in e?Number(e.status):c.signal.aborted?408:0;retryable=retryLyricsStatus(status);const pending=e instanceof Error&&'lyricsProvenance' in e&&e.lyricsProvenance==='pending';setCanSubscribe(false);setLyricState(pending?trUi('Текст пока не готов'):status===401||status===403?trUi('Нет доступа к тексту (HTTP ')+status+trUi('). Откройте караоке заново.'):status===404?trUi('Не удалось найти текст (HTTP 404)'):status===0?trUi('Не удалось загрузить текст: сеть или CORS'):status===408?trUi('Время ожидания текста истекло'):trUi('Не удалось проверить наличие текста (HTTP ')+status+')');}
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
 useEffect(()=>{if(!playing)return;const watchdog=createOutputWatchdog();let interruptedAt:number|null=null;const t=setInterval(()=>{const a=audio.current;if(!a)return;const now=performance.now(),position=a.position;if(document.hidden&&!videoLock.current){analytics.current.discontinuity();watchdog.reset();interruptedAt=null;return}setPosition(position);if(pitchLock.current||seekPending.current>0||a.nativeUpdating){analytics.current.discontinuity();watchdog.reset();interruptedAt=null;return}if(a.playing&&!a.interrupted)analytics.current.sample(position,a.length,a.speed,now);else analytics.current.discontinuity();if(a.interrupted){watchdog.reset();if(a.automaticRouteMonitoring&&!videoLock.current&&!document.hidden){interruptedAt??=now;if(now-interruptedAt<1000)return;}a.markOutputStalled(false);setPlaying(false);setError(trUi('Воспроизведение прервано системой. Нажмите воспроизведение ещё раз.'));}else if(position>=a.length){interruptedAt=null;a.pause();setPlaying(false);if(analytics.current.hasCompleted()&&!videoLock.current)setShortcutEligible(true)}else if((interruptedAt=null,watchdog.sample(position,now,!document.hidden&&a.playing,a.automaticRouteMonitoring?400:640))){if(a.automaticRouteMonitoring&&!videoLock.current&&!document.hidden){noteAutoRoute('clock-watchdog-stall',true);void applyAutoRoute(true);return}a.markOutputStalled(false);analytics.current.discontinuity();setPlaying(false);setError(trUi('Аудиовыход остановился. Нажмите воспроизведение ещё раз.'));}},80);return()=>{clearInterval(t);analytics.current.discontinuity()}},[playing]);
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
 usePlayerEdgeBackground(playerVisible,backgroundVisible&&!videoMode,backgroundSource,coverFor(selected.providerTrackId));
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
     const delta=row.top-viewport.getBoundingClientRect().top+Math.min(0,(row.height-available)/2);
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
 useEffect(()=>{if(playerReady&&autoScroll&&lyrics.length)centerLine(true);return stopLyricMotion},[active,inInterlude,introRemaining!==null,playerReady,autoScroll,lyrics.length]);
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
 async function startPlayback(){const a=audio.current;if(!a||!playerReady||loadingAudio||pitchLock.current||studio)return;try{if(a.playing)return true;if(a.length>0&&a.position>=a.length-.001){historyRecorded.current=false;analytics.current.reset();setShortcutEligible(false)}const version=selectionVersion.current;const m=mixerRef.current;a.setVolumes(effectiveVolume(m.music,m.musicMuted),effectiveVolume(m.vocals,m.vocalsMuted));await a.play(true);if(audio.current!==a||version!==selectionVersion.current)return;setError('');setPlaying(a.playing);setPosition(a.position);if(a.playing)recordPlayback();return !!a.playing}catch(e){if(audio.current===a){setPlaying(false);showError(e)}return false}}
 function pausePlayback(){analytics.current.discontinuity();routeHandoff.current=false;seekEpoch.current++;const a=audio.current;if(!a)return;a.cancelAutoRoute();a.pause();setPosition(a.position);setPlaying(false);if(telegramMode==='mini'&&lyricPair&&!videoLock.current&&!comparisonModeEnabled)saveMiniPlayback(recoveryRoute.current,selected.providerTrackId,lyricPair,a.position)}
 function shareCurrent(){const m=mixerRef.current,a=audio.current;onShare({music:m.music,vocals:m.vocals,musicMuted:m.musicMuted,vocalsMuted:m.vocalsMuted,pitch:playerReady&&a?a.pitch:pitch,speed:playerReady&&a?a.speed:speed},playerReady&&a?Math.floor(a.position):undefined)}
 async function toggle(){if(pitchLock.current)return;if(videoLock.current){videoTransport.current?.toggle();return;}if(playing)pausePlayback();else await startPlayback()}
 const seekQueue=useRef<Promise<void>>(Promise.resolve());
 function seek(n:number){const a=audio.current;if(!a||!playerReady||pitchLock.current||(videoLock.current&&!videoSeekReady.current)||!Number.isFinite(n))return Promise.resolve();const version=selectionVersion.current,epoch=seekEpoch.current;const target=Math.max(0,Math.min(a.length,n));const valid=()=>audio.current===a&&version===selectionVersion.current&&epoch===seekEpoch.current&&(!videoLock.current||videoSeekReady.current);analytics.current.discontinuity();seekPending.current++;const task=async()=>{try{if(!valid())return;videoSeekRevision.current++;const restarting=a.length>0&&a.position>=a.length-.001&&target<a.length-.001;await a.seek(target);if(!valid())return;if(restarting){historyRecorded.current=false;analytics.current.reset();setShortcutEligible(false);if(a.playing)recordPlayback()}setPosition(a.position);setPlaying(a.playing);if(telegramMode==='mini'&&lyricPair&&!videoLock.current&&!comparisonModeEnabled)saveMiniPlayback(recoveryRoute.current,selected.providerTrackId,lyricPair,a.position);if('mediaSession' in navigator)try{navigator.mediaSession.playbackState=a.playing?'playing':'paused';navigator.mediaSession.setPositionState({duration:a.length,playbackRate:a.speed,position:a.position})}catch{}}catch(e){if(valid()){setPosition(a.position);setPlaying(a.playing);showError(e)}}finally{seekPending.current--}};seekQueue.current=seekQueue.current.then(task,task);return seekQueue.current}
 useSystemMedia({ready:playerReady&&!loadingAudio&&!studio,title:selected.title,artist:selected.artist,artwork:coverFor(selected.providerTrackId,selected.coverUrl),playing,length,position,speed,play:()=>{if(!videoLock.current)void startPlayback()},pause:pausePlayback,seek:n=>void seek(n),currentTime:()=>audio.current?.position??0,isPlaying:()=>!!audio.current?.playing||routeHandoff.current});
 function openStudio(revision:string,pair:string){if(!getTelegramToken()){onTelegramLogin();return}if(!studioAccount||videoMode||comparisonModeEnabled)return;pausePlayback();onKaraokeStart?.();setStudio({revision,pair})}
 const studioPanel=studio&&studioAccount&&telegramAuthorized&&!videoMode&&<LyricsStudio key={studioAccount+':'+studio.revision} revisionId={studio.revision} pairId={studio.pair} trackId={selected.providerTrackId} accountId={studioAccount} title={selected.title} artist={selected.artist} getToken={getTelegramToken} onClose={()=>setStudio(null)} load={(id,key,signal)=>api.lyricsQualityEditor(id,key,signal)} loadMedia={(id,role,key,signal)=>api.lyricsQualityEditorAudio(id,role,key,signal)} send={(body,key,signal)=>api.lyricsQualityPropose(body,key,signal)}/>;
 // Preserve the dock's grid footprint and diagnostics while initial media/lyrics load.
 // A returned lyrics status/error must still allow the user to pause or recover.
 const controlsReady=playerReady&&!loadingAudio&&(lyrics.length>0||songEnded||videoMode||!!lyricState||!!error);
 const showResume=controlsReady&&!playing&&!songEnded&&!videoMode&&!studio&&(lyrics.length>0||!!error);
 if(playerVisible)return <section className={'karaoke-screen'+(!mixerExpanded?' karaoke-focus':'')+(videoMode?' karaoke-video-mode':'')+(videoMode&&['preview','starting','recording','finishing'].includes(videoControl.phase)?' karaoke-capture-active':'')+(videoMode&&videoControl.phase==='recording'?' karaoke-recording-active':'')+(backgroundVisible&&!videoMode?' karaoke-cover-background-on':'')} aria-label={trUi("Плеер караоке")}>
 {studioPanel}
 <div className="karaoke-cover-background" aria-hidden="true">{backgroundSource&&<img key={backgroundSource} src={backgroundSource} alt="" draggable={false} decoding="async" referrerPolicy="no-referrer" onLoad={()=>setLoadedBackground(backgroundSource)} onError={()=>{setLoadedBackground(null);if(backgroundSource!==coverSource)setOriginalFailed(true)}}/>}</div>
 <div className="karaoke-top"><header className="karaoke-header">
 {!videoMode&&!nativeBack&&<IconButton label={trUi("Назад")} onClick={onBack}><ArrowLeft/></IconButton>}
 <button type="button" className="karaoke-cover" aria-label={trUi("Фон из обложки")} title={trUi("Фон из обложки")} aria-pressed={brightBackground} onClick={()=>{onToggleBrightBackground?.()}}><Artwork title={selected.title} color="#7961bd" src={coverFor(selected.providerTrackId,selected.coverUrl)} trackId={selected.providerTrackId} onImageLoaded={setCoverSource}/></button>
 <div className="karaoke-heading"><h1 title={selected.title}>{keepTitleWords(selected.title)}</h1>{selected.metadataUnavailable?<span className="metadata">{trUi("Уточняем название и исполнителя…")}</span>:<ArtistLinks artist={selected.artist} credits={selected.artistCredits} onArtist={onArtist}/>}</div>
 {!comparisonModeEnabled&&playerReady&&(!songEnded||videoMode)&&<div className="karaoke-video-trigger-host" ref={setVideoTriggerHost}/>}
 {playerReady&&<div className="karaoke-video-close-host" ref={setVideoCloseHost}/>}
 </header>
 {comparisonModeEnabled&&playerReady&&!videoMode&&<LyricsComparison comparison={comparison} mode={comparisonMode} onMode={setComparisonMode} status={comparisonStatus} onRetry={()=>setComparisonRetry(n=>n+1)}/>}
 {!comparisonModeEnabled&&playerReady&&<VideoKaraoke trackId={selected.providerTrackId} key={videoAccount.current??'guest'} accountToken={videoAccount.current} telegramMode={telegramMode} triggerHost={videoTriggerHost} closeHost={videoCloseHost} ref={videoTransport} onRecordControl={setVideoControl} onTransportReady={v=>{videoSeekReady.current=v;setVideoTransportReady(v)}} audio={audio} lyrics={lyrics} seekRevision={videoSeekRevision} playing={playing} title={selected.title} artist={selected.artist} disabled={pitchBusy||loadingAudio||(songEnded&&!videoMode)} onMode={v=>{videoLock.current=v;setVideoMode(v);if(!v){videoSeekReady.current=false;seekEpoch.current++;setVideoTransportReady(false)}}} onPrepare={async()=>{const a=audio.current;if(!a)throw Error(trUi("Аудио не готово"));const at=a.position,version=selectionVersion.current;pausePlayback();await seekQueue.current;if(audio.current!==a||version!==selectionVersion.current||!videoLock.current)return;await a.seek(at);if(audio.current!==a||version!==selectionVersion.current||!videoLock.current)return;a.prepareRecordingOutput();setPosition(a.position);setError('')}} onStart={startPlayback} onStop={pausePlayback} onShareSong={onShareAfterVideo}/>}
 {quality?.feedbackRequired&&lyricPair&&playerReady&&!loadingAudio&&!videoMode&&!comparisonModeEnabled&&<LyricsQualityFeedback key={lyricPair+':'+quality.generatedResultId+':'+(recordingAccountToken??'guest')} quality={quality} pairId={lyricPair} title={selected.title} artist={selected.artist} getPosition={()=>Math.max(0,Math.min(Math.round(length*1000),Math.round((audio.current?.position??position)*1000)))} getToken={getTelegramToken} onLogin={onTelegramLogin} send={(body,key,signal)=>api.lyricsQualityFeedback(body,key,signal)}/>}
 {api&&recordingAccountToken&&lyricPair&&providerLyrics.length>0&&playerReady&&!loadingAudio&&!videoMode&&!comparisonModeEnabled&&<LyricsRecheckControl key={selected.providerTrackId+':'+lyricPair+':'+recordingAccountToken} token={recordingAccountToken} durationMs={Math.round(length*1000)} status={(key,signal)=>api.lrcRecheckStatus({trackId:selected.providerTrackId,pairId:lyricPair},key,signal)} start={(key,signal)=>api.lrcRecheckStart({trackId:selected.providerTrackId,pairId:lyricPair},key,signal)} select={(key,expectedRevision,resultSha,signal)=>api.lrcRecheckSelect({trackId:selected.providerTrackId,pairId:lyricPair,expectedRevision,resultSha},key,signal)} onPreview={setRecheckPreview} onActive={setLyrics}/>}
 {quality&&lyricPair&&studioAccount&&playerReady&&!loadingAudio&&!videoMode&&!comparisonModeEnabled&&<button type="button" className="text-button lyrics-quality-action" onClick={()=>openStudio(quality.generatedResultId,lyricPair)}>{trUi('Исправить текст и таймкоды')}</button>}
 {seekHintAvailable&&<div className={"lyric-seek-hint-wrap"+(seekHintVisible?"":" is-hidden")} aria-hidden={!seekHintVisible}><div className="lyric-seek-hint-clip"><p id="lyric-seek-hint" className="lyric-seek-hint"><MousePointer2 size={13} aria-hidden="true"/>{trUi("Нажмите на любую строку, чтобы перейти к ней")}</p></div></div>}</div>
 <div className={'karaoke-lyrics'+(!songEnded&&lyrics.length?' timed':'')+(songEnded?' song-ended':'')} ref={lyricRef} aria-label={trUi("Текст песни")} aria-describedby={seekHintVisible?'lyric-seek-hint':undefined} style={{'--lyric-size':font+'px'} as React.CSSProperties}>
 {songEnded?<SongEndPanel artist={selected.artist} credits={selected.artistCredits} replayDisabled={pitchBusy||loadingAudio} onReplay={videoMode?undefined:()=>void startPlayback()} onArtist={onArtist} onSearch={onSearch} onShare={onShareAfterSong} shortcutOffer={shortcutEligible&&!videoMode&&!comparisonModeEnabled&&!studio?<HomeShortcutOffer mode={telegramMode}/>:undefined}/>:<>
 {introRemaining!==null&&<div className="lyric current karaoke-intro-countdown" role="timer" aria-label={trUi("До начала текста")} data-active="true"><strong className="lyric-text"><CountdownPop value={introRemaining} revision={videoSeekRevision.current} animate={playing}/></strong></div>}
 {lyrics.length?lyrics.map((l,i)=><Fragment key={i}><button type="button" className={'lyric '+(i===active&&!inInterlude?'current':i<=active?'past':'future')+((active>=0&&Math.abs(i-active)===1||inInterlude&&(i===active||i===active+1)||active<0&&i===0)?' adjacent':'')} data-lyric-preview={active<0&&i===0?'true':undefined} data-active={i===active&&!inInterlude} aria-current={i===active&&!inInterlude?'true':undefined} disabled={videoMode&&!videoTransportReady} onClick={()=>void seek(l.startMs/1000)}><span className="lyric-text">{l.text}</span></button>{i===active&&inInterlude&&<div className="lyric current karaoke-interlude-countdown" data-active="true" role="timer" aria-label={trUi("До следующей строки")}><span className="lyric-text"><CountdownPop value={interludeRemaining} revision={videoSeekRevision.current} animate={playing}/></span></div>}</Fragment>):<div className="karaoke-lyrics-empty"><p className="metadata" role="status">{!playerReady?(error&&!loadingAudio?trUi('Не удалось загрузить дорожки'):(downloadProgress?.phase==='waiting'?trUi('Загрузка приостановлена'):downloadProgress?.phase==='retrying'?trUi('Восстанавливаем соединение…'):downloadProgress?.phase==='decoding'?trUi('Подготавливаем звук…'):trUi('Загружаем дорожки…'))):lyricState||trUi('Загрузка текста…')}</p>{!playerReady&&<StemLoading progress={downloadProgress} loading={loadingAudio}/>} {!playerReady&&error&&!loadingAudio&&<Button variant="secondary" onClick={()=>void openPlayer()}>{trUi("Повторить загрузку дорожек")}</Button>}{playerReady&&canSubscribe&&<><LyricsRequestAction requested={lyricsSubscribed} onToggle={onToggleLyricsSubscription} onOpenRequests={onOpenLyricsRequests}/></>}{playerReady&&lyricState&&lyricState!==trUi('Текст отсутствует в базе')&&<button className="text-button" disabled={lyricLoading} onClick={()=>setLyricRetry(n=>n+1)}>{trUi("Повторить загрузку текста")}</button>}</div>}</>}
 </div>
 {controlsReady&&!songEnded&&!videoMode&&!studio&&<KaraokeResumeOverlay visible={showResume} blocked={pitchBusy} onResume={startPlayback}/>}
 <div className={"karaoke-dock "+(controlsReady?"karaoke-dock-ready":"karaoke-dock-loading")} aria-hidden={!controlsReady} inert={!controlsReady}>
 <div className="karaoke-timeline"><div className="time-label"><span>{formatTime(position)}</span><span>{formatTime(length||((selected.durationMs??0)/1000))}</span></div><Slider disabled={!playerReady||loadingAudio||(videoMode&&!videoTransportReady)} min="0" max={length} step=".1" value={position} aria-label={trUi("Позиция песни")} onKeyDown={e=>{if(e.key==='Home'||e.key==='End'){e.preventDefault();void seek(e.key==='Home'?0:length)}}} onChange={e=>{const value=+e.target.value;void seek(length>0&&length-value<.100001?length:value)}}/></div>
 <div className="karaoke-transport"><div className="transport-side transport-left"><IconButton label={!mixerExpanded?trUi('Показать микшер'):trUi('Свернуть микшер')} aria-expanded={mixerExpanded} onClick={toggleMixerFocus}><MicVocal size={21}/></IconButton></div><button type="button" className={'play-main'+(videoMode?' video-record-main':'')} disabled={!playerReady||loadingAudio||pitchBusy||(videoMode&&(!videoTransportReady||videoControl.blocked))} aria-label={videoMode?trUi(videoControl.phase==='recording'?'Остановить':videoControl.phase==='preview'?'Начать запись':videoControl.phase==='finishing'?'Сохраняем видео…':videoControl.phase==='starting'?'Запуск…':'Разрешите камеру и микрофон…'):loadingAudio?trUi('Загрузка дорожек'):playing?trUi('Пауза'):trUi('Воспроизвести')} title={videoMode?trUi(videoControl.phase==='recording'?'Остановить':videoControl.phase==='preview'?'Начать запись':videoControl.phase==='finishing'?'Сохраняем видео…':videoControl.phase==='starting'?'Запуск…':'Разрешите камеру и микрофон…'):undefined} onClick={()=>void toggle()}>{videoMode?(videoControl.phase==='recording'?<Square fill="currentColor" size={20}/>:<Circle fill="currentColor" size={22}/>):playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button><div className="transport-side transport-right"><IconButton label={liked?trUi('Убрать из любимого'):trUi('В любимое')} active={liked} onClick={onLike}><Heart size={19} fill={liked?'currentColor':'none'}/></IconButton><IconButton label={trUi("Поделиться песней")} onClick={shareCurrent}><Share2 size={18}/></IconButton></div></div>
 {mixerExpanded&&<div className="karaoke-mix-tools"><Mixer {...mixer}/><StepperPanel label={trUi("Тональность")} title={trUi("ТОНАЛЬНОСТЬ")} value={pitch>0?'+'+pitch:pitch} valueLabel={trUi("Тональность в полутонах")} minusLabel={trUi("Понизить тональность")} plusLabel={trUi("Повысить тональность")} minusDisabled={!pitchAvailable||pitchBusy||loadingAudio||(videoMode&&!videoTransportReady)||pitch<=-6} plusDisabled={!pitchAvailable||pitchBusy||loadingAudio||(videoMode&&!videoTransportReady)||pitch>=6} onMinus={()=>void changeAudio(pitch-1,'pitch')} onPlus={()=>void changeAudio(pitch+1,'pitch')}/><StepperPanel className="karaoke-speed" label={trUi("Скорость")} title={trUi("СКОРОСТЬ")} value={speed.toFixed(1)+'×'} valueLabel={trUi("Скорость воспроизведения")} minusLabel={trUi("Уменьшить скорость")} plusLabel={trUi("Увеличить скорость")} minusDisabled={!pitchAvailable||pitchBusy||loadingAudio||(videoMode&&!videoTransportReady)||speed<=.5} plusDisabled={!pitchAvailable||pitchBusy||loadingAudio||(videoMode&&!videoTransportReady)||speed>=2} onMinus={()=>void changeAudio(Math.round((speed-.1)*10)/10,'speed')} onPlus={()=>void changeAudio(Math.round((speed+.1)*10)/10,'speed')}/></div>}
 {effectiveVolume(mixer.music,mixer.musicMuted)===0&&effectiveVolume(mixer.vocals,mixer.vocalsMuted)===0&&<button type="button" className="karaoke-sound-warning" onClick={()=>{mixer.onMusic(100);if(mixer.musicMuted)mixer.onToggleMusic()}}>{trUi("Звук выключен · Включить музыку")}</button>}
 <PlayerRouteDiagnostics audio={audio} playing={playing} ready={playerReady&&!loadingAudio} blocked={videoMode||pitchBusy} isSeeking={()=>seekPending.current>0} onAutoRoute={compatibility=>void applyAutoRoute(compatibility)}/>
 {error&&<ErrorState inline className="karaoke-error">{trUi(error)}</ErrorState>}
 </div>
 {lyricPair&&playerReady&&!loadingAudio&&!videoMode&&!comparisonModeEnabled&&<KaraokeFeedback key={lyricPair+':'+(recordingAccountToken??'guest')} trackId={selected.providerTrackId} pairId={lyricPair} title={selected.title} artist={selected.artist} getPosition={()=>Math.max(0,Math.min(Math.round(length*1000),Math.round((audio.current?.position??position)*1000)))} getToken={getTelegramToken} onLogin={onTelegramLogin} send={(body,key,signal)=>api.karaokeFeedback(body,key,signal)}/>}
 {playerReady&&!loadingAudio&&!videoMode&&!songEnded&&<PlayerCoach hasCover={!!coverSource} timed={lyrics.length>0} pitchAvailable={pitchAvailable} mixerExpanded={!focus||coachMixer} onMixer={setCoachMixer}/>}
 </section>;
 return <section className="ds-song-detail">
 {studioPanel}
 <ScreenHeader title={nativeBack?'':trUi("Песня")} leading={nativeBack?undefined:<IconButton label={trUi("Назад")} onClick={onBack}><ArrowLeft/></IconButton>} trailing={<IconButton label={trUi("Поделиться песней")} onClick={shareCurrent}><Share2/></IconButton>}/>
 {onOriginal&&job&&(job.state!=='ready'||waitingForLyrics)?<button type="button" className="original-detail-cover" aria-label={(originalPlaying?trUi('Пауза оригинала: '):trUi('Слушать оригинал: '))+selected.title} onClick={onOriginal}><Artwork title={selected.title} color="#7961bd" large src={coverFor(selected.providerTrackId,selected.coverUrl)} trackId={selected.providerTrackId}/><span className="original-cover-play">{originalPlaying?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</span></button>:<Artwork title={selected.title} color="#7961bd" large src={coverFor(selected.providerTrackId,selected.coverUrl)} trackId={selected.providerTrackId}/>}<div className="detail-title"><div><h1>{keepTitleWords(selected.title)}</h1><div className="ds-song-byline"><ArtistLinks artist={selected.artist} credits={selected.artistCredits} onArtist={onArtist} accent/><span className="metadata ds-song-duration">{selected.durationMs?formatTime(selected.durationMs/1000):'—'}</span></div></div><IconButton label={liked?trUi('Убрать из любимого'):trUi('В любимое')} active={liked} onClick={onLike}><Heart fill={liked?'currentColor':'none'}/></IconButton></div><div className="ds-song-status">{job&&(job.state==='ready'?(waitingForLyrics||job.karaokeAvailable===false?null:<KaraokeReadyStatus format={resolvedFormat} className="song-lyrics-status" announce/>):<p className="metadata" role="status">{trUi(orderProcessingPhase(job)==='queued'?'В очереди':orderProcessingPhase(job)==='publishing'?'Публикация караоке':statusText[job.state])}</p>)}{job?.state!=='ready'&&<div className="song-lyrics-preview" aria-live="polite">{previewFormat?<ProviderLyricsStatus format={previewFormat} className="song-lyrics-status"/>:(previewChecking||!job?null:<p className="metadata" role="status">{trUi('Сервис текстов временно недоступен')}</p>)}{previewFormat==='NONE'&&(job?.state==='none'||job?.state==='failed')&&<ExternalLyricsBetaNotice state={externalPreflight} onRetry={()=>setPreflightRetry(n=>n+1)}/>}{!previewFormat&&!previewChecking&&job&&(job.state==='none'||job.state==='failed')&&<Button variant="secondary" onClick={()=>setPreflightRetry(n=>n+1)}><RefreshCw size={18}/>{trUi('Повторить проверку')}</Button>}</div>}</div>
 {!job?<>{error&&!busy?<Button variant="secondary" onClick={()=>{warmAudio();void getStatus()}}><RefreshCw size={18}/>{trUi("Повторить загрузку")}</Button>:<LoadingState inline>{trUi("Проверяем наличие караоке…")}</LoadingState>}</>:waitingForLyrics&&job.state==='ready'?<>{alignmentMissing?<div className="ds-song-action-slot"><p className="metadata" role="status">{trUi('Текст отсутствует в базе')}</p><LyricsRequestAction requested={lyricsSubscribed} onToggle={onToggleLyricsSubscription} onOpenRequests={onOpenLyricsRequests}/></div>:<LyricsPreparationStatus phase={alignmentPhase} busy={busy} onCheck={()=>void getStatus()}/>}</>:job.state==='queued'||job.state==='running'?<>{orderProcessingPhase(job)==='queued'?<p className="metadata" role="status">{trUi('Ожидает начала обработки')}</p>:<LoadingState inline>{trUi(orderProcessingPhase(job)==='publishing'?'Публикация караоке…':'Караоке готовится…')}</LoadingState>}<div className="karaoke-wait-note"><Bell size={18} aria-hidden="true"/><div><strong>{trUi("Не обязательно ждать здесь")}</strong><p>{trUi("Вы можете выбрать другую песню. Когда караоке будет готово, мы пришлём уведомление в открытом приложении.")}</p></div></div>{error&&<Button variant="secondary" disabled={busy} onClick={()=>{warmAudio();void getStatus()}}><RefreshCw size={18}/>{trUi("Повторить загрузку")}</Button>}</>:job.state==='failed'&&!canRetryKaraoke(job)?<p className="metadata">{trUi("Повторное создание пока недоступно.")}</p>:previewFormat==='NONE'&&!externalEligible?<div className="ds-song-action-slot">{(externalPreflight==='not_found'||externalPreflight==='disabled')&&<LyricsRequestAction requested={lyricsSubscribed} onToggle={onToggleLyricsSubscription} onOpenRequests={onOpenLyricsRequests}/>}</div>:(!creationEnabled?<div className="ds-song-action-slot">{creationUnavailable&&<p className="metadata" role="status">{trUi('Создание караоке временно недоступно. Попробуйте позже.')}</p>}<Button variant="primary" className="ds-song-create" disabled><MicVocal/>{trUi(creationUnavailable?'Временно недоступно':'Создание приостановлено')}</Button></div>:(!TELEGRAM_CREATION_REQUIRED||telegramAuthorized)?<div className="ds-song-action-slot"><Button variant="primary" className="ds-song-create" disabled={busy||previewChecking||!previewFormat} onClick={()=>void enqueue()}><MicVocal/>{busy?trUi('Запрос…'):job.state==='failed'?trUi('Повторить создание'):trUi('Создать караоке')}</Button></div>:<div className="telegram-login-panel"><p className="metadata">{trUi("Для создания караоке войдите через Telegram.")}</p>{telegramMode==='browser'?<button className="telegram-login" disabled={telegramBusy} onClick={onTelegramLogin}><Send size={20}/>{telegramBusy?trUi('Вход…'):trUi('Войти через Telegram')}</button>:<><p className="metadata" role="status">{trUi('Проверяем вход Telegram…')}</p>{telegramMode==='mini'&&!telegramBusy&&<Button variant="secondary" onClick={onTelegramLogin}>{trUi('Повторить')}</Button>}</>}{telegramError&&<p role="alert" className="live-error">{trUi(telegramError)}</p>}</div>)}
 {job?.state==='ready'&&job.karaokeUnavailableReason==='lyrics_quality_blocked'&&job.qualityEditorRevisionId&&job.pairOperationId&&studioAccount&&<Button variant="secondary" onClick={()=>openStudio(job.qualityEditorRevisionId!,job.pairOperationId!)}>{trUi('Исправить текст и таймкоды')}</Button>}
 {error&&<ErrorState>{error}</ErrorState>}

 </section>;
}

function StemLoading({progress,loading}:{progress:DownloadProgress|null;loading:boolean}){
 const stems=progress?.stems??[{received:0,total:null,phase:'connecting'},{received:0,total:null,phase:'connecting'}];
 const cached=progress?.stems.reduce((sum,s)=>sum+(s.cached??0),0)??0;
 const received=stems.reduce((sum,s)=>sum+s.received,0),total=stems.every(s=>s.total!==null)?stems.reduce((sum,s)=>sum+(s.total??0),0):null;
 const mb=(n:number)=>(n/1000000).toFixed(2).replace('.',',')+trUi(' МБ');
 const percent=(n:number,t:number|null)=>t&&t>0?Math.min(100,Math.floor(n/t*100)):null;
 const overall=percent(received,total);
 return <section className="stem-loading" aria-label={trUi("Загрузка аудиодорожек")}>
  <div className="stem-loading-top"><strong>{overall===null?trUi('Загрузка'):overall+'%'}</strong><span>{mb(received)}{total!==null?' / '+mb(total):''}</span></div>
  <progress aria-label={trUi("Общий прогресс загрузки")} max={total??1} {...(total!==null?{value:received}:loading?{}:{value:0})}/>
  {stems.map((s,i)=><div className="stem-loading-row" key={i}><div><span>{i===0?trUi('Музыка'):trUi('Голос')}</span><span>{mb(s.received)}{s.total!==null?' / '+mb(s.total):''}</span></div><progress aria-label={i===0?trUi('Загрузка музыки'):trUi('Загрузка голоса')} max={s.total??1} {...(s.total!==null?{value:s.received}:loading?{}:{value:0})}/></div>)}
  {cached>0&&<p className="stem-cache-saved">{trUi("Из кеша:")} {mb(cached)}</p>}{received>cached&&<p className="stem-cache-saved">{trUi("Из сети:")} {mb(received-cached)}</p>}
  <p>{!loading?trUi('Можно повторить загрузку. Полученные части сохраняются, если доступен кеш браузера.'):progress?.phase==='waiting'?trUi('Продолжим, когда вы вернётесь в приложение и появится связь.'):progress?.phase==='retrying'?trUi('Пытаемся докачать недостающие данные.'):progress?.phase==='decoding'?trUi('Дорожки загружены, готовим воспроизведение.'):trUi('На медленной сети это может занять несколько минут.')}</p>
 </section>
}
