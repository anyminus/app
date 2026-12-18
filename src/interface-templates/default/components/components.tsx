import {LiquidSurface,useLiquidGlassHost} from '../../liquid/LiquidSurface';
import {keepTitleWords} from '../../../titleTypography.mjs';
import {formatPerformanceTime} from '../../../performanceHistory.mjs';
import {getLanguage} from '../../../i18n.mjs';
import {t as trUi} from '../../../i18n.mjs';
import { Music2,ListMusic,UserRound,MicVocal,Share2,Heart,Play,Pause,ChevronRight,X } from 'lucide-react';
import {Fragment,useEffect,useRef,useState,type ReactNode} from 'react';
import {artistPath} from '../../../model.mjs';
import type { CSSProperties } from 'react';
import {coverFor,originalCoverFor,type ArtistCredit} from '../../../catalog';
export type Track={karaokeUnavailableReason?:'lyrics_generation_pending'|'lyrics_quality_review'|'lyrics_quality_blocked';externalLyricsEligible?:boolean;providerLyricsFormat?:'TEXT'|'LRC'|'NONE';lyricsFormat?:'TEXT'|'LRC'|'NONE'|null;id:string;title:string;artist:string;artistId:string;artistCredits?:ArtistCredit[];durationSeconds:number;ready:boolean;genre:string;color:string;artworkUrl?:string|null};
// A single viewport observer serves all cover tiles. No image request is made
// before intersection; each tile unregisters on visibility or unmount.
const visibleCovers=new Map<Element,()=>void>();
let coverObserver:IntersectionObserver|undefined;
function observeCover(el:Element,show:()=>void){
 if(typeof IntersectionObserver==='undefined'){show();return()=>{}}
 if(!coverObserver)coverObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){if(!entry.isIntersecting)continue;const reveal=visibleCovers.get(entry.target);visibleCovers.delete(entry.target);coverObserver?.unobserve(entry.target);reveal?.()}
 },{root:null,rootMargin:'0px',threshold:0});
 visibleCovers.set(el,show);coverObserver.observe(el);
 return()=>{visibleCovers.delete(el);coverObserver?.unobserve(el)};
}
// Public artwork is embedded as an ordinary image; reuse the browser HTTP cache.
export function LazyCover({src,title,fallback,onImageLoaded}:{src:string;title:string;fallback?:string|null;onImageLoaded?:(src:string)=>void}){
 const host=useRef<HTMLSpanElement>(null);
 const [visible,setVisible]=useState(false),[loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false),[usingFallback,setUsingFallback]=useState(false);
 const actual=usingFallback&&fallback?fallback:src;
 function failedImage(){if(!usingFallback&&fallback&&fallback!==src){setLoaded(false);setUsingFallback(true);}else setFailed(true);}
 useEffect(()=>{const el=host.current;if(el)return observeCover(el,()=>setVisible(true))},[]);
 return <span ref={host} className="cover-slot" data-cover-state={failed?'unavailable':loaded?'loaded':visible?'loading':'deferred'}>{visible&&!failed&&<img key={actual} src={actual} alt="" aria-hidden="true" loading="eager" decoding="async" draggable={false} referrerPolicy="no-referrer" data-am-public-artwork className={'cover-image'+(loaded?' loaded':'')} ref={img=>{if(img?.complete&&img.naturalWidth>0){setLoaded(true);onImageLoaded?.(img.currentSrc||img.src)}}} onLoad={e=>{setLoaded(true);onImageLoaded?.(e.currentTarget.currentSrc||e.currentTarget.src)}} onError={failedImage}/>}</span>;
}
// The same catalog profile hero is used by artist pages and external playlists.
export function CatalogProfileHero({title,eyebrow,summary,portrait,backdrop,artwork,kind='artist'}:{
 title:string;eyebrow:string;summary:ReactNode;portrait?:string|null;backdrop?:string|null;artwork?:ReactNode;kind?:'artist'|'playlist';
}){
 return <div className={'artist-hero artist-profile'+(kind==='playlist'?' playlist-profile':'')} style={{'--art':'#7961bd'} as CSSProperties}>
  {artwork??<>{backdrop&&<div className="playlist-profile-backdrop" aria-hidden="true"><LazyCover key={backdrop} src={backdrop} title={title}/></div>}
  <div className="artist-profile-art" aria-hidden="true">
   {kind==='artist'?<UserRound strokeWidth={1}/>:!backdrop&&<ListMusic strokeWidth={1}/>}
   {portrait&&<LazyCover key={portrait} src={portrait} title={title}/>}
  </div></>}
  <span className="eyebrow">{eyebrow}</span>
  <h1>{keepTitleWords(title)}</h1>
  <span className="artist-summary">{summary}</span>
 </div>;
}
export function Artwork({color,title,large=false,round=false,src,trackId,onImageLoaded}:{color:string;title:string;large?:boolean;round?:boolean;src?:string|null;trackId?:string;onImageLoaded?:(src:string)=>void}){return <div className={'artwork '+(large?'large ':'')+(round?'round':'')} style={{'--art':color} as CSSProperties} aria-label={title}><span className="art-ring"/><Music2 size={large?64:22} strokeWidth={1.4}/>{large&&<small>ANYMINUS / SESSION</small>}{(src||trackId)&&<LazyCover key={(src??'')+':'+(trackId??'')} src={(large&&trackId?originalCoverFor(trackId):null)??src??coverFor(trackId!)??''} title={title} fallback={trackId?(large?src??coverFor(trackId):coverFor(trackId)):null} onImageLoaded={onImageLoaded}/>}</div>}

type MixerProps={music:number;vocals:number;musicMuted:boolean;vocalsMuted:boolean;onMusic:(v:number)=>void;onVocals:(v:number)=>void;onToggleMusic:()=>void;onToggleVocals:()=>void};
export function Mixer({music,vocals,musicMuted,vocalsMuted,onMusic,onVocals,onToggleMusic,onToggleVocals}:MixerProps){const glass=useLiquidGlassHost();return <section className="mixer" aria-label={trUi("Микшер")} {...glass}><LiquidSurface material="clear"/><div className="mixer-title"><span>{trUi("МИКШЕР")}</span></div>{[{label:trUi('Музыка'),value:music,muted:musicMuted,change:onMusic,toggle:onToggleMusic,Icon:Music2},{label:trUi('Голос артиста'),value:vocals,muted:vocalsMuted,change:onVocals,toggle:onToggleVocals,Icon:MicVocal}].map(({label,value,muted,change,toggle,Icon})=><div className={'gain'+(muted?' muted':'')} key={label}><button type="button" className="gain-toggle" aria-label={trUi('Приглушить: ')+label} aria-pressed={muted} title={muted?trUi('Включить ')+label.toLowerCase():trUi('Выключить ')+label.toLowerCase()} onClick={toggle}><Icon size={20}/>{muted&&<span className="mute-slash" aria-hidden="true"/>}</button><div className="gain-control"><div className="gain-label"><span className="gain-help-label">{label}</span><output>{muted?'0%':value+'%'}</output></div><Slider aria-label={label} min="0" max="100" value={muted?0:value} disabled={muted} onChange={e=>{if(!muted)change(Number(e.target.value))}}/></div></div>)}</section>}
// Compatibility re-export: feature modules use the shared design-system primitive.
import {IconButton,Slider,TrackRowLayout} from './design-system';
export {IconButton} from './design-system';
export function KaraokeReadyStatus({format,className='',announce=false}:{format?:Track['lyricsFormat'];className?:string;announce?:boolean}){if(!format)return null;return <span className={'track-ready'+(format==='NONE'?' track-ready-missing':format==='LRC'?'':' track-ready-unverified')+(className?' '+className:'')} role={announce?'status':undefined}>{format==='TEXT'?trUi('Текст доступен'):format==='NONE'?trUi('Текст отсутствует'):format==='LRC'?trUi('Текст с таймкодами'):trUi('Формат текста уточняется')}</span>}
export function ProviderLyricsStatus({format,className='',stored=false,createLabel=false}:{format?:Track['providerLyricsFormat'];className?:string;showUnknown?:boolean;stored?:boolean;createLabel?:boolean}){if(!format)return null;return <span className={'track-ready'+(format==='NONE'?' track-ready-missing':'')+(className?' '+className:'')} title={stored?trUi("По сохранённому тексту"):trUi("По данным Яндекс Музыки")}>{format==='NONE'?trUi('Текст отсутствует'):createLabel?trUi('Создать караоке'):trUi('Текст доступен')}</span>}
export function TrackRow({track,onTrack,onArtist,onShare,liked,onLike,onOriginal,originalPlaying=false,onCreateKaraoke,creationEnabled=true,creationUnavailable=false,queueState,queueError,performedAt,number,onRemove,lyricsRequest=false,sourceReadiness,statusPending=false}:{track:Track;statusPending?:boolean;sourceReadiness?:boolean;performedAt?:string|null;number?:number;onRemove?:()=>void;lyricsRequest?:boolean;onCreateKaraoke?:()=>void;creationEnabled?:boolean;creationUnavailable?:boolean;queueState?:'sending'|'queued'|'processing'|'publishing';queueError?:string;onOriginal?:()=>void;originalPlaying?:boolean;showLyricsAvailability?:boolean;onTrack:()=>void;onArtist:(credit?:ArtistCredit,name?:string)=>void;onShare:()=>void;liked:boolean;onLike:()=>void}){return <TrackRowLayout artwork={<>{number!==undefined&&<span className="ready-list-number">{number}</span>}<button className={'cover-button'+(onOriginal?' original-cover-button':'')} onClick={onOriginal??onTrack} aria-label={onOriginal?(originalPlaying?trUi('Пауза оригинала: '):trUi('Слушать оригинал: '))+track.title:trUi('Открыть ')+track.title}><Artwork title={track.title} color={track.color} src={track.artworkUrl} trackId={track.id}/>{onOriginal&&<span className="original-cover-play">{originalPlaying?<Pause size={15} fill="currentColor"/>:<Play size={15} fill="currentColor"/>}</span>}</button></>} actions={onRemove?<IconButton liquidGlass={false} label={lyricsRequest?trUi('Отменить заявку'):trUi('Удалить уведомление: ')+track.title} onClick={onRemove}><X size={18}/></IconButton>:<><IconButton liquidGlass={false} label={liked?trUi('Убрать из любимого'):trUi('В любимое')} active={liked} onClick={onLike}><Heart size={19} fill={liked?'currentColor':'none'}/></IconButton><IconButton liquidGlass={false} label={trUi('Поделиться ')+track.title} onClick={onShare}><Share2 size={18}/></IconButton></>}><button className="track-title" onClick={onTrack}>{keepTitleWords(track.title)}</button><TrackArtistLinks artist={track.artist} credits={track.artistCredits} onArtist={onArtist}/>{performedAt!==undefined&&(performedAt?<time className="history-performed-at" dateTime={performedAt}>{formatPerformanceTime(performedAt,getLanguage())}</time>:<span className="history-performed-at">{trUi('Дата не сохранена')}</span>)}{lyricsRequest?<span className="metadata">{trUi('Заявка сохранена')}</span>:statusPending?null:sourceReadiness!==undefined?<span className={'track-ready track-source-status'+(sourceReadiness?' track-source-ready':'')}>{trUi(sourceReadiness?'Готово к караоке':'Караоке пока не готово')}</span>:track.ready?(track.lyricsFormat==="TEXT"||track.lyricsFormat==="NONE"?<span className={"track-database-status"+(track.lyricsFormat==="TEXT"?" database-unverified":" database-missing")}>{trUi(track.lyricsFormat==="TEXT"?"Текст доступен":"Караоке без текста")}</span>:null):queueState?<span className="track-ready track-queue-state" role="status">{trUi(queueState==='queued'?'Добавлено в очередь':queueState==='processing'?'Обработка дорожек':queueState==='publishing'?'Публикация караоке':'Запрос…')}</span>:(track.providerLyricsFormat!=='NONE'||track.externalLyricsEligible===true||!!track.karaokeUnavailableReason)&&onCreateKaraoke?<button type="button" className="track-ready track-queue-action" disabled={!creationEnabled} title={!creationEnabled?trUi(creationUnavailable?'Создание караоке временно недоступно. Попробуйте позже.':'Создание караоке временно приостановлено'):undefined} onClick={onCreateKaraoke}>{trUi(creationEnabled?'Создать караоке':creationUnavailable?'Временно недоступно':'Создание приостановлено')}</button>:<ProviderLyricsStatus format={track.providerLyricsFormat} createLabel/>}{!lyricsRequest&&!statusPending&&sourceReadiness===undefined&&!queueState&&track.karaokeUnavailableReason==='lyrics_generation_pending'&&<span className="track-database-status database-unverified" role="status">{trUi('Синхронизация текста')}</span>}{!lyricsRequest&&!statusPending&&!track.ready&&!queueState&&queueError&&<span className="track-queue-error" role="alert">{queueError}</span>}</TrackRowLayout>}
export {Play,Pause,ChevronRight};
export function ArtistLinks({artist,credits,onArtist,accent=false}:{artist:string;credits?:ArtistCredit[];onArtist:(credit?:ArtistCredit)=>void;accent?:boolean}){const cls='artist-link'+(accent?' accent':'');return credits?.length?<span className="artist-credits">{credits.map((a,i)=><span key={a.author_id}>{i>0?', ':''}<button className={cls} title={a.name} onClick={()=>onArtist(a)}>{keepTitleWords(a.name)}</button></span>)}</span>:<button className={cls} title={artist} onClick={()=>onArtist()}>{keepTitleWords(artist)}</button>}

// Use genuine inline text links in list rows. Native buttons are atomic inline
// boxes in Safari and can truncate individual names before the row wraps.
function TrackArtistLinks({artist,credits,onArtist}:{artist:string;credits?:ArtistCredit[];onArtist:(credit?:ArtistCredit,name?:string)=>void}){
 const names=credits?.length?credits.map(credit=>({name:credit.name,credit})):artist.split(',').map(name=>name.trim()).filter(Boolean).map(name=>({name,credit:undefined}));
 const link=(name:string,credit?:ArtistCredit)=><a className="track-artist-link" href={'#'+artistPath(name,credit?.author_id)} onClick={e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onArtist(credit,name)}}}>{keepTitleWords(name)}</a>;
 return <div className="track-artist-lines" title={names.map(a=>a.name).join(', ')}>{names.map(({name,credit},i)=><Fragment key={credit?.author_id??name+':'+i}>{i>0?', ':''}{link(name,credit)}</Fragment>)}</div>;
}
