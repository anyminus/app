import {readFileSync,appendFileSync} from 'node:fs';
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
// Read-only live verification, separate from the existing GitHub artifact comparison.
const cloudflareBase=new URL('https://anyminus.pages.dev/');
const shaPattern=/^[a-f0-9]{40}$/;
const versionPattern=/^\d+\.\d+\.\d+(?:\+[1-9]\d*\.[1-9]\d*)?$/;
export async function fetchPublishedFile(site,path,nonce,fetcher=fetch){
 const siteBase=site==='github-pages'?base:site==='cloudflare-pages'?cloudflareBase:null;
 if(!siteBase||!(/^(?:version\.json|index\.html|\.\/assets\/[A-Za-z0-9_.-]+\.(?:js|css))$/.test(path)))throw Error('Invalid production verification path');
 // Cloudflare Pages canonicalizes .html URLs; request the root entry directly.
 const url=new URL(site==='cloudflare-pages'&&path==='index.html'?'./':path,siteBase);
 if(url.origin!==siteBase.origin||!url.pathname.startsWith(siteBase.pathname))throw Error('Invalid production verification URL');
 url.searchParams.set('_build',nonce);
 const response=await fetcher(url,{cache:'no-store',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(10000),redirect:'error'});
 if(response.status!==200)throw Error(path+' HTTP '+response.status);
 const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 const allowed=path.endsWith('.json')?['application/json']:path.endsWith('.html')?['text/html']:path.endsWith('.css')?['text/css']:['application/javascript','text/javascript','application/x-javascript'];
 if(!allowed.includes(type))throw Error('Unexpected media type: '+path);
 const bytes=Buffer.from(await response.arrayBuffer());
 if(!bytes.length)throw Error('Empty production response: '+path);
 if(path.startsWith('./assets/')&&/^\s*(?:<!doctype\s+html|<html\b)/i.test(bytes.toString('utf8',0,256)))throw Error('HTML fallback for compiled asset: '+path);
 return bytes;
}
export async function verifyCloudflare(remote,expectedSha,sourceVersion){
 if(!shaPattern.test(expectedSha)||!/^\d+\.\d+\.\d+$/.test(sourceVersion))throw Error('Invalid expected Cloudflare build identity');
 const manifest=await remote('version.json');
 let actual;try{actual=JSON.parse(manifest.toString())}catch{throw Error('Invalid Cloudflare version manifest JSON')}
 if(actual?.schemaVersion!==1||actual.channel!=='production'||actual.originBuild!==expectedSha||typeof actual.version!=='string'||!versionPattern.test(actual.version)||actual.version.split('+')[0]!==sourceVersion)
  throw Error('Expected Cloudflare SHA '+expectedSha+'; observed '+(typeof actual?.originBuild==='string'&&shaPattern.test(actual.originBuild)?actual.originBuild:'unverified'));
 const html=await remote('index.html');
 const assets=await Promise.all(entryAssets(html.toString()).map(async path=>({path,sha256:digest(await remote(path))})));
 const finalManifest=await remote('version.json'),finalHtml=await remote('index.html');
 if(digest(manifest)!==digest(finalManifest)||digest(html)!==digest(finalHtml))throw Error('Cloudflare publication changed during verification');
 return {site:'cloudflare-pages',sha:expectedSha,version:actual.version,mode:'origin-build-and-live-assets',manifestSha256:digest(manifest),htmlSha256:digest(html),assets};
}
export function writeProductionReceipt(receipt,env=process.env){
 if(!shaPattern.test(receipt.sha)||typeof receipt.version!=='string'||!versionPattern.test(receipt.version))throw Error('Invalid production receipt identity');
 const result={...receipt,verifiedAt:new Date().toISOString()};
 const line='PRODUCTION_VERIFY '+JSON.stringify(result);
 console.log(line);
 if(env.GITHUB_STEP_SUMMARY)appendFileSync(env.GITHUB_STEP_SUMMARY,'### Production verification\n\n'+'Source SHA: '+result.sha+'\n\nVersion: '+result.version+'\n\nSite: '+result.site+'\n\nMethod: '+result.mode+'\n\nVerified at: '+result.verifiedAt+'\n\n');
 return result;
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
  // Expose only stable, public categories; never print response bodies or credentials.
  const known=new Set(['authentication_required','origin_not_allowed','pages_oidc_keys_unavailable','pages_oidc_signature_invalid',
   'app_update_manifest_unavailable','app_update_manifest_invalid','app_update_manifest_mismatch','app_update_publication_failed',
   'notifications_unavailable','rate_limited','invalid_app_update']);
  const code=(await response.json().catch(()=>null))?.error?.code;
  const category=known.has(code)?' ('+code+')':'';
  throw Error('Release socket publication HTTP '+response.status+category);
 }
 const result=await response.json();
 if(result?.published!==true||result.version!==version)throw Error('Release socket did not acknowledge verified build');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv[2]==='--cloudflare'){
  if(process.env.GITHUB_REF!=='refs/heads/cloudflare-pages')throw Error('Cloudflare production verification requires the production branch');
  const expectedSha=process.env.GITHUB_SHA;
  const sourceVersion=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
  if(!shaPattern.test(expectedSha)||!/^\d+\.\d+\.\d+$/.test(sourceVersion))throw Error('Invalid expected Cloudflare build identity');
  for(let i=0;i<24;i++){
   try{
    const nonce=expectedSha+'-'+process.env.GITHUB_RUN_ID+'-'+process.env.GITHUB_RUN_ATTEMPT+'-'+i+'-'+Date.now();
    const remote=path=>fetchPublishedFile('cloudflare-pages',path,nonce);
    const receipt=await verifyCloudflare(remote,expectedSha,sourceVersion);
    writeProductionReceipt(receipt);break;
   }catch(error){
    // Avoid logging arbitrary remote HTML or JSON bodies.
    const message=error instanceof Error?error.message:'';
    const safe=/^(?:Expected Cloudflare SHA [a-f0-9]{40}; observed (?:[a-f0-9]{40}|unverified)|Invalid Cloudflare version manifest JSON|Cloudflare publication changed during verification|Missing compiled JS\/CSS|(?:version\.json|index\.html|\.\/assets\/[A-Za-z0-9_.-]+\.(?:js|css)) HTTP \d{3}|(?:Unexpected media type|Empty production response|HTML fallback for compiled asset): (?:version\.json|index\.html|\.\/assets\/[A-Za-z0-9_.-]+\.(?:js|css)))$/.test(message)?message:'Request or verification failed';
    console.warn('Cloudflare verification attempt '+(i+1)+': '+safe);
    if(i===23)throw Error('Cloudflare production SHA and entry assets not confirmed');
    await new Promise(resolve=>setTimeout(resolve,15000));
   }
  }
 }else{
 const dir=resolve(process.argv[2]||'smoke-candidate');
 const local=path=>readFileSync(resolve(dir,path));
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const remote=path=>fetchPublishedFile('github-pages',path,process.env.GITHUB_RUN_NUMBER+'-'+process.env.GITHUB_RUN_ATTEMPT);
 let version;
 for(let i=0;i<6;i++){try{version=await verifyProduction(local,remote,process.env.GITHUB_RUN_NUMBER,process.env.GITHUB_RUN_ATTEMPT);console.log('Verified exact live build and entry bytes: '+version);break}catch(error){console.warn(String(error));if(i===5)throw error;await delay(5000)}}
 writeProductionReceipt({site:'github-pages',sha:process.env.GITHUB_SHA,version,mode:'artifact-byte-parity'});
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
}
