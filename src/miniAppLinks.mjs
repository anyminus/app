import {artistPath,parseRoute} from './model.mjs';
import {decodeRecordingPreset,recordingPresetPath} from './recordingPresetModel.mjs';
import {sharedTrackPath,validateSharedPlayback,validateSharedTime} from './sharedPlayback.mjs';
const idPattern=/^\d{1,20}$/;
const prefix='am1_';
/** @param {string} payload @returns {string|null} */
export function miniAppRecordingPresetUrl(payload){return decodeRecordingPreset(payload)?'https://t.me/anyminusbot?startapp='+payload+'&mode=fullscreen':null;}
/** Encode only public navigation data, never a session, user ID or private data. @param {string} path @returns {string|null} */
export function miniAppShareUrl(path){
 const route=parseRoute('#'+path);
 if(route.page==='track'&&idPattern.test(route.id)){
  if(!route.settings&&route.time===undefined)return 'https://t.me/anyminusbot?startapp=track_'+route.id+'&mode=fullscreen';
 }else if(route.page!=='artist'||!route.id.trim()||route.id.length>500)return null;
 const payload=route.page==='track'?['t',route.id,route.settings??null,route.time??null]:['a',route.id,route.author_id??null];
 const encoded=prefix+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(payload)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 if(encoded.length>512)return null;
 return 'https://t.me/anyminusbot?startapp='+encoded+'&mode=fullscreen';
}
/** Convert a public Telegram start parameter to an allowlisted, canonical SPA route. @param {unknown} value @returns {string|null} */
export function miniAppStartPath(value){
 if(typeof value!=='string'||value.length>512||!/^[A-Za-z0-9_-]+$/.test(value))return null;
 if(value.startsWith('rp1_'))return decodeRecordingPreset(value)?recordingPresetPath(value):null;
 if(value==='profile')return '/profile';
 if(/^track_\d{1,20}$/.test(value))return sharedTrackPath(value.slice(6));
 if(!value.startsWith(prefix))return null;
 try{
  const base=value.slice(prefix.length).replaceAll('-','+').replaceAll('_','/');
  const bytes=Uint8Array.from(atob(base+'='.repeat((4-base.length%4)%4)),c=>c.charCodeAt(0));
  const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!Array.isArray(p))return null;
  if(p[0]==='t'&&p.length===4&&typeof p[1]==='string'&&idPattern.test(p[1])){
   const settings=validateSharedPlayback(p[2]),time=validateSharedTime(p[3]);
   if((p[2]!==null&&!settings)||(p[3]!==null&&time===null))return null;
   return sharedTrackPath(p[1],settings,time);
  }
  if(p[0]==='a'&&p.length===3&&typeof p[1]==='string'&&p[1].trim()&&p[1].length<=500&&(p[2]===null||typeof p[2]==='string'&&idPattern.test(p[2])))return artistPath(p[1],p[2]??undefined);
 }catch{}
 return null;
}

/** Public support entry. No account data or credentials in the link. */
export const supportChatUrl='https://t.me/anyminusbot?start=support';
export function openSupportChat(){
 const native=/** @type {Window & {Telegram?:{WebApp?:{openTelegramLink?:(url:string)=>void,close?:()=>void}}}} */(window).Telegram?.WebApp;
 if(native?.openTelegramLink){
  try{native.openTelegramLink(supportChatUrl)}catch{window.location.assign(supportChatUrl);return}
  // Telegram 7.0+ leaves the Mini App open after openTelegramLink.
  // Explicitly dismiss it so the same bot chat is visible.
  try{native.close?.()}catch{/* Link has already been passed to Telegram. */}
  return;
 }
 window.location.assign(supportChatUrl);
}
