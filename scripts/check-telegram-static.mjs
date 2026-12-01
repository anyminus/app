import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
const root=resolve('dist');
const cfg=JSON.parse(await readFile('tgcloud.json','utf8'));
if(cfg.static.source!=='dist'||cfg.static.spa!==false)throw Error('Unexpected static config');
const files=[];
async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,e.name);if(e.name.startsWith('.'))throw Error('Unexpected hidden file: '+relative(root,p));if(e.isSymbolicLink())throw Error('Unexpected symlink');if(e.isDirectory())await walk(p);else if(e.isFile())files.push({path:relative(root,p).replaceAll('\\','/'),bytes:(await stat(p)).size});}}
await walk(root);
for(const f of files){if(/^(api|storybook|tgcloud)\//.test(f.path)||/\.(?:map|pem|key|env)$/i.test(f.path))throw Error('Unexpected private/dev file: '+f.path);}
const names=new Set(files.map(x=>x.path));
for(const path of ['index.html','version.json','manifest.webmanifest','signalsmith-worklet.js','music-bleed-worklet.js','smart-latency-worklet.js','face-models/facefinder.bin','face-models/puploc.bin','icons/generated/favicon.svg','icons/generated/icon-180.png'])if(!names.has(path))throw Error('Missing '+path);
const html=await readFile(resolve(root,'index.html'),'utf8');
for(const m of html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)){const path=m[1].slice(2);if(!names.has(path))throw Error('Missing HTML asset '+path);}
const manifest=JSON.parse(await readFile(resolve(root,'manifest.webmanifest'),'utf8'));
for(const icon of manifest.icons??[]){const path=icon.src.replace(/^\.\//,'');if(!names.has(path))throw Error('Missing manifest icon '+path);}
const version=JSON.parse(await readFile(resolve(root,'version.json'),'utf8'));
if(!/^0\.8\.0(?:\+|$)/.test(version.version))throw Error('Unexpected version');
const total=files.reduce((sum,f)=>sum+f.bytes,0);
console.log(JSON.stringify({version:version.version,files:files.length,totalBytes:total,largest:files.sort((a,b)=>b.bytes-a.bytes).slice(0,8)},null,2));
