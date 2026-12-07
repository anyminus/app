import {pathToFileURL} from 'node:url';
import {entryAssets,pagesPublisherToken,observePublishedBuild,announcePublishedBuild} from './pages-smoke.mjs';

const base=new URL('https://anyminus.pages.dev/');
export async function verifyMirror(sha,fetcher=fetch) {
 if(!/^[a-f0-9]{40}$/u.test(sha ?? ''))throw Error('Missing exact mirror commit');
 async function request(path) {
  const url=new URL(path,base);
  if(url.origin!==base.origin)throw Error('Unexpected origin');
  if(url.pathname==='/version.json'||url.pathname==='/')url.searchParams.set('_verify',sha+'-'+Date.now());
  const r=await fetcher(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error('Cloudflare production HTTP '+r.status);
  return r;
 }
 async function manifest(){
  const r=await request('version.json');
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Expected production manifest JSON');
  const value=await r.json();
  if(value?.schemaVersion!==1||value.channel!=='production'||value.originBuild!==sha||typeof value.version!=='string'||!/^\d+\.\d+\.\d+(?:\+\d+\.\d+)?$/u.test(value.version))throw Error('Exact Cloudflare production revision is not live');
  return value;
 }
 const current=await manifest();
 const html=await (await request('./')).text();
 await Promise.all(entryAssets(html).map(async path=>{
  const r=await request(path);
  const type=r.headers.get('content-type')??'';
  if(!(path.endsWith('.js')?/\b(?:javascript|ecmascript)\b/i.test(type):type.includes('text/css'))||!(await r.arrayBuffer()).byteLength)throw Error('Cloudflare production asset is not ready');
 }));
 const verified=await manifest();
 if(current.version!==verified.version)throw Error('Cloudflare production version changed during verification');
 return verified.version;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const sha=process.env.GITHUB_SHA;
 if(!/^[a-f0-9]{40}$/u.test(sha??''))throw Error('Missing exact mirror commit');
 const deadline=Date.now()+9*60_000;
 let version;
 while(!version){
  try{version=await verifyMirror(sha)}catch(e){
   if(Date.now()>deadline)throw e;
   await new Promise(resolve=>setTimeout(resolve,15000));
  }
 }
 const observer=await observePublishedBuild(version,{originBuild:sha});
 try{
  await announcePublishedBuild(version,await pagesPublisherToken(),fetch,sha);
  await observer.wait();
  console.log('Verified production Cloudflare deployment and WebSocket event for '+sha);
 }finally{observer.close()}
 // Verify the stored event is also delivered to clients that reconnect later.
 const reopened=await observePublishedBuild(version,{originBuild:sha});
 try{await reopened.wait()}finally{reopened.close()}
}
