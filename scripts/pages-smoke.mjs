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
 for(let i=0;i<6;i++){try{const version=await verifyProduction(local,remote,process.env.GITHUB_RUN_NUMBER,process.env.GITHUB_RUN_ATTEMPT);console.log('Verified exact live build and entry bytes: '+version);break}catch(error){console.warn(String(error));if(i===5)throw error;await delay(5000)}}
}
