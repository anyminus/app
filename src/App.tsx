import {PracticeDashboard} from './PracticeDashboard';
import {interfaceTemplates,readInterfaceTemplate,saveInterfaceTemplate} from './interface-templates';
import {useGuestVisit} from './useGuestVisit';
import {parsePractice,practiceKey,readPractice} from './localPractice.mjs';
import {HomeCatalogEnd} from './HomeCatalogEnd';
import {keepTitleWords} from './titleTypography.mjs';
import {appShareUrl,miniAppShareUrl,openSupportChat} from './miniAppLinks.mjs';
import {ShareLinkField} from './ShareLinkField';
import {parseShareNavigation,encodeSharePlaylist} from './share-navigation.mjs';
import {AppShareSheet,ShareInviteActions,SongSpotlightPreview,type SharePlacement} from './AppShareSheet';
const LazyRecordingPresetImport=lazy(()=>import('./RecordingPreset').then(m=>({default:m.RecordingPresetImport})));
import {AccountProfileStore,useProfileStorage,useProfileStored} from './profileStorage';
import {AccountProfileGate,AccountSyncStatus,useAccountProfileGate} from './AccountProfileGate';
import {t as trUi,languages,readLanguagePreference,setLanguagePreference,applyLanguage,getLanguage} from './i18n.mjs';
import {useEffect,useLayoutEffect,useRef,useState,useMemo,useCallback,lazy,Suspense} from 'react';
import {useEdgeBack} from './useEdgeBack';
import {useRouteScroll} from './useRouteScroll';
import {createTabHistory} from './tabHistory.mjs';
import {createBackPreviews} from './backPreview';
import {selectionHaptic} from './haptics';
import {LyricsProposalHistory} from './LyricsProposalHistory';
import {ProfilePrivacyNotice} from './ProfilePrivacyNotice';
import {ProfileHomeShortcut,HomeShortcutProvider,HomeShortcutOffer} from './HomeShortcut';
import {AppBrandIcon,SettingsGroup,NavigationBar,NavigationItem,Button,ScreenHeader,SearchField,Switch,Slider,SettingsRow,BottomSheet,LoadingState,ErrorState,EmptyState,Notice,Toast,ArtistCard,ArtistRail,TrackSkeleton,SettingsLink,ProfileSummary,PlaylistSummary,SettingsExternalLink,SettingsDisclosure,TextScaleSetting} from './design-system';
import {flushSync} from 'react-dom';
import {anyminusChannel} from '../package.json';
const appVersion=__ANYMINUS_VERSION__;
// Owner decision: temporarily disable per-song persistence for every profile.
// Keep the stored preference and the complete feature for later restoration.
const SONG_PLAYBACK_PERSISTENCE_ENABLED: boolean = false;
import {useReleaseNotice} from './useReleaseNotice';
import {ArrowLeft,AudioLines,Bell,RefreshCw,Send,LogOut,Check,ChevronRight,Copy,Heart,History,House,ListMusic,Moon,Search,Settings,Share2,Sun,UserRound,X,Network,Headset,FilePenLine,LayoutTemplate} from 'lucide-react';
import {parseRoute,matchesArtist,artistPath,formatTime,exactSearchArtists} from './model.mjs';
import {sharedTrackPath,validateSharedPlayback,validateSharedTime,type PlaybackSettings} from './sharedPlayback.mjs';
import {readSongPlayback} from './songPlayback.mjs';
import {LazyCover,Artwork,IconButton,TrackRow,type Track} from './components';
// The recorder and karaoke player are not part of the home startup path.
const loadLiveCatalog=()=>import('./LiveCatalog').then(m=>({default:m.LiveCatalog}));
const LiveCatalog=lazy(loadLiveCatalog);
import {normalizeJob,validPairId,providerLyricsHint,canRetryKaraoke,submitKaraoke} from './api.mjs';
import {RemoteAudio} from './RemoteAudio';
import {RouteDiagnosticsSettings} from './RouteDiagnostics';
import {cacheStats,clearStemCache} from './stemCache';
import {activateAudioOutputStorage,saveAudioOutputMode} from './audioOutputMode';
import {useOriginalPlayer,OriginalAudio,OriginalMiniPlayer} from './OriginalPlayer';
import {useGenerationControl} from './generationControl';
import {generationFailureDelay} from './generation-availability.mjs';
import {useCatalog,useArtistPopular,lookupTrack,recoverTrackMetadata,loadSavedTrackMetadata,isTrackId,coverFor,artistCoverFor,api,origin,mergedStoredLyricsFormat,type ArtistCredit,type LiveTrack} from './catalog';
import {moveItem} from './order.mjs';
import {normalizeSearchHistory,rememberSearch} from './searchHistory.mjs';
import {type LyricsSubscriptions} from './lyricsSubscriptions';
import {useKaraokeWatch,useKaraokeDeliveryAck,type KaraokeNotice,type KaraokeNotices} from './karaokeNotifications';
import {markReadyNoticesRead} from './karaokeNoticeRead.mjs';
import {readyAtIso,sortReadyInbox} from './readyInbox.mjs';
import {useTelegramAuth,miniPresentationState} from './telegramAuth';
import {ProfileIdentityEditor,useProfileIdentity} from './ProfileIdentityEditor';
import {useTelegramChrome} from './telegramChrome';
import {useTelegramBack} from './useTelegramBack';
import './miniPlaybackRecovery';
import {usePortraitOnly,PortraitNotice} from './portraitOnly';
import {normalizePerformanceHistory,appendPerformance,formatPerformanceTime,type PerformanceEntry} from './performanceHistory.mjs';
import {setAnalyticsTokenProvider} from './analytics';
import type {Playlist} from './PlaylistManager';
const LazySortableTrackList=lazy(()=>import('./SortableTrackList').then(m=>({default:m.SortableTrackList})));
const LazyPlaylistManager=lazy(()=>import('./PlaylistManager').then(m=>({default:m.PlaylistManager})));
function SortableTrackList(props:React.ComponentProps<typeof LazySortableTrackList>){return <Suspense fallback={<LoadingState>{trUi('Загрузка…')}</LoadingState>}><LazySortableTrackList {...props}/></Suspense>}
function PlaylistManager(props:React.ComponentProps<typeof LazyPlaylistManager>){return <Suspense fallback={<LoadingState>{trUi('Загрузка…')}</LoadingState>}><LazyPlaylistManager {...props}/></Suspense>}
import {registerProfileTap,toggleFavoritePlaylist,pruneFavoritePlaylists} from './playlists.mjs';
type Entity={type:'track'|'artist';id:string;authorId?:string;title:string;subtitle:string;color:string;artworkUrl?:string|null;playback?:PlaybackSettings;time?:number};
function ProfileAvatar({photoUrl,token}:{photoUrl?:string;token?:string}){
 const [failed,setFailed]=useState(false),[fallback,setFallback]=useState<string|undefined>();
 useEffect(()=>{setFailed(false);setFallback(undefined)},[photoUrl,token]);
 useEffect(()=>{
  if(!token||(photoUrl&&!failed))return;
  const c=new AbortController();let live=true;const timer=window.setTimeout(()=>c.abort(),10000);
  void api.profileAvatar(token,c.signal).then(result=>{if(live&&!c.signal.aborted&&typeof result?.photo==='string'&&result.photo.length<=175000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(result.photo))setFallback(result.photo)}).catch(()=>{}).finally(()=>clearTimeout(timer));
  return()=>{live=false;c.abort();clearTimeout(timer)};
 },[token,photoUrl,failed]);
 const source=!failed&&photoUrl?photoUrl:fallback;
 return <div className="avatar">{source?<img className="profile-avatar-photo" style={{animation:'anyminus-profile-fade 220ms ease-out'}} src={source} alt="" referrerPolicy="no-referrer" onError={()=>{if(source===fallback)setFallback(undefined);else setFailed(true)}}/>:<UserRound size={34}/>}</div>
}
function useStored<T>(key:string,initial:T){return useProfileStored(key,initial)}
// Public metadata cache is not account data; preserve the original in-session
// metadata-unavailable fallback while dropping stale placeholders on reload.
function useTrackCache(){const [value,set]=useState<Record<string,LiveTrack>>(()=>{try{const raw=JSON.parse(localStorage.getItem('anyminus:real-track-cache')||'{}');return Object.fromEntries(Object.entries(raw).filter(([,item])=>!(item as LiveTrack)?.metadataUnavailable)) as Record<string,LiveTrack>}catch{return {}}});useEffect(()=>{try{localStorage.setItem('anyminus:real-track-cache',JSON.stringify(value))}catch{}},[value]);return [value,set] as const}
const toTrack=(t:LiveTrack):Track=>({id:t.providerTrackId,title:t.title,artist:t.artist,artistId:t.artistCredits?.[0]?.author_id??t.artist,artistCredits:t.artistCredits,durationSeconds:(t.durationMs??0)/1000,ready:!!t.pairOperationId&&t.karaokeAvailable!==false,karaokeUnavailableReason:t.karaokeUnavailableReason,externalLyricsEligible:t.externalLyricsEligible,providerLyricsFormat:t.providerLyricsFormat,lyricsFormat:t.lyricsFormat,genre:'',color:'#7961bd',artworkUrl:coverFor(t.providerTrackId,t.coverUrl)});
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
function AppContent({telegram,query,setQuery,restoreNavigation}:{restoreNavigation:boolean;telegram:ReturnType<typeof useTelegramAuth>;query:string;setQuery:React.Dispatch<React.SetStateAction<string>>}){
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
 const history=normalizePerformanceHistory(rawHistory);
 const [lyricsSubscriptions,setLyricsSubscriptions]=useStored<LyricsSubscriptions>('lyrics-subscriptions',{});
 const [karaokeNotices,setKaraokeNotices]=useStored<KaraokeNotices>('karaoke-notifications',{});
 const queueLocks=useRef(new Set<string>());
 const [queueBusy,setQueueBusy]=useState<Record<string,boolean>>({});
 const [authRequired,setAuthRequired]=useState<string|null>(null);
 useEffect(()=>{if(telegram.session)setAuthRequired(null)},[telegram.session]);
 useEffect(()=>{if(!generation.enabled)setAuthRequired(old=>old&&isTrackId(old)?null:old)},[generation.enabled]);
 const [queueErrors,setQueueErrors]=useState<Record<string,string>>({});
 // A verified status may update only the current list snapshot, never a later
 // server response that says the pair is no longer ready.
 const verifiedRows=useRef(new WeakMap<LiveTrack,LiveTrack>());
 const visibleRows=useRef<LiveTrack[]>([]);
 const [theme,setTheme]=useStored<'dark'|'light'>('theme','dark'),[name,setName]=useStored('name','Гость'),[font,setFont]=useStored('font',32),[autoScroll,setAutoScroll]=useStored('autoscroll',true);
 const [profileEdit,setProfileEdit]=useState(false),[logoutConfirm,setLogoutConfirm]=useState(false),[proposalHistory,setProposalHistory]=useState(false);
 const [interfaceTemplate,setInterfaceTemplate]=useState(readInterfaceTemplate);
 const [templatePickerOpen,setTemplatePickerOpen]=useState(false);
 const TemplateRoot=interfaceTemplate.Root;
 const displayName=typeof name==='string'&&name.trim()&&name!=='Гость'?name:telegram.session?.name??trUi('Гость');
 const diagnosticsEnabled=new URLSearchParams(location.search).get('diagnostics')==='1';
 const profileIdentity=useProfileIdentity(telegram.getToken(),route.page==='profile'&&!profileEdit);
 const architectureToken=route.page==='profile'?telegram.getToken():null;
 const [architectureAdminToken,setArchitectureAdminToken]=useState<string|null>(null);
 useEffect(()=>{
  setArchitectureAdminToken(null);
  if(!architectureToken)return;
  const controller=new AbortController();
  const timer=window.setTimeout(()=>controller.abort(),8000);
  void api.recordingStoryAccess(architectureToken,controller.signal).then(value=>{
   if(!controller.signal.aborted&&value?.admin===true)setArchitectureAdminToken(architectureToken);
  }).catch(()=>{}).finally(()=>clearTimeout(timer));
  return()=>{clearTimeout(timer);controller.abort()};
 },[architectureToken]);
 const canViewArchitecture=!!architectureToken&&!!telegram.session&&telegram.session.expires>Date.now()&&architectureAdminToken===architectureToken;
 // The existing server-confirmed role gates all experimental interface controls.
 useEffect(()=>{if(!canViewArchitecture)setTemplatePickerOpen(false)},[canViewArchitecture]);

 function editProfile(){setProfileEdit(true)}
 useTelegramChrome(telegram.mode,theme);
 const landscapeBlocked=usePortraitOnly(telegram.mode);
 const [uiTextScale,setUiTextScale]=useProfileStored<number>('ui-text-scale',100,v=>[100,125,150,200].includes(v)?v:100);
 const [brightPlayerBackground,setBrightPlayerBackground]=useStored('bright-player-background',true);
 const [storedRememberSongPlayback,setRememberSongPlayback]=useStored('remember-song-playback',true);
 const rememberSongPlayback=SONG_PLAYBACK_PERSISTENCE_ENABLED&&storedRememberSongPlayback;
 const [editingFavorites,setEditingFavorites]=useState(false),[favoriteTab,setFavoriteTab]=useState<'songs'|'playlists'>('songs'),[playlistMode,setPlaylistMode]=useState(()=>{try{return sessionStorage.getItem('anyminus:playlist-mode')==='1'}catch{return false}});
 const [includePlayback,setIncludePlayback]=useState(false);const [includeTime,setIncludeTime]=useState(false);
 const [promotion,setPromotion]=useState<{placement:SharePlacement;trackId?:string;file?:File;navigation?:string}|null>(null);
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
 visibleRows.current=[...catalog.items,...artistPopular.items];
 const remember=useCallback((items:LiveTrack[])=>setCache(old=>{let changed=false;const next={...old};for(const t of items){if(!isTrackId(t.providerTrackId))continue;const prev=next[t.providerTrackId];const val={...t,...(!t.readyObserved?{karaokeAvailable:t.karaokeAvailable??prev?.karaokeAvailable,karaokeUnavailableReason:t.karaokeUnavailableReason??prev?.karaokeUnavailableReason,qualityEditorRevisionId:t.qualityEditorRevisionId??prev?.qualityEditorRevisionId,externalLyricsEligible:t.externalLyricsEligible??prev?.externalLyricsEligible}:{}),providerLyricsFormat:t.providerLyricsFormat??prev?.providerLyricsFormat,lyricsFormat:mergedStoredLyricsFormat(t,prev),artistCredits:t.artistCredits?.length?t.artistCredits:prev?.artistCredits,coverUrl:t.coverUrl!==undefined?t.coverUrl:prev?.coverUrl,durationMs:t.durationMs??prev?.durationMs??null,pairOperationId:t.readyObserved?t.pairOperationId:t.pairOperationId||prev?.pairOperationId||null};if(t.metadataUnavailable&&prev&&!prev.metadataUnavailable){val.title=prev.title;val.artist=prev.artist;val.metadataUnavailable=false}if(!prev||JSON.stringify(prev)!==JSON.stringify(val)){next[t.providerTrackId]=val;changed=true}}return changed?next:old}),[setCache]);
 useEffect(()=>{if(catalog.items.length)remember(catalog.items)},[catalog.items,remember]);
 useEffect(()=>{if(artistPopular.name!==null&&artistPopular.items.length)remember(artistPopular.items)},[artistPopular.name,artistPopular.items,remember]);
 useEffect(()=>{setFavoritePlaylists(old=>pruneFavoritePlaylists(old,playlists))},[playlists,setFavoritePlaylists]);
 useEffect(()=>{if(route.page!=='favorites')setEditingFavorites(false);if(managerPage&&!playlistMode)location.hash='#/profile'},[route.page,managerPage,playlistMode]);
 useEffect(()=>{const handler=()=>{if(tabHistory.current.current!==location.hash)tabHistory.current.markCurrentDetail(!!edgeRoot.current?.querySelector('.ds-song-detail'));tabHistory.current.sync(location.hash);const next=parseRoute(location.hash);if(pendingLaunch.current&&(next.page!=='track'||next.id!==pendingLaunch.current.id))clearLaunch();setRoute(next);setShare(null);setPromotion(null)};window.addEventListener('hashchange',handler);return()=>window.removeEventListener('hashchange',handler)},[]);
 const cacheRef=useRef(cache);cacheRef.current=cache;
 const sharedSelection=route.page==='shared-playlist'?parseShareNavigation(route.id):null;
 const sharedTracks=sharedSelection?.kind==='playlist'?sharedSelection.trackIds??[]:[];
 const listMetadataKey=route.page==='shared-playlist'?sharedTracks.join(','):route.page==='favorites'?favorites.join(','):route.page==='history'?[...new Set(history.map(entry=>entry.trackId))].join(','):(route.page==='playlist'||route.page==='collection')?(playlists.find(p=>p.id===route.id)?.trackIds??[]).join(','):'';
 const [listFailures,setListFailures]=useState<Set<string>>(()=>new Set()),[listRetry,setListRetry]=useState(0);
 useEffect(()=>{
  setListFailures(new Set());if(!listMetadataKey)return;
  const c=new AbortController();
  const ids=[...new Set(listMetadataKey.split(','))].filter(isTrackId);
  const known=(id:string)=>!!cacheRef.current[id]&&!cacheRef.current[id].metadataUnavailable;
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
 const confirmRowReady=useCallback((track:LiveTrack)=>{for(const item of visibleRows.current)if(item.providerTrackId===track.providerTrackId)verifiedRows.current.set(item,{...item,karaokeAvailable:track.karaokeAvailable,karaokeUnavailableReason:track.karaokeUnavailableReason,qualityEditorRevisionId:track.qualityEditorRevisionId,externalLyricsEligible:track.externalLyricsEligible,pairOperationId:track.pairOperationId,lyricsFormat:track.lyricsFormat,readyObserved:true});remember([track])},[remember]);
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
 function navigate(page:string,id='',authorId?:string){const next=page==='artist'?'#'+artistPath(id,authorId):'#/'+page+(id?'/'+encodeURIComponent(id):'');if(location.hash!==next){saveRouteScroll();backPreviews.current.capture(edgeRoot.current,location.hash||'#/home');clearLaunch();if(page==='track'&&isTrackId(id)&&(!original.active.current||!!cache[id]?.pairOperationId)){let audio:RemoteAudio|null=new RemoteAudio();try{audio.prepare()}catch{audio.dispose();audio=null}pendingLaunch.current={id,audio}}tabHistory.current.markCurrentDetail(!!edgeRoot.current?.querySelector('.ds-song-detail'));tabHistory.current.push(next);location.hash=next}setShare(null)}
 // Mount and focus the real input within the trusted click, before iOS loses user activation.
 function findSong(){flushSync(()=>{navigate('search');setRoute(parseRoute(location.hash))});focusSearch()}
 // The track route hosts both the player and the ordinary song details. A
 // player exit (including its initial loading state) skips consecutive players.
 function playerExit(){return ['track','player','prepare'].includes(parseRoute(location.hash).page)&&!edgeRoot.current?.querySelector('.ds-song-detail')}
 function back(){saveRouteScroll();clearLaunch();tabHistory.current.sync(location.hash);const next=playerExit()?tabHistory.current.backFromPlayer():tabHistory.current.back();if(location.hash!==next){selectionHaptic(telegram.mode==='mini');location.hash=next}}
 function selectTab(page:string){const before=location.hash;saveRouteScroll();const next=tabHistory.current.select(page);if(next!==before){backPreviews.current.capture(edgeRoot.current,before||'#/home');clearLaunch();selectionHaptic(telegram.mode==='mini');if(next==='#/search'){flushSync(()=>{location.hash=next;setRoute(parseRoute(next));setShare(null)});focusSearch()}else{location.hash=next;setShare(null)}}else if(page==='search')focusSearch()}
 function profileTap(fromTab=false){if(!playlistMode){const next=registerProfileTap(profileTaps.current,Date.now());profileTaps.current=next;if(next.count===5){setPlaylistMode(true);try{sessionStorage.setItem('anyminus:playlist-mode','1')}catch{}profileTaps.current={count:0,startedAt:0}}}if(fromTab)selectTab('profile');else navigate('profile')}
 function hidePlaylists(){setPlaylistMode(false);profileTaps.current={count:0,startedAt:0};try{sessionStorage.removeItem('anyminus:playlist-mode')}catch{}navigate('profile')}
 function notify(message:string){setToast(message);clearTimeout(toastTimer.current);toastTimer.current=window.setTimeout(()=>setToast(''),2300)}
 function like(id:string){setFavorites(old=>old.includes(id)?old.filter(x=>x!==id):[id,...old])}
 function shareTrack(t:Track,settings?:PlaybackSettings,time?:number){setIncludePlayback(false);setIncludeTime(false);const playback=validateSharedPlayback(settings??readSongPlayback(t.id,rememberSongPlayback,null,storage));setShare({type:'track',id:t.id,title:t.title,subtitle:t.artist,color:t.color,artworkUrl:t.artworkUrl,playback:playback??undefined,time:validateSharedTime(time)??undefined})}
 function shareArtist(artist:string){setIncludePlayback(false);setIncludeTime(false);setShare({type:'artist',id:artist,authorId:route.author_id??artistPopular.artistId??undefined,title:artist,subtitle:trUi('Артист'),color:'#7961bd'})}
 function directLinkFor(e:Entity){const path=e.type==='artist'?artistPath(e.id,e.authorId):sharedTrackPath(e.id,includePlayback?e.playback:null,includeTime?e.time:null);const allowed=appShareUrl(path,telegram.mode,location.href);return e.type==='track'&&allowed?miniAppShareUrl(path):allowed}
 function linkFor(e:Entity){return directLinkFor(e)}
 const shareUrl=share?linkFor(share):null;
 const directShareUrl=share?directLinkFor(share):null;
 const shareNavigation=directShareUrl&&telegram.mode==='mini'?new URL(directShareUrl).searchParams.get('startapp'):null;
 const extendedNavigation=parseShareNavigation(shareNavigation)?shareNavigation:null;
 const plainTracked=share?.type==='track'&&!includePlayback&&!includeTime;
 async function copyLink(){if(!share)return;const url=linkFor(share);if(!url){notify(trUi('Не удалось подготовить ссылку.'));return}try{await navigator.clipboard.writeText(url);setShare(null);notify(trUi('Ссылка скопирована'))}catch{notify(trUi('Не удалось скопировать. Выделите ссылку вручную.'))}}
 async function sendLink(){if(!share)return;const url=linkFor(share);if(!url){notify(trUi('Не удалось подготовить ссылку.'));return}if(!navigator.share){await copyLink();return}try{await navigator.share({title:share.title,text:share.subtitle,url});setShare(null)}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))await copyLink()}}
 function open(t:LiveTrack){remember([t]);navigate('track',t.providerTrackId)}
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
  if(!generation.enabled||!api||!isTrackId(id)||t.pairOperationId||queueLocks.current.has(id)||karaokeNotices[id]?.state==='waiting')return;
  if(!t.providerLyricsFormat||t.providerLyricsFormat==='NONE'){open(t);return}
  if(!telegram.getToken()){setAuthRequired(id);return}
  queueLocks.current.add(id);setQueueBusy(old=>({...old,[id]:true}));setQueueErrors(old=>({...old,[id]:''}));
  const signal=AbortSignal.timeout(25000);
  try{
   const telegramToken=telegram.getToken();if(!telegramToken)throw Error(trUi('Войдите через Telegram снова'));const token=telegramToken;
   let next=normalizeJob(await api.status(id,token,signal));
   let track=t;
   if(next.state==='none'||canRetryKaraoke(next)){
    if(!track.durationMs&&!(next.state==='failed'&&next.jobId)){const meta=await api.metadata(id,token,signal);if(meta?.providerTrackId!==id)throw Error(trUi('Некорректные метаданные песни'));const hint=providerLyricsHint(meta);if(hint==='NONE'){open({...track,providerLyricsFormat:'NONE',externalLyricsEligible:false});return}track={...track,durationMs:meta.durationMs,title:meta.title,artist:meta.artist,providerLyricsFormat:hint??track.providerLyricsFormat,externalLyricsEligible:meta.externalLyricsEligible===true};}
    if(telegramToken!==null&&telegram.getToken()!==token)throw Error(trUi('Войдите через Telegram снова'));
    if(track.providerLyricsFormat==='NONE'){open({...track,externalLyricsEligible:false});return}
    next=await submitKaraoke(api,next,track,token,signal);
   }
   if(next.state==='queued'||next.state==='running'){watchKaraoke(track);return}
   if(next.state==='ready'&&validPairId(next.pairOperationId)){const readyTrack={...track,karaokeAvailable:next.karaokeAvailable,karaokeUnavailableReason:next.karaokeUnavailableReason,qualityEditorRevisionId:next.qualityEditorRevisionId,externalLyricsEligible:next.externalLyricsEligible,pairOperationId:next.pairOperationId,lyricsFormat:next.lyricsFormat,readyObserved:true};confirmRowReady(readyTrack);if(next.karaokeAvailable===false||next.lyricsFormat==='TEXT'||next.lyricsFormat===null||(track.providerLyricsFormat==='TEXT'&&next.lyricsFormat!=='LRC'))watchKaraoke(readyTrack);return}
   throw Error(trUi('Не удалось добавить в очередь. Попробуйте ещё раз.'));
  }catch(e){
   const delay=generationFailureDelay(e);if(delay){generation.deferCreation(delay);return}
   if(e instanceof Error&&'apiCode' in e&&e.apiCode==='karaoke_generation_paused'){generation.invalidate();setQueueErrors(old=>({...old,[id]:trUi('Создание караоке временно приостановлено')}));return}
   if(e instanceof Error&&'status' in e&&e.status===401){api.invalidateAuth();if(!telegram.getToken())setAuthRequired(id);else setQueueErrors(old=>({...old,[id]:trUi('Не удалось добавить в очередь. Попробуйте ещё раз.')}));return}
   if(e instanceof Error&&'apiCode' in e&&['external_lyrics_not_found','external_lyrics_beta_disabled','external_lyrics_unavailable','lyrics_preflight_unavailable'].includes(String(e.apiCode))){setQueueErrors(old=>({...old,[id]:trUi(e.apiCode==='external_lyrics_not_found'||e.apiCode==='external_lyrics_beta_disabled'?'Создание караоке для этой песни пока недоступно.':'Не удалось проверить возможность создания караоке. Попробуйте ещё раз.')}));return}
   setQueueErrors(old=>({...old,[id]:e instanceof Error&&e.message===trUi('Текст отсутствует')?e.message:trUi('Не удалось добавить в очередь. Попробуйте ещё раз.')+(e instanceof Error&&'apiCode' in e&&typeof e.apiCode==='string'?' ('+e.apiCode+')':'')}));
  }finally{queueLocks.current.delete(id);setQueueBusy(old=>{const next={...old};delete next[id];return next})}
 }
 function row(t:LiveTrack,entryKey?:string,performedAt?:string|null,inbox?:{number:number;remove:()=>void}){t=verifiedRows.current.get(t)??t;const prior=cache[t.providerTrackId];const known=prior?.pairOperationId;const displayed={...t,...(!t.readyObserved?{karaokeAvailable:t.karaokeAvailable??prior?.karaokeAvailable,karaokeUnavailableReason:t.karaokeUnavailableReason??prior?.karaokeUnavailableReason,qualityEditorRevisionId:t.qualityEditorRevisionId??prior?.qualityEditorRevisionId,externalLyricsEligible:t.externalLyricsEligible??prior?.externalLyricsEligible}:{}),pairOperationId:t.readyObserved?t.pairOperationId:t.pairOperationId??known??null,providerLyricsFormat:t.providerLyricsFormat??prior?.providerLyricsFormat,lyricsFormat:mergedStoredLyricsFormat(t,prior)};const track=toTrack(displayed);return <TrackRow key={entryKey??track.id} track={track} performedAt={performedAt} number={inbox?.number} onRemove={inbox?.remove} queueState={queueBusy[track.id]?'sending':karaokeNotices[track.id]?.state==='waiting'?(orderPhases[track.id]==='processing'?'processing':orderPhases[track.id]==='publishing'?'publishing':'queued'):undefined} queueError={queueErrors[track.id]} creationEnabled={generation.enabled} creationUnavailable={generation.unavailable} onCreateKaraoke={()=>void queueFromRow(displayed)} showLyricsAvailability={route.page==='search'||(route.page==='artist'&&artistTab==='popular')} liked={favorites.includes(track.id)} onTrack={()=>open(displayed)} onOriginal={!track.ready?()=>{remember([t]);original.toggle(t)}:undefined} originalPlaying={original.track?.providerTrackId===track.id&&(original.playing||original.waiting)} onArtist={(credit,name)=>void openArtist(displayed,credit,name)} onShare={()=>shareTrack(track)} onLike={()=>{remember([t]);like(track.id)}}/>}
 function missingRow(id:string,key=id,performedAt?:string|null){return <div key={key} className="history-fallback">{listFailures.has(id)?<><p className="metadata" role="status">{trUi('Метаданные песни недоступны')}</p><Button variant="secondary" onClick={()=>setListRetry(v=>v+1)}>{trUi('Повторить')}</Button>{cache[id]?.pairOperationId&&<Button variant="secondary" onClick={()=>navigate('track',id)}>{trUi('Открыть песню')}</Button>}</>:<TrackSkeleton label={trUi('Загрузка песни…')} count={1}/>}{performedAt!==undefined&&(performedAt?<time className="history-performed-at" dateTime={performedAt}>{formatPerformanceTime(performedAt,language)}</time>:<span className="history-performed-at">{trUi('Дата не сохранена')}</span>)}</div>}
 function rows(ids:string[]){return ids.map(id=>cache[id]&&!cache[id].metadataUnavailable?row(cache[id]):missingRow(id))}
 const savedPlaylists=favoritePlaylists.flatMap(id=>playlists.filter(p=>p.id===id)),collection=playlists.find(p=>p.id===route.id);
 function sharePlaylist(ids:string[]){const navigation=encodeSharePlaylist(ids);if(!navigation){notify(trUi('Подборка слишком длинная или пуста. Поделитесь меньшим списком песен.'));return}setPromotion({placement:'playlist',navigation})}
 function playlistHeart(p:Playlist){const liked=favoritePlaylists.includes(p.id);return <IconButton className="playlist-heart" label={(liked?trUi('Убрать плейлист из любимого: '):trUi('Добавить плейлист в любимое: '))+p.name} active={liked} onClick={()=>setFavoritePlaylists(old=>toggleFavoritePlaylist(old,p.id))}><Heart size={20} fill={liked?'currentColor':'none'}/></IconButton>}
 function playlistRow(p:Playlist){return <article key={p.id} className="playlist-list-row"><button className="playlist-open" onClick={()=>navigate('collection',p.id)}><div className="playlist-cover"><ListMusic/></div><div><strong>{p.name}</strong><span className="metadata">{p.trackIds.length}{trUi(" треков")}</span></div><ChevronRight size={18}/></button>{playlistHeart(p)}</article>}
 const header=(label:string,primary=false)=>nativeBack&&!primary?null:<ScreenHeader title={label} primary={primary} leading={nativeBack?undefined:<IconButton label={trUi("Назад")} onClick={back}><ArrowLeft/></IconButton>}/>;
 const section=(title:string,children:React.ReactNode)=><section className="section"><div className="section-header"><h2>{title}</h2></div>{children}</section>;

 const navs=[{page:'home',label:trUi('Главная'),Icon:House},{page:'search',label:trUi('Поиск'),Icon:Search},{page:'favorites',label:trUi('Любимое'),Icon:Heart},...(playlistMode?[{page:'playlists',label:trUi('Плейлисты'),Icon:ListMusic}]:[]),{page:'profile',label:trUi('Профиль'),Icon:UserRound}];
 const artistReady=route.page==='artist'?catalog.items.filter(t=>t.pairOperationId&&t.karaokeAvailable!==false&&(route.author_id?t.artistCredits?.some(a=>a.author_id===route.author_id):matchesArtist(t.artist,route.id))):[];
 const artistPortraitIds=[...new Set(artistReady.flatMap(t=>(t.artistCredits??[]).filter(a=>matchesArtist(a.name,route.id)).map(a=>a.author_id)))];
 const artistPortraitId=route.author_id??artistPopular.artistId??(artistPortraitIds.length===1?artistPortraitIds[0]:null);
 const artistPortrait=artistPortraitId?artistCoverFor(artistPortraitId):null;
 function catalogRows(items:LiveTrack[]){return <>{items.map(track=>row(track))}{catalog.loading&&(items.length?<LoadingState>{trUi("Загрузка…")}</LoadingState>:<TrackSkeleton label={trUi("Загрузка…")}/>)}{catalog.error&&<><ErrorState>{trUi(catalog.error)}</ErrorState><Button variant="secondary" onClick={catalog.retry}>{trUi("Повторить запрос")}</Button></>}{!catalog.error&&!catalog.loading&&!items.length&&<EmptyState compact>{route.page==='artist'?(trUi('Готовых караоке исполнителя пока нет')):route.page==='search'&&query.trim().length<2?trUi('Введите минимум 2 символа'):trUi('Песни не найдены')}</EmptyState>}{(route.page==='home'||route.page==='live')&&catalog.cursor?<HomeCatalogEnd onReach={!catalog.loading&&!catalog.paging&&!catalog.warmup&&!catalog.error?catalog.more:undefined}/>:route.page!=='artist'&&catalog.cursor&&<Button variant="secondary" disabled={catalog.loading} onClick={catalog.more}>{trUi("Загрузить ещё")}</Button>}</>}
 const edgeRoot=useRef<HTMLDivElement>(null);
 const searchArtists=route.page==='search'&&!catalog.loading&&!catalog.error?exactSearchArtists(query,catalog.items,catalog.artists):[];
 const scrollKey=JSON.stringify([route.page==='live'?'home':route.page,route.id,route.author_id??'',route.page==='search'?query.trim():'',route.page==='artist'?artistTab:'',route.page==='favorites'?favoriteTab:'']);
 const saveRouteScroll=useRouteScroll(edgeRoot,scrollKey,!trackPage);
 const nativeBack=useTelegramBack(telegram.mode,!['home','live','search','favorites','profile','playlists'].includes(route.page),location.hash,()=>{
  const root=edgeRoot.current;if(!root||landscapeBlocked)return;
  // Dismiss existing modal controls before navigating to another route.
  const sheet=Array.from(root.querySelectorAll<HTMLElement>('.ds-bottom-sheet')).at(-1);
  if(sheet){sheet.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));return}
  const dialog=Array.from(root.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1);
  if(dialog){dialog.dispatchEvent(new Event('cancel',{bubbles:true,cancelable:true}));return}
  // Preserve local recordings and permission/capture/export work.
  if(root.querySelector('[data-video-back-protected="true"]')){notify(trUi('Сначала завершите запись и закройте окно результата.'));return}
  back();
 });
 const edgeEnabled=!landscapeBlocked&&!['home','live','search','favorites','profile'].includes(route.page);
 useEdgeBack(edgeRoot,edgeEnabled,back,route.page+':'+route.id,app=>playerExit()?null:backPreviews.current.show(app,tabHistory.current.peek()));
 return <HomeShortcutProvider mode={telegram.mode} refreshKey={trackPage?'track':'browse'}><TemplateRoot ref={edgeRoot} className={'app '+theme+(original.track?' has-original-player':'')} data-theme={theme} data-text-scale={uiTextScale} data-channel={anyminusChannel} lang={language}>{landscapeBlocked&&<PortraitNotice/>}<OriginalAudio player={original}/><main className="content">
 {(route.page==='home'||route.page==='live')&&<><header className="brand-header"><div className="logo"><AppBrandIcon size={28}/> ANYMINUS<span>.</span><small className="app-version" aria-label={trUi('Версия приложения ')+appVersion}>v{appVersion}</small>{anyminusChannel==='experimental'&&<small className="experimental-label" aria-label="Experimental build" title="Experimental build">EXP</small>}</div><div className="ds-profile-actions"><IconButton label={trUi('Поделиться приложением')} onClick={()=>setPromotion({placement:'home'})}><Share2/></IconButton><IconButton label={trUi("Профиль")} onClick={()=>profileTap()}><UserRound/></IconButton></div></header><div className="eyebrow">{trUi("ТВОЯ МУЗЫКА. ТВОЙ ГОЛОС.")}</div><h1 className="home-title">{trUi("Что споём сегодня?")}</h1><Button variant="secondary" onClick={findSong}><Search size={20}/>{trUi("Найти песню")}</Button>{playlists.length>0&&section(trUi('Подборки'),playlists.map(playlistRow))}{section(trUi('Готовые караоке'),catalogRows(catalog.items.filter(t=>!!t.pairOperationId&&t.karaokeAvailable!==false)))}</>}
 {route.page==='search'&&<><h1>{trUi("Поиск")}</h1><SearchField inputRef={searchInput} label={trUi("Поиск песни")} placeholder={trUi("Название песни или артист")} value={query} onChange={setQuery} onClear={()=>setQuery('')} clearLabel={trUi("Очистить")}/>{query.trim().length<2&&searchHistory.length>0?<section className="search-history" aria-label={trUi('История поиска')}><div className="section-header"><h2>{trUi('История поиска')}</h2><button type="button" className="text-button" aria-label={trUi('Очистить историю поиска')} onClick={()=>setSearchHistory([])}>{trUi('Очистить')}</button></div><ul>{searchHistory.map(value=><li key={value.toLowerCase()}><button type="button" className="search-history-query" onClick={()=>setQuery(value)}><History size={18} aria-hidden="true"/><span>{value}</span></button><IconButton className="search-history-remove" label={trUi('Удалить запрос: ')+value} onClick={()=>setSearchHistory(old=>normalizeSearchHistory(old).filter(q=>q.toLowerCase()!==value.toLowerCase()))}><X size={17}/></IconButton></li>)}</ul></section>:<>{searchArtists.length>0&&<ArtistRail key={query.trim()} label={trUi("Артисты")}>{searchArtists.map(artist=><ArtistCard key={artist.author_id??artist.name} variant="compact" label={trUi('Открыть артиста: ')+artist.name} name={artist.name} subtitle={trUi("Артист")} onClick={()=>navigate('artist',artist.name,artist.author_id)} portrait={artist.author_id&&artistCoverFor(artist.author_id)?<LazyCover key={artist.author_id} src={artistCoverFor(artist.author_id)!} title={artist.name}/>:undefined}/>)}</ArtistRail>}<section className="search-track-list">{catalogRows(catalog.items)}</section></>}</>}
 {trackPage&&(selected?<Suspense fallback={<LoadingState>{trUi('Загрузка песни…')}</LoadingState>}><LiveCatalog key={sharedTrackPath(selected.providerTrackId,route.settings,route.time)} creationEnabled={generation.enabled} creationUnavailable={generation.unavailable} onCreationPaused={generation.invalidate} onCreationUnavailable={generation.deferCreation} initialPlayback={route.settings} initialTime={route.time} track={selected} onOriginal={()=>original.toggle(selected)} originalPlaying={original.track?.providerTrackId===selected.providerTrackId&&(original.playing||original.waiting)} originalActive={!!original.track} onKaraokeStart={original.close} recordingAccountToken={telegram.session?.token??null} practiceScope={grantedPracticeScope} telegramAuthorized={!!telegram.session} telegramBusy={telegram.busy} telegramMode={telegram.mode} telegramError={trUi(telegram.error)} getTelegramToken={telegram.getToken} onTelegramLogin={()=>void telegram.login(selected.providerTrackId)} onTelegramLogout={telegram.logout} lyricsSubscribed={!!lyricsSubscriptions[selected.providerTrackId]} onToggleLyricsSubscription={()=>toggleLyricsSubscription(selected)} onOpenLyricsRequests={()=>navigate('lyrics-notifications')} onProviderLyricsResolved={format=>remember([{...selected,providerLyricsFormat:format}])} onLyricsAvailable={(format,pair)=>{if(format)confirmRowReady({...selected,pairOperationId:pair,lyricsFormat:format,readyObserved:true})}} takeLaunch={takeLaunch} onNotReady={()=>confirmRowReady({...selected,pairOperationId:null,lyricsFormat:undefined,readyObserved:true})} onReadinessObserved={confirmRowReady} onKaraokeRequested={watchKaraoke} onReady={(pair,format)=>{dismissKaraoke(selected.providerTrackId);confirmRowReady({...selected,karaokeAvailable:true,karaokeUnavailableReason:undefined,pairOperationId:pair,readyObserved:true,lyricsFormat:format!==undefined?format:(pair===selected.pairOperationId?selected.lyricsFormat:undefined)})}} onBack={back} nativeBack={nativeBack} liked={favorites.includes(selected.providerTrackId)} onLike={()=>like(selected.providerTrackId)} onShare={(settings,time)=>shareTrack(toTrack(selected),settings,time)} onShareAfterSong={()=>setPromotion({placement:'song_end',trackId:selected.providerTrackId})} onShareAfterVideo={file=>setPromotion({placement:'video_result',trackId:selected.providerTrackId,file})} onArtist={credit=>void openArtist(selected,credit)} onSearch={()=>{setQuery('');findSong()}} onPlayed={()=>{const startedAt=new Date().toISOString();setHistory(old=>appendPerformance(old,selected.providerTrackId,startedAt))}} font={font} autoScroll={autoScroll} brightBackground={brightPlayerBackground} onToggleBrightBackground={()=>setBrightPlayerBackground(v=>!v)} rememberSongPlayback={rememberSongPlayback}/></Suspense>:<>{header(isTrackId(route.id)?'':trUi('Песня'),!isTrackId(route.id))}{isTrackId(route.id)?<section className="track-lookup-card" aria-label={trUi('Информация о песне')} aria-busy={!lookupError}>{lookupError?<><Artwork title={trUi('Песня')} color="#7961bd" large/><div className="detail-title"><div><h1>{trUi('Песня')}</h1><p className="metadata">ID: {route.id}</p></div></div><p className="metadata" role="alert">{trUi(lookupError)}</p><Button variant="secondary" onClick={()=>setLookupRetry(v=>v+1)}><RefreshCw size={18}/>{trUi("Повторить")}</Button><Button variant="secondary" onClick={()=>{setQuery('');navigate('search')}}><Search size={18}/>{trUi('Перейти в глобальный поиск')}</Button></>:<LoadingState>{trUi('Загрузка песни…')}</LoadingState>}</section>:<p role="alert">{trUi('Песня не найдена')}</p>}</>)}
 {route.page==='artist'&&<>{header(trUi('Артист'))}
 <div className="artist-hero artist-profile" style={{'--art':'#7961bd'} as React.CSSProperties}><div className="artist-profile-art" aria-hidden="true"><UserRound strokeWidth={1}/>{artistPortrait&&<LazyCover key={artistPortrait} src={artistPortrait} title={route.id}/>}</div><span className="eyebrow">{trUi("АРТИСТ · ANYMINUS")}</span><h1>{keepTitleWords(route.id)}</h1><span className="artist-summary">{artistReady.length?artistReady.length+trUi(' готовых караоке')+(catalog.loading?trUi(' · загружаем остальные…'):catalog.error?trUi(' · список неполный'):''):catalog.loading?trUi('Ищем готовые караоке…'):trUi('Песни и караоке')}</span></div>
 <div className="artist-profile-actions"><Button variant="primary" disabled={!artistReady.length} onClick={()=>artistReady[0]&&open(artistReady[0])}><AudioLines size={20}/>{trUi("Спеть")}</Button><Button variant="secondary" onClick={()=>shareArtist(route.id)}><Share2 size={20}/>{trUi("Поделиться артистом")}</Button></div>
 <div className="chips artist-tabs" aria-label={trUi("Разделы артиста")}>{([{id:'popular',name:trUi('Популярные песни')},{id:'ready',name:trUi('Готовые караоке')}] as const).map(t=><button key={t.id} aria-pressed={artistTab===t.id} className={artistTab===t.id?'selected':''} onClick={()=>setArtistTab(t.id)}>{t.name}</button>)}</div>
 {artistTab==='ready'?<section className="section">{catalogRows(artistReady)}</section>:<section className="section">
 {artistPopular.items.map(track=>row(track))}
 {artistPopular.loading&&(artistPopular.items.length?<LoadingState>{trUi("Загружаем популярные песни…")}</LoadingState>:<TrackSkeleton label={trUi("Загружаем популярные песни…")}/>)}
 {artistPopular.error&&<><ErrorState>{trUi(artistPopular.error)}</ErrorState><Button variant="secondary" onClick={artistPopular.retry}>{trUi("Повторить запрос")}</Button></>}
 {artistPopular.cursor&&!artistPopular.error&&<Button variant="secondary" disabled={artistPopular.loading} onClick={artistPopular.more}>{artistPopular.loading?trUi('Загрузка…'):trUi('Загрузить ещё')}</Button>}
  {!artistPopular.loading&&!artistPopular.error&&!artistPopular.items.length&&<p className="metadata">{trUi("Популярные песни не найдены.")}</p>}
 </section>}
 </>}
 {route.page==='collection'&&<>{header(trUi('Подборка'))}<PlaylistSummary title={collection?.name||trUi('Плейлист не найден')} subtitle={collection?collection.trackIds.length+trUi(" треков"):undefined} icon={<ListMusic size={40}/>} action={collection?<div className="ds-profile-actions">{playlistHeart(collection)}<IconButton label={trUi('Поделиться подборкой')} disabled={!collection.trackIds.length} onClick={()=>sharePlaylist(collection.trackIds)}><Share2 size={20}/></IconButton></div>:undefined}/>{rows(collection?.trackIds??[])}{!collection?.trackIds.length&&<p className="metadata">{trUi("В подборке пока нет песен.")}</p>}</>}
 {route.page==='shared-playlist'&&<>{header(trUi('Подборка'))}<PlaylistSummary title={trUi('Общая подборка')} subtitle={sharedTracks.length+trUi(' треков')} icon={<ListMusic size={40}/>} action={sharedTracks.length?<IconButton label={trUi('Поделиться подборкой')} onClick={()=>sharePlaylist(sharedTracks)}><Share2 size={20}/></IconButton>:undefined}/>{sharedTracks.length?rows(sharedTracks):<p className="metadata">{trUi('Подборка недоступна.')}</p>}</>}
 {route.page==='favorites'&&<><div className="section-header"><h1>{trUi("Любимое")}</h1>{(favoriteTab==='songs'?favorites.length:savedPlaylists.length)>0&&<button className="text-button" onClick={()=>setEditingFavorites(v=>!v)}>{editingFavorites?trUi('Готово'):trUi('Редактировать')}</button>}</div><div className="chips favorites-tabs"><button type="button" aria-pressed={favoriteTab==='songs'} className={favoriteTab==='songs'?'selected':''} onClick={()=>{setFavoriteTab('songs');setEditingFavorites(false)}}>{trUi("Песни · ")}{favorites.length}</button><button type="button" aria-pressed={favoriteTab==='playlists'} className={favoriteTab==='playlists'?'selected':''} onClick={()=>{setFavoriteTab('playlists');setEditingFavorites(false)}}>{trUi("Плейлисты · ")}{savedPlaylists.length}</button></div>{favoriteTab==='songs'?favorites.length?editingFavorites?<SortableTrackList ids={favorites} itemLabel={id=>cache[id]&&!cache[id].metadataUnavailable?cache[id].title:trUi('Песня')} renderItem={id=>rows([id])} onMove={(from,to)=>setFavorites(old=>moveItem(old,from,to))}/>:rows(favorites):<EmptyState icon={<Heart aria-hidden="true"/>} title={trUi("Твои любимые песни")} action={<Button variant="primary" onClick={()=>navigate('search')}>{trUi("Найти песни")}</Button>}/>:savedPlaylists.length?editingFavorites?<SortableTrackList ids={savedPlaylists.map(p=>p.id)} itemLabel={id=>playlists.find(p=>p.id===id)?.name??id} label={trUi("Изменение порядка плейлистов")} renderItem={id=>{const p=playlists.find(p=>p.id===id);return p?playlistRow(p):null}} onMove={(from,to)=>setFavoritePlaylists(old=>moveItem(old,from,to))}/>:savedPlaylists.map(playlistRow):<EmptyState icon={<ListMusic aria-hidden="true"/>} title={trUi("Любимые плейлисты")} action={<Button variant="primary" onClick={()=>navigate('home')}>{trUi("Найти плейлисты")}</Button>}/>}</>}
 {managerPage&&playlistMode&&<PlaylistManager key={route.page+':'+route.id} tracks={Object.values(cache).filter(t=>!t.metadataUnavailable).map(toTrack)} renderMissing={id=>missingRow(id)} remember={remember} playlists={playlists} setPlaylists={setPlaylists} playlistId={route.page==='playlist'?route.id:null} nativeBack={nativeBack} navigate={navigate} onHide={hidePlaylists} notify={notify}/>}
 {route.page==='profile'&&<section className="ds-profile"><div className="ds-profile-heading"><h1>{trUi("Профиль")}</h1><div className="ds-profile-actions"><IconButton label={trUi("Настройки")} onClick={()=>navigate('settings')}><Settings size={22}/></IconButton>{telegram.session&&<IconButton label={trUi("Выйти из аккаунта")} onClick={()=>setLogoutConfirm(true)}><LogOut size={22}/></IconButton>}</div></div><ProfileSummary avatar={<ProfileAvatar key={telegram.session?.token??'guest'} photoUrl={profileIdentity.value?.avatar??telegram.session?.photoUrl} token={telegram.session?.token}/>} name={telegram.session?displayName:trUi('Гость')} username={telegram.session?profileIdentity.value?.username:null} statusVisuallyHidden={!!telegram.session} editAction={telegram.session?{label:trUi('Редактировать профиль'),onClick:editProfile,disabled:profileIdentity.pending}:undefined} status={telegram.session?trUi('Telegram · вход подтверждён'):telegram.busy?trUi('Проверяем вход Telegram…'):trUi('Гостевой режим · на этом устройстве')} stats={[{label:trUi("Любимое"),actionLabel:trUi('Открыть любимое'),value:favorites.length+savedPlaylists.length,icon:<Heart size={18}/>,onClick:()=>{setEditingFavorites(false);setFavoriteTab('songs');navigate('favorites')}},{label:trUi("Спето"),actionLabel:trUi('Открыть спетые песни'),value:history.length,icon:<History size={18}/>,onClick:()=>navigate('history')}]}>{telegram.session?<>{profileIdentity.error&&<p className="metadata" role="status">{trUi('Не удалось загрузить фото и username')} <button type="button" className="text-button" onClick={()=>void profileIdentity.refresh()}>{trUi('Повторить')}</button></p>}<AccountSyncStatus/></>:<div className="telegram-login-panel">{telegram.mode==='browser'?<><button className="telegram-login" disabled={telegram.busy} onClick={()=>void telegram.login()}><Send size={20}/>{telegram.busy?trUi('Вход…'):trUi('Войти через Telegram')}</button><p className="metadata">{trUi("Для создания караоке войдите через Telegram.")}</p></>:<><p className="metadata" role="status">{trUi(telegram.busy||telegram.mode==='checking'?'Проверяем вход Telegram…':'Автоматический вход через Telegram')}</p>{telegram.mode==='mini'&&!telegram.busy&&<Button variant="secondary" onClick={()=>void telegram.login()}>{trUi(telegram.needsFreshLaunch?'Открыть мини-приложение заново':'Повторить')}</Button>}</>}{telegram.error&&<ErrorState>{telegram.error}</ErrorState>}<AccountSyncStatus/></div>}</ProfileSummary><PracticeDashboard scope={grantedPracticeScope}/><div className="ds-profile-menu"><SettingsLink icon={<Share2 size={20}/>} label={trUi('Поделиться приложением')} onClick={()=>setPromotion({placement:'profile'})}/>{karaokePending.length>0&&<SettingsLink icon={<Bell size={20}/>} label={trUi('Мои заказы')} count={karaokePending.length} onClick={()=>navigate('karaoke-notifications')}/>}{karaokeReadyList.length>0&&<SettingsLink icon={<Bell size={20}/>} label={trUi('Новые караоке')} count={karaokeReadyList.length} onClick={openReadyList}/>}<SettingsLink icon={<Bell size={20}/>} label={trUi('Заявки на тексты')} count={Object.keys(lyricsSubscriptions).length} onClick={()=>navigate('lyrics-notifications')}/>{telegram.session&&<SettingsLink icon={<FilePenLine size={20}/>} label={trUi('Мои исправления текстов')} onClick={()=>setProposalHistory(true)}/>}<ProfileHomeShortcut mode={telegram.mode}/><ProfilePrivacyNotice guestVisit={guestVisit} getToken={telegram.getToken} onSupport={()=>{if(telegram.session&&telegram.getToken())openSupportChat(telegram.mode);else setAuthRequired("support")}}/><SettingsLink icon={<Headset size={20}/>} label={trUi("Написать в поддержку")} onClick={()=>{if(telegram.session&&telegram.getToken())openSupportChat(telegram.mode);else setAuthRequired("support")}}/>{canViewArchitecture&&<SettingsLink icon={<LayoutTemplate size={20}/>} label={trUi('Шаблоны интерфейса')} value={interfaceTemplate.id} onClick={()=>setTemplatePickerOpen(true)}/>}</div>{canViewArchitecture&&<SettingsExternalLink icon={<Network size={20}/>} label={trUi("Архитектура проекта")} href="https://anyminus.github.io/app/architecture/" telegramMode={telegram.mode}/>}<p className="metadata ds-version">ANYMINUS {appVersion}</p></section>}
 {route.page==='karaoke-ready'&&<>{header(trUi('Новые караоке'),true)}<div className="ds-notification-list ready-song-list">{karaokeReadyList.length?sortReadyInbox(karaokeReadyList).map((s,i)=>row(s.track,s.track.providerTrackId,readyAtIso(s.readyAt),{number:karaokeReadyList.length-i,remove:()=>dismissKaraoke(s.track.providerTrackId)})):<EmptyState icon={<Bell aria-hidden="true"/>}>{trUi('Пока пусто.')}</EmptyState>}</div></>}
 {route.page==='karaoke-notifications'&&<>{header(trUi('Мои заказы'),true)}<div className="ds-notification-list">{karaokePending.length?karaokePending.map(s=><article className="lyric-notice-row" key={s.track.providerTrackId}><Bell size={18}/><div><button className="track-title" onClick={()=>open(s.track)}>{keepTitleWords(s.track.title)}</button><p className="metadata" role="status">{orderPhases[s.track.providerTrackId]==='processing'?trUi('Обработка дорожек'):orderPhases[s.track.providerTrackId]==='publishing'?trUi('Публикация караоке'):orderPhases[s.track.providerTrackId]&&orderPhases[s.track.providerTrackId]!=='queued'?trUi('Аудио готово')+' · '+trUi(orderPhases[s.track.providerTrackId]==='lyrics_failed'?'Не удалось подготовить текст':orderPhases[s.track.providerTrackId]==='lyrics_review'?'Текст на проверке':orderPhases[s.track.providerTrackId]==='lyrics_pending'?'Проверяем готовность текста…':'Текст пока не готов'):s.state==='failed'?trUi('Не удалось подтвердить готовность'):trUi('Ожидает начала обработки')}</p></div><IconButton label={trUi('Удалить уведомление: ')+s.track.title} onClick={()=>dismissKaraoke(s.track.providerTrackId)}><X size={18}/></IconButton></article>):<EmptyState icon={<Bell aria-hidden="true"/>}>{trUi('Пока пусто.')}</EmptyState>}</div></>}
 {route.page==='lyrics-notifications'&&<>{header(trUi('Заявки на тексты'),true)}<div className="ds-notification-list">{Object.keys(lyricsSubscriptions).length?Object.values(lyricsSubscriptions).map(s=><article className="lyric-notice-row" key={s.track.providerTrackId}><Bell size={18}/><div><button className="track-title" onClick={()=>open(s.track)}>{keepTitleWords(s.track.title)}</button><p className="metadata">{trUi('Заявка сохранена')}</p></div><IconButton label={trUi("Отменить заявку")} onClick={()=>dismissLyricsNotification(s.track.providerTrackId)}><X size={18}/></IconButton></article>):<EmptyState icon={<Bell aria-hidden="true"/>}>{trUi('Пока пусто.')}</EmptyState>}</div></>}
 {route.page==='history'&&<>{header(trUi('Недавно пели'),true)}{history.map(({trackId:id,startedAt},index)=>{const key='history:'+id+':'+(history.length-index);return cache[id]&&!cache[id].metadataUnavailable?row(cache[id],key,startedAt):missingRow(id,key,startedAt??null)})}{!history.length&&<p className="metadata">{trUi("Пока пусто.")}</p>}</>}
  {route.page==='settings'&&<section className="ds-profile ds-app-settings">{header(trUi('Настройки'),true)}<SettingsGroup title={trUi("Оформление")}><SettingsRow className="language-setting"><span>{trUi("Язык приложения")}</span><select aria-label={trUi("Язык приложения")} value={languagePreference} onChange={e=>chooseLanguage(e.target.value)}><option value="auto">{trUi("Как в телефоне")}</option>{languages.map(l=><option key={l.code} value={l.code}>{l.name}</option>)}</select></SettingsRow><SettingsRow><span>{trUi("Яркий фон в плеере")}</span><Switch checked={brightPlayerBackground} onChange={e=>setBrightPlayerBackground(e.target.checked)}/></SettingsRow><SettingsLink icon={theme==='dark'?<Sun size={20}/>:<Moon size={20}/>} label={trUi("Сменить тему")} value={theme==='dark'?trUi('Тёмная'):trUi('Светлая')} onClick={()=>setTheme(theme==='dark'?'light':'dark')}/><TextScaleSetting value={uiTextScale} onChange={setUiTextScale} label={trUi('Размер текста интерфейса')}/></SettingsGroup><SettingsGroup title={trUi("Текст песни")}><SettingsRow>{trUi("Размер текста ")}<output>{font}px</output><Slider aria-label={trUi("Размер текста")} min="24" max="40" value={font} onChange={e=>setFont(+e.target.value)}/></SettingsRow><SettingsRow>{trUi("Автопрокрутка")}<Switch checked={autoScroll} onChange={e=>setAutoScroll(e.target.checked)}/></SettingsRow>{SONG_PLAYBACK_PERSISTENCE_ENABLED&&<SettingsRow><span>{trUi("Сохранять настройки воспроизведения караоке")}</span><Switch checked={rememberSongPlayback} onChange={e=>setRememberSongPlayback(e.target.checked)}/></SettingsRow>}</SettingsGroup><SettingsDisclosure title={trUi("Хранилище")} className="ds-storage-disclosure" group="storage"><section className="stem-cache-settings" aria-label={trUi("Кеш аудиодорожек")}><div className="setting-row"><span>{trUi("Кеш аудиодорожек")}</span>{stemCacheInfo&&<strong>{(stemCacheInfo.bytes/1000000).toFixed(1)} / {stemCacheInfo.limit/1000000} {trUi("МБ")}</strong>}</div>{stemCacheInfo&&stemCacheInfo.limit>0&&<progress className="ds-cache-progress" aria-label={trUi("Кеш аудиодорожек")} max={stemCacheInfo.limit} value={Math.min(stemCacheInfo.limit,Math.max(0,stemCacheInfo.bytes))}/>}<p className="metadata">{trUi("Дорожки хранятся до заполнения кеша. Старые удаляются автоматически.")}</p>{stemCacheInfo&&<p className="metadata">{trUi("Сохранено дорожек:")} {stemCacheInfo.complete} / {stemCacheInfo.count}</p>}{stemCacheInfo&&(!stemCacheInfo.available||stemCacheInfo.limit===0)&&<p role="status" className="metadata">{trUi("Локальный кеш недоступен. Дорожки будут загружаться из сети.")}</p>}<Button variant="secondary" disabled={cacheBusy||!stemCacheInfo?.count} onClick={()=>void emptyCache()}>{trUi("Очистить кеш")}</Button>{cacheError&&<p role="alert" className="metadata">{trUi("Не удалось очистить кеш.")}</p>}</section></SettingsDisclosure>{diagnosticsEnabled&&<SettingsGroup title={trUi("Звук и воспроизведение")}><section className="audio-output-settings" aria-label={trUi("Режим аудиовыхода")}><SettingsRow className="language-setting"><span>{trUi("Режим аудиовыхода")}</span><select aria-label={trUi("Режим аудиовыхода")} value={outputMode} onChange={e=>setOutputMode(saveAudioOutputMode(e.target.value,storage))}><option value="auto">{trUi("Автоматический")}</option><option value="standard">{trUi("Стандартный")}</option><option value="carplay-native-close">{trUi("CarPlay — высокое качество")}</option></select></SettingsRow><p className="metadata">{trUi(outputMode==='auto'?"При признаках CarPlay или сбоя аудиовыхода автоматически включает качественный музыкальный режим.":outputMode==='standard'?"Обычный вывод без смены типа буфера.":"Стерео PCM через системный плеер без работающего AudioContext. Настройка только на этом устройстве.")}</p><p className="metadata">{trUi("Применяется при следующем открытии караоке.")}</p><RouteDiagnosticsSettings/></section></SettingsGroup>}{!nativeBack&&<Button variant="primary" onClick={back}>{trUi("Готово")}</Button>}</section>}
 </main><OriginalMiniPlayer player={original} onOpen={open} liked={!!original.track&&favorites.includes(original.track.providerTrackId)} onLike={t=>{remember([t]);like(t.providerTrackId)}}/><NavigationBar activeIndex={navs.findIndex(({page})=>tabHistory.current.active===page)} count={navs.length} aria-label={trUi("Навигация")}>{navs.map(({page,label,Icon})=><NavigationItem key={page} active={tabHistory.current.active===page} label={label} icon={<Icon size={20}/>} onClick={()=>page==='profile'?profileTap(true):selectTab(page)}/>)}</NavigationBar>
  {share&&<BottomSheet onClose={()=>setShare(null)} label={share.type==='track'?trUi('Поделиться песней'):trUi('Поделиться артистом')}><div className="sheet-title"><h2>{share.type==='track'?trUi('Поделиться песней'):trUi('Поделиться артистом')}</h2><IconButton label={trUi("Закрыть")} onClick={()=>setShare(null)}><X/></IconButton></div>{share.type==='track'?<SongSpotlightPreview song={{title:share.title,artist:share.subtitle,color:share.color,artworkUrl:share.artworkUrl}} trackId={share.id} time={includeTime?share.time:null}/>:<div className="share-preview"><Artwork color={share.color} title={share.title} round src={share.artworkUrl}/><div><strong>{keepTitleWords(share.title)}</strong><p className="metadata">{keepTitleWords(share.subtitle)}</p></div></div>}{share.type==='track'&&share.playback&&<label className="share-playback-option"><Switch checked={includePlayback} onChange={e=>setIncludePlayback(e.target.checked)}/><span><strong>{trUi("Передать настройки воспроизведения")}</strong><small>{includePlayback?trUi('Музыка ')+(share.playback.musicMuted?0:share.playback.music)+trUi('% · Голос ')+(share.playback.vocalsMuted?0:share.playback.vocals)+trUi('% · Тональность ')+(share.playback.pitch>0?'+':'')+share.playback.pitch+' · '+share.playback.speed.toFixed(1)+'×':trUi('Громкость аудиодорожек, тональность и скорость')}</small></span></label>}{share.type==='track'&&share.time!==undefined&&<label className="share-playback-option"><Switch checked={includeTime} onChange={e=>setIncludeTime(e.target.checked)}/><span><strong>{trUi("Передать таймкод песни")}</strong><small>{trUi("Начать воспроизведение с ")}{formatTime(share.time)}</small></span></label>}{(plainTracked||extendedNavigation)&&telegram.mode==='mini'&&telegram.getToken()?<ShareInviteActions key={share.id+':'+(extendedNavigation??'plain')} placement={share.type==='artist'?'artist':extendedNavigation?'track_settings':'track'} trackId={share.type==='track'?share.id:null} navigation={extendedNavigation} locale={language} token={telegram.getToken()} mode={telegram.mode} notify={notify} onDone={()=>setShare(null)}/>:<><ShareLinkField url={shareUrl} label={trUi("Ссылка для отправки")}/><Button variant="secondary" disabled={!shareUrl} onClick={()=>void copyLink()}><Copy size={20}/>{trUi("Копировать ссылку")}</Button><Button variant="primary" disabled={!shareUrl} onClick={()=>void sendLink()}><Share2 size={20}/>{trUi("Отправить…")}</Button></>}</BottomSheet>}
  {promotion&&<AppShareSheet key={promotion.placement+':'+(promotion.trackId??'')} placement={promotion.placement} trackId={promotion.trackId} song={promotion.trackId&&cache[promotion.trackId]?toTrack(cache[promotion.trackId]):undefined} file={promotion.file} navigation={promotion.navigation} locale={language} token={telegram.getToken()} mode={telegram.mode} notify={notify} onClose={()=>setPromotion(null)}/>}

 {(release.version||karaokeReady.length>0)&&<div className="global-notices">
 {release.version&&<Notice key={release.version} kind="release" dismiss={{label:trUi("Позже"),onDismiss:release.dismiss}} label={trUi("Уведомление об обновлении")} icon={<RefreshCw size={20} aria-hidden="true"/>}><div className="release-notice-copy"><p role="status">{trUi("Доступна новая версия v")}{release.version}</p>{release.highlights.some(item=>language==='ru'||trUi(item)!==item)?<div className="release-highlights" aria-label={trUi("Что нового")}>{release.highlights.filter(item=>language==='ru'||trUi(item)!==item).map((item,i)=><span key={i}>{trUi(item)}</span>)}</div>:<span>{trUi("Обновите страницу, чтобы получить улучшения.")}</span>}<button type="button" className="release-reload" onClick={release.reload}>{trUi("Обновить страницу")}</button></div></Notice>}
 {karaokeReady.length>0&&<Notice key={karaokeReady[0].track.providerTrackId} kind="karaoke-ready" dismiss={{label:trUi("Закрыть уведомление о караоке"),onDismiss:()=>readReadyNotices([karaokeReady[0]])}} label={trUi("Уведомление о готовом караоке")} icon={<Bell size={22} aria-hidden="true"/>}><div className="karaoke-notice-copy"><button type="button" className="karaoke-notice-label karaoke-notice-list-link" aria-label={trUi('Все новые караоке')} onClick={openReadyList}><span>{trUi("Караоке в базе")}{karaokeReady.length>1?trUi(' · ещё ')+(karaokeReady.length-1):''}</span><ChevronRight size={14} aria-hidden="true"/></button><button className="karaoke-notice-link" onClick={()=>{const n=karaokeReady[0];readReadyNotices([n]);open(n.track)}}><strong>{keepTitleWords(karaokeReady[0].track.title)}</strong><span>{keepTitleWords(karaokeReady[0].track.artist)}</span><span className="karaoke-notice-action">{trUi("Открыть караоке ")}<ChevronRight size={14}/></span></button></div></Notice>}</div>}
 {route.page==='profile'&&proposalHistory&&telegram.session&&<LyricsProposalHistory key={telegram.session.token} getToken={telegram.getToken} load={(before,id,token,signal)=>api.lyricsQualityMyProposals(before,id,token,signal)} onClose={()=>setProposalHistory(false)} onTrack={id=>{setProposalHistory(false);navigate('track',id)}} trackTitle={id=>cache[id]?.title??id}/>}
 {route.page==='profile'&&profileEdit&&telegram.session&&<ProfileIdentityEditor name={displayName} identity={profileIdentity.value} onClose={()=>setProfileEdit(false)} onSave={async(clean,patch)=>{if(Object.keys(patch).length)await profileIdentity.save(patch);if(clean!==null)setName(clean)}}/>}
 {canViewArchitecture&&templatePickerOpen&&!landscapeBlocked&&<BottomSheet label={trUi('Шаблоны интерфейса')} onClose={()=>setTemplatePickerOpen(false)}><h2>{trUi('Шаблоны интерфейса')}</h2>{interfaceTemplates.map(template=><Button key={template.id} variant={interfaceTemplate.id===template.id?'primary':'secondary'} aria-pressed={interfaceTemplate.id===template.id} onClick={()=>{if(!canViewArchitecture)return;setInterfaceTemplate(template);saveInterfaceTemplate(template.id);setTemplatePickerOpen(false)}}>{template.label}{interfaceTemplate.id===template.id&&<Check size={18} aria-hidden="true"/>}</Button>)}<Button variant="secondary" onClick={()=>setTemplatePickerOpen(false)}>{trUi('Закрыть')}</Button></BottomSheet>}
 {route.page==='profile'&&logoutConfirm&&telegram.session&&<BottomSheet label={trUi('Выйти из аккаунта')} onClose={()=>setLogoutConfirm(false)}><h2>{trUi('Выйти из аккаунта')}</h2><p>{trUi('Выйти из текущего аккаунта?')}</p><Button variant="secondary" className="ds-sign-out" onClick={()=>{setLogoutConfirm(false);setProposalHistory(false);telegram.logout()}}>{trUi('Выйти')}</Button><Button variant="primary" onClick={()=>setLogoutConfirm(false)}>{trUi('Отмена')}</Button></BottomSheet>}
 {authRequired&&<BottomSheet onClose={()=>setAuthRequired(null)} label={trUi('Необходима авторизация')}><div className="sheet-title"><h2>{trUi('Необходима авторизация')}</h2><IconButton label={trUi('Закрыть')} onClick={()=>setAuthRequired(null)}><X/></IconButton></div><p>{trUi(authRequired==='support'?'Для обращения в поддержку войдите через Telegram.':authRequired.startsWith('lyrics:')?'Для подачи заявки на текст войдите через Telegram.':'Для создания караоке войдите через Telegram.')}</p><Button variant="primary" disabled={telegram.busy||telegram.mode==='checking'} onClick={()=>void telegram.login(authRequired==='support'?undefined:authRequired.startsWith('lyrics:')?authRequired.slice(7):authRequired)}>{telegram.busy?trUi('Вход…'):telegram.mode==='mini'?trUi(telegram.needsFreshLaunch?'Открыть мини-приложение заново':'Повторить'):trUi('Войти через Telegram')}</Button>{telegram.error&&<ErrorState>{telegram.error}</ErrorState>}<Button variant="secondary" onClick={()=>{setAuthRequired(null);navigate('profile')}}>{trUi('Перейти в профиль')}</Button><Button variant="secondary" onClick={()=>setAuthRequired(null)}>{trUi('Отмена')}</Button></BottomSheet>}
 {location.hash.startsWith('#/recording-preset?')&&<Suspense fallback={null}><LazyRecordingPresetImport token={telegram.session?.token??null} ready={telegram.mode!=='checking'&&!telegram.busy} onApplied={()=>notify('Настройки звука применены')}/></Suspense>}
 {shortcutAfterExit&&!trackPage&&!landscapeBlocked&&!promotion&&!share&&!authRequired&&!profileEdit&&!logoutConfirm&&!proposalHistory&&!templatePickerOpen&&<HomeShortcutOffer mode={telegram.mode} presentation="sheet"/>}
 {toast&&<Toast>{trUi(toast)}</Toast>}</TemplateRoot></HomeShortcutProvider>
}
