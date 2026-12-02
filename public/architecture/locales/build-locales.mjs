import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const languages=['ru','en','de','es','el'];
const read=(target,name)=>JSON.parse(readFileSync(join(target,'locales',name+'.json'),'utf8'));
const cyrillic=/[\u0400-\u04ff]/u;
const escapeRegex=s=>s.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&');
function dictionary(rows,lang) {
 const result=new Map();
 for(const row of rows){
  if(row.length!==5||row.some(v=>typeof v!=='string'||!v.trim()))throw Error('Incomplete translation: '+row[0]);
  const v=row[languages.indexOf(lang)];
  if(result.has(row[0])&&result.get(row[0])!==v)throw Error('Conflicting translation: '+row[0]);
  result.set(row[0],v);
 }
 return result;
}
function exact(value,dict) {
 if(!cyrillic.test(value))return value;
 if(!dict.has(value))throw Error('Untranslated map copy: '+value);
 return dict.get(value);
}
function visit(value,dict){
 if(typeof value==='string')return exact(value,dict);
 if(Array.isArray(value))return value.map(v=>visit(v,dict));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,visit(v,dict)]));
 return value;
}
function keyed(rows,id,lang){
 const row=rows.find(r=>r[0]===id);
 const pair=row?.[languages.indexOf(lang)];
 if(!Array.isArray(pair)||pair.length!==2||pair.some(s=>typeof s!=='string'||!s.trim()))throw Error('Missing component translation: '+id+' / '+lang);
 return pair;
}
export function localizeArchitecture(target,upstream){
 const source=readFileSync(join(target,'index.html'),'utf8');
 const nodes=source.match(/const data=(.*?), edges=(.*?), steps=/);
 if(!nodes)throw Error('Architecture data not found');
 const original=JSON.parse(nodes[1]);
 const originalEdges=JSON.parse(nodes[2]);
 const base=JSON.parse(readFileSync(join(target,'system-map.json'),'utf8'));
 const rows=['interface','chapters','relations'].flatMap(n=>read(target,n));
 const services=read(target,'services'),map=read(target,'map');
 const locales=languages.map(lang=>{
  if(lang==='ru')return {lang,output:'system-map.html',candidate:base};
  const dict=dictionary(rows,lang);
  const localNodes=original.map(n=>{
   const [label,desc]=keyed(services,n[0],lang);
   return [n[0],n[1],exact(n[2],dict),label,desc,n[5],...n.slice(6)];
  });
  const localEdges=originalEdges.map(([from,to,label])=>[from,to,exact(label,dict)]);
  // Replace only the authored data arrays before translating other UI copy.
  let html=source.replace(nodes[0],'const data='+JSON.stringify(localNodes)+', edges='+JSON.stringify(localEdges)+', steps=');
  // The retired twelve-step prototype is not rendered; remove it rather than
  // publishing a second obsolete, untranslated copy of the journey.
  html=html.replace(/, steps=\[\[.*?\]\];(?=\r?\n)/, ';');
  const header=html.match(/<select id="languagePicker"[\s\S]*?<\/select>/)?.[0];
  if(!header)throw Error('Language picker missing');
  html=html.replace(header,'__LANGUAGE_PICKER__');
  const keys=[...dict.keys()].filter(k=>cyrillic.test(k)).sort((a,b)=>b.length-a.length);
  const pattern=new RegExp(keys.map(escapeRegex).join('|'),'gu');
  html=html.replace(pattern,s=>dict.get(s));
  // Existing untranslated English technical identifiers remain unchanged.
  if(cyrillic.test(html)){
   const remaining=[...new Set(html.match(/[\u0400-\u04ff]+/gu))].slice(0,35);
   throw Error('Untranslated page copy ('+lang+'): '+remaining.join(', '));
  }
  html=html.replace('__LANGUAGE_PICKER__',header).replace('<html lang="ru">','<html lang="'+lang+'">');
  // Replace the same-page map and its new-tab link, not license links.
  const output='system-map-'+lang+'.html';
  html=html.replaceAll('system-map.html?theme=dark',output+'?theme=dark');
  writeFileSync(join(target,'index-'+lang+'.html'),html);
  const candidate=structuredClone(base);
  candidate.components=candidate.components.map(node=>{
   const [label,explanation]=keyed(map,node.id,lang);
   return {...node,label,explanation,sublabel:exact(node.sublabel,dict)};
  });
  candidate.meta=visit(candidate.meta,dict);
  candidate.connections=visit(candidate.connections,dict);
  candidate.cards=visit(candidate.cards,dict);
  candidate.meta.locale=lang;
  candidate.meta.output=output;
  if(lang==='de'||lang==='el')candidate.meta.translations=read(target,'archify-'+lang);
  // Validate custom Viewer overrides against the pinned canonical locale.
  if(candidate.meta.translations){
   const canonical=JSON.parse(readFileSync(join(upstream,'archify/locales/en.json'),'utf8'));
   const placeholders=s=>[...new Set([...s.matchAll(/\{(\w+)\}/g)].map(m=>m[1]))].sort().join(',');
   const supplied=candidate.meta.translations;
   const missing=Object.keys(canonical).filter(k=>typeof supplied[k]!=='string'||!supplied[k].trim()||supplied[k].length>400||placeholders(canonical[k])!==placeholders(supplied[k]));
   const unknown=Object.keys(supplied).filter(k=>!Object.hasOwn(canonical,k));
   if(missing.length||unknown.length)throw Error('Viewer catalog mismatch ('+lang+'): '+[...missing,...unknown].join(', '));
  }
  return {lang,output,candidate};
 });
 return locales;
}
