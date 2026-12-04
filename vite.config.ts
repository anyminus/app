import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {version,anyminusChannel} from './package.json';
import {buildVersion} from './src/build-version.mjs';
const deployedVersion=buildVersion(version,process.env.GITHUB_RUN_NUMBER,process.env.GITHUB_RUN_ATTEMPT);
import notes from './release-notes.json';
import {releaseHighlights} from './src/release-version.mjs';
const require=createRequire(import.meta.url);
// Both files are part of the exact same Pages deployment artifact as index.html.
const manifest=()=>JSON.stringify({schemaVersion:1,version:deployedVersion,channel:anyminusChannel,highlights:notes.version===version?releaseHighlights(notes):[]})+'\n';
const worklet=()=>readFileSync(require.resolve('signalsmith-stretch'));
let catalogOrigin:string|undefined;
export default defineConfig({base:'./',define:{__ANYMINUS_VERSION__:JSON.stringify(deployedVersion)},plugins:[react(),{
 name:'anyminus-release-artifacts',
 configResolved(config){
  const value=config.env.VITE_DEMO_API_ORIGIN||'https://anyminus-demo-search-dev.demo-search.workers.dev';
  try{const u=new URL(value);if(u.protocol==='https:'&&u.origin===value&&!u.username&&!u.password)catalogOrigin=u.origin}catch{/* invalid API configuration remains handled by the app */}
 },
 transformIndexHtml(){return catalogOrigin?[{tag:'link',attrs:{rel:'preconnect',href:catalogOrigin,crossorigin:'anonymous'},injectTo:'head-prepend'}]:[]},
 generateBundle(){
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
}]});
