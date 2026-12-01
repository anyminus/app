import {readFile} from 'node:fs/promises';
const id=process.env.TGCLOUD_APP_ID;
if(!/^\d+$/.test(id??''))throw Error('Invalid public app ID');
const origin='https://app'+id+'.tgcloud.ai';
const expected=JSON.parse(await readFile('dist/version.json','utf8'));
const get=path=>fetch(origin+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
const homepage=await get('/');if(!homepage.ok||!(await homepage.text()).includes('id="root"'))throw Error('Frontend root not served');
const v=await get('/version.json?_='+Date.now());if(!v.ok||!v.headers.get('content-type')?.includes('application/json'))throw Error('version.json not served as JSON');
if((await v.json()).version!==expected.version)throw Error('Hosted version mismatch');
for(const path of ['/signalsmith-worklet.js','/face-models/facefinder.bin','/icons/generated/icon-180.png','/manifest.webmanifest']){const r=await get(path);if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('Resource not served: '+path);await r.body?.cancel();}
console.log('Hosted frontend verified: '+origin+'/');
const api=new URL(process.env.API_ORIGIN||'https://anyminus-demo-search-dev.demo-search.workers.dev');
if(api.protocol!=='https:'||api.origin!==api.href.slice(0,-1))throw Error('Expected HTTPS API origin');
let corsOk=true;
for(const path of ['/v1/auth/telegram','/demo/catalog/playback']){
 const r=await fetch(new URL(path,api),{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'},signal:AbortSignal.timeout(15000),redirect:'error'});
 const allowed=r.headers.get('access-control-allow-origin'),creds=r.headers.get('access-control-allow-credentials');
 const ok=r.ok&&allowed===origin&&creds==='true';
 console.log(JSON.stringify({path,status:r.status,allowedOrigin:allowed,credentials:creds,ok}));
 await r.body?.cancel();corsOk&&=ok;
}
if(!corsOk)throw Error('Frontend uploaded; API CORS not ready. Do not switch production Mini App URL.');
console.log('Credentialed CORS preflight passed. Real signed initData and device acceptance still required.');
