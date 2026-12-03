// Public navigation and strict validation of the server-issued sharing contract.
export const plainAppShareUrl='https://t.me/anyminusbot?startapp';
/** @param {unknown} value */
export function parseTrackedShareStart(value){
 const m=typeof value==='string'?/^sh1_([0-9a-f]{32})(?:_t_(\d{1,20}))?$/.exec(value):null;
 return m?{code:m[1],trackId:m[2]??null}:null;
}
/** @param {string} code @param {string|null} [trackId] */
export function trackedShareUrl(code,trackId=null){
 if(!/^[0-9a-f]{32}$/.test(code)||!(trackId===null||typeof trackId==='string'&&/^\d{1,20}$/.test(trackId)))return null;
 return 'https://t.me/anyminusbot?startapp=sh1_'+code+(trackId===null?'':'_t_'+trackId);
}
/** @param {string|null} [trackId] */
export function plainShareUrl(trackId=null){return trackId&&/^\d{1,20}$/.test(trackId)?'https://t.me/anyminusbot?startapp=track_'+trackId:plainAppShareUrl;}
/** @param {any} value @param {string|null} [trackId] @param {number} [now] */
export function normalizePreparedShare(value,trackId=null,now=Date.now()){
 if(!value||typeof value.code!=='string')return null;
 const url=trackedShareUrl(value.code,trackId);
 // Accept the exact legacy server URL during staggered deployment, but never emit it.
 if(!url)return null;
 const legacy=value.url===url+'&mode=fullscreen';
 if(value.url!==url&&!legacy)return null;
 // A previously prepared Telegram message may embed the old URL; do not send it.
 const validId=!legacy&&typeof value.messageId==='string'&&value.messageId.length>0&&value.messageId.length<=256&&Number.isSafeInteger(value.expiresAt)&&value.expiresAt>now/1000;
 return {code:value.code,url,messageId:validId?value.messageId:null,expiresAt:validId?value.expiresAt:null};
}
/** @typedef {{shareMessage?:(id:string,callback:(sent:boolean)=>void)=>void,openTelegramLink?:(url:string)=>void,isVersionAtLeast?:(version:string)=>boolean}} NativeShare */
/** @returns {NativeShare|undefined} */
export function nativeShareClient(){return typeof window==='undefined'?undefined:/** @type {Window & {Telegram?:{WebApp?:NativeShare}}} */(window).Telegram?.WebApp;}
/** @param {NativeShare|undefined} native */
export function supportsPreparedShare(native){try{return typeof native?.shareMessage==='function'&&native.isVersionAtLeast?.('8.0')!==false;}catch{return false;}}
