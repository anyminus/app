import {chromium} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import sharp from 'sharp';
const full=process.argv.includes('--full'),out=resolve('video/out');
const scale=full?2:1, width=1920*scale,height=1080*scale;
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const base=resolve('.');const server=createServer(async(req,res)=>{try{let p=resolve(base,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(base+sep))throw Error('path');res.setHeader('content-type',mime[extname(p)]||'application/octet-stream');res.end(await readFile(p));}catch{res.statusCode=404;res.end('missing')}});
await new Promise(r=>server.listen(4821,'127.0.0.1',r));
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:scale});
const pageErrors=[];page.on('pageerror',e=>{pageErrors.push(e.message);console.error('PAGE ERROR',e)});page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
const cuts=[0,24,48,74,96,122,144,168,192,216,242,266,312,360];
try{
 await page.goto('http://127.0.0.1:4821/video/index.html');await page.waitForFunction(()=>window.videoReady===true,{},{timeout:60000});
 const grab=async(f,path)=>{await page.evaluate(async f=>{window.renderFrame(f);await Promise.all(Array.from(document.images,img=>img.decode()));},f);if(pageErrors.length)throw Error(pageErrors.join('; '));await page.screenshot({path,animations:'disabled',...(path.endsWith('.jpg')?{type:'jpeg',quality:96}:{})});};
 const tiles=[];
 for(let i=0;i<13;i++){const f=Math.floor((cuts[i]+cuts[i+1])/2),path=out+'/shot-'+String(i+1).padStart(2,'0')+'.png';await grab(f,path);const meta=await sharp(path).metadata();if(meta.width!==width||meta.height!==height)throw Error('wrong dimensions');const {channels}=await sharp(path).stats();if(channels.slice(0,3).every(c=>c.stdev<8))throw Error('blank frame '+i);tiles.push({input:await sharp(path).resize(480,270).png().toBuffer(),left:(i%3)*496+8,top:Math.floor(i/3)*290+8});}
 await sharp({create:{width:1488,height:1450,channels:3,background:'#090710'}}).composite(tiles).png().toFile(out+'/contact-sheet.png');
 await writeFile(out+'/manifest.json',JSON.stringify({fps:24,frames:360,durationSeconds:15,width,height,cuts,shots:13,source:process.env.GITHUB_SHA||'local',rendered:full?'full':'keyframes',ui:'actual captured app; synthetic test data'},null,2));
 if(full){await mkdir(out+'/frames',{recursive:true});for(let f=0;f<360;f++){await grab(f,out+'/frames/'+String(f).padStart(4,'0')+'.jpg');if(f%24===0)console.log('Frame '+f+'/360');}const audio=spawnSync('node',['video/audio.mjs'],{stdio:'inherit'});if(audio.status!==0)throw Error('audio generation failed');const ff=spawnSync('ffmpeg',['-y','-framerate','24','-i',out+'/frames/%04d.jpg','-i',out+'/score.wav','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-t','15','-movflags','+faststart',out+'/anyminus-4k.mp4'],{stdio:'inherit'});if(ff.status!==0)throw Error('ffmpeg');const probe=spawnSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',out+'/anyminus.mp4'],{encoding:'utf8'});const p=JSON.parse(probe.stdout);const vs=p.streams.find(s=>s.codec_type==='video');if(vs?.nb_frames!=='360'||vs.width!==3840||vs.height!==2160||vs.avg_frame_rate!=='24/1'||!p.streams.some(s=>s.codec_type==='audio')||Math.abs(Number(p.format.duration)-15)>.05)throw Error('video QA failed');await writeFile(out+'/ffprobe.json',probe.stdout);const mobile=spawnSync('ffmpeg',['-y','-i',out+'/anyminus-4k.mp4','-vf','scale=1920:1080:flags=lanczos','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',out+'/anyminus.mp4'],{stdio:'inherit'});if(mobile.status!==0)throw Error('preview encode');const qa=spawnSync('ffmpeg',['-v','error','-i',out+'/anyminus.mp4','-f','null','-'],{stdio:'inherit'});if(qa.status!==0)throw Error('preview decode failed');const second=spawnSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',out+'/anyminus.mp4'],{encoding:'utf8'});const pp=JSON.parse(second.stdout);const vv=pp.streams.find(s=>s.codec_type==='video');if(vv?.nb_frames!=='360'||vv.width!==1920||vv.height!==1080||vv.avg_frame_rate!=='24/1'||!pp.streams.some(s=>s.codec_type==='audio')||Math.abs(Number(pp.format.duration)-15)>.05)throw Error('preview QA failed');await writeFile(out+'/ffprobe-preview.json',second.stdout);}
 console.log('13 keyframes verified, dimensions and nonblank check passed');
}finally{await browser.close();server.close()}
