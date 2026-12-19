import {playlistCatalogTrack,usePublishedPlaylistTracks,type PlaylistCatalogTrack} from './usePublishedPlaylistTracks';
import {useCollectionOpen} from './useCollectionOpen';
import type {VerifiedExternalPlaylist} from './useExternalPlaylistDiscovery';
import {usePublishedAdmin,usePublishedPlaylistList} from './publishedPlaylistWiring';
import {externalPublicationPhase,featuredPlaylistId,personalHomePlaylists,publicPlaylistUuid,publishProviderUntilSettled,readProviderPublication} from './publishedPlaylists.mjs';
import {useLyricsReviewAccess} from './lyricsReviewConnection';
import {FeedbackAuthContext} from './feedbackAuth';
import {appViews} from './interface-templates/registries/App';
import {appendPerformance} from './performanceHistory.mjs';
import {moveItem} from './order.mjs';
import {toggleFavoritePlaylist} from './playlists.mjs';
import {usePublicPlaylistSearch} from './usePublicPlaylistSearch';
import {findProfilePlaylists} from './playlistSearch.mjs';
import {saveAudioOutputMode} from './audioOutputMode';
import {openSupportChat} from './miniAppLinks.mjs';
import {readInterfaceTemplate,saveInterfaceTemplate,resolveInterfaceTemplate,type InterfaceTemplate} from './interface-templates';
import {InterfaceTemplateProvider,resolveInterfaceView} from './interface-templates/selection';
import {InterfaceTemplateRoot} from './interface-templates/default';
import {activateInterfaceStyles} from './interface-templates/styles';
import {useGuestVisit} from './useGuestVisit';
import {parsePractice,practiceKey,readPractice} from './localPractice.mjs';
import {appShareUrl,miniAppShareUrl} from './miniAppLinks.mjs';
import {parseShareNavigation,encodeSharePlaylist,encodeCollectionShare} from './share-navigation.mjs';
import {externalRetryAfter,trustedCover,trustedExternalArtwork} from './externalPlaylistDiscovery.mjs';
import {type SharePlacement,type CollectionSharePreview} from './AppShareSheet';
import {AccountProfileStore,guestProfileStorage,useProfileStorage,useProfileStored} from './profileStorage';
import {AccountProfileGate,useAccountProfileGate} from './AccountProfileGate';
import {t as trUi,readLanguagePreference,setLanguagePreference,applyLanguage,getLanguage} from './i18n.mjs';
import {useEffect,useInsertionEffect,useLayoutEffect,useRef,useState,useMemo,useCallback,useSyncExternalStore} from 'react';
import {useEdgeBack} from './useEdgeBack';
import {useRouteScroll} from './useRouteScroll';
import {createTabHistory} from './tabHistory.mjs';
import {createBackPreviews} from './backPreview';
import {selectionHaptic} from './haptics';
import {HomeShortcutProvider} from './HomeShortcut';
import {flushSync} from 'react-dom';
import {anyminusChannel} from '../package.json';
const appVersion=__ANYMINUS_VERSION__;
// Owner decision: temporarily disable per-song persistence for every profile.
// Keep the stored preference and the complete feature for later restoration.
const SONG_PLAYBACK_PERSISTENCE_ENABLED: boolean = false;
import {useReleaseNotice} from './useReleaseNotice';
import {Check,Search} from 'lucide-react';
import {parseRoute,matchesArtist,artistPath,exactSearchArtists} from './model.mjs';
import {sharedTrackPath} from './sharedPlayback.mjs';
import {type Track} from './components';
// The recorder and karaoke player are not part of the home startup path.
const loadLiveCatalog=()=>import('./LiveCatalog').then(m=>({default:m.LiveCatalog}));
import {normalizeJob,validPairId,providerLyricsHint,canRetryKaraoke,submitKaraoke} from './api.mjs';
import {RemoteAudio} from './RemoteAudio';
import {cacheStats,clearStemCache} from './stemCache';
import {activateAudioOutputStorage} from './audioOutputMode';
import {useOriginalPlayer,OriginalAudio} from './OriginalPlayer';
import {useGenerationControl} from './generationControl';
import {generationFailureDelay} from './generation-availability.mjs';
import {useCatalog,useArtistPopular,enrichDeferredSearch,lookupTrack,recoverTrackMetadata,loadSavedTrackMetadata,isTrackId,coverFor,artistCoverFor,api,origin,mergedStoredLyricsFormat,type ArtistCredit,type LiveTrack} from './catalog';
import {normalizeSearchHistory,rememberSearch} from './searchHistory.mjs';
import {type LyricsSubscriptions} from './lyricsSubscriptions';
import {useKaraokeWatch,useKaraokeDeliveryAck,type KaraokeNotice,type KaraokeNotices} from './karaokeNotifications';
import {markReadyNoticesRead} from './karaokeNoticeRead.mjs';
import {useTelegramAuth,miniPresentationState} from './telegramAuth';
import {useProfileIdentity} from './ProfileIdentityEditor';
import {useTelegramChrome} from './telegramChrome';
import {useTelegramBack} from './useTelegramBack';
import './miniPlaybackRecovery';
import {usePortraitOnly,PortraitNotice} from './portraitOnly';
import {normalizePerformanceHistory,type PerformanceEntry} from './performanceHistory.mjs';
import {setAnalyticsTokenProvider} from './analytics';
import type {Playlist} from './PlaylistManager';
import {registerProfileTap,pruneFavoritePlaylists} from './playlists.mjs';
type Entity={type:'track'|'artist';id:string;authorId?:string;title:string;subtitle:string;color:string;artworkUrl?:string|null};
const emptySyncSubscribe=()=>()=>{};
const emptySyncSnapshot=()=>null;
function useStored<T>(key:string,initial:T){return useProfileStored(key,initial)}
// Public metadata cache is not account data; preserve the original in-session
// metadata-unavailable fallback while dropping stale placeholders on reload.
function useTrackCache(){const [value,set]=useState<Record<string,LiveTrack>>(()=>{try{const raw=JSON.parse(localStorage.getItem('anyminus:real-track-cache')||'{}');return Object.fromEntries(Object.entries(raw).filter(([,item])=>!(item as LiveTrack)?.metadataUnavailable)) as Record<string,LiveTrack>}catch{return {}}});useEffect(()=>{try{localStorage.setItem('anyminus:real-track-cache',JSON.stringify(value))}catch{}},[value]);return [value,set] as const}
const toTrack=(t:LiveTrack):Track=>({id:t.providerTrackId,title:t.title,artist:t.artist,artistId:t.artistCredits?.[0]?.author_id??t.artist,artistCredits:t.artistCredits,durationSeconds:(t.durationMs??0)/1000,ready:!!t.pairOperationId&&t.karaokeAvailable!==false&&!t.karaokeUnavailableReason,karaokeUnavailableReason:t.karaokeUnavailableReason,externalLyricsEligible:t.externalLyricsEligible,providerLyricsFormat:t.providerLyricsFormat,lyricsFormat:t.lyricsFormat,genre:'',color:'#7961bd',artworkUrl:coverFor(t.providerTrackId,t.coverUrl)});
export function App(){
 const auth=useTelegramAuth();
 // The explicit admin entry reuses the normal Telegram profile/login UI.
 // A top-level form POST avoids third-party-cookie restrictions; never place
 // credentials in a URL or expose the configured admin identity to the client.
 const adminSubmitted=useRef(false);
 useEffect(()=>{
  const submit=()=>{
   if(location.hash!=='#/admin-access'||adminSubmitted.current||!auth.session||auth.session.expires<=Date.now())return;
   adminSubmitted.current=true;
   const form=document.createElement('form');
   form.method='POST';form.action='https://anyminus-demo-search-dev.demo-search.workers.dev/admin/session';
   form.enctype='application/x-www-form-urlencoded';form.hidden=true;
   const input=document.createElement('input');input.type='hidden';input.name='token';input.value=auth.session.token;form.appendChild(input);
   document.body.appendChild(form);
   try{form.submit()}finally{form.remove()}
  };
  submit();window.addEventListener('hashchange',submit);return()=>window.removeEventListener('hashchange',submit);
 },[auth.session]);
 const [query,setQuery]=useState('');
 const token=auth.session?.token??null;
 const [identity,setIdentity]=useState({token,epoch:0});
 // Guest -> verified account keeps the same React tree. Logout or switching
 // accounts intentionally resets transient UI so private state cannot leak.
 if(identity.token!==token){setIdentity({token,epoch:identity.epoch+(identity.token?1:0)});if(identity.token)setQuery('')}
 const logout=useCallback(()=>{setQuery('');auth.logout()},[auth.logout]);
 return <AccountProfileGate token={token} onLogout={logout}><ProfileAppContent key={identity.epoch} restoreNavigation={identity.epoch===0} auth={{...auth,logout}} query={query} setQuery={setQuery}/></AccountProfileGate>;
}
function ProfileAppContent({auth,query,setQuery,restoreNavigation}:{restoreNavigation:boolean;auth:ReturnType<typeof useTelegramAuth>;query:string;setQuery:React.Dispatch<React.SetStateAction<string>>}){
 const gate=useAccountProfileGate(),ready=useRef(gate.ready);
 ready.current=gate.ready;
 // Public playback remains available, but account actions stay gated until
 // account-scoped storage is ready. Keep the getter identity stable.
 const getToken=useCallback(()=>ready.current?auth.getToken():null,[auth.getToken]);
 const telegram={...auth,session:gate.ready?auth.session:null,busy:auth.busy||gate.pending||gate.error,getToken};
 return <AppContent telegram={telegram} query={query} setQuery={setQuery} restoreNavigation={restoreNavigation}/>;
}
function useAppController({telegram,query,setQuery,restoreNavigation}:{restoreNavigation:boolean;telegram:ReturnType<typeof useTelegramAuth>;query:string;setQuery:React.Dispatch<React.SetStateAction<string>>}){
 const generation=useGenerationControl(origin,api.generationStatus);
 const reportGuestVisit=useCallback(async(visitId:string,signal:AbortSignal,maySend:()=>boolean)=>{
  if(telegram.getToken()||!maySend())return {};
  const {accessToken}=await api.auth(signal);
  if(telegram.getToken()||!maySend())return {};
  return api.guestVisit(visitId,accessToken,signal);
 },[telegram.getToken]);
 const guestVisit=useGuestVisit({mode:telegram.mode,busy:telegram.busy,authenticated:!!telegram.session,report:reportGuestVisit});
 const storage=useProfileStorage();
 const [outputMode,setOutputMode]=useState(()=>activateAudioOutputStorage(storage));
 useEffect(()=>{setOutputMode(activateAudioOutputStorage(storage));return storage.subscribe('anyminus:audio-output-mode',()=>setOutputMode(activateAudioOutputStorage(storage)))},[storage]);
 const [languagePreference,setLanguageChoice]=useState(()=>readLanguagePreference(storage));
 const [language,setLanguage]=useState(()=>applyLanguage(languagePreference));
 function chooseLanguage(value:string){setLanguagePreference(value,storage);setLanguageChoice(value);setLanguage(getLanguage());}
 useEffect(()=>{const change=()=>{if(languagePreference==='auto')setLanguage(applyLanguage('auto'));};window.addEventListener('languagechange',change);return()=>window.removeEventListener('languagechange',change);},[languagePreference]);
 useEffect(()=>{const update=()=>{const p=readLanguagePreference(storage);setLanguageChoice(p);setLanguage(applyLanguage(p))};update();return storage.subscribe('anyminus:language',update)},[storage]);
 useEffect(()=>setAnalyticsTokenProvider(telegram.getToken),[telegram.getToken]);
 const original=useOriginalPlayer();
 const release=useReleaseNotice(appVersion,import.meta.env.VITE_APP_UPDATE_SOCKET_REQUIRED==='true');
 useEffect(()=>{try{for(const k of ['favorites','history','ready','playlists','favorite-playlists'])localStorage.removeItem('anyminus:'+k);sessionStorage.removeItem('anyminus:api-origin')}catch{}},[]);
 const [route,setRoute]=useState(()=>parseRoute(location.hash));
 const [stemCacheInfo,setStemCacheInfo]=useState<Awaited<ReturnType<typeof cacheStats>>|null>(null),[cacheBusy,setCacheBusy]=useState(false),[cacheError,setCacheError]=useState(false);
 useEffect(()=>{if(route.page!=='settings')return;let live=true;void cacheStats().then(value=>{if(live)setStemCacheInfo(value)});return()=>{live=false}},[route.page]);
 async function emptyCache(){setCacheBusy(true);setCacheError(false);const ok=await clearStemCache();setStemCacheInfo(await cacheStats());setCacheError(!ok);setCacheBusy(false);}const searchInput=useRef<HTMLInputElement>(null);
 function focusSearch(){const input=searchInput.current;if(input){input.focus({preventScroll:true});input.setSelectionRange(input.value.length,input.value.length)}}
 // Search is transient to its page; keep submitted history and route ancestry independently.
 useLayoutEffect(()=>{if(route.page==='search')focusSearch();else setQuery('')},[route.page,setQuery]);
 const [storedSearchHistory,setSearchHistory]=useStored<string[]>('search-history-v1',[]);
 const searchHistory=normalizeSearchHistory(storedSearchHistory);
 const searchHistoryWriter=useRef(setSearchHistory);searchHistoryWriter.current=setSearchHistory;
 const recordSearch=useCallback((value:string)=>searchHistoryWriter.current(old=>rememberSearch(old,value)),[]);
 const [favorites,setFavorites]=useStored<string[]>('real-favorites',[]),[rawHistory,setHistory]=useStored<(string|PerformanceEntry)[]>('real-history',[]),[playlists,setPlaylists]=useStored<Playlist[]>('real-playlists',[]),[favoritePlaylists,setFavoritePlaylists]=useStored<string[]>('real-favorite-playlists',[]),[cache,setCache]=useTrackCache();
 const [publicSelection,setPublicSelection]=useState<(Playlist&{external?:{id:string;ticket:string;ticketReceivedAt:number;tracks:ExternalPreviewTrack[];sourceCount:number;unclassifiedCount:number;nextPage:number|null;publicationEligible?:boolean;coverUrl?:string;artworkUrl?:string}})|null>(null);
 const [rawExternalFavorites,setExternalFavorites]=useStored<ExternalFavorite[]>('external-favorite-playlists',[]);
 const savedExternalPlaylists=Array.isArray(rawExternalFavorites)?rawExternalFavorites.filter(x=>x&&externalPlaylistId(x.id)&&typeof x.name==='string'&&x.name.trim()&&x.name.length<=160):[];
 const publicExternalId=route.page==='collection'&&route.id.startsWith('external-')&&externalPlaylistId(route.id.slice(9))?route.id.slice(9):null;
 const [externalResolveIssue,setExternalResolveIssue]=useState<string|null>(null);
 const [externalResolveRetry,setExternalResolveRetry]=useState(0);
 const [externalPageLoading,setExternalPageLoading]=useState(false);
 const externalPreviewRequest=useRef<AbortController|null>(null);
 // Display-only search metadata; never treated as a verified collection or ticket.
 const [openedExternalHeader,setOpenedExternalHeader]=useState<{id:string;title?:string;coverUrl?:string}|null>(null);
 const externalHeader=publicExternalId&&openedExternalHeader?.id===publicExternalId?openedExternalHeader:null;
 useEffect(()=>()=>{externalPreviewRequest.current?.abort();externalPreviewRequest.current=null},[route.page,route.id]);
 useEffect(()=>{setExternalPageLoading(false)},[route.page,route.id]);
 const searchQuery=route.page==='search'?query.trim():null;
 const publicMatches=usePublicPlaylistSearch(searchQuery);
 const profileMatches=searchQuery?findProfilePlaylists(playlists,searchQuery) as Playlist[]:[];
 const ownedIds=new Set(playlists.map(p=>p.id));
 const searchPlaylists=[...profileMatches,...publicMatches.filter(p=>!ownedIds.has(p.id))].slice(0,8);
 const collection=playlists.find(p=>p.id===route.id)??(route.page==='collection'&&publicSelection?.id===route.id?publicSelection:undefined);
 const ownCollection=(route.page==='collection'||route.page==='playlist')?playlists.find(p=>p.id===route.id&&publicPlaylistUuid(p.id)):undefined;
 const accountStore=storage instanceof AccountProfileStore?storage:null;
 const synced=useSyncExternalStore(accountStore?.subscribeStatus??emptySyncSubscribe,accountStore?.getStatus??emptySyncSnapshot,emptySyncSnapshot)==='saved';
 const isPlaylistAdminRoute=route.page==='public-playlists-admin';
 const featuredHome=route.page==='home'||route.page==='live';
 const adminCheck=usePublishedAdmin(telegram.getToken(),(route.page==='search'&&!!accountStore)||route.page==='profile'||isPlaylistAdminRoute||!!ownCollection||(featuredHome&&playlists.some(p=>publicPlaylistUuid(p.id)))||(route.page==='collection'&&route.id.startsWith('external-ym-')),route.page);
 const publicationAdminScope=adminCheck.state==='ready'?accountStore?.accountId??null:null;
 const activePublicationScope=useRef(publicationAdminScope);activePublicationScope.current=publicationAdminScope;
 const [externalPublicationBusy,setExternalPublicationBusy]=useState(false);
 const [externalPublishingId,setExternalPublishingId]=useState<string|null>(null);
 const [locallyPublishedProviderIds,setLocallyPublishedProviderIds]=useState<string[]>([]);
 const [externalPublicationStage,setExternalPublicationStage]=useState<'publish'|'readback'|null>(null);
 const externalPublicationRequest=useRef<AbortController|null>(null);
 useEffect(()=>()=>{externalPublicationRequest.current?.abort();externalPublicationRequest.current=null;setExternalPublicationBusy(false);setExternalPublishingId(null);setLocallyPublishedProviderIds([]);setExternalPublicationStage(null)},[route.page,route.id,publicationAdminScope]);
 const publicationSource=synced&&ownCollection?{id:ownCollection.id,title:ownCollection.name,count:ownCollection.trackIds.length}:undefined;
 const publicCollectionId=route.page==='public-playlist'?publicPlaylistUuid(route.id):null;
 const hasSavedPublicPlaylists=favoritePlaylists.some(id=>!!featuredPlaylistId(id))||savedExternalPlaylists.length>0;
 const showSavedPublicPlaylists=hasSavedPublicPlaylists&&(route.page==='favorites'||route.page==='profile');
 const publishedList=usePublishedPlaylistList(featuredHome?'home':publicCollectionId?'detail:'+publicCollectionId:showSavedPublicPlaylists?route.page:null);
 const homePlaylists=featuredHome?personalHomePlaylists(playlists,adminCheck.ownPublications,publishedList.items):playlists;
 const listedCollection=publicCollectionId?publishedList.items.find(item=>item.id===publicCollectionId):undefined;
 const publishedTrackPages=usePublishedPlaylistTracks(!listedCollection||listedCollection.complete===true?publicCollectionId:null);
 const publishedCollection=listedCollection??publishedTrackPages.view?.playlist??publishedTrackPages.preview?.playlist;
 // A view restored from the session cache is an open too; pagination and status updates are not.
 const openedCollectionId=publicExternalId??publicCollectionId;
 const openedCollectionReady=publicExternalId?publicSelection?.id===route.id&&publicSelection.external?.id===publicExternalId:
  !!publicCollectionId&&((publishedTrackPages.view?.id===publicCollectionId&&publishedTrackPages.view.page>=0&&!publishedTrackPages.view.error)||
   publishedTrackPages.preview?.id===publicCollectionId||listedCollection?.complete!==true&&!!listedCollection);
 useCollectionOpen(openedCollectionId,openedCollectionReady);
 const featuredSaved=publishedList.items.map(item=>({id:'public-'+item.id,name:item.title,trackIds:item.trackIds}));
 const history=normalizePerformanceHistory(rawHistory);
 const [lyricsSubscriptions,setLyricsSubscriptions]=useStored<LyricsSubscriptions>('lyrics-subscriptions',{});
 const [karaokeNotices,setKaraokeNotices]=useStored<KaraokeNotices>('karaoke-notifications',{});
 const queueLocks=useRef(new Set<string>());
 const [queueBusy,setQueueBusy]=useState<Record<string,boolean>>({});
 const [authRequired,setAuthRequired]=useState<string|null>(null);
 const requestFeedbackAuth=useCallback((trackId:string)=>{setAuthRequired('feedback:'+trackId)},[]);
 const authPromptCopy=authRequired==='support'?'Для обращения в поддержку войдите через Telegram.':authRequired?.startsWith('lyrics:')?'Для подачи заявки на текст войдите через Telegram.':authRequired?.startsWith('feedback:')?'Для отправки отзыва о качестве караоке войдите через Telegram.':'Для создания караоке войдите через Telegram.';
 const confirmAuthPrompt=()=>{if(!authRequired)return;const track=authRequired==='support'?undefined:authRequired.startsWith('lyrics:')?authRequired.slice(7):authRequired.startsWith('feedback:')?authRequired.slice(9):authRequired;void telegram.login(track)};
 useEffect(()=>{if(telegram.session)setAuthRequired(null)},[telegram.session]);
 useEffect(()=>{if(!generation.enabled)setAuthRequired(old=>old&&isTrackId(old)?null:old)},[generation.enabled]);
 const [queueErrors,setQueueErrors]=useState<Record<string,string>>({});
 // A verified status may update only the current list snapshot, never a later
 // server response that says the pair is no longer ready.
 const verifiedRows=useRef(new WeakMap<LiveTrack,LiveTrack>());
 const visibleRows=useRef<LiveTrack[]>([]);
 const [theme,setTheme]=useStored<'dark'|'light'>('theme','dark'),[name,setName]=useStored('name','Гость'),[font,setFont]=useStored('font',32),[autoScroll,setAutoScroll]=useStored('autoscroll',true);
 const [profileEdit,setProfileEdit]=useState(false),[logoutConfirm,setLogoutConfirm]=useState(false),[proposalHistory,setProposalHistory]=useState(false);
 const reviewToken=route.page==='profile'||route.page==='lyrics-review'?telegram.getToken():null;
 const lyricsReviewAccess=useLyricsReviewAccess(reviewToken);
 const lyricsReviewToken=lyricsReviewAccess.state==='allowed'?reviewToken:null;
 const [interfacePreference,setInterfacePreference]=useState(readInterfaceTemplate);
 const [templatePickerOpen,setTemplatePickerOpen]=useState(false);
 const displayName=typeof name==='string'&&name.trim()&&name!=='Гость'?name:telegram.session?.name??trUi('Гость');
 const diagnosticsEnabled=new URLSearchParams(location.search).get('diagnostics')==='1';
 const profileIdentity=useProfileIdentity(telegram.getToken(),route.page==='profile'&&!profileEdit);
 const [developerToken,setDeveloperToken]=useState<string|null>(null);
 const architectureToken=route.page==='profile'||interfacePreference.id!=='default'||developerToken!==null?telegram.getToken():null;
 const [architectureAdminToken,setArchitectureAdminToken]=useState<string|null>(null);
 const [architectureAccessState,setArchitectureAccessState]=useState<'loading'|'ready'|'denied'|'error'>('loading');
 useEffect(()=>{
  setArchitectureAdminToken(null);
  if(!architectureToken)return;
  let disposed=false, active:AbortController|null=null, retry:ReturnType<typeof setTimeout>|undefined, attempts=0;
  function load(){
   if(disposed||active||document.visibilityState==='hidden')return;
   const controller=new AbortController();active=controller;
   setArchitectureAccessState('loading');
   const timer=setTimeout(()=>controller.abort(),8000);
   void api.recordingStoryAccess(architectureToken!,controller.signal).then(value=>{
    if(disposed||controller.signal.aborted)return;
    attempts=0;
    setArchitectureAdminToken(value?.admin===true?architectureToken:null);
    setArchitectureAccessState(value?.admin===true?'ready':'denied');
   }).catch(error=>{
    if(disposed)return;
    setArchitectureAdminToken(null);
    const denied=error?.status===401||error?.status===403;
    setArchitectureAccessState(denied?'denied':'error');
    if(!denied&&error?.status!==429&&attempts++<1)retry=setTimeout(load,1500);
   }).finally(()=>{clearTimeout(timer);active=null});
  }
  load();
  const resume=()=>{attempts=0;load()};
  window.addEventListener('online',resume);window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);
  return()=>{disposed=true;active?.abort();clearTimeout(retry);window.removeEventListener('online',resume);window.removeEventListener('focus',resume);document.removeEventListener('visibilitychange',resume)};
 },[architectureToken]);
 const canUseExperimentalTemplate=!!architectureToken&&!!telegram.session&&telegram.session.expires>Date.now()&&architectureAdminToken===architectureToken;
 const canViewArchitecture=route.page==='profile'&&canUseExperimentalTemplate;
 const developerMode=canUseExperimentalTemplate&&developerToken===architectureToken;
 useEffect(()=>{if(developerToken!==null&&developerToken!==telegram.session?.token)setDeveloperToken(null)},[developerToken,telegram.session?.token]);
 function setDeveloperMode(enabled:boolean){setDeveloperToken(enabled&&canViewArchitecture?architectureToken:null)}
 const interfaceTemplate=canUseExperimentalTemplate?interfacePreference:resolveInterfaceTemplate('default');
 // The existing server-confirmed role gates all experimental interface controls.
 useEffect(()=>{if(!canViewArchitecture)setTemplatePickerOpen(false)},[canViewArchitecture]);
 function chooseInterfaceTemplate(id:InterfaceTemplate['id']){if(!canViewArchitecture)return;const template=resolveInterfaceTemplate(id);setInterfacePreference(template);saveInterfaceTemplate(template.id);setTemplatePickerOpen(false)}
 function editProfile(){setProfileEdit(true)}
 useTelegramChrome(telegram.mode,theme);
 const landscapeBlocked=usePortraitOnly(telegram.mode);
 const [uiTextScale,setUiTextScale]=useProfileStored<number>('ui-text-scale',100,v=>[100,125,150,200].includes(v)?v:100);
 const [brightPlayerBackground,setBrightPlayerBackground]=useStored('bright-player-background',true);
 const [radioEnabled,setRadioEnabled]=useState(()=>guestProfileStorage.getItem('anyminus:karaoke-autoplay-v1')==='true');
 const radioVisited=useRef(new Set<string>());
 const radioHistory=useRef<string[]>([]);
 function changeRadioEnabled(enabled:boolean){guestProfileStorage.setItem('anyminus:karaoke-autoplay-v1',String(enabled));setRadioEnabled(enabled)}
 const [storedRememberSongPlayback,setRememberSongPlayback]=useStored('remember-song-playback',true);
 const rememberSongPlayback=SONG_PLAYBACK_PERSISTENCE_ENABLED&&storedRememberSongPlayback;
 const [editingFavorites,setEditingFavorites]=useState(false),[favoriteTab,setFavoriteTab]=useState<'songs'|'playlists'>('songs'),[playlistMode,setPlaylistMode]=useState(()=>{try{return sessionStorage.getItem('anyminus:playlist-mode')==='1'}catch{return false}});
 const [promotion,setPromotion]=useState<{placement:SharePlacement;trackId?:string;file?:File;navigation?:string;collection?:CollectionSharePreview}|null>(null);
 const [share,setShare]=useState<Entity|null>(null),[toast,setToast]=useState(''),[lookupError,setLookupError]=useState(''),[lookupRetry,setLookupRetry]=useState(0);const [navigation]=useState(()=>createTabHistory(location.hash,restoreNavigation&&telegram.mode!=='browser'?window.history.state?.anyminusNavigation??null:null));const tabHistory=useRef(navigation),backPreviews=useRef(createBackPreviews()),profileTaps=useRef({count:0,startedAt:0}),toastTimer=useRef(0);
 // A native WebView reload keeps its current history entry, not React refs.
 // Save only route hashes and ordinary-detail indices (no credentials, audio or profile data).
 // An account epoch reset deliberately starts a fresh route chain.
 useLayoutEffect(()=>{if(telegram.mode!=='mini'||tabHistory.current.current!==location.hash)return;try{window.history.replaceState({...window.history.state,...miniPresentationState(),anyminusNavigation:tabHistory.current.snapshot()},'')}catch{}},[route,telegram.mode]);
 useEffect(()=>{backPreviews.current.clear()},[telegram.session?.token,theme,language,interfaceTemplate.id]);
 const pendingLaunch=useRef<{id:string;audio:RemoteAudio|null}|null>(null);
 const takeLaunch=useCallback((id:string)=>{const request=pendingLaunch.current;if(!request||request.id!==id)return null;pendingLaunch.current=null;return request},[]);
 function clearLaunch(){pendingLaunch.current?.audio?.dispose();pendingLaunch.current=null}
 useEffect(()=>()=>{pendingLaunch.current?.audio?.dispose();pendingLaunch.current=null},[]);
 const managerPage=route.page==='playlists'||route.page==='playlist',trackPage=['track','player','prepare'].includes(route.page);
 useEffect(()=>{if(!trackPage)radioHistory.current=[]},[trackPage]);
 const practiceAccountScope=practiceKey(storage instanceof AccountProfileStore?storage.accountId:null);
 const practiceToken=telegram.session?.token??null;
 const practiceOptedIn=useMemo(()=>!!practiceAccountScope&&trackPage&&parsePractice(readPractice(practiceAccountScope)).enabled,[practiceAccountScope,trackPage,route.id]);
 const practicePurpose=route.page==='profile'?'profile':practiceOptedIn?'playback':null;
 const [practiceGrant,setPracticeGrant]=useState<{token:string;scope:string;purpose:string}|null>(null);
 useEffect(()=>{
  setPracticeGrant(null);
  if(!practiceToken||!practiceAccountScope||!practicePurpose)return;
  const c=new AbortController(),timer=window.setTimeout(()=>c.abort(),8000);
  void api.recordingStoryAccess(practiceToken,c.signal).then(value=>{
   if(!c.signal.aborted&&value?.admin===true)setPracticeGrant({token:practiceToken,scope:practiceAccountScope,purpose:practicePurpose});
  }).catch(()=>{}).finally(()=>clearTimeout(timer));
  return()=>{clearTimeout(timer);c.abort()};
 },[practiceToken,practiceAccountScope,practicePurpose]);
 const grantedPracticeScope=practiceGrant&&practiceGrant.token===practiceToken&&practiceGrant.scope===practiceAccountScope&&practiceGrant.purpose===practicePurpose?practiceGrant.scope:null;
 const wasShortcutTrack=useRef(false);
 const [shortcutAfterExit,setShortcutAfterExit]=useState(false);
 useEffect(()=>{
  const previous=wasShortcutTrack.current;wasShortcutTrack.current=trackPage;
  setShortcutAfterExit(previous&&!trackPage);
 },[route.page,route.id,trackPage]);
 const catalog=useCatalog(route.page==='home'||route.page==='live'?null:route.page==='search'?query:'',route.page==='artist'?route.id:null,route.author_id,recordSearch,telegram.getToken);
 const [artistTabs,setArtistTabs]=useStored<Record<string,'ready'|'popular'>>('artist-tabs-v1',{});
 const artistTabKey=JSON.stringify([route.author_id??null,route.id]);
 const artistTab=artistTabs?.[artistTabKey]==='ready'?'ready':'popular';
 function setArtistTab(tab:'ready'|'popular'){setArtistTabs(old=>Object.fromEntries([[artistTabKey,tab],...Object.entries(old??{}).filter(([key])=>key!==artistTabKey)].slice(0,100)) as Record<string,'ready'|'popular'>)}
 const artistPopular=useArtistPopular(route.page==='artist'&&artistTab==='popular'?route.id:null,route.author_id);
 const collectionRows=useMemo(()=>{
  if(route.page==='public-playlist')return publishedTrackPages.view?.items??[];
  if(route.page==='collection'&&publicSelection?.id===route.id)return publicSelection.external?.tracks.map(item=>item.catalog)??[];
  return [];
 },[route.page,route.id,publishedTrackPages.view?.items,publicSelection]);
 visibleRows.current=[...catalog.items,...artistPopular.items,...collectionRows];
 const remember=useCallback((items:LiveTrack[])=>setCache(old=>{let changed=false;const next={...old};for(const t of items){if(!isTrackId(t.providerTrackId))continue;const prev=next[t.providerTrackId];const val={...t,...(!t.readyObserved?{karaokeAvailable:t.karaokeAvailable??prev?.karaokeAvailable,karaokeUnavailableReason:t.karaokeUnavailableReason??prev?.karaokeUnavailableReason,qualityEditorRevisionId:t.qualityEditorRevisionId??prev?.qualityEditorRevisionId,externalLyricsEligible:t.externalLyricsEligible??prev?.externalLyricsEligible}:{}),providerLyricsFormat:t.providerLyricsFormat??prev?.providerLyricsFormat,lyricsFormat:mergedStoredLyricsFormat(t,prev),artistCredits:t.artistCredits?.length?t.artistCredits:prev?.artistCredits,coverUrl:t.coverUrl!==undefined?t.coverUrl:prev?.coverUrl,durationMs:t.durationMs??prev?.durationMs??null,pairOperationId:t.readyObserved?t.pairOperationId:t.pairOperationId||prev?.pairOperationId||null};if((t.metadataUnavailable||!t.title.trim()||!t.artist.trim())&&prev&&!prev.metadataUnavailable&&prev.title?.trim()&&prev.artist?.trim()){val.title=prev.title;val.artist=prev.artist;val.metadataUnavailable=false}if(!prev||JSON.stringify(prev)!==JSON.stringify(val)){next[t.providerTrackId]=val;changed=true}}return changed?next:old}),[setCache]);
 useEffect(()=>{if(catalog.items.length)remember(catalog.items)},[catalog.items,remember]);
 useEffect(()=>{if(artistPopular.name!==null&&artistPopular.items.length)remember(artistPopular.items)},[artistPopular.name,artistPopular.items,remember]);
 useEffect(()=>{setFavoritePlaylists(old=>pruneFavoritePlaylists(old,playlists))},[playlists,setFavoritePlaylists]);
 useEffect(()=>{if(route.page!=='favorites')setEditingFavorites(false);if(managerPage&&!playlistMode)location.hash='#/profile'},[route.page,managerPage,playlistMode]);
 useEffect(()=>{const handler=()=>{if(tabHistory.current.current!==location.hash)tabHistory.current.markCurrentDetail(!!edgeRoot.current?.querySelector('[data-am-surface="song-detail"]'));tabHistory.current.sync(location.hash);const next=parseRoute(location.hash);if(pendingLaunch.current&&(next.page!=='track'||next.id!==pendingLaunch.current.id))clearLaunch();setRoute(next);setShare(null);setPromotion(null)};window.addEventListener('hashchange',handler);return()=>window.removeEventListener('hashchange',handler)},[]);
 const cacheRef=useRef(cache);cacheRef.current=cache;
 // One worker per open collection. A newly loaded page appends IDs without
 // aborting the previous page or re-reading observations which returned unknown.
 const collectionHints=useRef<{add:(rows:LiveTrack[])=>void}|null>(null);
 useEffect(()=>{
  if(route.page!=='public-playlist'&&route.page!=='collection')return;
  const controller=new AbortController(),signal=controller.signal;
  const queued=new Set<string>(),pending:LiveTrack[]=[];
  let paintFrame=0,workFrame=0,running=false,blocked=false;
  async function flush(){
   if(running||blocked||signal.aborted)return;
   running=true;
   try{
    while(pending.length&&!signal.aborted&&!blocked){
     const rows=pending.splice(0).filter(t=>!cacheRef.current[t.providerTrackId]?.providerLyricsFormat&&!cacheRef.current[t.providerTrackId]?.pairOperationId);
     if(!rows.length)continue;
     const byId=new Map(rows.map(t=>[t.providerTrackId,t]));
     const canContinue=await enrichDeferredSearch(rows,signal,telegram.getToken,(id,format)=>{
      if(signal.aborted)return;
      const track=byId.get(id);if(!track)return;
      setCache(old=>{
       const prior=old[id];if(prior?.providerLyricsFormat||prior?.pairOperationId)return old;
       return {...old,[id]:{...(prior??track),providerLyricsFormat:format}};
      });
     },true);
     blocked=!canContinue;
    }
   }finally{running=false}
  }
  const task={add(rows:LiveTrack[]){
   if(blocked||signal.aborted)return;
   for(const t of rows){
    const id=t.providerTrackId;
    if(!isTrackId(id)||queued.has(id)||t.pairOperationId||t.providerLyricsFormat||cacheRef.current[id]?.providerLyricsFormat||cacheRef.current[id]?.pairOperationId)continue;
    queued.add(id);pending.push(t);
   }
   if(!pending.length||running||paintFrame||workFrame)return;
   paintFrame=requestAnimationFrame(()=>{
    paintFrame=0;
    workFrame=requestAnimationFrame(()=>{workFrame=0;void flush()});
   });
  }};
  collectionHints.current=task;
  return()=>{
   controller.abort();
   cancelAnimationFrame(paintFrame);cancelAnimationFrame(workFrame);
   if(collectionHints.current===task)collectionHints.current=null;
  };
 },[route.page,route.id,telegram.getToken,setCache]);
 useEffect(()=>{collectionHints.current?.add(collectionRows)},[route.page,route.id,telegram.getToken,setCache,collectionRows]);
 const sharedSelection=route.page==='shared-playlist'?parseShareNavigation(route.id):null;
 const sharedTracks=sharedSelection?.kind==='playlist'?sharedSelection.trackIds??[]:[];
 const listMetadataKey=route.page==='shared-playlist'?sharedTracks.join(','):route.page==='public-playlist'?(publishedCollection?.complete===true?'':(publishedCollection?.trackIds??[]).join(',')):route.page==='favorites'?[...new Set([...favorites,...featuredSaved.filter(p=>favoritePlaylists.includes(p.id)).flatMap(p=>p.trackIds)])].join(','):route.page==='history'?[...new Set(history.map(entry=>entry.trackId))].join(','):(route.page==='playlist'||route.page==='collection')&&!(publicExternalId&&publicSelection?.id===route.id&&publicSelection.external?.tracks.length)?(collection?.trackIds??[]).join(','):'';
 const [listFailures,setListFailures]=useState<Set<string>>(()=>new Set()),[listRetry,setListRetry]=useState(0);
 useEffect(()=>{
  setListFailures(new Set());if(!listMetadataKey)return;
  const c=new AbortController();
  const ids=[...new Set(listMetadataKey.split(','))].filter(isTrackId);
  const known=(id:string)=>{const entry=cacheRef.current[id];return !!entry&&!entry.metadataUnavailable&&!!entry.title?.trim()&&!!entry.artist?.trim()};
  const failed=(id:string)=>{if(!c.signal.aborted)setListFailures(old=>new Set([...old,id]))};
  void loadSavedTrackMetadata(ids,c.signal,remember,failed,known);
  return()=>c.abort();
 },[listMetadataKey,remember,listRetry]);
 useEffect(()=>{const retry=()=>setListRetry(v=>v+1);window.addEventListener('online',retry);return()=>window.removeEventListener('online',retry)},[]);
 // Stored list metadata is a snapshot, not a live readiness receipt. Check cached
 // non-ready entries and legacy TEXT awaiting verified LRC in bounded batches.
 useEffect(()=>{
  if(!listMetadataKey)return;
  const ids=[...new Set(listMetadataKey.split(','))].filter(isTrackId);
  const controller=new AbortController(),signal=controller.signal;
  let busy=false,cursor=0,last=0;
  async function refresh(){
   if(signal.aborted||busy||document.visibilityState==='hidden'||Date.now()-last<15000)return;
   const needsRefresh=(id:string)=>{const entry=cacheRef.current[id];return !!entry&&(!entry.pairOperationId||entry.karaokeAvailable===false||entry.lyricsFormat==='TEXT')};
   const pending=ids.filter(needsRefresh);
   if(!pending.length)return;
   busy=true;last=Date.now();
   const start=cursor%pending.length;
   const batch=Array.from({length:Math.min(20,pending.length)},(_,i)=>pending[(start+i)%pending.length]);
   cursor=start+batch.length;
   try{
    const token=telegram.getToken()??(await api.auth(signal)).accessToken;
    let index=0,limited=false;
    async function worker(){
     while(!signal.aborted&&!limited&&index<batch.length){
      const id=batch[index++];
      if(!needsRefresh(id))continue;
      const child=new AbortController();
      const abort=()=>child.abort(signal.reason);
      signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
      const timeout=window.setTimeout(()=>child.abort(),10000);
      try{
       const raw=await api.status(id,token,child.signal),job=normalizeJob(raw);
       if(signal.aborted||child.signal.aborted||job.state!=='ready'||!validPairId(job.pairOperationId))continue;
       const pair=job.pairOperationId;
       setCache(old=>{
        const current=old[id];if(!current)return old;
        if(current.pairOperationId&&current.karaokeAvailable!==false&&job.karaokeAvailable===undefined&&(current.lyricsFormat!=='TEXT'||current.pairOperationId!==pair||job.lyricsFormat!=='LRC'))return old;
        const duration=Number(raw.durationSeconds);
        const next:LiveTrack={...current,karaokeAvailable:job.karaokeAvailable,karaokeUnavailableReason:job.karaokeUnavailableReason,qualityEditorRevisionId:job.qualityEditorRevisionId,externalLyricsEligible:job.externalLyricsEligible,pairOperationId:pair,readyObserved:true,lyricsFormat:job.lyricsFormat,durationMs:Number.isFinite(duration)&&duration>0?Math.round(duration*1000):current.durationMs};
        return {...old,[id]:next};
       });
       setQueueErrors(old=>{if(!old[id])return old;const next={...old};delete next[id];return next});
      }catch(e){if(e instanceof Error&&'status' in e&&e.status===429)limited=true}
      finally{clearTimeout(timeout);signal.removeEventListener('abort',abort)}
     }
    }
    await Promise.all(Array.from({length:Math.min(3,batch.length)},()=>worker()));
   }catch{}finally{busy=false}
  }
  const initial=window.setTimeout(()=>void refresh(),0);
  const timer=window.setInterval(()=>void refresh(),60000);
  const foreground=()=>{if(document.visibilityState!=='hidden')void refresh()};
  window.addEventListener('focus',foreground);document.addEventListener('visibilitychange',foreground);
  return()=>{controller.abort();clearTimeout(initial);clearInterval(timer);window.removeEventListener('focus',foreground);document.removeEventListener('visibilitychange',foreground)};
 },[route.page,listMetadataKey,telegram.getToken,setCache]);
 const selected=trackPage&&isTrackId(route.id)?cache[route.id]:undefined;
 function watchKaraoke(t:LiveTrack){setKaraokeNotices(old=>{if(old[t.providerTrackId]?.state==='waiting')return old;const bounded=Object.fromEntries(Object.entries(old).filter(([id])=>id!==t.providerTrackId).sort(([,a],[,b])=>b.requestedAt-a.requestedAt).slice(0,49));return {...bounded,[t.providerTrackId]:{track:t,state:'waiting',requestedAt:Date.now()}}})}
 function dismissKaraoke(id:string){setKaraokeNotices(old=>{if(!old[id])return old;const next={...old};delete next[id];return next})}
 const confirmRowReady=useCallback((track:LiveTrack)=>{for(const item of visibleRows.current)if(item.providerTrackId===track.providerTrackId)verifiedRows.current.set(item,{...item,karaokeAvailable:track.karaokeAvailable,karaokeUnavailableReason:track.karaokeUnavailableReason,qualityEditorRevisionId:track.qualityEditorRevisionId,externalLyricsEligible:track.externalLyricsEligible,pairOperationId:track.pairOperationId,providerLyricsFormat:track.providerLyricsFormat??item.providerLyricsFormat,lyricsFormat:track.lyricsFormat,readyObserved:true});remember([track])},[remember]);
 const updateKaraoke=useCallback((id:string,state:'waiting'|'ready'|'failed',track?:LiveTrack)=>{if(track&&state==='ready')confirmRowReady(track);setKaraokeNotices(old=>{const entry=old[id];if(!entry||entry.state==='ready'||entry.state===state)return old;return {...old,[id]:{...entry,state,track:track??entry.track,...(state==='ready'?{readyAt:Date.now()}:{})}}})},[confirmRowReady,setKaraokeNotices]);
 const orderPhases=useKaraokeWatch(karaokeNotices,trackPage?route.id:null,telegram.getToken,updateKaraoke,anyminusChannel==='production'?release.receive:undefined);
 const karaokePending=Object.values(karaokeNotices).filter(s=>s?.state==='waiting'||s?.state==='failed');
 const karaokeReadyList=Object.values(karaokeNotices).filter(s=>s?.state==='ready');
 // The destination is itself the notification inbox. Never overlay it with a
 // ready popup, including while a profile refresh adds another completed song.
 const karaokeReady=route.page==='karaoke-ready'?[]:karaokeReadyList.filter(s=>!s.seen&&s.track?.providerTrackId!==(trackPage?route.id:null));
 useEffect(()=>{
  if(route.page!=='karaoke-ready')return;
  const native=()=> (window as Window&{Telegram?:{WebApp?:{isActive?:boolean;onEvent?:(event:string,handler:()=>void)=>void;offEvent?:(event:string,handler:()=>void)=>void}}}).Telegram?.WebApp;
  const readVisibleList=()=>{
   if(document.visibilityState!=='visible'||native()?.isActive===false)return;
   setKaraokeNotices(old=>markReadyNoticesRead(old,Object.values(old).filter(s=>s?.state==='ready'&&!s.seen)));
  };
  readVisibleList();
  document.addEventListener('visibilitychange',readVisibleList);window.addEventListener('focus',readVisibleList);
  const webapp=native();try{webapp?.onEvent?.('activated',readVisibleList)}catch{}
  return()=>{document.removeEventListener('visibilitychange',readVisibleList);window.removeEventListener('focus',readVisibleList);try{webapp?.offEvent?.('activated',readVisibleList)}catch{}};
 },[route.page,karaokeNotices,setKaraokeNotices]);
 useKaraokeDeliveryAck(karaokeReady[0],telegram.session?.token??null);
 function readReadyNotices(notices:KaraokeNotice[]){setKaraokeNotices(old=>markReadyNoticesRead(old,notices))}
 function openReadyList(){readReadyNotices(karaokeReadyList);navigate('karaoke-ready')}
 function toggleLyricsSubscription(t:LiveTrack){if(!lyricsSubscriptions[t.providerTrackId]&&!telegram.getToken()){setAuthRequired('lyrics:'+t.providerTrackId);return}setLyricsSubscriptions(old=>{if(old[t.providerTrackId]){const next={...old};delete next[t.providerTrackId];return next}if(Object.keys(old).length>=1000)return old;return {...old,[t.providerTrackId]:{track:t,state:'waiting'}}})}
 function dismissLyricsNotification(id:string){setLyricsSubscriptions(old=>{const next={...old};delete next[id];return next})}
 useEffect(()=>{if(!trackPage)return;setLookupError('');if(selected)return;if(!isTrackId(route.id)){setLookupError(trUi('Песня не найдена'));return}void loadLiveCatalog().catch(()=>{});const c=new AbortController();const deadline=window.setTimeout(()=>{if(!c.signal.aborted){setLookupError(trUi('Время ожидания песни истекло. Повторите запрос.'));c.abort()}},30000);const timer=window.setTimeout(()=>{void lookupTrack(route.id,c.signal).then(t=>{if(!c.signal.aborted)remember([t])}).catch(e=>{if(!c.signal.aborted)setLookupError(e instanceof Error&&'status' in e&&[500,502,503,504].includes(Number(e.status))?trUi('Сервер временно не может загрузить песню (HTTP ')+e.status+'). '+('path' in e&&typeof e.path==='string'?e.path+' · ':'')+trUi('Попробуйте ещё раз.'):e instanceof Error?e.message:trUi('Песня недоступна'))}).finally(()=>clearTimeout(deadline));},0);return()=>{clearTimeout(timer);clearTimeout(deadline);c.abort()}},[trackPage,route.id,!!selected,lookupRetry,remember]);
 // Restore display metadata in the background of the current screen, not by remounting the player.
 useEffect(()=>{if(!selected?.metadataUnavailable)return;const id=selected.providerTrackId;const c=new AbortController();let timer=0,attempt=0;
 async function recover(){attempt++;try{const track=await recoverTrackMetadata(id,c.signal);if(!c.signal.aborted)remember([track])}catch(e){if(c.signal.aborted||attempt>=3)return;const wait=e instanceof Error&&'retryAfter' in e?Number(e.retryAfter):0;timer=window.setTimeout(()=>void recover(),Math.max(30000,Number.isFinite(wait)?wait:0))}}
 timer=window.setTimeout(()=>void recover(),15000);return()=>{clearTimeout(timer);c.abort()}
 },[selected?.providerTrackId,selected?.metadataUnavailable,remember]);
 function navigate(page:string,id='',authorId?:string){const next=page==='artist'?'#'+artistPath(id,authorId):'#/'+page+(id?'/'+encodeURIComponent(id):'');if(location.hash!==next){saveRouteScroll();backPreviews.current.capture(edgeRoot.current,location.hash||'#/home');clearLaunch();if(page==='track'&&isTrackId(id)&&(!original.active.current||!!cache[id]?.pairOperationId)){let audio:RemoteAudio|null=new RemoteAudio();try{audio.prepare()}catch{audio.dispose();audio=null}pendingLaunch.current={id,audio}}tabHistory.current.markCurrentDetail(!!edgeRoot.current?.querySelector('[data-am-surface="song-detail"]'));tabHistory.current.push(next);location.hash=next}setShare(null)}
 // Mount and focus the real input within the trusted click, before iOS loses user activation.
 function findSong(){flushSync(()=>{navigate('search');setRoute(parseRoute(location.hash))});focusSearch()}
 // The track route hosts both the player and the ordinary song details. A
 // player exit (including its initial loading state) skips consecutive players.
 function playerExit(){return ['track','player','prepare'].includes(parseRoute(location.hash).page)&&!edgeRoot.current?.querySelector('[data-am-surface="song-detail"]')}
 function back(){saveRouteScroll();clearLaunch();tabHistory.current.sync(location.hash);const next=playerExit()?tabHistory.current.backFromPlayer():tabHistory.current.back();if(location.hash!==next){selectionHaptic(telegram.mode==='mini');location.hash=next}}
 function selectTab(page:string){const before=location.hash;saveRouteScroll();const next=tabHistory.current.select(page);if(next!==before){backPreviews.current.capture(edgeRoot.current,before||'#/home');clearLaunch();selectionHaptic(telegram.mode==='mini');if(next==='#/search'){flushSync(()=>{location.hash=next;setRoute(parseRoute(next));setShare(null)});focusSearch()}else{location.hash=next;setShare(null)}}else if(page==='search')focusSearch()}
 function profileTap(fromTab=false){if(!playlistMode){const next=registerProfileTap(profileTaps.current,Date.now());profileTaps.current=next;if(next.count===5){setPlaylistMode(true);try{sessionStorage.setItem('anyminus:playlist-mode','1')}catch{}profileTaps.current={count:0,startedAt:0}}}if(fromTab)selectTab('profile');else navigate('profile')}
 function hidePlaylists(){setPlaylistMode(false);profileTaps.current={count:0,startedAt:0};try{sessionStorage.removeItem('anyminus:playlist-mode')}catch{}navigate('profile')}
 function notify(message:string){setToast(message);clearTimeout(toastTimer.current);toastTimer.current=window.setTimeout(()=>setToast(''),2300)}
 function like(id:string){setFavorites(old=>old.includes(id)?old.filter(x=>x!==id):[id,...old])}
 function shareTrack(t:Track){setShare({type:'track',id:t.id,title:t.title,subtitle:t.artist,color:t.color,artworkUrl:t.artworkUrl})}
 function shareArtist(artist:string){setShare({type:'artist',id:artist,authorId:route.author_id??artistPopular.artistId??undefined,title:artist,subtitle:trUi('Артист'),color:'#7961bd'})}
 function sharePath(e:Entity){return e.type==='artist'?artistPath(e.id,e.authorId):sharedTrackPath(e.id)}
 function directLinkFor(e:Entity){return appShareUrl(sharePath(e),telegram.mode,location.href)}
 function linkFor(e:Entity){return directLinkFor(e)}
 const shareUrl=share?linkFor(share):null;
 const canonicalShareUrl=share?miniAppShareUrl(sharePath(share)):null;
 const shareNavigation=canonicalShareUrl?new URL(canonicalShareUrl).searchParams.get('startapp'):null;
 const extendedNavigation=parseShareNavigation(shareNavigation)?shareNavigation:null;
 const plainTracked=share?.type==='track';
 async function copyLink(){if(!share)return;const url=linkFor(share);if(!url){notify(trUi('Не удалось подготовить ссылку.'));return}try{await navigator.clipboard.writeText(url);setShare(null);notify(trUi('Ссылка скопирована'))}catch{notify(trUi('Не удалось скопировать. Выделите ссылку вручную.'))}}
 async function sendLink(){if(!share)return;const url=linkFor(share);if(!url){notify(trUi('Не удалось подготовить ссылку.'));return}if(!navigator.share){await copyLink();return}try{await navigator.share({title:share.title,text:share.subtitle,url});setShare(null)}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))await copyLink()}}
 function open(t:LiveTrack){remember([t]);navigate('track',t.providerTrackId)}
 function noteRadioTrack(id:string){if(isTrackId(id))radioVisited.current.add(id)}
 function previousRadioTrack(current:string){
  const stack=radioHistory.current;
  if(stack.at(-1)!==current||stack.length<2)return false;
  const previous=cache[stack[stack.length-2]];
  if(!previous?.pairOperationId||previous.karaokeAvailable===false||previous.karaokeUnavailableReason)return false;
  stack.pop();open(previous);return true;
 }
 function openRadioTrack(track:LiveTrack){
  if(radioVisited.current.has(track.providerTrackId))return;
  noteRadioTrack(track.providerTrackId);open(track);
 }
 async function openArtist(t:LiveTrack,credit?:ArtistCredit,name?:string){
  const known=credit??(name?[...(t.artistCredits??[]),...(cache[t.providerTrackId]?.artistCredits??[])].find(a=>matchesArtist(a.name,name)):t.artistCredits?.[0]??cache[t.providerTrackId]?.artistCredits?.[0]);
  if(known){navigate('artist',known.name,known.author_id);return}
  const hash=location.hash;
  try{
   const r=await api.trackArtists([t.providerTrackId],AbortSignal.timeout(10000));
   const row=Array.isArray(r?.items)?r.items.find((v:{providerTrackId:string})=>v.providerTrackId===t.providerTrackId):null;
   const credits:ArtistCredit[]=Array.isArray(row?.artistCredits)?row.artistCredits.filter((a:ArtistCredit)=>isTrackId(a?.author_id)&&typeof a.name==='string'&&!!a.name.trim()):[];
   if(location.hash!==hash)return;
   if(credits.length){remember([{...t,artistCredits:credits}]);const match=name?credits.find(a=>matchesArtist(a.name,name)):credits[0];if(match){navigate('artist',match.name,match.author_id);return}}
  }catch{if(location.hash!==hash)return}
  if(name||t.artist)navigate('artist',name??t.artist);
 }
 async function queueFromRow(t:LiveTrack){
  const id=t.providerTrackId;
  if(!generation.enabled||!api||!isTrackId(id)||(t.pairOperationId&&t.karaokeAvailable!==false&&!t.karaokeUnavailableReason)||queueLocks.current.has(id)||karaokeNotices[id]?.state==='waiting')return;
  if(t.providerLyricsFormat==='NONE'||(!t.providerLyricsFormat&&!t.pairOperationId&&!telegram.getToken())){open(t);return}
  if(!telegram.getToken()){setAuthRequired(id);return}
  queueLocks.current.add(id);setQueueBusy(old=>({...old,[id]:true}));setQueueErrors(old=>({...old,[id]:''}));
  const signal=AbortSignal.timeout(25000);
  try{
   const telegramToken=telegram.getToken();if(!telegramToken)throw Error(trUi('Войдите через Telegram снова'));const token=telegramToken;
   let next=normalizeJob(await api.status(id,token,signal));
   let track=t;
   if(next.state==='none'||canRetryKaraoke(next)){
    if((!track.providerLyricsFormat||!track.durationMs)&&!(next.state==='failed'&&next.jobId)){
     let meta;
     try{meta=await api.metadata(id,token,signal)}
     catch(e){
      // Unknown is not absence. The detail's existing read-only preflight is
      // the fallback when the lighter metadata endpoint cannot resolve it.
      if(!track.providerLyricsFormat&&telegram.getToken()===token&&!(e instanceof Error&&'status' in e&&[401,403,429].includes(Number(e.status)))){open(track);return}
      throw e;
     }
     if(meta?.providerTrackId!==id)throw Error(trUi('Некорректные метаданные песни'));
     const hint=providerLyricsHint(meta);
     track={...track,durationMs:meta.durationMs??track.durationMs,title:meta.title??track.title,artist:meta.artist??track.artist,providerLyricsFormat:hint??track.providerLyricsFormat,externalLyricsEligible:meta.externalLyricsEligible===true};
     if(telegram.getToken()!==token)throw Error(trUi('Войдите через Telegram снова'));
     if(hint){confirmRowReady(track);if(hint==='NONE'){open(track);return}}
    }
    if(telegramToken!==null&&telegram.getToken()!==token)throw Error(trUi('Войдите через Telegram снова'));
    if(track.providerLyricsFormat==='NONE'){open({...track,externalLyricsEligible:false});return}
    if(!track.providerLyricsFormat&&!(next.state==='failed'&&next.jobId)){open(track);return}
    next=await submitKaraoke(api,next,track,token,signal);
   }
   if(next.state==='queued'||next.state==='running'){watchKaraoke(track);return}
   if(next.state==='ready'&&validPairId(next.pairOperationId)){
    const readyTrack={...track,karaokeAvailable:next.karaokeAvailable,karaokeUnavailableReason:next.karaokeUnavailableReason,qualityEditorRevisionId:next.qualityEditorRevisionId,externalLyricsEligible:next.externalLyricsEligible,pairOperationId:next.pairOperationId,lyricsFormat:next.lyricsFormat,readyObserved:true};
    confirmRowReady(readyTrack);
    // Existing audio is not a new order. Retain the detailed review/failed
    // preparation explanation inside the song, and monitor pending work.
    if(next.karaokeUnavailableReason==='lyrics_quality_review'||next.karaokeUnavailableReason==='lyrics_quality_blocked'){open(readyTrack);return}
    if(next.karaokeAvailable===false||next.karaokeUnavailableReason||next.lyricsFormat==='TEXT'||next.lyricsFormat===null||(track.providerLyricsFormat==='TEXT'&&next.lyricsFormat!=='LRC'))watchKaraoke(readyTrack);
    return
   }
   throw Error(trUi('Не удалось добавить в очередь. Попробуйте ещё раз.'));
  }catch(e){
   const delay=generationFailureDelay(e);if(delay){generation.deferCreation(delay);return}
   if(e instanceof Error&&'apiCode' in e&&e.apiCode==='karaoke_generation_paused'){generation.invalidate();setQueueErrors(old=>({...old,[id]:trUi('Создание караоке временно приостановлено')}));return}
   if(e instanceof Error&&'status' in e&&e.status===401){api.invalidateAuth();if(!telegram.getToken())setAuthRequired(id);else setQueueErrors(old=>({...old,[id]:trUi('Не удалось добавить в очередь. Попробуйте ещё раз.')}));return}
   if(e instanceof Error&&'apiCode' in e&&['external_lyrics_not_found','external_lyrics_beta_disabled','external_lyrics_unavailable','lyrics_preflight_unavailable'].includes(String(e.apiCode))){setQueueErrors(old=>({...old,[id]:trUi(e.apiCode==='external_lyrics_not_found'||e.apiCode==='external_lyrics_beta_disabled'?'Создание караоке для этой песни пока недоступно.':'Не удалось проверить возможность создания караоке. Попробуйте ещё раз.')}));return}
   setQueueErrors(old=>({...old,[id]:e instanceof Error&&e.message===trUi('Текст отсутствует')?e.message:trUi('Не удалось добавить в очередь. Попробуйте ещё раз.')+(e instanceof Error&&'apiCode' in e&&typeof e.apiCode==='string'?' ('+e.apiCode+')':'')}));
  }finally{queueLocks.current.delete(id);setQueueBusy(old=>{const next={...old};delete next[id];return next})}
 }
 const savedPlaylists=favoritePlaylists.flatMap(id=>featuredPlaylistId(id)?featuredSaved.filter(p=>p.id===id):playlists.filter(p=>p.id===id));
 function sharePlaylist(ids:string[]){const navigation=encodeSharePlaylist(ids);if(!navigation){notify(trUi('Подборка слишком длинная или пуста. Поделитесь меньшим списком песен.'));return}setPromotion({placement:'playlist',navigation})}
 const artistReady=route.page==='artist'?catalog.items.filter(t=>t.pairOperationId&&t.karaokeAvailable!==false&&(route.author_id?t.artistCredits?.some(a=>a.author_id===route.author_id):matchesArtist(t.artist,route.id))):[];
 const artistPortraitIds=[...new Set(artistReady.flatMap(t=>(t.artistCredits??[]).filter(a=>matchesArtist(a.name,route.id)).map(a=>a.author_id)))];
 const artistPortraitId=route.author_id??artistPopular.artistId??(artistPortraitIds.length===1?artistPortraitIds[0]:null);
 const artistPortrait=artistPortraitId?artistCoverFor(artistPortraitId):null;
 const edgeRoot=useRef<HTMLDivElement>(null);
 const searchArtists=route.page==='search'&&!catalog.loading&&!catalog.error?exactSearchArtists(query,catalog.items,catalog.artists):[];
 const scrollKey=JSON.stringify([route.page==='live'?'home':route.page,route.id,route.author_id??'',route.page==='search'?query.trim():'',route.page==='artist'?artistTab:'',route.page==='favorites'?favoriteTab:'']);
 const saveRouteScroll=useRouteScroll(edgeRoot,scrollKey,!trackPage);
 const nativeBack=useTelegramBack(telegram.mode,!['home','live','search','favorites','profile','playlists'].includes(route.page),location.hash,()=>{
  const root=edgeRoot.current;if(!root||landscapeBlocked)return;
  // Dismiss existing modal controls before navigating to another route.
  const sheet=Array.from(root.querySelectorAll<HTMLElement>('[data-am-sheet]')).at(-1);
  if(sheet){sheet.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));return}
  const dialog=Array.from(root.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1);
  if(dialog){dialog.dispatchEvent(new Event('cancel',{bubbles:true,cancelable:true}));return}
  // Preserve local recordings and permission/capture/export work.
  if(root.querySelector('[data-video-back-protected="true"]')){notify(trUi('Сначала завершите запись и закройте окно результата.'));return}
  back();
 });
 const edgeEnabled=!landscapeBlocked&&!['home','live','search','favorites','profile'].includes(route.page);
 useEdgeBack(edgeRoot,edgeEnabled,back,route.page+':'+route.id,app=>playerExit()?null:backPreviews.current.show(app,tabHistory.current.peek()));
 const openSupport=()=>{if(telegram.session&&telegram.getToken())openSupportChat(telegram.mode);else setAuthRequired("support")};
 const changeAudioOutput=(value:string)=>setOutputMode(saveAudioOutputMode(value,storage));
 const removeSearchHistory=(value:string)=>setSearchHistory(old=>normalizeSearchHistory(old).filter(q=>q.toLowerCase()!==value.toLowerCase()));
 const togglePlaylistFavorite=(id:string)=>setFavoritePlaylists(old=>toggleFavoritePlaylist(old,id));
 async function openExternalPlaylist(item:VerifiedExternalPlaylist,page=0,fromLink=false){
  const current=page>0?publicSelection:undefined;
  const previous=current?.external;
  const id='external-'+item.id;
  if((page===0?(fromLink?publicExternalId!==item.id:route.page!=='search'):route.page!=='collection'||route.id!==id||current?.id!==id||previous?.nextPage!==page)||!externalPlaylistId(item.id)||externalPreviewRequest.current)return;
  const controller=new AbortController();externalPreviewRequest.current=controller;
  if(page>0)setExternalPageLoading(true);
  const refreshTicket=fromLink||!!previous&&Date.now()-previous.ticketReceivedAt>12*60*1000;
  let timedOut=false;
  // A cold preview can exceed 9s. One foreground retry shares this bounded deadline.
  const timer=setTimeout(()=>{timedOut=true;controller.abort()},65000);
  const send=(path:string,data:object)=>fetch(new URL(path,origin),{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  let retried=false;
  const post=async(path:string,data:object)=>{
   const first=await send(path,data);
   if(retried||(first.status!==429&&first.status!==503))return first;
   const wait=Math.max(3000,externalRetryAfter(first.headers.get('retry-after')));
   if(wait>30000)return first;
   retried=true;
   void first.body?.cancel().catch(()=>{});
   const signal=controller.signal;
   await new Promise<void>((resolve,reject)=>{
    const cancel=()=>{clearTimeout(retryTimer);signal.removeEventListener('abort',cancel);reject(new DOMException('Aborted','AbortError'));};
    const retryTimer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},wait);
    if(signal.aborted)cancel();else signal.addEventListener('abort',cancel,{once:true});
   });
   return send(path,data);
  };
  try{
   let ticket=item.ticket,ticketReceivedAt=previous?.ticketReceivedAt??Date.now();
   let sourceCover=item.coverUrl,sourceArt=item.artworkUrl;
   if(refreshTicket){
    const resolved=await post('/demo/playlists/external/resolve',{id:item.id});
    if(!resolved.ok||!resolved.headers.get('content-type')?.includes('application/json'))throw Error('playlist unavailable');
    const data=await resolved.json();
    if(data?.id!==item.id||data.status!=='music'||typeof data.ticket!=='string'||!/^[\x21-\x7e]{8,4096}$/.test(data.ticket))throw Error('invalid playlist link');
    ticket=data.ticket;ticketReceivedAt=Date.now();sourceCover=trustedCover(sourceCover)??trustedCover(data.coverUrl)??undefined;sourceArt=trustedExternalArtwork(data.themedArtworkUrl,origin,item.id)??trustedExternalArtwork(data.artworkUrl,origin,item.id)??undefined;
    if(!controller.signal.aborted&&page===0){
     const title=typeof data.title==='string'&&data.title.trim()&&data.title.length<=200?data.title.trim():item.title;
     setOpenedExternalHeader({id:item.id,title,coverUrl:sourceCover});
    }
   }
   const r=await post('/demo/playlists/external/preview',page>0?{ticket,page}:{ticket});
   if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('preview unavailable');
   const {playlist,page:returnedPage,nextPage,musicCount,unclassifiedCount,publicationEligible}=await r.json();const ids=playlist?.trackIds;
   if(playlist?.id!==item.id||typeof playlist.title!=='string'||playlist.title.length>200||!playlist.title.trim()||!Array.isArray(ids)||ids.length>100||!ids.every(isTrackId))throw Error('invalid preview');
   const ready=new Set<string>(ids);
   const coverUrl=previous?.coverUrl??trustedCover(sourceCover)??trustedCover(playlist.coverUrl)??undefined;
   const artworkUrl=trustedExternalArtwork(playlist.themedArtworkUrl,origin,item.id)??trustedExternalArtwork(playlist.artworkUrl,origin,item.id)??trustedExternalArtwork(sourceArt,origin,item.id)??previous?.artworkUrl;
   let external:NonNullable<typeof current>['external']=undefined;
   if(playlist.tracks!==undefined){
    const incoming=playlist.tracks;
    if(!Array.isArray(incoming)||incoming.length>100||(returnedPage??0)!==page||(nextPage!==null&&nextPage!==undefined&&(nextPage!==page+1||nextPage>=20)))throw Error('invalid preview page');
    const seen=new Set(previous?.tracks.map(x=>x.id)??[]);
    const rows:ExternalPreviewTrack[]=[];
    for(const track of incoming){
     if(!track||!isTrackId(track.id)||typeof track.ready!=='boolean'||track.ready!==ready.has(track.id))throw Error('invalid preview track');
     if(seen.has(track.id))continue;
     seen.add(track.id);
     const title=typeof track.title==='string'?track.title.trim().slice(0,200):'';
     const artist=typeof track.artist==='string'?track.artist.trim().slice(0,200):'';
     const coverUrl=trustedCover(track.coverUrl)??undefined;
     const catalog=playlistCatalogTrack({...track,title,artist,coverUrl},track.id,track.ready);
     if(!catalog)throw Error('invalid preview track');
     rows.push({id:track.id,title,artist,ready:track.ready,coverUrl,catalog});
    }
    const tracks=[...previous?.tracks??[],...rows];
    const unresolved=(previous?.unclassifiedCount??0)+(Number.isSafeInteger(unclassifiedCount)&&unclassifiedCount>=0&&unclassifiedCount<=100?unclassifiedCount:0);
    const more=Number.isSafeInteger(nextPage)?nextPage as number:null;
    const sourceCount=more===null?tracks.length:Math.max(tracks.length,item.musicCount??0,previous?.sourceCount??0);
    external={id:item.id,ticket,ticketReceivedAt,tracks,sourceCount,unclassifiedCount:unresolved,nextPage:more,publicationEligible:publicationEligible===true||previous?.publicationEligible===true,coverUrl,artworkUrl};
   }else if(page===0&&Number.isSafeInteger(musicCount)&&musicCount>=ids.length&&musicCount<=2000){
    // Compatibility with older Worker instances: label visible ready songs separately from the reported source count.
    external={id:item.id,ticket,ticketReceivedAt,tracks:[],sourceCount:musicCount,unclassifiedCount:0,nextPage:null,publicationEligible:publicationEligible===true,coverUrl,artworkUrl};
   }else if(page>0)throw Error('preview unavailable');
   if(controller.signal.aborted)return;
   setPublicSelection({id,name:playlist.title,trackIds:[...new Set<string>([...current?.trackIds??[],...ids])],external});
   if(page===0&&!fromLink)navigate('collection',id);
  }catch{if(!controller.signal.aborted||timedOut){if(fromLink)setExternalResolveIssue(item.id);else notify(trUi('Не удалось загрузить список.'));}}
  finally{clearTimeout(timer);if(externalPreviewRequest.current===controller){externalPreviewRequest.current=null;if(page>0)setExternalPageLoading(false);}}
 }
 useEffect(()=>{
  if(!publicExternalId||publicSelection?.id===route.id)return;
  setExternalResolveIssue(null);
  void openExternalPlaylist({id:publicExternalId,title:externalHeader?.title??savedExternalPlaylists.find(p=>p.id===publicExternalId)?.name??'',ticket:'',coverUrl:externalHeader?.coverUrl},0,true);
 },[publicExternalId,publicSelection?.id,route.id,externalResolveRetry]);
 useEffect(()=>{
  if(!publicExternalId||externalResolveIssue!==publicExternalId)return;
  const resume=()=>{if(!document.hidden&&navigator.onLine!==false&&!externalPreviewRequest.current)setExternalResolveRetry(n=>n+1)};
  document.addEventListener('visibilitychange',resume);window.addEventListener('online',resume);
  return()=>{document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',resume)};
 },[publicExternalId,externalResolveIssue]);
 const isExternalPlaylistFavorite=!!publicExternalId&&savedExternalPlaylists.some(p=>p.id===publicExternalId);
 const externalPlaylistResolveFailed=!!publicExternalId&&externalResolveIssue===publicExternalId;
 const externalPlaylistResolving=!!publicExternalId&&publicSelection?.id!==route.id&&!externalPlaylistResolveFailed;
 function retryExternalPlaylist(){if(publicExternalId)setExternalResolveRetry(n=>n+1)}
 function openSavedExternalPlaylist(id:string,coverUrl?:string,title?:string){
  if(!externalPlaylistId(id))return;
  const name=typeof title==='string'&&title.trim()&&title.length<=200?title.trim():savedExternalPlaylists.find(p=>p.id===id)?.name;
  setOpenedExternalHeader({id,title:name,coverUrl:trustedCover(coverUrl)??undefined});
  navigate('collection','external-'+id);
 }
 function toggleExternalPlaylistFavorite(){
  const item=publicSelection;
  if(!publicExternalId||item?.external?.id!==publicExternalId)return;
  const name=item.name.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,160).replace(/[\uD800-\uDBFF]$/,'');
  if(!name)return;
  const id=publicExternalId;
  setExternalFavorites(old=>{
   const base=Array.isArray(old)?old.filter(x=>x&&externalPlaylistId(x.id)&&typeof x.name==='string'):[];
   return base.some(x=>x.id===id)?base.filter(x=>x.id!==id):[...base.slice(-199),{id,name}];
  });
 }
 function shareExternalPlaylist(){
  if(!publicExternalId||publicSelection?.external?.id!==publicExternalId)return;
  shareCollection('external',publicExternalId,publicSelection.name,publicSelection.external.coverUrl);
 }
 function shareExternalPlaylistById(id:string,title:string,coverUrl?:string){if(externalPlaylistId(id))shareCollection('external',id,title,coverUrl)}
 function sharePublishedPlaylist(){if(publishedCollection)shareCollection('public',publishedCollection.id,publishedCollection.title,publishedCollection.coverUrl)}
 function shareCollection(kind:'public'|'external',id:string,title:string,coverUrl?:string|null){
  const navigation=encodeCollectionShare(kind,id);
  if(!navigation){notify(trUi('Не удалось подготовить ссылку.'));return}
  setPromotion({placement:'playlist',navigation,collection:{id,title,coverUrl}});
 }
 function loadMoreExternalPlaylist(){
  const item=publicSelection?.external;
  if(item&&item.nextPage!==null)void openExternalPlaylist({id:item.id,title:publicSelection?.name??'',ticket:item.ticket,musicCount:item.sourceCount,coverUrl:item.coverUrl,artworkUrl:item.artworkUrl},item.nextPage);
 }
 const currentExternal=publicSelection?.id===route.id&&publicExternalId===publicSelection.external?.id?publicSelection.external:undefined;
 const canPublishCurrentExternalPlaylist=developerMode&&!!publicationAdminScope&&!!currentExternal;
 function isExternalPlaylistPublished(id:string){
  return !!publicationAdminScope&&(locallyPublishedProviderIds.includes(id)||adminCheck.ownPublications?.some(row=>row.providerPlaylistId===id)===true);
 }
 function publishExternalPlaylist(item:VerifiedExternalPlaylist){
  if(route.page==='search'&&typeof item.ticket==='string'&&item.ticket.length>0)void publishExactProviderSource(item.id);
 }
 function publishCurrentExternalPlaylist(){
  if(canPublishCurrentExternalPlaylist&&currentExternal)void publishExactProviderSource(currentExternal.id);
 }
 async function publishExactProviderSource(providerPlaylistId:string,existingPublicId?:string){
  const scope=publicationAdminScope;
  if(!developerMode||!scope||!externalPlaylistId(providerPlaylistId)||externalPublicationRequest.current
   ||(!existingPublicId&&isExternalPlaylistPublished(providerPlaylistId)))return;
  if(existingPublicId&&(route.page!=='public-playlist'||route.id!==existingPublicId||!publicPlaylistUuid(existingPublicId)))return;
  const controller=new AbortController();externalPublicationRequest.current=controller;
  setExternalPublicationBusy(true);setExternalPublishingId(providerPlaylistId);setExternalPublicationStage('publish');
  const current=()=>!controller.signal.aborted&&activePublicationScope.current===scope;
  const report=(status:'published'|'pending')=>{
   if(status==='published')setLocallyPublishedProviderIds(previous=>previous.includes(providerPlaylistId)?previous:[...previous,providerPlaylistId]);
   notify(trUi(status==='published'?'Опубликовано':'Публикация ещё проверяется.'));
  };
  try{
   const result=await publishProviderUntilSettled(adminCheck.request,providerPlaylistId,controller.signal,existingPublicId);
   if(!current())return;
   if(result==='denied')notify(trUi('У вас больше нет доступа к управлению плейлистами.'));
   else if(result==='limited')notify(trUi('Превышен лимит запросов. Попробуйте позже.'));
   else if(result==='conflict')notify(trUi('Не удалось подтвердить публикацию'));
   else if(result==='rejected')notify(trUi('Не удалось подготовить публикацию'));
   else report(result.status);
  }catch{
   if(!current())return;
   setExternalPublicationStage('readback');
   const receipt=await externalPublicationPhase(controller.signal,'readback',4500,signal=>
    readProviderPublication(adminCheck.request,providerPlaylistId,signal,existingPublicId)).catch(()=>null);
   if(!current())return;
   if(receipt)report(receipt.status);
   else notify(trUi('Не удалось подтвердить публикацию'));
  }finally{if(externalPublicationRequest.current===controller){externalPublicationRequest.current=null;setExternalPublicationBusy(false);setExternalPublishingId(null);setExternalPublicationStage(null)}}
 }
 function saveProviderDraft(draft:{title:string;trackIds:string[];coverUrl?:string}){
  if(!publicationAdminScope||!accountStore)throw Error('forbidden');
  const name=draft.title.trim().slice(0,60).replace(/[\uD800-\uDBFF]$/,'');
  const trackIds=[...new Set(draft.trackIds)].filter(isTrackId).slice(0,100);
  if(!name||!trackIds.length)throw Error('invalid draft');
  const prior=playlists.find(p=>p.name===name&&p.trackIds.join(',')===trackIds.join(','));
  const id=prior?.id??crypto.randomUUID();
  const coverUrl=trustedCover(draft.coverUrl)??undefined;
  if(!prior)setPlaylists(old=>[...old,{id,name,trackIds,...(coverUrl?{coverUrl}:{})}]);
  else if(coverUrl&&prior.coverUrl!==coverUrl)setPlaylists(old=>old.map(item=>item.id===id?{...item,coverUrl}:item));
  navigate('collection',id);
 }
 function openSearchPlaylist(p:Playlist){const publicId=featuredPlaylistId(p.id);if(publicId){navigate('public-playlist',publicId);return}if(!ownedIds.has(p.id))setPublicSelection(p);navigate('collection',p.id)}
 function saveSearchPlaylist(p:Playlist){
  if(featuredPlaylistId(p.id)){togglePlaylistFavorite(p.id);return}
  if(!ownedIds.has(p.id))setPlaylists(old=>old.some(item=>item.id===p.id)?old:[...old,p]);
  togglePlaylistFavorite(p.id);
 }
 const reorderFavorites=(from:string,to:string)=>setFavorites(old=>moveItem(old,from,to));
 const reorderFavoritePlaylists=(from:string,to:string)=>setFavoritePlaylists(old=>moveItem(old,from,to));
 const rememberPerformance=(id:string)=>{const stack=radioHistory.current;if(stack.at(-1)!==id){stack.push(id);if(stack.length>100)stack.shift()}const startedAt=new Date().toISOString();setHistory(old=>appendPerformance(old,id,startedAt))};
 const loadLyricsProposals:typeof api.lyricsQualityMyProposals=(...args)=>api.lyricsQualityMyProposals(...args);
 return {openExternalPlaylist,publishExternalPlaylist,publishCurrentExternalPlaylist,canPublishCurrentExternalPlaylist,isExternalPlaylistPublished,externalPublishingId,externalPublicationBusy,externalPublicationStage,loadMoreExternalPlaylist,externalPageLoading,isExternalPlaylistFavorite,toggleExternalPlaylistFavorite,shareExternalPlaylist,shareExternalPlaylistById,sharePublishedPlaylist,savedExternalPlaylists,openSavedExternalPlaylist,externalHeader,externalPlaylistResolving,externalPlaylistResolveFailed,retryExternalPlaylist,externalSelection:publicSelection?.id===route.id?publicSelection?.external:undefined,saveProviderDraft,adminCheck,homePlaylists,publicationAdminScope,publicationSource,publishedList,publishedCollection,publishedTrackPages,searchPlaylists,openSearchPlaylist,saveSearchPlaylist,radioEnabled,changeRadioEnabled,radioVisited,noteRadioTrack,openRadioTrack,previousRadioTrack,lyricsReviewToken,lyricsReviewAccess,requestFeedbackAuth,authPromptCopy,confirmAuthPrompt,loadLyricsProposals,openSupport,changeAudioOutput,removeSearchHistory,togglePlaylistFavorite,reorderFavorites,reorderFavoritePlaylists,rememberPerformance,telegram,query,setQuery,generation,guestVisit,storage,outputMode,setOutputMode,languagePreference,chooseLanguage,language,original,release,route,stemCacheInfo,cacheBusy,cacheError,emptyCache,searchInput,setSearchHistory,searchHistory,favorites,setFavorites,history,playlists,setPlaylists,favoritePlaylists,setFavoritePlaylists,cache,lyricsSubscriptions,karaokeNotices,queueBusy,queueErrors,authRequired,setAuthRequired,verifiedRows,theme,setTheme,setName,font,setFont,autoScroll,setAutoScroll,profileEdit,setProfileEdit,logoutConfirm,setLogoutConfirm,proposalHistory,setProposalHistory,interfaceTemplate,chooseInterfaceTemplate,templatePickerOpen,setTemplatePickerOpen,displayName,diagnosticsEnabled,profileIdentity,canViewArchitecture,architectureAccessState,developerMode,setDeveloperMode,editProfile,landscapeBlocked,uiTextScale,setUiTextScale,brightPlayerBackground,setBrightPlayerBackground,rememberSongPlayback,setRememberSongPlayback,editingFavorites,setEditingFavorites,favoriteTab,setFavoriteTab,playlistMode,promotion,setPromotion,share,setShare,toast,lookupError,setLookupRetry,tabHistory,takeLaunch,managerPage,trackPage,grantedPracticeScope,shortcutAfterExit,catalog,artistTab,setArtistTab,artistPopular,remember,sharedTracks,listFailures,setListRetry,selected,confirmRowReady,orderPhases,karaokePending,karaokeReadyList,karaokeReady,watchKaraoke,dismissKaraoke,readReadyNotices,openReadyList,toggleLyricsSubscription,dismissLyricsNotification,navigate,findSong,back,selectTab,profileTap,hidePlaylists,notify,like,shareTrack,shareArtist,shareUrl,extendedNavigation,plainTracked,copyLink,sendLink,open,openArtist,queueFromRow,savedPlaylists,collection,sharePlaylist,artistReady,artistPortrait,searchArtists,edgeRoot,nativeBack,toTrack,appVersion,anyminusChannel,songPlaybackPersistenceEnabled:SONG_PLAYBACK_PERSISTENCE_ENABLED};
}
type ExternalPreviewTrack={id:string;title:string;artist:string;ready:boolean;coverUrl?:string;catalog:PlaylistCatalogTrack};
type ExternalFavorite={id:string;name:string};
const externalPlaylistId=(value:unknown):value is string=>typeof value==='string'&&/^ym-[1-9][0-9]{0,19}-[1-9][0-9]{0,19}$/.test(value);
export type AppViewModel=ReturnType<typeof useAppController>;
function AppContent(props:Parameters<typeof useAppController>[0]){
 const model=useAppController(props);
 const {interfaceTemplate,edgeRoot,theme,original,uiTextScale,anyminusChannel,language,landscapeBlocked,trackPage,telegram}=model;
 const TemplateRoot=InterfaceTemplateRoot;
 useInsertionEffect(()=>{activateInterfaceStyles(interfaceTemplate.id)},[interfaceTemplate.id]);
 const View=resolveInterfaceView(interfaceTemplate.id,appViews);
 return <InterfaceTemplateProvider value={interfaceTemplate.id}><HomeShortcutProvider mode={telegram.mode} refreshKey={trackPage?'track':'browse'}><TemplateRoot templateId={interfaceTemplate.id} ref={edgeRoot} className={'app '+theme+(original.track?' has-original-player':'')} data-theme={theme} data-text-scale={uiTextScale} data-channel={anyminusChannel} lang={language}>{landscapeBlocked&&<PortraitNotice/>}<OriginalAudio player={original}/><FeedbackAuthContext.Provider value={model.requestFeedbackAuth}><View {...model}/></FeedbackAuthContext.Provider></TemplateRoot></HomeShortcutProvider></InterfaceTemplateProvider>;
}
