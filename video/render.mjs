import {chromium} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import sharp from 'sharp';
import {FPS,BPM,TRANSITION_FRAMES,CUTS as cuts,FRAMES,DURATION,SHOTS} from './timeline.mjs';
const full=process.argv.includes('--full'),out=resolve('video/out');
const scale=full&&!process.argv.includes('--hd')?2:1, width=1920*scale,height=1080*scale;
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const base=resolve('.');const server=createServer(async(req,res)=>{try{let p=resolve(base,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(base+sep))throw Error('path');res.setHeader('content-type',mime[extname(p)]||'application/octet-stream');res.end(await readFile(p));}catch{res.statusCode=404;res.end('missing')}});
await new Promise(r=>server.listen(4821,'127.0.0.1',r));
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:scale});
const pageErrors=[];page.on('pageerror',e=>{pageErrors.push(e.message);console.error('PAGE ERROR',e)});page.on('console',m=>{if(m.type()==='error')console.error(m.text())});

try{
 await page.goto('http://127.0.0.1:4821/video/index.html');await page.waitForFunction(()=>window.videoReady===true,{},{timeout:60000});
 const grab=async(f,path)=>{await page.evaluate(async f=>{window.renderFrame(f);await Promise.all(Array.from(document.images,img=>img.decode()));},f);if(pageErrors.length)throw Error(pageErrors.join('; '));await page.screenshot({path,animations:'disabled',...(path.endsWith('.jpg')?{type:'jpeg',quality:96}:{})});};
 const tiles=[];
 for(let i=0;i<SHOTS;i++){const f=Math.floor((cuts[i]+cuts[i+1])/2),path=out+'/shot-'+String(i+1).padStart(2,'0')+'.png';await grab(f,path);const meta=await sharp(path).metadata();if(meta.width!==width||meta.height!==height)throw Error('wrong dimensions');const {channels}=await sharp(path).stats();if(channels.slice(0,3).every(c=>c.stdev<8))throw Error('blank frame '+i);tiles.push({input:await sharp(path).resize(480,270).png().toBuffer(),left:(i%3)*496+8,top:Math.floor(i/3)*290+8});}
 await sharp({create:{width:1488,height:1450,channels:3,background:'#090710'}}).composite(tiles).png().toFile(out+'/contact-sheet.png');
 await writeFile(out+'/manifest.json',JSON.stringify({fps:FPS,audioBpm:BPM,transitionFrames:TRANSITION_FRAMES,frames:FRAMES,durationSeconds:DURATION,width,height,cuts,shots:SHOTS,source:process.env.GITHUB_SHA||'local',rendered:full?'frames_pending_encode':'keyframes',ui:'actual captured app; synthetic test data'},null,2));
 if(full){await mkdir(out+'/frames',{recursive:true});for(let f=0;f<FRAMES;f++){await grab(f,out+'/frames/'+String(f).padStart(4,'0')+'.jpg');if(f%FPS===0)console.log('Frame '+f+'/'+FRAMES);}}

 console.log('13 keyframes verified, dimensions and nonblank check passed');
}finally{await browser.close();server.close()}
if(full){const encode=spawnSync(process.execPath,['video/encode.mjs'],{stdio:'inherit'});if(encode.error||encode.status!==0)throw Error('encode: '+(encode.error||encode.signal||encode.status));}

