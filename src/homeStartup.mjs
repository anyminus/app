// Public, single-document handoff of the first home response. The inline
// bootstrap starts before the app module; normal API parsing/error handling
// still consumes the original Response. No persistent or account data.
import {contentAudienceHint} from './contentAudience.mjs';
const key='__anyminusHomeStartupV1';
export function homeStartupScript(origin){
 const u=new URL(origin);
 if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password)throw Error('Invalid home startup origin');
 return ';(function(){try{const w=window,origin='+JSON.stringify(origin)+',key='+JSON.stringify(key)+';'+
 'const home=()=>{const h=w.location.hash.slice(1);const p=(h.startsWith("/")?h.slice(1):h).split("?",1)[0].split("/",1)[0];return p===""||p==="home"||p==="live"};'+
 'const query=new URLSearchParams(w.location.search);if(!home()||query.has("code")||query.has("state")||w[key]||typeof w.crypto?.randomUUID!=="function")return;'+
 'const seed=w.crypto.randomUUID(),url=new URL("/demo/catalog",origin);url.searchParams.set("limit","20");url.searchParams.set("seed",seed);url.searchParams.set("audience","auto");const hint=('+contentAudienceHint.toString()+')(w);if(hint)url.searchParams.set("hint",hint);'+
 'const controller=new AbortController();const response=w.fetch(url.href,{method:"GET",credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal,headers:{}});response.catch(()=>{});'+
 'let timer;const clean=()=>{w.clearTimeout(timer);w.removeEventListener("hashchange",onHash);w.removeEventListener("pagehide",drop);if(w[key]===record)delete w[key]};'+
 'const drop=()=>{clean();controller.abort()};const onHash=()=>{if(!home())drop()};'+
 'const record={origin,seed,url:url.href,take(signal){if(w[key]!==record||signal?.aborted)return null;clean();signal?.addEventListener("abort",()=>controller.abort(),{once:true});return response}};'+
 'w[key]=record;w.addEventListener("hashchange",onHash);w.addEventListener("pagehide",drop);timer=w.setTimeout(drop,12000);'+
 '}catch{/* Older WebViews fall back to the normal catalog request. */}})();';
}
export function homeStartupSeed(origin,scope=globalThis){
 const record=scope[key];
 return record?.origin===origin&&typeof record.seed==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(record.seed)?record.seed:undefined;
}
/** @param {RequestInfo|URL} input @param {RequestInit} [init] */
export function takeHomeStartupResponse(input,init,scope=globalThis){
 const record=scope[key];
 if(!record||typeof input!=='string'||input!==record.url||init?.method!=='GET'||init.credentials!=='omit'||init.cache!=='no-store'||init.redirect!=='error'||init.body!=null||Object.keys(init.headers??{}).length)return null;
 return record.take(init.signal);
}
/** @type {typeof fetch} */
export const fetchWithHomeStartup=(input,init)=>takeHomeStartupResponse(input,init)??fetch(input,init);
