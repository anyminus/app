import {parseTrackedShareStart} from './shareReferral.mjs';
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
export function normalizeRecordingStory(value,origin,now=Date.now()){
 try{
  const u=new URL(value?.url),match=/^\/v1\/recording-story\/media\/(\d{13})-[a-f0-9]{32}\.mp4$/.exec(u.pathname);
  return u.protocol==='https:'&&u.origin===origin&&!u.username&&!u.password&&!u.search&&!u.hash&&match&&Number(match[1])===value.expiresAt&&value.expiresAt>now&&value.expiresAt<=now+16*60_000?u.href:null;
 }catch{return null}
}
export function requestRecordingStory(native,value,origin,link,now=Date.now()){
 if(!nativeRecordingStorySupported(native)||!recordingStoryPremium(native))return false;
 const media=normalizeRecordingStory(value,origin,now);if(!media)return false;
 try{
  const url=new URL(link),start=url.searchParams.get('startapp');
  if(url.origin!=='https://t.me'||url.pathname!=='/anyminusbot'||url.username||url.password||url.hash||url.searchParams.size!==1||!parseTrackedShareStart(start))return false;
  const caption='AnyMinus Karaoke\n'+url.href;
  if([...caption].length>200)return false;
  native.shareToStory(media,{text:caption,widget_link:{url:url.href,name:'Спеть караоке'}});
  return true;
 }catch{return false}
}
