import {Clock3,Copy,Share2,X} from 'lucide-react';
import {useRef} from 'react';
import {AppBrandIcon,BottomSheet,Button,IconButton} from './components/design-system';
import {Artwork} from './components/components';
import {CollectionCardCover} from '../../PublishedPlaylists';
import {ShareLinkField} from './components/ShareLinkField';
import {t as trUi} from '../../i18n.mjs';
import {parseShareNavigation} from '../../share-navigation.mjs';
import {ShareInviteActions,type ShareInviteActionsViewModel,type ShareInviteProps,type SongPreview} from '../../AppShareSheet';
export function renderDefaultShareInviteActions(model:ShareInviteActionsViewModel){
 const {busy,url,prepared,failed,setRetry,sending,copy,send,file,videoLink,shareVideoLink,storyAvailable,story,surface,nativeCollectionCard,collectionCard}=model;
 return <>
  {busy&&!nativeCollectionCard?<p className="metadata" role="status">{trUi('Готовим ссылку для приглашения…')}</p>:<>
   <ShareLinkField url={url} label={trUi('Ссылка для отправки')}/>
   {busy&&nativeCollectionCard&&<p className="metadata" role="status">{trUi('Готовим карточку подборки…')}</p>}
   {prepared?<p className="metadata">{trUi('Код приглашения в ссылке позволяет учесть, кто пригласил пользователя.')}</p>:<p className="metadata" role="status">{trUi('Обычная ссылка без статистики приглашений.')}</p>}
   {nativeCollectionCard&&failed&&<p className="metadata" role="status">{trUi('Не удалось подготовить карточку подборки.')}</p>}
   {collectionCard&&!nativeCollectionCard&&<p className="metadata">{trUi('Доступна отправка только ссылки.')}</p>}
   {failed&&!nativeCollectionCard&&<Button variant="secondary" onClick={()=>setRetry(x=>x+1)}>{trUi('Повторить')}</Button>}
  </>}
  <Button variant="secondary" disabled={(busy&&!nativeCollectionCard)||!url||sending} onClick={copy}><Copy size={20}/>{trUi('Копировать ссылку')}</Button>
  <Button variant="primary" busy={sending} disabled={busy||!url||sending} onClick={send}><Share2 size={20}/>{trUi(surface==='mini'?(nativeCollectionCard&&failed?'Отправить ссылку в Telegram':'Отправить в Telegram'):'Отправить…')}</Button>
  {file&&!busy&&(videoLink?<Button variant="secondary" disabled={sending} onClick={shareVideoLink}><Share2 size={20}/>{trUi('Поделиться видео со ссылкой')}</Button>:<p className="metadata">{trUi('Скопируйте ссылку и прикрепите видео отдельно.')}</p>)}
  {storyAvailable&&<Button variant="secondary" disabled={busy||!url||sending} onClick={story}><Share2 size={20}/>{trUi('Поделиться рекламной историей')}</Button>}
 </>;
}

/** Spotlight: reuse the approved brand mark, canonical track artwork and accessible share controls. */
export function SongSpotlightPreview({song,trackId,time}:{song:SongPreview;trackId?:string|null;time?:number|null}){
 const start=typeof time==='number'&&Number.isInteger(time)&&time>=0&&time<=900?Math.floor(time/60)+':'+String(time%60).padStart(2,'0'):null;
 return <div className="song-spotlight" data-share-template="spotlight">
  <div className="song-spotlight-brand"><AppBrandIcon size={34}/><span>AnyMinus Karaoke</span><small aria-hidden="true">YOUR VOICE</small></div>
  <div className="song-spotlight-cover"><Artwork color={song.color} title={song.title} src={song.artworkUrl} trackId={trackId??undefined}/></div>
  <div className="song-spotlight-info"><strong>{song.title}</strong><p>{song.artist}</p>{start!==null&&<span className="song-spotlight-time"><Clock3 size={14} aria-hidden="true"/>{trUi('Начать воспроизведение с')} {start}</span>}</div>
 </div>;
}
/** A separate invitation action: never uploads or attaches the recording. */
export function VideoResultInvite({disabled,onShare}:{disabled?:boolean;onShare:()=>void}){
 return <button type="button" className="video-result-invite" disabled={disabled} onClick={onShare}><Share2 size={16}/>{trUi('Поделиться песней')}</button>;
}
export function AppShareSheet(props:Omit<ShareInviteProps,'onDone'>&{onClose:()=>void}){
 const artworkRef=useRef<HTMLDivElement>(null);
 const label=trUi(props.trackId?'Поделиться песней':props.placement==='playlist'?'Поделиться подборкой':'Поделиться приложением');
 return <BottomSheet label={label} onClose={props.onClose}>
  <div className="sheet-title"><h2>{label}</h2><IconButton label={trUi('Закрыть')} onClick={props.onClose}><X/></IconButton></div>
  {props.collection?<div className="song-spotlight" data-share-template="collection-spotlight"><div className="song-spotlight-brand"><AppBrandIcon size={34}/><span>AnyMinus Karaoke</span><small aria-hidden="true">YOUR VOICE</small></div><div className="collection-spotlight-cover" ref={artworkRef}><CollectionCardCover {...props.collection} coverUrl={null}/></div><div className="song-spotlight-info"><strong>{props.collection.title}</strong><p>{trUi('Подборка')}</p></div></div>:props.song?<SongSpotlightPreview song={props.song} trackId={props.trackId}/>:<div className="share-preview"><AppBrandIcon size={64}/><div><strong>AnyMinus Karaoke</strong><p className="metadata">{trUi('Караоке прямо в Telegram')}</p></div></div>}
  {props.placement==='playlist'&&parseShareNavigation(props.navigation)?.trackIds&&<p className="metadata">{trUi('В ссылку входят только песни подборки, без имени и личных данных владельца.')}</p>}
  <ShareInviteActions {...props} collectionArtworkRef={artworkRef} onDone={props.onClose}/>
 </BottomSheet>;
}
