import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const base=new URL('https://anyminus.github.io/app/');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function entryAssets(html){
 const assets=[...html.matchAll(/(?:src|href)=["'](\.\/assets\/[a-zA-Z0-9_.-]+\.(?:js|css))["']/g)].map(x=>x[1]);
 if(!assets.some(x=>x.endsWith('.js'))||!assets.some(x=>x.endsWith('.css')))throw Error('Missing compiled JS/CSS');
 return [...new Set(assets)];
}
export async function verifyProduction(local,remote,run,attempt){
 const expected=JSON.parse(local('version.json').toString());
 const actual=JSON.parse((await remote('version.json')).toString());
 const match=/^\d+\.\d+\.\d+\+(\d+)\.(\d+)$/.exec(expected.version);
 if(!match||match[1]!==run||Number(match[2])>Number(attempt)||Number(match[2])<1||expected.channel!=='production')throw Error('Invalid candidate build identity');
 if(actual.version!==expected.version||actual.channel!=='production')throw Error('Expected '+expected.version+', got '+actual.version);
 const html=local('index.html'),live=await remote('index.html');
 if(digest(html)!==digest(live))throw Error('Live HTML differs from candidate');
 await Promise.all(entryAssets(html.toString()).map(async path=>{
  const bytes=local(path),actual=await remote(path);
  if(!bytes.length||digest(bytes)!==digest(actual))throw Error('Live asset differs from candidate: '+path);
 }));
 return expected.version;
}
// Match the Worker and browser URL-safe ticket format without regex escaping drift.
function validSignedSegments(value,count,maxLength){
 if(typeof value!=='string'||value.length>maxLength)return false;
 const segments=value.split('.');
 return segments.length===count&&segments.every(part=>part.length>0&&!/[^A-Za-z0-9_-]/u.test(part));
}
export async function pagesPublisherToken(env=process.env,fetcher=fetch){
 const endpoint=env.ACTIONS_ID_TOKEN_REQUEST_URL,token=env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
 if(!endpoint||!token)throw Error('Pages OIDC credentials unavailable');
 const url=new URL(endpoint);
 if(url.protocol!=='https:')throw Error('Invalid Pages OIDC endpoint');
 url.searchParams.set('audience','anyminus:production-pages-update:v1');
 const response=await fetcher(url,{headers:{authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(6000)});
 if(!response.ok)throw Error('Pages OIDC token HTTP '+response.status);
 const {value}=await response.json();
 if(!validSignedSegments(value,3,11993))throw Error('Invalid Pages OIDC token');
 return value;
}
const notifications=new URL('https://anyminus-demo-search-dev.demo-search.workers.dev/demo/notifications/');
export async function observePublishedBuild(version,{fetcher=fetch,Socket=WebSocket}={}){
 const origin='https://anyminus.github.io';
 const r=await fetcher(new URL('ticket',notifications),{method:'POST',headers:{origin,'content-type':'application/json'},
  body:JSON.stringify({trackIds:[],appUpdates:true}),redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('Release observer ticket HTTP '+r.status);
 const {ticket}=await r.json();
 if(!validSignedSegments(ticket,2,2200))throw Error('Invalid release observer ticket');
 const url=new URL('ws',notifications);url.protocol='wss:';
 const socket=new Socket(url,{protocols:['anyminus.ready.v1',ticket],headers:{origin}});
 let subscribed=false,updated=false,closed=false;
 socket.addEventListener('message',({data})=>{
  if(typeof data!=='string'||data.length>4096)return;
  try{
   const value=JSON.parse(data);
   if(value?.v!==1)return;
   if(value.type==='subscribed')subscribed=true;
   if(subscribed&&value.type==='app.updated'&&value.version===version)updated=true;
  }catch{/* Ignore unrelated frames */}
 });
 socket.addEventListener('error',()=>{closed=true});
 socket.addEventListener('close',()=>{closed=true});
 async function until(condition,label){
  const end=Date.now()+10000;
  while(!condition()&&!closed&&Date.now()<end)await new Promise(resolve=>setTimeout(resolve,100));
  if(!condition())throw Error('Release WebSocket did not confirm '+label);
 }
 try{
  await until(()=>subscribed,'subscription');
  return {wait:()=>until(()=>updated,'build '+version),close:()=>socket.close()};
 }catch(error){socket.close();throw error}
}
export async function announcePublishedBuild(version,token,fetcher=fetch){
 if(typeof token!=='string'||token.length<32||token.length>11993)throw Error('Release socket publisher credential missing or invalid');
 const target=new URL('app-update',notifications).href;
 const response=await fetcher(target,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({version})});
 if(!response.ok){
  // Only fixed server categories may enter CI logs; never print raw response or credentials.
  const allowed=new Set(['authentication_required','pages_oidc_keys_unavailable','publisher_keys_unavailable','pages_oidc_signature_invalid','app_update_manifest_unavailable','app_update_manifest_invalid','app_update_manifest_mismatch','notifications_unavailable','app_update_publication_failed','rate_limited']);
  let code='';
  try{
   const body=await response.json();
   if(allowed.has(body?.error?.code))code=body.error.code;
   else if(allowed.has(body?.error))code=body.error;
   else if(allowed.has(body?.code))code=body.code;
  }catch{/* Non-JSON errors are reported by status only. */}
  throw Error('Release socket publication HTTP '+response.status+(code?' ('+code+')':''));
 }
 const result=await response.json();
 if(result?.published!==true||result.version!==version)throw Error('Release socket did not acknowledge verified build');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=resolve(process.argv[2]||'smoke-candidate');
 const local=path=>readFileSync(resolve(dir,path));
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 async function remote(path){
  const u=new URL(path,base);u.searchParams.set('_build',process.env.GITHUB_RUN_NUMBER+'-'+process.env.GITHUB_RUN_ATTEMPT);
  if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))throw Error('Invalid smoke URL');
  const response=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(10000),redirect:'error'});
  if(!response.ok)throw Error(u.pathname+' HTTP '+response.status);
  return Buffer.from(await response.arrayBuffer());
 }
 let version;
 for(let i=0;i<6;i++){try{version=await verifyProduction(local,remote,process.env.GITHUB_RUN_NUMBER,process.env.GITHUB_RUN_ATTEMPT);console.log('Verified exact live build and entry bytes: '+version);break}catch(error){console.warn(String(error));if(i===5)throw error;await delay(5000)}}
 if(process.env.APP_UPDATE_PUBLISH_ENABLED==='true'){
  if(!version)throw Error('Cannot announce an unverified Pages build');
  const opened=await observePublishedBuild(version);
  try{
   for(let attempt=0;attempt<3;attempt++){
    try{await announcePublishedBuild(version,await pagesPublisherToken());break}
    catch(error){if(attempt===2||/credentials unavailable|HTTP 4(?!09|29)/.test(String(error)))throw error;await delay(5000)}
   }
   await opened.wait();
   console.log('Open WebSocket confirmed live build '+version);
  }finally{opened.close()}
  const reconnected=await observePublishedBuild(version);
  try{
   await reconnected.wait();
   console.log('Reconnected WebSocket replayed live build '+version);
  }finally{reconnected.close()}
 }
}
