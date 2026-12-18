import {shareInviteActionsViews} from './interface-templates/registries/AppShareSheet';
import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {useEffect,useRef,useState,type RefObject} from 'react';
import {collectionShareJpeg} from './collectionShareCover';
import {Clock3,Copy,Share2,X} from 'lucide-react';
import {AppBrandIcon,BottomSheet,Button,IconButton} from './design-system';
import {Artwork} from './components';
import {ShareLinkField} from './ShareLinkField';
import {api} from './catalog';
import {nativeShareClient,normalizePreparedShare,plainShareUrl,supportsPreparedShare,supportsStoryShare,requestStoryEditor,canShareVideoLink} from './shareReferral.mjs';
import {t as trUi} from './i18n.mjs';
import {appShareTarget,invitationShareUrl} from './miniAppLinks.mjs';

export type SharePlacement='home'|'profile'|'track'|'song_end'|'video_result'|'artist'|'track_settings'|'playlist';
type PrepareInput={requestId:string;placement:SharePlacement;locale:string;trackId:string|null;navigation?:string;surface?:'browser'|'mini'};
type Prepare=(input:PrepareInput,token:string,signal:AbortSignal,cover?:Blob)=>Promise<unknown>;
type Report=(code:string,kind:'sent'|'failed'|'copied',token:string,signal:AbortSignal)=>Promise<unknown>;
export type SongPreview={title:string;artist:string;color:string;artworkUrl?:string|null};
export type CollectionSharePreview={id:string;title:string;coverUrl?:string|null};
export type ShareInviteProps={song?:SongPreview;collection?:CollectionSharePreview;collectionArtworkRef?:RefObject<HTMLDivElement|null>;placement:SharePlacement;locale:string;token:string|null;mode:'mini'|'checking'|'browser';trackId?:string|null;navigation?:string|null;file?:File|null;onDone:()=>void;notify:(message:string)=>void;prepare?:Prepare;report?:Report};
const defaultPrepare:Prepare=(input,token,signal,cover)=>cover&&input.navigation?api.shareCollectionPrepare(cover,{requestId:input.requestId,locale:input.locale,navigation:input.navigation},token,signal):api.sharePrepare(input,token,signal);
const defaultReport:Report=(code,kind,token,signal)=>api.shareResult(code,kind,token,signal);
type Prepared=NonNullable<ReturnType<typeof normalizePreparedShare>>;

function useShareInviteActionsController({placement,locale,token,mode,trackId=null,navigation=null,file=null,collection,collectionArtworkRef,onDone,notify,prepare=defaultPrepare,report=defaultReport}:ShareInviteProps){
 const surface=appShareTarget(mode,location.href);
 const collectionCard=!!collection&&surface==='mini'&&!!token;
 const nativeCollectionCard=collectionCard&&supportsPreparedShare(nativeShareClient());
 const [prepared,setPrepared]=useState<Prepared|null>(null),[busy,setBusy]=useState(!!token),[failed,setFailed]=useState(false),[sending,setSending]=useState(false),[retry,setRetry]=useState(0);
 const request=useRef<{key:string;id:string}|null>(null),inSend=useRef(false),mounted=useRef(false),sendTimer=useRef(0),sendAttempt=useRef(0);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;clearTimeout(sendTimer.current);sendAttempt.current++}},[]);
 useEffect(()=>{
  setPrepared(null);setFailed(false);
  if(!token||surface==='checking'){setBusy(false);return}
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),12000);
  setBusy(true);
  const key=JSON.stringify([token,placement,locale,trackId,navigation,surface,collection?.id,collection?.title,nativeCollectionCard]);
  try{
   if(request.current?.key!==key)request.current={key,id:crypto.randomUUID()};
   const input={requestId:request.current.id,placement,locale,trackId,surface,...(navigation?{navigation}:{})};
   void Promise.resolve().then(async()=>{
    let cover:Blob|undefined;
    if(nativeCollectionCard){
     const svg=collectionArtworkRef?.current?.querySelector<SVGSVGElement>('svg.collection-card-generated');
     if(!svg)throw Error('collection_cover_missing');
     cover=await collectionShareJpeg(svg,controller.signal);
    }
    try{return await prepare(input,token,controller.signal,cover)}
    catch(error){
     // An immutable request conflict cannot be fixed by submitting the same ID again.
     if(!nativeCollectionCard||controller.signal.aborted||(error as {status?:number}|null)?.status!==409)throw error;
     const id=crypto.randomUUID();
     request.current={key,id};
     return prepare({...input,requestId:id},token,controller.signal,cover);
    }
   }).then(value=>{
    if(controller.signal.aborted)return;
    const next=normalizePreparedShare(value,trackId,Date.now(),navigation);
    if(!next){setFailed(true);return}
    setPrepared(next);
    if(nativeCollectionCard&&!next.messageId)setFailed(true);
   }).catch(()=>{if(!controller.signal.aborted)setFailed(true)}).finally(()=>{if(!controller.signal.aborted){clearTimeout(timeout);setBusy(false)}});
  }catch{clearTimeout(timeout);setBusy(false);setFailed(true)}
  const expired=()=>{if(mounted.current){setFailed(true);setBusy(false)}};
  controller.signal.addEventListener('abort',expired,{once:true});
  return()=>{clearTimeout(timeout);controller.signal.removeEventListener('abort',expired);controller.abort()};
 },[token,placement,locale,trackId,navigation,prepare,retry,surface,collection?.id,collection?.title,collectionArtworkRef,nativeCollectionCard]);
 const url=invitationShareUrl(prepared?.url??plainShareUrl(trackId,navigation),surface,location.href);
 const videoLink=!!file&&!!url&&canShareVideoLink(navigator,file,url);
 const storyMediaUrl=surface==='mini'?prepared?.storyMediaUrl:null;
 const storyAvailable=!!storyMediaUrl&&supportsStoryShare(nativeShareClient(),storyMediaUrl);
 const reportResult=(kind:'sent'|'failed'|'copied')=>{
  if(token&&prepared)void report(prepared.code,kind,token,AbortSignal.timeout(8000)).catch(()=>{/* delivery evidence remains unknown, never fabricated */});
 };
 function copy(){
  if((busy&&!nativeCollectionCard)||!url||inSend.current)return;
  if(typeof navigator.clipboard?.writeText!=='function'){notify(trUi('Не удалось скопировать. Выделите ссылку вручную.'));return}
  void navigator.clipboard.writeText(url).then(()=>{reportResult('copied');notify(trUi('Ссылка скопирована'));onDone()}).catch(()=>notify(trUi('Не удалось скопировать. Выделите ссылку вручную.')));
 }
 function send(){
  if(busy||!url||inSend.current)return;
  const native=nativeShareClient();
  if(surface==='mini'&&prepared?.messageId&&prepared.expiresAt&&prepared.expiresAt>Date.now()/1000&&supportsPreparedShare(native)){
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
   }catch{settled=true;clearTimeout(sendTimer.current);inSend.current=false;setSending(false);if(nativeCollectionCard){setFailed(true);setPrepared(p=>p?{...p,messageId:null,expiresAt:null}:null);return}}
  }
  // A collection link stays usable when native photo preparation is unavailable.
  const telegramUrl='https://t.me/share/url?url='+encodeURIComponent(url);
  if(collection&&surface==='mini'&&typeof native?.openTelegramLink==='function'){
   try{native.openTelegramLink(telegramUrl);return}catch{/* continue to OS sharing */}
  }
  // Preserve the OS share sheet for plain links, including guests and older SDKs.
  // Its resolution is not proof of Telegram delivery, so do not report a send.
  if(typeof navigator.share==='function'){
   inSend.current=true;setSending(true);
   void navigator.share({title:'AnyMinus Karaoke',url}).then(()=>{if(mounted.current)onDone()}).catch(()=>{/* user cancelled or OS rejected the share */}).finally(()=>{inSend.current=false;if(mounted.current)setSending(false)});
   return;
  }
  // The URL share dialog has no reliable send callback. Never record a sent message from it.
  if(surface==='mini'&&typeof native?.openTelegramLink==='function'){try{native.openTelegramLink(telegramUrl);return}catch{}}
  try{window.open(telegramUrl,'_blank','noopener,noreferrer')}catch{notify(trUi('Не удалось открыть Telegram'))}
 }
 function shareVideoLink(){
  if(!file||busy||!url||inSend.current||!canShareVideoLink(navigator,file,url))return;
  inSend.current=true;setSending(true);
  try{
   // A system share sheet can discard the URL; no Telegram delivery event is inferred.
   void navigator.share({files:[file],url}).then(()=>{if(mounted.current)onDone()}).catch(()=>{if(mounted.current)notify(trUi('Скопируйте ссылку и прикрепите видео отдельно.'))}).finally(()=>{inSend.current=false;if(mounted.current)setSending(false)});
  }catch{inSend.current=false;setSending(false);notify(trUi('Скопируйте ссылку и прикрепите видео отдельно.'))}
 }
 function story(){
  if(!storyMediaUrl||!url||busy||inSend.current)return;
  if(requestStoryEditor(nativeShareClient(),storyMediaUrl,url)){notify(trUi('Запрошено открытие редактора истории. Публикация не подтверждена.'));onDone()}
  else notify(trUi('Редактор истории недоступен.'));
 }
 return {busy:busy||surface==='checking',url,prepared,failed,setRetry,sending,copy,send,file,videoLink,shareVideoLink,storyAvailable,story,surface,nativeCollectionCard,collectionCard};
}
export type ShareInviteActionsViewModel=ReturnType<typeof useShareInviteActionsController>;
export function ShareInviteActions(props:Parameters<typeof useShareInviteActionsController>[0]){
 const templateId=useInterfaceTemplateId();const model=useShareInviteActionsController(props);
 return resolveInterfaceView(templateId,shareInviteActionsViews)(model);
}
export {SongSpotlightPreview,VideoResultInvite,AppShareSheet} from './interface-templates/default/ShareInviteActionsView';
