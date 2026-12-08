import {parseTrackedShareStart} from './shareReferral.mjs';
import {t,getLanguage} from './i18n.mjs';
const personalStoryCaption="🎤 Твой голос. Твоя сцена!\n\nЛюбимые песни в караоке прямо в Telegram. Меняй тональность и темп, пой под синхронный текст, записывай видео и делись выступлениями.\n\nПопробуй и спой по-своему! 🎶";
export function recordingStoryCaption(language=getLanguage()){return t(personalStoryCaption,language)}
export const storyMaxBytes=30_000_000;
export function storyVideoPlan(duration,width){
 if(!Number.isFinite(duration)||duration<=0||duration>600||!Number.isFinite(width)||width<=0)throw Error('Unsupported story duration or geometry');
 const audioBitrate=256000,videoBitrate=Math.min(2200000,Math.floor(28_000_000*8*.90/duration)-audioBitrate);
 if(videoBitrate<300000)throw Error('Story too long for quality budget');
 const maxWidth=videoBitrate<650000?360:videoBitrate<1100000?540:720;
 return {width:Math.max(2,Math.floor(Math.min(width,maxWidth)/2)*2),videoBitrate,audioBitrate};
}
export function nativeRecordingStorySupported(native){try{return typeof native?.shareToStory==='function'&&native.isVersionAtLeast?.('7.8')!==false}catch{return false}}
// UI eligibility only; Telegram remains authoritative and launch data is a snapshot.
export function recordingStoryPremium(native){
 try{
  const user=native?.initDataUnsafe?.user??JSON.parse(new URLSearchParams(native?.initData||'').get('user')||'null');
  return user?.is_premium===true;
 }catch{return false}
}
export function recordingStoryAllowed(native,verifiedAdmin=false){return verifiedAdmin===true||recordingStoryPremium(native)}
export function normalizeRecordingStory(value,origin,now=Date.now()){
 try{
  const u=new URL(value?.url),match=/^\/v1\/recording-story\/media\/(\d{13})-[a-f0-9]{32}\.mp4$/.exec(u.pathname);
  return u.protocol==='https:'&&u.origin===origin&&!u.username&&!u.password&&!u.search&&!u.hash&&match&&Number(match[1])===value.expiresAt&&value.expiresAt>now&&value.expiresAt<=now+16*60_000?u.href:null;
 }catch{return null}
}
export function requestRecordingStory(native,value,origin,link,now=Date.now(),verifiedAdmin=false){
 if(!nativeRecordingStorySupported(native)||!recordingStoryAllowed(native,verifiedAdmin))return false;
 const media=normalizeRecordingStory(value,origin,now);if(!media)return false;
 try{
  const url=new URL(link),start=url.searchParams.get('startapp');
  if(url.origin!=='https://t.me'||url.pathname!=='/anyminusbot'||url.username||url.password||url.hash||url.searchParams.size!==1||!parseTrackedShareStart(start))return false;
  const caption=recordingStoryCaption();
  if(caption.length>200)return false;
  native.shareToStory(media,recordingStoryPremium(native)?{text:caption,widget_link:{url:url.href,name:t('Спеть караоке')}}:{text:caption});
  return true;
 }catch{return false}
}

// Friendly copy is tied to measured work, never a fabricated completion estimate.
const storyWaitingCopy={prepare:["Готовим твоё выступление…","Готовим видео к выходу на сцену."],compress:["Делаем видео лёгким, чтобы им было проще поделиться.","Готовим видео к выходу на сцену."],upload:["Отправляем видео в Telegram…","Твой звёздный момент уже в пути!"],almost:["Ещё немного, видео уже почти отправлено!","Финальные штрихи — отправляем видео."],editor:["Видео готово! Ждём Telegram.","Твоё выступление заслуживает оваций!","Осталось дождаться Telegram."]};
export function storyWaitingMessage(stage,elapsedMs){
 const elapsed=Math.max(0,Number.isFinite(elapsedMs)?elapsedMs:0);
 if(stage==='editor'&&elapsed>=24000)return "Telegram пока не открыл Stories? Попробуй ещё раз или сохрани видео.";
 const phrases=storyWaitingCopy[stage]??storyWaitingCopy.prepare;
 return phrases[Math.floor(elapsed/4000)%phrases.length];
}

/** Native downloads are distinct from posting/sharing a video. */
export function nativeRecordingDownloadSupported(native){try{return typeof native?.downloadFile==='function'&&native.isVersionAtLeast?.('8.0')!==false}catch{return false}}
export function desktopRecordingClient(native,platform='',userAgent=''){
 const client=native?.platform;
 return client==='tdesktop'||client==='macos'||((!client||client==='unknown')&&(/^(Win32|Win64|Windows)$/i.test(platform)||/\bWindows NT\b/i.test(userAgent)));
}
export function normalizeRecordingDownload(value,origin,ext,now=Date.now()){
 if(ext!=='mp4'&&ext!=='webm')return null;
 try{
  const u=new URL(value?.url),match=/^\/v1\/recording-story\/media\/(\d{13})-[a-f0-9]{32}-download\.(mp4|webm)$/.exec(u.pathname);
  return u.protocol==='https:'&&u.origin===origin&&!u.username&&!u.password&&!u.search&&!u.hash&&match&&match[2]===ext&&Number(match[1])===value.expiresAt&&value.expiresAt>now&&value.expiresAt<=now+16*60_000?u.href:null;
 }catch{return null}
}
