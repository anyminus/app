import {parseShareNavigation} from './share-navigation.mjs';
// Public navigation and strict validation of the server-issued sharing contract.
export const plainAppShareUrl='https://t.me/anyminusbot?startapp';
/** @param {unknown} value */
export function parseTrackedShareStart(value){
 const m=typeof value==='string'?/^sh1_([0-9a-f]{32})(?:_t_(\d{1,20}))?$/.exec(value):null;
 if(m)return {code:m[1],trackId:m[2]??null,.../** @type {{navigation?:string}} */({})};
 const n=typeof value==='string'&&value.length<=512?/^sh2_([0-9a-f]{32})_(am1_[A-Za-z0-9_-]+)$/.exec(value):null;
 const route=n?parseShareNavigation(n[2]):null;
 return n&&route?{code:n[1],trackId:route.trackId,navigation:n[2]}:null;
}
/** @param {string} code @param {string|null} [trackId] @param {string|null} [navigation] */
export function trackedShareUrl(code,trackId=null,navigation=null){
 if(!/^[0-9a-f]{32}$/.test(code)||!(trackId===null||typeof trackId==='string'&&/^\d{1,20}$/.test(trackId)))return null;
 if(navigation!==null){const route=parseShareNavigation(navigation);return route&&route.trackId===trackId?'https://t.me/anyminusbot?startapp=sh2_'+code+'_'+navigation:null;}
 return 'https://t.me/anyminusbot?startapp=sh1_'+code+(trackId===null?'':'_t_'+trackId);
}
/** @param {string|null} [trackId] @param {string|null} [navigation] */
export function plainShareUrl(trackId=null,navigation=null){const route=parseShareNavigation(navigation);if(route&&route.trackId===trackId)return 'https://t.me/anyminusbot?startapp='+navigation;return trackId&&/^\d{1,20}$/.test(trackId)?'https://t.me/anyminusbot?startapp=track_'+trackId:plainAppShareUrl;}
/** Wrap only a valid song target; native Telegram still shares its prepared message and direct Mini App button.
 * @param {string|null} link @returns {string|null} */
export function songShareLink(link){
 if(!link)return null;
 try{
  const url=new URL(link),start=url.searchParams.get('startapp');
  if(url.origin!=='https://t.me'||url.pathname!=='/anyminusbot'||url.username||url.password||url.hash||url.searchParams.size!==1||!start||start.length>512)return link;
  const tracked=parseTrackedShareStart(start),plain=/^track_\d{1,20}$/.test(start),route=parseShareNavigation(start);
  if(!tracked?.trackId&&!plain&&route?.kind!=='track')return link;
  return 'https://anyminus-demo-search-dev.demo-search.workers.dev/share/song?start='+encodeURIComponent(start);
 }catch{return link}
}
/** @param {any} value @param {string|null} [trackId] @param {number} [now] @param {string|null} [navigation] */
export function normalizePreparedShare(value,trackId=null,now=Date.now(),navigation=null){
 if(!value||typeof value.code!=='string')return null;
 const url=trackedShareUrl(value.code,trackId,navigation);
 // Accept the exact legacy server URL during staggered deployment, but never emit it.
 if(!url)return null;
 const legacy=navigation===null&&value.url===url+'&mode=fullscreen';
 if(value.url!==url&&!legacy)return null;
 // A previously prepared Telegram message may embed the old URL; do not send it.
 const validId=!legacy&&typeof value.messageId==='string'&&value.messageId.length>0&&value.messageId.length<=256&&Number.isSafeInteger(value.expiresAt)&&value.expiresAt>now/1000;
 const storyMediaUrl=!legacy?validStoryMediaUrl(value.storyMediaUrl):null;
 return {code:value.code,url,messageId:validId?value.messageId:null,expiresAt:validId?value.expiresAt:null,...(storyMediaUrl?{storyMediaUrl}:{})};
}
/** @param {unknown} value @returns {string|null} */
export function validStoryMediaUrl(value){
 if(typeof value!=='string')return null;
 try{const u=new URL(value);return u.origin==='https://anyminus.github.io'&&!u.username&&!u.password&&!u.search&&!u.hash&&(u.pathname.startsWith('/app/')||u.pathname==='/story-v1.jpg')&&/\.(jpg|mp4)$/i.test(u.pathname)?u.href:null}catch{return null}
}
/** @typedef {{shareToStory?:(mediaUrl:string,params:{text:string,widget_link:{url:string,name:string}})=>void,shareMessage?:(id:string,callback:(sent:boolean)=>void)=>void,openTelegramLink?:(url:string)=>void,isVersionAtLeast?:(version:string)=>boolean}} NativeShare */
/** @returns {NativeShare|undefined} */
export function nativeShareClient(){return typeof window==='undefined'?undefined:/** @type {Window & {Telegram?:{WebApp?:NativeShare}}} */(window).Telegram?.WebApp;}
/** @param {NativeShare|undefined} native */
export function supportsPreparedShare(native){try{return typeof native?.shareMessage==='function'&&native.isVersionAtLeast?.('8.0')!==false;}catch{return false;}}

/** @param {NativeShare|undefined} native @param {unknown} media */
export function supportsStoryShare(native,media){try{return !!validStoryMediaUrl(media)&&typeof native?.shareToStory==='function'&&native.isVersionAtLeast?.('7.8')!==false}catch{return false}}
/** Opens the editor, not evidence that a Story was posted. @param {NativeShare|undefined} native @param {string} media @param {string} url */
export function requestStoryEditor(native,media,url){
 if(!supportsStoryShare(native,media))return false;
 try{
  const link=new URL(url);
  if(link.origin!=='https://t.me'||link.pathname!=='/anyminusbot'||!parseTrackedShareStart(link.searchParams.get('startapp'))||link.searchParams.size!==1||link.hash||link.username||link.password)return false;
  const caption='AnyMinus Karaoke\n'+url;
  native.shareToStory(media,{text:[...caption].length<=200?caption:'AnyMinus Karaoke',widget_link:{url,name:'AnyMinus Karaoke'}});return true;
 }catch{return false}
}
/** @param {Pick<Navigator,'share'|'canShare'>} nav @param {File|null|undefined} file @param {string} url */
export function canShareVideoLink(nav,file,url){
 try{return !!file&&file.type.startsWith('video/')&&file.size>0&&typeof nav.share==='function'&&typeof nav.canShare==='function'&&nav.canShare({files:[file],url})}catch{return false}
}
