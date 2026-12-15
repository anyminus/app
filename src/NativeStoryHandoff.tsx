import {useEffect,useRef,useState} from 'react';
import {BottomSheet,Button} from './design-system';
import {api,origin} from './catalog';
import {readNativeStoryLaunch,useTelegramAuth} from './telegramAuth';
import {nativeShareClient,normalizePreparedShare} from './shareReferral.mjs';
import {nativeRecordingStorySupported,normalizeRecordingStory,recordingStoryAllowed,requestRecordingStory} from './recordingStory.mjs';
import {getLanguage,t} from './i18n.mjs';

type Prepared={token:string;media:{url:string;expiresAt:number};link:string;admin:boolean};
export function NativeStoryHandoff({telegram}:{telegram:ReturnType<typeof useTelegramAuth>}){
 const [launch]=useState(readNativeStoryLaunch),[closed,setClosed]=useState(false),[prepared,setPrepared]=useState<Prepared|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const flight=useRef<AbortController|null>(null);
 const token=telegram.session?telegram.getToken():null;
 useEffect(()=>{setPrepared(null);setBusy(false);return()=>{flight.current?.abort();flight.current=null}},[token]);
 if(!launch||closed||telegram.mode!=='mini')return null;
 const close=()=>{flight.current?.abort();flight.current=null;setClosed(true)};
 async function prepare(){
  if(!token||!launch||flight.current)return;
  const native=nativeShareClient();
  if(!nativeRecordingStorySupported(native)){setMessage(t('Откройте AnyMinus в актуальном Telegram или сохраните видео для Stories.'));return}
  const controller=new AbortController();flight.current=controller;setBusy(true);setMessage('');
  const timeout=window.setTimeout(()=>controller.abort(),25000);
  const current=()=>flight.current===controller&&!controller.signal.aborted&&telegram.getToken()===token;
  try{
   const access=await api.recordingStoryAccess(token,controller.signal),admin=access?.admin===true;
   if(!current())return;
   if(!recordingStoryAllowed(nativeShareClient(),admin)){setMessage(t('Функция доступна подписчикам Telegram Premium'));return}
   const value=await api.recordingStoryNativeResolve(launch,token,controller.signal);
   const url=normalizeRecordingStory(value,origin);
   if(!current())return;
   if(!url||typeof value?.trackId!=='string'||!/^\d{1,20}$/u.test(value.trackId))throw Error('invalid handoff');
   const invitation=normalizePreparedShare(await api.sharePrepare({requestId:crypto.randomUUID(),placement:'video_result',locale:getLanguage(),trackId:value.trackId},token,controller.signal),value.trackId);
   if(!current())return;
   if(!invitation)throw Error('invitation unavailable');
   setPrepared({token,media:{url,expiresAt:value.expiresAt},link:invitation.url,admin});
  }catch{if(flight.current===controller)setMessage(t('Не удалось подготовить Stories. Повторите попытку или сохраните видео.'))}
  finally{clearTimeout(timeout);if(flight.current===controller){flight.current=null;setBusy(false)}}
 }
 function openEditor(){
  if(!prepared||document.hidden||telegram.getToken()!==prepared.token)return;
  if(!requestRecordingStory(nativeShareClient(),prepared.media,origin,prepared.link,Date.now(),prepared.admin)){
   setPrepared(null);setMessage(t('Не удалось подготовить Stories. Повторите попытку или сохраните видео.'));return;
  }
  setMessage(t('Запрошено открытие редактора истории. Публикация не подтверждена.'));
 }
 return <BottomSheet label={t('Видео из AnyMinus iOS')} onClose={close}>
  <p>{t('Откройте редактор Stories для готового видео. Публикацию нужно подтвердить в Telegram.')}</p>
  {!token&&<p>{t('Для Stories войдите в аккаунт Telegram. Видео можно сохранить.')}</p>}
  {message&&<p role="status">{message}</p>}
  {prepared?<Button onClick={openEditor}>{t('Открыть редактор Stories')}</Button>:<Button onClick={()=>void prepare()} disabled={!token||busy} busy={busy}>{t('Подготовить видео для Stories')}</Button>}
  <Button variant="secondary" onClick={close}>{t('Закрыть')}</Button>
 </BottomSheet>;
}
