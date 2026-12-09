import {readFileSync,readdirSync} from 'node:fs';
const root=new URL('../src/interface-templates/',import.meta.url);
const errors=[];
const read=(path)=>readFileSync(new URL(path,root),'utf8');
const registry=read('index.ts');
const ids=[...registry.matchAll(/\bid:\s*['"]([a-z0-9-]+)['"]/g)].map(m=>m[1]);
if(!ids.includes('default')||new Set(ids).size!==ids.length)errors.push('Invalid template IDs');
const registryFiles=readdirSync(new URL('registries/',root)).filter(f=>f.endsWith('.ts'));
if(!registryFiles.length)errors.push('Missing presentation registries');
for(const file of registryFiles){
 const source=read('registries/'+file);
 const maps=[...source.matchAll(/export const (\w+):Record<InterfaceTemplateId,[^>]+>=\{([^}]+)\};/g)];
 if(!maps.length)errors.push(file+': no exhaustive presentation map');
 for(const [,name,body] of maps)for(const id of ids)if(!new RegExp("(?:^|,)\\s*['\"]?"+id+"['\"]?\\s*:").test(body))errors.push(name+': missing '+id);
}
function visit(path){
 for(const entry of readdirSync(new URL(path+'/',root),{withFileTypes:true})){
  const next=path+'/'+entry.name;
  if(entry.isDirectory())visit(next);
  else if(/\.[jt]sx?$/.test(entry.name)){
   const source=read(next).split('\n').filter(line=>!line.startsWith('import ')).join('\n');
   if(/\bapi\s*\.\s*\w+\s*\(/.test(source)||/\b(?:localStorage|sessionStorage)\s*\.(?:setItem|removeItem|clear)\s*\(/.test(source)||/\bnew\s+(?:RemoteAudio|MediaRecorder)\s*\(/.test(source))errors.push(next+': functional side effect in template');
  }
 }
}
for(const id of ids){try{visit(id);read(id+'/styles/index.css')}catch(e){errors.push(id+': '+e.message)}}
if(errors.length){console.error(errors.join('\n'));process.exitCode=1}else console.log('Interface contract: '+ids.length+' template(s), '+registryFiles.length+' exhaustive surface registries.');
