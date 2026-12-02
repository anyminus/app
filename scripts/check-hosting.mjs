// Read-only launch/entry parity probe. Use from an independent monitoring location.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const validVersion=/^\d+\.\d+\.\d+(?:\+\d+\.\d+)?$/;
function baseUrl(value){
 const url=new URL(value);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Use an HTTPS application base URL without credentials, query or fragment');
 if(!url.pathname.endsWith('/'))url.pathname+='/';
 return url;
}
async function read(url,kind,fetcher){
 const response=await fetcher(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error('HTTP '+response.status+' for '+url.pathname);
 const contentType=response.headers.get('content-type')??'';
 if(!kind.test(contentType))throw Error('Unexpected content type for '+url.pathname);
 const declared=Number(response.headers.get('content-length'));
 if(declared>8_000_000)throw Error('Oversized launch resource');
 const bytes=Buffer.from(await response.arrayBuffer());
 if(!bytes.length||bytes.length>8_000_000)throw Error('Invalid launch resource size');
 return bytes;
}
export async function probeHosting(value,fetcher=fetch){
 const base=baseUrl(value);
 const [html,manifest]=await Promise.all([
  read(base,/text\/html/i,fetcher),
  read(new URL('version.json',base),/application\/json/i,fetcher)
 ]);
 const version=JSON.parse(manifest.toString('utf8'));
 if(version.schemaVersion!==1||!validVersion.test(version.version)||version.channel!=='production')throw Error('Invalid production manifest');
 const tags=html.toString('utf8').match(/<(?:script|link)\b[^>]*>/gi)??[];
 const entries=tags.flatMap(tag=>{
  const module=/<script\b/i.test(tag)&&/\btype=["']module["']/i.test(tag);
  const stylesheet=/<link\b/i.test(tag)&&/\brel=["'](?:stylesheet|modulepreload)["']/i.test(tag);
  if(!module&&!stylesheet)return [];
  const path=tag.match(/\b(?:src|href)=["']([^"']+)["']/i)?.[1];
  if(!path)return [];
  const url=new URL(path,base),prefix=new URL('assets/',base).pathname;
  if(url.origin!==base.origin||!url.pathname.startsWith(prefix)||url.search||url.hash)throw Error('Unexpected launch asset path');
  return [{path:url.pathname.slice(base.pathname.length),url,kind:/\.css$/i.test(url.pathname)?/text\/css/i:/(?:java|ecma)script/i}];
 });
 if(!entries.some(entry=>/\.js$/i.test(entry.path)))throw Error('Missing JavaScript entry');
 const assets=await Promise.all(entries.map(async entry=>[entry.path,hash(await read(entry.url,entry.kind,fetcher))]));
 return {url:base.href,version:version.version,html:hash(html),manifest:hash(manifest),assets:Object.fromEntries(assets.sort(([a],[b])=>a.localeCompare(b)))};
}
export function hostingParity(a,b,expected){
 if(expected&&(!validVersion.test(expected)||a.version!==expected||b.version!==expected))return false;
 return a.version===b.version&&a.html===b.html&&a.manifest===b.manifest&&JSON.stringify(a.assets)===JSON.stringify(b.assets);
}
async function main(){
 const [primary,reserve,expected,...extra]=process.argv.slice(2);
 if(!primary||!reserve||extra.length)throw Error('Usage: node scripts/check-hosting.mjs PRIMARY_BASE RESERVE_BASE [EXPECTED_VERSION]');
 const results=await Promise.allSettled([probeHosting(primary),probeHosting(reserve)]);
 const pair=results.map(result=>result.status==='fulfilled'?{healthy:true,...result.value}:{healthy:false,error:String(result.reason?.message??result.reason)});
 const parity=results.every(result=>result.status==='fulfilled')&&hostingParity(results[0].value,results[1].value,expected);
 console.log(JSON.stringify({parity,expected:expected??null,primary:pair[0],reserve:pair[1]},null,2));
 if(!parity)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{console.error(error.message);process.exitCode=1});
