import {useEffect,useRef,useState} from 'react';
import {Clock3,Copy,Share2,X} from 'lucide-react';
import {AppBrandIcon,BottomSheet,Button,IconButton} from './design-system';
import {ShareLinkField} from './ShareLinkField';
import {Artwork} from './components';
import {api} from './catalog';
import {nativeShareClient,normalizePreparedShare,plainShareUrl,songShareLink,supportsPreparedShare,supportsStoryShare,requestStoryEditor,canShareVideoLink} from './shareReferral.mjs';
import {t as trUi} from './i18n.mjs';

export type SharePlacement='home'|'profile'|'track'|'song_end'|'video_result'|'artist'|'track_settings'|'playlist';
type PrepareInput={requestId:string;placement:SharePlacement;locale:string;trackId:string|null;navigation?:string};
type Prepare=(input:PrepareInput,token:string,signal:AbortSignal)=>Promise<unknown>;
type Report=(code:string,kind:'sent'|'failed'|'copied',token:string,signal:AbortSignal)=>Promise<unknown>;
type SongPreview={title:string;artist:string;color:string;artworkUrl?:string|null};
/** Spotlight: reuse the approved brand mark, canonical track artwork and accessible share controls. */
export function SongSpotlightPreview({song,trackId,time}:{song:SongPreview;trackId?:string|null;time?:number|null}){
 const start=typeof time==='number'&&Number.isInteger(time)&&time>=0&&time<=900?Math.floor(time/60)+':'+String(time%60).padStart(2,'0'):null;
 return <div className="song-spotlight" data-share-template="spotlight">
  <div className="song-spotlight-brand"><AppBrandIcon size={34}/><span>Anyminus Karaoke</span><small aria-hidden="true">YOUR VOICE</small></div>
  <div className="song-spotlight-cover"><Artwork color={song.color} title={song.title} src={song.artworkUrl} trackId={trackId??undefined}/></div>
  <div className="song-spotlight-info"><strong>{song.title}</strong><p>{song.artist}</p>{start!==null&&<span className="song-spotlight-time"><Clock3 size={14} aria-hidden="true"/>{trUi('Начать воспроизведение с')} {start}</span>}</div>
 </div>;
}
type Props={song?:SongPreview;placement:SharePlacement;locale:string;token:string|null;mode:'mini'|'checking'|'browser';trackId?:string|null;navigation?:string|null;file?:File|null;onDone:()=>void;notify:(message:string)=>void;prepare?:Prepare;report?:Report};
const defaultPrepare:Prepare=(input,token,signal)=>api.sharePrepare(input,token,signal);
const defaultReport:Report=(code,kind,token,signal)=>api.shareResult(code,kind,token,signal);
type Prepared=NonNullable<ReturnType<typeof normalizePreparedShare>>;

export function ShareInviteActions({placement,locale,token,mode,trackId=null,navigation=null,file=null,song,onDone,notify,prepare=defaultPrepare,report=defaultReport}:Props){
 const [prepared,setPrepared]=useState<Prepared|null>(null),[busy,setBusy]=useState(!!token),[failed,setFailed]=useState(false),[sending,setSending]=useState(false),[retry,setRetry]=useState(0);
 const request=useRef<{key:string;id:string}|null>(null),inSend=useRef(false),mounted=useRef(false),sendTimer=useRef(0),sendAttempt=useRef(0);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;clearTimeout(sendTimer.current);sendAttempt.current++}},[]);
 useEffect(()=>{
  setPrepared(null);setFailed(false);
  if(!token){setBusy(false);return}
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),12000);
  setBusy(true);
  const key=JSON.stringify([token,placement,locale,trackId,navigation]);
  try{
   if(request.current?.key!==key)request.current={key,id:crypto.randomUUID()};
   const input={requestId:request.current.id,placement,locale,trackId,...(navigation?{navigation}:{})};
   void prepare(input,token,controller.signal).then(value=>{
    if(controller.signal.aborted)return;
    const next=normalizePreparedShare(value,trackId,Date.now(),navigation);
    if(!next){setFailed(true);return}
    setPrepared(next);
   }).catch(()=>{if(!controller.signal.aborted)setFailed(true)}).finally(()=>{if(!controller.signal.aborted){clearTimeout(timeout);setBusy(false)}});
  }catch{clearTimeout(timeout);setBusy(false);setFailed(true)}
  const expired=()=>{if(mounted.current){setFailed(true);setBusy(false)}};
  controller.signal.addEventListener('abort',expired,{once:true});
  return()=>{clearTimeout(timeout);controller.signal.removeEventListener('abort',expired);controller.abort()};
 },[token,placement,locale,trackId,navigation,prepare,retry]);
 const directUrl=prepared?.url??plainShareUrl(trackId,navigation);
 const url=songShareLink(directUrl)??directUrl;
 const videoLink=!!file&&canShareVideoLink(navigator,file,url);
 const storyMediaUrl=mode==='mini'?prepared?.storyMediaUrl:null;
 const storyAvailable=!!storyMediaUrl&&supportsStoryShare(nativeShareClient(),storyMediaUrl);
 const reportResult=(kind:'sent'|'failed'|'copied')=>{
  if(token&&prepared)void report(prepared.code,kind,token,AbortSignal.timeout(8000)).catch(()=>{/* delivery evidence remains unknown, never fabricated */});
 };
 function copy(){
  if(busy||inSend.current)return;
  if(typeof navigator.clipboard?.writeText!=='function'){notify(trUi('Не удалось скопировать. Выделите ссылку вручную.'));return}
  void navigator.clipboard.writeText(url).then(()=>{reportResult('copied');notify(trUi('Ссылка скопирована'));onDone()}).catch(()=>notify(trUi('Не удалось скопировать. Выделите ссылку вручную.')));
 }
 function send(){
  if(busy||inSend.current)return;
  const native=nativeShareClient();
  if(mode==='mini'&&prepared?.messageId&&prepared.expiresAt&&prepared.expiresAt>Date.now()/1000&&supportsPreparedShare(native)){
   inSend.current=true;setSending(true);
   const attempt=++sendAttempt.current;let settled=false;
   // A missing callback is unknown, never a failed or successful send.
   sendTimer.current=window.setTimeout(()=>{if(sendAttempt.current===attempt&&mounted.current){inSend.current=false;setSending(false)}},60000);
   try{
    native!.shareMessage!(prepared.messageId,(sent)=>{
     if(settled)return;settled=true;
     const active=sendAttempt.current===attempt&&mounted.current;
     if(active){clearTimeout(sendTimer.current);inSend.current=false;setSending(false)}
     if(sent===true){reportResult('sent');if(active){notify(trUi('Сообщение отправлено'));onDone()}}
     else if(sent===false)reportResult('failed');
    });
    return;
   }catch{settled=true;clearTimeout(sendTimer.current);inSend.current=false;setSending(false)}
  }
  // Preserve the OS share sheet for plain links, including guests and older SDKs.
  // Its resolution is not proof of Telegram delivery, so do not report a send.
  if(typeof navigator.share==='function'){
   inSend.current=true;setSending(true);
   void navigator.share({title:song?.title??'AnyMinus Karaoke',...(song?{text:song.artist}:{}),url}).then(()=>{if(mounted.current)onDone()}).catch(()=>{/* user cancelled or OS rejected the share */}).finally(()=>{inSend.current=false;if(mounted.current)setSending(false)});
   return;
  }
  // The URL share dialog has no reliable send callback. Never record a sent message from it.
  const telegramUrl='https://t.me/share/url?url='+encodeURIComponent(url);
  if(mode==='mini'&&typeof native?.openTelegramLink==='function'){try{native.openTelegramLink(telegramUrl);return}catch{}}
  try{window.open(telegramUrl,'_blank','noopener,noreferrer')}catch{notify(trUi('Не удалось открыть Telegram'))}
 }
 function shareVideoLink(){
  if(!file||busy||inSend.current||!canShareVideoLink(navigator,file,url))return;
  inSend.current=true;setSending(true);
  try{
   // A system share sheet can discard the URL; no Telegram delivery event is inferred.
   void navigator.share({files:[file],url}).then(()=>{if(mounted.current)onDone()}).catch(()=>{if(mounted.current)notify(trUi('Скопируйте ссылку и прикрепите видео отдельно.'))}).finally(()=>{inSend.current=false;if(mounted.current)setSending(false)});
  }catch{inSend.current=false;setSending(false);notify(trUi('Скопируйте ссылку и прикрепите видео отдельно.'))}
 }
 function story(){
  if(!storyMediaUrl||busy||inSend.current)return;
  if(requestStoryEditor(nativeShareClient(),storyMediaUrl,directUrl)){notify(trUi('Запрошено открытие редактора истории. Публикация не подтверждена.'));onDone()}
  else notify(trUi('Редактор истории недоступен.'));
 }
 return <>
  {busy?<p className="metadata" role="status">{trUi('Готовим ссылку для приглашения…')}</p>:<>
   <ShareLinkField url={url} label={trUi('Ссылка для отправки')}/>
   {prepared?<p className="metadata">{trUi('Код приглашения в ссылке позволяет учесть, кто пригласил пользователя.')}</p>:<p className="metadata" role="status">{trUi('Обычная ссылка без статистики приглашений.')}</p>}
   {failed&&<Button variant="secondary" onClick={()=>setRetry(x=>x+1)}>{trUi('Повторить')}</Button>}
  </>}
  <Button variant="secondary" disabled={busy||sending} onClick={copy}><Copy size={20}/>{trUi('Копировать ссылку')}</Button>
  <Button variant="primary" busy={sending} disabled={busy||sending} onClick={send}><Share2 size={20}/>{trUi('Отправить в Telegram')}</Button>
  {file&&!busy&&(videoLink?<Button variant="secondary" disabled={sending} onClick={shareVideoLink}><Share2 size={20}/>{trUi('Поделиться видео со ссылкой')}</Button>:<p className="metadata">{trUi('Скопируйте ссылку и прикрепите видео отдельно.')}</p>)}
  {storyAvailable&&<Button variant="secondary" disabled={busy||sending} onClick={story}><Share2 size={20}/>{trUi('Поделиться рекламной историей')}</Button>}
 </>;
}
/** A separate invitation action: never uploads or attaches the recording. */
export function VideoResultInvite({disabled,onShare}:{disabled?:boolean;onShare:()=>void}){
 return <button type="button" className="video-result-invite" disabled={disabled} onClick={onShare}><Share2 size={16}/>{trUi('Поделиться песней')}</button>;
}
export function AppShareSheet(props:Omit<Props,'onDone'>&{onClose:()=>void}){
 const label=trUi(props.trackId?'Поделиться песней':props.placement==='playlist'?'Поделиться подборкой':'Поделиться приложением');
 return <BottomSheet label={label} onClose={props.onClose}>
  <div className="sheet-title"><h2>{label}</h2><IconButton label={trUi('Закрыть')} onClick={props.onClose}><X/></IconButton></div>
  {props.song?<SongSpotlightPreview song={props.song} trackId={props.trackId}/>:<div className="share-preview"><AppBrandIcon size={64}/><div><strong>AnyMinus Karaoke</strong><p className="metadata">{trUi('Караоке прямо в Telegram')}</p></div></div>}
  {props.placement==='playlist'&&<p className="metadata">{trUi('В ссылку входят только песни подборки, без имени и личных данных владельца.')}</p>}
  <ShareInviteActions {...props} onDone={props.onClose}/>
 </BottomSheet>;
}
