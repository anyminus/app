import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {homeStartupScript} from './src/homeStartup.mjs';
import {appStartupScript,startupStatusMarkup} from './src/appStartup.mjs';
import {createRequire} from 'node:module';
import {version,anyminusChannel} from './package.json';
import {buildVersion} from './src/build-version.mjs';
const deployedVersion=buildVersion(version,process.env.GITHUB_RUN_NUMBER,process.env.GITHUB_RUN_ATTEMPT);
const pagesRevision=process.env.CF_PAGES_COMMIT_SHA;
const cloudflareBuild=typeof pagesRevision==='string'&&/^[a-f0-9]{40}$/.test(pagesRevision)?pagesRevision:null;
import notes from './release-notes.json';
import {releaseHighlights} from './src/release-version.mjs';
const require=createRequire(import.meta.url);
// Both files are part of the exact same Pages deployment artifact as index.html.
const manifest=()=>JSON.stringify({schemaVersion:1,version:deployedVersion,channel:anyminusChannel,...(cloudflareBuild?{originBuild:cloudflareBuild}:{}),highlights:notes.version===version?releaseHighlights(notes):[]})+'\n';
const worklet=()=>readFileSync(require.resolve('signalsmith-stretch'));
let catalogOrigin:string|undefined;
// The AAC encoder loads WASM/JS chunks dynamically. All four app Workers use type:'module'.
export default defineConfig({base:'./',worker:{format:'es'},define:{__ANYMINUS_VERSION__:JSON.stringify(deployedVersion),__ANYMINUS_PAGES_REVISION__:JSON.stringify(cloudflareBuild)},plugins:[react(),{
 name:'anyminus-release-artifacts',
 configResolved(config){
  const value=config.env.VITE_DEMO_API_ORIGIN||'https://anyminus-demo-search-dev.demo-search.workers.dev';
  try{const u=new URL(value);if(u.protocol==='https:'&&u.origin===value&&!u.username&&!u.password)catalogOrigin=u.origin}catch{/* invalid API configuration remains handled by the app */}
 },
 transformIndexHtml:{order:'pre',handler(html){return {html:html.replace('<div id="root"></div>',startupStatusMarkup()+'<div id="root"></div>').replace('<meta charset="UTF-8"/>','<meta charset="UTF-8"/><script>'+appStartupScript()+'</script>'),tags:[
  ...(catalogOrigin?[
  {tag:'link',attrs:{rel:'preconnect',href:catalogOrigin,crossorigin:'anonymous'},injectTo:'head-prepend'},
  {tag:'script',children:homeStartupScript(catalogOrigin),injectTo:'head-prepend'}
 ]:[]) ]}}},
 generateBundle(_options,bundle){
  const entry=Object.values(bundle).find(x=>x.type==='chunk'&&x.isEntry&&x.facadeModuleId?.endsWith('/index.html'));
  if(entry?.type==='chunk'){
   const seen=new Set<string>();let raw=0,gzip=0;
   const visit=(file:string)=>{if(seen.has(file))return;seen.add(file);const chunk=bundle[file];if(chunk?.type!=='chunk')return;raw+=Buffer.byteLength(chunk.code);gzip+=gzipSync(chunk.code).length;for(const imported of chunk.imports)visit(imported)};
   visit(entry.fileName);for(const launchChunk of entry.dynamicImports)visit(launchChunk);console.info('[home-startup] initial JavaScript: '+raw+' bytes, '+gzip+' gzip bytes, '+seen.size+' chunks');
  }
  this.emitFile({type:'asset',fileName:'version.json',source:manifest()});
  this.emitFile({type:'asset',fileName:'signalsmith-worklet.js',source:worklet()});
 },
 configureServer(server){
  server.middlewares.use((req,res,next)=>{
   const path=req.url?.split('?')[0];
   if(path==='/version.json'){res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(manifest());return}
   if(path==='/signalsmith-worklet.js'){res.setHeader('Content-Type','application/javascript');res.end(worklet());return}
   next();
  })
 }
},{name:'anyminus-startup-entry-assets',transformIndexHtml:{order:'post',handler(html,context){
 const page=html.replace(/<script(?![^>]*\bid=)(?=[^>]*\btype="module")(?=[^>]*\bsrc=)/,'<script id="am-app-entry"');
 if(!context.bundle||!context.chunk)return page; // Dev uses Vite's normal module loader.
 const [file]=context.chunk.dynamicImports;
 const app=context.bundle[file];
 const styles=app?.type==='chunk'?[...app.viteMetadata?.importedCss??[]]:[];
 if(context.chunk.dynamicImports.length!==1||!/^assets\/[A-Za-z0-9_.-]+\.js$/.test(file??'')||!styles.length
  ||styles.some(style=>!/^assets\/[A-Za-z0-9_.-]+\.css$/.test(style)||context.bundle?.[style]?.type!=='asset'))
  throw new Error('Unverified startup JS/CSS entry assets');
 // The exact app JS and CSS must be visible to production smoke. Preload
 // them in parallel but keep CSS application/waiting with Vite's lazy loader.
 return {html:page,tags:[
  {tag:'link',attrs:{rel:'modulepreload',crossorigin:true,href:'./'+file},injectTo:'head'},
  ...styles.map(style=>({tag:'link',attrs:{rel:'preload',as:'style',crossorigin:true,href:'./'+style},injectTo:'head' as const})),
 ]};
}}}]});
